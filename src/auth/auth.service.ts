import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { User, UserRole, SubscriptionStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import {
  isValidUniqueSixDigitPin,
  isAdmin,
  MailService,
  paginatedServiceResponse,
  PrismaService,
  serviceResponse,
} from '@app/service';
import {
  ChangePasswordDto,
  DeleteAccountDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterOwnerDto,
  ResetPasswordDto,
  StaffLoginDto,
  StaffRoleLoginDto,
  PaginationDto,
} from '@app/dto';
import { JwtPayload } from '@app/strategy';
import { SubscriptionService } from '../subscriptions/subscription.service';

const ADMIN_LOGIN_ROLES: UserRole[] = [UserRole.ADMIN, UserRole.STORE_OWNER];

const STAFF_ROLE_LOGIN_ROLES: UserRole[] = [
  UserRole.MANAGER,
  UserRole.INVENTORY_MANAGER,
  UserRole.ACCOUNTANT,
];

@Injectable()
export class AuthService {
  private readonly saltRounds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly subscriptions: SubscriptionService,
  ) {
    this.saltRounds = Number(config.get('BCRYPT_SALT_ROUNDS') ?? 10);
  }

  async registerOwner(data: RegisterOwnerDto) {
    const email = data.email?.trim().toLowerCase();
    const phone = data.phone?.trim() || undefined;
    if (!email) {
      throw new BadRequestException('Email is required');
    }

    const existingEmail = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existingEmail)
      throw new ConflictException('An account with that email already exists');

    if (phone) {
      const existingPhone = await this.prisma.user.findUnique({
        where: { phone },
      });
      if (existingPhone)
        throw new ConflictException(
          'An account with that phone number already exists',
        );
    }

    const passwordHash = await bcrypt.hash(data.password, this.saltRounds);
    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        email,
        phone,
        passwordHash,
        role: UserRole.STORE_OWNER,
      },
    });

    return serviceResponse({
      message: 'Registration successful',
      data: await this.issueTokens(user),
    });
  }

  async loginEmail(data: LoginDto) {
    const email = data.email?.trim().toLowerCase();
    if (!email) {
      throw new BadRequestException('Email is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
    });
    if (!user || !user.active)
      throw new UnauthorizedException('Invalid credentials');

    if (!ADMIN_LOGIN_ROLES.includes(user.role)) {
      throw new ForbiddenException(
        'Staff and cashiers must use /auth/staff-login or /auth/cashier-login instead.',
      );
    }

    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    await this.setOnline(user.id, true);

    // Determine active store context: staff use user.storeId, owners use activeStoreId
    let activeStore: {
      id: string;
      storeId: string;
      name: string;
    } | null = null;
    let storeIdForTokens: string | undefined;
    if (user.role === UserRole.STORE_OWNER) {
      const store = await this.prisma.store.findUnique({
        where: { id: user.activeStoreId ?? user.storeId ?? '' },
        select: { id: true, storeId: true, name: true },
      });
      if (store) {
        activeStore = store;
        storeIdForTokens = store.storeId;
      }
    } else {
      storeIdForTokens = user.storeId ?? undefined;
    }

    const tokens = await this.issueTokens(
      user,
      storeIdForTokens,
      activeStore ? activeStore.name : undefined,
    );

    // Send welcome back email (best-effort, never blocks login)
    await this.mail.sendLoginWelcome({
      to: user.email,
      name: user.name,
      role: user.role,
      loginAt: new Date(),
    });

    // Build stores array for store owners
    let stores: Array<{
      id: string;
      storeId: string;
      name: string;
      isActivated: boolean;
    }> = [];
    if (user.role === UserRole.STORE_OWNER) {
      const ownedStores = await this.prisma.store.findMany({
        where: { ownerId: user.id },
        select: {
          id: true,
          storeId: true,
          name: true,
          verifiedAt: true,
        },
        orderBy: { createdAt: 'asc' },
      });
      const activeStoreId = user.activeStoreId ?? user.storeId;
      stores = ownedStores
        .sort((a, b) =>
          a.id === activeStoreId ? -1 : b.id === activeStoreId ? 1 : 0,
        )
        .map((s) => ({
          id: s.storeId,
          storeId: s.storeId,
          name: s.name,
          isActivated: !!s.verifiedAt,
        }));
    }

    const onboarding: any = await this.onboardingStep(user);
    const isObject = (
      v: any,
    ): v is { step: string; planDetails: any; businessId?: string } =>
      v !== null && typeof v === 'object' && !Array.isArray(v);
    const loginData = isObject(onboarding)
      ? {
          onboardingStep: onboarding.step,
          planDetails: onboarding.planDetails,
          ...(onboarding.businessId
            ? { businessId: onboarding.businessId }
            : {}),
        }
      : { onboardingStep: onboarding };

    return serviceResponse({
      message: 'Login successful',
      data: {
        ...tokens,
        ...loginData,
        ...(stores.length > 0 ? { stores } : {}),
      },
    });
  }

  /**
   * Determine the user's onboarding step. When the step is CREATE_BUSINESS,
   * also return the selected plan details so the frontend can pre-fill the
   * business creation form (plan name, description, billing cycle, amount,
   * tier, payment reference, next billing date).
   */
  private async onboardingStep(user: User) {
    if (user.role !== UserRole.STORE_OWNER) return 'COMPLETED';

    const businesses = await this.prisma.business.findMany({
      where: { ownerId: user.id },
      select: { id: true, _count: { select: { stores: true } } },
    });

    const storeCount = businesses.reduce((n, b) => n + b._count.stores, 0);

    // Already created a store → onboarding is complete regardless of billing
    // state (payment/enforcement is a separate concern).
    if (storeCount > 0) return 'COMPLETED';

    const subscription = await this.subscriptions.getSubscription(user.id);
    if (!subscription) return 'SUBSCRIBE';

    // Free trial is active when it hasn't been used yet, or when the trial
    // end date is still in the future. Otherwise the user must pay and verify
    // before moving past SUBSCRIBE.
    const isFreeTrialActive =
      !subscription.freeTrialUsed ||
      (subscription.trialEndsAt && subscription.trialEndsAt > new Date());
    const isPaid = subscription.status === SubscriptionStatus.ACTIVE;

    if (!isFreeTrialActive && !isPaid) return 'SUBSCRIBE';

    if (businesses.length === 0) {
      const plan = subscription.plan as any;
      const billingCycle = subscription.billingCycle;
      const billingAmount =
        billingCycle === 'ANNUAL' && plan?.priceAnnual
          ? Number(plan.priceAnnual)
          : plan?.priceMonthly
            ? Number(plan.priceMonthly)
            : null;
      return {
        step: 'CREATE_BUSINESS',
        planDetails: {
          planName: plan?.name ?? null,
          planDescription: plan?.description ?? null,
          billingCycle,
          billingAmount,
          tier: subscription.tier,
          paymentReference:
            subscription.paystackSubscriptionId ??
            subscription.paystackCustomerId ??
            null,
          nextBillingDate:
            subscription.currentPeriodEnd ?? subscription.trialEndsAt ?? null,
        },
      };
    }

    // Has a business but no store yet → offer to create the first store.
    return { step: 'CREATE_STORE', businessId: businesses[0].id };
  }

  async forgotPassword(data: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!user || !ADMIN_LOGIN_ROLES.includes(user.role)) {
      return serviceResponse({
        message:
          'If an account exists for that email, a reset link can be generated',
        data: {},
      });
    }

    const plainToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(plainToken),
        expiresAt,
      },
    });

    const resetLink = this.buildPasswordResetLink(plainToken);

    return serviceResponse({
      message: 'Password reset link generated',
      data: { resetLink, expiresAt },
    });
  }

  async resetPassword(data: ResetPasswordDto) {
    const hash = this.hashToken(data.token);
    const row = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hash },
    });

    if (!row || row.usedAt || row.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(data.password, this.saltRounds);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: row.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: row.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return serviceResponse({
      message: 'Password updated successfully',
      data: {},
    });
  }

  async loginStaff(data: StaffLoginDto) {
    const store = await this.prisma.store.findFirst({
      where: { OR: [{ id: data.storeId }, { storeId: data.storeId }] },
      select: { id: true, storeId: true, name: true },
    });
    if (!store) throw new UnauthorizedException('Invalid credentials');

    const username = `${store.id}/${data.cashierId}`;
    const user = await this.prisma.user.findFirst({
      where: {
        username,
        storeId: store.id,
        active: true,
        role: UserRole.CASHIER,
      },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    await this.setOnline(user.id, true);
    return serviceResponse({
      message: 'Login successful',
      data: await this.issueTokens(user, store.id, store.name, store.storeId),
    });
  }

  /**
   * Staff login for MANAGER, INVENTORY_MANAGER, and ACCOUNTANT roles.
   * Requires storeId + username + temporary password set when the staff member was added.
   */
  async loginStaffRole(data: StaffRoleLoginDto) {
    const store = await this.prisma.store.findFirst({
      where: { OR: [{ id: data.storeId }, { storeId: data.storeId }] },
      select: { id: true, storeId: true, name: true },
    });
    if (!store) throw new UnauthorizedException('Invalid credentials');

    const user = await this.prisma.user.findFirst({
      where: {
        username: data.username,
        storeId: store.id,
        active: true,
        role: { in: STAFF_ROLE_LOGIN_ROLES },
      },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    await this.setOnline(user.id, true);
    return serviceResponse({
      message: 'Login successful',
      data: await this.issueTokens(user, store.id, store.name, store.storeId),
    });
  }

  async refresh(refreshToken: string) {
    const hash = this.hashToken(refreshToken);
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hash },
    });
    if (!row || row.revokedAt || row.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: row.userId },
    });
    if (!user || !user.active)
      throw new UnauthorizedException('Invalid refresh token');

    await this.prisma.refreshToken.update({
      where: { id: row.id },
      data: { revokedAt: new Date() },
    });
    return serviceResponse({
      message: 'Token refreshed',
      data: await this.issueTokens(user),
    });
  }

  async logout(refreshToken: string) {
    const hash = this.hashToken(refreshToken);
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hash },
    });
    if (row?.userId) await this.setOnline(row.userId, false);

    await this.prisma.refreshToken
      .update({ where: { tokenHash: hash }, data: { revokedAt: new Date() } })
      .catch(() => null);
    return serviceResponse({ message: 'Logged out' });
  }

  async issueTokensForUser(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return this.issueTokens(user);
  }

  async issueTokensForStore(userId: string, storeId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return this.issueTokens(user, storeId);
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        username: true,
        role: true,
        storeId: true,
        activeStoreId: true,
        active: true,
        isOnline: true,
        notifyNewSale: true,
        notifyLowStock: true,
        notifyStaffLogin: true,
        notifyDailySummary: true,
        activeStore: {
          select: {
            id: true,
            storeId: true,
            name: true,
          },
        },
        store: {
          select: {
            id: true,
            storeId: true,
            name: true,
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return serviceResponse({ message: 'Profile retrieved', data: user });
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !ADMIN_LOGIN_ROLES.includes(user.role)) {
      throw new ForbiddenException(
        'Password change is only for admin and store owner accounts',
      );
    }

    const ok = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Current password is incorrect');

    const passwordHash = await bcrypt.hash(dto.newPassword, this.saltRounds);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return serviceResponse({ message: 'Password updated', data: {} });
  }

  async deleteAccount(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== UserRole.STORE_OWNER) {
      throw new ForbiddenException(
        'Account deletion is only available for store owner accounts',
      );
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Current password is incorrect');

    const now = new Date();

    // Cancel subscription
    const sub = await this.prisma.subscription.findUnique({
      where: { userId },
    });
    if (sub) {
      await this.prisma.subscription.update({
        where: { userId },
        data: {
          status: SubscriptionStatus.CANCELED,
          deletedAt: now,
          currentPeriodEnd: now,
          gracePeriodEndsAt: null,
        },
      });
    }

    // Soft-delete all owned businesses
    await this.prisma.business.updateMany({
      where: { ownerId: userId },
      data: { active: false, deletedAt: now },
    });

    // Soft-delete all owned stores
    await this.prisma.store.updateMany({
      where: { ownerId: userId },
      data: { active: false, deletedAt: now },
    });

    // Revoke all refresh tokens
    await this.prisma.refreshToken.updateMany({
      where: { userId },
      data: { revokedAt: now },
    });

    // Soft-delete user: null unique fields so they can re-register later
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        active: false,
        deletedAt: now,
        email: null,
        phone: null,
        username: null,
      },
    });

    return serviceResponse({
      message:
        'Account deleted. Your businesses, stores, and subscription have been deactivated. You can create a new account later with the same email.',
      data: {},
    });
  }

  async listMyStores(userId: string, query: PaginationDto = {}) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (!isAdmin(user) && user.role !== UserRole.STORE_OWNER)
      throw new ForbiddenException('Only store owners can list locations');
    const where = isAdmin(user) ? {} : { ownerId: userId };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [stores, total] = await Promise.all([
      this.prisma.store.findMany({
        where,
        select: {
          id: true,
          storeId: true,
          name: true,
          location: true,
          business: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.store.count({ where }),
    ]);
    return paginatedServiceResponse({
      message: 'Locations retrieved',
      data: stores,
      total,
      page,
      limit,
    });
  }

  async switchStore(userId: string, storeId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (!isAdmin(user) && user.role !== UserRole.STORE_OWNER)
      throw new ForbiddenException('Only store owners can switch locations');
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
    });
    if (!store || (!isAdmin(user) && store.ownerId !== userId))
      throw new NotFoundException('Store not found or not owned by you');

    await this.prisma.user.update({
      where: { id: userId },
      data: { activeStoreId: storeId },
    });

    const tokens = await this.issueTokens(user, storeId);
    return serviceResponse({
      message: 'Location switched',
      data: { store, ...tokens },
    });
  }

  /** Hash staff PIN and mirror to passwordHash for manager dashboard spec. */
  async hashStaffSignInPin(pin: string) {
    if (!isValidUniqueSixDigitPin(pin)) {
      throw new BadRequestException(
        'Sign-in PIN must be 6 digits with no repeated digits',
      );
    }
    const signInPinHash = await bcrypt.hash(pin, this.saltRounds);
    const passwordHash = await bcrypt.hash(pin, this.saltRounds);
    return { signInPinHash, passwordHash };
  }

  private async setOnline(userId: string, isOnline: boolean) {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        isOnline,
        lastLoginAt: isOnline ? new Date() : undefined,
      },
    });
  }

  private async issueTokens(
    user: User,
    storeId?: string,
    storeName?: string,
    publicStoreId?: string,
  ) {
    const secret = this.config.get<string>('JWT_SECRET');
    if (!secret) {
      throw new BadRequestException(
        'Server authentication is not configured (JWT_SECRET missing)',
      );
    }

    const payload: JwtPayload = {
      sub: user.id,
      storeId: storeId ?? user.storeId,
      role: user.role,
      username: user.username,
      email: user.email,
    };

    const accessToken = await this.jwt.signAsync(payload, {
      secret,
      expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN') ?? '1d',
    });

    const refreshToken = crypto.randomBytes(48).toString('hex');
    const days = this.parseExpiryDays(
      this.config.get('JWT_REFRESH_EXPIRES_IN') ?? '30d',
    );
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        storeId: publicStoreId ?? storeId ?? user.storeId,
        storeUuid: storeId ?? user.storeId,
        storeName: storeName ?? null,
        username: user.username,
        isOnline: true,
      },
    };
  }

  private hashToken(token: string) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private buildPasswordResetLink(token: string) {
    const base = (
      this.config.get('APP_URL') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
    const path = this.config.get('PASSWORD_RESET_PATH') ?? '/reset-password';
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    return `${base}${normalizedPath}?token=${token}`;
  }

  private parseExpiryDays(s: string): number {
    const m = /^(\d+)([dhm])$/.exec(s);
    if (!m) return 30;
    const n = Number(m[1]);
    if (m[2] === 'd') return n;
    if (m[2] === 'h') return n / 24;
    if (m[2] === 'm') return n / (24 * 60);
    return 30;
  }
}
