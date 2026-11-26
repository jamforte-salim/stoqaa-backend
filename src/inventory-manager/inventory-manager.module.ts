import { Module } from '@nestjs/common';

import { InventoryModule } from '../inventory/inventory.module';
import { ProductsModule } from '../products/products.module';
import { ReportsModule } from '../reports/reports.module';
import { InventoryManagerController } from './inventory-manager.controller';
import { InventoryManagerService } from './inventory-manager.service';

@Module({
  imports: [ProductsModule, InventoryModule, ReportsModule],
  controllers: [InventoryManagerController],
  providers: [InventoryManagerService],
})
export class InventoryManagerModule {}
