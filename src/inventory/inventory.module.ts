import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { UsersModule } from '../users/users.module';

/** HTTP routes: use `/manager/inventory/*` or `/inventory-manager/*`. */
@Module({
  imports: [UsersModule],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
