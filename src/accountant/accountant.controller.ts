import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  AccountantReportQueryDto,
  AccountantTopProductsQueryDto,
  AccountantTransactionsQueryDto,
  AccountantExpensesQueryDto,
  CreateExpenseDto,
  UpdateExpenseDto,
  AccountantDashboardResponseDto,
  AccountantTopProductsResponseDto,
  AccountantTopProductsExportDto,
  AccountantTransactionsResponseDto,
  ExpenseCreatedResponseDto,
  ExpensesListResponseDto,
  AccountantClockStatusResponseDto,
} from '@app/dto';
import { AccountantService } from './accountant.service';

@ApiBearerAuth('access-token')
@ApiTags('Accountant')
@Roles(UserRole.ACCOUNTANT)
@Controller('accountant')
export class AccountantController {
  constructor(private readonly accountant: AccountantService) {}

  @Get('session')
  @ApiOperation({
    summary: 'Accountant dashboard (financial overview)',
    description:
      'Revenue, net balance (revenue − expenses), transactions, items sold, AOV with % change, weekly sales chart, top products, payment methods (Cash/Transfer/POS), and recent transactions.',
  })
  @ApiOkResponse({ type: AccountantDashboardResponseDto })
  session(
    @CurrentUser() user: AuthUser,
    @Query() query: AccountantReportQueryDto,
  ) {
    return this.accountant.getDashboard(user, query);
  }

  @Get('reports/overview')
  @ApiOperation({ summary: 'Financial reports overview (alias of session)' })
  @ApiOkResponse({ type: AccountantDashboardResponseDto })
  reportsOverview(
    @CurrentUser() user: AuthUser,
    @Query() query: AccountantReportQueryDto,
  ) {
    return this.accountant.getReportsOverview(user, query);
  }

  @Get('reports/chart')
  @ApiOperation({
    summary: 'Sales chart and payment methods breakdown',
    description:
      'Weekly sales trend chart and payment method breakdown for the accountant dashboard.',
  })
  @ApiOkResponse({
    description: 'Chart and payment methods data',
    schema: {
      example: {
        message: 'Chart retrieved',
        data: {
          period: 'WEEKLY',
          periodLabel: 'Dec 1 - Dec 7',
          salesChart: [
            { label: 'MON', value: 1254000 },
            { label: 'TUE', value: 982000 },
          ],
          paymentMethods: [
            { method: 'CASH', label: 'Cash', count: 12, total: 485000 },
            { method: 'CARD', label: 'POS', count: 8, total: 310000 },
          ],
        },
      },
    },
  })
  chart(
    @CurrentUser() user: AuthUser,
    @Query() query: AccountantReportQueryDto,
  ) {
    return this.accountant.getChart(user, query);
  }

  @Get('reports/top-products')
  @ApiOperation({
    summary: 'Top performing products',
    description: 'Filter by period or custom from/to dates.',
  })
  @ApiOkResponse({ type: AccountantTopProductsResponseDto })
  topProducts(
    @CurrentUser() user: AuthUser,
    @Query() query: AccountantTopProductsQueryDto,
  ) {
    return this.accountant.topProducts(user, query);
  }

  @Get('reports/top-products/export')
  @ApiOperation({
    summary: 'Export top products as CSV',
    description: 'Returns CSV text and filename for download/share.',
  })
  @ApiOkResponse({ type: AccountantTopProductsExportDto })
  exportTopProducts(
    @CurrentUser() user: AuthUser,
    @Query() query: AccountantTopProductsQueryDto,
  ) {
    return this.accountant.exportTopProducts(user, query);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Paginated transaction history' })
  @ApiOkResponse({ type: AccountantTransactionsResponseDto })
  transactions(
    @CurrentUser() user: AuthUser,
    @Query() query: AccountantTransactionsQueryDto,
  ) {
    return this.accountant.listTransactions(user, query);
  }

  @Post('expenses')
  @ApiOperation({ summary: 'Record a store expense (+ Expense button)' })
  @ApiCreatedResponse({ type: ExpenseCreatedResponseDto })
  createExpense(@CurrentUser() user: AuthUser, @Body() dto: CreateExpenseDto) {
    return this.accountant.createExpense(user, dto);
  }

  @Get('expenses')
  @ApiOperation({ summary: 'List expenses for a period' })
  @ApiOkResponse({ type: ExpensesListResponseDto })
  listExpenses(
    @CurrentUser() user: AuthUser,
    @Query() query: AccountantExpensesQueryDto,
  ) {
    return this.accountant.listExpenses(user, query);
  }

  @Get('expenses/export')
  @ApiOperation({ summary: 'Export expenses as CSV' })
  exportExpenses(
    @CurrentUser() user: AuthUser,
    @Query() query: AccountantExpensesQueryDto,
  ) {
    return this.accountant.exportExpenses(user, query);
  }

  @Patch('expenses/:id')
  @ApiOperation({ summary: 'Update an expense' })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  updateExpense(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.accountant.updateExpense(user, id, dto);
  }

  @Delete('expenses/:id')
  @ApiOperation({ summary: 'Delete an expense' })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  deleteExpense(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.accountant.deleteExpense(user, id);
  }

  @Post('clock-in')
  @ApiOperation({ summary: 'Clock in' })
  @ApiOkResponse({ type: AccountantClockStatusResponseDto })
  clockIn(@CurrentUser() user: AuthUser) {
    return this.accountant.clockIn(user);
  }

  @Post('clock-out')
  @ApiOperation({ summary: 'Clock out' })
  @ApiOkResponse({ type: AccountantClockStatusResponseDto })
  clockOut(@CurrentUser() user: AuthUser) {
    return this.accountant.clockOut(user);
  }
}
