import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, SyncSource } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';

import { PaymentSplitDto, SaleItemDto } from './sale.dto';

export class CashierSalesQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;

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

export class CashierProductSearchDto {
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

  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 30;
}

export class CashierCheckoutPreviewDto {
  @ApiProperty({ type: [SaleItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items: SaleItemDto[];

  @ApiPropertyOptional({ description: 'Absolute discount on subtotal' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @ApiPropertyOptional({
    description: 'Override store tax %; defaults to settings',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  taxPercentageOverride?: number;
}

export class CashierCheckoutDto extends CashierCheckoutPreviewDto {
  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({ type: [PaymentSplitDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentSplitDto)
  paymentBreakdown?: PaymentSplitDto[];

  @ApiPropertyOptional({
    description: 'Required when paymentMethod = CASH',
    example: 5000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountTendered?: number;

  @ApiPropertyOptional({
    description:
<<<<<<< HEAD
      'Re-enter 6-digit sign-in PIN to authorize checkout (optional if already authenticated)',
  })
  @IsOptional()
  @IsString()
  @Length(6, 6)
  signInPin?: string;
=======
      'Re-enter 4-digit checkout PIN to authorize checkout (optional if already authenticated)',
  })
  @IsOptional()
  @IsString()
  @Length(4, 4)
  checkoutPin?: string;
>>>>>>> feature-x

  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;

  @ApiPropertyOptional({ enum: SyncSource })
  @IsOptional()
  @IsEnum(SyncSource)
  source?: SyncSource;

  @ApiPropertyOptional({
    description: 'Client UUID for offline sync idempotency',
  })
  @IsOptional()
  @IsString()
  clientId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  occurredAt?: string;
}

export class CashierSyncSalesDto {
  @ApiProperty({ type: [CashierCheckoutDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CashierCheckoutDto)
  sales: CashierCheckoutDto[];
}
