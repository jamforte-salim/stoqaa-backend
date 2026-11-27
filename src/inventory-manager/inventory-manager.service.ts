import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryAdjustmentType,
  Prisma,
  UserRole,
} from '@prisma/client';

import { AuthUser } from '@app/decorator';
import {
  AdjustStockDto,
  CreateProductDto,
  InventoryManagerProductQueryDto,
<<<<<<< HEAD
=======
  RequestAdjustmentCodeDto,
>>>>>>> feature-x
  UpdateProductDto,
} from '@app/dto';
import { PrismaService, serviceResponse } from '@app/service';
import { InventoryService } from '../inventory/inventory.service';
import { ProductsService } from '../products/products.service';
import { StoreAnalyticsService } from '../reports/store-analytics.service';

const ADD_REASONS = [
  {
    value: 'RESTOCK' as const,
    label: 'Restocking',
    description: 'New products entry',
  },
  {
    value: 'OTHER' as const,
    label: 'Replacement',
    description: 'Replaced product units (add note if needed)',
  },
  {
    value: 'RETURN' as const,
    label: 'Returned',
    description: 'Returned from customers',
  },
  {
    value: 'EXPIRED' as const,
    label: 'Expiration (replace)',
    description: 'Replaced expired units',
  },
];

const REMOVE_REASONS = [
  {
    value: 'DAMAGED' as const,
    label: 'Damaged',
    description: 'Damaged units',
  },
  {
    value: 'EXPIRED' as const,
    label: 'Expired',
    description: 'Expired units',
  },
  {
    value: 'LOST' as const,
    label: 'Theft / Loss',
    description: 'Stolen or lost units',
  },
];

@Injectable()
export class InventoryManagerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly inventory: InventoryService,
    private readonly analytics: StoreAnalyticsService,
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  async getSession(user: AuthUser) {
    const storeId = this.storeId(user);
    const [store, profile, summary] = await Promise.all([
      this.prisma.store.findUnique({
        where: { id: storeId },
        select: { name: true, organizationId: true, address: true },
      }),
      this.prisma.user.findUnique({
        where: { id: user.id },
        select: { name: true, role: true, isOnline: true },
      }),
      this.buildSummary(storeId),
    ]);
    if (!store || !profile) throw new NotFoundException('Session not found');

    return serviceResponse({
      message: 'Inventory dashboard',
      data: {
        store,
        inventoryManager: profile,
        ...summary,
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

  getAdjustmentReasons(type: InventoryAdjustmentType) {
    const reasons =
      type === InventoryAdjustmentType.ADD ? ADD_REASONS : REMOVE_REASONS;
    return serviceResponse({
      message: 'Adjustment reasons',
      data: { type, reasons },
    });
  }

  async listProducts(user: AuthUser, query: InventoryManagerProductQueryDto) {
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
      message: 'Products retrieved',
      data: rows.map((r) => this.mapRow(r)),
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
        data: this.mapRowFromProduct(res.data),
      }),
    );
  }

  async getByBarcode(user: AuthUser, barcode: string) {
    const res = await this.products.findByBarcode(user, barcode);
    return serviceResponse({
      message: res.message,
      data: this.mapRowFromProduct(res.data),
    });
  }

  addProduct(
    user: AuthUser,
    dto: CreateProductDto,
    image?: Express.Multer.File,
  ) {
    return this.products.create(user, dto, image).then((res) =>
      serviceResponse({
        message: res.message,
        data: this.mapRowFromProduct(res.data),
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
        data: this.mapRowFromProduct(res.data),
      }),
    );
  }

<<<<<<< HEAD
  deactivateProduct(user: AuthUser, productId: number) {
=======
  deactivateProduct(user: AuthUser, productId: string) {
>>>>>>> feature-x
    return this.products.remove(user, productId).then((res) =>
      serviceResponse({ message: 'Product deactivated', data: res.data }),
    );
  }

  async listLowStock(user: AuthUser, limit?: number) {
    const storeId = this.storeId(user);
    const items = await this.analytics.listLowStockProducts(
      storeId,
      limit ?? 50,
    );
    return serviceResponse({
      message: 'Low stock products',
      data: { items, count: items.length },
    });
  }

  previewAdjust(
    user: AuthUser,
<<<<<<< HEAD
    productId: number,
=======
    productId: string,
>>>>>>> feature-x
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
            quantity,
            newStock,
          },
        });
      });
  }

<<<<<<< HEAD
  adjustStock(user: AuthUser, dto: AdjustStockDto) {
    if (!dto.pin) {
      throw new BadRequestException(
        'Stock PIN is required for inventory managers',
      );
    }
    return this.inventory.adjust(user, dto);
  }

  listAdjustments(user: AuthUser, productId?: number) {
    return this.inventory.listAdjustments(user, productId);
  }

  private async buildSummary(storeId: number) {
=======
  async adjustStock(user: AuthUser, dto: AdjustStockDto) {
    return this.inventory.adjust(user, dto);
  }

  async requestAdjustmentCode(actor: AuthUser, dto: RequestAdjustmentCodeDto) {
    return this.inventory.requestAdjustmentCode(actor, dto);
  }

  listAdjustments(user: AuthUser, productId?: string) {
    return this.inventory.listAdjustments(user, productId);
  }

  private async buildSummary(storeId: string) {
>>>>>>> feature-x
    const rows = await this.prisma.inventory.findMany({
      where: { storeId, product: { active: true } },
      include: { product: true },
    });
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let totalUnitsOnHand = 0;
    for (const r of rows) {
      totalUnitsOnHand += r.quantity;
      if (r.quantity <= 0) outOfStock++;
      else if (r.quantity <= r.product.lowStockThreshold) lowStock++;
      else inStock++;
    }
    return {
      totalProducts: rows.length,
      inStock,
      lowStock,
      outOfStock,
      totalUnitsOnHand,
    };
  }

  private mapRow(r: {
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
      stockStatus: this.stockStatus(r.quantity, r.product.lowStockThreshold),
      photoUrl: r.product.photoUrl,
    };
  }

  private mapRowFromProduct(product: {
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
      stockStatus: this.stockStatus(qty, product.lowStockThreshold),
      photoUrl: product.photoUrl,
    };
  }

  private stockStatus(quantity: number, threshold: number) {
    if (quantity <= 0) return 'out_of_stock';
    if (quantity <= threshold) return 'low_stock';
    return 'in_stock';
  }
}
