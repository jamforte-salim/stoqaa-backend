import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InventoryAdjustmentReason, InventoryAdjustmentType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class AdjustStockDto {
  @ApiProperty() @Type(() => Number) @IsInt() productId: number;

  @ApiProperty({ enum: InventoryAdjustmentType })
  @IsEnum(InventoryAdjustmentType)
  type: InventoryAdjustmentType;

  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({
    enum: InventoryAdjustmentReason,
    description:
      'ADD: RESTOCK, RETURN, EXPIRED (replacement). REMOVE: DAMAGED, EXPIRED, LOST (theft/loss).',
    example: InventoryAdjustmentReason.RESTOCK,
  })
  @IsOptional()
  @IsEnum(InventoryAdjustmentReason)
  reason?: InventoryAdjustmentReason;

  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;

  @ApiProperty({
    description:
      'Stock PIN — required for inventory managers when confirming adjustments',
    example: '4829',
  })
  @IsOptional()
  @IsString()
  pin?: string;
}

export class LowStockQueryDto {
  @ApiPropertyOptional({ description: 'Override threshold (default: product.lowStockThreshold)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  threshold?: number;
}
