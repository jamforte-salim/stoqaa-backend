import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, UserRole } from '@prisma/client';

import { StaffMemberDto } from './onboarding-response.dto';

export class ManagerStoreHeaderDto {
  @ApiProperty({ example: 'Fresh Mart' })
  name: string;

  @ApiProperty({ example: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a' })
  storeId: string;

  @ApiPropertyOptional({ example: 'VI' })
  location?: string | null;

  @ApiPropertyOptional({ example: 'Lagos, Nigeria' })
  address?: string | null;
}

export class ManagerProfileDto {
  @ApiProperty({ example: 'Okafor James' })
  name: string;

  @ApiProperty({ example: UserRole.MANAGER })
  role: UserRole;

  @ApiProperty({ example: true })
  isOnline: boolean;
}

export class ManagerDashboardStatsDto {
  @ApiProperty({ example: 22000000, description: 'Total sales for today' })
  totalSalesToday: number;

  @ApiProperty({ example: 563 })
  totalTransactionsToday: number;

  @ApiProperty({ example: 248 })
  totalProducts: number;

  @ApiProperty({ example: 12 })
  totalStaff: number;

  @ApiProperty({ example: 10 })
  activeStaff: number;

  @ApiProperty({ example: 3 })
  lowStockCount: number;

  @ApiProperty({ example: 4 })
  activeCashiers: number;

  @ApiProperty({ example: 6 })
  totalCashiers: number;
}

export class ChartPointDto {
  @ApiProperty({ example: 'MON' })
  label: string;

  @ApiProperty({ example: 1254000 })
  value: number;
}

export class TopProductRowDto {
  @ApiProperty({ example: 1 })
  productId: number;

  @ApiProperty({ example: 'Whole Milk 1L' })
  name: string;

  @ApiProperty({ example: 200000 })
  revenue: number;

  @ApiProperty({ example: 84 })
  unitsSold: number;
}

export class RecentTransactionDto {
  @ApiProperty({ example: 101 })
  id: string;

  @ApiProperty({ example: 'SQAA123' })
  receiptNumber: string;

  @ApiProperty({ example: 200000 })
  totalAmount: number;

  @ApiProperty({ example: 4 })
  itemCount: number;

  @ApiProperty({ example: 'Sarah Adams' })
  cashierName: string;

  @ApiProperty({ example: '10:42 AM' })
  time: string;

  @ApiProperty()
  soldAt: Date;
}

export class ManagerDashboardDataDto {
  @ApiProperty({ example: 'Blessing Retail Group' })
  businessName: string;

  @ApiProperty({ type: ManagerStoreHeaderDto })
  store: ManagerStoreHeaderDto;

  @ApiProperty({ type: ManagerProfileDto })
  manager: ManagerProfileDto;

  @ApiProperty({ type: ManagerDashboardStatsDto })
  stats: ManagerDashboardStatsDto;

  @ApiProperty({ type: [ChartPointDto] })
  salesChart: ChartPointDto[];

  @ApiProperty({ type: [TopProductRowDto] })
  topProducts: TopProductRowDto[];

  @ApiProperty({ type: [RecentTransactionDto] })
  recentTransactions: RecentTransactionDto[];
}

export class ManagerDashboardResponseDto {
  @ApiProperty({ example: 'Manager dashboard' })
  message: string;

  @ApiProperty({ type: ManagerDashboardDataDto })
  data: ManagerDashboardDataDto;
}

export class FinancialKpiDto {
  @ApiProperty({ example: 22000000 })
  value: number;

  @ApiProperty({
    example: 48.2,
    description: 'Percent change vs previous period',
  })
  changePercent: number;
}

export class FinancialOverviewDataDto {
  @ApiProperty({ example: 'today' })
  period: string;

  @ApiProperty({ example: 'Today' })
  periodLabel: string;

  @ApiProperty({ example: '2026-05-19' })
  from: string;

  @ApiProperty({ example: '2026-05-19' })
  to: string;

  @ApiProperty({ type: FinancialKpiDto })
  totalRevenue: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  totalTransactions: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  totalItemsSold: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  averageOrderValue: FinancialKpiDto;

  @ApiProperty({ type: [ChartPointDto] })
  salesTrend: ChartPointDto[];

  @ApiProperty({ type: [TopProductRowDto] })
  topProducts: TopProductRowDto[];

  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        method: { type: 'string', example: 'CASH' },
        label: { type: 'string', example: 'Cash' },
        count: { type: 'number', example: 124 },
        total: { type: 'number', example: 4500000 },
      },
    },
  })
  paymentMethods: {
    method: PaymentMethod;
    label: string;
    count: number;
    total: number;
  }[];

  @ApiProperty({ example: 256 })
  paymentMethodsTotal: number;

  @ApiProperty({ type: [RecentTransactionDto] })
  recentTransactions: RecentTransactionDto[];
}

export class FinancialOverviewResponseDto {
  @ApiProperty({ example: 'Financial overview retrieved' })
  message: string;

  @ApiProperty({ type: FinancialOverviewDataDto })
  data: FinancialOverviewDataDto;
}

export class StaffWithSalesDto extends StaffMemberDto {
  @ApiProperty({ example: 450000 })
  salesTotalToday: number;
}

export class StaffOverviewCountsDto {
  @ApiProperty({ example: 12 })
  total: number;

  @ApiProperty({ example: 10 })
  active: number;

  @ApiProperty({ example: 2 })
  inactive: number;

  @ApiProperty({ example: 6 })
  cashiers: number;

  @ApiProperty({ example: 1 })
  managers: number;

  @ApiProperty({ example: 2 })
  inventoryManagers: number;

  @ApiProperty({ example: 2 })
  accountants: number;
}

export class ManagerStaffListDataDto {
  @ApiProperty({ type: StaffOverviewCountsDto })
  overview: StaffOverviewCountsDto;

  @ApiProperty({ type: [StaffWithSalesDto] })
  members: StaffWithSalesDto[];
}

export class ManagerStaffListResponseDto {
  @ApiProperty({ example: 'Staff list' })
  message: string;

  @ApiProperty({ type: ManagerStaffListDataDto })
  data: ManagerStaffListDataDto;
}

export class ManagerStaffDetailResponseDto {
  @ApiProperty({ example: 'Staff retrieved' })
  message: string;

  @ApiProperty({ type: StaffWithSalesDto })
  data: StaffWithSalesDto;
}

export class AssignableStaffRoleDto {
  @ApiProperty({ enum: UserRole })
  value: UserRole;

  @ApiProperty({ example: 'Cashier' })
  label: string;

  @ApiProperty({ example: 'Operates the POS terminal' })
  description: string;
}

export class AssignableStaffRolesResponseDto {
  @ApiProperty({ example: 'Assignable roles' })
  message: string;

  @ApiProperty({ type: [AssignableStaffRoleDto] })
  data: AssignableStaffRoleDto[];
}

export class InventorySummaryDataDto {
  @ApiProperty({ example: 248 })
  totalProducts: number;

  @ApiProperty({ example: 214 })
  inStock: number;

  @ApiProperty({ example: 3 })
  lowStock: number;

  @ApiProperty({ example: 31 })
  outOfStock: number;
}

export class InventorySummaryResponseDto {
  @ApiProperty({ example: 'Inventory summary' })
  message: string;

  @ApiProperty({ type: InventorySummaryDataDto })
  data: InventorySummaryDataDto;
}

export class InventoryProductRowDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  productId: string;

  @ApiProperty({ example: 'A pack of Indomie' })
  name: string;

  @ApiProperty({ example: '8901234567890' })
  barcode: string | null;

  @ApiProperty({ example: 3000 })
  sellingPrice: number;

  @ApiProperty({ example: 1200 })
  costPrice: number;

  @ApiProperty({ example: 12 })
  unitsLeft: number;

  @ApiProperty({ example: 12 })
  quantity: number;

  @ApiProperty({ example: 12 })
  remainingQuantity: number;

  @ApiProperty({ example: true })
  inStock: boolean;

  @ApiProperty({
    enum: ['in_stock', 'low_stock', 'out_of_stock'],
    example: 'in_stock',
  })
  stockStatus: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/product.jpg' })
  photoUrl?: string | null;
}

export class InventoryProductsResponseDto {
  @ApiProperty({ example: 'Products' })
  message: string;

  @ApiProperty({ type: [InventoryProductRowDto] })
  data: InventoryProductRowDto[];
}

export class InventoryProductDetailResponseDto {
  @ApiProperty({ example: 'Product retrieved' })
  message: string;

  @ApiProperty({ type: InventoryProductRowDto })
  data: InventoryProductRowDto;
}

export class StockAdjustPreviewDto {
  @ApiProperty({ example: 5 })
  productId: number;

  @ApiProperty({ example: 'A pack of Indomie' })
  productName: string;

  @ApiProperty({ example: 45 })
  currentStock: number;

  @ApiProperty({ example: 'ADD' })
  type: string;

  @ApiProperty({ example: 10 })
  quantity: number;

  @ApiProperty({ example: 55 })
  newStock: number;
}

export class StockAdjustPreviewResponseDto {
  @ApiProperty({ example: 'Adjustment preview' })
  message: string;

  @ApiProperty({ type: StockAdjustPreviewDto })
  data: StockAdjustPreviewDto;
}

export class SaleLineItemDto {
  @ApiProperty({ example: 'Whole Milk 1L' })
  productName: string;

  @ApiProperty({ example: 2500 })
  unitPrice: number;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: 5000 })
  lineTotal: number;
}

export class TransactionReceiptDataDto {
  @ApiProperty({ example: 101 })
  id: string;

  @ApiProperty({ example: 'SQAA123' })
  receiptNumber: string;

  @ApiProperty()
  soldAt: Date;

  @ApiProperty({ example: '10:42 AM' })
  time: string;

  @ApiProperty({ example: 'Sarah Adams' })
  cashierName: string;

  @ApiProperty({ type: [SaleLineItemDto] })
  items: SaleLineItemDto[];

  @ApiProperty({ example: 18500 })
  subtotal: number;

  @ApiProperty({ example: 1387.5 })
  taxAmount: number;

  @ApiProperty({ example: 500 })
  discountAmount: number;

  @ApiProperty({ example: 19387.5 })
  totalAmount: number;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.CASH })
  paymentMethod: PaymentMethod;

  @ApiProperty({ example: 'Cash' })
  paymentMethodLabel: string;
}

export class TransactionReceiptResponseDto {
  @ApiProperty({ example: 'Transaction retrieved' })
  message: string;

  @ApiProperty({ type: TransactionReceiptDataDto })
  data: TransactionReceiptDataDto;
}

export class TransactionsListResponseDto {
  @ApiProperty({ example: 'Transactions' })
  message: string;

  @ApiProperty({ type: [RecentTransactionDto] })
  data: RecentTransactionDto[];
}

export class TopProductsListResponseDto {
  @ApiProperty({ example: 'Top products retrieved' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: {
      periodLabel: { type: 'string', example: 'Mar 12 - Mar 18' },
      products: {
        type: 'array',
        items: { $ref: '#/components/schemas/TopProductRowDto' },
      },
    },
  })
  data: { periodLabel: string; products: TopProductRowDto[] };
}

export class ClockStatusResponseDto {
  @ApiProperty({ example: 'Clocked in' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: { isOnline: { type: 'boolean', example: true } },
  })
  data: { isOnline: boolean };
}
