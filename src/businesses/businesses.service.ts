import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { AuthUser } from '@app/decorator';
import { CreateBusinessDto, UpdateBusinessDto } from '@app/dto';
import { PrismaService, serviceResponse, isAdmin } from '@app/service';

const staffSelect = {
  id: true,
  name: true,
  username: true,
  role: true,
  email: true,
  phone: true,
  active: true,
  isOnline: true,
  lastLoginAt: true,
} as const;

@Injectable()
export class BusinessesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(actor: AuthUser, data: CreateBusinessDto) {
    this.assertStoreOwner(actor);
    const business = await this.prisma.$transaction(async (tx) => {
      if (data.ownerName) {
        await tx.user.update({
          where: { id: actor.id },
          data: { name: data.ownerName },
        });
      }
      return tx.business.create({
        data: {
          name: data.businessName,
          category: data.category,
          country: data.country,
          stateCity: data.stateCity,
          address: data.address,
          phone: data.phone,
          email: data.email,
          currency: data.currency,
          ownerId: actor.id,
        },
      });
    }, { timeout: 30000 });
    return serviceResponse({
      message: 'Business created',
      data: {
        ...business,
        nextStep: 'CREATE_STORE',
        hint: 'Create your first store location; each store receives a unique organizationId for staff login.',
      },
    });
  }

  async listMine(actor: AuthUser) {
    this.assertStoreOwner(actor);
    const businesses = await this.prisma.business.findMany({
      where: this.businessScope(actor),
      include: {
        stores: {
          select: {
            id: true,
            organizationId: true,
            name: true,
            location: true,
            address: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return serviceResponse({
      message: 'Businesses retrieved',
      data: businesses,
    });
  }

  async findOne(actor: AuthUser, id: string) {
    const business = await this.requireAccess(actor, id);
    const stores = await this.prisma.store.findMany({
      where: { businessId: id },
      include: {
        settings: true,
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
          select: staffSelect,
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const staffCount = stores.reduce((n, s) => n + s.users.length, 0);

    return serviceResponse({
      message: 'Business retrieved with stores and staff',
      data: {
        ...business,
        storeCount: stores.length,
        staffCount,
        stores: stores.map(({ users, ...store }) => ({
          ...store,
          staff: users,
          staffCount: users.length,
        })),
      },
    });
  }

  async update(actor: AuthUser, id: string, data: UpdateBusinessDto) {
    this.assertStoreOwner(actor);
    await this.requireAccess(actor, id);
    const business = await this.prisma.business.update({
      where: { id },
      data,
    });
    return serviceResponse({
      message: 'Business updated',
      data: business,
    });
  }

  async listLocations(actor: AuthUser, businessId: string) {
    await this.requireAccess(actor, businessId);
    const stores = await this.prisma.store.findMany({
      where: { businessId },
      select: {
        id: true,
        organizationId: true,
        name: true,
        location: true,
        address: true,
        phone: true,
        currency: true,
      },
      orderBy: { createdAt: 'asc' },
    });
    return serviceResponse({
      message: 'Locations retrieved',
      data: stores,
    });
  }

  async requireOwnedBusiness(actor: AuthUser, businessId: string) {
    return this.requireAccess(actor, businessId);
  }

  private async requireAccess(actor: AuthUser, businessId: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: {
        owner: { select: { id: true, name: true, email: true } },
      },
    });
    if (!business) throw new NotFoundException('Business not found');
    if (actor.role !== UserRole.ADMIN && business.ownerId !== actor.id) {
      throw new ForbiddenException('You do not have access to this business');
    }
    return business;
  }

  private assertStoreOwner(actor: AuthUser) {
    if (isAdmin(actor)) return;
    if (actor.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException('Only store owners can manage businesses');
    }
  }

  private businessScope(actor: AuthUser): { ownerId?: string } {
    return isAdmin(actor) ? {} : { ownerId: actor.id };
  }
}
