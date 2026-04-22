import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { PrismaService, serviceResponse, paginate } from '@app/service';
import { AuthUser } from '@app/decorator';
import { PaginationDto, CreateStaffDto, UpdateStaffDto } from '@app/dto';

const CAN_CREATE: Record<UserRole, UserRole[]> = {
  OWNER: [UserRole.MANAGER, UserRole.CASHIER, UserRole.INVENTORY_OFFICER, UserRole.ACCOUNTANT],
  MANAGER: [UserRole.CASHIER, UserRole.INVENTORY_OFFICER, UserRole.ACCOUNTANT],
  CASHIER: [],
  INVENTORY_OFFICER: [],
  ACCOUNTANT: [],
};

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async createStaff(actor: AuthUser, data: CreateStaffDto) {
    if (!actor.storeId) throw new ForbiddenException('No store context');
    const allowed = CAN_CREATE[actor.role as UserRole] ?? [];
    if (!allowed.includes(data.role)) {
      throw new ForbiddenException(`Your role cannot create a ${data.role} account`);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const stockPinHash = data.stockPin ? await bcrypt.hash(data.stockPin, 10) : null;

    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        username: data.username,
        email: data.email,
        phone: data.phone,
        role: data.role,
        passwordHash,
        stockPinHash,
        storeId: actor.storeId,
      },
      select: this.publicSelect(),
    });
    return serviceResponse({ message: 'Staff created', data: user });
  }

  async list(actor: AuthUser, q: PaginationDto) {
    if (!actor.storeId) throw new ForbiddenException('No store context');

    const where: Prisma.UserWhereInput = {
      storeId: actor.storeId,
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

    if (target.role === UserRole.MANAGER && actor.role !== UserRole.OWNER) {
      throw new ForbiddenException('Only the owner can edit a manager');
    }

    const payload: Prisma.UserUpdateInput = { ...data };
    if (data.password) payload.passwordHash = await bcrypt.hash(data.password, 10);
    if ('password' in payload) delete (payload as any).password;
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
    if (target.role === UserRole.OWNER) throw new ForbiddenException('Cannot delete an owner');

    await this.prisma.user.update({ where: { id }, data: { active: false } });
    return serviceResponse({ message: 'Staff deactivated' });
  }

  async verifyStockPin(userId: number, pin: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.stockPinHash) return false;
    return bcrypt.compare(pin, user.stockPinHash);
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
