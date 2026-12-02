import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { StoresModule } from '../stores/stores.module';
import { ProductsModule } from '../products/products.module';
import { InventoryModule } from '../inventory/inventory.module';
import { ReportsModule } from '../reports/reports.module';
import { UsersModule } from '../users/users.module';
import { SalesModule } from '../sales/sales.module';
import { ManagerController } from './manager.controller';
import { ManagerService } from './manager.service';

@Module({
  imports: [
    AuthModule,
    StoresModule,
    ProductsModule,
    InventoryModule,
    ReportsModule,
    UsersModule,
    SalesModule,
  ],
  controllers: [ManagerController],
  providers: [ManagerService],
  exports: [ManagerService],
})
export class ManagerModule {}
