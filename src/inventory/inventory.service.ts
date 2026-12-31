import {
  PrismaService,
  isAdminOrRole,
  paginatedServiceResponse,
  serviceResponse,
  MailService,
} from '@app/service';
import { AuthUser } from '@app/decorator';
import {
  AdjustStockDto,
  LowStockQueryDto,
  RequestAdjustmentCodeDto,
  PaginationDto,
} from '@app/dto';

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
  UserRole,
} from '@prisma/client';

import { DualWriteService } from '../stores/dual-write.service';
import { SubscriptionService } from '../subscriptions/subscription.service';
import { UsersService } from '../users/users.service';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly dual: DualWriteService,
    private readonly subscriptions: SubscriptionService,
    private readonly mail: MailService,
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  async listStock(user: AuthUser) {
    const data = await this.prisma.inventory.findMany({
      where: { storeId: this.storeId(user) },
      include: { product: true },
      orderBy: { product: { name: 'asc' } },
    });
    return serviceResponse({ message: 'Stock retrieved', data });
  }

  async lowStock(user: AuthUser, q: LowStockQueryDto) {
    const storeId = this.storeId(user);
    const rows = await this.prisma.inventory.findMany({
      where: { storeId },
      include: { product: true },
    });
    const data = rows.filter((r) =>
      q.threshold != null
        ? r.quantity <= q.threshold
        : r.quantity <= r.product.lowStockThreshold,
    );
    return serviceResponse({ message: 'Low stock items retrieved', data });
  }

  async requestAdjustmentCode(actor: AuthUser, dto: RequestAdjustmentCodeDto) {
    const storeId = this.storeId(actor);

    // Gate: inventory adjustment level from plan features
    const level = await this.subscriptions.getInventoryAdjustmentLevel(storeId);
    if (level === 'basic') {
      if (dto.type === 'SET') {
        throw new ForbiddenException(
          'SET adjustments require Pro or Enterprise plan.',
        );
      }
    }

    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, storeId },
      include: { inventory: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    // Generate 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = await this.hashCode(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Invalidate any previous unused codes for this user + product
    await this.prisma.inventoryAdjustmentVerificationCode.updateMany({
      where: {
        storeId,
        userId: actor.id,
        productId: dto.productId,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { usedAt: new Date() },
    });

    // Store the pending code
    await this.prisma.inventoryAdjustmentVerificationCode.create({
      data: {
        storeId,
        userId: actor.id,
        productId: dto.productId,
        codeHash,
        expiresAt,
      },
    });

    // Send code via email to the inventory manager
    const user = await this.prisma.user.findUnique({
      where: { id: actor.id },
      select: { email: true, name: true },
    });

    if (user?.email) {
      await this.mail.sendInventoryAdjustmentCode({
        to: user.email,
        storeName: product.name,
        code,
        productName: product.name,
        adjustmentType: dto.type,
        quantity: dto.quantity,
        newQuantity: dto.newQuantity,
        expiresAt,
        appUrl: process.env.APP_URL,
      });
    }

    return serviceResponse({
      message: 'Verification code sent',
      data: {
        productId: dto.productId,
        productName: product.name,
        expiresAt,
        codeSentTo: user?.email,
      },
    });
  }

  private async hashCode(code: string): Promise<string> {
    const bcrypt = await import('bcrypt');
    return bcrypt.default.hash(code, 10);
  }

  async adjust(user: AuthUser, data: AdjustStockDto) {
    const storeId = this.storeId(user);

    // Gate: inventory adjustment level from plan features
    const level = await this.subscriptions.getInventoryAdjustmentLevel(storeId);
    if (level === 'basic') {
      if (data.type === 'SET') {
        throw new ForbiddenException(
          'SET adjustments require Pro or Enterprise plan.',
        );
      }
    }

    const product = await this.prisma.product.findFirst({
      where: { id: data.productId, storeId },
      include: { inventory: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    const current = product.inventory?.quantity ?? 0;

    let newQuantity: number;
    let recordedQuantity: number;

    if (data.type === 'SET') {
      if (data.newQuantity == null) {
        throw new BadRequestException(
          'newQuantity is required when type is SET',
        );
      }
      newQuantity = data.newQuantity;
      recordedQuantity = Math.abs(newQuantity - current);
    } else {
      if (data.quantity == null || data.quantity < 1) {
        throw new BadRequestException(
          'quantity is required and must be >= 1 for ADD/REMOVE',
        );
      }
      const delta =
        data.type === InventoryAdjustmentType.ADD
          ? data.quantity
          : -data.quantity;
      newQuantity = current + delta;
      recordedQuantity = data.quantity;
    }

    if (newQuantity < 0) {
      throw new BadRequestException('Insufficient stock for this adjustment');
    }

    const defaultReason =
      data.type === 'SET' ? 'PHYSICAL_COUNT' : 'MANUAL_CORRECTION';

    // Store owners, managers, and admins adjust immediately (APPROVED, stock
    // applied instantly). Inventory managers submit for approval (PENDING).
    const bypassCode =
      user.role === UserRole.STORE_OWNER ||
      user.role === UserRole.MANAGER ||
      isAdminOrRole(user, UserRole.ADMIN);

    const status = bypassCode
      ? InventoryAdjustmentStatus.APPROVED
      : InventoryAdjustmentStatus.PENDING;

    const adjustment = await this.prisma.$transaction(async (tx) => {
      // Stock is applied immediately for bypassing roles; PENDING
      // adjustments await manager/store-owner approval before stock moves.
      if (bypassCode) {
        await tx.inventory.upsert({
          where: { productId: product.id },
          update: { quantity: newQuantity },
          create: { productId: product.id, storeId, quantity: newQuantity },
        });
      }
      return tx.inventoryAdjustment.create({
        data: {
          storeId,
          productId: product.id,
          userId: user.id,
          type: data.type,
          quantity: recordedQuantity,
          currentStockQuantity: current,
          requestedStockQuantity: newQuantity,
          status,
          reason: data.reason ?? defaultReason,
          note:
            data.note ??
            (data.type === 'SET'
              ? `Physical count: ${current} → ${newQuantity}`
              : undefined),
        },
      });
    });

    // Mirror the adjustment record into the store's isolated database. Stock
    // is mirrored immediately for bypassing roles; pending adjustments are
    // mirrored only once approved.
    await this.dual.create(storeId, 'inventoryAdjustment', {
      id: adjustment.id,
      storeId,
      productId: product.id,
      userId: user.id,
      type: data.type,
      status,
      quantity: recordedQuantity,
      reason: data.reason ?? defaultReason,
      note:
        data.note ??
        (data.type === 'SET'
          ? `Physical count: ${current} → ${newQuantity}`
          : undefined),
    });
    if (bypassCode) {
      await this.dual.upsert(storeId, 'inventory', {
        where: { productId: product.id },
        update: { quantity: newQuantity },
        create: { productId: product.id, storeId, quantity: newQuantity },
      });
    }

    return serviceResponse({
      message: bypassCode
        ? 'Stock adjusted'
        : 'Adjustment request submitted for approval',
      data: {
        ...adjustment,
        previousQuantity: current,
        newQuantity: bypassCode ? newQuantity : current,
        status,
      },
    });
  }

  async approveRejectAdjustment(
    actor: AuthUser,
    adjustmentId: string,
    action: 'APPROVE' | 'REJECT',
    rejectionReason?: string,
  ) {
    // Only managers, store owners, and admins can approve/reject.
    const isAuthorized =
      isAdminOrRole(actor, UserRole.MANAGER) ||
      actor.role === UserRole.STORE_OWNER;
    if (!isAuthorized) {
      throw new ForbiddenException(
        'Only a manager or store owner can approve or reject adjustments.',
      );
    }

    const storeId = this.storeId(actor);

    const existing = await this.prisma.inventoryAdjustment.findFirst({
      where: { id: adjustmentId, storeId },
      include: { product: { include: { inventory: true } } },
    });
    if (!existing) throw new NotFoundException('Adjustment not found');
    if (existing.status !== InventoryAdjustmentStatus.PENDING) {
      throw new BadRequestException(
        `Adjustment is already ${existing.status.toLowerCase()}.`,
      );
    }

    const now = new Date();
    const approved =
      action === 'APPROVE'
        ? InventoryAdjustmentStatus.APPROVED
        : InventoryAdjustmentStatus.REJECTED;

    const updateData: Prisma.InventoryAdjustmentUpdateInput = {
      status: approved,
      ...(action === 'APPROVE'
        ? { approvedAt: now }
        : { rejectedAt: now, rejectionReason }),
    };

    const adjustment = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.inventoryAdjustment.update({
        where: { id: adjustmentId },
        data: updateData,
      });

      // When approved, apply the stock change now.
      if (action === 'APPROVE') {
        const product = existing.product;
        const current = product.inventory?.quantity ?? 0;
        let newQuantity: number;
        if (existing.type === InventoryAdjustmentType.SET) {
          newQuantity = existing.quantity;
        } else {
          const delta =
            existing.type === InventoryAdjustmentType.ADD
              ? existing.quantity
              : -existing.quantity;
          newQuantity = current + delta;
        }
        if (newQuantity < 0) {
          throw new BadRequestException(
            'Insufficient stock to approve this adjustment',
          );
        }
        await tx.inventory.upsert({
          where: { productId: product.id },
          update: { quantity: newQuantity },
          create: { productId: product.id, storeId, quantity: newQuantity },
        });
      }

      return updated;
    });

    // Mirror the status change (and stock change on approve) into the store DB.
    await this.dual.update(
      storeId,
      'inventoryAdjustment',
      {
        id: adjustmentId,
      },
      {
        status: approved,
        ...(action === 'APPROVE'
          ? { approvedAt: now }
          : { rejectedAt: now, rejectionReason }),
      } as any,
    );
    if (action === 'APPROVE') {
      const product = existing.product;
      const current = product.inventory?.quantity ?? 0;
      let newQuantity: number;
      if (existing.type === InventoryAdjustmentType.SET) {
        newQuantity = existing.quantity;
      } else {
        const delta =
          existing.type === InventoryAdjustmentType.ADD
            ? existing.quantity
            : -existing.quantity;
        newQuantity = current + delta;
      }
      await this.dual.upsert(storeId, 'inventory', {
        where: { productId: product.id },
        update: { quantity: newQuantity },
        create: { productId: product.id, storeId, quantity: newQuantity },
      });
    }

    const mapped = {
      ...adjustment,
      requestedAt: adjustment.createdAt,
      product: existing.product
        ? {
            ...existing.product,
            costPrice:
              existing.product.costPrice != null
                ? Number(existing.product.costPrice)
                : null,
            sellingPrice:
              existing.product.sellingPrice != null
                ? Number(existing.product.sellingPrice)
                : null,
          }
        : null,
      ...(action === 'REJECT' ? { rejectionReason } : {}),
    };
    return serviceResponse({
      message: `Adjustment ${action.toLowerCase()}d`,
      data: mapped,
    });
  }

  async hasPendingAdjustment(user: AuthUser) {
    const storeId = this.storeId(user);
    const count = await this.prisma.inventoryAdjustment.count({
      where: {
        storeId,
        status: InventoryAdjustmentStatus.PENDING,
      },
    });
    return serviceResponse({
      message: 'Pending adjustment check',
      data: { hasPending: count > 0, pendingCount: count },
    });
  }

  async getAdjustmentById(user: AuthUser, adjustmentId: string) {
    const storeId = this.storeId(user);
    const adjustment = await this.prisma.inventoryAdjustment.findFirst({
      where: { id: adjustmentId, storeId },
      include: {
        product: true,
        user: { select: { id: true, name: true, role: true } },
      },
    });
    if (!adjustment) throw new NotFoundException('Adjustment not found');
    const mapped = {
      ...adjustment,
      requestedAt: adjustment.createdAt,
      product: adjustment.product
        ? {
            ...adjustment.product,
            costPrice:
              adjustment.product.costPrice != null
                ? Number(adjustment.product.costPrice)
                : null,
            sellingPrice:
              adjustment.product.sellingPrice != null
                ? Number(adjustment.product.sellingPrice)
                : null,
          }
        : adjustment.product,
    };
    return serviceResponse({
      message: 'Adjustment retrieved',
      data: mapped,
    });
  }

  async listAdjustments(
    user: AuthUser,
    productId?: string,
    status?: InventoryAdjustmentStatus,
    query: PaginationDto = {},
  ) {
    const where: Prisma.InventoryAdjustmentWhereInput = {
      storeId: this.storeId(user),
      ...(productId ? { productId } : {}),
      ...(status ? { status } : {}),
    };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [data, total] = await Promise.all([
      this.prisma.inventoryAdjustment.findMany({
        where,
        include: {
          product: true,
          user: { select: { id: true, name: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.inventoryAdjustment.count({ where }),
    ]);
    const mapped = data.map((a: any) => ({
      ...a,
      requestedAt: a.createdAt,
      product: a.product
        ? {
            ...a.product,
            costPrice:
              a.product.costPrice != null ? Number(a.product.costPrice) : null,
            sellingPrice:
              a.product.sellingPrice != null
                ? Number(a.product.sellingPrice)
                : null,
          }
        : a.product,
    }));
    return paginatedServiceResponse({
      message: 'Adjustments retrieved',
      data: mapped,
      total,
      page,
      limit,
    });
  }
}
