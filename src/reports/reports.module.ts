import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { StoreAnalyticsService } from './store-analytics.service';

/** HTTP routes: use `/manager/reports/*`, `/accountant/*`, or `/store-owner/*`. */
@Module({
  providers: [ReportsService, StoreAnalyticsService],
  exports: [ReportsService, StoreAnalyticsService],
})
export class ReportsModule {}
