import {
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

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async createStaff(actor: AuthUser, data: CreateStaffDto) {
    if (!actor.storeId) throw new ForbiddenException('No location context');

    StaffPolicy.assertCanCreate(actor.role as UserRole, data.role);
    await StaffPolicy.assertSingleManagerPerLocation(
      this.prisma,
      actor.storeId,
      data.role,
    );

    const store = await this.prisma.store.findUnique({
      where: { id: actor.storeId },
    });
    if (!store) throw new NotFoundException('Store not found');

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
    }

    const existingUsername = await this.prisma.user.findUnique({
      where: { username },
    });
    if (existingUsername) {
      throw new ConflictException('Username already taken');
    }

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
        storeId: actor.storeId,
      },
      select: this.publicSelect(),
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

    const { data, pagination } = await paginate({
      findMany: (args) =>
        this.prisma.user.findMany({ where, select: this.publicSelect(), orderBy: { createdAt: 'desc' }, ...args }),
      count: () => this.prisma.user.count({ where }),
      query: q,
    });

    return serviceResponse({ message: 'Staff list retrieved', data: { data, pagination } });
  }

  async findOne(actor: AuthUser, id: number) {
    const user = await this.prisma.user.findFirst({
      where: { id, storeId: actor.storeId },
      select: this.publicSelect(),
    });
    if (!user) throw new NotFoundException('Staff not found');
    return serviceResponse({ message: 'Staff retrieved', data: user });
  }

  async update(actor: AuthUser, id: number, data: UpdateStaffDto) {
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
    if (data.signInPin) {
      const hashed = await this.hashSignIn(data.signInPin);
      payload.signInPinHash = hashed.signInPinHash;
      payload.passwordHash = hashed.passwordHash;
    }
    if (data.password) payload.passwordHash = await bcrypt.hash(data.password, 10);
    if ('password' in payload) delete (payload as any).password;
    if ('signInPin' in payload) delete (payload as any).signInPin;
    if (data.stockPin) payload.stockPinHash = await bcrypt.hash(data.stockPin, 10);
    if ('stockPin' in payload) delete (payload as any).stockPin;

    const updated = await this.prisma.user.update({
      where: { id },
      data: payload,
      select: this.publicSelect(),
    });
    return serviceResponse({ message: 'Staff updated', data: updated });
  }

  async remove(actor: AuthUser, id: number) {
    const target = await this.prisma.user.findFirst({ where: { id, storeId: actor.storeId } });
    if (!target) throw new NotFoundException('Staff not found');
    if (target.role === UserRole.STORE_OWNER) {
      throw new ForbiddenException('Cannot deactivate a store owner');
    }

    await this.prisma.user.update({ where: { id }, data: { active: false } });
    return serviceResponse({ message: 'Staff deactivated' });
  }

  async verifyStockPin(userId: number, pin: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.stockPinHash) return false;
    return bcrypt.compare(pin, user.stockPinHash);
  }

  async verifySignInPin(userId: number, pin: string): Promise<boolean> {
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
