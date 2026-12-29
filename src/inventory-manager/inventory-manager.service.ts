import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryAdjustmentStatus,
  InventoryAdjustmentType,
  Prisma,
} from '@prisma/client';

import { AuthUser } from '@app/decorator';
import {
  AdjustStockDto,
  CreateProductDto,
  InventoryManagerProductQueryDto,
  RequestAdjustmentCodeDto,
  UpdateProductDto,
  PaginationDto,
} from '@app/dto';
import {
  PrismaService,
  paginatedServiceResponse,
  serviceResponse,
} from '@app/service';
import { InventoryService } from '../inventory/inventory.service';
import { ProductsService } from '../products/products.service';
import { StoreAnalyticsService } from '../reports/store-analytics.service';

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
        select: { id: true, name: true, storeId: true, address: true },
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
        store: {
          name: store!.name,
          storeId: store!.storeId,
          address: store!.address,
        },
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
      message: 'Products retrieved',
      data: rows.map((r) => this.mapRow(r)),
      total,
      page,
      limit,
    });
  }

  getProduct(user: AuthUser, productId: string) {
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
    productId: string,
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

  deactivateProduct(user: AuthUser, productId: string) {
    return this.products
      .remove(user, productId)
      .then((res) =>
        serviceResponse({ message: 'Product deactivated', data: res.data }),
      );
  }

  async listLowStock(user: AuthUser, query: PaginationDto) {
    const storeId = this.storeId(user);
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const { items, total } = await this.analytics.listLowStockProducts(
      storeId,
      page,
      limit,
    );
    return serviceResponse({
      message: 'Low stock products',
      data: { items, count: total },
      metadata: {
        currentPage: page,
        totalPage: total === 0 ? 0 : Math.ceil(total / limit),
        limit,
        total,
      },
    });
  }

  previewAdjust(
    user: AuthUser,
    productId: string,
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

  async adjustStock(user: AuthUser, dto: AdjustStockDto) {
    return this.inventory.adjust(user, dto);
  }

  async requestAdjustmentCode(actor: AuthUser, dto: RequestAdjustmentCodeDto) {
    return this.inventory.requestAdjustmentCode(actor, dto);
  }

  listAdjustments(
    user: AuthUser,
    productId: string | undefined,
    status: string | undefined,
    query: PaginationDto,
  ) {
    return this.inventory.listAdjustments(
      user,
      productId,
      status as InventoryAdjustmentStatus | undefined,
      query,
    );
  }

  async getAdjustmentById(user: AuthUser, adjustmentId: string) {
    return this.inventory.getAdjustmentById(user, adjustmentId);
  }

  async approveRejectAdjustment(
    actor: AuthUser,
    adjustmentId: string,
    action: 'APPROVE' | 'REJECT',
    rejectionReason?: string,
  ) {
    return this.inventory.approveRejectAdjustment(
      actor,
      adjustmentId,
      action,
      rejectionReason,
    );
  }

  async hasPendingAdjustment(user: AuthUser) {
    return this.inventory.hasPendingAdjustment(user);
  }

  private async buildSummary(storeId: string) {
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
