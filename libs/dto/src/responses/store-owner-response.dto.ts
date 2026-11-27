import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { FinancialKpiDto } from './manager-response.dto';
import { StaffMemberDto } from './onboarding-response.dto';

export class OnboardingStepDto {
  @ApiProperty({ example: 'REGISTER' })
  step: string;

  @ApiProperty({ example: true })
  completed: boolean;
}

export class OnboardingStatusDataDto {
  @ApiProperty({ type: [OnboardingStepDto] })
  steps: OnboardingStepDto[];

  @ApiProperty({ example: 'CREATE_STORE' })
  currentStep: string;

  @ApiPropertyOptional({ example: 1 })
  businessId?: number;

  @ApiPropertyOptional({ example: 'Blessing Retail Group' })
  businessName?: string;

  @ApiProperty({ example: 0 })
  storeCount: number;
}

export class OnboardingStatusResponseDto {
  @ApiProperty({ example: 'Onboarding status' })
  message: string;

  @ApiProperty({ type: OnboardingStatusDataDto })
  data: OnboardingStatusDataDto;
}

export class StoreOwnerProfileDto {
  @ApiProperty({ example: 'Ada Okonkwo' })
  name: string;

  @ApiProperty({ example: 'owner@example.com' })
  email: string | null;

  @ApiProperty({ example: UserRole.STORE_OWNER })
  role: UserRole;
}

export class StoreOwnerStoreListItemDto {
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

  @ApiPropertyOptional({ example: '12 Admiralty Way' })
  address?: string | null;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ example: 1 })
  businessId: number;

  @ApiProperty({ example: 8 })
  staffCount: number;
}

export class StoreOwnerSessionDataDto {
  @ApiProperty({ type: StoreOwnerProfileDto })
  owner: StoreOwnerProfileDto;

  @ApiProperty({ type: [StoreOwnerStoreListItemDto] })
  stores: StoreOwnerStoreListItemDto[];

  @ApiProperty({ example: 2 })
  storeCount: number;

  @ApiProperty({ example: 24 })
  totalStaff: number;
}

export class StoreOwnerSessionResponseDto {
  @ApiProperty({ example: 'Store owner session' })
  message: string;

  @ApiProperty({ type: StoreOwnerSessionDataDto })
  data: StoreOwnerSessionDataDto;
}

export class StoreOwnerDashboardDataDto {
  @ApiProperty({ example: 'today' })
  period: string;

  @ApiProperty({ example: 'Today' })
  periodLabel: string;

  @ApiPropertyOptional({ example: 1 })
  businessId?: number;

  @ApiPropertyOptional({ example: 'BLELAG4821' })
  organizationId?: string;

  @ApiProperty({ type: FinancialKpiDto })
  totalRevenue: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  totalTransactions: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  totalItemsSold: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  averageOrderValue: FinancialKpiDto;

  @ApiProperty({ example: 248 })
  totalProducts: number;

  @ApiProperty({ example: 1200 })
  totalCustomers: number;

  @ApiProperty({
    example: { productCount: 248, outOfStock: 3, lowStock: 12, alertTotal: 15 },
  })
  lowStock: {
    productCount: number;
    outOfStock: number;
    lowStock: number;
    alertTotal: number;
  };

  @ApiProperty({ type: FinancialKpiDto })
  totalExpenses: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  netBalance: FinancialKpiDto;

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  paymentMethods: {
    method: string;
    label: string;
    count: number;
    total: number;
  }[];

  @ApiProperty({ example: 42 })
  paymentMethodsTotal: number;

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  recentExpenses: {
<<<<<<< HEAD
    id: number;
=======
    id: string;
>>>>>>> feature-x
    amount: number;
    category: string;
    description: string | null;
    storeName: string;
    organizationId: string;
    recordedBy: string;
    createdAt: Date;
  }[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  salesTrend: { label: string; value: number }[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  topProducts: {
    productId: number;
    name: string;
    revenue: number;
    unitsSold: number;
  }[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  recentTransactions: {
<<<<<<< HEAD
    id: number;
=======
    id: string;
>>>>>>> feature-x
    receiptNumber: string;
    totalAmount: number;
    cashierName: string;
    storeName: string;
    time: string;
  }[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  storeBreakdown: {
    storeId: number;
    organizationId: string;
    name: string;
    revenue: number;
    transactions: number;
  }[];
}

export class StoreOwnerDashboardResponseDto {
  @ApiProperty({ example: 'Dashboard retrieved' })
  message: string;

  @ApiProperty({ type: StoreOwnerDashboardDataDto })
  data: StoreOwnerDashboardDataDto;
}

export class StoreCreatedWithTeamResponseDto {
<<<<<<< HEAD
  @ApiProperty({ example: 'Store created with staff' })
  message: string;

  @ApiProperty({
    description: 'store, tokens, staff[], staffCount',
=======
  @ApiProperty({ example: 'Location created' })
  message: string;

  @ApiProperty({
    description: 'store, tokens',
>>>>>>> feature-x
  })
  data: Record<string, unknown>;
}

export class StoreOwnerOrdersListResponseDto {
  @ApiProperty({ example: 'Orders retrieved' })
  message: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  data: Record<string, unknown>;
}

export class StoreOwnerExpensesListResponseDto {
  @ApiProperty({ example: 'Expenses retrieved' })
  message: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  data: Record<string, unknown>;
}

export class StoreOwnerStaffListResponseDto {
  @ApiProperty({ example: 'Staff retrieved' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: {
      total: { type: 'number' },
      items: { type: 'array', items: { $ref: '#/components/schemas/StaffMemberDto' } },
    },
  })
  data: {
    total: number;
    items: (StaffMemberDto & {
      storeId: number;
      organizationId: string;
      storeName: string;
    })[];
  };
}
