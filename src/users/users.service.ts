import {
<<<<<<< HEAD
=======
  BadRequestException,
>>>>>>> feature-x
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
<<<<<<< HEAD

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}
=======
import { DualWriteService } from '../stores/dual-write.service';
import { SubscriptionService } from '../subscriptions/subscription.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dual: DualWriteService,
    private readonly subscriptions: SubscriptionService,
  ) {}
>>>>>>> feature-x

  async createStaff(actor: AuthUser, data: CreateStaffDto) {
    if (!actor.storeId) throw new ForbiddenException('No location context');

    StaffPolicy.assertCanCreate(actor.role as UserRole, data.role);
    await StaffPolicy.assertSingleManagerPerLocation(
      this.prisma,
      actor.storeId,
      data.role,
    );
<<<<<<< HEAD
=======
    await this.subscriptions.assertCanAddSeat(actor.storeId, data.role);
>>>>>>> feature-x

    const store = await this.prisma.store.findUnique({
      where: { id: actor.storeId },
    });
    if (!store) throw new NotFoundException('Store not found');

<<<<<<< HEAD
    const loc = store.location || store.name;
    let username = data.username;
    if (!username) {
      let attempts = 0;
      do {
        username = generateStaffUsername(data.name, loc);
        attempts++;
      } while (
        (await this.prisma.user.findUnique({ where: { username } })) &&
        attempts < 30
      );
=======
    let username: string;
    let signInPinHash: string | null = null;
    let passwordHash: string;

    if (data.role === UserRole.CASHIER) {
      if (!data.checkoutPin) {
        throw new BadRequestException('checkoutPin is required for cashiers');
      }
      const cashierId = data.cashierId ?? (await this.generateCashierId(store.id));
      username = `${store.organizationId}/${cashierId}`;
      signInPinHash = await bcrypt.hash(data.checkoutPin, 10);
      passwordHash = signInPinHash;
    } else {
      if (!data.password) {
        throw new BadRequestException('password is required for non-cashier staff');
      }
      if (!data.email) {
        throw new BadRequestException('email is required for non-cashier staff');
      }
      passwordHash = await bcrypt.hash(data.password, 10);
      const loc = store.location || store.name;
      username = data.username ?? generateStaffUsername(data.role, loc);
>>>>>>> feature-x
    }

    const existingUsername = await this.prisma.user.findUnique({
      where: { username },
    });
    if (existingUsername) {
      throw new ConflictException('Username already taken');
    }

<<<<<<< HEAD
    const stockPinHash = data.stockPin ? await bcrypt.hash(data.stockPin, 10) : null;
    const { signInPinHash, passwordHash } = await this.hashSignIn(
      data.signInPin,
    );

    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        username,
        email: data.email,
        phone: data.phone,
        role: data.role,
        signInPinHash,
        passwordHash,
        stockPinHash,
=======
    const user = await this.prisma.user.create({
      data: {
        name: username,
        username,
        email: data.email,
        role: data.role,
        signInPinHash,
        passwordHash,
        stockPinHash: null,
>>>>>>> feature-x
        storeId: actor.storeId,
      },
      select: this.publicSelect(),
    });
<<<<<<< HEAD
=======

    await this.dual.create(actor.storeId, 'user', {
      id: user.id,
      name: username,
      username,
      email: data.email,
      role: data.role,
      signInPinHash,
      passwordHash,
      storeId: actor.storeId,
    });

>>>>>>> feature-x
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
        this.prisma.user.findMany({ where, select: this.publicSelect(), orderBy: { createdAt: 'desc' }, ...args }),
      count: () => this.prisma.user.count({ where }),
      query: q,
    });

    return serviceResponse({ message: 'Staff list retrieved', data, metadata });
  }

<<<<<<< HEAD
  async findOne(actor: AuthUser, id: number) {
=======
  async findOne(actor: AuthUser, id: string) {
>>>>>>> feature-x
    const user = await this.prisma.user.findFirst({
      where: { id, storeId: actor.storeId },
      select: this.publicSelect(),
    });
    if (!user) throw new NotFoundException('Staff not found');
    return serviceResponse({ message: 'Staff retrieved', data: user });
  }

<<<<<<< HEAD
  async update(actor: AuthUser, id: number, data: UpdateStaffDto) {
=======
  async update(actor: AuthUser, id: string, data: UpdateStaffDto) {
>>>>>>> feature-x
    const target = await this.prisma.user.findFirst({ where: { id, storeId: actor.storeId } });
    if (!target) throw new NotFoundException('Staff not found');

    if (
      target.role === UserRole.MANAGER &&
      !isAdmin(actor) &&
      actor.role !== UserRole.STORE_OWNER
    ) {
      throw new ForbiddenException('Only the store owner can edit a general manager');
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
<<<<<<< HEAD
    if (data.signInPin) {
      const hashed = await this.hashSignIn(data.signInPin);
      payload.signInPinHash = hashed.signInPinHash;
      payload.passwordHash = hashed.passwordHash;
    }
    if (data.password) payload.passwordHash = await bcrypt.hash(data.password, 10);
    if ('password' in payload) delete (payload as any).password;
    if ('signInPin' in payload) delete (payload as any).signInPin;
=======
    if (data.checkoutPin) {
      const hashed = await bcrypt.hash(data.checkoutPin, 10);
      payload.signInPinHash = hashed;
      payload.passwordHash = hashed;
    }
    if (data.password) payload.passwordHash = await bcrypt.hash(data.password, 10);
    if ('password' in payload) delete (payload as any).password;
    if ('checkoutPin' in payload) delete (payload as any).checkoutPin;
    if ('cashierId' in payload) delete (payload as any).cashierId;
>>>>>>> feature-x
    if (data.stockPin) payload.stockPinHash = await bcrypt.hash(data.stockPin, 10);
    if ('stockPin' in payload) delete (payload as any).stockPin;

    const updated = await this.prisma.user.update({
      where: { id },
      data: payload,
      select: this.publicSelect(),
    });
    return serviceResponse({ message: 'Staff updated', data: updated });
  }

<<<<<<< HEAD
  async remove(actor: AuthUser, id: number) {
=======
  async remove(actor: AuthUser, id: string) {
>>>>>>> feature-x
    const target = await this.prisma.user.findFirst({ where: { id, storeId: actor.storeId } });
    if (!target) throw new NotFoundException('Staff not found');
    if (target.role === UserRole.STORE_OWNER) {
      throw new ForbiddenException('Cannot deactivate a store owner');
    }

    await this.prisma.user.update({ where: { id }, data: { active: false } });
    return serviceResponse({ message: 'Staff deactivated' });
  }

<<<<<<< HEAD
  async verifyStockPin(userId: number, pin: string): Promise<boolean> {
=======
  async verifyStockPin(userId: string, pin: string): Promise<boolean> {
>>>>>>> feature-x
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.stockPinHash) return false;
    return bcrypt.compare(pin, user.stockPinHash);
  }

<<<<<<< HEAD
  async verifySignInPin(userId: number, pin: string): Promise<boolean> {
=======
  async verifySignInPin(userId: string, pin: string): Promise<boolean> {
>>>>>>> feature-x
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.signInPinHash) return false;
    return bcrypt.compare(pin, user.signInPinHash);
  }

  private async hashSignIn(pin: string) {
    if (!isValidUniqueSixDigitPin(pin)) {
      throw new ForbiddenException(
        'Sign-in PIN must be 6 unique digits',
      );
    }
    const signInPinHash = await bcrypt.hash(pin, 10);
    const passwordHash = await bcrypt.hash(pin, 10);
    return { signInPinHash, passwordHash };
  }

<<<<<<< HEAD
=======
  private async generateCashierId(storeId: string): Promise<string> {
    for (let i = 0; i < 9000; i++) {
      const id = String(Math.floor(Math.random() * 9000) + 1000);
      const existing = await this.prisma.user.findFirst({
        where: { storeId, role: UserRole.CASHIER, username: { endsWith: `/${id}` } },
        select: { id: true },
      });
      if (!existing) return id;
    }
    throw new ConflictException('No available cashier IDs');
  }

>>>>>>> feature-x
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
