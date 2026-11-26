import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { STAFF_ROLE_LABELS } from '@app/enum';
import { AuthUser } from '@app/decorator';
import {
  BulkCreateStaffDto,
  CreateStaffDto,
  CreateStoreDto,
  CreateStoreWithTeamDto,
  PaginationDto,
  UpdateStoreDto,
} from '@app/dto';
import {
  generateOrganizationId,
  generateStaffUsername,
  isAdmin,
  paginatedServiceResponse,
  PrismaService,
  serviceResponse,
  StaffPolicy,
} from '@app/service';
import { AuthService } from '../auth/auth.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class StoresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly businesses: BusinessesService,
  ) {}

  async previewOrganizationId(businessId: number, location: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!business) throw new NotFoundException('Business not found');
    let organizationId = generateOrganizationId(business.name, location);
    let attempts = 0;
    while (
      (await this.prisma.store.findUnique({ where: { organizationId } })) &&
      attempts < 20
    ) {
      organizationId = generateOrganizationId(business.name, location);
      attempts++;
    }
    return serviceResponse({
      message: 'Organization ID preview',
      data: { organizationId },
    });
  }

  async previewStaffUsername(
    organizationId: string,
    fullName: string,
    location: string,
  ) {
    const store = await this.prisma.store.findUnique({
      where: { organizationId },
    });
    if (!store) throw new NotFoundException('Store not found');
    const loc = location || store.location || store.name;
    const username = generateStaffUsername(fullName, loc);
    return serviceResponse({
      message: 'Username preview',
      data: { username, storeId: organizationId },
    });
  }

  async createForOwner(user: AuthUser, data: CreateStoreDto) {
    if (!isAdmin(user) && user.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException('Only store owners can create locations');
    }

    const business = await this.businesses.requireOwnedBusiness(
      user,
      data.businessId,
    );

    let organizationId = data.organizationId;
    if (!organizationId) {
      let attempts = 0;
      do {
        organizationId = generateOrganizationId(
          business.name,
          data.location,
        );
        attempts++;
      } while (
        (await this.prisma.store.findUnique({ where: { organizationId } })) &&
        attempts < 30
      );
    }

    const taken = await this.prisma.store.findUnique({
      where: { organizationId },
    });
    if (taken) throw new ConflictException('Organization ID is already in use');

    const { businessId, organizationId: orgId, location, ...rest } = {
      ...data,
      organizationId,
    };

    const store = await this.prisma.store.create({
      data: {
        ...rest,
        organizationId: orgId,
        location,
        businessId,
        ownerId: isAdmin(user) ? business.ownerId : user.id,
        settings: { create: { currency: data.currency } },
      },
      include: {
        settings: true,
        business: { select: { id: true, name: true, currency: true } },
      },
    });

    const tokens = await this.auth.issueTokensForStore(user.id, store.id);
    return serviceResponse({
      message: 'Location created',
      data: { store, ...tokens },
    });
  }

  async createWithTeam(user: AuthUser, data: CreateStoreWithTeamDto) {
    const { staff, ...storeDto } = data;
    const created = await this.createForOwner(user, storeDto);
    const organizationId = created.data.store.organizationId;

    let staffCreated: Awaited<ReturnType<typeof this.addMember>>['data'][] = [];
    if (staff?.length) {
      const bulk = await this.createTeam(user, organizationId, {
        members: staff,
      });
      staffCreated = bulk.data;
    }

    return serviceResponse({
      message: 'Store created with staff',
      data: {
        ...created.data,
        staff: staffCreated,
        staffCount: staffCreated.length,
      },
    });
  }

  async updateForOwner(
    user: AuthUser,
    organizationId: string,
    data: UpdateStoreDto,
  ) {
    if (!isAdmin(user) && user.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException('Only store owners can update locations');
    }

    const existing = await this.prisma.store.findUnique({
      where: { organizationId },
      include: { business: { select: { ownerId: true } } },
    });
    if (!existing) throw new NotFoundException('Store not found');
    if (existing.business.ownerId !== user.id) {
      throw new ForbiddenException('You do not own this store');
    }

    const store = await this.prisma.store.update({
      where: { id: existing.id },
      data,
      include: {
        settings: true,
        business: { select: { id: true, name: true, currency: true } },
      },
    });

    return serviceResponse({ message: 'Store updated', data: store });
  }

  async findByOrganizationId(actor: AuthUser, organizationId: string) {
    const store = await this.prisma.store.findUnique({
      where: { organizationId },
      include: {
        settings: true,
        business: {
          select: { id: true, name: true, currency: true, ownerId: true },
        },
        users: {
          where: {
            role: {
              in: [
                UserRole.MANAGER,
                UserRole.CASHIER,
                UserRole.INVENTORY_MANAGER,
                UserRole.ACCOUNTANT,
              ],
            },
          },
          select: this.memberSelect(),
          orderBy: { name: 'asc' },
        },
      },
    });
    if (!store) throw new NotFoundException('Store not found');
    await this.assertStoreAccess(actor, store.id, store.business.ownerId);

    const { users, ...rest } = store;
    return serviceResponse({
      message: 'Store retrieved with staff',
      data: { ...rest, staff: users, staffCount: users.length },
    });
  }

  async findMyStore(user: AuthUser) {
    if (!user.storeId) {
      throw new NotFoundException('No location associated with this account');
    }
    const store = await this.prisma.store.findUnique({
      where: { id: user.storeId },
      include: {
        settings: true,
        business: { select: { id: true, name: true } },
      },
    });
    return serviceResponse({ message: 'Location retrieved', data: store });
  }

  async addMember(actor: AuthUser, organizationId: string, data: CreateStaffDto) {
    const store = await this.requireStoreForStaff(actor, organizationId);

    StaffPolicy.assertCanCreate(actor.role as UserRole, data.role);
    await StaffPolicy.assertSingleManagerPerLocation(
      this.prisma,
      store.id,
      data.role,
    );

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

    const { signInPinHash, passwordHash } =
      await this.auth.hashStaffSignInPin(data.signInPin);
    const stockPinHash = data.stockPin
      ? await bcrypt.hash(data.stockPin, 10)
      : null;

    const member = await this.prisma.user.create({
      data: {
        name: data.name,
        username,
        email: data.email,
        phone: data.phone,
        role: data.role,
        signInPinHash,
        passwordHash,
        stockPinHash,
        storeId: store.id,
      },
      select: this.memberSelect(),
    });

    return serviceResponse({ message: 'Staff member added', data: member });
  }

  async createTeam(
    user: AuthUser,
    organizationId: string,
    dto: BulkCreateStaffDto,
  ) {
    if (!isAdmin(user) && user.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException(
        'Only store owners or admins can bulk-add staff',
      );
    }
    const store = await this.requireStoreForStaff(user, organizationId);

    const managerCount = dto.members.filter(
      (m) => m.role === UserRole.MANAGER,
    ).length;
    if (managerCount > 1) {
      throw new ConflictException(
        'Only one general manager can be added per location',
      );
    }

    const created = [];
    for (const m of dto.members) {
      const result = await this.addMember(user, organizationId, m);
      created.push(result.data);
    }

    return serviceResponse({ message: 'Staff members added', data: created });
  }

  async getMembers(
    user: AuthUser,
    organizationId: string,
    q: PaginationDto,
  ) {
    const store = await this.requireStoreForStaff(user, organizationId);

    const where = {
      storeId: store.id,
      role: { notIn: [UserRole.STORE_OWNER, UserRole.ADMIN] as UserRole[] },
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

    const page = q.page ?? 1;
    const limit = q.limit ?? 20;

    const [members, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: this.memberSelect(),
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return paginatedServiceResponse({
      message: 'Staff retrieved',
      data: members,
      total,
      page,
      limit,
      metadata: { storeId: organizationId },
    });
  }

  getRoles() {
    const roles = (
      [
        UserRole.CASHIER,
        UserRole.MANAGER,
        UserRole.INVENTORY_MANAGER,
        UserRole.ACCOUNTANT,
      ] as const
    )
      .map((value) => ({ value, ...STAFF_ROLE_LABELS[value]! }))
      .filter(Boolean);

    return serviceResponse({ message: 'Assignable roles', data: roles });
  }

  async update(user: AuthUser, data: UpdateStoreDto) {
    if (
      !isAdmin(user) &&
      user.role !== UserRole.STORE_OWNER &&
      user.role !== UserRole.MANAGER
    ) {
      throw new ForbiddenException();
    }
    if (!user.storeId) throw new NotFoundException('No location');
    const store = await this.prisma.store.update({
      where: { id: user.storeId },
      data,
    });
    return serviceResponse({ message: 'Location updated', data: store });
  }

  private async requireStoreForStaff(actor: AuthUser, organizationId: string) {
    const store = await this.prisma.store.findUnique({
      where: { organizationId },
      include: { business: { select: { ownerId: true } } },
    });
    if (!store) throw new NotFoundException('Store not found');
    await this.assertStoreAccess(actor, store.id, store.business.ownerId);
    return store;
  }

  private async assertStoreAccess(
    actor: AuthUser,
    storeId: number,
    businessOwnerId: number,
  ) {
    if (actor.role === UserRole.ADMIN) return;
    if (actor.role === UserRole.STORE_OWNER && actor.id === businessOwnerId)
      return;
    if (actor.role === UserRole.MANAGER && actor.storeId === storeId) return;
    throw new ForbiddenException('No access to this store');
  }

  private memberSelect() {
    return {
      id: true,
      name: true,
      username: true,
      role: true,
      email: true,
      phone: true,
      active: true,
      isOnline: true,
      lastLoginAt: true,
    };
  }
}
