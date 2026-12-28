import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AuthUser } from '@app/decorator';
import { SaleStatus, SyncSource } from '@prisma/client';

import {
  CashierCheckoutDto,
  CashierCheckoutPreviewDto,
  CashierProductSearchDto,
  CashierSalesQueryDto,
  CashierSyncSalesDto,
  ProductQueryDto,
} from '@app/dto';
import {
  PrismaService,
  paginatedServiceResponse,
  serviceResponse,
} from '@app/service';
import { paymentMethodLabel } from '../manager/manager-report.util';
import { formatTime } from '../manager/manager-report.util';
import { ProductsService } from '../products/products.service';
import { StoreAnalyticsService } from '../reports/store-analytics.service';
import { SalesService } from '../sales/sales.service';

const DEFAULT_RECEIPT_FOOTER = 'Thank you for your purchase. Do visit again!';

@Injectable()
export class CashierService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly sales: SalesService,
    private readonly analytics: StoreAnalyticsService,
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  async getSession(user: AuthUser) {
    const storeId = this.storeId(user);
    const [store, cashier, settings] = await Promise.all([
      this.prisma.store.findUnique({
        where: { id: storeId },
        select: {
          id: true,
          name: true,
          storeId: true,
          address: true,
          currency: true,
        },
      }),
      this.prisma.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
          isOnline: true,
        },
      }),
      this.prisma.settings.findUnique({ where: { storeId } }),
    ]);
    if (!store || !cashier) throw new NotFoundException('Session not found');

    return serviceResponse({
      message: 'Cashier session',
      data: {
        store: {
          name: store.name,
          storeId: store.storeId,
          address: store.address,
          currency: settings?.currency ?? store.currency,
        },
        cashier,
        taxPercentage: Number(settings?.taxPercentage ?? 0),
        receiptFooter: settings?.receiptFooter || DEFAULT_RECEIPT_FOOTER,
        receiptLogoUrl: settings?.receiptLogoUrl ?? null,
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

  searchProducts(user: AuthUser, query: CashierProductSearchDto) {
    const q: ProductQueryDto = {
      search: query.q,
      page: query.page,
      limit: query.limit,
    };
    return this.products.list(user, q).then((res) =>
      serviceResponse({
        message: 'Products retrieved',
        data: (Array.isArray(res.data) ? res.data : []).map((p) =>
          this.mapProduct(p),
        ),
        metadata: res.metadata,
      }),
    );
  }

  async getByBarcode(user: AuthUser, barcode: string) {
    const res = await this.products.findByBarcode(user, barcode);
    return serviceResponse({
      message: res.message,
      data: this.mapProduct(res.data),
    });
  }

  async getProduct(user: AuthUser, productId: string) {
    const res = await this.products.findOne(user, productId);
    return serviceResponse({
      message: res.message,
      data: this.mapProduct(res.data),
    });
  }

  async checkoutPreview(user: AuthUser, dto: CashierCheckoutPreviewDto) {
    const preview = await this.sales.previewCheckout(user, dto);
    return serviceResponse({
      message: 'Checkout preview',
      data: {
        items: preview.items.map((i) => ({
          productId: i.productId,
          name: i.name,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal: i.lineTotal,
          unitsInStock: i.unitsInStock,
        })),
        subtotal: preview.subtotal,
        discountAmount: preview.discountAmount,
        taxAmount: preview.taxAmount,
        taxPercentage: preview.taxPercentage,
        totalAmount: preview.totalAmount,
        currency: preview.currency,
      },
    });
  }

  getTransferDetails(user: AuthUser) {
    const storeId = this.storeId(user);
    return this.prisma.settings
      .findUnique({ where: { storeId } })
      .then((settings) => {
        if (
          !settings?.bankName ||
          !settings?.bankAccountNumber ||
          !settings?.bankAccountName
        ) {
          throw new BadRequestException(
            'Bank transfer details are not configured for this store',
          );
        }
        return serviceResponse({
          message: 'Transfer payment details',
          data: {
            bankName: settings.bankName,
            accountNumber: settings.bankAccountNumber,
            accountName: settings.bankAccountName,
          },
        });
      });
  }

  async checkout(user: AuthUser, dto: CashierCheckoutDto) {
    const result = await this.sales.checkoutForCashier(user, dto);
    const receipt = await this.formatReceipt(user, result.data.id);
    return serviceResponse({
      message: 'Sale completed',
      data: receipt,
    });
  }

  async getReceipt(user: AuthUser, saleId: string) {
    const data = await this.formatReceipt(user, saleId);
    return serviceResponse({
      message: 'Receipt retrieved',
      data,
    });
  }

  async listSales(user: AuthUser, query: CashierSalesQueryDto) {
    const storeId = this.storeId(user);
    const end = query.to ? new Date(query.to) : new Date();
    if (query.to) end.setHours(23, 59, 59, 999);
    const start = query.from
      ? new Date(query.from)
      : (() => {
          const d = new Date();
          d.setHours(0, 0, 0, 0);
          return d;
        })();

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const result = await this.analytics.listTransactions(
      storeId,
      start,
      end,
      page,
      limit,
      { userId: user.id },
    );

    return paginatedServiceResponse({
      message: 'Sales retrieved',
      data: result.items,
      total: result.total,
      page,
      limit,
    });
  }

  async salesPerformance(user: AuthUser, period: string) {
    const storeId = this.storeId(user);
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
        storeId,
        userId: user.id,
        status: SaleStatus.COMPLETED,
        createdAt: { gte: from, lte: now },
      },
      include: { items: true },
      orderBy: { createdAt: 'asc' },
    });

    // Sales chart: daily totals
    const chartMap = new Map<
      string,
      { date: string; totalAmount: number; count: number }
    >();
    for (const s of sales) {
      const date = s.createdAt.toISOString().slice(0, 10);
      const entry = chartMap.get(date) || { date, totalAmount: 0, count: 0 };
      entry.totalAmount += Number(s.totalAmount);
      entry.count += 1;
      chartMap.set(date, entry);
    }
    const salesChart = Array.from(chartMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    // Top items scanned: by quantity sold
    const itemMap = new Map<
      string,
      { productId: string; productName: string; quantitySold: number }
    >();
    for (const s of sales) {
      for (const item of s.items) {
        const key = item.productId;
        const entry = itemMap.get(key) || {
          productId: item.productId,
          productName: item.productName,
          quantitySold: 0,
        };
        entry.quantitySold += item.quantity;
        itemMap.set(key, entry);
      }
    }
    const topItemsScanned = Array.from(itemMap.values())
      .sort((a, b) => b.quantitySold - a.quantitySold)
      .slice(0, 10);

    // Payment methods breakdown
    const methodMap = new Map<
      string,
      { method: string; count: number; totalAmount: number }
    >();
    for (const s of sales) {
      const entry = methodMap.get(s.paymentMethod) || {
        method: s.paymentMethod,
        count: 0,
        totalAmount: 0,
      };
      entry.count += 1;
      entry.totalAmount += Number(s.totalAmount);
      methodMap.set(s.paymentMethod, entry);
    }
    const paymentMethods = Array.from(methodMap.values());

    const transactions = {
      count: sales.length,
      totalAmount: sales.reduce((sum, s) => sum + Number(s.totalAmount), 0),
    };

    return serviceResponse({
      message: 'Sales performance',
      data: {
        period,
        salesChart,
        topItemsScanned,
        paymentMethods,
        transactions,
      },
    });
  }

  async syncOfflineSales(user: AuthUser, dto: CashierSyncSalesDto) {
    const results: {
      clientId?: string;
      saleId: string;
      receiptNumber: string;
    }[] = [];
    const errors: { clientId?: string; error: string }[] = [];

    for (const sale of dto.sales) {
      try {
        const res = await this.sales.checkoutForCashier(user, {
          ...sale,
          source: SyncSource.OFFLINE_SYNC,
        });
        results.push({
          clientId: sale.clientId,
          saleId: res.data.id,
          receiptNumber: res.data.receiptNumber,
        });
      } catch (e) {
        errors.push({
          clientId: sale.clientId,
          error: e instanceof Error ? e.message : 'Sync failed',
        });
      }
    }

    return serviceResponse({
      message: 'Offline sales sync completed',
      data: { synced: results.length, failed: errors.length, results, errors },
    });
  }

  private async formatReceipt(user: AuthUser, saleId: string) {
    const storeId = this.storeId(user);
    const [sale, store, settings] = await Promise.all([
      this.prisma.sale.findFirst({
        where: { id: saleId, storeId },
        include: {
          items: true,
          user: { select: { name: true } },
        },
      }),
      this.prisma.store.findUnique({
        where: { id: storeId },
        select: { name: true, currency: true },
      }),
      this.prisma.settings.findUnique({ where: { storeId } }),
    ]);
    if (!sale || !store) throw new NotFoundException('Sale not found');

    return {
      saleId: sale.id,
      receiptNumber: sale.receiptNumber,
      storeName: store.name,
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
      amountTendered:
        sale.amountTendered != null ? Number(sale.amountTendered) : null,
      changeDue:
        sale.changeToReturn != null ? Number(sale.changeToReturn) : null,
      receiptFooter: settings?.receiptFooter || DEFAULT_RECEIPT_FOOTER,
      receiptLogoUrl: settings?.receiptLogoUrl ?? null,
      currency: settings?.currency ?? store.currency,
    };
  }

  private mapProduct(product: {
    id: string;
    name: string;
    barcode: string | null;
    sellingPrice: { toNumber?: () => number } | number | string;
    photoUrl: string | null;
    lowStockThreshold: number;
    inventory?: { quantity: number } | null;
  }) {
    const qty = product.inventory?.quantity ?? 0;
    const sellingPrice =
      typeof product.sellingPrice === 'object' &&
      product.sellingPrice !== null &&
      'toNumber' in product.sellingPrice
        ? Number(
            (product.sellingPrice as { toNumber: () => number }).toNumber(),
          )
        : Number(product.sellingPrice);

    return {
      productId: product.id,
      name: product.name,
      barcode: product.barcode,
      sellingPrice,
      unitsInStock: qty,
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
