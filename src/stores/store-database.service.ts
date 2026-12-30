import { PrismaService } from '@app/service';

import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

import { execFile } from 'child_process';

import { promisify } from 'util';

const execFileAsync = promisify(execFile);

/**
 * Manages the isolated per-store Neon databases.
 *
 * Each verified store gets its own database (provisioned by
 * {@link NeonProvisioningService}). This service:
 *  - creates a typed {@link PrismaClient} for a store's database,
 *  - syncs the schema into that database (`prisma db push`),
 *  - drops cross-database foreign keys so store-scoped rows can be mirrored
 *    freely without duplicating global tables (Store/Business/User),
 *  - caches one client per store for the lifetime of the process.
 */
@Injectable()
export class StoreDatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(StoreDatabaseService.name);
  private readonly clients = new Map<string, PrismaClient>();
  private readonly noDb = new Set<string>();

  constructor(private readonly prisma: PrismaService) {}

  private createClient(connectionString: string): PrismaClient {
    const adapter = new PrismaPg({ connectionString });
    return new PrismaClient({ adapter, log: ['error'] });
  }

  /**
   * Prepare a freshly-created store database: push the schema, drop cross-DB
   * foreign keys, and cache a client. Safe to call once per store.
   */
  async provision(storeId: string, connectionString: string): Promise<void> {
    await this.syncSchema(connectionString);
    const client = this.createClient(connectionString);
    await this.dropForeignKeys(client);
    this.clients.set(storeId, client);
    this.noDb.delete(storeId);
    this.logger.log(`Store database ready for ${storeId}`);
  }

  /** Create the schema in a store database using the Prisma CLI. */
  async syncSchema(connectionString: string): Promise<void> {
    const maxAttempts = 3;
    let lastError: any;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await execFileAsync(
          'npx',
          [
            'prisma',
            'db',
            'push',
            '--accept-data-loss',
            '--url',
            connectionString,
          ],
          {
            cwd: process.cwd(),
            env: { ...process.env },
            maxBuffer: 10 * 1024 * 1024,
          },
        );
        return;
      } catch (error: any) {
        lastError = error;
        const detail = error?.stderr || error?.message || String(error);
        this.logger.warn(
          `Schema sync attempt ${attempt}/${maxAttempts} failed: ${detail}`,
        );
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 3000 * attempt));
        }
      }
    }
    const detail = lastError?.stderr || lastError?.message || String(lastError);
    this.logger.error(`Schema sync failed for store database: ${detail}`);
    throw lastError;
  }

  /** Drop every foreign key in the store database (they point at global tables). */
  async dropForeignKeys(client: PrismaClient): Promise<void> {
    await client.$executeRawUnsafe(`
      DO $$
      DECLARE r RECORD;
      BEGIN
        FOR r IN
          SELECT conname, conrelid
          FROM pg_constraint
          WHERE contype = 'f'
        LOOP
          EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.conrelid::regclass, r.conname);
        END LOOP;
      END $$;
    `);
  }

  /** Cached client for a store, if provisioned in this process. */
  getClient(storeId: string): PrismaClient | null {
    return this.clients.get(storeId) ?? null;
  }

  /**
   * Client for dual-writes. Uses the cache, otherwise lazily loads the store's
   * connection string from the primary DB. Returns null when the store has no
   * database yet.
   */
  async getClientForWrite(storeId: string): Promise<PrismaClient | null> {
    const cached = this.clients.get(storeId);
    if (cached) return cached;
    if (this.noDb.has(storeId)) return null;

    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { neonConnectionString: true },
    });
    if (!store?.neonConnectionString) {
      this.noDb.add(storeId);
      return null;
    }

    const client = this.createClient(store.neonConnectionString);
    await this.dropForeignKeys(client).catch(() => undefined);
    this.clients.set(storeId, client);
    return client;
  }

  /** Invalidate a cached client so the next getClientForWrite creates a fresh one. */
  invalidateClient(storeId: string): void {
    this.clients.delete(storeId);
    this.noDb.delete(storeId);
  }

  async onModuleDestroy() {
    for (const client of this.clients.values()) {
      await client.$disconnect().catch(() => undefined);
    }
    this.clients.clear();
  }
}
