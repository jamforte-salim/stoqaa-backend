import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PaymentMethod,
  SaleStatus,
  SubscriptionPlan,
  UserRole,
} from '@prisma/client';

import { ChartPointDto, FinancialKpiDto, RecentTransactionDto } from './manager-response.dto';
import { BusinessDetailStoreDto, StoreSummaryDto } from './onboarding-response.dto';
import { PaginationMetadataDto } from './common-response.dto';

export class AdminProfileDto {
<<<<<<< HEAD
  @ApiProperty({ example: 1 })
  id: number;
=======
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Platform Admin' })
  name: string;

  @ApiProperty({ example: 'admin@stoqaa.dev' })
  email: string | null;

  @ApiProperty({ example: UserRole.ADMIN })
  role: UserRole;

  @ApiPropertyOptional({ example: '2026-05-20T10:00:00.000Z' })
  lastLoginAt?: Date | null;
}

export class AdminProfileResponseDto {
  @ApiProperty({ example: 'Admin profile' })
  message: string;

  @ApiProperty({ type: AdminProfileDto })
  data: AdminProfileDto;
}

export class AdminOverviewCountsDto {
  @ApiProperty({ example: 42, description: 'Registered store owners' })
  owners: number;

  @ApiProperty({ example: 38, description: 'Business profiles on the platform' })
  businesses: number;

  @ApiProperty({ example: 56, description: 'Physical store locations' })
  locations: number;

  @ApiProperty({ example: 312, description: 'Staff accounts (manager, cashier, etc.)' })
  staff: number;

  @ApiProperty({ example: 1240, description: 'Active products across all stores' })
  products: number;

  @ApiProperty({
    example: { BASIC: 20, PRO: 12, ENTERPRISE: 6 },
    description: 'Businesses per subscription tier',
  })
  subscriptionBreakdown: Record<string, number>;
}

export class AdminOverviewResponseDto {
  @ApiProperty({ example: 'Platform overview' })
  message: string;

  @ApiProperty({ type: AdminOverviewCountsDto })
  data: AdminOverviewCountsDto;
}

export class OrderStatusSliceDto {
  @ApiProperty({ example: 'COMPLETED' })
  status: SaleStatus;

  @ApiProperty({ example: 'Completed' })
  label: string;

  @ApiProperty({ example: 842 })
  count: number;
}

export class AdminDashboardDataDto {
  @ApiProperty({ example: 'today' })
  period: string;

  @ApiProperty({ example: 'Today' })
  periodLabel: string;

  @ApiProperty({ type: FinancialKpiDto })
  totalSales: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  totalOrders: FinancialKpiDto;

  @ApiProperty({
    example: 42,
    description: 'Active store owners (tenants)',
  })
  totalCustomers: number;

  @ApiProperty({ type: [ChartPointDto] })
  salesTrend: ChartPointDto[];

  @ApiProperty({ type: [OrderStatusSliceDto] })
  orderStatusBreakdown: OrderStatusSliceDto[];

  @ApiProperty({ type: [RecentTransactionDto] })
  recentOrders: RecentTransactionDto[];
}

export class AdminDashboardResponseDto {
  @ApiProperty({ example: 'Admin dashboard' })
  message: string;

  @ApiProperty({ type: AdminDashboardDataDto })
  data: AdminDashboardDataDto;
}

export class AdminOwnerListItemDto {
  @ApiProperty({ example: 5 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Ada Okonkwo' })
  name: string;

  @ApiProperty({ example: 'owner@example.com' })
  email: string | null;

  @ApiProperty({ example: UserRole.STORE_OWNER })
  role: UserRole;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ example: 2 })
  businessCount: number;

  @ApiProperty({ example: 4 })
  storeCount: number;

  @ApiPropertyOptional({ example: '2026-05-19T14:22:00.000Z' })
  lastLoginAt?: Date | null;

  @ApiProperty({ example: '2026-01-10T08:00:00.000Z' })
  createdAt: Date;
}

export class AdminOwnersListResponseDto {
  @ApiProperty({ example: 'Store owners retrieved' })
  message: string;

  @ApiProperty({ type: [AdminOwnerListItemDto] })
  data: AdminOwnerListItemDto[];

  @ApiProperty({ type: PaginationMetadataDto })
  metadata: PaginationMetadataDto;
}

export class AdminOwnerBusinessDto {
  @ApiProperty({ example: 1 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Blessing Retail Group' })
  name: string;

  @ApiPropertyOptional({ example: 'Retail' })
  category?: string | null;

  @ApiProperty({ example: SubscriptionPlan.PRO })
  subscriptionPlan: SubscriptionPlan;

  @ApiProperty({ example: 2 })
  storeCount: number;
}

export class AdminOwnerDetailDto extends AdminOwnerListItemDto {
  @ApiPropertyOptional({ example: '08012345678' })
  phone?: string | null;

  @ApiProperty({ type: [AdminOwnerBusinessDto] })
  businesses: AdminOwnerBusinessDto[];
}

export class AdminOwnerDetailResponseDto {
  @ApiProperty({ example: 'Store owner retrieved' })
  message: string;

  @ApiProperty({ type: AdminOwnerDetailDto })
  data: AdminOwnerDetailDto;
}

export class AdminBusinessListItemDto {
  @ApiProperty({ example: 1 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Blessing Retail Group' })
  name: string;

  @ApiPropertyOptional({ example: 'Retail' })
  category?: string | null;

  @ApiProperty({ example: SubscriptionPlan.BASIC })
  subscriptionPlan: SubscriptionPlan;

  @ApiProperty({ example: 'Ada Okonkwo' })
  ownerName: string;

  @ApiProperty({ example: 5 })
  ownerId: number;

  @ApiProperty({ example: 3 })
  storeCount: number;

  @ApiProperty({ example: 'NGN' })
  currency: string;

  @ApiProperty({ example: '2026-02-01T10:00:00.000Z' })
  createdAt: Date;
}

export class AdminBusinessesListResponseDto {
  @ApiProperty({ example: 'Businesses retrieved' })
  message: string;

  @ApiProperty({ type: [AdminBusinessListItemDto] })
  data: AdminBusinessListItemDto[];

  @ApiProperty({ type: PaginationMetadataDto })
  metadata: PaginationMetadataDto;
}

export class AdminBusinessStoreSummaryDto {
  @ApiProperty({ example: 3 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;

  @ApiProperty({ example: 'VI Branch' })
  name: string;

  @ApiPropertyOptional({ example: 'VI' })
  location?: string | null;

  @ApiPropertyOptional()
  address?: string | null;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ example: 4 })
  staffCount: number;

  @ApiProperty({ example: 120 })
  productCount: number;
}

export class AdminBusinessOwnerSummaryDto {
  @ApiProperty({ example: 5 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Ada Okonkwo' })
  name: string;

  @ApiProperty({ example: 'ada@example.com' })
  email: string;

  @ApiPropertyOptional({ example: '08012345678' })
  phone?: string | null;

  @ApiProperty({ example: true })
  active: boolean;
}

export class AdminBusinessAllItemDto {
  @ApiProperty({ example: 1 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Blessing Retail Group' })
  name: string;

  @ApiPropertyOptional()
  category?: string | null;

  @ApiProperty({ enum: SubscriptionPlan })
  subscriptionPlan: SubscriptionPlan;

  @ApiProperty({ example: 'NGN' })
  currency: string;

  @ApiPropertyOptional()
  address?: string | null;

  @ApiPropertyOptional()
  phone?: string | null;

  @ApiPropertyOptional()
  email?: string | null;

  @ApiProperty({ example: 5 })
  ownerId: number;

  @ApiProperty({ type: AdminBusinessOwnerSummaryDto })
  owner: AdminBusinessOwnerSummaryDto;

  @ApiProperty({ example: 2 })
  storeCount: number;

  @ApiProperty({ type: [AdminBusinessStoreSummaryDto] })
  stores: AdminBusinessStoreSummaryDto[];

  @ApiProperty()
  createdAt: Date;
}

export class AdminBusinessesAllResponseDto {
  @ApiProperty({ example: 'All businesses retrieved' })
  message: string;

  @ApiProperty({ type: [AdminBusinessAllItemDto] })
  data: AdminBusinessAllItemDto[];

  @ApiProperty({ type: PaginationMetadataDto })
  metadata: PaginationMetadataDto;
}

export class AdminBusinessOwnerDto {
  @ApiProperty({ example: 5 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Ada Okonkwo' })
  name: string;

  @ApiProperty({ example: 'ada@example.com' })
  email: string;

  @ApiPropertyOptional({ example: '08012345678' })
  phone?: string | null;

  @ApiProperty({ enum: UserRole, example: UserRole.STORE_OWNER })
  role: UserRole;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ example: false })
  isOnline: boolean;

  @ApiPropertyOptional()
  lastLoginAt?: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional({ type: StoreSummaryDto })
  activeStore?: StoreSummaryDto | null;
}

export class AdminBusinessStaffMemberDto {
  @ApiProperty({ example: 10 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'John Ade' })
  name: string;

  @ApiPropertyOptional({ example: 'johvi4821' })
  username?: string | null;

  @ApiProperty({ enum: UserRole, example: UserRole.CASHIER })
  role: UserRole;

  @ApiPropertyOptional({ example: 'john@example.com' })
  email?: string | null;

  @ApiPropertyOptional({ example: '08098765432' })
  phone?: string | null;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ example: false })
  isOnline: boolean;

  @ApiPropertyOptional()
  lastLoginAt?: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ example: true })
  signInPinConfigured: boolean;

  @ApiProperty({ example: 3 })
  storeId: number;

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;

  @ApiProperty({ example: 'VI Branch' })
  storeName: string;

  @ApiPropertyOptional({ example: 'VI' })
  storeLocation?: string | null;
}

export class AdminBusinessDetailDataDto {
  @ApiProperty({ example: 1 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Blessing Retail Group' })
  name: string;

  @ApiPropertyOptional()
  address?: string | null;

  @ApiPropertyOptional()
  phone?: string | null;

  @ApiPropertyOptional()
  email?: string | null;

  @ApiProperty({ example: 'NGN' })
  currency: string;

  @ApiProperty({ example: 5 })
  ownerId: number;

  @ApiProperty({ type: AdminBusinessOwnerDto })
  owner: AdminBusinessOwnerDto;

  @ApiProperty({ example: 2 })
  storeCount: number;

  @ApiProperty({ example: 6 })
  staffCount: number;

  @ApiProperty({ type: [AdminBusinessStaffMemberDto] })
  staff: AdminBusinessStaffMemberDto[];

  @ApiProperty({ type: [BusinessDetailStoreDto] })
  stores: BusinessDetailStoreDto[];
}

export class AdminBusinessDetailResponseDto {
  @ApiProperty({ example: 'Business retrieved with owner and staff' })
  message: string;

  @ApiProperty({ type: AdminBusinessDetailDataDto })
  data: AdminBusinessDetailDataDto;
}

export class AdminStoreListItemDto {
  @ApiProperty({ example: 3 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;

  @ApiProperty({ example: 'VI Branch' })
  name: string;

  @ApiPropertyOptional({ example: 'VI' })
  location?: string | null;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ example: 1 })
  businessId: number;

  @ApiProperty({ example: 'Blessing Retail Group' })
  businessName: string;

  @ApiProperty({ example: 'Ada Okonkwo' })
  ownerName: string;

  @ApiProperty({ example: 8 })
  staffCount: number;

  @ApiProperty({ example: 124 })
  productCount: number;
}

export class AdminStoresListResponseDto {
  @ApiProperty({ example: 'Stores retrieved' })
  message: string;

  @ApiProperty({ type: [AdminStoreListItemDto] })
  data: AdminStoreListItemDto[];

  @ApiProperty({ type: PaginationMetadataDto })
  metadata: PaginationMetadataDto;
}

export class AdminOrderListItemDto {
  @ApiProperty({ example: 101 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'RCP-0042' })
  receiptNumber: string;

  @ApiProperty({ example: 200000 })
  totalAmount: number;

  @ApiProperty({ example: 4 })
  itemCount: number;

  @ApiProperty({ example: 'Sarah Adams' })
  cashierName: string;

  @ApiProperty({ example: 'VI Branch' })
  storeName: string;

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;

  @ApiProperty({ example: SaleStatus.COMPLETED })
  status: SaleStatus;

  @ApiProperty({ example: PaymentMethod.CASH })
  paymentMethod: PaymentMethod;

  @ApiProperty({ example: '10:42 AM' })
  time: string;

  @ApiProperty()
  soldAt: Date;
}

export class OrderPaginationMetadataDto extends PaginationMetadataDto {
  @ApiProperty({ example: 'Today' })
  periodLabel: string;
}

export class AdminOrdersListResponseDto {
  @ApiProperty({ example: 'Orders retrieved' })
  message: string;

  @ApiProperty({ type: [AdminOrderListItemDto] })
  data: AdminOrderListItemDto[];

  @ApiProperty({ type: OrderPaginationMetadataDto })
  metadata: OrderPaginationMetadataDto;
}

export class AdminOrderDetailResponseDto {
  @ApiProperty({ example: 'Order retrieved' })
  message: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  data: Record<string, unknown>;
}

export class AdminProductListItemDto {
  @ApiProperty({ example: 12 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Whole Milk 1L' })
  name: string;

  @ApiPropertyOptional({ example: '8901234567890' })
  barcode?: string | null;

  @ApiProperty({ example: 1200 })
  sellingPrice: number;

  @ApiProperty({ example: 48 })
  stock: number;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ example: 'In Stock' })
  stockStatus: string;

  @ApiProperty({ example: 'VI Branch' })
  storeName: string;

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;
}

export class AdminProductsListResponseDto {
  @ApiProperty({ example: 'Products retrieved' })
  message: string;

  @ApiProperty({ type: [AdminProductListItemDto] })
  data: AdminProductListItemDto[];

  @ApiProperty({ type: PaginationMetadataDto })
  metadata: PaginationMetadataDto;
}

export class AdminMessageDataResponseDto {
  @ApiProperty({ example: 'Store owner updated' })
  message: string;

  @ApiPropertyOptional()
  data?: Record<string, unknown>;
}
