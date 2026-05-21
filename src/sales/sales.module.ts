import { Module } from '@nestjs/common';
import { SalesService } from './sales.service';
import { UsersModule } from '../users/users.module';

/** HTTP routes: use `/cashier/checkout`, `/manager/transactions`, or `/store-owner/orders`. */
@Module({
  imports: [UsersModule],
  providers: [SalesService],
  exports: [SalesService],
})
export class SalesModule {}
