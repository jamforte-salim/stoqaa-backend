import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import {
  generateStaffUsername,
  isAdmin,
  isValidUniqueSixDigitPin,
  PrismaService,
  serviceResponse,
  paginate,
  StaffPolicy,
} from '@app/service';
import { AuthUser } from '@app/decorator';
import { PaginationDto, CreateStaffDto, UpdateStaffDto } from '@app/dto';
import { DualWriteService } from '../stores/dual-write.service';
import { SubscriptionService } from '../subscriptions/subscription.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dual: DualWriteService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  async createStaff(actor: AuthUser, data: CreateStaffDto) {
    if (!actor.storeId) throw new ForbiddenException('No location context');

    StaffPolicy.assertCanCreate(actor.role as UserRole, data.role);
    await StaffPolicy.assertSingleManagerPerLocation(
      this.prisma,
      actor.storeId,
      data.role,
    );
    await this.subscriptions.assertCanAddSeat(actor.storeId, data.role);

    const store = await this.prisma.store.findUnique({
      where: { id: actor.storeId },
    });
    if (!store) throw new NotFoundException('Store not found');

    let username: string;
    let name: string;
    let signInPinHash: string | null = null;
    let passwordHash: string;

    if (data.role === UserRole.CASHIER) {
      if (!data.checkoutPin) {
        throw new BadRequestException('checkoutPin is required for cashiers');
      }
      const cashierId =
        data.cashierId ?? (await this.generateCashierId(store.id));
      username = `${store.id}/${cashierId}`;
      name = `CASHIER-${cashierId}`;
      signInPinHash = await bcrypt.hash(data.checkoutPin, 10);
      passwordHash = signInPinHash;
    } else {
      if (!data.password) {
        throw new BadRequestException(
          'password is required for non-cashier staff',
        );
      }
      if (!data.email) {
        throw new BadRequestException(
          'email is required for non-cashier staff',
        );
      }
      passwordHash = await bcrypt.hash(data.password, 10);
      const loc = store.location || store.name;
      username = data.username ?? generateStaffUsername(data.role, loc);
      name = username;
    }

    const existingUsername = await this.prisma.user.findUnique({
      where: { username },
    });
    if (existingUsername) {
      throw new ConflictException('Username already taken');
    }

    const user = await this.prisma.user.create({
      data: {
        name,
        username,
        email: data.email,
        role: data.role,
        signInPinHash,
        passwordHash,
        stockPinHash: null,
        storeId: actor.storeId,
      },
      select: this.publicSelect(),
    });

    await this.dual.create(actor.storeId, 'user', {
      id: user.id,
      name,
      username,
      email: data.email,
      role: data.role,
      signInPinHash,
      passwordHash,
      storeId: actor.storeId,
    });

    return serviceResponse({ message: 'Staff created', data: user });
  }

  async list(actor: AuthUser, q: PaginationDto) {
    if (!actor.storeId) throw new ForbiddenException('No location context');

    const where: Prisma.UserWhereInput = {
      storeId: actor.storeId,
      role: { notIn: [UserRole.STORE_OWNER, UserRole.ADMIN] },
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              { username: { contains: q.search, mode: 'insensitive' } },
              { email: { contains: q.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const { data, metadata } = await paginate({
      findMany: (args) =>
        this.prisma.user.findMany({
          where,
          select: this.publicSelect(),
          orderBy: { createdAt: 'desc' },
          ...args,
        }),
      count: () => this.prisma.user.count({ where }),
      query: q,
    });

    return serviceResponse({ message: 'Staff list retrieved', data, metadata });
  }

  async findOne(actor: AuthUser, id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, storeId: actor.storeId },
      select: this.publicSelect(),
    });
    if (!user) throw new NotFoundException('Staff not found');
    return serviceResponse({ message: 'Staff retrieved', data: user });
  }

  async update(actor: AuthUser, id: string, data: UpdateStaffDto) {
    const target = await this.prisma.user.findFirst({
      where: { id, storeId: actor.storeId },
    });
    if (!target) throw new NotFoundException('Staff not found');

    if (
      target.role === UserRole.MANAGER &&
      !isAdmin(actor) &&
      actor.role !== UserRole.STORE_OWNER
    ) {
      throw new ForbiddenException(
        'Only the store owner can edit a general manager',
      );
    }

    if (data.role === UserRole.MANAGER && data.role !== target.role) {
      await StaffPolicy.assertSingleManagerPerLocation(
        this.prisma,
        actor.storeId,
        UserRole.MANAGER,
        id,
      );
    }

    const payload: Prisma.UserUpdateInput = { ...data };
    if (data.checkoutPin) {
      const hashed = await bcrypt.hash(data.checkoutPin, 10);
      payload.signInPinHash = hashed;
      payload.passwordHash = hashed;
    }
    if (data.password)
      payload.passwordHash = await bcrypt.hash(data.password, 10);
    if ('password' in payload) delete (payload as any).password;
    if ('checkoutPin' in payload) delete (payload as any).checkoutPin;
    if ('cashierId' in payload) delete (payload as any).cashierId;
    if (data.stockPin)
      payload.stockPinHash = await bcrypt.hash(data.stockPin, 10);
    if ('stockPin' in payload) delete (payload as any).stockPin;

    const updated = await this.prisma.user.update({
      where: { id },
      data: payload,
      select: this.publicSelect(),
    });
    return serviceResponse({ message: 'Staff updated', data: updated });
  }

  async remove(actor: AuthUser, id: string) {
    const target = await this.prisma.user.findFirst({
      where: { id, storeId: actor.storeId },
    });
    if (!target) throw new NotFoundException('Staff not found');
    if (target.role === UserRole.STORE_OWNER) {
      throw new ForbiddenException('Cannot deactivate a store owner');
    }

    await this.prisma.user.update({ where: { id }, data: { active: false } });
    return serviceResponse({ message: 'Staff deactivated' });
  }

  async verifyStockPin(userId: string, pin: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.stockPinHash) return false;
    return bcrypt.compare(pin, user.stockPinHash);
  }

  async verifySignInPin(userId: string, pin: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.signInPinHash) return false;
    return bcrypt.compare(pin, user.signInPinHash);
  }

  private async hashSignIn(pin: string) {
    if (!isValidUniqueSixDigitPin(pin)) {
      throw new ForbiddenException('Sign-in PIN must be 6 unique digits');
    }
    const signInPinHash = await bcrypt.hash(pin, 10);
    const passwordHash = await bcrypt.hash(pin, 10);
    return { signInPinHash, passwordHash };
  }

  private async generateCashierId(storeId: string): Promise<string> {
    for (let i = 0; i < 9000; i++) {
      const id = String(Math.floor(Math.random() * 9000) + 1000);
      const existing = await this.prisma.user.findFirst({
        where: {
          storeId,
          role: UserRole.CASHIER,
          username: { endsWith: `/${id}` },
        },
        select: { id: true },
      });
      if (!existing) return id;
    }
    throw new ConflictException('No available cashier IDs');
  }

  private publicSelect() {
    return {
      id: true,
      name: true,
      email: true,
      phone: true,
      username: true,
      role: true,
      active: true,
      storeId: true,
      lastLoginAt: true,
      createdAt: true,
    } satisfies Prisma.UserSelect;
  }
}
