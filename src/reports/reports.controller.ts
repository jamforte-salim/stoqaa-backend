import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { Roles, CurrentUser, AuthUser } from '@app/decorator';
import { ReportsService } from './reports.service';

@ApiBearerAuth('access-token')
@ApiTags('Reports')
@Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.ACCOUNTANT)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('daily')
  @ApiOperation({ summary: 'Daily sales summary (default: today)' })
  daily(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.reports.dailySummary(user, date);
  }

  @Get('products')
  @ApiOperation({ summary: 'Top-performing products over a window (default 30 days)' })
  products(
    @CurrentUser() user: AuthUser,
    @Query('days') days?: string,
    @Query('limit') limit?: string,
  ) {
    return this.reports.productPerformance(user, days ? Number(days) : 30, limit ? Number(limit) : 10);
  }

  @Get('inventory')
  @ApiOperation({ summary: 'Inventory snapshot: total products, units, value, low-stock count' })
  inventory(@CurrentUser() user: AuthUser) {
    return this.reports.inventoryReport(user);
  }
}
