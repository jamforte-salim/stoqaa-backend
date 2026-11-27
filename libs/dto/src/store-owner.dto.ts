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
<<<<<<< HEAD
  @Type(() => Number)
  @IsInt()
  businessId?: number;
=======
  @IsString()
  businessId?: string;
>>>>>>> feature-x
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
<<<<<<< HEAD
  @Type(() => Number)
  @IsInt()
  businessId?: number;
=======
  @IsString()
  businessId?: string;
>>>>>>> feature-x

  @ApiPropertyOptional({ example: 'BLELAG4821' })
  @IsOptional()
  @IsString()
  organizationId?: string;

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
<<<<<<< HEAD
  @Type(() => Number)
  @IsInt()
  businessId?: number;
=======
  @IsString()
  businessId?: string;
>>>>>>> feature-x

  @ApiPropertyOptional({ example: 'BLELAG4821' })
  @IsOptional()
  @IsString()
  organizationId?: string;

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
    example: 'BLELAG4821',
    description: 'Omit or null to view all locations',
  })
  @IsOptional()
  @IsString()
  organizationId?: string | null;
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
  notifyStaffLogin?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  notifyDailySummary?: boolean;
}

export class UpdateBusinessSubscriptionDto {
  @ApiPropertyOptional({ enum: ['BASIC', 'PRO', 'ENTERPRISE'] })
  @IsOptional()
  @IsString()
  subscriptionPlan?: string;
}
