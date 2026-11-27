import { Injectable } from '@nestjs/common';
import { PaymentMethod, Prisma, SaleStatus } from '@prisma/client';

import { ManagerReportPeriod } from '@app/dto';
import { PrismaService } from '@app/service';
import {
  dayAbbreviation,
  formatRangeLabel,
  formatTime,
  periodToDays,
  resolvePeriodRange,
} from '../manager/manager-report.util';

const COMPLETED_SALE: SaleStatus[] = [
  SaleStatus.COMPLETED,
  SaleStatus.PARTIALLY_REFUNDED,
];

export type PaymentLabelFn = (method: string) => string;

@Injectable()
export class StoreAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  saleWhere(
<<<<<<< HEAD
    storeId: number,
=======
    storeId: string,
>>>>>>> feature-x
    from: Date,
    to: Date,
  ): Prisma.SaleWhereInput {
    return {
      storeId,
      status: { in: COMPLETED_SALE },
      createdAt: { gte: from, lte: to },
    };
  }

<<<<<<< HEAD
  async aggregatePeriod(storeId: number, from: Date, to: Date) {
=======
  async aggregatePeriod(storeId: string, from: Date, to: Date) {
>>>>>>> feature-x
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

<<<<<<< HEAD
  async sumExpenses(storeId: number, from: Date, to: Date) {
=======
  async sumExpenses(storeId: string, from: Date, to: Date) {
>>>>>>> feature-x
    const agg = await this.prisma.expense.aggregate({
      where: { storeId, createdAt: { gte: from, lte: to } },
      _sum: { amount: true },
    });
    return Number(agg._sum.amount ?? 0);
  }

<<<<<<< HEAD
  async buildSalesTrend(storeId: number, period: ManagerReportPeriod) {
=======
  async buildSalesTrend(storeId: string, period: ManagerReportPeriod) {
>>>>>>> feature-x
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

<<<<<<< HEAD
  async fetchTopProducts(storeId: number, days: number, limit: number) {
=======
  async fetchTopProducts(storeId: string, days: number, limit: number) {
>>>>>>> feature-x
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

  async fetchTopProductsInRange(
<<<<<<< HEAD
    storeId: number,
=======
    storeId: string,
>>>>>>> feature-x
    from: Date,
    to: Date,
    limit: number,
  ) {
    const top = await this.prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          storeId,
          createdAt: { gte: from, lte: to },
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

<<<<<<< HEAD
  async fetchRecentTransactions(storeId: number, limit: number) {
=======
  async fetchRecentTransactions(storeId: string, limit: number) {
>>>>>>> feature-x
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

  resolveDateRange(
    period?: ManagerReportPeriod,
    fromStr?: string,
    toStr?: string,
  ) {
    if (fromStr && toStr) {
      const start = new Date(fromStr);
      const end = new Date(toStr);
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
    const p = period ?? ManagerReportPeriod.TODAY;
    const range = resolvePeriodRange(p);
    return {
      start: range.start,
      end: new Date(),
      previousStart: range.previousStart,
      previousEnd: range.previousEnd,
      label: range.label,
    };
  }

<<<<<<< HEAD
  async countLowStock(storeId: number) {
    return this.countLowStockForStores([storeId]);
  }

  async countLowStockForStores(storeIds: number[]) {
=======
  async countLowStock(storeId: string) {
    return this.countLowStockForStores([storeId]);
  }

  async countLowStockForStores(storeIds: string[]) {
>>>>>>> feature-x
    if (!storeIds.length) {
      return {
        productCount: 0,
        outOfStock: 0,
        lowStock: 0,
        alertTotal: 0,
      };
    }
    const rows = await this.prisma.inventory.findMany({
      where: { storeId: { in: storeIds }, product: { active: true } },
      include: { product: { select: { lowStockThreshold: true } } },
    });
    let outOfStock = 0;
    let lowStock = 0;
    for (const r of rows) {
      if (r.quantity <= 0) outOfStock++;
      else if (r.quantity <= r.product.lowStockThreshold) lowStock++;
    }
    return {
      productCount: rows.length,
      outOfStock,
      lowStock,
      alertTotal: outOfStock + lowStock,
    };
  }

<<<<<<< HEAD
  async listLowStockProducts(storeId: number, limit = 50) {
=======
  async listLowStockProducts(storeId: string, limit = 50) {
>>>>>>> feature-x
    const rows = await this.prisma.inventory.findMany({
      where: { storeId, product: { active: true } },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            barcode: true,
            lowStockThreshold: true,
            sellingPrice: true,
          },
        },
      },
      orderBy: { quantity: 'asc' },
    });

    const items = rows
      .filter(
        (r) =>
          r.quantity <= 0 || r.quantity <= r.product.lowStockThreshold,
      )
      .slice(0, limit)
      .map((r) => ({
        productId: r.product.id,
        name: r.product.name,
        barcode: r.product.barcode,
        unitsLeft: r.quantity,
        lowStockThreshold: r.product.lowStockThreshold,
        sellingPrice: Number(r.product.sellingPrice),
        stockStatus: r.quantity <= 0 ? 'out_of_stock' : 'low_stock',
      }));

    return items;
  }

  async listTransactions(
<<<<<<< HEAD
    storeId: number,
=======
    storeId: string,
>>>>>>> feature-x
    from: Date,
    to: Date,
    page: number,
    limit: number,
    filters?: {
      status?: SaleStatus;
      paymentMethod?: PaymentMethod;
      q?: string;
<<<<<<< HEAD
      userId?: number;
=======
      userId?: string;
>>>>>>> feature-x
    },
  ) {
    const search = filters?.q?.trim();
    const where: Prisma.SaleWhereInput = {
      storeId,
      createdAt: { gte: from, lte: to },
      ...(filters?.userId ? { userId: filters.userId } : {}),
      ...(filters?.status
        ? { status: filters.status }
        : { status: { in: COMPLETED_SALE } }),
      ...(filters?.paymentMethod
        ? { paymentMethod: filters.paymentMethod }
        : {}),
      ...(search
        ? {
            OR: [
              { receiptNumber: { contains: search, mode: 'insensitive' } },
              { user: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const skip = (page - 1) * limit;
    const [sales, total] = await Promise.all([
      this.prisma.sale.findMany({
        where,
        include: {
          user: { select: { name: true } },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.sale.count({ where }),
    ]);

    return {
      total,
      items: sales.map((sale) => ({
        id: sale.id,
        receiptNumber: sale.receiptNumber,
        totalAmount: Number(sale.totalAmount),
        itemCount: sale._count.items,
        cashierName: sale.user.name,
        status: sale.status,
        time: formatTime(sale.createdAt),
        soldAt: sale.createdAt,
        paymentMethod: sale.paymentMethod,
      })),
    };
  }

  async paymentBreakdown(
<<<<<<< HEAD
    storeId: number,
=======
    storeId: string,
>>>>>>> feature-x
    from: Date,
    to: Date,
    labelFn: PaymentLabelFn,
  ) {
    const rows = await this.prisma.sale.groupBy({
      by: ['paymentMethod'],
      where: this.saleWhere(storeId, from, to),
      _sum: { totalAmount: true },
      _count: { _all: true },
    });

    const methods = rows.map((r) => ({
      method: r.paymentMethod,
      label: labelFn(r.paymentMethod),
      count: r._count._all,
      total: Number(r._sum.totalAmount ?? 0),
    }));

    const totalCount = methods.reduce((n, m) => n + m.count, 0);
    const totalAmount = methods.reduce((n, m) => n + m.total, 0);
    return { methods, totalCount, totalAmount };
  }

  resolvePeriod(period: ManagerReportPeriod, ref = new Date()) {
    return resolvePeriodRange(period, ref);
  }

  periodDays(period: ManagerReportPeriod) {
    return periodToDays(period);
  }

  saleWhereForStores(
<<<<<<< HEAD
    storeIds: number[],
=======
    storeIds: string[],
>>>>>>> feature-x
    from: Date,
    to: Date,
  ): Prisma.SaleWhereInput {
    return {
      storeId: { in: storeIds },
      status: { in: COMPLETED_SALE },
      createdAt: { gte: from, lte: to },
    };
  }

<<<<<<< HEAD
  async sumExpensesForStores(storeIds: number[], from: Date, to: Date) {
=======
  async sumExpensesForStores(storeIds: string[], from: Date, to: Date) {
>>>>>>> feature-x
    if (!storeIds.length) return 0;
    const agg = await this.prisma.expense.aggregate({
      where: {
        storeId: { in: storeIds },
        createdAt: { gte: from, lte: to },
      },
      _sum: { amount: true },
    });
    return Number(agg._sum.amount ?? 0);
  }

  async buildSalesTrendForStores(
<<<<<<< HEAD
    storeIds: number[],
=======
    storeIds: string[],
>>>>>>> feature-x
    period: ManagerReportPeriod,
  ) {
    if (!storeIds.length) return [];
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
          where: this.saleWhereForStores(storeIds, dayStart, dayEnd),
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
        where: this.saleWhereForStores(storeIds, start, end),
        _sum: { totalAmount: true },
      });
      points.push({
        label: dayAbbreviation(start),
        value: Number(agg._sum.totalAmount ?? 0),
      });
    }
    return points;
  }

  async paymentBreakdownForStores(
<<<<<<< HEAD
    storeIds: number[],
=======
    storeIds: string[],
>>>>>>> feature-x
    from: Date,
    to: Date,
    labelFn: PaymentLabelFn,
  ) {
    if (!storeIds.length) {
      return { methods: [], totalCount: 0, totalAmount: 0 };
    }
    const rows = await this.prisma.sale.groupBy({
      by: ['paymentMethod'],
      where: this.saleWhereForStores(storeIds, from, to),
      _sum: { totalAmount: true },
      _count: { _all: true },
    });

    const methods = rows.map((r) => ({
      method: r.paymentMethod,
      label: labelFn(r.paymentMethod),
      count: r._count._all,
      total: Number(r._sum.totalAmount ?? 0),
    }));

    const totalCount = methods.reduce((n, m) => n + m.count, 0);
    const totalAmount = methods.reduce((n, m) => n + m.total, 0);
    return { methods, totalCount, totalAmount };
  }

  async listTransactionsForStores(
<<<<<<< HEAD
    storeIds: number[],
=======
    storeIds: string[],
>>>>>>> feature-x
    from: Date,
    to: Date,
    page: number,
    limit: number,
    filters?: {
      status?: SaleStatus;
      paymentMethod?: PaymentMethod;
      q?: string;
<<<<<<< HEAD
      userId?: number;
=======
      userId?: string;
>>>>>>> feature-x
    },
  ) {
    if (!storeIds.length) {
      return { total: 0, items: [] };
    }

    const search = filters?.q?.trim();
    const where: Prisma.SaleWhereInput = {
      storeId: { in: storeIds },
      createdAt: { gte: from, lte: to },
      ...(filters?.userId ? { userId: filters.userId } : {}),
      ...(filters?.status ? { status: filters.status } : {}),
      ...(filters?.paymentMethod
        ? { paymentMethod: filters.paymentMethod }
        : {}),
      ...(search
        ? {
            OR: [
              { receiptNumber: { contains: search, mode: 'insensitive' } },
              { user: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * limit;
    const [sales, total] = await Promise.all([
      this.prisma.sale.findMany({
        where,
        include: {
          user: { select: { name: true } },
          store: { select: { name: true, organizationId: true } },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.sale.count({ where }),
    ]);

    return {
      total,
      items: sales.map((sale) => ({
        id: sale.id,
        receiptNumber: sale.receiptNumber,
        totalAmount: Number(sale.totalAmount),
        itemCount: sale._count.items,
        cashierName: sale.user.name,
        storeName: sale.store.name,
        organizationId: sale.store.organizationId,
        status: sale.status,
        time: formatTime(sale.createdAt),
        soldAt: sale.createdAt,
        paymentMethod: sale.paymentMethod,
      })),
    };
  }
}
