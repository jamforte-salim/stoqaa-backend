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

    // Re-push the schema to the store DB so it stays in sync with the primary
    // schema (adds any columns/tables added since provisioning). Drop FKs
    // before and after so schema push doesn't fail on FK constraint violations
    // from existing store-scoped data. Best-effort.
    if (store?.neonConnectionString) {
      let fkClient = await this.storeDb.getClientForWrite(storeId);
      if (fkClient) {
        await this.storeDb.dropForeignKeys(fkClient).catch(() => undefined);
      }

      try {
        await this.storeDb.syncSchema(store.neonConnectionString);
      } catch (error) {
        this.logger.warn(
          `Schema sync failed for store ${storeLabel}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }

      fkClient = await this.storeDb.getClientForWrite(storeId);
      if (fkClient) {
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

    // Only upsert fields that exist on the target store DB table. Store DB
    // schemas can drift behind the primary schema (e.g. after `prisma db push`
    // hasn't been re-run), so passing unknown columns causes upsert failures.
    // We introspect the target table's columns via raw SQL (Prisma's findFirst
    // would itself fail on a drifted schema) and filter out missing fields.
    const targetColumns = await this.getTargetColumns(client, model);

    for (const row of rows) {
      const { id, ...data } = row;
      const filteredData = targetColumns.size
        ? Object.fromEntries(
            Object.entries(data).filter(([key]) =>
              targetColumns.has(this.toSnakeCase(key)),
            ),
          )
        : data;
      await target.upsert({
        where: { id },
        update: filteredData,
        create: { id, ...filteredData },
      });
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

  private toSnakeCase(s: string): string {
    return s.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
  }
}
