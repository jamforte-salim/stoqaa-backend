import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PaymentMethod,
  SaleStatus,
  SubscriptionPlan,
  UserRole,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

import { ManagerReportPeriod } from './manager.dto';

export class AdminDashboardQueryDto {
  @ApiPropertyOptional({
    enum: ManagerReportPeriod,
    default: ManagerReportPeriod.TODAY,
    description: 'Sales trend and KPI comparison window',
  })
  @IsOptional()
  @IsEnum(ManagerReportPeriod)
  period?: ManagerReportPeriod = ManagerReportPeriod.TODAY;
}

export class AdminOwnersQueryDto {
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

  @ApiPropertyOptional({
    description: 'Search by name or email',
    example: 'ada@',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by active flag' })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  active?: boolean;
}

export class AdminBusinessesQueryDto {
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

  @ApiPropertyOptional({ example: 'Blessing' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: SubscriptionPlan })
  @IsOptional()
  @IsEnum(SubscriptionPlan)
  subscriptionPlan?: SubscriptionPlan;
}

export class AdminStoresQueryDto {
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

  @ApiPropertyOptional({ example: 'BLELAG4821' })
  @IsOptional()
  @IsString()
  search?: string;

<<<<<<< HEAD
  @ApiPropertyOptional({ description: 'Filter by business id' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  businessId?: number;
=======
  @ApiPropertyOptional({ description: 'Filter by business UUID' })
  @IsOptional()
  @IsString()
  businessId?: string;
>>>>>>> feature-x

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  active?: boolean;
}

export class AdminOrdersQueryDto {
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

<<<<<<< HEAD
  @ApiPropertyOptional({ description: 'Filter by business id' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  businessId?: number;
=======
  @ApiPropertyOptional({ description: 'Filter by business UUID' })
  @IsOptional()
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

export class AdminProductsQueryDto {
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

  @ApiPropertyOptional({ example: 'Milk' })
  @IsOptional()
  @IsString()
  search?: string;

<<<<<<< HEAD
  @ApiPropertyOptional({ description: 'Filter by store id' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  storeId?: number;
=======
  @ApiPropertyOptional({ description: 'Filter by store UUID' })
  @IsOptional()
  @IsString()
  storeId?: string;
>>>>>>> feature-x

  @ApiPropertyOptional({ example: 'BLELAG4821' })
  @IsOptional()
  @IsString()
  organizationId?: string;

  @ApiPropertyOptional({ description: 'Only low-stock products' })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  lowStock?: boolean;
}

export class UpdateAdminProfileDto {
  @ApiPropertyOptional({ example: 'Platform Admin' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ example: 'admin@stoqaa.dev' })
  @IsOptional()
  @IsEmail()
  email?: string;
}

export class UpdateStoreOwnerDto {
  @ApiPropertyOptional({ example: 'Ada Okonkwo' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ example: 'owner@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '08012345678' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class AdminUpdateBusinessDto {
  @ApiPropertyOptional({ example: 'Blessing Retail Group' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ example: 'Retail & Supermarket' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ enum: SubscriptionPlan })
  @IsOptional()
  @IsEnum(SubscriptionPlan)
  subscriptionPlan?: SubscriptionPlan;

  @ApiPropertyOptional({
    description: 'ISO date when subscription renews',
    example: '2026-06-01',
  })
  @IsOptional()
  @IsDateString()
  subscriptionRenewsAt?: string;
}
