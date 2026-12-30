import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { PrismaService } from '@app/service';
import { StoreDatabaseService } from './store-database.service';

/** Plain objects/arrays (Prisma Json columns); class instances like Decimal are excluded. */
function isJsonValue(value: unknown): boolean {
  if (value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) return true;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

const SYNC_MODELS = [
  'user',
  'settings',
  'product',
  'inventory',
  'sale',
  'saleItem',
  'expense',
  'store',
  'business',
  'subscription',
  'plan',
  'inventoryAdjustment',
] as const;

/**
 * Periodically reconciles every verified store's isolated Neon database with
 * the primary database.
 *
 * Runs every 15 minutes. For each store with a provisioned database, it pulls
 * store-scoped rows from the primary DB and upserts them into the store DB.
 * This catches anything the best-effort dual-write mirror missed (e.g. during
 * downtime or provisioning lag).
 *
 * All failures are logged per-store and per-model so one bad store never blocks
 * the others. The primary DB remains the source of truth.
 */
@Injectable()
export class StoreSyncService implements OnModuleInit {
  private readonly logger = new Logger(StoreSyncService.name);
  private enabled = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storeDb: StoreDatabaseService,
  ) {}

  onModuleInit() {
    this.enabled = true;
  }

  /** Runs every 15 minutes to sync all verified store databases. */
  @Cron('*/15 * * * *')
  async syncAllStores() {
    const stores = await this.prisma.store.findMany({
      where: {
        verifiedAt: { not: null },
        neonConnectionString: { not: null },
        deletedAt: null,
      },
      select: { id: true, storeId: true, name: true },
    });

    this.logger.log(
      `Starting scheduled sync for ${stores.length} store database(s)`,
    );

    for (const store of stores) {
      await this.syncStore(store.id, store.storeId);
    }

    this.logger.log('Scheduled store sync complete');

    return { synced: stores.length };
  }

  /** On-demand sync of a single store database. */
  async syncStoreById(storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true, storeId: true },
    });
    if (!store) throw new Error('Store not found');
    await this.syncStore(store.id, store.storeId);
    return { synced: 1, storeId: store.id };
  }

  private async syncStore(storeId: string, storeLabel: string) {
    // Look up the store to get the connection string for schema sync.
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { neonConnectionString: true },
    });

    // Sync missing columns from the primary DB schema to the store DB via raw
    // SQL (avoids prisma db push which fails on FK constraint violations from
    // existing store-scoped data). Best-effort.
    if (store?.neonConnectionString) {
      const fkClient = await this.storeDb.getClientForWrite(storeId);
      if (fkClient) {
        await this.storeDb.dropForeignKeys(fkClient).catch(() => undefined);
        for (const model of SYNC_MODELS) {
          await this.syncMissingColumns(fkClient, model);
        }
        await this.storeDb.dropForeignKeys(fkClient).catch(() => undefined);
      }
      this.storeDb.invalidateClient(storeId);
    }

    const client = await this.storeDb.getClientForWrite(storeId);
    if (!client) {
      this.logger.warn(
        `Sync skipped for store ${storeLabel}: no provisioned database`,
      );
      return;
    }

    // Resolve the owning business + its owner so global-ish models
    // (business, subscription, plan) can be scoped to this store.
    const ctx = await this.resolveStoreContext(storeId);

    for (const model of SYNC_MODELS) {
      try {
        await this.syncModel(client, storeId, model, ctx);
      } catch (error) {
        this.logger.error(
          `Sync ${model} failed for store ${storeLabel}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    this.logger.log(`Synced store ${storeLabel}`);
  }

  private async resolveStoreContext(storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: {
        businessId: true,
        business: { select: { ownerId: true } },
      },
    });
    return {
      businessId: store?.businessId ?? null,
      ownerId: store?.business?.ownerId ?? null,
    };
  }

  private async syncModel(
    client: any,
    storeId: string,
    model: (typeof SYNC_MODELS)[number],
    ctx: { businessId: string | null; ownerId: string | null },
  ) {
    const source = (this.prisma as any)[model];
    const target = client[model];
    if (!source || !target) return;

    let rows: any[];
    switch (model) {
      case 'user':
        rows = await source.findMany({
          where: { storeId, role: { notIn: ['STORE_OWNER', 'ADMIN'] } },
        });
        break;
      case 'settings':
        rows = await source.findMany({ where: { storeId } });
        break;
      case 'saleItem':
        // SaleItem has no direct storeId; scope through its parent Sale.
        const sales = await this.prisma.sale.findMany({
          where: { storeId },
          select: { id: true },
        });
        const saleIds = sales.map((s: any) => s.id);
        rows = await source.findMany({
          where: { saleId: { in: saleIds } },
        });
        break;
      case 'store':
        // The store row itself, keyed by its internal id (not the human storeId).
        rows = await source.findMany({ where: { id: storeId } });
        break;
      case 'business':
        // The business that owns this store.
        rows = ctx.businessId
          ? await source.findMany({ where: { id: ctx.businessId } })
          : [];
        break;
      case 'subscription':
        // The business owner's subscription (one per user).
        rows = ctx.ownerId
          ? await source.findMany({ where: { userId: ctx.ownerId } })
          : [];
        break;
      case 'plan':
        // Global plan catalog — sync the full set so subscriptions resolve.
        rows = await source.findMany();
        break;
      default:
        // inventoryAdjustment (and any future store-scoped model) by storeId.
        rows = await source.findMany({ where: { storeId } });
    }

    if (!rows.length) return;

    // Upsert into the store DB via raw SQL to bypass Prisma client-side
    // schema validation. Store DB schemas can drift behind the primary schema
    // (columns added since provisioning), so Prisma's upsert would reject
    // required fields missing from the input even when the DB column exists.
    const targetColumns = await this.getTargetColumns(client, model);
    const requiredColumns = await this.getRequiredColumns(client, model);

    for (const row of rows) {
      const { id, ...data } = row;
      const resolvedCols: string[] = [];
      const vals: any[] = [id];

      for (const [key, value] of Object.entries(data)) {
        // Match source key against target columns case-insensitively.
        // Store DB columns may be camelCase or snake_case depending on how
        // the DB was provisioned, so try both the original key and its
        // snake_case form.
        let col: string | null = null;
        if (targetColumns.size) {
          if (targetColumns.has(key)) col = key;
          else if (targetColumns.has(this.toSnakeCase(key)))
            col = this.toSnakeCase(key);
          if (!col) continue;
        } else {
          col = key;
        }
        if (value == null) continue;
        // Json columns come back as plain objects/arrays from Prisma; raw SQL needs
        // them serialized. Dates, Decimals and Buffers are passed through
        // unchanged (the driver handles them natively).
        const param =
          value instanceof Date || Buffer.isBuffer(value)
            ? value
            : isJsonValue(value)
              ? JSON.stringify(value)
              : value;
        resolvedCols.push(col);
        vals.push(param);
      }

      // Skip rows that would violate a NOT NULL column with no default
      // (source data is incomplete) instead of letting the raw INSERT fail
      // with a 23502 and dropping the row silently.
      if (requiredColumns.size) {
        const missing = [...requiredColumns].filter(
          (c) => c !== 'id' && !resolvedCols.includes(c),
        );
        if (missing.length) {
          this.logger.warn(
            `Sync skipped ${model} row ${id}: missing required column(s) ${missing.join(
              ', ',
            )}`,
          );
          continue;
        }
      }

      if (!resolvedCols.length) continue;

      const colList = resolvedCols.map((c) => `"${c}"`).join(', ');
      const placeholders = vals.map((_, i) => `$${i + 1}`).join(', ');
      const updateList = resolvedCols
        .map((c, i) => `"${c}" = $${i + 2}`)
        .join(', ');

      try {
        await client.$executeRawUnsafe(
          `INSERT INTO "${StoreSyncService.TABLE_NAMES[model]}" (id, ${colList}) VALUES (${placeholders})
           ON CONFLICT (id) DO UPDATE SET ${updateList}`,
          ...vals,
        );
      } catch (error) {
        this.logger.warn(
          `Sync row ${id} for ${model} failed: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
  }

  /** NOT NULL columns with no default (must be supplied on INSERT). */
  private async getRequiredColumns(
    client: any,
    model: string,
  ): Promise<Set<string>> {
    const table = StoreSyncService.TABLE_NAMES[model];
    if (!table) return new Set();
    try {
      const rows = await client.$queryRawUnsafe(
        `SELECT column_name FROM information_schema.columns
         WHERE table_name = $1 AND is_nullable = 'NO' AND column_default IS NULL`,
        table,
      );
      return new Set(rows.map((r: any) => r.column_name));
    } catch {
      return new Set();
    }
  }

  private static readonly TABLE_NAMES: Record<string, string> = {
    user: 'users',
    settings: 'settings',
    product: 'products',
    inventory: 'inventory',
    sale: 'sales',
    saleItem: 'sale_items',
    expense: 'expenses',
    store: 'stores',
    business: 'businesses',
    subscription: 'subscriptions',
    plan: 'plans',
    inventoryAdjustment: 'inventory_adjustments',
  };

  private async getTargetColumns(
    client: any,
    model: string,
  ): Promise<Set<string>> {
    const table = StoreSyncService.TABLE_NAMES[model];
    if (!table) return new Set();
    try {
      const rows = await client.$queryRawUnsafe(
        `SELECT column_name FROM information_schema.columns WHERE table_name = $1`,
        table,
      );
      return new Set(rows.map((r: any) => r.column_name));
    } catch {
      return new Set();
    }
  }

  private async syncMissingColumns(client: any, model: string): Promise<void> {
    const table = StoreSyncService.TABLE_NAMES[model];
    if (!table) return;

    // Get columns from primary DB
    const primaryCols: any[] = await this.prisma.$queryRawUnsafe(
      `SELECT column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_name = $1 AND table_schema = 'public'`,
      table,
    );

    // Get columns from store DB
    const storeCols: any[] = await client.$queryRawUnsafe(
      `SELECT column_name FROM information_schema.columns
       WHERE table_name = $1 AND table_schema = 'public'`,
      table,
    );
    const storeColNames = new Set(storeCols.map((r: any) => r.column_name));

    this.logger.log(
      `syncMissingColumns ${table}: primary=${primaryCols.length} cols, store=${storeCols.length} cols`,
    );

    for (const col of primaryCols) {
      if (storeColNames.has(col.column_name)) continue;

      let sql = `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "${col.column_name}" ${col.data_type}`;
      if (col.is_nullable === 'NO') {
        sql += ` NOT NULL`;
        if (col.column_default) {
          sql += ` DEFAULT ${col.column_default}`;
        } else if (col.data_type === 'boolean') {
          sql += ` DEFAULT false`;
        } else if (col.data_type === 'integer' || col.data_type === 'bigint') {
          sql += ` DEFAULT 0`;
        } else if (
          col.data_type === 'timestamp with time zone' ||
          col.data_type === 'timestamp without time zone'
        ) {
          sql += ` DEFAULT now()`;
        } else {
          sql += ` DEFAULT ''`;
        }
      } else if (col.column_default) {
        sql += ` DEFAULT ${col.column_default}`;
      }

      try {
        await client.$executeRawUnsafe(sql);
      } catch (error) {
        this.logger.warn(
          `Failed to add column ${col.column_name} to ${table}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
  }

  private toSnakeCase(s: string): string {
    return s.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
  }
}
