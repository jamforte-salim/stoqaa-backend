import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, UserRole } from '@prisma/client';

import { FinancialKpiDto } from './manager-response.dto';

export class AccountantStoreDto {
  @ApiProperty({ example: 'Fresh Mart' })
  name: string;

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;
}

export class AccountantProfileDto {
  @ApiProperty({ example: 'Chidera Azuike' })
  name: string;

  @ApiProperty({ example: UserRole.ACCOUNTANT })
  role: UserRole;

  @ApiProperty({ example: true })
  isOnline: boolean;
}

export class AccountantDashboardDataDto {
  @ApiProperty({ example: '2026-05-19' })
  date: string;

  @ApiProperty({ type: AccountantStoreDto })
  store: AccountantStoreDto;

  @ApiProperty({ type: AccountantProfileDto })
  accountant: AccountantProfileDto;

  @ApiProperty({ example: 'today' })
  period: string;

  @ApiProperty({ example: 'Today' })
  periodLabel: string;

  @ApiProperty({ type: FinancialKpiDto })
  totalRevenue: FinancialKpiDto;

  @ApiProperty({
    type: FinancialKpiDto,
    description: 'Revenue minus expenses for the period',
  })
  netBalance: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  totalExpenses: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  totalTransactions: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  totalItemsSold: FinancialKpiDto;

  @ApiProperty({ type: FinancialKpiDto })
  averageOrderValue: FinancialKpiDto;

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
  paymentMethods: {
    method: PaymentMethod;
    label: string;
    count: number;
    total: number;
  }[];

  @ApiProperty({ example: 256 })
  paymentMethodsTotal: number;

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
    time: string;
  }[];
}

export class AccountantDashboardResponseDto {
  @ApiProperty({ example: 'Accountant dashboard' })
  message: string;

  @ApiProperty({ type: AccountantDashboardDataDto })
  data: AccountantDashboardDataDto;
}

export class AccountantTopProductsDataDto {
  @ApiProperty({ example: 'Nov 11 - Nov 18' })
  periodLabel: string;

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  products: {
    productId: number;
    name: string;
    revenue: number;
    unitsSold: number;
  }[];
}

export class AccountantTopProductsResponseDto {
  @ApiProperty({ example: 'Top products retrieved' })
  message: string;

  @ApiProperty({ type: AccountantTopProductsDataDto })
  data: AccountantTopProductsDataDto;
}

export class AccountantTopProductsExportDto {
  @ApiProperty({ example: 'Top products export' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: {
      periodLabel: { type: 'string' },
      filename: { type: 'string' },
      csv: { type: 'string' },
      products: { type: 'array' },
    },
  })
  data: {
    periodLabel: string;
    filename: string;
    csv: string;
    products: AccountantTopProductsDataDto['products'];
  };
}

export class ExpenseDto {
  @ApiProperty({ example: 1 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 15000 })
  amount: number;

  @ApiPropertyOptional({ example: 'Utilities' })
  category?: string | null;

  @ApiPropertyOptional({ example: 'Generator diesel' })
  description?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ example: 'Chidera Azuike' })
  recordedBy: string;
}

export class ExpenseCreatedResponseDto {
  @ApiProperty({ example: 'Expense recorded' })
  message: string;

  @ApiProperty({ type: ExpenseDto })
  data: ExpenseDto;
}

export class ExpensesListResponseDto {
  @ApiProperty({ example: 'Expenses retrieved' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: {
      total: { type: 'number' },
      totalAmount: { type: 'number' },
      items: { type: 'array' },
    },
  })
  data: {
    total: number;
    totalAmount: number;
    items: ExpenseDto[];
  };
}

export class AccountantTransactionsResponseDto {
  @ApiProperty({ example: 'Transactions retrieved' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: {
      total: { type: 'number' },
      page: { type: 'number' },
      limit: { type: 'number' },
      items: { type: 'array' },
    },
  })
  data: {
    total: number;
    page: number;
    limit: number;
    items: unknown[];
  };
}

export class AccountantClockStatusResponseDto {
  @ApiProperty({ example: 'Clocked in' })
  message: string;

  @ApiProperty({
    type: 'object',
    properties: { isOnline: { type: 'boolean' } },
  })
  data: { isOnline: boolean };
}
