import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import {
  PrismaService,
  serviceResponse,
  generateStorePublicId,
} from '@app/service';
import { AuthUser } from '@app/decorator';
import {
  BulkCreateStaffDto,
  CreateStaffDto,
  CreateStoreDto,
  PaginationDto,
  UpdateStoreDto,
} from '@app/dto';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class StoresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async generateId() {
    let organizationId: string;
    do {
      organizationId = generateStorePublicId();
    } while (await this.prisma.store.findUnique({ where: { organizationId } }));
    return serviceResponse({
      message: 'Organization ID generated',
      data: { organizationId },
    });
  }

  async createForOwner(user: AuthUser, data: CreateStoreDto) {
    if (user.role !== UserRole.OWNER)
      throw new ForbiddenException('Only owners can create stores');

    const taken = await this.prisma.store.findUnique({
      where: { organizationId: data.organizationId },
    });
    if (taken) throw new ConflictException('Organization ID is already in use');

    const store = await this.prisma.store.create({
      data: {
        ...data,
        ownerId: user.id,
        settings: { create: { currency: data.currency } },
        users: { connect: { id: user.id } },
      },
      include: { settings: true },
    });

    const tokens = await this.auth.issueTokensForStore(user.id, store.id);
    return serviceResponse({
      message: 'Store created',
      data: { store, ...tokens },
    });
  }

  async findMyStore(user: AuthUser) {
    if (!user.storeId)
      throw new NotFoundException('No store associated with this account');
    const store = await this.prisma.store.findUnique({
      where: { id: user.storeId },
      include: { settings: true },
    });
    return serviceResponse({ message: 'Store retrieved', data: store });
  }

  async addMember(actor: AuthUser, data: CreateStaffDto) {
    if (!actor.storeId) throw new ForbiddenException('No store context');

    const allowed = {
      [UserRole.OWNER]: [
        UserRole.MANAGER,
        UserRole.CASHIER,
        UserRole.INVENTORY_OFFICER,
        UserRole.ACCOUNTANT,
      ],
      [UserRole.MANAGER]: [
        UserRole.CASHIER,
        UserRole.INVENTORY_OFFICER,
        UserRole.ACCOUNTANT,
      ],
    } as Partial<Record<UserRole, UserRole[]>>;

    if (!allowed[actor.role]?.includes(data.role)) {
      throw new ForbiddenException(
        `Your role cannot create a ${data.role} account`,
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const stockPinHash = data.stockPin
      ? await bcrypt.hash(data.stockPin, 10)
      : null;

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
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        email: true,
        phone: true,
        active: true,
      },
    });

    return serviceResponse({ message: 'Member added', data: user });
  }

  async createTeam(user: AuthUser, dto: BulkCreateStaffDto) {
    if (user.role !== UserRole.OWNER)
      throw new ForbiddenException('Only owners can add team members');
    if (!user.storeId) throw new ForbiddenException('No store context');

    const created = await Promise.all(
      dto.members.map(async (m) => {
        const passwordHash = await bcrypt.hash(m.password, 10);
        const stockPinHash = m.stockPin
          ? await bcrypt.hash(m.stockPin, 10)
          : null;
        return this.prisma.user.create({
          data: {
            name: m.name,
            username: m.username,
            email: m.email,
            phone: m.phone,
            role: m.role,
            passwordHash,
            stockPinHash,
            storeId: user.storeId,
          },
          select: {
            id: true,
            name: true,
            username: true,
            role: true,
            email: true,
            phone: true,
          },
        });
      }),
    );

    return serviceResponse({ message: 'Team members added', data: created });
  }

  async getMembers(user: AuthUser, q: PaginationDto) {
    if (!user.storeId) throw new ForbiddenException('No store context');

    const where = {
      storeId: user.storeId,
      role: { not: UserRole.OWNER },
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' as const } },
              {
                username: { contains: q.search, mode: 'insensitive' as const },
              },
            ],
          }
        : {}),
    };

    const [members, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
          email: true,
          phone: true,
          active: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: ((q.page ?? 1) - 1) * (q.limit ?? 20),
        take: q.limit ?? 20,
      }),
      this.prisma.user.count({ where }),
    ]);

    return serviceResponse({
      message: 'Members retrieved',
      data: { members, total },
    });
  }

  getRoles() {
    const roles = [
      {
        value: UserRole.CASHIER,
        label: 'Cashier',
        description: 'Operates the POS terminal',
      },
      {
        value: UserRole.MANAGER,
        label: 'General Manager',
        description: 'Manages daily operations',
      },
      {
        value: UserRole.INVENTORY_OFFICER,
        label: 'Inventory Manager',
        description: 'Controls stocks & products',
      },
      {
        value: UserRole.ACCOUNTANT,
        label: 'Accountant',
        description: 'Handles financial & reports',
      },
    ];
    return serviceResponse({ message: 'Roles retrieved', data: roles });
  }

  async update(user: AuthUser, data: UpdateStoreDto) {
    if (user.role !== UserRole.OWNER && user.role !== UserRole.MANAGER) {
      throw new ForbiddenException();
    }
    if (!user.storeId) throw new NotFoundException('No store');
    const store = await this.prisma.store.update({
      where: { id: user.storeId },
      data,
    });
    return serviceResponse({ message: 'Store updated', data: store });
  }
}
