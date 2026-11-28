import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, SaleStatus } from '@prisma/client';

import { PrismaService, serviceResponse } from '@app/service';
import { AuthUser } from '@app/decorator';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  async dailySummary(user: AuthUser, dateStr?: string) {
    const storeId = this.storeId(user);
    const day = dateStr ? new Date(dateStr) : new Date();
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const where: Prisma.SaleWhereInput = {
      storeId,
      status: { in: [SaleStatus.COMPLETED, SaleStatus.PARTIALLY_REFUNDED] },
      createdAt: { gte: start, lt: end },
    };

    const [agg, byMethod] = await Promise.all([
      this.prisma.sale.aggregate({
        where,
        _sum: { totalAmount: true, discountAmount: true, taxAmount: true },
        _count: { _all: true },
        _avg: { totalAmount: true },
      }),
      this.prisma.sale.groupBy({
        by: ['paymentMethod'],
        where,
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
    ]);

    const data = {
      date: start.toISOString().split('T')[0],
      totalSales: Number(agg._sum.totalAmount ?? 0),
      totalTransactions: agg._count._all,
      averageSale: Number(agg._avg.totalAmount ?? 0),
      totalDiscount: Number(agg._sum.discountAmount ?? 0),
      totalTax: Number(agg._sum.taxAmount ?? 0),
      byPaymentMethod: byMethod.map((r) => ({
        method: r.paymentMethod,
        total: Number(r._sum.totalAmount ?? 0),
        count: r._count._all,
      })),
    };
    return serviceResponse({ message: 'Daily summary retrieved', data });
  }

  async productPerformance(user: AuthUser, days = 30, limit = 10) {
    const storeId = this.storeId(user);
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
      orderBy: { _sum: { quantity: 'desc' } },
      take: limit,
    });

    const productIds = top.map((t) => t.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, barcode: true },
    });
    const pMap = new Map(products.map((p) => [p.id, p]));

    const data = top.map((t) => ({
      product: pMap.get(t.productId),
      unitsSold: Number(t._sum.quantity ?? 0),
      revenue: Number(t._sum.totalPrice ?? 0),
    }));
    return serviceResponse({ message: 'Product performance retrieved', data });
  }

  async inventoryReport(user: AuthUser) {
    const storeId = this.storeId(user);
    const [products, invAgg] = await Promise.all([
      this.prisma.product.count({ where: { storeId, active: true } }),
      this.prisma.inventory.findMany({
        where: { storeId },
        include: { product: true },
      }),
    ]);

    const totalUnits = invAgg.reduce((a, r) => a + r.quantity, 0);
    const inventoryValue = invAgg.reduce(
      (a, r) => a + r.quantity * Number(r.product.costPrice),
      0,
    );
    const lowStock = invAgg.filter(
      (r) => r.quantity <= r.product.lowStockThreshold,
    ).length;

    const data = {
      totalProducts: products,
      totalUnitsOnHand: totalUnits,
      lowStockCount: lowStock,
      inventoryValue: Number(inventoryValue.toFixed(2)),
    };
    return serviceResponse({ message: 'Inventory report retrieved', data });
  }
}
