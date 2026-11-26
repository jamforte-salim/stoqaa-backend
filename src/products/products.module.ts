import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';

/** HTTP routes: use role modules (`/cashier`, `/manager`, `/inventory-manager`). */
@Module({
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
