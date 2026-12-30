import { STAFF_ROLE_LABELS } from '@app/enum';
import { AuthUser } from '@app/decorator';
import {
  BulkCreateStaffDto,
  CreateStaffDto,
  CreateStoreDto,
  PaginationDto,
  UpdateStoreDto,
  VerifyStoreDto,
} from '@app/dto';
import {
  generateOrganizationId,
  generateStaffUsername,
  generateUniqueSixDigitPin,
  isAdmin,
  MailService,
  paginatedServiceResponse,
  PrismaService,
  serviceResponse,
  StaffPolicy,
} from '@app/service';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { UserRole } from '@prisma/client';

import * as bcrypt from 'bcrypt';

import { AuthService } from '../auth/auth.service';
import { BusinessesService } from '../businesses/businesses.service';
import { SubscriptionService } from '../subscriptions/subscription.service';

import { DualWriteService } from './dual-write.service';
import { NeonProvisioningService } from './neon-provisioning.service';
import { StoreDatabaseService } from './store-database.service';

const STORE_VERIFICATION_TTL_HOURS = Number(
  process.env.STORE_VERIFY_CODE_TTL_HOURS ?? 3,
);

@Injectable()
export class StoresService {
  private readonly logger = new Logger(StoresService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly businesses: BusinessesService,
    private readonly mail: MailService,
    private readonly neon: NeonProvisioningService,
    private readonly storeDb: StoreDatabaseService,
    private readonly dual: DualWriteService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  /** Remove sensitive columns (DB credentials, code hashes) before returning a store. */
  private stripStoreSecrets<T extends Record<string, any>>(store: T): T {
    if (!store) return store;
    const {
      neonConnectionString,
      neonDatabaseName,
      verificationCodeHash,
      verificationCodeExpiresAt,
      ...rest
    } = store as any;
    return rest as T;
  }

  async previewOrganizationId(businessId: string, location: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!business) throw new NotFoundException('Business not found');
    let storeId = generateOrganizationId(business.name);
    let attempts = 0;
    while (
      (await this.prisma.store.findUnique({ where: { storeId } })) &&
      attempts < 20
    ) {
      storeId = generateOrganizationId(business.name);
      attempts++;
    }
    return serviceResponse({
      message: 'Organization ID preview',
      data: { storeId },
    });
  }

  async previewStaffUsername(
    storeId: string,
    fullName: string,
    location: string,
  ) {
    const store = await this.prisma.store.findUnique({
      where: { storeId },
      include: { business: { select: { ownerId: true } } },
    });
    if (!store) throw new NotFoundException('Store not found');
    const loc = location || store.location || store.name;
    const username = generateStaffUsername(fullName, loc);
    return serviceResponse({
      message: 'Username preview',
      data: { username, storeId: store.id },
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

    const storeName = data.name;
    let storeId = generateOrganizationId(storeName);
    let attempts = 0;
    while (
      (await this.prisma.store.findUnique({ where: { storeId } })) &&
      attempts < 30
    ) {
      storeId = generateOrganizationId(storeName);
      attempts++;
    }

    const { businessId, ...rest } = data;

    const store = await this.prisma.store.create({
      data: {
        ...rest,
        storeId,
        businessId,
        ownerId: isAdmin(user) ? business.ownerId : user.id,
        settings: { create: { currency: data.currency } },
      },
      include: {
        settings: true,
        business: { select: { id: true, name: true, currency: true } },
      },
    });

    // Generate + email a store activation code (valid for a few hours).
    const verification = await this.issueStoreVerification(store);

    const tokens = await this.auth.issueTokensForStore(user.id, store.id);
    return serviceResponse({
      message:
        'Location created. Verify the code sent by email to activate it.',
      data: {
        store: this.stripStoreSecrets(store),
        ...tokens,
        verificationRequired: true,
        verification: {
          sentTo: verification.sentTo,
          expiresAt: verification.expiresAt,
          ttlHours: verification.ttlHours,
        },
      },
    });
  }

  /**
   * Generate a store activation code, persist its hash + expiry, and email it.
   * Delivery failures never block store creation.
   */
  private async issueStoreVerification(store: {
    id: string;
    name: string;
    businessId: string;
    ownerId: string | null;
  }): Promise<{ sentTo: string | null; expiresAt: Date; ttlHours: number }> {
    const code = generateUniqueSixDigitPin();
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(
      Date.now() + STORE_VERIFICATION_TTL_HOURS * 60 * 60 * 1000,
    );

    await this.prisma.store.update({
      where: { id: store.id },
      data: {
        verificationCodeHash: codeHash,
        verificationCodeExpiresAt: expiresAt,
      },
    });

    const sentTo = await this.resolveVerificationRecipient(store);
    if (sentTo) {
      try {
        await this.mail.sendStoreVerification({
          to: sentTo,
          storeName: store.name,
          code,
          expiresAt,
        });
      } catch (error) {
        this.logger.error(
          `Failed to send store verification email for ${store.id}`,
          error instanceof Error ? error.stack : error,
        );
      }
    } else {
      this.logger.warn(
        `No email available to send verification code for store ${store.id}`,
      );
    }

    return { sentTo, expiresAt, ttlHours: STORE_VERIFICATION_TTL_HOURS };
  }

  private async resolveVerificationRecipient(store: {
    businessId: string;
    ownerId: string | null;
  }): Promise<string | null> {
    const business = await this.prisma.business.findUnique({
      where: { id: store.businessId },
      select: { email: true },
    });
    if (business?.email) return business.email;
    if (!store.ownerId) return null;
    const owner = await this.prisma.user.findUnique({
      where: { id: store.ownerId },
      select: { email: true },
    });
    return owner?.email ?? null;
  }

  /**
   * Verify a store's emailed code and provision its isolated Neon database.
   */
  async verifyStore(actor: AuthUser, dto: VerifyStoreDto) {
    // Accept either the internal store UUID or the human storeId.
    const store = await this.prisma.store.findFirst({
      where: { OR: [{ id: dto.storeId }, { storeId: dto.storeId }] },
      include: { business: { select: { ownerId: true } } },
    });
    if (!store) throw new NotFoundException('Store not found');

    const isOwner =
      isAdmin(actor) ||
      store.ownerId === actor.id ||
      store.business.ownerId === actor.id;
    if (!isOwner) throw new ForbiddenException('You cannot verify this store');

    if (store.verifiedAt) {
      throw new BadRequestException('Store is already verified');
    }
    if (!store.verificationCodeHash || !store.verificationCodeExpiresAt) {
      throw new BadRequestException('No pending verification for this store');
    }
    if (store.verificationCodeExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Verification code has expired');
    }

    const matches = await bcrypt.compare(dto.code, store.verificationCodeHash);
    if (!matches) throw new BadRequestException('Invalid verification code');

    const neonConnectionString = await this.neon.provisionStoreDatabase(
      store.id,
    );
    if (!neonConnectionString) {
      throw new BadRequestException(
        'Store verification failed: Neon database provisioning failed',
      );
    }

    // Create the schema in the store's database and drop cross-DB foreign keys
    // so store-scoped data can be mirrored into it.
    let databaseReady = false;
    try {
      await this.storeDb.provision(store.id, neonConnectionString);
      databaseReady = true;
    } catch (error) {
      this.logger.error(
        `Failed to prepare store database for ${store.id}`,
        error instanceof Error ? error.stack : error,
      );
      throw new BadRequestException(
        'Store verification failed: store database schema sync failed',
      );
    }

    if (!databaseReady) {
      throw new BadRequestException(
        'Store verification failed: store database not ready',
      );
    }

    const updated = await this.prisma.store.update({
      where: { id: store.id },
      data: {
        verifiedAt: new Date(),
        verificationCodeHash: null,
        verificationCodeExpiresAt: null,
        neonConnectionString,
        neonDatabaseName: `store_${store.id
          .replace(/[^a-zA-Z0-9]/g, '')
          .slice(0, 40)
          .toLowerCase()}`,
      },
      include: {
        settings: true,
        business: { select: { id: true, name: true, currency: true } },
      },
    });

    // Send store activation email (best-effort, never blocks verification)
    await this.mail
      .sendStoreActivated({
        to: actor.email,
        storeName: store.name,
        ownerName: actor.email?.split('@')[0] ?? 'Store Owner',
        storeId: store.storeId,
      })
      .catch((error) =>
        this.logger.error(
          `Failed to send store activation email to ${actor.email}`,
          error instanceof Error ? error.stack : error,
        ),
      );

    // Start the user's free trial (14-day Pro by default) on activation.
    await this.subscriptions
      .startTrial(actor.id)
      .catch((error) =>
        this.logger.error(
          `Failed to start trial for user ${actor.id}`,
          error instanceof Error ? error.stack : error,
        ),
      );

    const tokens = await this.auth.issueTokensForStore(actor.id, store.id);
    return serviceResponse({
      message: databaseReady
        ? 'Store activated successfully.'
        : neonConnectionString
          ? 'Store verified. store activation failed; contact support.'
          : 'Store verified. store activation is not configured.',
      data: {
        store: this.stripStoreSecrets(updated),
        ...tokens,
        neonProvisioned: databaseReady,
      },
    });
  }

  /**
   * Re-provision the store's isolated Neon database.
   * Used when Neon provisioning was skipped (e.g. env vars not yet configured).
   * Requires the store to already be verified.
   */
  async reprovisionStoreDatabase(actor: AuthUser, storeId: string) {
    const store = await this.prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { storeId }] },
      include: { business: { select: { ownerId: true } } },
    });
    if (!store) throw new NotFoundException('Store not found');

    const isOwner =
      isAdmin(actor) ||
      store.ownerId === actor.id ||
      store.business.ownerId === actor.id;
    if (!isOwner)
      throw new ForbiddenException('You cannot reprovision this store');

    if (!store.verifiedAt) {
      throw new BadRequestException('Store is not verified yet');
    }

    const neonConnectionString = await this.neon.provisionStoreDatabase(
      store.id,
    );

    let databaseReady = false;
    if (neonConnectionString) {
      try {
        await this.storeDb.provision(store.id, neonConnectionString);
        databaseReady = true;
      } catch (error) {
        this.logger.error(
          `Failed to reprovision store database for ${store.id}`,
          error instanceof Error ? error.stack : error,
        );
      }
    }

    const updated = await this.prisma.store.update({
      where: { id: store.id },
      data: {
        ...(neonConnectionString
          ? {
              neonConnectionString,
              neonDatabaseName: `store_${storeId
                .replace(/[^a-zA-Z0-9]/g, '')
                .slice(0, 40)
                .toLowerCase()}`,
            }
          : {}),
      },
    });

    return serviceResponse({
      message: databaseReady
        ? 'Store database reprovisioned successfully.'
        : neonConnectionString
          ? 'Database reprovisioning failed; contact support.'
          : 'Database provisioning is not configured.',
      data: {
        store: this.stripStoreSecrets(updated),
        neonProvisioned: databaseReady,
      },
    });
  }

  async createWithTeam(user: AuthUser, data: CreateStoreDto) {
    return this.createForOwner(user, data);
  }

  async updateForOwner(user: AuthUser, storeId: string, data: UpdateStoreDto) {
    if (!isAdmin(user) && user.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException('Only store owners can update locations');
    }

    const existing = await this.prisma.store.findUnique({
      where: { storeId },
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

    return serviceResponse({
      message: 'Store updated',
      data: this.stripStoreSecrets(store),
    });
  }

  async findByStoreId(actor: AuthUser, storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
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
      data: {
        ...this.stripStoreSecrets(rest),
        staff: users,
        staffCount: users.length,
      },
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
    return serviceResponse({
      message: 'Location retrieved',
      data: this.stripStoreSecrets(store),
    });
  }

  async addMember(actor: AuthUser, storeId: string, data: CreateStaffDto) {
    const store = await this.requireStoreForStaff(actor, storeId);

    StaffPolicy.assertCanCreate(actor.role as UserRole, data.role);
    await StaffPolicy.assertSingleManagerPerLocation(
      this.prisma,
      store.id,
      data.role,
    );
    await this.subscriptions.assertCanAddSeat(store.id, data.role);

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
      throw new ConflictException(
        'A staff member with this username already exists. Please choose a different username.',
      );
    }

    const member = await this.prisma.user.create({
      data: {
        name,
        username,
        email: data.email,
        role: data.role,
        signInPinHash,
        passwordHash,
        stockPinHash: null,
        storeId: store.storeId,
      },
      select: this.memberSelect(),
    });

    await this.dual.create(store.id, 'user', {
      id: member.id,
      name,
      username,
      email: data.email,
      role: data.role,
      signInPinHash,
      passwordHash,
      storeId: store.id,
    });

    // Send temp password email to non-cashier staff (best-effort, never blocks)
    if (data.email && data.password) {
      await this.mail
        .sendStaffCredentials({
          to: data.email,
          storeName: store.name,
          ownerName: actor.email?.split('@')[0] ?? 'Store Owner',
          staffName: username,
          username,
          password: data.password,
        })
        .catch((error) =>
          this.logger.error(
            `Failed to send staff credentials email to ${data.email}`,
            error instanceof Error ? error.stack : error,
          ),
        );
    }

    return serviceResponse({ message: 'Staff member added', data: member });
  }

  async createTeam(user: AuthUser, storeId: string, dto: BulkCreateStaffDto) {
    if (
      !isAdmin(user) &&
      user.role !== UserRole.STORE_OWNER &&
      user.role !== UserRole.MANAGER
    ) {
      throw new ForbiddenException(
        'Only store owners, managers, or admins can bulk-add staff',
      );
    }
    const store = await this.requireStoreForStaff(user, storeId);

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
      const result = await this.addMember(user, storeId, m);
      created.push(result.data);
    }

    return serviceResponse({ message: 'Staff members added', data: created });
  }

  async getMembers(user: AuthUser, storeId: string, q: PaginationDto) {
    const store = await this.requireStoreForStaff(user, storeId);

    const where = {
      storeId: store.id,
      role: { notIn: [UserRole.STORE_OWNER, UserRole.ADMIN] as UserRole[] },
      ...(q.active !== undefined ? { active: q.active } : {}),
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
      metadata: { storeId },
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

  private async requireStoreForStaff(actor: AuthUser, storeId: string) {
    const store = await this.prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { storeId }] },
      include: { business: { select: { ownerId: true } } },
    });
    if (!store) throw new NotFoundException('Store not found');
    await this.assertStoreAccess(actor, store.id, store.business.ownerId);
    return store;
  }

  private async assertStoreAccess(
    actor: AuthUser,
    storeId: string,
    businessOwnerId: string,
  ) {
    if (actor.role === UserRole.ADMIN) return;
    if (actor.role === UserRole.STORE_OWNER && actor.id === businessOwnerId)
      return;
    if (actor.role === UserRole.MANAGER && actor.storeId === storeId) return;
    throw new ForbiddenException('No access to this store');
  }

  /**
   * Export store data as CSV.
   * Supports products, sales, inventory, expenses, staff, or all.
   */
  async exportStoreData(
    actor: AuthUser,
    storeId: string,
    type:
      | 'products'
      | 'sales'
      | 'inventory'
      | 'expenses'
      | 'staff'
      | 'all' = 'all',
  ): Promise<string> {
    const store = await this.prisma.store.findUnique({
      where: { storeId },
      include: { business: { select: { ownerId: true } } },
    });
    if (!store) throw new NotFoundException('Store not found');
    await this.assertStoreAccess(actor, store.id, store.business.ownerId);

    // Gate: data_export feature (Pro + Enterprise)
    if (
      type === 'all' ||
      type === 'products' ||
      type === 'sales' ||
      type === 'inventory' ||
      type === 'expenses' ||
      type === 'staff'
    ) {
      const canExport = await this.subscriptions.canExportData(store.id);
      if (!canExport) {
        throw new ForbiddenException(
          'Data export is not included in your plan. Upgrade to Pro or Enterprise.',
        );
      }
    }

    const parts: string[] = [];
    const addSection = (title: string, csv: string) => {
      parts.push(`\n# ${title}\n${csv}`);
    };

    if (type === 'all' || type === 'products') {
      const products = await this.prisma.product.findMany({
        where: { storeId: store.id },
        include: { inventory: true },
        orderBy: { name: 'asc' },
      });
      addSection(
        'Products',
        this.objectsToCsv(
          products.map((p) => ({
            id: p.id,
            name: p.name,
            barcode: p.barcode ?? '',
            costPrice: p.costPrice.toString(),
            sellingPrice: p.sellingPrice.toString(),
            lowStockThreshold: p.lowStockThreshold,
            quantity: p.inventory?.quantity ?? 0,
            active: p.active,
            createdAt: p.createdAt.toISOString(),
          })),
        ),
      );
    }

    if (type === 'all' || type === 'sales') {
      const sales = await this.prisma.sale.findMany({
        where: { storeId: store.id },
        include: { items: true, user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      });
      addSection(
        'Sales',
        this.objectsToCsv(
          sales.map((s) => ({
            id: s.id,
            receiptNumber: s.receiptNumber,
            userName: s.user?.name ?? '',
            subtotal: s.subtotal.toString(),
            discountAmount: s.discountAmount.toString(),
            taxAmount: s.taxAmount.toString(),
            totalAmount: s.totalAmount.toString(),
            paymentMethod: s.paymentMethod,
            status: s.status,
            createdAt: s.createdAt.toISOString(),
          })),
        ),
      );
      addSection(
        'Sale Items',
        this.objectsToCsv(
          sales.flatMap((s) =>
            s.items.map((i) => ({
              saleId: s.id,
              receiptNumber: s.receiptNumber,
              productName: i.productName,
              barcode: i.barcode ?? '',
              quantity: i.quantity,
              unitPrice: i.unitPrice.toString(),
              totalPrice: i.totalPrice.toString(),
            })),
          ),
        ),
      );
    }

    if (type === 'all' || type === 'inventory') {
      const inventory = await this.prisma.inventory.findMany({
        where: { storeId: store.id },
        include: { product: { select: { name: true, barcode: true } } },
        orderBy: { product: { name: 'asc' } },
      });
      addSection(
        'Inventory',
        this.objectsToCsv(
          inventory.map((i) => ({
            id: i.id,
            productName: i.product?.name ?? '',
            barcode: i.product?.barcode ?? '',
            quantity: i.quantity,
            updatedAt: i.updatedAt.toISOString(),
          })),
        ),
      );
    }

    if (type === 'all' || type === 'expenses') {
      const expenses = await this.prisma.expense.findMany({
        where: { storeId: store.id },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      });
      addSection(
        'Expenses',
        this.objectsToCsv(
          expenses.map((e) => ({
            id: e.id,
            userName: e.user?.name ?? '',
            amount: e.amount.toString(),
            category: e.category ?? '',
            description: e.description ?? '',
            createdAt: e.createdAt.toISOString(),
          })),
        ),
      );
    }

    if (type === 'all' || type === 'staff') {
      const staff = await this.prisma.user.findMany({
        where: { storeId: store.id },
        select: this.memberSelect(),
        orderBy: { name: 'asc' },
      });
      addSection(
        'Staff',
        this.objectsToCsv(
          staff.map((s) => ({
            id: s.id,
            name: s.name,
            username: s.username,
            role: s.role,
            email: s.email ?? '',
            phone: s.phone ?? '',
            active: s.active,
            isOnline: s.isOnline,
            lastLoginAt: s.lastLoginAt?.toISOString() ?? '',
          })),
        ),
      );
    }

    return parts.join('\n');
  }

  private objectsToCsv<T extends Record<string, any>>(rows: T[]): string {
    if (rows.length === 0) return '';
    const headers = Object.keys(rows[0]);
    const escape = (val: any) => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
      return str;
    };
    return [
      headers.join(','),
      ...rows.map((row) => headers.map((h) => escape(row[h])).join(',')),
    ].join('\n');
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
