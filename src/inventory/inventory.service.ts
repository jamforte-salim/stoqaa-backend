import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InventoryAdjustmentType, Prisma, UserRole } from '@prisma/client';

<<<<<<< HEAD
import { PrismaService, isAdmin, serviceResponse } from '@app/service';
import { AuthUser } from '@app/decorator';
import { AdjustStockDto, LowStockQueryDto } from '@app/dto';
import { UsersService } from '../users/users.service';
=======
import {
  PrismaService,
  isAdmin,
  serviceResponse,
  MailService,
} from '@app/service';
import { AuthUser } from '@app/decorator';
import {
  AdjustStockDto,
  LowStockQueryDto,
  RequestAdjustmentCodeDto,
} from '@app/dto';
import { SubscriptionService } from '../subscriptions/subscription.service';
import { UsersService } from '../users/users.service';
import { DualWriteService } from '../stores/dual-write.service';
>>>>>>> feature-x

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
<<<<<<< HEAD
=======
    private readonly dual: DualWriteService,
    private readonly subscriptions: SubscriptionService,
    private readonly mail: MailService,
>>>>>>> feature-x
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

<<<<<<< HEAD
  async adjust(user: AuthUser, data: AdjustStockDto) {
    const storeId = this.storeId(user);

    if (user.role === UserRole.INVENTORY_MANAGER && !isAdmin(user)) {
      if (!data.pin) throw new UnauthorizedException('Stock PIN required');
      const ok = await this.users.verifyStockPin(user.id, data.pin);
      if (!ok) throw new UnauthorizedException('Invalid stock PIN');
=======
  async requestAdjustmentCode(
    actor: AuthUser,
    dto: RequestAdjustmentCodeDto,
  ) {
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

  private async verifyCode(
    storeId: string,
    userId: string,
    productId: string,
    code: string,
  ): Promise<boolean> {
    const record = await this.prisma.inventoryAdjustmentVerificationCode.findFirst({
      where: {
        storeId,
        userId,
        productId,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) return false;

    const bcrypt = await import('bcrypt');
    const ok = await bcrypt.default.compare(code, record.codeHash);
    if (!ok) return false;

    // Mark as used
    await this.prisma.inventoryAdjustmentVerificationCode.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    return true;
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

    // Verify the 6-digit code instead of stock PIN
    if (!data.verificationCode) {
      throw new UnauthorizedException(
        'Verification code required. Request a code first via POST /inventory/request-adjustment-code.',
      );
    }

    const codeOk = await this.verifyCode(
      storeId,
      user.id,
      data.productId,
      data.verificationCode,
    );
    if (!codeOk) {
      throw new UnauthorizedException(
        'Invalid or expired verification code. Request a new code.',
      );
>>>>>>> feature-x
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

<<<<<<< HEAD
=======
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

>>>>>>> feature-x
    return serviceResponse({
      message: 'Stock adjusted',
      data: {
        ...adjustment,
        previousQuantity: current,
        newQuantity,
      },
    });
  }

<<<<<<< HEAD
  async listAdjustments(user: AuthUser, productId?: number) {
=======
  async listAdjustments(user: AuthUser, productId?: string) {
>>>>>>> feature-x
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
