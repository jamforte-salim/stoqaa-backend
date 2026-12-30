import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SaleStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { AuthUser } from '@app/decorator';
import {
  CreateBusinessDto,
  CashierPerformanceQueryDto,
  CreateProductDto,
  AdjustStockDto,
  ManagerInventoryQueryDto,
  CreateStaffDto,
  CreateStoreDto,
  VerifyStoreDto,
  ManagerReportPeriod,
  PaginationDto,
  RefundSaleDto,
  StoreOwnerDashboardQueryDto,
  StoreOwnerExpensesQueryDto,
  StoreOwnerOrdersQueryDto,
  SetActiveStoreDto,
  UpdateBusinessDto,
  UpdateProductDto,
  UpdateOwnerNotificationsDto,
  UpdateOwnerProfileDto,
  UpdateSettingsDto,
  UpdateStaffDto,
  UpdateStoreDto,
} from '@app/dto';
import {
  isAdmin,
  paginatedServiceResponse,
  PrismaService,
  serviceResponse,
  StaffPolicy,
} from '@app/service';
import {
  dayAbbreviation,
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
import { SubscriptionService } from '../subscriptions/subscription.service';
import { ManagerService } from '../manager/manager.service';

@Injectable()
export class StoreOwnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businesses: BusinessesService,
    private readonly stores: StoresService,
    private readonly analytics: StoreAnalyticsService,
    private readonly auth: AuthService,
    private readonly sales: SalesService,
    private readonly subscriptions: SubscriptionService,
    private readonly manager: ManagerService,
  ) {}

  private assertOwner(user: AuthUser) {
    if (isAdmin(user)) return;
    if (user.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException('Only store owners can use this API');
    }
  }

  private ownerScope(user: AuthUser): { ownerId?: string } {
    return isAdmin(user) ? {} : { ownerId: user.id };
  }

  private async ownedStoreIds(user: AuthUser, businessId?: string) {
    const stores = await this.prisma.store.findMany({
      where: {
        ...this.ownerScope(user),
        ...(businessId ? { businessId } : {}),
      },
      select: { id: true, storeId: true, name: true, businessId: true },
    });
    return stores;
  }

  private async resolveStoreScope(
    user: AuthUser,
    opts: { businessId?: string; storeId?: string },
  ) {
    const stores = await this.ownedStoreIds(user, opts.businessId);
    if (opts.storeId) {
      const store = stores.find((s) => s.storeId === opts.storeId);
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

    const subscription = await this.subscriptions.getSubscription(user.id);
    const hasTrial = !!subscription;
    const hasBusiness = businesses.length > 0;
    const storeCount = businesses.reduce((n, b) => n + b._count.stores, 0);
    const primary = businesses[0];

    const steps = [
      { step: 'REGISTER', completed: true },
      { step: 'SUBSCRIBE', completed: hasTrial },
      { step: 'CREATE_BUSINESS', completed: hasBusiness },
      { step: 'CREATE_STORE', completed: storeCount > 0 },
      { step: 'ADD_STAFF', completed: storeCount > 0 },
    ];

    let currentStep = 'SUBSCRIBE';
    if (!hasTrial) currentStep = 'SUBSCRIBE';
    else if (!hasBusiness) currentStep = 'CREATE_BUSINESS';
    else if (storeCount === 0) currentStep = 'CREATE_STORE';
    else currentStep = 'COMPLETED';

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
          storeId: true,
          name: true,
          location: true,
          verifiedAt: true,
          settings: true,
        },
      });
      if (!store) throw new NotFoundException('Active store not found');
      return {
        owner: {
          id: user.id,
          name: user.email ?? '',
          email: user.email ?? '',
          role: user.role,
        },
        activeStore: store,
        stores: [store],
        multiStoreEnabled: false,
      };
    }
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
              storeId: true,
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
      storeId: s.storeId,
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
        multiStoreEnabled: true,
      },
    });
  }

  async setActiveStore(user: AuthUser, dto: SetActiveStoreDto) {
    this.assertOwner(user);

    if (!dto.storeId) {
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
        id: dto.storeId,
        ...this.ownerScope(user),
      },
      select: {
        id: true,
        storeId: true,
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
        isOnline: true,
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
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isOnline: true,
      },
    });
    return serviceResponse({ message: 'Profile updated', data: updated });
  }

  async getNotifications(user: AuthUser, storeId: string) {
    this.assertOwner(user);
    const store = await this.assertOwnsStore(user, storeId);
    const settings = await this.prisma.settings.findUnique({
      where: { storeId: store.id },
    });
    const prefs = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        notifyNewSale: true,
        notifyLowStock: true,
        notifyOutOfStock: true,
        notifyStaffLogin: true,
        notifyDailySummary: true,
      },
    });
    return serviceResponse({
      message: 'Notification preferences retrieved',
      data: {
        ...prefs,
        lowStockAlert: settings?.lowStockAlert ?? 5,
      },
    });
  }

  async updateNotifications(
    user: AuthUser,
    storeId: string,
    dto: UpdateOwnerNotificationsDto,
  ) {
    this.assertOwner(user);
    const store = await this.assertOwnsStore(user, storeId);
    const internalStoreId = store.id;

    // Update user notification prefs
    const { lowStockAlert, ...userPrefs } = dto;
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: userPrefs,
      select: {
        notifyNewSale: true,
        notifyLowStock: true,
        notifyOutOfStock: true,
        notifyStaffLogin: true,
        notifyDailySummary: true,
      },
    });

    // Update store low stock alert if provided (settings keyed by internal store id)
    let storeLowStockAlert: number | undefined;
    if (lowStockAlert !== undefined) {
      const settings = await this.prisma.settings.upsert({
        where: { storeId: internalStoreId },
        update: { lowStockAlert },
        create: { storeId: internalStoreId, lowStockAlert },
      });
      storeLowStockAlert = settings.lowStockAlert;
    } else {
      const settings = await this.prisma.settings.findUnique({
        where: { storeId: internalStoreId },
      });
      storeLowStockAlert = settings?.lowStockAlert ?? 5;
    }

    return serviceResponse({
      message: 'Notification preferences updated',
      data: {
        ...updated,
        lowStockAlert: storeLowStockAlert,
      },
    });
  }

  async getStoreSettings(user: AuthUser, storeId: string) {
    this.assertOwner(user);
    await this.assertOwnsStore(user, storeId);
    const store = await this.prisma.store.findUnique({
      where: { storeId },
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

  async getBankAccountConfig(user: AuthUser, storeId: string) {
    this.assertOwner(user);
    const store = await this.assertOwnsStore(user, storeId);
    const settings = await this.prisma.settings.findUnique({
      where: { storeId: store.id },
      select: {
        bankName: true,
        bankAccountNumber: true,
        bankAccountName: true,
      },
    });
    const isConfigured = Boolean(
      settings?.bankName &&
      settings?.bankAccountNumber &&
      settings?.bankAccountName,
    );
    return serviceResponse({
      message: 'Bank account status retrieved',
      data: {
        isConfigured,
        bankName: settings?.bankName ?? null,
        bankAccountNumber: settings?.bankAccountNumber ?? null,
        bankAccountName: settings?.bankAccountName ?? null,
      },
    });
  }

  async updateStoreSettings(
    user: AuthUser,
    storeId: string,
    dto: UpdateSettingsDto,
  ) {
    this.assertOwner(user);
    await this.assertOwnsStore(user, storeId);
    const store = await this.prisma.store.findUnique({
      where: { storeId },
      select: { id: true },
    });
    const settings = await this.prisma.settings.upsert({
      where: { storeId: store!.id },
      update: dto,
      create: { storeId: store!.id, ...dto },
    });
    return serviceResponse({ message: 'Settings updated', data: settings });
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
      this.fetchTopProductsMulti(
        storeIds,
        this.analytics.periodDays(period),
        5,
      ),
      this.prisma.sale.findMany({
        where: saleWhere(range.start, end),
        include: {
          user: { select: { name: true } },
          store: { select: { id: true, name: true, storeId: true } },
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
          store: { select: { id: true, name: true, storeId: true } },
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
          changePercent: percentChange(current.itemsSold, previous.itemsSold),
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
          storeId: e.store.storeId,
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
          storeId: s.store.storeId,
          time: formatTime(s.createdAt),
        })),
        storeBreakdown: storeAggs.map((a) => {
          const st = storeMap.get(a.storeId)!;
          return {
            storeId: st.storeId,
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
    storeId: string,
    query: StoreOwnerDashboardQueryDto,
  ) {
    this.assertOwner(user);
    const store = await this.prisma.store.findUnique({
      where: { storeId },
      select: { id: true, ownerId: true, storeId: true, settings: true },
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
      this.fetchTopProductsMulti(
        storeIds,
        this.analytics.periodDays(period),
        10,
      ),
      this.prisma.sale.findMany({
        where: {
          storeId: store.id,
          status: {
            in: [SaleStatus.COMPLETED, SaleStatus.PARTIALLY_REFUNDED],
          },
          createdAt: { gte: range.start, lte: end },
        },
        include: {
          user: { select: { name: true } },
          items: {
            include: { product: { select: { name: true } } },
          },
        },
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

    const [productCount, lowStock, cashiersTotal, cashiersOnline] =
      await Promise.all([
        this.prisma.product.count({
          where: { storeId: store.id, active: true },
        }),
        this.analytics.countLowStockForStores(storeIds),
        this.prisma.user.count({
          where: { storeId: store.id, role: 'CASHIER' as any, active: true },
        }),
        this.prisma.user.count({
          where: {
            storeId: store.id,
            role: 'CASHIER' as any,
            active: true,
            isOnline: true,
          },
        }),
      ]);

    const netCurrent = current.revenue - currentExpenses;
    const netPrevious = previous.revenue - previousExpenses;

    const st = await this.prisma.store.findUnique({
      where: { id: store.id },
      select: { id: true, name: true, storeId: true, settings: true },
    });

    return serviceResponse({
      message: 'Store dashboard retrieved',
      data: {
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
          cashierName: s.user.name,
          storeName: st!.name,
          storeId: st!.storeId,
          paymentMethod: s.paymentMethod,
          itemCount: s.items.length,
          date: s.createdAt,
          time: formatTime(s.createdAt),
          receiptLogoUrl: st.settings?.receiptLogoUrl ?? null,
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
        totalProducts: productCount,
        totalCustomers: current.transactions,
        lowStock,
        stats: {
          activeCashiers: cashiersOnline,
          totalCashiers: cashiersTotal,
          lowStockCount: lowStock.alertTotal,
        },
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
          storeId: st!.storeId,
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
          storeId: st!.storeId,
          paymentMethod: s.paymentMethod,
          itemCount: s.items.length,
          date: s.createdAt,
          time: formatTime(s.createdAt),
          receiptLogoUrl: st!.settings?.receiptLogoUrl ?? null,
          items: s.items.map((item: any) => ({
            productId: item.productId,
            productName: item.product?.name ?? item.productName,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            totalPrice: Number(item.totalPrice),
          })),
        })),
      },
    });
  }

  async getReportOverview(user: AuthUser, query: StoreOwnerDashboardQueryDto) {
    if (query.storeId) {
      return this.getDashboardForStore(user, query.storeId, query);
    }
    return this.getDashboard(user, query);
  }

  async getReportChart(user: AuthUser, query: StoreOwnerDashboardQueryDto) {
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    let stores = await this.ownedStoreIds(user, query.businessId);
    if (query.storeId) {
      stores = stores.filter(
        (s) => s.storeId === query.storeId || s.id === query.storeId,
      );
    }
    const storeIds = stores.map((s) => s.id);
    if (storeIds.length === 0) {
      return serviceResponse({
        message: 'Chart retrieved',
        data: { period, periodLabel: range.label, salesChart: [] },
      });
    }
    const salesTrend = await this.analytics.buildSalesTrendForStores(
      storeIds,
      period,
    );
    return serviceResponse({
      message: 'Chart retrieved',
      data: { period, periodLabel: range.label, salesChart: salesTrend },
    });
  }

  async getReportTopProducts(
    user: AuthUser,
    query: StoreOwnerDashboardQueryDto,
  ) {
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    let stores = await this.ownedStoreIds(user, query.businessId);
    if (query.storeId) {
      stores = stores.filter(
        (s) => s.storeId === query.storeId || s.id === query.storeId,
      );
    }
    const storeIds = stores.map((s) => s.id);
    if (storeIds.length === 0) {
      return serviceResponse({
        message: 'Top products retrieved',
        data: { periodLabel: range.label, products: [] },
      });
    }
    const products = await this.fetchTopProductsMulti(
      storeIds,
      this.analytics.periodDays(period),
      10,
    );
    return serviceResponse({
      message: 'Top products retrieved',
      data: { periodLabel: range.label, products },
    });
  }

  async getCashierSalesPerformance(
    user: AuthUser,
    storeId?: string,
    cashierId?: string,
    period?: string,
  ) {
    this.assertOwner(user);

    if (!storeId || !cashierId) {
      throw new BadRequestException(
        'storeId and cashierId query parameters are required.',
      );
    }

    const storeWhere: Prisma.StoreWhereInput = {
      storeId,
      ...(!isAdmin(user)
        ? {
            OR: [{ ownerId: user.id }, { business: { ownerId: user.id } }],
          }
        : {}),
    };
    const store = await this.prisma.store.findFirst({
      where: storeWhere,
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

    const now = new Date();
    let from: Date;
    switch (period) {
      case '7d':
        from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
        break;
      default:
        period = '30d';
        from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        break;
    }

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
      const label = dayAbbreviation(s.createdAt);
      const entry = chartMap.get(label) || { label, value: 0 };
      entry.value += Number(s.totalAmount);
      chartMap.set(label, entry);
    }
    const salesChart = Array.from(chartMap.values()).sort(
      (a, b) =>
        ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].indexOf(a.label) -
        ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].indexOf(b.label),
    );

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
        label: paymentMethodLabel(s.paymentMethod),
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
      message: 'Cashier sales performance retrieved',
      data: {
        cashier: {
          id: cashier.id,
          name: cashier.name,
          username: cashier.username,
        },
        store: {
          id: store.id,
          storeId: store.storeId,
          name: store.name,
        },
        period,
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

  async getAdjustmentReasons() {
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

  async getCashierPerformance(
    user: AuthUser,
    storeId: string,
    cashierId: string,
    query: CashierPerformanceQueryDto,
  ) {
    this.assertOwner(user);
    const storeWhere: Prisma.StoreWhereInput = {
      storeId,
      ...(!isAdmin(user)
        ? {
            OR: [{ ownerId: user.id }, { business: { ownerId: user.id } }],
          }
        : {}),
    };
    const store = await this.prisma.store.findFirst({
      where: storeWhere,
      select: { id: true, storeId: true, name: true },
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

    const period = query.period ?? ManagerReportPeriod.WEEKLY;
    const range = this.resolveDateRange({ ...query, period });
    const saleWhere: Prisma.SaleWhereInput = {
      storeId: store.id,
      userId: cashier.id,
      createdAt: { gte: range.start, lte: range.end },
      status: {
        in: [SaleStatus.COMPLETED, SaleStatus.PARTIALLY_REFUNDED],
      },
    };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const [sales, topGroups, paymentGroups, transactions, transactionTotal] =
      await Promise.all([
        this.prisma.sale.findMany({
          where: saleWhere,
          select: { createdAt: true, totalAmount: true },
          orderBy: { createdAt: 'asc' },
        }),
        this.prisma.saleItem.groupBy({
          by: ['productId'],
          where: { sale: saleWhere },
          _sum: { quantity: true, totalPrice: true },
          orderBy: { _sum: { quantity: 'desc' } },
          take: 10,
        }),
        this.prisma.sale.findMany({
          where: saleWhere,
          select: {
            paymentMethod: true,
            paymentBreakdown: true,
            totalAmount: true,
          },
        }),
        this.prisma.sale.findMany({
          where: saleWhere,
          include: { _count: { select: { items: true } } },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.sale.count({ where: saleWhere }),
      ]);

    const productDetails = topGroups.length
      ? await this.prisma.product.findMany({
          where: { id: { in: topGroups.map((item) => item.productId) } },
          select: {
            id: true,
            name: true,
            barcode: true,
            photoUrl: true,
            sellingPrice: true,
            costPrice: true,
          },
        })
      : [];
    const productsById = new Map(
      productDetails.map((product) => [product.id, product]),
    );

    const start = new Date(range.start);
    start.setHours(0, 0, 0, 0);
    const end = new Date(range.end);
    end.setHours(0, 0, 0, 0);
    const dayKey = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const salesByDay = new Map<string, number>();
    for (const sale of sales) {
      const day = new Date(sale.createdAt);
      day.setHours(0, 0, 0, 0);
      const key = dayKey(day);
      salesByDay.set(
        key,
        (salesByDay.get(key) ?? 0) + Number(sale.totalAmount),
      );
    }

    const salesChart: { label: string; value: number }[] = [];
    for (
      const day = new Date(start);
      day <= end;
      day.setDate(day.getDate() + 1)
    ) {
      const key = dayKey(day);
      const label =
        query.from && query.to
          ? day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : period === ManagerReportPeriod.MONTHLY
            ? String(day.getDate())
            : dayAbbreviation(day);
      salesChart.push({ label, value: salesByDay.get(key) ?? 0 });
    }

    const paymentTotals = new Map<string, { count: number; total: number }>();
    const addPayment = (method: string, amount: number) => {
      const current = paymentTotals.get(method) ?? { count: 0, total: 0 };
      current.count += 1;
      current.total += amount;
      paymentTotals.set(method, current);
    };
    for (const sale of paymentGroups) {
      if (
        sale.paymentMethod === 'SPLIT' &&
        Array.isArray(sale.paymentBreakdown)
      ) {
        for (const part of sale.paymentBreakdown as Array<{
          method: string;
          amount: number;
        }>) {
          addPayment(part.method, Number(part.amount));
        }
      } else {
        addPayment(sale.paymentMethod, Number(sale.totalAmount));
      }
    }
    const paymentMethods = [...paymentTotals].map(([method, totals]) => ({
      method,
      label: paymentMethodLabel(method),
      ...totals,
    }));

    return serviceResponse({
      message: 'Cashier performance retrieved',
      data: {
        cashier,
        store: { id: store.id, storeId: store.storeId, name: store.name },
        periodLabel: range.label,
        salesChart,
        topItemsScanned: topGroups.map((item) => ({
          product: productsById.get(item.productId) ?? null,
          unitsScanned: Number(item._sum.quantity ?? 0),
          salesTotal: Number(item._sum.totalPrice ?? 0),
        })),
        paymentMethods,
        transactions: transactions.map((sale) => ({
          id: sale.id,
          receiptNumber: sale.receiptNumber,
          totalAmount: Number(sale.totalAmount),
          paymentMethod: sale.paymentMethod,
          status: sale.status,
          itemCount: sale._count.items,
          soldAt: sale.createdAt,
        })),
      },
      metadata: {
        currentPage: page,
        totalPage:
          transactionTotal === 0 ? 0 : Math.ceil(transactionTotal / limit),
        limit,
        total: transactionTotal,
      },
    });
  }

  async listOrders(user: AuthUser, query: StoreOwnerOrdersQueryDto) {
    this.assertOwner(user);
    const { storeIds } = await this.resolveStoreScope(user, {
      businessId: query.businessId,
      storeId: query.storeId,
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

  async getOrder(user: AuthUser, saleId: string) {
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
          select: { id: true, name: true, storeId: true },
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
      storeId: query.storeId,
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
          store: { select: { id: true, name: true, storeId: true } },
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
      storeId: e.store.storeId,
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

  async getStaffDetail(user: AuthUser, staffId: string) {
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
            storeId: true,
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

  async deactivateStaff(user: AuthUser, staffId: string) {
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

  async refundOrder(user: AuthUser, saleId: string, dto: RefundSaleDto) {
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

  async exportTopProducts(user: AuthUser, query: StoreOwnerDashboardQueryDto) {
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

  private async assertOwnsStore(user: AuthUser, storeId: string) {
    const store = await this.prisma.store.findFirst({
      where: {
        storeId,
        ...(!isAdmin(user)
          ? {
              OR: [{ ownerId: user.id }, { business: { ownerId: user.id } }],
            }
          : {}),
      },
    });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }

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

  async getCurrentSubscription(user: AuthUser) {
    this.assertOwner(user);
    return this.subscriptions.getCurrentSubscription(user.id);
  }

  async getBillingHistory(
    user: AuthUser,
    query: { page?: number; limit?: number },
  ) {
    this.assertOwner(user);
    return this.subscriptions.getBillingHistory(
      user.id,
      query.page,
      query.limit,
    );
  }

  listBusinesses(user: AuthUser, query: PaginationDto) {
    this.assertOwner(user);
    return this.businesses.listMine(user, query);
  }

  getBusiness(user: AuthUser, id: string) {
    this.assertOwner(user);
    return this.businesses.findOne(user, id);
  }

  updateBusiness(user: AuthUser, id: string, dto: UpdateBusinessDto) {
    this.assertOwner(user);
    return this.businesses.update(user, id, dto);
  }

  async listStores(user: AuthUser, query: PaginationDto) {
    this.assertOwner(user);
    const where: Prisma.StoreWhereInput = {
      ...this.ownerScope(user),
      ...(query.businessId ? { businessId: query.businessId } : {}),
    };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [stores, total] = await Promise.all([
      this.prisma.store.findMany({
        where,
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
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.store.count({ where }),
    ]);
    return paginatedServiceResponse({
      message: 'Stores retrieved',
      data: stores.map((s) => ({
        id: s.id,
        storeId: s.storeId,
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
      total,
      page,
      limit,
    });
  }

  previewStoreId(businessId: string, location: string) {
    return this.stores.previewOrganizationId(businessId, location);
  }

  createStore(user: AuthUser, dto: CreateStoreDto) {
    this.assertOwner(user);
    return this.stores.createWithTeam(user, dto);
  }

  verifyStore(user: AuthUser, dto: VerifyStoreDto) {
    this.assertOwner(user);
    return this.stores.verifyStore(user, dto);
  }

  getStore(user: AuthUser, storeId: string) {
    this.assertOwner(user);
    return this.stores.findByStoreId(user, storeId);
  }

  updateStore(user: AuthUser, storeId: string, dto: UpdateStoreDto) {
    this.assertOwner(user);
    return this.stores.updateForOwner(user, storeId, dto);
  }

  async addStoreProduct(
    user: AuthUser,
    storeId: string,
    dto: CreateProductDto,
    image?: Express.Multer.File,
  ) {
    this.assertOwner(user);
    const store = await this.assertOwnsStore(user, storeId);
    return this.manager.addProduct({ ...user, storeId: store.id }, dto, image);
  }

  async getStoreInventorySummary(user: AuthUser, storeId: string) {
    const actor = await this.inventoryActor(user, storeId);
    return this.manager.inventorySummary(actor);
  }

  async listStoreInventory(
    user: AuthUser,
    storeId: string,
    query: ManagerInventoryQueryDto,
  ) {
    const actor = await this.inventoryActor(user, storeId);
    return this.manager.listInventoryProducts(actor, query);
  }

  async getStoreInventoryProductByBarcode(
    user: AuthUser,
    storeId: string,
    barcode: string,
  ) {
    const actor = await this.inventoryActor(user, storeId);
    return this.manager.getProductByBarcode(actor, barcode);
  }

  async getStoreInventoryProduct(
    user: AuthUser,
    storeId: string,
    productId: string,
  ) {
    const actor = await this.inventoryActor(user, storeId);
    return this.manager.getProduct(actor, productId);
  }

  async updateStoreInventoryProduct(
    user: AuthUser,
    storeId: string,
    productId: string,
    dto: UpdateProductDto,
    image?: Express.Multer.File,
  ) {
    const actor = await this.inventoryActor(user, storeId);
    return this.manager.updateProduct(actor, productId, dto, image);
  }

  async deleteStoreInventoryProduct(
    user: AuthUser,
    storeId: string,
    productId: string,
  ) {
    const actor = await this.inventoryActor(user, storeId);
    return this.manager.deleteProduct(actor, productId);
  }

  async previewStoreStockAdjustment(
    user: AuthUser,
    storeId: string,
    productId: string,
    type: 'ADD' | 'REMOVE' | 'SET',
    quantity: number,
  ) {
    const actor = await this.inventoryActor(user, storeId);
    return this.manager.previewAdjustStock(actor, productId, type, quantity);
  }

  async adjustStoreStock(user: AuthUser, storeId: string, dto: AdjustStockDto) {
    const actor = await this.inventoryActor(user, storeId);
    return this.manager.adjustStock(actor, dto);
  }

  private async inventoryActor(user: AuthUser, storeId: string) {
    this.assertOwner(user);
    const store = await this.assertOwnsStore(user, storeId);
    return { ...user, storeId: store.id };
  }

  listStoreStaff(user: AuthUser, storeId: string, q: PaginationDto) {
    this.assertOwner(user);
    return this.stores.getMembers(user, storeId, q);
  }

  addStaff(user: AuthUser, storeId: string, dto: CreateStaffDto) {
    this.assertOwner(user);
    return this.stores.addMember(user, storeId, dto);
  }

  addTeam(user: AuthUser, storeId: string, members: CreateStaffDto[]) {
    this.assertOwner(user);
    return this.stores.createTeam(user, storeId, { members });
  }

  async listAllStaff(user: AuthUser, query: PaginationDto) {
    this.assertOwner(user);
    const where: Prisma.UserWhereInput = {
      store: {
        ...this.ownerScope(user),
        ...(query.businessId ? { businessId: query.businessId } : {}),
      },
      role: {
        in: [
          UserRole.MANAGER,
          UserRole.CASHIER,
          UserRole.INVENTORY_MANAGER,
          UserRole.ACCOUNTANT,
        ],
      },
      ...(query.active !== undefined ? { active: query.active } : {}),
    };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [rows, total, activeCount, cashiers, inventoryManagers, accountants] =
      await Promise.all([
        this.prisma.user.findMany({
          where,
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
                storeId: true,
                name: true,
              },
            },
          },
          orderBy: [{ store: { name: 'asc' } }, { name: 'asc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.user.count({ where }),
        this.prisma.user.count({ where: { ...where, active: true } }),
        this.prisma.user.count({
          where: { ...where, role: UserRole.CASHIER, active: true },
        }),
        this.prisma.user.count({
          where: {
            ...where,
            role: UserRole.INVENTORY_MANAGER,
            active: true,
          },
        }),
        this.prisma.user.count({
          where: { ...where, role: UserRole.ACCOUNTANT, active: true },
        }),
      ]);
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const members = await Promise.all(
      rows.map(async (r) => {
        let salesTotalToday = 0;
        if (r.role === UserRole.CASHIER) {
          const agg = await this.prisma.sale.aggregate({
            where: {
              storeId: r.store!.id,
              userId: r.id,
              createdAt: { gte: start },
              status: SaleStatus.COMPLETED,
            },
            _sum: { totalAmount: true },
          });
          salesTotalToday = Number(agg._sum.totalAmount ?? 0);
        }
        return {
          id: r.id,
          name: r.name,
          username: r.username,
          role: r.role,
          email: r.email,
          phone: r.phone,
          active: r.active,
          isOnline: r.isOnline,
          storeId: r.store!.id,
          storeName: r.store!.name,
          salesTotalToday,
        };
      }),
    );

    return serviceResponse({
      message: 'Staff retrieved',
      data: {
        overview: {
          total,
          active: activeCount,
          inactive: total - activeCount,
          cashiers,
          inventoryManagers,
          accountants,
        },
        members,
      },
      metadata: {
        currentPage: page,
        totalPage: total === 0 ? 0 : Math.ceil(total / limit),
        limit,
        total,
      },
    });
  }

  async storeStaffOverview(
    user: AuthUser,
    storeId: string,
    query: PaginationDto,
  ) {
    this.assertOwner(user);
    const store = await this.prisma.store.findUnique({
      where: { storeId },
      select: { id: true, name: true },
    });
    if (!store) throw new NotFoundException('Store not found');

    const staffWhere: Prisma.UserWhereInput = {
      storeId: store.id,
      role: {
        in: [
          UserRole.CASHIER,
          UserRole.INVENTORY_MANAGER,
          UserRole.ACCOUNTANT,
          UserRole.MANAGER,
        ],
      },
      ...(query.active !== undefined ? { active: query.active } : {}),
      ...(query.search
        ? {
            OR: [
              {
                name: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
              {
                username: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const [
      total,
      activeCount,
      cashiers,
      managers,
      inventoryManagers,
      accountants,
    ] = await Promise.all([
      this.prisma.user.count({ where: staffWhere }),
      this.prisma.user.count({ where: { ...staffWhere, active: true } }),
      this.prisma.user.count({
        where: { storeId: store.id, role: UserRole.CASHIER, active: true },
      }),
      this.prisma.user.count({
        where: { storeId: store.id, role: UserRole.MANAGER, active: true },
      }),
      this.prisma.user.count({
        where: {
          storeId: store.id,
          role: UserRole.INVENTORY_MANAGER,
          active: true,
        },
      }),
      this.prisma.user.count({
        where: {
          storeId: store.id,
          role: UserRole.ACCOUNTANT,
          active: true,
        },
      }),
    ]);

    const staff = await this.prisma.user.findMany({
      where: staffWhere,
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
    });

    const members = await Promise.all(
      staff.map(async (s) => {
        let salesTotalToday = 0;
        if (s.role === UserRole.CASHIER) {
          const agg = await this.prisma.sale.aggregate({
            where: {
              storeId: store.id,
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
      message: 'Staff retrieved',
      data: {
        overview: {
          total,
          active: activeCount,
          inactive: total - activeCount,
          cashiers,
          managers,
          inventoryManagers,
          accountants,
        },
        members,
      },
      metadata: {
        currentPage: page,
        totalPage: total === 0 ? 0 : Math.ceil(total / limit),
        limit,
        total,
      },
    });
  }

  async updateStaff(user: AuthUser, id: string, dto: UpdateStaffDto) {
    this.assertOwner(user);
    const target = await this.prisma.user.findFirst({
      where: {
        id,
        store: this.ownerScope(user),
      },
    });
    if (!target) throw new NotFoundException('Staff not found');

    if (dto.username && dto.username !== target.username) {
      const usernameTaken = await this.prisma.user.findUnique({
        where: { username: dto.username },
        select: { id: true },
      });
      if (usernameTaken) {
        throw new ConflictException('This username is already in use');
      }
    }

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
      username: dto.username,
      email: dto.email,
      phone: dto.phone,
      role: dto.role,
      active: dto.active,
    };

    if (dto.checkoutPin) {
      payload.signInPinHash = await bcrypt.hash(dto.checkoutPin, 10);
      payload.passwordHash = await bcrypt.hash(dto.checkoutPin, 10);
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

  previewStaffUsername(storeId: string, fullName: string, location?: string) {
    return this.stores.previewStaffUsername(storeId, fullName, location ?? '');
  }

  private async aggregateStores(storeIds: string[], from: Date, to: Date) {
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
    storeIds: string[],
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
