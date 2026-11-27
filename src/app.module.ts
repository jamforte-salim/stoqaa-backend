import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

<<<<<<< HEAD
import { PrismaModule, S3Module, CloudinaryModule } from '@app/service';
=======
import { PrismaModule, S3Module, MailModule } from '@app/service';
>>>>>>> feature-x
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { StoresModule } from './stores/stores.module';
import { ProductsModule } from './products/products.module';
import { InventoryModule } from './inventory/inventory.module';
import { SalesModule } from './sales/sales.module';
import { ReportsModule } from './reports/reports.module';
import { SettingsModule } from './settings/settings.module';
import { BusinessesModule } from './businesses/businesses.module';
import { AdminModule } from './admin/admin.module';
import { ManagerModule } from './manager/manager.module';
import { CashierModule } from './cashier/cashier.module';
import { InventoryManagerModule } from './inventory-manager/inventory-manager.module';
import { AccountantModule } from './accountant/accountant.module';
import { StoreOwnerModule } from './store-owner/store-owner.module';
<<<<<<< HEAD
=======
import { TenantDbModule } from './stores/tenant-db.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
>>>>>>> feature-x
import { UploadModule } from './upload/upload.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        ttl: Number(process.env.THROTTLE_TTL_MS ?? 60_000),
        limit: Number(process.env.THROTTLE_LIMIT ?? 60),
      },
    ]),

    MulterModule.registerAsync({ useFactory: () => ({ dest: './uploads' }) }),
    S3Module,
<<<<<<< HEAD
    CloudinaryModule,
=======
    MailModule,
>>>>>>> feature-x
    PrismaModule,
    AuthModule,
    BusinessesModule,
    AdminModule,
    ManagerModule,
    CashierModule,
    InventoryManagerModule,
    AccountantModule,
    StoreOwnerModule,
<<<<<<< HEAD
=======
    TenantDbModule,
    SubscriptionsModule,
>>>>>>> feature-x
    UsersModule,
    StoresModule,
    ProductsModule,
    InventoryModule,
    SalesModule,
    ReportsModule,
    SettingsModule,
    UploadModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
