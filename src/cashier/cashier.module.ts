import { Module } from '@nestjs/common';

import { ProductsModule } from '../products/products.module';
import { ReportsModule } from '../reports/reports.module';
import { SalesModule } from '../sales/sales.module';
import { CashierController } from './cashier.controller';
import { CashierService } from './cashier.service';

@Module({
  imports: [ProductsModule, SalesModule, ReportsModule],
  controllers: [CashierController],
  providers: [CashierService],
})
export class CashierModule {}
