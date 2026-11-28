import { Global, Module } from '@nestjs/common';

import { DualWriteService } from './dual-write.service';
import { StoreDatabaseService } from './store-database.service';

/**
 * Global provider for per-store database access and dual-write mirroring.
 * Importable anywhere without re-importing (like PrismaModule).
 */
@Global()
@Module({
  providers: [StoreDatabaseService, DualWriteService],
  exports: [StoreDatabaseService, DualWriteService],
})
export class TenantDbModule {}
