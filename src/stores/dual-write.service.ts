import { Injectable, Logger } from '@nestjs/common';

import { StoreDatabaseService } from './store-database.service';

/**
 * Best-effort mirroring of store-scoped writes into a store's isolated Neon
 * database ("dual-write").
 *
 * Every mirror failure is caught and logged so the primary database write is
 * never affected — the primary DB remains the source of truth. When a store has
 * no provisioned database yet, mirroring is a no-op.
 */
@Injectable()
export class DualWriteService {
  private readonly logger = new Logger(DualWriteService.name);

  constructor(private readonly storeDb: StoreDatabaseService) {}

  private async run(
    storeId: string,
    model: string,
    method: string,
    args: unknown,
  ): Promise<void> {
    try {
      const client = await this.storeDb.getClientForWrite(storeId);
      if (!client) return;
      const delegate = (client as any)[model];
      if (!delegate || typeof delegate[method] !== 'function') return;
      await delegate[method](args);
    } catch (error) {
      this.logger.error(
        `Dual-write ${model}.${method} failed for store ${storeId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  create(storeId: string, model: string, data: unknown) {
    return this.run(storeId, model, 'create', { data });
  }

  createMany(storeId: string, model: string, data: unknown[]) {
    return this.run(storeId, model, 'createMany', { data });
  }

  update(storeId: string, model: string, where: unknown, data: unknown) {
    return this.run(storeId, model, 'update', { where, data });
  }

  upsert(
    storeId: string,
    model: string,
    args: {
      where: unknown;
      update: unknown;
      create: unknown;
    },
  ) {
    return this.run(storeId, model, 'upsert', args);
  }

  delete(storeId: string, model: string, where: unknown) {
    return this.run(storeId, model, 'delete', { where });
  }

  deleteMany(storeId: string, model: string, where: unknown) {
    return this.run(storeId, model, 'deleteMany', { where });
  }
}
