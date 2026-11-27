import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  InventoryAdjustmentReason,
  InventoryAdjustmentType,
  UserRole,
} from '@prisma/client';

export class InventoryManagerStoreDto {
  @ApiProperty({ example: 'Fresh Mart' })
  name: string;

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;

  @ApiPropertyOptional({ example: 'Lagos, Nigeria' })
  address?: string | null;
}

export class InventoryManagerProfileDto {
  @ApiProperty({ example: 'Clinton James' })
  name: string;

  @ApiProperty({ example: UserRole.INVENTORY_MANAGER })
  role: UserRole;

  @ApiProperty({ example: true })
  isOnline: boolean;
}

export class InventoryManagerDashboardDataDto {
  @ApiProperty({ type: InventoryManagerStoreDto })
  store: InventoryManagerStoreDto;

  @ApiProperty({ type: InventoryManagerProfileDto })
  inventoryManager: InventoryManagerProfileDto;

  @ApiProperty({
    example: 248,
    description: 'Active product SKUs at this location',
  })
  totalProducts: number;

  @ApiProperty({
    example: 214,
    description: 'SKUs above low-stock threshold',
  })
  inStock: number;

  @ApiProperty({ example: 31, description: 'SKUs at or below threshold' })
  lowStock: number;

  @ApiProperty({ example: 3, description: 'SKUs with zero quantity' })
  outOfStock: number;

  @ApiProperty({
    example: 3267,
    description: 'Sum of units across all products',
  })
  totalUnitsOnHand: number;
}

export class InventoryManagerDashboardResponseDto {
  @ApiProperty({ example: 'Inventory dashboard' })
  message: string;

  @ApiProperty({ type: InventoryManagerDashboardDataDto })
  data: InventoryManagerDashboardDataDto;
}

export class InvManagerProductRowDto {
  @ApiProperty({ example: 5 })
  productId: number;

  @ApiProperty({ example: 'A pack of Indomie' })
  name: string;

  @ApiProperty({ example: '8901234567890' })
  barcode: string | null;

  @ApiProperty({ example: 10000 })
  sellingPrice: number;

  @ApiProperty({ example: 8000 })
  costPrice: number;

  @ApiProperty({ example: 45 })
  unitsLeft: number;

  @ApiProperty({
    enum: ['in_stock', 'low_stock', 'out_of_stock'],
    example: 'in_stock',
  })
  stockStatus: string;

  @ApiPropertyOptional()
  photoUrl?: string | null;
}

export class InvManagerProductsResponseDto {
  @ApiProperty({ example: 'Products retrieved' })
  message: string;

  @ApiProperty({ type: [InvManagerProductRowDto] })
  data: InvManagerProductRowDto[];
}

export class InvManagerProductDetailResponseDto {
  @ApiProperty({ example: 'Product retrieved' })
  message: string;

  @ApiProperty({ type: InvManagerProductRowDto })
  data: InvManagerProductRowDto;
}

export class AdjustmentReasonOptionDto {
  @ApiProperty({ enum: InventoryAdjustmentReason })
  value: InventoryAdjustmentReason;

  @ApiProperty({ example: 'Restocking' })
  label: string;

  @ApiProperty({ example: 'New products entry' })
  description: string;
}

export class AdjustmentReasonsDataDto {
  @ApiProperty({ enum: InventoryAdjustmentType })
  type: InventoryAdjustmentType;

  @ApiProperty({ type: [AdjustmentReasonOptionDto] })
  reasons: AdjustmentReasonOptionDto[];
}

export class AdjustmentReasonsResponseDto {
  @ApiProperty({ example: 'Adjustment reasons' })
  message: string;

  @ApiProperty({ type: AdjustmentReasonsDataDto })
  data: AdjustmentReasonsDataDto;
}

export class InvManagerStockAdjustPreviewDto {
  @ApiProperty({ example: 5 })
  productId: number;

  @ApiProperty({ example: 'A pack of Indomie' })
  productName: string;

  @ApiProperty({ example: 45 })
  currentStock: number;

  @ApiProperty({ enum: InventoryAdjustmentType })
  type: InventoryAdjustmentType;

  @ApiProperty({ example: 10 })
  quantity: number;

  @ApiProperty({ example: 55 })
  newStock: number;
}

export class InvManagerStockAdjustPreviewResponseDto {
  @ApiProperty({ example: 'Adjustment preview' })
  message: string;

  @ApiProperty({ type: InvManagerStockAdjustPreviewDto })
  data: InvManagerStockAdjustPreviewDto;
}

export class InvManagerStockAdjustedResponseDto {
  @ApiProperty({ example: 'Stock adjusted' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: {
      id: { type: 'number' },
      type: { type: 'string' },
      quantity: { type: 'number' },
      reason: { type: 'string' },
      productId: { type: 'number' },
    },
  })
  data: {
<<<<<<< HEAD
    id: number;
=======
    id: string;
>>>>>>> feature-x
    type: InventoryAdjustmentType;
    quantity: number;
    reason: InventoryAdjustmentReason;
    productId: number;
  };
}

export class InvManagerClockStatusResponseDto {
  @ApiProperty({ example: 'Clocked in' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: { isOnline: { type: 'boolean', example: true } },
  })
  data: { isOnline: boolean };
}
