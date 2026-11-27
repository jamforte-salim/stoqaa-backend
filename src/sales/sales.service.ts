import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryAdjustmentReason,
  InventoryAdjustmentType,
  PaymentMethod,
  Prisma,
  SaleStatus,
  SyncSource,
  UserRole,
} from '@prisma/client';

import {
  PrismaService,
  generateReceiptNumber,
  isAdmin,
  serviceResponse,
  paginate,
} from '@app/service';
import { AuthUser } from '@app/decorator';
import {
  CashierCheckoutDto,
  CashierCheckoutPreviewDto,
  CreateSaleDto,
  RefundSaleDto,
  SalesQueryDto,
} from '@app/dto';
<<<<<<< HEAD
import { UsersService } from '../users/users.service';
=======
import { SubscriptionService } from '../subscriptions/subscription.service';
import { UsersService } from '../users/users.service';
import { DualWriteService } from '../stores/dual-write.service';
>>>>>>> feature-x

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
<<<<<<< HEAD
=======
    private readonly dual: DualWriteService,
    private readonly subscriptions: SubscriptionService,
>>>>>>> feature-x
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  async create(user: AuthUser, data: CreateSaleDto) {
    if (user.role === UserRole.CASHIER) {
      throw new ForbiddenException(
        'Cashiers must use POST /cashier/checkout',
      );
    }
    const pinOk = await this.usersService.verifyStockPin(
      user.id,
      data.cashierPin,
    );
    if (!pinOk) throw new ForbiddenException('Invalid PIN');

    return this.executeSale(user, data);
  }

  async checkoutForCashier(user: AuthUser, data: CashierCheckoutDto) {
    if (!isAdmin(user) && user.role !== UserRole.CASHIER) {
      throw new ForbiddenException('Only cashiers can use this checkout');
    }
<<<<<<< HEAD
    if (data.signInPin) {
      const pinOk = await this.usersService.verifySignInPin(
        user.id,
        data.signInPin,
      );
      if (!pinOk) throw new ForbiddenException('Invalid sign-in PIN');
=======
    if (data.checkoutPin) {
      const pinOk = await this.usersService.verifySignInPin(
        user.id,
        data.checkoutPin,
      );
      if (!pinOk) throw new ForbiddenException('Invalid checkout PIN');
>>>>>>> feature-x
    }
    return this.executeSale(user, data);
  }

  async previewCheckout(user: AuthUser, data: CashierCheckoutPreviewDto) {
    const storeId = this.storeId(user);
    const { lines, subtotal } = await this.buildSaleLines(storeId, data.items);

    const settings = await this.prisma.settings.findUnique({
      where: { storeId },
    });
    const taxPct =
      data.taxPercentageOverride ?? Number(settings?.taxPercentage ?? 0);
    const discount = data.discountAmount ?? 0;
    const taxable = Math.max(0, subtotal - discount);
    const taxAmount = Number(((taxable * taxPct) / 100).toFixed(2));
    const totalAmount = Number((taxable + taxAmount).toFixed(2));

    return {
      items: lines,
      subtotal,
      discountAmount: discount,
      taxAmount,
      taxPercentage: taxPct,
      totalAmount,
      currency: settings?.currency ?? 'NGN',
    };
  }

  private async executeSale(
    user: AuthUser,
    data: CreateSaleDto | CashierCheckoutDto,
  ) {
    const storeId = this.storeId(user);

    if (data.clientId) {
      const existing = await this.prisma.sale.findUnique({
        where: { storeId_clientId: { storeId, clientId: data.clientId } },
        include: { items: true },
      });
      if (existing)
        return serviceResponse({
          message: 'Sale already exists',
          data: existing,
        });
    }

    if (data.items.length === 0)
      throw new BadRequestException('Sale must have at least one item');

    const { itemRows, subtotal, productMap } = await this.buildSaleRows(
      storeId,
      data.items,
    );

    const settings = await this.prisma.settings.findUnique({
      where: { storeId },
    });
    const taxPct =
      data.taxPercentageOverride ?? Number(settings?.taxPercentage ?? 0);
    const discount = data.discountAmount ?? 0;
    const taxable = Math.max(0, subtotal - discount);
    const taxAmount = Number(((taxable * taxPct) / 100).toFixed(2));
    const totalAmount = Number((taxable + taxAmount).toFixed(2));

    if (data.paymentMethod === PaymentMethod.CASH) {
      if (!data.amountTendered || data.amountTendered < totalAmount) {
        throw new BadRequestException(
          'Amount tendered must be at least the total amount',
        );
      }
    }

    if (data.paymentMethod === PaymentMethod.SPLIT) {
      const sum = (data.paymentBreakdown ?? []).reduce(
        (a, b) => a + b.amount,
        0,
      );
      if (
        !data.paymentBreakdown?.length ||
        Math.abs(sum - totalAmount) > 0.01
      ) {
        throw new BadRequestException(
          'Split payments must sum to the total amount',
        );
      }
    }

    for (const i of data.items) {
      const p = productMap.get(i.productId)!;
      const onHand = p.inventory?.quantity ?? 0;
      if (onHand < i.quantity) {
        throw new BadRequestException(
          `Insufficient stock for ${p.name} (have ${onHand}, need ${i.quantity})`,
        );
      }
    }

    const changeToReturn =
      data.paymentMethod === PaymentMethod.CASH
        ? Number((data.amountTendered! - totalAmount).toFixed(2))
        : undefined;

    const receiptNumber = generateReceiptNumber();
    const createdAt = data.occurredAt ? new Date(data.occurredAt) : new Date();

    const sale = await this.prisma.$transaction(async (tx) => {
      for (const i of data.items) {
        await tx.inventory.update({
          where: { productId: i.productId },
          data: { quantity: { decrement: i.quantity } },
        });
        await tx.inventoryAdjustment.create({
          data: {
            storeId,
            productId: i.productId,
            userId: user.id,
            type: InventoryAdjustmentType.REMOVE,
            reason: InventoryAdjustmentReason.OTHER,
            quantity: i.quantity,
            note: `Sale ${receiptNumber}`,
          },
        });
      }

      return tx.sale.create({
        data: {
          storeId,
          userId: user.id,
          receiptNumber,
          subtotal,
          discountAmount: discount,
          taxAmount,
          totalAmount,
          paymentMethod: data.paymentMethod,
          paymentBreakdown:
            data.paymentMethod === PaymentMethod.SPLIT
              ? (data.paymentBreakdown as unknown as Prisma.InputJsonValue)
              : undefined,
          amountTendered: data.amountTendered,
          changeToReturn,
          status: SaleStatus.COMPLETED,
          source: data.source ?? SyncSource.ONLINE,
          clientId: data.clientId,
          notes: data.notes,
          createdAt,
          items: { createMany: { data: itemRows } },
        },
        include: { items: true },
      });
    });
<<<<<<< HEAD
=======

    // Mirror the sale (and its stock effects) into the store's isolated database.
    for (const i of data.items) {
      await this.dual.update(
        storeId,
        'inventory',
        { productId: i.productId },
        { quantity: { decrement: i.quantity } },
      );
      await this.dual.create(storeId, 'inventoryAdjustment', {
        storeId,
        productId: i.productId,
        userId: user.id,
        type: InventoryAdjustmentType.REMOVE,
        reason: InventoryAdjustmentReason.OTHER,
        quantity: i.quantity,
        note: `Sale ${receiptNumber}`,
      });
    }
    await this.dual.create(storeId, 'sale', {
      id: sale.id,
      storeId,
      userId: user.id,
      receiptNumber,
      subtotal,
      discountAmount: discount,
      taxAmount,
      totalAmount,
      paymentMethod: data.paymentMethod,
      paymentBreakdown:
        data.paymentMethod === PaymentMethod.SPLIT
          ? (data.paymentBreakdown as unknown as Prisma.InputJsonValue)
          : undefined,
      amountTendered: data.amountTendered,
      changeToReturn,
      status: SaleStatus.COMPLETED,
      source: data.source ?? SyncSource.ONLINE,
      clientId: data.clientId,
      notes: data.notes,
      createdAt,
    });
    for (const item of sale.items) {
      await this.dual.create(storeId, 'saleItem', {
        id: item.id,
        saleId: sale.id,
        productId: item.productId,
        productName: item.productName,
        barcode: item.barcode,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice,
      });
    }

>>>>>>> feature-x
    return serviceResponse({ message: 'Sale completed', data: sale });
  }

  private async buildSaleLines(
<<<<<<< HEAD
    storeId: number,
    items: { productId: number; quantity: number }[],
=======
    storeId: string,
    items: { productId: string; quantity: number }[],
>>>>>>> feature-x
  ) {
    const productIds = items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, storeId, active: true },
      include: { inventory: true },
    });
    if (products.length !== productIds.length) {
      throw new NotFoundException(
        'One or more products not found in this store',
      );
    }
    const productMap = new Map(products.map((p) => [p.id, p]));

    let subtotal = 0;
    const lines = items.map((i) => {
      const p = productMap.get(i.productId)!;
      const unitPrice = Number(p.sellingPrice);
      const lineTotal = unitPrice * i.quantity;
      subtotal += lineTotal;
      const unitsInStock = p.inventory?.quantity ?? 0;
      return {
        productId: p.id,
        name: p.name,
        quantity: i.quantity,
        unitPrice,
        lineTotal,
        unitsInStock,
        productName: p.name,
        barcode: p.barcode,
        totalPrice: lineTotal,
      };
    });

    return { lines, subtotal, productMap, itemRows: lines };
  }

  private async buildSaleRows(
<<<<<<< HEAD
    storeId: number,
    items: { productId: number; quantity: number }[],
=======
    storeId: string,
    items: { productId: string; quantity: number }[],
>>>>>>> feature-x
  ) {
    const { lines, subtotal, productMap } = await this.buildSaleLines(
      storeId,
      items,
    );
    const itemRows = lines.map((l) => ({
      productId: l.productId,
      productName: l.productName,
      barcode: l.barcode,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      totalPrice: l.totalPrice,
    }));
    return { itemRows, subtotal, productMap };
  }

  async list(user: AuthUser, q: SalesQueryDto) {
    const storeId = this.storeId(user);

<<<<<<< HEAD
=======
    // Apply sales history retention limit from the store's plan
    const retentionMonths = await this.subscriptions.getSalesHistoryMonths(
      storeId,
    );
    const retentionFilter: Prisma.DateTimeFilter | undefined =
      retentionMonths !== null
        ? {
            gte: new Date(Date.now() - retentionMonths * 30 * 24 * 60 * 60 * 1000),
          }
        : undefined;

>>>>>>> feature-x
    const where: Prisma.SaleWhereInput = {
      storeId,
      ...(q.userId ? { userId: q.userId } : {}),
      ...(q.paymentMethod ? { paymentMethod: q.paymentMethod } : {}),
<<<<<<< HEAD
      ...(q.from || q.to
=======
      ...(q.from || q.to || retentionFilter
>>>>>>> feature-x
        ? {
            createdAt: {
              ...(q.from ? { gte: new Date(q.from) } : {}),
              ...(q.to ? { lte: new Date(q.to) } : {}),
<<<<<<< HEAD
=======
              ...(retentionFilter ? { gte: retentionFilter.gte } : {}),
>>>>>>> feature-x
            },
          }
        : {}),
    };

    const { data, metadata } = await paginate({
      findMany: (args) =>
        this.prisma.sale.findMany({
          where,
          include: {
            items: true,
            user: { select: { id: true, name: true, role: true } },
          },
          orderBy: { createdAt: 'desc' },
          ...args,
        }),
      count: () => this.prisma.sale.count({ where }),
      query: q,
    });

    return serviceResponse({
      message: 'Sales retrieved',
      data,
      metadata,
    });
  }

<<<<<<< HEAD
  async findOne(user: AuthUser, id: number) {
=======
  async findOne(user: AuthUser, id: string) {
>>>>>>> feature-x
    const storeId = this.storeId(user);
    const sale = await this.prisma.sale.findFirst({
      where: { id, storeId },
      include: {
        items: true,
        user: { select: { id: true, name: true, role: true } },
      },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    return serviceResponse({ message: 'Sale retrieved', data: sale });
  }

<<<<<<< HEAD
  async refundForOwner(user: AuthUser, id: number, data: RefundSaleDto) {
=======
  async refundForOwner(user: AuthUser, id: string, data: RefundSaleDto) {
>>>>>>> feature-x
    if (!isAdmin(user) && user.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException('Only store owners can use this refund');
    }
    const sale = await this.prisma.sale.findFirst({
      where: {
        id,
        ...(isAdmin(user) ? {} : { store: { ownerId: user.id } }),
      },
      include: { items: true },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    return this.executeRefund(user.id, sale.storeId, sale, data);
  }

<<<<<<< HEAD
  async refund(user: AuthUser, id: number, data: RefundSaleDto) {
=======
  async refund(user: AuthUser, id: string, data: RefundSaleDto) {
>>>>>>> feature-x
    const storeId = this.storeId(user);
    const sale = await this.prisma.sale.findFirst({
      where: { id, storeId },
      include: { items: true },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    return this.executeRefund(user.id, storeId, sale, data);
  }

  private async executeRefund(
<<<<<<< HEAD
    userId: number,
    storeId: number,
    sale: { id: number; receiptNumber: string; status: SaleStatus; items: { productId: number; quantity: number }[] },
=======
    userId: string,
    storeId: string,
    sale: { id: string; receiptNumber: string; status: SaleStatus; items: { productId: string; quantity: number }[] },
>>>>>>> feature-x
    data: RefundSaleDto,
  ) {
    if (sale.status === SaleStatus.REFUNDED) {
      throw new BadRequestException('Sale already fully refunded');
    }

    const refundItems = data.items?.length
      ? data.items
      : sale.items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        }));

<<<<<<< HEAD
=======
    const fullRefund =
      refundItems.length === sale.items.length &&
      refundItems.every((r) => {
        const o = sale.items.find((i) => i.productId === r.productId);
        return o && r.quantity === o.quantity;
      });

>>>>>>> feature-x
    const updated = await this.prisma.$transaction(async (tx) => {
      for (const r of refundItems) {
        const original = sale.items.find((i) => i.productId === r.productId);
        if (!original)
          throw new BadRequestException(
            `Product ${r.productId} not on original sale`,
          );
        if (r.quantity > original.quantity) {
          throw new BadRequestException('Cannot refund more than was sold');
        }

        await tx.inventory.update({
          where: { productId: r.productId },
          data: { quantity: { increment: r.quantity } },
        });
        await tx.inventoryAdjustment.create({
          data: {
            storeId,
            productId: r.productId,
            userId,
            type: InventoryAdjustmentType.ADD,
            reason: InventoryAdjustmentReason.RETURN,
            quantity: r.quantity,
            note: `Refund of sale ${sale.receiptNumber}${data.reason ? ` — ${data.reason}` : ''}`,
          },
        });
      }

<<<<<<< HEAD
      const fullRefund =
        refundItems.length === sale.items.length &&
        refundItems.every((r) => {
          const o = sale.items.find((i) => i.productId === r.productId);
          return o && r.quantity === o.quantity;
        });

=======
>>>>>>> feature-x
      return tx.sale.update({
        where: { id: sale.id },
        data: {
          status: fullRefund
            ? SaleStatus.REFUNDED
            : SaleStatus.PARTIALLY_REFUNDED,
        },
        include: { items: true },
      });
    });
<<<<<<< HEAD
=======

    // Mirror refund stock effects + sale status into the store's database.
    for (const r of refundItems) {
      await this.dual.update(
        storeId,
        'inventory',
        { productId: r.productId },
        { quantity: { increment: r.quantity } },
      );
      await this.dual.create(storeId, 'inventoryAdjustment', {
        storeId,
        productId: r.productId,
        userId,
        type: InventoryAdjustmentType.ADD,
        reason: InventoryAdjustmentReason.RETURN,
        quantity: r.quantity,
        note: `Refund of sale ${sale.receiptNumber}${data.reason ? ` — ${data.reason}` : ''}`,
      });
    }
    await this.dual.update(
      storeId,
      'sale',
      { id: sale.id },
      {
        status: fullRefund
          ? SaleStatus.REFUNDED
          : SaleStatus.PARTIALLY_REFUNDED,
      },
    );

>>>>>>> feature-x
    return serviceResponse({ message: 'Sale refunded', data: updated });
  }
}
