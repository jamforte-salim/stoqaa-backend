import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, SaleStatus, UserRole } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum ManagerReportPeriod {
  TODAY = 'today',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  ALL = 'all',
}

export class ManagerReportQueryDto {
  @ApiPropertyOptional({
    enum: ManagerReportPeriod,
    default: ManagerReportPeriod.TODAY,
    description: 'Financial report and chart window',
  })
  @IsOptional()
  @IsEnum(ManagerReportPeriod)
  period?: ManagerReportPeriod = ManagerReportPeriod.TODAY;
}

export class ManagerStaffQueryDto {
  @ApiPropertyOptional({ description: 'Search by name or username' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    enum: [UserRole.CASHIER, UserRole.INVENTORY_MANAGER, UserRole.ACCOUNTANT],
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ description: 'Filter active / inactive staff' })
  @IsOptional()
  active?: string;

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

export class ManagerInventoryQueryDto {
  @ApiPropertyOptional({ description: 'Search product name or barcode' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;
}

export class ManagerTransactionsQueryDto {
  @ApiPropertyOptional({ enum: ManagerReportPeriod })
  @IsOptional()
  @IsEnum(ManagerReportPeriod)
  period?: ManagerReportPeriod;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ enum: SaleStatus })
  @IsOptional()
  @IsEnum(SaleStatus)
  status?: SaleStatus;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({ description: 'Search receipt or cashier name' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;
}

export class ManagerTopProductsQueryDto extends ManagerReportQueryDto {
  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}
