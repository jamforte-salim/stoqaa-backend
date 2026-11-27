import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InventoryAdjustmentReason, InventoryAdjustmentType } from '@prisma/client';
import { Type } from 'class-transformer';
<<<<<<< HEAD
import { IsEnum, IsInt, IsOptional, IsString, Min, ValidateIf } from 'class-validator';

export class AdjustStockDto {
  @ApiProperty() @Type(() => Number) @IsInt() productId: number;
=======
import { IsEnum, IsInt, IsOptional, IsString, Min, ValidateIf, Length, Matches } from 'class-validator';

export class AdjustStockDto {
  @ApiProperty({ description: 'Product UUID' }) @IsString() productId: string;
>>>>>>> feature-x

  @ApiProperty({
    enum: InventoryAdjustmentType,
    description:
      'ADD: increase stock, REMOVE: decrease stock, SET: set absolute count after physical inventory',
  })
  @IsEnum(InventoryAdjustmentType)
  type: InventoryAdjustmentType;

  @ApiPropertyOptional({
    minimum: 1,
    description: 'Required for ADD/REMOVE. The amount to add or remove.',
  })
  @ValidateIf((o) => o.type !== 'SET')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity?: number;

  @ApiPropertyOptional({
    minimum: 0,
    description:
      'Required for SET. The absolute stock count after physical inventory.',
    example: 50,
  })
  @ValidateIf((o) => o.type === 'SET')
  @Type(() => Number)
  @IsInt()
  @Min(0)
  newQuantity?: number;

  @ApiPropertyOptional({
    enum: InventoryAdjustmentReason,
    description:
      'ADD: RESTOCK, RETURN. REMOVE: DAMAGED, EXPIRED, LOST. SET: PHYSICAL_COUNT, MANUAL_CORRECTION.',
    example: InventoryAdjustmentReason.RESTOCK,
  })
  @IsOptional()
  @IsEnum(InventoryAdjustmentReason)
  reason?: InventoryAdjustmentReason;

  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;

  @ApiPropertyOptional({
    description:
<<<<<<< HEAD
      'Stock PIN — required for inventory managers when confirming adjustments',
    example: '4829',
  })
  @IsOptional()
  @IsString()
  pin?: string;
=======
      '6-digit verification code sent to the inventory manager to confirm the adjustment.',
    example: '482917',
  })
  @IsOptional()
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  verificationCode?: string;
>>>>>>> feature-x
}

export class LowStockQueryDto {
  @ApiPropertyOptional({ description: 'Override threshold (default: product.lowStockThreshold)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  threshold?: number;
}
<<<<<<< HEAD
=======

/** Request a 6-digit verification code to confirm an inventory adjustment. */
export class RequestAdjustmentCodeDto {
  @ApiProperty({ description: 'Product UUID' }) @IsString() productId: string;

  @ApiProperty({
    enum: InventoryAdjustmentType,
    description:
      'ADD: increase stock, REMOVE: decrease stock, SET: set absolute count after physical inventory',
  })
  @IsEnum(InventoryAdjustmentType)
  type: InventoryAdjustmentType;

  @ApiPropertyOptional({
    minimum: 1,
    description: 'Required for ADD/REMOVE. The amount to add or remove.',
  })
  @ValidateIf((o) => o.type !== 'SET')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity?: number;

  @ApiPropertyOptional({
    minimum: 0,
    description:
      'Required for SET. The absolute stock count after physical inventory.',
    example: 50,
  })
  @ValidateIf((o) => o.type === 'SET')
  @Type(() => Number)
  @IsInt()
  @Min(0)
  newQuantity?: number;

  @ApiPropertyOptional({
    enum: InventoryAdjustmentReason,
    description:
      'ADD: RESTOCK, RETURN. REMOVE: DAMAGED, EXPIRED, LOST. SET: PHYSICAL_COUNT, MANUAL_CORRECTION.',
    example: InventoryAdjustmentReason.RESTOCK,
  })
  @IsOptional()
  @IsEnum(InventoryAdjustmentReason)
  reason?: InventoryAdjustmentReason;

  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}
>>>>>>> feature-x
