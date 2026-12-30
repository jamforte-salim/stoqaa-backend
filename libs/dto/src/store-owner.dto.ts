import { ApiPropertyOptional } from '@nestjs/swagger';
import { SaleStatus, PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

import { ManagerReportPeriod } from './manager.dto';

export class StoreOwnerDashboardQueryDto {
  @ApiPropertyOptional({
    enum: ManagerReportPeriod,
    default: ManagerReportPeriod.TODAY,
  })
  @IsOptional()
  period?: ManagerReportPeriod = ManagerReportPeriod.TODAY;

  @ApiPropertyOptional({
    description: 'Numeric business id — omit for all businesses owned',
  })
  @IsOptional()
  @IsString()
  businessId?: string;

  @ApiPropertyOptional({
    description: 'Store id (UUID or storeId) to filter to a single store',
  })
  @IsOptional()
  @IsString()
  storeId?: string;
}

export class CashierPerformanceQueryDto {
  @ApiPropertyOptional({
    enum: ManagerReportPeriod,
    default: ManagerReportPeriod.WEEKLY,
    description: 'Performance window. Defaults to the current week.',
  })
  @IsOptional()
  period?: ManagerReportPeriod = ManagerReportPeriod.WEEKLY;

  @ApiPropertyOptional({ description: 'Start date, used together with to' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'End date, used together with from' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;
}

export class StoreOwnerOrdersQueryDto {
  @ApiPropertyOptional({ enum: ManagerReportPeriod })
  @IsOptional()
  period?: ManagerReportPeriod;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ description: 'Filter by business' })
  @IsOptional()
  @IsString()
  businessId?: string;

  @ApiPropertyOptional({ example: 'BLELAG4821' })
  @IsOptional()
  @IsString()
  storeId?: string;

  @ApiPropertyOptional({ enum: SaleStatus })
  @IsOptional()
  @IsEnum(SaleStatus)
  status?: SaleStatus;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({
    description: 'Search receipt number or cashier name',
    example: 'RCP-',
  })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;
}

export class StoreOwnerExpensesQueryDto {
  @ApiPropertyOptional({ enum: ManagerReportPeriod })
  @IsOptional()
  period?: ManagerReportPeriod;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  businessId?: string;

  @ApiPropertyOptional({ example: 'BLELAG4821' })
  @IsOptional()
  @IsString()
  storeId?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;
}

export class SetActiveStoreDto {
  @ApiPropertyOptional({
    example: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
    description: 'Store id (UUID). Omit or null to view all locations.',
  })
  @IsOptional()
  @IsString()
  storeId?: string | null;
}

export class UpdateOwnerProfileDto {
  @ApiPropertyOptional({ example: 'Ada Okonkwo' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: '08012345678' })
  @IsOptional()
  @IsString()
  phone?: string;
}

export class UpdateOwnerNotificationsDto {
  @ApiPropertyOptional()
  @IsOptional()
  notifyNewSale?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  notifyLowStock?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  notifyOutOfStock?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  notifyStaffLogin?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  notifyDailySummary?: boolean;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lowStockAlert?: number;
}

export class UpdateBusinessSubscriptionDto {
  @ApiPropertyOptional({ enum: ['BASIC', 'PRO', 'ENTERPRISE'] })
  @IsOptional()
  @IsString()
  subscriptionPlan?: string;
}
