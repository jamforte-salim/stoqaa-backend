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
  RefundSaleDto,
  UpdateProductDto,
  UpdateStaffDto,
} from '@app/dto';
import { STAFF_ROLE_LABELS } from '@app/enum';
import { PrismaService, paginatedServiceResponse, serviceResponse } from '@app/service';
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
<<<<<<< HEAD
=======
import { SubscriptionService } from '../subscriptions/subscription.service';
>>>>>>> feature-x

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
<<<<<<< HEAD
=======
    private readonly subscriptions: SubscriptionService,
>>>>>>> feature-x
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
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
      salesToday,
      lowStock,
      cashiersTotal,
      cashiersOnline,
      managerRow,
      totalProducts,
      staffCounts,
      salesChart,
      topProducts,
      recentTransactions,
    ] = await Promise.all([
      this.analytics.aggregatePeriod(storeId, start, end),
      this.analytics.countLowStock(storeId),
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
      this.analytics.buildSalesTrend(storeId, ManagerReportPeriod.WEEKLY),
      this.analytics.fetchTopProducts(storeId, 7, 4),
      this.analytics.fetchRecentTransactions(storeId, 5),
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
          totalSalesToday: salesToday.revenue,
          totalTransactionsToday: salesToday.transactions,
          totalProducts,
          totalStaff: staffCounts.total,
          activeStaff: staffCounts.active,
          lowStockCount: lowStock.alertTotal,
          lowStock,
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
<<<<<<< HEAD
=======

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

>>>>>>> feature-x
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    const end = new Date();

    const [current, previous, salesTrend, topProducts, paymentMethods, recentTransactions] =
      await Promise.all([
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

<<<<<<< HEAD
  async getStaff(user: AuthUser, id: number) {
=======
  async getStaff(user: AuthUser, id: string) {
>>>>>>> feature-x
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

<<<<<<< HEAD
  updateStaff(user: AuthUser, id: number, dto: UpdateStaffDto) {
    return this.users.update(user, id, dto);
  }

  async deactivateStaff(user: AuthUser, id: number) {
=======
  updateStaff(user: AuthUser, id: string, dto: UpdateStaffDto) {
    return this.users.update(user, id, dto);
  }

  async deactivateStaff(user: AuthUser, id: string) {
>>>>>>> feature-x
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

<<<<<<< HEAD
  getProduct(user: AuthUser, productId: number) {
=======
  getProduct(user: AuthUser, productId: string) {
>>>>>>> feature-x
    return this.products.findOne(user, productId).then((res) =>
      serviceResponse({
        message: res.message,
        data: this.mapProductDetail(res.data),
      }),
    );
  }

  updateProduct(
    user: AuthUser,
<<<<<<< HEAD
    productId: number,
=======
    productId: string,
>>>>>>> feature-x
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
<<<<<<< HEAD
    productId: number,
=======
    productId: string,
>>>>>>> feature-x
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
          throw new BadRequestException('Insufficient stock for this adjustment');
        }
        return serviceResponse({
          message: 'Adjustment preview',
          data: {
            productId: product.id,
            productName: product.name,
            currentStock,
            type,
            quantity: type === 'SET' ? Math.abs(quantity - currentStock) : quantity,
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

  async getProductByBarcode(user: AuthUser, barcode: string) {
    const result = await this.products.findByBarcode(user, barcode);
    return serviceResponse({
      message: result.message,
      data: this.mapProductDetail(result.data),
    });
  }

<<<<<<< HEAD
  async deleteProduct(user: AuthUser, productId: number) {
=======
  async deleteProduct(user: AuthUser, productId: string) {
>>>>>>> feature-x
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
      this.analytics.paymentBreakdown(
        storeId,
        start,
        end,
        paymentMethodLabel,
      ),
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

<<<<<<< HEAD
  refundTransaction(user: AuthUser, saleId: number, dto: RefundSaleDto) {
    return this.sales.refund(user, saleId, dto);
  }

  getTransaction(user: AuthUser, saleId: number) {
=======
  refundTransaction(user: AuthUser, saleId: string, dto: RefundSaleDto) {
    return this.sales.refund(user, saleId, dto);
  }

  getTransaction(user: AuthUser, saleId: string) {
>>>>>>> feature-x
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

<<<<<<< HEAD
  private async staffOverviewCounts(storeId: number) {
=======
  private async staffOverviewCounts(storeId: string) {
>>>>>>> feature-x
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

  private mapInventoryRow(r: {
    quantity: number;
    product: {
<<<<<<< HEAD
      id: number;
=======
      id: string;
>>>>>>> feature-x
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
<<<<<<< HEAD
    id: number;
=======
    id: string;
>>>>>>> feature-x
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
