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

export class SaleItemDto {
<<<<<<< HEAD
  @ApiProperty() @Type(() => Number) @IsInt() productId: number;
=======
  @ApiProperty({ description: 'Product UUID' }) @IsString() productId: string;
>>>>>>> feature-x

  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}

export class PaymentSplitDto {
  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @ApiProperty() @Type(() => Number) @IsNumber() @Min(0) amount: number;
}

export class CreateSaleDto {
  @ApiProperty({ type: [SaleItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items: SaleItemDto[];

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({
    description:
      'Required when paymentMethod = SPLIT. Sum must equal totalAmount.',
    type: [PaymentSplitDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentSplitDto)
  paymentBreakdown?: PaymentSplitDto[];

  @ApiPropertyOptional({ description: 'Absolute discount applied to subtotal' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @ApiPropertyOptional({
    description: 'Override tax percentage; defaults to Settings.taxPercentage',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  taxPercentageOverride?: number;

  @ApiProperty({ description: 'Cashier 4-digit PIN to authorize the sale' })
  @IsString()
  @Length(4, 4)
  cashierPin: string;

  @ApiPropertyOptional({
    description: 'Cash given by customer. Required when paymentMethod = CASH.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountTendered?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;

  @ApiPropertyOptional({ enum: SyncSource })
  @IsOptional()
  @IsEnum(SyncSource)
  source?: SyncSource;

  @ApiPropertyOptional({
    description:
      'Client-side UUID for offline sync idempotency. Retries with the same value are no-ops.',
  })
  @IsOptional()
  @IsString()
  clientId?: string;

  @ApiPropertyOptional({
    description:
      'Only used when source = OFFLINE_SYNC; preserves original timestamp',
  })
  @IsOptional()
  @IsDateString()
  occurredAt?: string;
}

export class SalesQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() to?: string;
  @ApiPropertyOptional()
  @IsOptional()
<<<<<<< HEAD
  @Type(() => Number)
  @IsInt()
  userId?: number;
=======
  @IsString()
  userId?: string;
>>>>>>> feature-x
  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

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

export class RefundSaleDto {
  @ApiPropertyOptional({
    description: 'If omitted, the entire sale is refunded',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items?: SaleItemDto[];

  @ApiPropertyOptional() @IsOptional() @IsString() reason?: string;
}
