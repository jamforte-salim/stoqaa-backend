import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InventoryAdjustmentType, Prisma, UserRole } from '@prisma/client';

import {
  PrismaService,
  isAdmin,
  serviceResponse,
} from '@app/service';
import { AuthUser } from '@app/decorator';
import { AdjustStockDto, LowStockQueryDto } from '@app/dto';
import { SubscriptionService } from '../subscriptions/subscription.service';
import { UsersService } from '../users/users.service';
import { DualWriteService } from '../stores/dual-write.service';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly dual: DualWriteService,
    private readonly subscriptions: SubscriptionService,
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
      q.threshold != null ? r.quantity <= q.threshold : r.quantity <= r.product.lowStockThreshold,
    );
    return serviceResponse({ message: 'Low stock items retrieved', data });
  }

  async adjust(user: AuthUser, data: AdjustStockDto) {
    const storeId = this.storeId(user);

    // Gate: inventory adjustment level from plan features
    const level = await this.subscriptions.getInventoryAdjustmentLevel(storeId);
    if (level === 'basic') {
      // Basic plan: only simple manual corrections allowed
      if (data.type === 'SET') {
        throw new ForbiddenException(
          'SET adjustments require Pro or Enterprise plan.',
        );
      }
    }

    if (user.role === UserRole.INVENTORY_MANAGER && !isAdmin(user)) {
      if (!data.pin) throw new UnauthorizedException('Stock PIN required');
      const ok = await this.users.verifyStockPin(user.id, data.pin);
      if (!ok) throw new UnauthorizedException('Invalid stock PIN');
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

    const adjustment = await this.prisma.$transaction(async (tx) => {
      await tx.inventory.upsert({
        where: { productId: product.id },
        update: { quantity: newQuantity },
        create: { productId: product.id, storeId, quantity: newQuantity },
      });
      return tx.inventoryAdjustment.create({
        data: {
          storeId,
          productId: product.id,
          userId: user.id,
          type: data.type,
          quantity: recordedQuantity,
          reason: data.reason ?? defaultReason,
          note:
            data.note ??
            (data.type === 'SET'
              ? `Physical count: ${current} → ${newQuantity}`
              : undefined),
        },
      });
    });

    // Mirror stock + adjustment into the store's isolated database.
    await this.dual.upsert(storeId, 'inventory', {
      where: { productId: product.id },
      update: { quantity: newQuantity },
      create: { productId: product.id, storeId, quantity: newQuantity },
    });
    await this.dual.create(storeId, 'inventoryAdjustment', {
      id: adjustment.id,
      storeId,
      productId: product.id,
      userId: user.id,
      type: data.type,
      quantity: recordedQuantity,
      reason: data.reason ?? defaultReason,
      note:
        data.note ??
        (data.type === 'SET'
          ? `Physical count: ${current} → ${newQuantity}`
          : undefined),
    });

    return serviceResponse({
      message: 'Stock adjusted',
      data: {
        ...adjustment,
        previousQuantity: current,
        newQuantity,
      },
    });
  }

  async listAdjustments(user: AuthUser, productId?: string) {
    const where: Prisma.InventoryAdjustmentWhereInput = {
      storeId: this.storeId(user),
      ...(productId ? { productId } : {}),
    };
    const data = await this.prisma.inventoryAdjustment.findMany({
      where,
      include: { product: true, user: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return serviceResponse({ message: 'Adjustments retrieved', data });
  }
}
