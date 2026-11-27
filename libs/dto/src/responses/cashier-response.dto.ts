import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, UserRole } from '@prisma/client';

export class CashierStoreDto {
  @ApiProperty({ example: 'Fresh Mart' })
  name: string;

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;

  @ApiPropertyOptional({ example: 'Lagos, Nigeria' })
  address?: string | null;

  @ApiProperty({ example: 'NGN' })
  currency: string;
}

export class CashierProfileDto {
  @ApiProperty({ example: 8 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Sarah Adams' })
  name: string;

  @ApiProperty({ example: 'sarvi4821' })
  username: string | null;

  @ApiProperty({ example: UserRole.CASHIER })
  role: UserRole;

  @ApiProperty({ example: true })
  isOnline: boolean;
}

export class CashierSessionDataDto {
  @ApiProperty({ type: CashierStoreDto })
  store: CashierStoreDto;

  @ApiProperty({ type: CashierProfileDto })
  cashier: CashierProfileDto;

  @ApiProperty({ example: 7.5 })
  taxPercentage: number;

  @ApiPropertyOptional({ example: 'Thank you for shopping with us!' })
  receiptFooter?: string | null;
}

export class CashierSessionResponseDto {
  @ApiProperty({ example: 'Cashier session' })
  message: string;

  @ApiProperty({ type: CashierSessionDataDto })
  data: CashierSessionDataDto;
}

export class CashierProductDto {
  @ApiProperty({ example: 12 })
  productId: number;

  @ApiProperty({ example: 'Hollandia Milk 1L' })
  name: string;

  @ApiPropertyOptional({ example: '8901234567890' })
  barcode?: string | null;

  @ApiProperty({ example: 2500 })
  sellingPrice: number;

  @ApiProperty({ example: 24 })
  unitsInStock: number;

  @ApiProperty({
    enum: ['in_stock', 'low_stock', 'out_of_stock'],
    example: 'in_stock',
  })
  stockStatus: string;

  @ApiPropertyOptional()
  photoUrl?: string | null;
}

export class CashierProductsResponseDto {
  @ApiProperty({ example: 'Products retrieved' })
  message: string;

  @ApiProperty({ type: [CashierProductDto] })
  data: CashierProductDto[];
}

export class CashierProductDetailResponseDto {
  @ApiProperty({ example: 'Product retrieved' })
  message: string;

  @ApiProperty({ type: CashierProductDto })
  data: CashierProductDto;
}

export class CashierCartLineDto {
  @ApiProperty({ example: 12 })
  productId: number;

  @ApiProperty({ example: 'Hollandia Milk 1L' })
  name: string;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: 2500 })
  unitPrice: number;

  @ApiProperty({ example: 5000 })
  lineTotal: number;

  @ApiProperty({ example: 24 })
  unitsInStock: number;
}

export class CashierCheckoutPreviewDataDto {
  @ApiProperty({ type: [CashierCartLineDto] })
  items: CashierCartLineDto[];

  @ApiProperty({ example: 5000 })
  subtotal: number;

  @ApiProperty({ example: 0 })
  discountAmount: number;

  @ApiProperty({ example: 375 })
  taxAmount: number;

  @ApiProperty({ example: 7.5 })
  taxPercentage: number;

  @ApiProperty({ example: 5375 })
  totalAmount: number;

  @ApiProperty({ example: 'NGN' })
  currency: string;
}

export class CashierCheckoutPreviewResponseDto {
  @ApiProperty({ example: 'Checkout preview' })
  message: string;

  @ApiProperty({ type: CashierCheckoutPreviewDataDto })
  data: CashierCheckoutPreviewDataDto;
}

export class TransferBankDetailsDto {
  @ApiProperty({ example: 'VFD Bank' })
  bankName: string;

  @ApiProperty({ example: '0123456789' })
  accountNumber: string;

  @ApiProperty({ example: 'Stoqaa - Fresh Mart' })
  accountName: string;
}

export class TransferBankDetailsResponseDto {
  @ApiProperty({ example: 'Transfer payment details' })
  message: string;

  @ApiProperty({ type: TransferBankDetailsDto })
  data: TransferBankDetailsDto;
}

export class CashierReceiptLineDto {
  @ApiProperty({ example: 'Hollandia Milk 1L' })
  productName: string;

  @ApiProperty({ example: 2500 })
  unitPrice: number;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: 5000 })
  lineTotal: number;
}

export class CashierReceiptDataDto {
  @ApiProperty({ example: 101 })
  saleId: number;

  @ApiProperty({ example: 'SQAA123' })
  receiptNumber: string;

  @ApiProperty({ example: 'Fresh Mart' })
  storeName: string;

  @ApiProperty()
  soldAt: Date;

  @ApiProperty({ example: '10:42 AM' })
  time: string;

  @ApiProperty({ example: 'Sarah Adams' })
  cashierName: string;

  @ApiProperty({ type: [CashierReceiptLineDto] })
  items: CashierReceiptLineDto[];

  @ApiProperty({ example: 5000 })
  subtotal: number;

  @ApiProperty({ example: 375 })
  taxAmount: number;

  @ApiProperty({ example: 0 })
  discountAmount: number;

  @ApiProperty({ example: 5375 })
  totalAmount: number;

  @ApiProperty({ enum: PaymentMethod })
  paymentMethod: PaymentMethod;

  @ApiProperty({ example: 'Cash' })
  paymentMethodLabel: string;

  @ApiPropertyOptional({ example: 6000 })
  amountTendered?: number | null;

  @ApiPropertyOptional({ example: 625 })
  changeDue?: number | null;

  @ApiPropertyOptional({ example: 'Thank you for shopping with us!' })
  receiptFooter?: string | null;

  @ApiProperty({ example: 'NGN' })
  currency: string;
}

export class CashierCheckoutSuccessResponseDto {
  @ApiProperty({ example: 'Sale completed' })
  message: string;

  @ApiProperty({ type: CashierReceiptDataDto })
  data: CashierReceiptDataDto;
}

export class CashierReceiptResponseDto {
  @ApiProperty({ example: 'Receipt retrieved' })
  message: string;

  @ApiProperty({ type: CashierReceiptDataDto })
  data: CashierReceiptDataDto;
}

export class CashierClockStatusResponseDto {
  @ApiProperty({ example: 'Clocked in' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: { isOnline: { type: 'boolean', example: true } },
  })
  data: { isOnline: boolean };
}
