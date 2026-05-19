import { Module } from '@nestjs/common';

import { ProductsModule } from '../products/products.module';
import { SalesModule } from '../sales/sales.module';
import { CashierController } from './cashier.controller';
import { CashierService } from './cashier.service';

@Module({
  imports: [ProductsModule, SalesModule],
  controllers: [CashierController],
  providers: [CashierService],
})
export class CashierModule {}
