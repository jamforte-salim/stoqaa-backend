import { Module } from '@nestjs/common';

import { ReportsModule } from '../reports/reports.module';
import { StoresModule } from '../stores/stores.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [ReportsModule, StoresModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
