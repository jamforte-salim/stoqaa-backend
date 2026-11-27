import { Injectable, NotFoundException } from '@nestjs/common';
import {
  Prisma,
  SaleStatus,
  SubscriptionPlan,
  UserRole,
} from '@prisma/client';

import { AuthUser } from '@app/decorator';
import {
  AdminBusinessesQueryDto,
  AdminDashboardQueryDto,
  AdminOrdersQueryDto,
  AdminOwnersQueryDto,
  AdminProductsQueryDto,
  AdminStoresQueryDto,
  AdminUpdateBusinessDto,
  BulkCreateStaffDto,
<<<<<<< HEAD
  CreateStaffDto,
  ManagerReportPeriod,
  UpdateAdminProfileDto,
=======
  CreatePlanDto,
  CreateStaffDto,
  ManagerReportPeriod,
  UpdateAdminProfileDto,
  UpdatePlanDto,
>>>>>>> feature-x
  UpdateStoreOwnerDto,
} from '@app/dto';
import { PrismaService, paginatedServiceResponse, serviceResponse } from '@app/service';
import {
  formatTime,
  paymentMethodLabel,
  percentChange,
} from '../manager/manager-report.util';
import { StoreAnalyticsService } from '../reports/store-analytics.service';
import { StoresService } from '../stores/stores.service';
<<<<<<< HEAD
=======
import { SubscriptionService } from '../subscriptions/subscription.service';
>>>>>>> feature-x

const COMPLETED_SALE: SaleStatus[] = [
  SaleStatus.COMPLETED,
  SaleStatus.PARTIALLY_REFUNDED,
];

const STAFF_ROLES: UserRole[] = [
  UserRole.MANAGER,
  UserRole.CASHIER,
  UserRole.INVENTORY_MANAGER,
  UserRole.ACCOUNTANT,
];

const ORDER_STATUS_LABELS: Record<SaleStatus, string> = {
  [SaleStatus.COMPLETED]: 'Completed',
  [SaleStatus.PENDING]: 'Pending',
  [SaleStatus.REFUNDED]: 'Refunded',
  [SaleStatus.PARTIALLY_REFUNDED]: 'Partially refunded',
  [SaleStatus.VOIDED]: 'Cancelled',
};

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analytics: StoreAnalyticsService,
    private readonly stores: StoresService,
<<<<<<< HEAD
  ) {}

=======
    private readonly subscriptions: SubscriptionService,
  ) {}

  // ─── Subscription plans (admin-managed) ─────────────────────────────────────

  listPlans() {
    return this.subscriptions.listPlans();
  }

  createPlan(dto: CreatePlanDto) {
    return this.subscriptions.createPlan(dto);
  }

  updatePlan(id: string, dto: UpdatePlanDto) {
    return this.subscriptions.updatePlan(id, dto);
  }

  deletePlan(id: string) {
    return this.subscriptions.deletePlan(id);
  }

>>>>>>> feature-x
  // ─── Profile ───────────────────────────────────────────────────────────────

  async getProfile(user: AuthUser) {
    const admin = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        lastLoginAt: true,
      },
    });
    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new NotFoundException('Admin not found');
    }
    return serviceResponse({
      message: 'Admin profile',
      data: admin,
    });
  }

  async updateProfile(user: AuthUser, dto: UpdateAdminProfileDto) {
    const admin = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        lastLoginAt: true,
      },
    });
    return serviceResponse({
      message: 'Profile updated',
      data: admin,
    });
  }

  // ─── Dashboard ─────────────────────────────────────────────────────────────

  async platformOverview() {
    const [owners, businesses, locations, staff, products, planGroups] =
      await Promise.all([
        this.prisma.user.count({ where: { role: UserRole.STORE_OWNER } }),
        this.prisma.business.count(),
        this.prisma.store.count(),
        this.prisma.user.count({ where: { role: { in: STAFF_ROLES } } }),
        this.prisma.product.count({ where: { active: true } }),
        this.prisma.business.groupBy({
          by: ['subscriptionPlan'],
          _count: { _all: true },
        }),
      ]);

    const subscriptionBreakdown = Object.fromEntries(
      Object.values(SubscriptionPlan).map((p) => [p, 0]),
    );
    for (const row of planGroups) {
      subscriptionBreakdown[row.subscriptionPlan] = row._count._all;
    }

    return serviceResponse({
      message: 'Platform overview',
      data: {
        owners,
        businesses,
        locations,
        staff,
        products,
        subscriptionBreakdown,
      },
    });
  }

  async getDashboard(query: AdminDashboardQueryDto) {
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    const end = new Date();

    const allStoreIds = (
      await this.prisma.store.findMany({ select: { id: true } })
    ).map((s) => s.id);

    const [current, previous, salesTrend, recentSales, statusGroups] =
      await Promise.all([
        this.aggregateSales(allStoreIds, range.start, end),
        this.aggregateSales(
          allStoreIds,
          range.previousStart,
          range.previousEnd,
        ),
        this.analytics.buildSalesTrendForStores(allStoreIds, period),
        this.prisma.sale.findMany({
          where: {
            createdAt: { gte: range.start, lte: end },
          },
          include: {
            user: { select: { name: true } },
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 8,
        }),
        this.prisma.sale.groupBy({
          by: ['status'],
          where: { createdAt: { gte: range.start, lte: end } },
          _count: { _all: true },
        }),
      ]);

    const [ownerCount] = await Promise.all([
      this.prisma.user.count({
        where: { role: UserRole.STORE_OWNER, active: true },
      }),
    ]);

    return serviceResponse({
      message: 'Admin dashboard',
      data: {
        period,
        periodLabel: range.label,
        totalSales: {
          value: current.revenue,
          changePercent: percentChange(current.revenue, previous.revenue),
        },
        totalOrders: {
          value: current.transactions,
          changePercent: percentChange(
            current.transactions,
            previous.transactions,
          ),
        },
        totalCustomers: ownerCount,
        salesTrend,
        orderStatusBreakdown: statusGroups.map((g) => ({
          status: g.status,
          label: ORDER_STATUS_LABELS[g.status] ?? g.status,
          count: g._count._all,
        })),
        recentOrders: recentSales.map((s) => ({
          id: s.id,
          receiptNumber: s.receiptNumber,
          totalAmount: Number(s.totalAmount),
          itemCount: s._count.items,
          cashierName: s.user.name,
          time: formatTime(s.createdAt),
          soldAt: s.createdAt,
        })),
      },
    });
  }

  // ─── Store owners (users) ──────────────────────────────────────────────────

  async listOwners(query: AdminOwnersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.UserWhereInput = {
      role: UserRole.STORE_OWNER,
      ...(query.active !== undefined ? { active: query.active } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          active: true,
          lastLoginAt: true,
          createdAt: true,
          _count: { select: { businesses: true, ownedStores: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    const items = rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      active: u.active,
      businessCount: u._count.businesses,
      storeCount: u._count.ownedStores,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
    }));

    return paginatedServiceResponse({
      message: 'Store owners retrieved',
      data: items,
      total,
      page,
      limit,
    });
  }

<<<<<<< HEAD
  async getOwner(id: number) {
=======
  async getOwner(id: string) {
>>>>>>> feature-x
    const owner = await this.prisma.user.findFirst({
      where: { id, role: UserRole.STORE_OWNER },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        active: true,
        lastLoginAt: true,
        createdAt: true,
        businesses: {
          select: {
            id: true,
            name: true,
            category: true,
            subscriptionPlan: true,
            _count: { select: { stores: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        _count: { select: { businesses: true, ownedStores: true } },
      },
    });
    if (!owner) throw new NotFoundException('Store owner not found');

    return serviceResponse({
      message: 'Store owner retrieved',
      data: {
        id: owner.id,
        name: owner.name,
        email: owner.email,
        phone: owner.phone,
        role: owner.role,
        active: owner.active,
        businessCount: owner._count.businesses,
        storeCount: owner._count.ownedStores,
        lastLoginAt: owner.lastLoginAt,
        createdAt: owner.createdAt,
        businesses: owner.businesses.map((b) => ({
          id: b.id,
          name: b.name,
          category: b.category,
          subscriptionPlan: b.subscriptionPlan,
          storeCount: b._count.stores,
        })),
      },
    });
  }

<<<<<<< HEAD
  async updateOwner(id: number, dto: UpdateStoreOwnerDto) {
=======
  async updateOwner(id: string, dto: UpdateStoreOwnerDto) {
>>>>>>> feature-x
    const existing = await this.prisma.user.findFirst({
      where: { id, role: UserRole.STORE_OWNER },
    });
    if (!existing) throw new NotFoundException('Store owner not found');

    const owner = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        active: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    return serviceResponse({
      message: 'Store owner updated',
      data: owner,
    });
  }

  // ─── Businesses ──────────────────────────────────────────────────────────────

  async listBusinesses(query: AdminBusinessesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.BusinessWhereInput = {
      ...(query.subscriptionPlan
        ? { subscriptionPlan: query.subscriptionPlan }
        : {}),
      ...(search
        ? { name: { contains: search, mode: 'insensitive' } }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.business.findMany({
        where,
        include: {
          owner: { select: { id: true, name: true } },
          _count: { select: { stores: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.business.count({ where }),
    ]);

    const items = rows.map((b) => ({
      id: b.id,
      name: b.name,
      category: b.category,
      subscriptionPlan: b.subscriptionPlan,
      ownerName: b.owner.name,
      ownerId: b.owner.id,
      storeCount: b._count.stores,
      currency: b.currency,
      createdAt: b.createdAt,
    }));

    return paginatedServiceResponse({
      message: 'Businesses retrieved',
      data: items,
      total,
      page,
      limit,
    });
  }

  async listAllBusinesses(query: AdminBusinessesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.BusinessWhereInput = {
      ...(query.subscriptionPlan
        ? { subscriptionPlan: query.subscriptionPlan }
        : {}),
      ...(search
        ? { name: { contains: search, mode: 'insensitive' } }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.business.findMany({
        where,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              active: true,
            },
          },
          stores: {
            select: {
              id: true,
              organizationId: true,
              name: true,
              location: true,
              address: true,
              active: true,
              createdAt: true,
              _count: { select: { users: true, products: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
          _count: { select: { stores: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.business.count({ where }),
    ]);

    const items = rows.map((b) => ({
      id: b.id,
      name: b.name,
      category: b.category,
      subscriptionPlan: b.subscriptionPlan,
      currency: b.currency,
      address: b.address,
      phone: b.phone,
      email: b.email,
      ownerId: b.ownerId,
      owner: b.owner,
      storeCount: b._count.stores,
      stores: b.stores.map((s) => ({
        id: s.id,
        organizationId: s.organizationId,
        name: s.name,
        location: s.location,
        address: s.address,
        active: s.active,
        createdAt: s.createdAt,
        staffCount: s._count.users,
        productCount: s._count.products,
      })),
      createdAt: b.createdAt,
    }));

    return paginatedServiceResponse({
      message: 'All businesses retrieved',
      data: items,
      total,
      page,
      limit,
    });
  }

  async addStoreStaff(
    actor: AuthUser,
    organizationId: string,
    dto: CreateStaffDto,
  ) {
    return this.stores.addMember(actor, organizationId, dto);
  }

  async addStoreStaffBulk(
    actor: AuthUser,
    organizationId: string,
    dto: BulkCreateStaffDto,
  ) {
    return this.stores.createTeam(actor, organizationId, dto);
  }

<<<<<<< HEAD
  async getBusiness(actor: AuthUser, id: number) {
=======
  async getBusiness(actor: AuthUser, id: string) {
>>>>>>> feature-x
    const business = await this.prisma.business.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            active: true,
            isOnline: true,
            lastLoginAt: true,
            createdAt: true,
            activeStore: {
              select: {
                id: true,
                organizationId: true,
                name: true,
                location: true,
              },
            },
          },
        },
        stores: {
          include: {
            settings: true,
            users: {
              where: { role: { in: STAFF_ROLES } },
              select: {
                id: true,
                name: true,
                username: true,
                role: true,
                email: true,
                phone: true,
                active: true,
                isOnline: true,
                lastLoginAt: true,
                createdAt: true,
                signInPinHash: true,
              },
              orderBy: { name: 'asc' },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!business) throw new NotFoundException('Business not found');

    const stores = business.stores.map(({ users, ...store }) => ({
      ...store,
      staffCount: users.length,
      staff: users.map((member) => ({
        id: member.id,
        name: member.name,
        username: member.username,
        role: member.role,
        email: member.email,
        phone: member.phone,
        active: member.active,
        isOnline: member.isOnline,
        lastLoginAt: member.lastLoginAt,
        createdAt: member.createdAt,
        signInPinConfigured: Boolean(member.signInPinHash),
        storeId: store.id,
        organizationId: store.organizationId,
        storeName: store.name,
        storeLocation: store.location,
      })),
    }));

    const staff = stores.flatMap((store) => store.staff);

    const {
      stores: _stores,
      owner,
      ...businessFields
    } = business;

    return serviceResponse({
      message: 'Business retrieved with owner and staff',
      data: {
        ...businessFields,
        owner,
        storeCount: stores.length,
        staffCount: staff.length,
        staff,
        stores,
      },
    });
  }

<<<<<<< HEAD
  async updateBusiness(id: number, dto: AdminUpdateBusinessDto) {
=======
  async updateBusiness(id: string, dto: AdminUpdateBusinessDto) {
>>>>>>> feature-x
    const business = await this.prisma.business.findUnique({ where: { id } });
    if (!business) throw new NotFoundException('Business not found');

    const data: Prisma.BusinessUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.subscriptionPlan !== undefined) {
      data.subscriptionPlan = dto.subscriptionPlan;
    }
    if (dto.subscriptionRenewsAt !== undefined) {
      data.subscriptionRenewsAt = new Date(dto.subscriptionRenewsAt);
    }

    const updated = await this.prisma.business.update({
      where: { id },
      data,
    });

    return serviceResponse({
      message: 'Business updated',
      data: updated,
    });
  }

  // ─── Stores ────────────────────────────────────────────────────────────────

  async listStores(query: AdminStoresQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.StoreWhereInput = {
      ...(query.businessId ? { businessId: query.businessId } : {}),
      ...(query.active !== undefined ? { active: query.active } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { organizationId: { contains: search, mode: 'insensitive' } },
              { location: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.store.findMany({
        where,
        include: {
          business: { select: { name: true } },
          owner: { select: { name: true } },
          _count: {
            select: {
              users: {
                where: {
                  role: { notIn: [UserRole.STORE_OWNER, UserRole.ADMIN] },
                },
              },
              products: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.store.count({ where }),
    ]);

    const items = rows.map((s) => ({
      id: s.id,
      organizationId: s.organizationId,
      name: s.name,
      location: s.location,
      active: s.active,
      businessId: s.businessId,
      businessName: s.business.name,
      ownerName: s.owner?.name ?? '—',
      staffCount: s._count.users,
      productCount: s._count.products,
    }));

    return paginatedServiceResponse({
      message: 'Stores retrieved',
      data: items,
      total,
      page,
      limit,
    });
  }

  // ─── Orders ────────────────────────────────────────────────────────────────

  async listOrders(query: AdminOrdersQueryDto) {
    const storeIds = await this.resolveStoreIds(query);
    const range = this.resolveDateRange(query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const result = await this.analytics.listTransactionsForStores(
      storeIds,
      range.start,
      range.end,
      page,
      limit,
      {
        status: query.status,
        paymentMethod: query.paymentMethod,
        q: query.q,
      },
    );

    return paginatedServiceResponse({
      message: 'Orders retrieved',
      data: result.items,
      total: result.total,
      page,
      limit,
      metadata: { periodLabel: range.label },
    });
  }

<<<<<<< HEAD
  async getOrder(id: number) {
=======
  async getOrder(id: string) {
>>>>>>> feature-x
    const sale = await this.prisma.sale.findUnique({
      where: { id },
      include: {
        items: true,
        user: { select: { id: true, name: true, role: true } },
        store: {
          select: {
            id: true,
            name: true,
            organizationId: true,
            business: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!sale) throw new NotFoundException('Order not found');

    return serviceResponse({
      message: 'Order retrieved',
      data: {
        ...sale,
        subtotal: Number(sale.subtotal),
        discountAmount: Number(sale.discountAmount),
        taxAmount: Number(sale.taxAmount),
        totalAmount: Number(sale.totalAmount),
        amountTendered: sale.amountTendered
          ? Number(sale.amountTendered)
          : null,
        changeToReturn: sale.changeToReturn
          ? Number(sale.changeToReturn)
          : null,
        items: sale.items.map((i) => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          totalPrice: Number(i.totalPrice),
        })),
        paymentMethodLabel: paymentMethodLabel(sale.paymentMethod),
      },
    });
  }

  // ─── Products ──────────────────────────────────────────────────────────────

  async listProducts(query: AdminProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    let storeId = query.storeId;
    if (query.organizationId) {
      const store = await this.prisma.store.findUnique({
        where: { organizationId: query.organizationId },
        select: { id: true },
      });
      if (!store) {
        return paginatedServiceResponse({
          message: 'Products retrieved',
          data: [],
          total: 0,
          page,
          limit,
        });
      }
      storeId = store.id;
    }

    if (query.lowStock) {
      const inventories = await this.prisma.inventory.findMany({
        where: {
          ...(storeId ? { storeId } : {}),
          product: { active: true },
        },
        include: {
          product: true,
          store: { select: { name: true, organizationId: true } },
        },
        orderBy: { quantity: 'asc' },
      });

      const filtered = inventories
        .filter(
          (r) =>
            r.quantity <= 0 || r.quantity <= r.product.lowStockThreshold,
        )
        .filter((r) => {
          if (!search) return true;
          const q = search.toLowerCase();
          return (
            r.product.name.toLowerCase().includes(q) ||
            r.product.barcode?.toLowerCase().includes(q)
          );
        });

      const total = filtered.length;
      const slice = filtered.slice(skip, skip + limit);
      const items = slice.map((r) =>
        this.mapProductRow({
          ...r.product,
          inventory: { quantity: r.quantity },
          store: r.store,
        }),
      );

      return paginatedServiceResponse({
        message: 'Products retrieved',
        data: items,
        total,
        page,
        limit,
      });
    }

    const where: Prisma.ProductWhereInput = {
      ...(storeId ? { storeId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { barcode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: {
          inventory: true,
          store: { select: { name: true, organizationId: true } },
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    const items = rows.map((p) => this.mapProductRow(p));
    return paginatedServiceResponse({
      message: 'Products retrieved',
      data: items,
      total,
      page,
      limit,
    });
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private mapProductRow(
    p: {
<<<<<<< HEAD
      id: number;
=======
      id: string;
>>>>>>> feature-x
      name: string;
      barcode: string | null;
      sellingPrice: Prisma.Decimal;
      active: boolean;
      lowStockThreshold: number;
      inventory: { quantity: number } | null;
      store: { name: string; organizationId: string };
    },
  ) {
    const stock = p.inventory?.quantity ?? 0;
    const stockStatus =
      stock <= 0 ? 'Out of Stock' : stock <= p.lowStockThreshold ? 'Low Stock' : 'In Stock';
    return {
      id: p.id,
      name: p.name,
      barcode: p.barcode,
      sellingPrice: Number(p.sellingPrice),
      stock,
      active: p.active,
      stockStatus,
      storeName: p.store.name,
      organizationId: p.store.organizationId,
    };
  }

  private async resolveStoreIds(query: {
<<<<<<< HEAD
    businessId?: number;
    organizationId?: string;
  }): Promise<number[]> {
=======
    businessId?: string;
    organizationId?: string;
  }): Promise<string[]> {
>>>>>>> feature-x
    if (query.organizationId) {
      const store = await this.prisma.store.findUnique({
        where: { organizationId: query.organizationId },
        select: { id: true },
      });
      return store ? [store.id] : [];
    }
    if (query.businessId) {
      const stores = await this.prisma.store.findMany({
        where: { businessId: query.businessId },
        select: { id: true },
      });
      return stores.map((s) => s.id);
    }
    const all = await this.prisma.store.findMany({ select: { id: true } });
    return all.map((s) => s.id);
  }

  private resolveDateRange(query: {
    period?: ManagerReportPeriod;
    from?: string;
    to?: string;
  }) {
    if (query.from && query.to) {
      const start = new Date(query.from);
      const end = new Date(query.to);
      end.setHours(23, 59, 59, 999);
      return {
        start,
        end,
        label: `${query.from} – ${query.to}`,
      };
    }
    const period = query.period ?? ManagerReportPeriod.TODAY;
    const range = this.analytics.resolvePeriod(period);
    return {
      start: range.start,
      end: new Date(),
      label: range.label,
    };
  }

<<<<<<< HEAD
  private async aggregateSales(storeIds: number[], from: Date, to: Date) {
=======
  private async aggregateSales(storeIds: string[], from: Date, to: Date) {
>>>>>>> feature-x
    if (!storeIds.length) {
      return {
        revenue: 0,
        transactions: 0,
        itemsSold: 0,
        averageOrderValue: 0,
      };
    }
    const where: Prisma.SaleWhereInput = {
      storeId: { in: storeIds },
      status: { in: COMPLETED_SALE },
      createdAt: { gte: from, lte: to },
    };
    const [saleAgg, itemsAgg] = await Promise.all([
      this.prisma.sale.aggregate({
        where,
        _sum: { totalAmount: true },
        _count: { _all: true },
        _avg: { totalAmount: true },
      }),
      this.prisma.saleItem.aggregate({
        where: { sale: where },
        _sum: { quantity: true },
      }),
    ]);
    return {
      revenue: Number(saleAgg._sum.totalAmount ?? 0),
      transactions: saleAgg._count._all,
      itemsSold: Number(itemsAgg._sum.quantity ?? 0),
      averageOrderValue: Number(saleAgg._avg.totalAmount ?? 0),
    };
  }
}
