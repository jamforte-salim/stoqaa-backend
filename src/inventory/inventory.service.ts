import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InventoryAdjustmentType, Prisma, UserRole } from '@prisma/client';

import { PrismaService, serviceResponse } from '@app/service';
import { AuthUser } from '@app/decorator';
import { AdjustStockDto, LowStockQueryDto } from '@app/dto';
import { UsersService } from '../users/users.service';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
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

    if (user.role === UserRole.INVENTORY_MANAGER) {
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
    const delta = data.type === InventoryAdjustmentType.ADD ? data.quantity : -data.quantity;
    if (current + delta < 0) {
      throw new BadRequestException('Insufficient stock for this adjustment');
    }

    const adjustment = await this.prisma.$transaction(async (tx) => {
      await tx.inventory.upsert({
        where: { productId: product.id },
        update: { quantity: { increment: delta } },
        create: { productId: product.id, storeId, quantity: Math.max(0, delta) },
      });
      return tx.inventoryAdjustment.create({
        data: {
          storeId,
          productId: product.id,
          userId: user.id,
          type: data.type,
          quantity: data.quantity,
          reason: data.reason ?? 'MANUAL_CORRECTION',
          note: data.note,
        },
      });
    });
    return serviceResponse({ message: 'Stock adjusted', data: adjustment });
  }

  async listAdjustments(user: AuthUser, productId?: number) {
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
