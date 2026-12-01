import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  SubscriptionPlan,
  SubscriptionStatus,
  SubscriptionTier,
  UserRole,
} from '@prisma/client';

import { AuthUser } from '@app/decorator';
import { CreateBusinessDto, PaginationDto, UpdateBusinessDto } from '@app/dto';
import {
  PrismaService,
  paginatedServiceResponse,
  serviceResponse,
  isAdmin,
} from '@app/service';
import { SubscriptionService } from '../subscriptions/subscription.service';
import { PaystackService } from '../subscriptions/paystack.service';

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionService,
    private readonly paystack: PaystackService,
  ) {}

  async create(actor: AuthUser, data: CreateBusinessDto) {
    this.assertStoreOwner(actor);

    // If a paid plan tier is selected, require and verify payment
    const isPaidTier = data.tier && data.tier !== SubscriptionTier.FREE;
    if (isPaidTier) {
      // Check if user already has an active subscription or trial — skip payment if so
      const existingSub = await this.subscriptions.getSubscription(actor.id);
      const hasActiveSubscription =
        existingSub &&
        (existingSub.status === SubscriptionStatus.ACTIVE ||
          existingSub.status === SubscriptionStatus.TRIALING);

      if (!hasActiveSubscription) {
        if (!data.paymentReference) {
          throw new NotFoundException(
            'Payment reference is required for paid tiers',
          );
        }
        const tx = await this.paystack.verifyTransaction(data.paymentReference);
        if (!tx || tx.status !== 'success') {
          throw new NotFoundException('Payment not verified or failed');
        }
        // Optionally verify the metadata matches
        if (tx.metadata?.planTier !== data.tier) {
          throw new NotFoundException('Payment plan mismatch');
        }
      }
    }

    const business = await this.prisma.$transaction(
      async (tx) => {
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
            ...(data.tier
              ? {
                  subscriptionPlan: mapTierToSubscriptionPlan(data.tier),
                }
              : {}),
          },
        });
      },
      { timeout: 30000 },
    );

    // If a tier was provided, pre-provision it so the first store
    // gets the right trial/subscription when verified.
    if (data.tier) {
      await this.subscriptions.ensurePlan(data.tier).catch(() => undefined);
    }

    return serviceResponse({
      message: 'Business created',
      data: {
        ...business,
        nextStep: 'CREATE_STORE',
        hint: 'Create your first store location; each store receives a unique storeId for staff login.',
      },
    });
  }

  async listMine(actor: AuthUser, query: PaginationDto = {}) {
    this.assertStoreOwner(actor);
    const where = this.businessScope(actor);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [businesses, total] = await Promise.all([
      this.prisma.business.findMany({
        where,
        include: {
          stores: {
            select: {
              id: true,
              storeId: true,
              name: true,
              location: true,
              address: true,
            },
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.business.count({ where }),
    ]);
    return paginatedServiceResponse({
      message: 'Businesses retrieved',
      data: businesses,
      total,
      page,
      limit,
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
        storeId: true,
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

/** Map SubscriptionTier to SubscriptionPlan for the Business model. */
function mapTierToSubscriptionPlan(tier: SubscriptionTier): SubscriptionPlan {
  switch (tier) {
    case SubscriptionTier.PRO:
      return SubscriptionPlan.PRO;
    case SubscriptionTier.ENTERPRISE:
      return SubscriptionPlan.ENTERPRISE;
    case SubscriptionTier.STARTER:
      return SubscriptionPlan.STARTER;
    case SubscriptionTier.FREE:
    default:
      return SubscriptionPlan.BASIC;
  }
}
