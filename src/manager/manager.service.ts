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
  CreateProductDto,
  CreateStaffDto,
  ManagerInventoryQueryDto,
  ManagerReportPeriod,
  ManagerReportQueryDto,
  ManagerStaffQueryDto,
  ManagerTopProductsQueryDto,
  ManagerTransactionsQueryDto,
  UpdateProductDto,
  UpdateStaffDto,
} from '@app/dto';
import { STAFF_ROLE_LABELS } from '@app/enum';
import { PrismaService, serviceResponse } from '@app/service';
import { StoresService } from '../stores/stores.service';
import { ProductsService } from '../products/products.service';
import { InventoryService } from '../inventory/inventory.service';
import { ReportsService } from '../reports/reports.service';
import { UsersService } from '../users/users.service';
import { SalesService } from '../sales/sales.service';
import {
  dayAbbreviation,
  formatRangeLabel,
  formatTime,
  paymentMethodLabel,
  percentChange,
  periodToDays,
  resolvePeriodRange,
} from './manager-report.util';

const COMPLETED_SALE: SaleStatus[] = [
  SaleStatus.COMPLETED,
  SaleStatus.PARTIALLY_REFUNDED,
];

@Injectable()
export class ManagerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stores: StoresService,
    private readonly products: ProductsService,
    private readonly inventory: InventoryService,
    private readonly reports: ReportsService,
    private readonly users: UsersService,
    private readonly sales: SalesService,
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  private saleWhere(
    storeId: number,
    from: Date,
    to: Date,
  ): Prisma.SaleWhereInput {
    return {
      storeId,
      status: { in: COMPLETED_SALE },
      createdAt: { gte: from, lte: to },
    };
  }

  async getDashboard(user: AuthUser) {
    const storeId = this.storeId(user);
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      include: { business: { select: { name: true } } },
    });
    if (!store) throw new NotFoundException('Store not found');

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();

    const [
      salesAgg,
      lowStockCount,
      cashiersTotal,
      cashiersOnline,
      managerRow,
      totalProducts,
      staffCounts,
      salesChart,
      topProducts,
      recentTransactions,
    ] = await Promise.all([
      this.prisma.sale.aggregate({
        where: this.saleWhere(storeId, start, end),
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
      this.prisma.inventory.count({
        where: {
          storeId,
          product: { active: true },
          quantity: { lte: 5 },
        },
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
      this.staffOverviewCounts(storeId),
      this.buildSalesTrend(storeId, ManagerReportPeriod.WEEKLY),
      this.fetchTopProducts(storeId, 7, 4),
      this.fetchRecentTransactions(storeId, 5),
    ]);

    return serviceResponse({
      message: 'Manager dashboard',
      data: {
        businessName: store.business.name,
        store: {
          name: store.name,
          organizationId: store.organizationId,
          location: store.location,
          address: store.address,
        },
        manager: {
          name: managerRow?.name ?? user.username ?? 'Manager',
          role: managerRow?.role ?? UserRole.MANAGER,
          isOnline: managerRow?.isOnline ?? false,
        },
        stats: {
          totalSalesToday: Number(salesAgg._sum.totalAmount ?? 0),
          totalTransactionsToday: salesAgg._count._all,
          totalProducts,
          totalStaff: staffCounts.total,
          activeStaff: staffCounts.active,
          lowStockCount,
          activeCashiers: cashiersOnline,
          totalCashiers: cashiersTotal,
        },
        salesChart,
        topProducts,
        recentTransactions,
      },
    });
  }

  async getFinancialOverview(
    user: AuthUser,
    query: ManagerReportQueryDto,
  ) {
    const storeId = this.storeId(user);
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = resolvePeriodRange(period);
    const end = new Date();

    const [current, previous, salesTrend, topProducts, paymentMethods, recentTransactions] =
      await Promise.all([
        this.aggregatePeriod(storeId, range.start, end),
        this.aggregatePeriod(storeId, range.previousStart, range.previousEnd),
        this.buildSalesTrend(storeId, period),
        this.fetchTopProducts(storeId, periodToDays(period), 4),
        this.paymentBreakdown(storeId, range.start, end),
        this.fetchRecentTransactions(storeId, 5),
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
        salesTrend,
        topProducts,
        paymentMethods: paymentMethods.methods,
        paymentMethodsTotal: paymentMethods.totalCount,
        recentTransactions,
      },
    });
  }

  async listStaffWithSales(
    user: AuthUser,
    query: ManagerStaffQueryDto,
  ) {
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

    const [overview, staff] = await Promise.all([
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
      }),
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
    });
  }

  getAssignableStaffRoles() {
    const roles = [UserRole.CASHIER, UserRole.INVENTORY_MANAGER, UserRole.ACCOUNTANT]
      .map((value) => ({ value, ...STAFF_ROLE_LABELS[value]! }))
      .filter(Boolean);

    return serviceResponse({ message: 'Assignable roles', data: roles });
  }

  async getStaff(user: AuthUser, id: number) {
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

  updateStaff(user: AuthUser, id: number, dto: UpdateStaffDto) {
    return this.users.update(user, id, dto);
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
        select: { organizationId: true },
      })
      .then((s) => this.stores.addMember(user, s!.organizationId, dto));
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

  async listInventoryProducts(
    user: AuthUser,
    query: ManagerInventoryQueryDto,
  ) {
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

    const rows = await this.prisma.inventory.findMany({
      where,
      include: { product: true },
      orderBy: { product: { name: 'asc' } },
      skip,
      take: limit,
    });

    return serviceResponse({
      message: 'Products',
      data: rows.map((r) => this.mapInventoryRow(r)),
    });
  }

  getProduct(user: AuthUser, productId: number) {
    return this.products.findOne(user, productId).then((res) =>
      serviceResponse({
        message: res.message,
        data: this.mapProductDetail(res.data),
      }),
    );
  }

  updateProduct(
    user: AuthUser,
    productId: number,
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
    productId: number,
    type: InventoryAdjustmentType,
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
        const delta =
          type === InventoryAdjustmentType.ADD ? quantity : -quantity;
        const newStock = currentStock + delta;
        if (newStock < 0) {
          throw new BadRequestException('Insufficient stock for this adjustment');
        }
        return serviceResponse({
          message: 'Adjustment preview',
          data: {
            productId: product.id,
            productName: product.name,
            currentStock,
            type,
            quantity,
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
    return this.products.create(user, dto, image);
  }

  adjustStock(user: AuthUser, dto: AdjustStockDto) {
    return this.inventory.adjust(user, dto);
  }

  dailyReport(user: AuthUser, date?: string) {
    return this.reports.dailySummary(user, date);
  }

  async salesChart(user: AuthUser, period: ManagerReportPeriod) {
    const storeId = this.storeId(user);
    const points = await this.buildSalesTrend(storeId, period);
    return serviceResponse({
      message: 'Sales chart',
      data: { period, points },
    });
  }

  async topProducts(user: AuthUser, query: ManagerTopProductsQueryDto) {
    const storeId = this.storeId(user);
    const period = query.period ?? ManagerReportPeriod.WEEKLY;
    const range = resolvePeriodRange(period);
    const limit = query.limit ?? 10;
    const products = await this.fetchTopProducts(
      storeId,
      periodToDays(period),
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
    const limit = query.limit ?? 10;
    const data = await this.fetchRecentTransactions(storeId, limit);
    return serviceResponse({ message: 'Transactions', data });
  }

  getTransaction(user: AuthUser, saleId: number) {
    return this.sales.findOne(user, saleId).then((res) => {
      const sale = res.data;
      return serviceResponse({
        message: 'Transaction retrieved',
        data: {
          id: sale.id,
          receiptNumber: sale.receiptNumber,
          soldAt: sale.createdAt,
          time: formatTime(sale.createdAt),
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

  private async staffOverviewCounts(storeId: number) {
    const staffWhere: Prisma.UserWhereInput = {
      storeId,
      role: {
        in: [
          UserRole.CASHIER,
          UserRole.INVENTORY_MANAGER,
          UserRole.ACCOUNTANT,
        ],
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

  private async aggregatePeriod(storeId: number, from: Date, to: Date) {
    const where = this.saleWhere(storeId, from, to);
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

  private async buildSalesTrend(
    storeId: number,
    period: ManagerReportPeriod,
  ) {
    const points: { label: string; value: number }[] = [];
    const now = new Date();

    if (period === ManagerReportPeriod.MONTHLY) {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const daysInMonth = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0,
      ).getDate();
      for (let d = 1; d <= daysInMonth; d++) {
        const dayStart = new Date(start.getFullYear(), start.getMonth(), d);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);
        if (dayStart > now) break;
        const agg = await this.prisma.sale.aggregate({
          where: this.saleWhere(storeId, dayStart, dayEnd),
          _sum: { totalAmount: true },
        });
        points.push({
          label: String(d),
          value: Number(agg._sum.totalAmount ?? 0),
        });
      }
      return points;
    }

    const days = period === ManagerReportPeriod.WEEKLY ? 7 : 1;
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const start = new Date(d);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      const agg = await this.prisma.sale.aggregate({
        where: this.saleWhere(storeId, start, end),
        _sum: { totalAmount: true },
      });
      points.push({
        label:
          period === ManagerReportPeriod.WEEKLY
            ? dayAbbreviation(start)
            : 'Today',
        value: Number(agg._sum.totalAmount ?? 0),
      });
    }
    return points;
  }

  private async fetchTopProducts(
    storeId: number,
    days: number,
    limit: number,
  ) {
    const from = new Date();
    from.setDate(from.getDate() - days);

    const top = await this.prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          storeId,
          createdAt: { gte: from },
          status: SaleStatus.COMPLETED,
        },
      },
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { totalPrice: 'desc' } },
      take: limit,
    });

    if (top.length === 0) return [];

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

  private async fetchRecentTransactions(storeId: number, limit: number) {
    const sales = await this.prisma.sale.findMany({
      where: { storeId, status: SaleStatus.COMPLETED },
      include: {
        user: { select: { name: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return sales.map((sale) => ({
      id: sale.id,
      receiptNumber: sale.receiptNumber,
      totalAmount: Number(sale.totalAmount),
      itemCount: sale._count.items,
      cashierName: sale.user.name,
      time: formatTime(sale.createdAt),
      soldAt: sale.createdAt,
    }));
  }

  private async paymentBreakdown(storeId: number, from: Date, to: Date) {
    const rows = await this.prisma.sale.groupBy({
      by: ['paymentMethod'],
      where: this.saleWhere(storeId, from, to),
      _sum: { totalAmount: true },
      _count: { _all: true },
    });

    const methods = rows.map((r) => ({
      method: r.paymentMethod,
      label: paymentMethodLabel(r.paymentMethod),
      count: r._count._all,
      total: Number(r._sum.totalAmount ?? 0),
    }));

    const totalCount = methods.reduce((n, m) => n + m.count, 0);
    return { methods, totalCount };
  }

  private mapInventoryRow(r: {
    quantity: number;
    product: {
      id: number;
      name: string;
      barcode: string | null;
      sellingPrice: Prisma.Decimal;
      costPrice: Prisma.Decimal;
      photoUrl: string | null;
      lowStockThreshold: number;
    };
  }) {
    return {
      productId: r.product.id,
      name: r.product.name,
      barcode: r.product.barcode,
      sellingPrice: Number(r.product.sellingPrice),
      costPrice: Number(r.product.costPrice),
      unitsLeft: r.quantity,
      stockStatus:
        r.quantity <= 0
          ? 'out_of_stock'
          : r.quantity <= r.product.lowStockThreshold
            ? 'low_stock'
            : 'in_stock',
      photoUrl: r.product.photoUrl,
    };
  }

  private mapProductDetail(product: {
    id: number;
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
      productId: product.id,
      name: product.name,
      barcode: product.barcode,
      sellingPrice: Number(product.sellingPrice),
      costPrice: Number(product.costPrice),
      unitsLeft: qty,
      stockStatus:
        qty <= 0
          ? 'out_of_stock'
          : qty <= product.lowStockThreshold
            ? 'low_stock'
            : 'in_stock',
      photoUrl: product.photoUrl,
    };
  }
}
