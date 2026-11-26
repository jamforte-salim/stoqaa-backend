import { Module } from '@nestjs/common';

import { ReportsModule } from '../reports/reports.module';
import { AccountantController } from './accountant.controller';
import { AccountantService } from './accountant.service';

@Module({
  imports: [ReportsModule],
  controllers: [AccountantController],
  providers: [AccountantService],
})
export class AccountantModule {}
