import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { PrismaService } from '@app/service';
import { StoreDatabaseService } from './store-database.service';

const SYNC_MODELS = [
  'user',
  'settings',
  'product',
  'inventory',
  'sale',
  'saleItem',
  'expense',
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

    for (const model of SYNC_MODELS) {
      try {
        await this.syncModel(client, storeId, model);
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

  private async syncModel(
    client: any,
    storeId: string,
    model: (typeof SYNC_MODELS)[number],
  ) {
    const source = (this.prisma as any)[model];
    const target = client[model];
    if (!source || !target) return;

    let rows: any[];
    if (model === 'user') {
      rows = await source.findMany({
        where: { storeId, role: { notIn: ['STORE_OWNER', 'ADMIN'] } },
      });
    } else if (model === 'settings') {
      rows = await source.findMany({ where: { storeId } });
    } else if (model === 'saleItem') {
      // SaleItem has no direct storeId; scope through its parent Sale.
      const sales = await this.prisma.sale.findMany({
        where: { storeId },
        select: { id: true },
      });
      const saleIds = sales.map((s: any) => s.id);
      rows = await source.findMany({
        where: { saleId: { in: saleIds } },
      });
    } else {
      rows = await source.findMany({ where: { storeId } });
    }

    if (!rows.length) return;

    // Upsert into the store DB via raw SQL to bypass Prisma client-side
    // schema validation. Store DB schemas can drift behind the primary schema
    // (columns added since provisioning), so Prisma's upsert would reject
    // required fields missing from the input even when the DB column exists.
    const targetColumns = await this.getTargetColumns(client, model);

    for (const row of rows) {
      const { id, ...data } = row;
      const cols: string[] = [];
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
        cols.push(`"${col}"`);
        vals.push(value);
      }

      if (!cols.length) continue;

      const colList = cols.join(', ');
      const placeholders = vals.map((_, i) => `$${i + 1}`).join(', ');
      const updateList = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');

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

  private static readonly TABLE_NAMES: Record<string, string> = {
    user: 'users',
    settings: 'settings',
    product: 'products',
    inventory: 'inventory',
    sale: 'sales',
    saleItem: 'sale_items',
    expense: 'expenses',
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
