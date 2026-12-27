import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AuthUser } from '@app/decorator';
import {
  AccountantExpensesQueryDto,
  AccountantReportQueryDto,
  AccountantTopProductsQueryDto,
  AccountantTransactionsQueryDto,
  CreateExpenseDto,
  ManagerReportPeriod,
  UpdateExpenseDto,
} from '@app/dto';
import {
  PrismaService,
  paginatedServiceResponse,
  serviceResponse,
} from '@app/service';
import {
  paymentMethodLabelAccountant,
  percentChange,
} from '../manager/manager-report.util';
import { StoreAnalyticsService } from '../reports/store-analytics.service';
import { DualWriteService } from '../stores/dual-write.service';

@Injectable()
export class AccountantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analytics: StoreAnalyticsService,
    private readonly dual: DualWriteService,
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  private resolveRange(
    period?: ManagerReportPeriod,
    fromStr?: string,
    toStr?: string,
  ) {
    return this.analytics.resolveDateRange(period, fromStr, toStr);
  }

  async getDashboard(user: AuthUser, query: AccountantReportQueryDto) {
    const storeId = this.storeId(user);
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    const end = new Date();

    const [
      store,
      accountant,
      current,
      previous,
      currentExpenses,
      previousExpenses,
      salesTrend,
      topProducts,
      paymentMethods,
      recentTransactions,
    ] = await Promise.all([
      this.prisma.store.findUnique({
        where: { id: storeId },
        select: { id: true, name: true, storeId: true },
      }),
      this.prisma.user.findUnique({
        where: { id: user.id },
        select: { name: true, role: true, isOnline: true },
      }),
      this.analytics.aggregatePeriod(storeId, range.start, end),
      this.analytics.aggregatePeriod(
        storeId,
        range.previousStart,
        range.previousEnd,
      ),
      this.analytics.sumExpenses(storeId, range.start, end),
      this.analytics.sumExpenses(
        storeId,
        range.previousStart,
        range.previousEnd,
      ),
      this.analytics.buildSalesTrend(storeId, ManagerReportPeriod.WEEKLY),
      this.analytics.fetchTopProducts(
        storeId,
        this.analytics.periodDays(period),
        4,
      ),
      this.analytics.paymentBreakdown(
        storeId,
        range.start,
        end,
        paymentMethodLabelAccountant,
      ),
      this.analytics.fetchRecentTransactions(storeId, 5),
    ]);

    const netCurrent = current.revenue - currentExpenses;
    const netPrevious = previous.revenue - previousExpenses;

    return serviceResponse({
      message: 'Accountant dashboard',
      data: {
        date: new Date().toISOString().split('T')[0],
        store: {
          name: store!.name,
          storeId: store!.storeId,
        },
        accountant: accountant!,
        period,
        periodLabel: range.label,
        totalRevenue: {
          value: current.revenue,
          changePercent: percentChange(current.revenue, previous.revenue),
        },
        netBalance: {
          value: netCurrent,
          changePercent: percentChange(netCurrent, netPrevious),
        },
        totalExpenses: {
          value: currentExpenses,
          changePercent: percentChange(currentExpenses, previousExpenses),
        },
        totalTransactions: {
          value: current.transactions,
          changePercent: percentChange(
            current.transactions,
            previous.transactions,
          ),
        },
        totalItemsSold: {
          value: current.itemsSold,
          changePercent: percentChange(current.itemsSold, previous.itemsSold),
        },
        averageOrderValue: {
          value: current.averageOrderValue,
          changePercent: percentChange(
            current.averageOrderValue,
            previous.averageOrderValue,
          ),
        },
        salesTrend,
        topProducts,
        paymentMethods: paymentMethods.methods,
        paymentMethodsTotal: paymentMethods.totalCount,
        recentTransactions,
      },
    });
  }

  async getReportsOverview(user: AuthUser, query: AccountantReportQueryDto) {
    return this.getDashboard(user, query);
  }

  async getChart(user: AuthUser, query: AccountantReportQueryDto) {
    const storeId = this.storeId(user);
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    const end = new Date();

    const [salesTrend, paymentMethods] = await Promise.all([
      this.analytics.buildSalesTrend(storeId, ManagerReportPeriod.WEEKLY),
      this.analytics.paymentBreakdown(
        storeId,
        range.start,
        end,
        paymentMethodLabelAccountant,
      ),
    ]);

    return serviceResponse({
      message: 'Chart retrieved',
      data: {
        period,
        periodLabel: range.label,
        salesChart: salesTrend,
        paymentMethods: paymentMethods.methods,
        paymentMethodsTotal: paymentMethods.totalCount,
      },
    });
  }

  async topProducts(user: AuthUser, query: AccountantTopProductsQueryDto) {
    const storeId = this.storeId(user);
    const range = this.resolveRange(query.period, query.from, query.to);
    const end = query.to ? new Date(query.to) : new Date();
    if (query.to) end.setHours(23, 59, 59, 999);

    const products = await this.analytics.fetchTopProductsInRange(
      storeId,
      range.start,
      end,
      query.limit ?? 20,
    );

    return serviceResponse({
      message: 'Top products retrieved',
      data: { periodLabel: range.label, products },
    });
  }

  exportTopProducts(user: AuthUser, query: AccountantTopProductsQueryDto) {
    return this.topProducts(user, {
      ...query,
      limit: query.limit ?? 100,
    }).then((res) => {
      const { periodLabel, products } = res.data;
      const header = 'Product,Units Sold,Revenue';
      const rows = products.map(
        (p) => `"${p.name.replace(/"/g, '""')}",${p.unitsSold},${p.revenue}`,
      );
      const csv = [header, ...rows].join('\n');
      const safeLabel = periodLabel.replace(/[^a-zA-Z0-9]/g, '-');
      return serviceResponse({
        message: 'Top products export',
        data: {
          periodLabel,
          filename: `top-products-${safeLabel}.csv`,
          csv,
          products,
        },
      });
    });
  }

  listTransactions(user: AuthUser, query: AccountantTransactionsQueryDto) {
    const storeId = this.storeId(user);
    const range = this.resolveRange(query.period, query.from, query.to);
    const end = query.to ? new Date(query.to) : new Date();
    if (query.to) end.setHours(23, 59, 59, 999);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    return this.analytics
      .listTransactions(storeId, range.start, end, page, limit, {
        q: query.q,
      })
      .then((result) =>
        paginatedServiceResponse({
          message: 'Transactions retrieved',
          data: result.items,
          total: result.total,
          page,
          limit,
        }),
      );
  }

  async createExpense(user: AuthUser, dto: CreateExpenseDto) {
    const storeId = this.storeId(user);
    const expense = await this.prisma.expense.create({
      data: {
        storeId,
        userId: user.id,
        amount: dto.amount,
        category: dto.category,
        description: dto.description,
      },
      include: { user: { select: { name: true } } },
    });

    await this.dual.create(storeId, 'expense', {
      id: expense.id,
      storeId,
      userId: user.id,
      amount: dto.amount,
      category: dto.category,
      description: dto.description,
    });

    return serviceResponse({
      message: 'Expense recorded',
      data: {
        id: expense.id,
        amount: Number(expense.amount),
        category: expense.category,
        description: expense.description,
        createdAt: expense.createdAt,
        recordedBy: expense.user.name,
      },
    });
  }

  async listExpenses(user: AuthUser, query: AccountantExpensesQueryDto) {
    const storeId = this.storeId(user);
    const range = this.resolveRange(query.period, query.from, query.to);
    const end = query.to ? new Date(query.to) : new Date();
    if (query.to) end.setHours(23, 59, 59, 999);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      storeId,
      createdAt: { gte: range.start, lte: end },
    };

    const [items, total, sum] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.expense.count({ where }),
      this.prisma.expense.aggregate({
        where,
        _sum: { amount: true },
      }),
    ]);

    return paginatedServiceResponse({
      message: 'Expenses retrieved',
      data: items.map((e) => ({
        id: e.id,
        amount: Number(e.amount),
        category: e.category,
        description: e.description,
        createdAt: e.createdAt,
        recordedBy: e.user.name,
      })),
      total,
      page,
      limit,
      metadata: { totalAmount: Number(sum._sum.amount ?? 0) },
    });
  }

  async updateExpense(user: AuthUser, id: string, dto: UpdateExpenseDto) {
    const storeId = this.storeId(user);
    const existing = await this.prisma.expense.findFirst({
      where: { id, storeId },
    });
    if (!existing) throw new NotFoundException('Expense not found');

    const expense = await this.prisma.expense.update({
      where: { id },
      data: {
        amount: dto.amount,
        category: dto.category,
        description: dto.description,
      },
      include: { user: { select: { name: true } } },
    });

    await this.dual.update(
      storeId,
      'expense',
      { id },
      {
        amount: dto.amount,
        category: dto.category,
        description: dto.description,
      },
    );

    return serviceResponse({
      message: 'Expense updated',
      data: {
        id: expense.id,
        amount: Number(expense.amount),
        category: expense.category,
        description: expense.description,
        createdAt: expense.createdAt,
        recordedBy: expense.user.name,
      },
    });
  }

  async deleteExpense(user: AuthUser, id: string) {
    const storeId = this.storeId(user);
    const existing = await this.prisma.expense.findFirst({
      where: { id, storeId },
    });
    if (!existing) throw new NotFoundException('Expense not found');

    await this.prisma.expense.delete({ where: { id } });
    await this.dual.delete(storeId, 'expense', { id });
    return serviceResponse({ message: 'Expense deleted', data: { id } });
  }

  async exportExpenses(user: AuthUser, query: AccountantExpensesQueryDto) {
    const list = await this.listExpenses(user, {
      ...query,
      page: 1,
      limit: query.limit ?? 500,
    });
    const items = (Array.isArray(list.data) ? list.data : []) as {
      category: string | null;
      amount: number;
      description: string | null;
      createdAt: Date;
      recordedBy: string;
    }[];
    const header = 'Category,Amount,Description,Recorded By,Date';
    const rows = items.map(
      (e) =>
        `"${(e.category ?? '').replace(/"/g, '""')}",${e.amount},"${(e.description ?? '').replace(/"/g, '""')}","${e.recordedBy}",${new Date(e.createdAt).toISOString()}`,
    );
    return serviceResponse({
      message: 'Expenses export ready',
      data: {
        filename: 'expenses.csv',
        csv: [header, ...rows].join('\n'),
        rowCount: items.length,
      },
    });
  }

  async clockIn(user: AuthUser) {
    await this.prisma.user.update({
      where: { id: user.id },
      data: { isOnline: true, lastLoginAt: new Date() },
    });
    return serviceResponse({
      message: 'Clocked in',
      data: { isOnline: true },
    });
  }

  async clockOut(user: AuthUser) {
    await this.prisma.user.update({
      where: { id: user.id },
      data: { isOnline: false },
    });
    return serviceResponse({
      message: 'Clocked out',
      data: { isOnline: false },
    });
  }
}
