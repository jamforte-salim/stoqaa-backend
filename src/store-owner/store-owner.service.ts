import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  SaleStatus,
  SubscriptionPlan,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { AuthUser } from '@app/decorator';
import {
  CreateBusinessDto,
  CreateStaffDto,
<<<<<<< HEAD
  CreateStoreWithTeamDto,
=======
  CreateStoreDto,
  VerifyStoreDto,
>>>>>>> feature-x
  ManagerReportPeriod,
  PaginationDto,
  RefundSaleDto,
  StoreOwnerDashboardQueryDto,
  StoreOwnerExpensesQueryDto,
  StoreOwnerOrdersQueryDto,
  SetActiveStoreDto,
  UpdateBusinessDto,
  UpdateBusinessSubscriptionDto,
  UpdateOwnerNotificationsDto,
  UpdateOwnerProfileDto,
  UpdateSettingsDto,
  UpdateStaffDto,
  UpdateStoreDto,
} from '@app/dto';
import {
<<<<<<< HEAD
  isValidUniqueSixDigitPin,
=======
>>>>>>> feature-x
  isAdmin,
  paginatedServiceResponse,
  PrismaService,
  serviceResponse,
  StaffPolicy,
} from '@app/service';
import {
  formatRangeLabel,
  formatTime,
  paymentMethodLabel,
  percentChange,
} from '../manager/manager-report.util';
import { BusinessesService } from '../businesses/businesses.service';
import { StoresService } from '../stores/stores.service';
import { StoreAnalyticsService } from '../reports/store-analytics.service';
import { AuthService } from '../auth/auth.service';
import { SalesService } from '../sales/sales.service';
<<<<<<< HEAD
=======
import { SubscriptionService } from '../subscriptions/subscription.service';
>>>>>>> feature-x

@Injectable()
export class StoreOwnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businesses: BusinessesService,
    private readonly stores: StoresService,
    private readonly analytics: StoreAnalyticsService,
    private readonly auth: AuthService,
    private readonly sales: SalesService,
<<<<<<< HEAD
=======
    private readonly subscriptions: SubscriptionService,
>>>>>>> feature-x
  ) {}

  private assertOwner(user: AuthUser) {
    if (isAdmin(user)) return;
    if (user.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException('Only store owners can use this API');
    }
  }

<<<<<<< HEAD
  private ownerScope(user: AuthUser): { ownerId?: number } {
    return isAdmin(user) ? {} : { ownerId: user.id };
  }

  private async ownedStoreIds(user: AuthUser, businessId?: number) {
=======
  private ownerScope(user: AuthUser): { ownerId?: string } {
    return isAdmin(user) ? {} : { ownerId: user.id };
  }

  private async ownedStoreIds(user: AuthUser, businessId?: string) {
>>>>>>> feature-x
    const stores = await this.prisma.store.findMany({
      where: {
        ...this.ownerScope(user),
        ...(businessId ? { businessId } : {}),
      },
      select: { id: true, organizationId: true, name: true, businessId: true },
    });
    return stores;
  }

  private async resolveStoreScope(
    user: AuthUser,
<<<<<<< HEAD
    opts: { businessId?: number; organizationId?: string },
=======
    opts: { businessId?: string; organizationId?: string },
>>>>>>> feature-x
  ) {
    const stores = await this.ownedStoreIds(user, opts.businessId);
    if (opts.organizationId) {
      const store = stores.find((s) => s.organizationId === opts.organizationId);
      if (!store) throw new NotFoundException('Store not found');
      return { stores: [store], storeIds: [store.id] };
    }
    return { stores, storeIds: stores.map((s) => s.id) };
  }

  private resolveDateRange(query: {
    period?: ManagerReportPeriod;
    from?: string;
    to?: string;
  }) {
    if (query.from && query.to) {
      const start = new Date(query.from);
      const end = new Date(query.to);
      end.setHours(23, 59, 59, 999);
      const span = end.getTime() - start.getTime();
      const previousEnd = new Date(start);
      const previousStart = new Date(start.getTime() - span);
      return {
        start,
        end,
        previousStart,
        previousEnd,
        label: formatRangeLabel(start, end),
      };
    }
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    return {
      start: range.start,
      end: new Date(),
      previousStart: range.previousStart,
      previousEnd: range.previousEnd,
      label: range.label,
    };
  }

  async getOnboarding(user: AuthUser) {
    this.assertOwner(user);
    const businesses = await this.prisma.business.findMany({
      where: this.ownerScope(user),
      include: { _count: { select: { stores: true } } },
      orderBy: { createdAt: 'asc' },
    });

<<<<<<< HEAD
=======
    const subscription = await this.subscriptions.getSubscription(user.id);
    const hasTrial = !!subscription;
>>>>>>> feature-x
    const hasBusiness = businesses.length > 0;
    const storeCount = businesses.reduce((n, b) => n + b._count.stores, 0);
    const primary = businesses[0];

    const steps = [
      { step: 'REGISTER', completed: true },
<<<<<<< HEAD
=======
      { step: 'SUBSCRIBE', completed: hasTrial },
>>>>>>> feature-x
      { step: 'CREATE_BUSINESS', completed: hasBusiness },
      { step: 'CREATE_STORE', completed: storeCount > 0 },
      { step: 'ADD_STAFF', completed: storeCount > 0 },
    ];

<<<<<<< HEAD
    let currentStep = 'CREATE_BUSINESS';
    if (!hasBusiness) currentStep = 'CREATE_BUSINESS';
    else if (storeCount === 0) currentStep = 'CREATE_STORE';
    else currentStep = 'DASHBOARD';
=======
    let currentStep = 'SUBSCRIBE';
    if (!hasTrial) currentStep = 'SUBSCRIBE';
    else if (!hasBusiness) currentStep = 'CREATE_BUSINESS';
    else if (storeCount === 0) currentStep = 'CREATE_STORE';
    else currentStep = 'COMPLETED';
>>>>>>> feature-x

    return serviceResponse({
      message: 'Onboarding status',
      data: {
        steps,
        currentStep,
        businessId: primary?.id,
        businessName: primary?.name,
        storeCount,
      },
    });
  }

  async getSession(user: AuthUser) {
    this.assertOwner(user);
<<<<<<< HEAD
=======

    // Gate: multi_store_dashboard (Enterprise only)
    const canMultiStore = await this.subscriptions.canUseMultiStoreDashboard(
      user.id,
    );
    if (!canMultiStore) {
      // Return only the active store when not on Enterprise
      const activeStoreId = user.storeId;
      if (!activeStoreId) {
        throw new ForbiddenException(
          'Multi-store dashboard is only available on the Enterprise plan.',
        );
      }
      const store = await this.prisma.store.findUnique({
        where: { id: activeStoreId },
        select: {
          id: true,
          organizationId: true,
          name: true,
          location: true,
          verifiedAt: true,
          settings: true,
        },
      });
      if (!store) throw new NotFoundException('Active store not found');
      return {
        owner: { id: user.id, name: user.email ?? '', email: user.email ?? '', role: user.role },
        activeStore: store,
        stores: [store],
        multiStoreEnabled: false,
      };
    }
>>>>>>> feature-x
    const [owner, stores] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: user.id },
        select: {
          name: true,
          email: true,
          role: true,
          activeStoreId: true,
          activeStore: {
            select: {
              id: true,
              organizationId: true,
              name: true,
              location: true,
            },
          },
        },
      }),
      this.prisma.store.findMany({
        where: this.ownerScope(user),
        include: {
          _count: {
            select: {
              users: {
                where: {
                  role: {
                    in: [
                      UserRole.MANAGER,
                      UserRole.CASHIER,
                      UserRole.INVENTORY_MANAGER,
                      UserRole.ACCOUNTANT,
                    ],
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const storeRows = stores.map((s) => ({
      id: s.id,
      organizationId: s.organizationId,
      name: s.name,
      location: s.location,
      address: s.address,
      active: s.active,
      businessId: s.businessId,
      staffCount: s._count.users,
    }));

    return serviceResponse({
      message: 'Store owner session',
      data: {
        owner: {
          name: owner!.name,
          email: owner!.email,
          role: owner!.role,
        },
        activeStore: owner!.activeStore,
        stores: storeRows,
        storeCount: storeRows.length,
        totalStaff: storeRows.reduce((n, s) => n + s.staffCount, 0),
<<<<<<< HEAD
=======
        multiStoreEnabled: true,
>>>>>>> feature-x
      },
    });
  }

  async setActiveStore(user: AuthUser, dto: SetActiveStoreDto) {
    this.assertOwner(user);

    if (!dto.organizationId) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { activeStoreId: null },
      });
      const tokens = await this.auth.issueTokensForUser(user.id);
      return serviceResponse({
        message: 'Active store cleared — viewing all locations',
        data: { activeStore: null, ...tokens },
      });
    }

    const store = await this.prisma.store.findFirst({
      where: {
        organizationId: dto.organizationId,
        ...this.ownerScope(user),
      },
      select: {
        id: true,
        organizationId: true,
        name: true,
        location: true,
      },
    });
    if (!store) throw new NotFoundException('Store not found');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { activeStoreId: store.id },
    });

    const tokens = await this.auth.issueTokensForStore(user.id, store.id);
    return serviceResponse({
      message: 'Active store updated',
      data: { activeStore: store, ...tokens },
    });
  }

  async getProfile(user: AuthUser) {
    this.assertOwner(user);
    const profile = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        notifyNewSale: true,
        notifyLowStock: true,
        notifyStaffLogin: true,
        notifyDailySummary: true,
      },
    });
    return serviceResponse({ message: 'Profile retrieved', data: profile });
  }

  async updateProfile(user: AuthUser, dto: UpdateOwnerProfileDto) {
    this.assertOwner(user);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { name: dto.name, phone: dto.phone },
      select: { id: true, name: true, email: true, phone: true, role: true },
    });
    return serviceResponse({ message: 'Profile updated', data: updated });
  }

  async getNotifications(user: AuthUser) {
    this.assertOwner(user);
    const prefs = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        notifyNewSale: true,
        notifyLowStock: true,
        notifyStaffLogin: true,
        notifyDailySummary: true,
      },
    });
    return serviceResponse({
      message: 'Notification preferences retrieved',
      data: prefs,
    });
  }

  async updateNotifications(
    user: AuthUser,
    dto: UpdateOwnerNotificationsDto,
  ) {
    this.assertOwner(user);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: dto,
      select: {
        notifyNewSale: true,
        notifyLowStock: true,
        notifyStaffLogin: true,
        notifyDailySummary: true,
      },
    });
    return serviceResponse({
      message: 'Notification preferences updated',
      data: updated,
    });
  }

  async getStoreSettings(user: AuthUser, organizationId: string) {
    this.assertOwner(user);
    await this.assertOwnsStore(user, organizationId);
    const store = await this.prisma.store.findUnique({
      where: { organizationId },
      select: { id: true },
    });
    const settings = await this.prisma.settings.findUnique({
      where: { storeId: store!.id },
    });
    return serviceResponse({
      message: 'Settings retrieved',
      data: settings ?? { storeId: store!.id },
    });
  }

  async updateStoreSettings(
    user: AuthUser,
    organizationId: string,
    dto: UpdateSettingsDto,
  ) {
    this.assertOwner(user);
    await this.assertOwnsStore(user, organizationId);
    const store = await this.prisma.store.findUnique({
      where: { organizationId },
      select: { id: true },
    });
    const settings = await this.prisma.settings.upsert({
      where: { storeId: store!.id },
      update: dto,
      create: { storeId: store!.id, ...dto },
    });
    return serviceResponse({ message: 'Settings updated', data: settings });
  }

<<<<<<< HEAD
  async getSubscription(user: AuthUser, businessId: number) {
=======
  async getSubscription(user: AuthUser, businessId: string) {
>>>>>>> feature-x
    this.assertOwner(user);
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, ...this.ownerScope(user) },
      select: {
        id: true,
        name: true,
        subscriptionPlan: true,
        subscriptionRenewsAt: true,
      },
    });
    if (!business) throw new NotFoundException('Business not found');
    return serviceResponse({
      message: 'Subscription retrieved',
      data: business,
    });
  }

  async updateSubscription(
    user: AuthUser,
<<<<<<< HEAD
    businessId: number,
=======
    businessId: string,
>>>>>>> feature-x
    dto: UpdateBusinessSubscriptionDto,
  ) {
    this.assertOwner(user);
    const plan = dto.subscriptionPlan as SubscriptionPlan | undefined;
    if (plan && !Object.values(SubscriptionPlan).includes(plan)) {
      throw new BadRequestException('Invalid subscription plan');
    }
    const existing = await this.prisma.business.findFirst({
      where: { id: businessId, ...this.ownerScope(user) },
    });
    if (!existing) throw new NotFoundException('Business not found');

    const business = await this.prisma.business.update({
      where: { id: businessId },
      data: {
        ...(plan ? { subscriptionPlan: plan } : {}),
        subscriptionRenewsAt: plan
          ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          : undefined,
      },
      select: {
        id: true,
        name: true,
        subscriptionPlan: true,
        subscriptionRenewsAt: true,
      },
    });
    return serviceResponse({
      message: 'Subscription updated',
      data: business,
    });
  }

  async getDashboard(user: AuthUser, query: StoreOwnerDashboardQueryDto) {
    this.assertOwner(user);
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    const end = new Date();

    const stores = await this.ownedStoreIds(user, query.businessId);
    const storeIds = stores.map((s) => s.id);
    if (storeIds.length === 0) {
      return serviceResponse({
        message: 'Dashboard retrieved',
        data: this.emptyDashboard(period, range.label, query),
      });
    }

    const saleWhere = (from: Date, to: Date): Prisma.SaleWhereInput => ({
      storeId: { in: storeIds },
      status: { in: [SaleStatus.COMPLETED, SaleStatus.PARTIALLY_REFUNDED] },
      createdAt: { gte: from, lte: to },
    });

    const [
      current,
      previous,
      currentExpenses,
      previousExpenses,
      salesTrend,
      topProducts,
      recentSales,
      storeAggs,
      paymentMethods,
      recentExpenses,
    ] = await Promise.all([
      this.aggregateStores(storeIds, range.start, end),
      this.aggregateStores(storeIds, range.previousStart, range.previousEnd),
      this.analytics.sumExpensesForStores(storeIds, range.start, end),
      this.analytics.sumExpensesForStores(
        storeIds,
        range.previousStart,
        range.previousEnd,
      ),
      this.analytics.buildSalesTrendForStores(storeIds, period),
      this.fetchTopProductsMulti(storeIds, this.analytics.periodDays(period), 5),
      this.prisma.sale.findMany({
        where: saleWhere(range.start, end),
        include: {
          user: { select: { name: true } },
          store: { select: { name: true, organizationId: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.prisma.sale.groupBy({
        by: ['storeId'],
        where: saleWhere(range.start, end),
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
      this.analytics.paymentBreakdownForStores(
        storeIds,
        range.start,
        end,
        paymentMethodLabel,
      ),
      this.prisma.expense.findMany({
        where: {
          storeId: { in: storeIds },
          createdAt: { gte: range.start, lte: end },
        },
        include: {
          user: { select: { name: true } },
          store: { select: { name: true, organizationId: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    const [productCount, lowStock] = await Promise.all([
      this.prisma.product.count({
        where: { storeId: { in: storeIds }, active: true },
      }),
      this.analytics.countLowStockForStores(storeIds),
    ]);

    const netCurrent = current.revenue - currentExpenses;
    const netPrevious = previous.revenue - previousExpenses;

    const storeMap = new Map(stores.map((s) => [s.id, s]));

    return serviceResponse({
      message: 'Dashboard retrieved',
      data: {
        period,
        periodLabel: range.label,
        businessId: query.businessId,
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
        totalItemsSold: {
          value: current.itemsSold,
          changePercent: percentChange(
            current.itemsSold,
            previous.itemsSold,
          ),
        },
        averageOrderValue: {
          value: current.averageOrderValue,
          changePercent: percentChange(
            current.averageOrderValue,
            previous.averageOrderValue,
          ),
        },
        totalProducts: productCount,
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
        recentExpenses: recentExpenses.map((e) => ({
          id: e.id,
          amount: Number(e.amount),
          category: e.category,
          description: e.description,
          storeName: e.store.name,
          organizationId: e.store.organizationId,
          recordedBy: e.user.name,
          createdAt: e.createdAt,
        })),
        salesTrend,
        topProducts,
        recentTransactions: recentSales.map((s) => ({
          id: s.id,
          receiptNumber: s.receiptNumber,
          totalAmount: Number(s.totalAmount),
          cashierName: s.user.name,
          storeName: s.store.name,
          organizationId: s.store.organizationId,
          time: formatTime(s.createdAt),
        })),
        storeBreakdown: storeAggs.map((a) => {
          const st = storeMap.get(a.storeId)!;
          return {
            storeId: a.storeId,
            organizationId: st.organizationId,
            name: st.name,
            revenue: Number(a._sum.totalAmount ?? 0),
            transactions: a._count._all,
          };
        }),
      },
    });
  }

  async getDashboardForStore(
    user: AuthUser,
    organizationId: string,
    query: StoreOwnerDashboardQueryDto,
  ) {
    this.assertOwner(user);
    const store = await this.prisma.store.findUnique({
      where: { organizationId },
      select: { id: true, ownerId: true },
    });
    if (!store || (!isAdmin(user) && store.ownerId !== user.id)) {
      throw new ForbiddenException('Store not found');
    }

    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    const end = new Date();
    const storeIds = [store.id];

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
    ] = await Promise.all([
      this.aggregateStores(storeIds, range.start, end),
      this.aggregateStores(storeIds, range.previousStart, range.previousEnd),
      this.analytics.sumExpensesForStores(storeIds, range.start, end),
      this.analytics.sumExpensesForStores(
        storeIds,
        range.previousStart,
        range.previousEnd,
      ),
      this.analytics.buildSalesTrend(store.id, period),
      this.fetchTopProductsMulti(storeIds, this.analytics.periodDays(period), 10),
      this.prisma.sale.findMany({
        where: {
          storeId: store.id,
          status: {
            in: [SaleStatus.COMPLETED, SaleStatus.PARTIALLY_REFUNDED],
          },
          createdAt: { gte: range.start, lte: end },
        },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.analytics.paymentBreakdownForStores(
        storeIds,
        range.start,
        end,
        paymentMethodLabel,
      ),
      this.prisma.expense.findMany({
        where: {
          storeId: store.id,
          createdAt: { gte: range.start, lte: end },
        },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    const [productCount, lowStock] = await Promise.all([
      this.prisma.product.count({
        where: { storeId: store.id, active: true },
      }),
      this.analytics.countLowStockForStores(storeIds),
    ]);

    const netCurrent = current.revenue - currentExpenses;
    const netPrevious = previous.revenue - previousExpenses;

    const st = await this.prisma.store.findUnique({
      where: { id: store.id },
      select: { name: true, organizationId: true },
    });

    return serviceResponse({
      message: 'Store dashboard retrieved',
      data: {
        period,
        periodLabel: range.label,
        organizationId,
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
        totalItemsSold: {
          value: current.itemsSold,
          changePercent: percentChange(
            current.itemsSold,
            previous.itemsSold,
          ),
        },
        averageOrderValue: {
          value: current.averageOrderValue,
          changePercent: percentChange(
            current.averageOrderValue,
            previous.averageOrderValue,
          ),
        },
        totalProducts: productCount,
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
        recentExpenses: recentExpenses.map((e) => ({
          id: e.id,
          amount: Number(e.amount),
          category: e.category,
          description: e.description,
          storeName: st!.name,
          organizationId: st!.organizationId,
          recordedBy: e.user.name,
          createdAt: e.createdAt,
        })),
        salesTrend,
        topProducts,
        recentTransactions: recentSales.map((s) => ({
          id: s.id,
          receiptNumber: s.receiptNumber,
          totalAmount: Number(s.totalAmount),
          cashierName: s.user.name,
          storeName: st!.name,
          organizationId: st!.organizationId,
          time: formatTime(s.createdAt),
        })),
      },
    });
  }

  async listOrders(user: AuthUser, query: StoreOwnerOrdersQueryDto) {
    this.assertOwner(user);
    const { storeIds } = await this.resolveStoreScope(user, {
      businessId: query.businessId,
      organizationId: query.organizationId,
    });
    const range = this.resolveDateRange(query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const result = await this.analytics.listTransactionsForStores(
      storeIds,
      range.start,
      range.end,
      page,
      limit,
      {
        status: query.status,
        paymentMethod: query.paymentMethod,
        q: query.q,
      },
    );

    return paginatedServiceResponse({
      message: 'Orders retrieved',
      data: result.items,
      total: result.total,
      page,
      limit,
      metadata: { periodLabel: range.label },
    });
  }

<<<<<<< HEAD
  async getOrder(user: AuthUser, saleId: number) {
=======
  async getOrder(user: AuthUser, saleId: string) {
>>>>>>> feature-x
    this.assertOwner(user);
    const sale = await this.prisma.sale.findFirst({
      where: {
        id: saleId,
        store: this.ownerScope(user),
      },
      include: {
        items: true,
        user: { select: { id: true, name: true, role: true } },
        store: {
          select: { id: true, name: true, organizationId: true },
        },
      },
    });
    if (!sale) throw new NotFoundException('Order not found');

    return serviceResponse({
      message: 'Order retrieved',
      data: sale,
    });
  }

  async listExpenses(user: AuthUser, query: StoreOwnerExpensesQueryDto) {
    this.assertOwner(user);
    const { storeIds } = await this.resolveStoreScope(user, {
      businessId: query.businessId,
      organizationId: query.organizationId,
    });
    const range = this.resolveDateRange(query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    if (!storeIds.length) {
      return paginatedServiceResponse({
        message: 'Expenses retrieved',
        data: [],
        total: 0,
        page,
        limit,
        metadata: { periodLabel: range.label, totalAmount: 0 },
      });
    }

    const where = {
      storeId: { in: storeIds },
      createdAt: { gte: range.start, lte: range.end },
    };

    const [items, total, sum] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        include: {
          user: { select: { name: true } },
          store: { select: { name: true, organizationId: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.expense.count({ where }),
      this.prisma.expense.aggregate({ where, _sum: { amount: true } }),
    ]);

    const mapped = items.map((e) => ({
      id: e.id,
      amount: Number(e.amount),
      category: e.category,
      description: e.description,
      storeName: e.store.name,
      organizationId: e.store.organizationId,
      recordedBy: e.user.name,
      createdAt: e.createdAt,
    }));

    return paginatedServiceResponse({
      message: 'Expenses retrieved',
      data: mapped,
      total,
      page,
      limit,
      metadata: {
        periodLabel: range.label,
        totalAmount: Number(sum._sum.amount ?? 0),
      },
    });
  }

<<<<<<< HEAD
  async getStaffDetail(user: AuthUser, staffId: number) {
=======
  async getStaffDetail(user: AuthUser, staffId: string) {
>>>>>>> feature-x
    this.assertOwner(user);
    const staff = await this.prisma.user.findFirst({
      where: {
        id: staffId,
        store: this.ownerScope(user),
        role: {
          in: [
            UserRole.MANAGER,
            UserRole.CASHIER,
            UserRole.INVENTORY_MANAGER,
            UserRole.ACCOUNTANT,
          ],
        },
      },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        phone: true,
        role: true,
        active: true,
        isOnline: true,
        signInPinHash: true,
        store: {
          select: {
            id: true,
            name: true,
            organizationId: true,
            location: true,
          },
        },
      },
    });
    if (!staff) throw new NotFoundException('Staff not found');

    return serviceResponse({
      message: 'Staff retrieved',
      data: {
        id: staff.id,
        name: staff.name,
        username: staff.username,
        email: staff.email,
        phone: staff.phone,
        role: staff.role,
        active: staff.active,
        isOnline: staff.isOnline,
        signInPinConfigured: Boolean(staff.signInPinHash),
        store: staff.store,
      },
    });
  }

<<<<<<< HEAD
  async deactivateStaff(user: AuthUser, staffId: number) {
=======
  async deactivateStaff(user: AuthUser, staffId: string) {
>>>>>>> feature-x
    this.assertOwner(user);
    const staff = await this.prisma.user.findFirst({
      where: { id: staffId, store: this.ownerScope(user) },
    });
    if (!staff) throw new NotFoundException('Staff not found');

    const updated = await this.prisma.user.update({
      where: { id: staffId },
      data: { active: false, isOnline: false },
      select: { id: true, name: true, active: true },
    });

    return serviceResponse({
      message: 'Staff deactivated',
      data: updated,
    });
  }

<<<<<<< HEAD
  async refundOrder(user: AuthUser, saleId: number, dto: RefundSaleDto) {
=======
  async refundOrder(user: AuthUser, saleId: string, dto: RefundSaleDto) {
>>>>>>> feature-x
    this.assertOwner(user);
    return this.sales.refundForOwner(user, saleId, dto);
  }

  async exportOrders(user: AuthUser, query: StoreOwnerOrdersQueryDto) {
    const list = await this.listOrders(user, {
      ...query,
      page: 1,
      limit: query.limit ?? 500,
    });
    const items = (Array.isArray(list.data) ? list.data : []) as {
      receiptNumber: string;
      totalAmount: number;
      cashierName: string;
      storeName: string;
      paymentMethod: string;
      soldAt: Date;
    }[];
    const header = 'Receipt,Store,Cashier,Amount,Payment Method,Date';
    const rows = items.map(
      (o) =>
        `"${o.receiptNumber}","${o.storeName}","${o.cashierName}",${o.totalAmount},${o.paymentMethod},${new Date(o.soldAt).toISOString()}`,
    );
    const periodLabel =
      (list.metadata as { periodLabel?: string } | undefined)?.periodLabel ??
      'export';
    const safeLabel = periodLabel.replace(/[^a-zA-Z0-9]+/g, '-');
    return serviceResponse({
      message: 'Orders export ready',
      data: {
        periodLabel,
        filename: `orders-${safeLabel}.csv`,
        csv: [header, ...rows].join('\n'),
        rowCount: items.length,
      },
    });
  }

  async exportTopProducts(
    user: AuthUser,
    query: StoreOwnerDashboardQueryDto,
  ) {
    this.assertOwner(user);
    const { storeIds } = await this.resolveStoreScope(user, {
      businessId: query.businessId,
    });
    if (!storeIds.length) {
      return serviceResponse({
        message: 'Top products export',
        data: {
          csv: 'Product,Units Sold,Revenue',
          rowCount: 0,
          filename: 'top-products.csv',
        },
      });
    }

    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    const end = new Date();
    const allProducts: { name: string; unitsSold: number; revenue: number }[] =
      [];

    for (const storeId of storeIds) {
      const products = await this.analytics.fetchTopProductsInRange(
        storeId,
        range.start,
        end,
        50,
      );
      allProducts.push(...products);
    }

    const merged = new Map<string, { unitsSold: number; revenue: number }>();
    for (const p of allProducts) {
      const cur = merged.get(p.name) ?? { unitsSold: 0, revenue: 0 };
      merged.set(p.name, {
        unitsSold: cur.unitsSold + p.unitsSold,
        revenue: cur.revenue + p.revenue,
      });
    }

    const rows = [...merged.entries()]
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .map(
        ([name, stats]) =>
          `"${name.replace(/"/g, '""')}",${stats.unitsSold},${stats.revenue}`,
      );

    const safeLabel = range.label.replace(/[^a-zA-Z0-9]/g, '-');
    return serviceResponse({
      message: 'Top products export ready',
      data: {
        periodLabel: range.label,
        filename: `top-products-${safeLabel}.csv`,
        csv: ['Product,Units Sold,Revenue', ...rows].join('\n'),
        rowCount: rows.length,
      },
    });
  }

  private async assertOwnsStore(user: AuthUser, organizationId: string) {
    const store = await this.prisma.store.findFirst({
      where: { organizationId, ...this.ownerScope(user) },
    });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }

<<<<<<< HEAD
  createBusiness(user: AuthUser, dto: CreateBusinessDto) {
    this.assertOwner(user);
    return this.businesses.create(user, dto);
  }

=======
  async createBusiness(user: AuthUser, dto: CreateBusinessDto) {
    this.assertOwner(user);
    const subscription = await this.subscriptions.getSubscription(user.id);
    if (!subscription) {
      throw new ForbiddenException(
        'You must start a free trial before creating a business. Subscribe first.',
      );
    }
    return this.businesses.create(user, dto);
  }

  async subscribe(user: AuthUser) {
    this.assertOwner(user);
    await this.subscriptions.startTrial(user.id);
    return serviceResponse({
      message: 'Free trial started (14 days). No payment required.',
    });
  }

>>>>>>> feature-x
  listBusinesses(user: AuthUser) {
    this.assertOwner(user);
    return this.businesses.listMine(user);
  }

<<<<<<< HEAD
  getBusiness(user: AuthUser, id: number) {
=======
  getBusiness(user: AuthUser, id: string) {
>>>>>>> feature-x
    this.assertOwner(user);
    return this.businesses.findOne(user, id);
  }

<<<<<<< HEAD
  updateBusiness(user: AuthUser, id: number, dto: UpdateBusinessDto) {
=======
  updateBusiness(user: AuthUser, id: string, dto: UpdateBusinessDto) {
>>>>>>> feature-x
    this.assertOwner(user);
    return this.businesses.update(user, id, dto);
  }

<<<<<<< HEAD
  listStores(user: AuthUser, businessId?: number) {
=======
  listStores(user: AuthUser, businessId?: string) {
>>>>>>> feature-x
    this.assertOwner(user);
    return this.prisma.store
      .findMany({
        where: {
          ...this.ownerScope(user),
          ...(businessId ? { businessId } : {}),
        },
        include: {
          business: { select: { id: true, name: true } },
          _count: {
            select: {
              users: {
                where: {
                  role: {
                    notIn: [UserRole.STORE_OWNER, UserRole.ADMIN],
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      })
      .then((stores) =>
        serviceResponse({
          message: 'Stores retrieved',
          data: stores.map((s) => ({
            id: s.id,
            organizationId: s.organizationId,
            name: s.name,
            location: s.location,
            address: s.address,
            phone: s.phone,
            email: s.email,
            currency: s.currency,
            active: s.active,
            business: s.business,
            staffCount: s._count.users,
          })),
        }),
      );
  }

<<<<<<< HEAD
  previewStoreId(businessId: number, location: string) {
    return this.stores.previewOrganizationId(businessId, location);
  }

  createStore(user: AuthUser, dto: CreateStoreWithTeamDto) {
=======
  previewStoreId(businessId: string, location: string) {
    return this.stores.previewOrganizationId(businessId, location);
  }

  createStore(user: AuthUser, dto: CreateStoreDto) {
>>>>>>> feature-x
    this.assertOwner(user);
    return this.stores.createWithTeam(user, dto);
  }

<<<<<<< HEAD
=======
  verifyStore(user: AuthUser, dto: VerifyStoreDto) {
    this.assertOwner(user);
    return this.stores.verifyStore(user, dto);
  }

>>>>>>> feature-x
  getStore(user: AuthUser, organizationId: string) {
    this.assertOwner(user);
    return this.stores.findByOrganizationId(user, organizationId);
  }

  updateStore(user: AuthUser, organizationId: string, dto: UpdateStoreDto) {
    this.assertOwner(user);
    return this.stores.updateForOwner(user, organizationId, dto);
  }

  listStoreStaff(user: AuthUser, organizationId: string, q: PaginationDto) {
    this.assertOwner(user);
    return this.stores.getMembers(user, organizationId, q);
  }

<<<<<<< HEAD
  addStaff(user: AuthUser, organizationId: string, dto: CreateStaffDto) {
    this.assertOwner(user);
    return this.stores.addMember(user, organizationId, dto);
  }

  addTeam(user: AuthUser, organizationId: string, members: CreateStaffDto[]) {
    this.assertOwner(user);
    return this.stores.createTeam(user, organizationId, { members });
  }

  listAllStaff(user: AuthUser, businessId?: number) {
=======
  addStaff(user: AuthUser, storeId: string, dto: CreateStaffDto) {
    this.assertOwner(user);
    return this.stores.addMember(user, storeId, dto);
  }

  addTeam(user: AuthUser, storeId: string, members: CreateStaffDto[]) {
    this.assertOwner(user);
    return this.stores.createTeam(user, storeId, { members });
  }

  listAllStaff(user: AuthUser, businessId?: string) {
>>>>>>> feature-x
    this.assertOwner(user);
    return this.prisma.user
      .findMany({
        where: {
          store: {
            ...this.ownerScope(user),
            ...(businessId ? { businessId } : {}),
          },
          role: {
            in: [
              UserRole.MANAGER,
              UserRole.CASHIER,
              UserRole.INVENTORY_MANAGER,
              UserRole.ACCOUNTANT,
            ],
          },
        },
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
          email: true,
          phone: true,
          active: true,
          isOnline: true,
          store: {
            select: {
              id: true,
              organizationId: true,
              name: true,
            },
          },
        },
        orderBy: [{ store: { name: 'asc' } }, { name: 'asc' }],
      })
      .then((rows) =>
        serviceResponse({
          message: 'Staff retrieved',
          data: {
            total: rows.length,
            items: rows.map((r) => ({
              id: r.id,
              name: r.name,
              username: r.username,
              role: r.role,
              email: r.email,
              phone: r.phone,
              active: r.active,
              isOnline: r.isOnline,
              storeId: r.store!.id,
              organizationId: r.store!.organizationId,
              storeName: r.store!.name,
            })),
          },
        }),
      );
  }

<<<<<<< HEAD
  async updateStaff(user: AuthUser, id: number, dto: UpdateStaffDto) {
=======
  async updateStaff(user: AuthUser, id: string, dto: UpdateStaffDto) {
>>>>>>> feature-x
    this.assertOwner(user);
    const target = await this.prisma.user.findFirst({
      where: {
        id,
        store: this.ownerScope(user),
      },
    });
    if (!target) throw new NotFoundException('Staff not found');

    if (dto.role === UserRole.MANAGER && dto.role !== target.role) {
      await StaffPolicy.assertSingleManagerPerLocation(
        this.prisma,
        target.storeId!,
        UserRole.MANAGER,
        id,
      );
    }

    const payload: Prisma.UserUpdateInput = {
      name: dto.name,
      email: dto.email,
      phone: dto.phone,
      role: dto.role,
      active: dto.active,
    };

<<<<<<< HEAD
    if (dto.signInPin) {
      if (!isValidUniqueSixDigitPin(dto.signInPin)) {
        throw new ForbiddenException(
          'Sign-in PIN must be 6 unique digits',
        );
      }
      payload.signInPinHash = await bcrypt.hash(dto.signInPin, 10);
      payload.passwordHash = await bcrypt.hash(dto.signInPin, 10);
=======
    if (dto.checkoutPin) {
      payload.signInPinHash = await bcrypt.hash(dto.checkoutPin, 10);
      payload.passwordHash = await bcrypt.hash(dto.checkoutPin, 10);
>>>>>>> feature-x
    }
    if (dto.password) {
      payload.passwordHash = await bcrypt.hash(dto.password, 10);
    }
    if (dto.stockPin) {
      payload.stockPinHash = await bcrypt.hash(dto.stockPin, 10);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: payload,
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        email: true,
        phone: true,
        active: true,
        isOnline: true,
      },
    });

    return serviceResponse({ message: 'Staff updated', data: updated });
  }

  getStaffRoles() {
    return this.stores.getRoles();
  }

  previewStaffUsername(
    organizationId: string,
    fullName: string,
    location?: string,
  ) {
    return this.stores.previewStaffUsername(
      organizationId,
      fullName,
      location ?? '',
    );
  }

<<<<<<< HEAD
  private async aggregateStores(storeIds: number[], from: Date, to: Date) {
=======
  private async aggregateStores(storeIds: string[], from: Date, to: Date) {
>>>>>>> feature-x
    const where: Prisma.SaleWhereInput = {
      storeId: { in: storeIds },
      status: { in: [SaleStatus.COMPLETED, SaleStatus.PARTIALLY_REFUNDED] },
      createdAt: { gte: from, lte: to },
    };
    const [saleAgg, itemsAgg] = await Promise.all([
      this.prisma.sale.aggregate({
        where,
        _sum: { totalAmount: true },
        _count: { _all: true },
        _avg: { totalAmount: true },
      }),
      this.prisma.saleItem.aggregate({
        where: { sale: where },
        _sum: { quantity: true },
      }),
    ]);
    return {
      revenue: Number(saleAgg._sum.totalAmount ?? 0),
      transactions: saleAgg._count._all,
      itemsSold: Number(itemsAgg._sum.quantity ?? 0),
      averageOrderValue: Number(saleAgg._avg.totalAmount ?? 0),
    };
  }

  private async fetchTopProductsMulti(
<<<<<<< HEAD
    storeIds: number[],
=======
    storeIds: string[],
>>>>>>> feature-x
    days: number,
    limit: number,
  ) {
    const from = new Date();
    from.setDate(from.getDate() - days);
    const top = await this.prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          storeId: { in: storeIds },
          createdAt: { gte: from },
          status: SaleStatus.COMPLETED,
        },
      },
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { totalPrice: 'desc' } },
      take: limit,
    });
    if (!top.length) return [];
    const products = await this.prisma.product.findMany({
      where: { id: { in: top.map((t) => t.productId) } },
      select: { id: true, name: true },
    });
    const pMap = new Map(products.map((p) => [p.id, p]));
    return top.map((t) => ({
      productId: t.productId,
      name: pMap.get(t.productId)?.name ?? 'Unknown',
      revenue: Number(t._sum.totalPrice ?? 0),
      unitsSold: Number(t._sum.quantity ?? 0),
    }));
  }

  private emptyDashboard(
    period: string,
    periodLabel: string,
    query: StoreOwnerDashboardQueryDto,
  ) {
    const zero = { value: 0, changePercent: 0 };
    return {
      period,
      periodLabel,
      businessId: query.businessId,
      totalRevenue: zero,
      totalTransactions: zero,
      totalItemsSold: zero,
      averageOrderValue: zero,
      totalProducts: 0,
      totalCustomers: 0,
      lowStock: { productCount: 0, outOfStock: 0, lowStock: 0, alertTotal: 0 },
      totalExpenses: zero,
      netBalance: zero,
      paymentMethods: [],
      paymentMethodsTotal: 0,
      recentExpenses: [],
      salesTrend: [],
      topProducts: [],
      recentTransactions: [],
      storeBreakdown: [],
    };
  }
}
