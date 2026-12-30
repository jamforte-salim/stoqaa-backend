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
    } else {
      rows = await source.findMany({ where: { storeId } });
    }

    if (!rows.length) return;

    for (const row of rows) {
      const { id, ...data } = row;
      await target.upsert({
        where: { id },
        update: data,
        create: { id, ...data },
      });
    }
  }
}
