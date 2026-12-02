import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { BusinessesModule } from '../businesses/businesses.module';
import { StoresModule } from '../stores/stores.module';
import { ReportsModule } from '../reports/reports.module';
import { SalesModule } from '../sales/sales.module';
import { ManagerModule } from '../manager/manager.module';
import { StoreOwnerController } from './store-owner.controller';
import { StoreOwnerService } from './store-owner.service';

@Module({
  imports: [
    AuthModule,
    BusinessesModule,
    StoresModule,
    ReportsModule,
    SalesModule,
    ManagerModule,
  ],
  controllers: [StoreOwnerController],
  providers: [StoreOwnerService],
})
export class StoreOwnerModule {}
