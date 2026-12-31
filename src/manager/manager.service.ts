import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryAdjustmentType,
  Prisma,
  SaleStatus,
  UserRole,
} from '@prisma/client';
import { AuthUser } from '@app/decorator';
import {
  AdjustStockDto,
  AdjustmentActionDto,
  BulkCreateStaffDto,
  CreateProductDto,
  CreateStaffDto,
  ManagerInventoryQueryDto,
  ManagerReportPeriod,
  ManagerReportQueryDto,
  ManagerStaffQueryDto,
  ManagerTopProductsQueryDto,
  ManagerTransactionsQueryDto,
  RefundSaleDto,
  UpdateProductDto,
  UpdateStaffDto,
} from '@app/dto';
import { STAFF_ROLE_LABELS } from '@app/enum';
import {
  PrismaService,
  paginatedServiceResponse,
  serviceResponse,
} from '@app/service';
import { StoresService } from '../stores/stores.service';
import { ProductsService } from '../products/products.service';
import { InventoryService } from '../inventory/inventory.service';
import { StoreAnalyticsService } from '../reports/store-analytics.service';
import { UsersService } from '../users/users.service';
import { SalesService } from '../sales/sales.service';
import {
  formatTime,
  paymentMethodLabel,
  percentChange,
} from './manager-report.util';
import { SubscriptionService } from '../subscriptions/subscription.service';

@Injectable()
export class ManagerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stores: StoresService,
    private readonly products: ProductsService,
    private readonly inventory: InventoryService,
    private readonly analytics: StoreAnalyticsService,
    private readonly users: UsersService,
    private readonly sales: SalesService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  listAdjustments(
    user: AuthUser,
    productId?: string,
    status?: string,
    query?: any,
  ) {
    return this.inventory.listAdjustments(
      user,
      productId,
      status as any,
      query,
    );
  }
  getAdjustmentById(user: AuthUser, id: string) {
    return this.inventory.getAdjustmentById(user, id);
  }
  hasPendingAdjustment(user: AuthUser) {
    return this.inventory.hasPendingAdjustment(user);
  }
  approveAdjustment(user: AuthUser, id: string, dto: AdjustmentActionDto) {
    if (dto.action !== 'APPROVE') {
      throw new BadRequestException("Use the reject endpoint for 'REJECT'.");
    }
    return this.inventory.approveRejectAdjustment(user, id, 'APPROVE');
  }
  rejectAdjustment(user: AuthUser, id: string, dto: AdjustmentActionDto) {
    if (dto.action !== 'REJECT') {
      throw new BadRequestException("Use the approve endpoint for 'APPROVE'.");
    }
    return this.inventory.approveRejectAdjustment(
      user,
      id,
      'REJECT',
      dto.rejectionReason,
    );
  }
  async getCashierSalesPerformance(
    user: AuthUser,
    cashierId: string,
    period?: string,
  ) {
    const storeId = this.storeId(user);
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        storeId: true,
        name: true,
        settings: { select: { receiptLogoUrl: true } },
      },
    });
    if (!store) throw new NotFoundException('Store not found');

    const cashier = await this.prisma.user.findFirst({
      where: {
        storeId: store.id,
        role: UserRole.CASHIER,
        username: `${store.id}/${cashierId}`,
      },
      select: { id: true, name: true, username: true },
    });
    if (!cashier)
      throw new NotFoundException('Cashier not found in this store');

    const p = period ?? '30d';
    let from: Date;
    switch (p) {
      case '7d':
        from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
        break;
      default:
        from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        break;
    }
    const now = new Date();

    const sales = await this.prisma.sale.findMany({
      where: {
        storeId: store.id,
        userId: cashier.id,
        status: { in: [SaleStatus.COMPLETED, SaleStatus.PARTIALLY_REFUNDED] },
        createdAt: { gte: from, lte: now },
      },
      include: { items: true },
      orderBy: { createdAt: 'asc' },
    });

    const chartMap = new Map<string, { label: string; value: number }>();
    for (const s of sales) {
      const label = formatTime(s.createdAt).slice(0, 3).toUpperCase();
      const entry = chartMap.get(label) || { label, value: 0 };
      entry.value += Number(s.totalAmount);
      chartMap.set(label, entry);
    }
    const salesChart = Array.from(chartMap.values());

    const itemMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        unitsScanned: number;
        salesTotal: number;
      }
    >();
    for (const s of sales) {
      for (const item of s.items) {
        const key = item.productId;
        const entry = itemMap.get(key) || {
          productId: item.productId,
          productName: item.productName,
          unitsScanned: 0,
          salesTotal: 0,
        };
        entry.unitsScanned += item.quantity;
        entry.salesTotal += Number(item.totalPrice);
        itemMap.set(key, entry);
      }
    }
    const topItemsScanned = Array.from(itemMap.values())
      .sort((a, b) => b.unitsScanned - a.unitsScanned)
      .slice(0, 10);

    const methodMap = new Map<
      string,
      { method: string; label: string; count: number; total: number }
    >();
    for (const s of sales) {
      const entry = methodMap.get(s.paymentMethod) || {
        method: s.paymentMethod,
        label: s.paymentMethod,
        count: 0,
        total: 0,
      };
      entry.count += 1;
      entry.total += Number(s.totalAmount);
      methodMap.set(s.paymentMethod, entry);
    }
    const paymentMethods = Array.from(methodMap.values());

    const transactions = sales.map((s: any) => ({
      id: s.id,
      receiptNumber: s.receiptNumber,
      totalAmount: Number(s.totalAmount),
      cashierName: cashier.name,
      storeName: store.name,
      storeId: store.storeId,
      paymentMethod: s.paymentMethod,
      itemCount: s.itemCount ?? s.items.length,
      date: s.createdAt,
      time: formatTime(s.createdAt),
      receiptLogoUrl: store.settings?.receiptLogoUrl ?? null,
      items: s.items.map((item: any) => ({
        productId: item.productId,
        productName: item.product?.name ?? item.productName,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
      })),
    }));

    return serviceResponse({
      message: 'Cashier sales performance',
      data: {
        cashier: { id: cashier.id, name: cashier.name },
        period: p,
        salesChart,
        topItemsScanned,
        paymentMethods,
        transactions,
        transactionsCount: transactions.length,
        transactionsTotal: transactions.reduce(
          (sum, t) => sum + t.totalAmount,
          0,
        ),
      },
    });
  }

  getAdjustmentReasons() {
    const ADD_REASONS = [
      {
        value: 'RESTOCK',
        label: 'Restocking',
        description: 'New products entry',
      },
      {
        value: 'OTHER',
        label: 'Replacement',
        description: 'Replaced product units (add note if needed)',
      },
      {
        value: 'RETURN',
        label: 'Returned',
        description: 'Returned from customers',
      },
      {
        value: 'EXPIRED',
        label: 'Expiration (replace)',
        description: 'Replaced expired units',
      },
    ];
    const REMOVE_REASONS = [
      { value: 'DAMAGED', label: 'Damaged', description: 'Damaged units' },
      { value: 'EXPIRED', label: 'Expired', description: 'Expired units' },
      {
        value: 'LOST',
        label: 'Theft / Loss',
        description: 'Stolen or lost units',
      },
    ];
    return serviceResponse({
      message: 'Adjustment reasons',
      data: {
        add: { type: 'ADD', reasons: ADD_REASONS },
        remove: { type: 'REMOVE', reasons: REMOVE_REASONS },
      },
    });
  }

  async getDashboard(
    user: AuthUser,
    period: ManagerReportPeriod = ManagerReportPeriod.TODAY,
  ) {
    const storeId = this.storeId(user);
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      include: { business: { select: { name: true } }, settings: true },
    });
    if (!store) throw new NotFoundException('Store not found');

    const range = this.analytics.resolvePeriod(period);
    const end = new Date();

    const [
      current,
      previous,
      currentExpenses,
      previousExpenses,
      salesTrend,
      topProducts,
      recentSales,
      paymentMethods,
      recentExpenses,
      cashiersTotal,
      cashiersOnline,
      managerRow,
      totalProducts,
      lowStock,
    ] = await Promise.all([
      this.analytics.aggregatePeriod(storeId, range.start, end),
      this.analytics.aggregatePeriod(
        storeId,
        range.previousStart,
        range.previousEnd,
      ),
      this.analytics.sumExpenses
        ? this.analytics.sumExpenses(storeId, range.start, end)
        : Promise.resolve(0),
      this.analytics.sumExpenses
        ? this.analytics.sumExpenses(
            storeId,
            range.previousStart,
            range.previousEnd,
          )
        : Promise.resolve(0),
      this.analytics.buildSalesTrend(storeId, period),
      this.analytics.fetchTopProducts(
        storeId,
        this.analytics.periodDays(period),
        10,
      ),
      this.analytics.fetchRecentTransactions(storeId, 8),
      this.analytics.paymentBreakdown(
        storeId,
        range.start,
        end,
        paymentMethodLabel,
      ),
      this.prisma.expense.findMany({
        where: { storeId, createdAt: { gte: range.start, lte: end } },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.user.count({
        where: { storeId, role: UserRole.CASHIER, active: true },
      }),
      this.prisma.user.count({
        where: {
          storeId,
          role: UserRole.CASHIER,
          active: true,
          isOnline: true,
        },
      }),
      this.prisma.user.findUnique({
        where: { id: user.id },
        select: { name: true, isOnline: true, role: true },
      }),
      this.prisma.product.count({ where: { storeId, active: true } }),
      this.analytics.countLowStock(storeId),
    ]);

    const netCurrent = current.revenue - currentExpenses;
    const netPrevious = previous.revenue - previousExpenses;

    return serviceResponse({
      message: 'Manager dashboard',
      data: {
        businessName: store.business?.name ?? 'Business',
        store: {
          id: store.id,
          name: store.name,
          storeId: store.storeId,
          location: store.location,
          address: store.address,
        },
        manager: {
          name: managerRow?.name ?? user.username ?? 'Manager',
          role: managerRow?.role ?? UserRole.MANAGER,
          isOnline: managerRow?.isOnline ?? false,
        },
        period,
        periodLabel: range.label,
        storeId: store.storeId,
        totalRevenue: {
          value: current.revenue,
          changePercent: percentChange(current.revenue, previous.revenue),
        },
        totalTransactions: {
          value: current.transactions,
          changePercent: percentChange(
            current.transactions,
            previous.transactions,
          ),
        },
        transactionsCount: recentSales.length,
        transactions: recentSales.map((s: any) => ({
          id: s.id,
          receiptNumber: s.receiptNumber,
          totalAmount: Number(s.totalAmount),
          cashierName: s.cashierName ?? 'Unknown',
          storeName: store.name,
          storeId: store.storeId,
          paymentMethod: s.paymentMethod,
          itemCount: s.itemCount,
          date: s.soldAt,
          time: formatTime(s.soldAt),
          receiptLogoUrl: store.settings?.receiptLogoUrl ?? null,
          items: s.items.map((item: any) => ({
            productId: item.productId,
            productName: item.product?.name ?? item.productName,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            totalPrice: Number(item.totalPrice),
          })),
        })),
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
        totalProducts,
        totalCustomers: current.transactions,
        lowStock,
        totalExpenses: {
          value: currentExpenses,
          changePercent: percentChange(currentExpenses, previousExpenses),
        },
        netBalance: {
          value: netCurrent,
          changePercent: percentChange(netCurrent, netPrevious),
        },
        paymentMethods: paymentMethods.methods,
        paymentMethodsTotal: paymentMethods.totalCount,
        recentExpenses: recentExpenses.map((e: any) => ({
          id: e.id,
          amount: Number(e.amount),
          category: e.category,
          description: e.description,
          storeName: store.name,
          storeId: store.storeId,
          recordedBy: e.user?.name ?? 'Unknown',
          createdAt: e.createdAt,
        })),
        salesTrend,
        topProducts,
        recentTransactions: recentSales.map((s: any) => ({
          id: s.id,
          receiptNumber: s.receiptNumber,
          totalAmount: Number(s.totalAmount),
          cashierName: s.cashierName ?? 'Unknown',
          storeName: store.name,
          storeId: store.storeId,
          paymentMethod: s.paymentMethod,
          itemCount: s.itemCount,
          date: s.soldAt,
          time: formatTime(s.soldAt),
          receiptLogoUrl: store.settings?.receiptLogoUrl ?? null,
          items: s.items.map((item: any) => ({
            productId: item.productId,
            productName: item.product?.name ?? item.productName,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            totalPrice: Number(item.totalPrice),
          })),
        })),
        stats: {
          totalSalesToday: current.revenue,
          totalTransactionsToday: current.transactions,
          totalProducts,
          lowStockCount: lowStock.alertTotal,
          lowStock,
          activeCashiers: cashiersOnline,
          totalCashiers: cashiersTotal,
        },
      },
    });
  }

  async getFinancialOverview(user: AuthUser, query: ManagerReportQueryDto) {
    const storeId = this.storeId(user);

    // Gate: reports level from plan features
    const reportsLevel = await this.subscriptions.getReportsLevel(storeId);
    if (reportsLevel === 'basic') {
      // Basic plan: only daily/weekly summary, no custom range
      if (
        query.period &&
        query.period !== ManagerReportPeriod.TODAY &&
        query.period !== ManagerReportPeriod.WEEKLY
      ) {
        throw new ForbiddenException(
          'Custom date range reports require Pro or Enterprise plan.',
        );
      }
    }

    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    const end = new Date();

    const [
      current,
      previous,
      salesTrend,
      topProducts,
      paymentMethods,
      recentTransactions,
    ] = await Promise.all([
      this.analytics.aggregatePeriod(storeId, range.start, end),
      this.analytics.aggregatePeriod(
        storeId,
        range.previousStart,
        range.previousEnd,
      ),
      this.analytics.buildSalesTrend(storeId, period),
      this.analytics.fetchTopProducts(
        storeId,
        this.analytics.periodDays(period),
        4,
      ),
      this.analytics.paymentBreakdown(
        storeId,
        range.start,
        end,
        paymentMethodLabel,
      ),
      this.analytics.fetchRecentTransactions(storeId, 5),
    ]);

    return serviceResponse({
      message: 'Financial overview retrieved',
      data: {
        period,
        periodLabel: range.label,
        from: range.start.toISOString().split('T')[0],
        to: end.toISOString().split('T')[0],
        totalRevenue: {
          value: current.revenue,
          changePercent: percentChange(current.revenue, previous.revenue),
        },
        totalTransactions: {
          value: current.transactions,
          changePercent: percentChange(
            current.transactions,
            previous.transactions,
          ),
        },
        transactionsCount: recentTransactions.length,
        transactions: recentTransactions,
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

  async listStaffWithSales(user: AuthUser, query: ManagerStaffQueryDto) {
    const storeId = this.storeId(user);
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const activeFilter =
      query.active === 'true'
        ? true
        : query.active === 'false'
          ? false
          : undefined;

    const where: Prisma.UserWhereInput = {
      storeId,
      role: query.role
        ? query.role
        : {
            in: [
              UserRole.CASHIER,
              UserRole.INVENTORY_MANAGER,
              UserRole.ACCOUNTANT,
            ],
          },
      ...(activeFilter !== undefined ? { active: activeFilter } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { username: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const [overview, staff, total] = await Promise.all([
      this.staffOverviewCounts(storeId),
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
          active: true,
          isOnline: true,
          email: true,
          phone: true,
        },
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    const members = await Promise.all(
      staff.map(async (s) => {
        let salesTotalToday = 0;
        if (s.role === UserRole.CASHIER) {
          const agg = await this.prisma.sale.aggregate({
            where: {
              storeId,
              userId: s.id,
              createdAt: { gte: start },
              status: SaleStatus.COMPLETED,
            },
            _sum: { totalAmount: true },
          });
          salesTotalToday = Number(agg._sum.totalAmount ?? 0);
        }
        return { ...s, salesTotalToday };
      }),
    );

    return serviceResponse({
      message: 'Staff list',
      data: { overview, members },
      metadata: {
        currentPage: page,
        totalPage: total === 0 ? 0 : Math.ceil(total / limit),
        limit,
        total,
      },
    });
  }

  getAssignableStaffRoles() {
    const roles = [
      UserRole.CASHIER,
      UserRole.INVENTORY_MANAGER,
      UserRole.ACCOUNTANT,
    ]
      .map((value) => ({ value, ...STAFF_ROLE_LABELS[value]! }))
      .filter(Boolean);

    return serviceResponse({ message: 'Assignable roles', data: roles });
  }

  async getStaff(user: AuthUser, id: string) {
    const storeId = this.storeId(user);
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const staff = await this.prisma.user.findFirst({
      where: { id, storeId },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        active: true,
        isOnline: true,
        email: true,
        phone: true,
      },
    });
    if (!staff) throw new NotFoundException('Staff not found');

    let salesTotalToday = 0;
    if (staff.role === UserRole.CASHIER) {
      const agg = await this.prisma.sale.aggregate({
        where: {
          storeId,
          userId: staff.id,
          createdAt: { gte: start },
          status: SaleStatus.COMPLETED,
        },
        _sum: { totalAmount: true },
      });
      salesTotalToday = Number(agg._sum.totalAmount ?? 0);
    }

    return serviceResponse({
      message: 'Staff retrieved',
      data: { ...staff, salesTotalToday },
    });
  }

  updateStaff(user: AuthUser, id: string, dto: UpdateStaffDto) {
    return this.users.update(user, id, dto);
  }

  async deactivateStaff(user: AuthUser, id: string) {
    const storeId = this.storeId(user);
    const staff = await this.prisma.user.findFirst({
      where: {
        id,
        storeId,
        role: {
          in: [
            UserRole.CASHIER,
            UserRole.INVENTORY_MANAGER,
            UserRole.ACCOUNTANT,
          ],
        },
      },
    });
    if (!staff) throw new NotFoundException('Staff not found');

    const updated = await this.prisma.user.update({
      where: { id },
      data: { active: false, isOnline: false },
      select: { id: true, name: true, role: true, active: true },
    });

    return serviceResponse({
      message: 'Staff deactivated',
      data: updated,
    });
  }

  staffCounts(user: AuthUser) {
    const storeId = this.storeId(user);
    return this.staffOverviewCounts(storeId).then((overview) =>
      serviceResponse({ message: 'Staff counts', data: overview }),
    );
  }

  createStaff(user: AuthUser, dto: CreateStaffDto) {
    return this.prisma.store
      .findUnique({
        where: { id: this.storeId(user) },
        select: { storeId: true },
      })
      .then((s) => this.stores.addMember(user, s!.storeId, dto));
  }

  createStaffTeam(user: AuthUser, dto: BulkCreateStaffDto) {
    return this.stores.createTeam(user, this.storeId(user), dto);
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

  async inventorySummary(user: AuthUser) {
    const storeId = this.storeId(user);
    const rows = await this.prisma.inventory.findMany({
      where: { storeId, product: { active: true } },
      include: { product: true },
    });
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const r of rows) {
      if (r.quantity <= 0) outOfStock++;
      else if (r.quantity <= r.product.lowStockThreshold) lowStock++;
      else inStock++;
    }
    return serviceResponse({
      message: 'Inventory summary',
      data: {
        totalProducts: rows.length,
        inStock,
        lowStock,
        outOfStock,
      },
    });
  }

  async listInventoryProducts(user: AuthUser, query: ManagerInventoryQueryDto) {
    const storeId = this.storeId(user);
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;

    const where: Prisma.InventoryWhereInput = {
      storeId,
      product: { active: true },
      ...(query.q
        ? {
            OR: [
              { product: { name: { contains: query.q, mode: 'insensitive' } } },
              {
                product: {
                  barcode: { contains: query.q, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.inventory.findMany({
        where,
        include: { product: true },
        orderBy: { product: { name: 'asc' } },
        skip,
        take: limit,
      }),
      this.prisma.inventory.count({ where }),
    ]);

    return paginatedServiceResponse({
      message: 'Products',
      data: rows.map((r) => this.mapInventoryRow(r)),
      total,
      page,
      limit,
    });
  }

  getProduct(user: AuthUser, productId: string) {
    return this.products.findOne(user, productId).then((res) =>
      serviceResponse({
        message: res.message,
        data: this.mapProductDetail(res.data),
      }),
    );
  }

  updateProduct(
    user: AuthUser,
    productId: string,
    dto: UpdateProductDto,
    image?: Express.Multer.File,
  ) {
    return this.products.update(user, productId, dto, image).then((res) =>
      serviceResponse({
        message: res.message,
        data: this.mapProductDetail(res.data),
      }),
    );
  }

  previewAdjustStock(
    user: AuthUser,
    productId: string,
    type: InventoryAdjustmentType | 'SET',
    quantity: number,
  ) {
    const storeId = this.storeId(user);
    return this.prisma.product
      .findFirst({
        where: { id: productId, storeId },
        include: { inventory: true },
      })
      .then((product) => {
        if (!product) throw new NotFoundException('Product not found');
        const currentStock = product.inventory?.quantity ?? 0;

        let newStock: number;
        if (type === 'SET') {
          newStock = quantity;
        } else {
          const delta =
            type === InventoryAdjustmentType.ADD ? quantity : -quantity;
          newStock = currentStock + delta;
        }

        if (newStock < 0) {
          throw new BadRequestException(
            'Insufficient stock for this adjustment',
          );
        }
        return serviceResponse({
          message: 'Adjustment preview',
          data: {
            productId: product.id,
            productName: product.name,
            currentStock,
            type,
            quantity:
              type === 'SET' ? Math.abs(quantity - currentStock) : quantity,
            newStock,
          },
        });
      });
  }

  addProduct(
    user: AuthUser,
    dto: CreateProductDto,
    image?: Express.Multer.File,
  ) {
    return this.products.create(user, dto, image).then((result) => {
      const { photoUrl: _, ...createdProduct } = result.data;
      const inventoryDetails = this.mapProductDetail(result.data);
      return serviceResponse({
        message: result.message,
        data: { ...createdProduct, ...inventoryDetails },
      });
    });
  }

  async getProductByBarcode(user: AuthUser, barcode: string) {
    const result = await this.products.findByBarcode(user, barcode);
    return serviceResponse({
      message: result.message,
      data: this.mapProductDetail(result.data),
    });
  }

  async deleteProduct(user: AuthUser, productId: string) {
    return this.products.remove(user, productId);
  }

  adjustStock(user: AuthUser, dto: AdjustStockDto) {
    return this.inventory.adjust(user, dto);
  }

  async dailyReport(user: AuthUser, date?: string) {
    const storeId = this.storeId(user);
    const day = date ? new Date(date) : new Date();
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const [agg, byMethod] = await Promise.all([
      this.analytics.aggregatePeriod(storeId, start, end),
      this.analytics.paymentBreakdown(storeId, start, end, paymentMethodLabel),
    ]);

    return serviceResponse({
      message: 'Daily summary retrieved',
      data: {
        date: start.toISOString().split('T')[0],
        totalSales: agg.revenue,
        totalTransactions: agg.transactions,
        averageSale: agg.averageOrderValue,
        byPaymentMethod: byMethod.methods,
      },
    });
  }

  async salesChart(user: AuthUser, period: ManagerReportPeriod) {
    const storeId = this.storeId(user);
    const points = await this.analytics.buildSalesTrend(storeId, period);
    return serviceResponse({
      message: 'Sales chart',
      data: { period, points },
    });
  }

  async topProducts(user: AuthUser, query: ManagerTopProductsQueryDto) {
    const storeId = this.storeId(user);
    const period = query.period ?? ManagerReportPeriod.WEEKLY;
    const range = this.analytics.resolvePeriod(period);
    const limit = query.limit ?? 10;
    const products = await this.analytics.fetchTopProducts(
      storeId,
      this.analytics.periodDays(period),
      limit,
    );

    return serviceResponse({
      message: 'Top products retrieved',
      data: {
        periodLabel: range.label,
        products,
      },
    });
  }

  async listTransactions(user: AuthUser, query: ManagerTransactionsQueryDto) {
    const storeId = this.storeId(user);
    const range = this.analytics.resolveDateRange(
      query.period,
      query.from,
      query.to,
    );
    const end = query.to ? new Date(query.to) : range.end;
    if (query.to) end.setHours(23, 59, 59, 999);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const result = await this.analytics.listTransactions(
      storeId,
      range.start,
      end,
      page,
      limit,
      {
        q: query.q,
        status: query.status,
        paymentMethod: query.paymentMethod,
      },
    );

    return paginatedServiceResponse({
      message: 'Transactions retrieved',
      data: result.items,
      total: result.total,
      page,
      limit,
      metadata: { periodLabel: range.label },
    });
  }

  refundTransaction(user: AuthUser, saleId: string, dto: RefundSaleDto) {
    return this.sales.refund(user, saleId, dto);
  }

  getTransaction(user: AuthUser, saleId: string) {
    return this.sales.findOne(user, saleId).then((res) => {
      const sale = res.data;
      return serviceResponse({
        message: 'Transaction retrieved',
        data: {
          id: sale.id,
          receiptNumber: sale.receiptNumber,
          soldAt: sale.createdAt,
          time: formatTime(sale.soldAt),
          cashierName: sale.user.name,
          items: sale.items.map((item) => ({
            productName: item.productName,
            unitPrice: Number(item.unitPrice),
            quantity: item.quantity,
            lineTotal: Number(item.totalPrice),
          })),
          subtotal: Number(sale.subtotal),
          taxAmount: Number(sale.taxAmount),
          discountAmount: Number(sale.discountAmount),
          totalAmount: Number(sale.totalAmount),
          paymentMethod: sale.paymentMethod,
          paymentMethodLabel: paymentMethodLabel(sale.paymentMethod),
        },
      });
    });
  }

  private async staffOverviewCounts(storeId: string) {
    const staffWhere: Prisma.UserWhereInput = {
      storeId,
      role: {
        in: [UserRole.CASHIER, UserRole.INVENTORY_MANAGER, UserRole.ACCOUNTANT],
      },
    };

    const [total, active, cashiers, inventoryManagers, accountants] =
      await Promise.all([
        this.prisma.user.count({ where: staffWhere }),
        this.prisma.user.count({ where: { ...staffWhere, active: true } }),
        this.prisma.user.count({
          where: { storeId, role: UserRole.CASHIER, active: true },
        }),
        this.prisma.user.count({
          where: {
            storeId,
            role: UserRole.INVENTORY_MANAGER,
            active: true,
          },
        }),
        this.prisma.user.count({
          where: { storeId, role: UserRole.ACCOUNTANT, active: true },
        }),
      ]);

    return {
      total,
      active,
      inactive: total - active,
      cashiers,
      inventoryManagers,
      accountants,
    };
  }

  private mapInventoryRow(r: {
    quantity: number;
    product: {
      id: string;
      name: string;
      barcode: string | null;
      sellingPrice: Prisma.Decimal;
      costPrice: Prisma.Decimal;
      photoUrl: string | null;
      lowStockThreshold: number;
    };
  }) {
    return {
      id: r.product.id,
      name: r.product.name,
      barcode: r.product.barcode,
      sellingPrice: Number(r.product.sellingPrice),
      costPrice: Number(r.product.costPrice),
      unitsLeft: r.quantity,
      quantity: r.quantity,
      remainingQuantity: r.quantity,
      inStock: r.quantity > 0,
      stockStatus:
        r.quantity <= 0
          ? 'out_of_stock'
          : r.quantity <= r.product.lowStockThreshold
            ? 'low_stock'
            : 'in_stock',
      productImage: r.product.photoUrl,
    };
  }

  private mapProductDetail(product: {
    id: string;
    name: string;
    barcode: string | null;
    sellingPrice: Prisma.Decimal;
    costPrice: Prisma.Decimal;
    photoUrl: string | null;
    lowStockThreshold: number;
    inventory?: { quantity: number } | null;
  }) {
    const qty = product.inventory?.quantity ?? 0;
    return {
      id: product.id,
      name: product.name,
      barcode: product.barcode,
      sellingPrice: Number(product.sellingPrice),
      costPrice: Number(product.costPrice),
      unitsLeft: qty,
      quantity: qty,
      remainingQuantity: qty,
      inStock: qty > 0,
      stockStatus:
        qty <= 0
          ? 'out_of_stock'
          : qty <= product.lowStockThreshold
            ? 'low_stock'
            : 'in_stock',
      productImage: product.photoUrl,
    };
  }
}
