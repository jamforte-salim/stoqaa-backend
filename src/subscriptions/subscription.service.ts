import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import {
  BillingCycle,
  Prisma,
  SubscriptionStatus,
  SubscriptionTier,
  UserRole,
} from '@prisma/client';

import {
  CreatePlanDto,
  CreateSubscriptionDto,
  PlanResponseDto,
  SubscriptionPlansQueryDto,
  UpdatePlanDto,
} from '@app/dto';
import { STAFF_ROLE_LABELS } from '@app/enum';
import {
  PrismaService,
  MailService,
  paginatedServiceResponse,
  serviceResponse,
} from '@app/service';
import { PaystackService } from './paystack.service';

const GRACE_PERIOD_DAYS = 7;
const PAYMENT_RETRY_DAYS = 3;

const receiptCustomizationLevel: Record<string, string> = {
  [SubscriptionTier.FREE]: 'basic',
  [SubscriptionTier.STARTER]: 'basic',
  [SubscriptionTier.PRO]: 'custom',
  [SubscriptionTier.ENTERPRISE]: 'full',
};

/**
 * Subscription module: admin-managed plan configuration + per-store
 * subscriptions, plus the single enforcement point for seats and features.
 *
 * Billing is per store. Seat/feature limits are read from the store's Plan
 * config (tier-level, editable by admins without a code deploy).
 *
 * Grace period rules (PRD 3.3):
 *   - When a store downgrades (or payment fails) below current usage, it enters
 *     a 7-day grace period with full functionality and a banner to the Owner.
 *   - After grace: restricted mode — checkout keeps working, but seats over the
 *     new limit are frozen (most-recently-added first), and gated features lock.
 *   - Re-upgrading instantly restores full access with no data loss.
 *
 * Payment failure rules (PRD 3.5):
 *   - Failed renewal → 3-day retry window with in-app + email notice → then
 *     same grace/restricted flow as a downgrade.
 */
@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paystack: PaystackService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  // ---------- Constants ----------

  // ---------- Public/read ----------

  async listPlans(query: SubscriptionPlansQueryDto = {}) {
    const where: Prisma.PlanWhereInput = {
      isActive: true,
      ...(query.tier ? { tier: query.tier } : {}),
    };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [plans, total] = await Promise.all([
      this.prisma.plan.findMany({
        where,
        orderBy: { tier: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.plan.count({ where }),
    ]);
    return paginatedServiceResponse({
      message: 'Plans retrieved',
      data: plans,
      total,
      page,
      limit,
    });
  }

  async getPlan(id: string) {
    return this.prisma.plan.findUnique({ where: { id } });
  }

  // ---------- Subscription lookups ----------

  async getSubscription(userId: string) {
    return this.prisma.subscription.findUnique({
      where: { userId },
      include: { plan: true },
    });
  }

  /** Find a subscription by Paystack subscription code (for webhooks). */
  async getSubscriptionByPaystackCode(paystackSubscriptionId: string) {
    return this.prisma.subscription.findFirst({
      where: { paystackSubscriptionId },
      include: { plan: true },
    });
  }

  async getForStore(userId: string) {
    const sub = await this.getSubscription(userId);
    return serviceResponse({ message: 'Subscription retrieved', data: sub });
  }

  async getSubscriptionStatus(userId: string) {
    const sub = await this.getSubscription(userId);
    if (!sub) {
      return serviceResponse({
        message: 'No subscription found',
        data: { restricted: false, status: null },
      });
    }

    const now = new Date();
    let restricted = false;
    let graceDaysRemaining: number | null = null;

    // Trial expired → fall to RESTRICTED, send trial expiry email (once)
    if (
      sub.status === SubscriptionStatus.TRIALING &&
      sub.trialEndsAt &&
      sub.trialEndsAt.getTime() < now.getTime() &&
      !sub.trialExpiryNoticeSent
    ) {
      await this.prisma.subscription.update({
        where: { userId },
        data: {
          status: SubscriptionStatus.RESTRICTED,
          trialEndsAt: null,
          trialExpiryNoticeSent: true,
        },
      });
      sub.status = SubscriptionStatus.RESTRICTED;
      restricted = true;

      // Send trial expiry email to store owner (best-effort)
      await this.sendTrialExpiryNotice(userId, sub.trialEndsAt);
    }

    // Grace period expired → restricted
    if (
      sub.status === SubscriptionStatus.GRACE_PERIOD &&
      sub.gracePeriodEndsAt &&
      sub.gracePeriodEndsAt.getTime() < now.getTime()
    ) {
      await this.prisma.subscription.update({
        where: { userId },
        data: { status: SubscriptionStatus.RESTRICTED },
      });
      sub.status = SubscriptionStatus.RESTRICTED;
      restricted = true;
    } else if (sub.status === SubscriptionStatus.GRACE_PERIOD) {
      graceDaysRemaining = Math.ceil(
        (sub.gracePeriodEndsAt.getTime() - now.getTime()) /
          (1000 * 60 * 60 * 24),
      );
      restricted = false;
    }

    restricted = restricted || sub.status === SubscriptionStatus.RESTRICTED;

    const trialDaysRemaining = sub.trialEndsAt
      ? Math.max(
          0,
          Math.ceil(
            (sub.trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
          ),
        )
      : null;

    return serviceResponse({
      message: 'Subscription status retrieved',
      data: {
        status: sub.status,
        tier: sub.tier,
        billingCycle: sub.billingCycle,
        currentPeriodEnd: sub.currentPeriodEnd,
        trialEndsAt: sub.trialEndsAt,
        trialDaysRemaining,
        gracePeriodEndsAt: sub.gracePeriodEndsAt,
        graceDaysRemaining,
        restricted,
        subscriptionRequired:
          sub.status === SubscriptionStatus.RESTRICTED ||
          sub.status === SubscriptionStatus.GRACE_PERIOD,
        freeTrialUsed: sub.freeTrialUsed,
        freeTrialStartedAt: sub.freeTrialStartedAt,
        featuresSentence: (sub.plan?.featuresSentence ?? []) as string[],
        features: sub.plan?.features ?? null,
      },
    });
  }

  /**
   * Get the store owner's current subscription with the next billing date.
   * Next billing date = currentPeriodEnd (paid) or trialEndsAt (trialing).
   */
  async getCurrentSubscription(userId: string) {
    const sub = await this.getSubscription(userId);
    if (!sub) {
      return serviceResponse({
        message: 'No subscription found',
        data: null,
      });
    }

    const nextBillingDate = sub.currentPeriodEnd ?? sub.trialEndsAt ?? null;

    return serviceResponse({
      message: 'Current subscription retrieved',
      data: {
        id: sub.id,
        tier: sub.tier,
        billingCycle: sub.billingCycle,
        status: sub.status,
        currentPeriodStart: sub.currentPeriodStart,
        currentPeriodEnd: sub.currentPeriodEnd,
        nextBillingDate,
        trialEndsAt: sub.trialEndsAt,
        gracePeriodEndsAt: sub.gracePeriodEndsAt,
        planId: sub.planId,
        currency: sub.plan?.currency ?? null,
        createdAt: sub.createdAt,
        updatedAt: sub.updatedAt,
      },
    });
  }

  /**
   * Paginated billing history for the store owner's subscription.
   */
  async getBillingHistory(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.billingRecord.findMany({
        where: { userId },
        orderBy: { billedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.billingRecord.count({ where: { userId } }),
    ]);

    return paginatedServiceResponse({
      message: 'Billing history retrieved',
      data: items,
      total,
      page,
      limit,
    });
  }

  // ---------- Admin: plan CRUD ----------

  async createPlan(dto: CreatePlanDto) {
    const existing = await this.prisma.plan.findFirst({
      where: { tier: dto.tier, billingCycle: dto.billingCycle },
    });
    if (existing) {
      throw new ConflictException(
        `A plan for tier ${dto.tier} with billing cycle ${dto.billingCycle} already exists`,
      );
    }

    // Single price field; stored in the matching column based on billing cycle
    const priceMonthly =
      dto.billingCycle === BillingCycle.MONTHLY ? dto.price : null;
    const priceAnnual =
      dto.billingCycle === BillingCycle.ANNUAL ? dto.price : null;

    // Create the plan on Paystack with the correct interval
    let planCode: string | null = null;
    if (this.paystack.enabled && dto.price) {
      const interval = this.mapBillingCycleToInterval(dto.billingCycle);
      const paystackPlanCode = await this.paystack.createPlan({
        name: dto.name,
        amount: Math.round(dto.price * 100), // convert to kobo
        interval,
        description: dto.description,
        currency: dto.currency ?? 'NGN',
      });
      planCode = paystackPlanCode ?? null;
      if (!planCode) {
        this.logger.warn(
          `Paystack plan creation failed for tier ${dto.tier} (${dto.billingCycle}); plan created locally without planCode`,
        );
      }
    }

    const plan = await this.prisma.plan.create({
      data: {
        tier: dto.tier,
        billingCycle: dto.billingCycle,
        name: dto.name,
        description: dto.description,
        priceMonthly,
        priceAnnual,
        currency: dto.currency ?? 'NGN',
        planCode,
        seats: dto.seats as any,
        features: dto.features as any,
        featuresSentence: dto.featuresSentence as any,
        trialDays: dto.trialDays ?? 14,
        isActive: dto.isActive ?? true,
      },
    });
    return serviceResponse({ message: 'Plan created', data: plan });
  }

  async updatePlan(id: string, dto: UpdatePlanDto) {
    const existing = await this.prisma.plan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Plan not found');

    // Sync with Paystack if planCode exists
    if (this.paystack.enabled && existing.planCode && dto.price) {
      await this.paystack
        .updatePlan(existing.planCode, {
          name: dto.name ?? existing.name,
          amount: Math.round(dto.price * 100),
          interval: this.mapBillingCycleToInterval(existing.billingCycle),
          description: dto.description ?? existing.description,
          currency: dto.currency ?? existing.currency,
        })
        .catch((error) => {
          this.logger.warn(
            `Paystack plan update failed for ${existing.planCode}: ${error instanceof Error ? error.message : String(error)}`,
          );
        });
    }

    const plan = await this.prisma.plan.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        priceMonthly:
          existing.billingCycle === BillingCycle.MONTHLY && dto.price
            ? dto.price
            : undefined,
        priceAnnual:
          existing.billingCycle === BillingCycle.ANNUAL && dto.price
            ? dto.price
            : undefined,
        currency: dto.currency,
        seats: dto.seats as any,
        features: dto.features as any,
        featuresSentence: dto.featuresSentence as any,
        trialDays: dto.trialDays,
        isActive: dto.isActive,
      },
    });
    return serviceResponse({ message: 'Plan updated', data: plan });
  }

  async deletePlan(id: string) {
    const existing = await this.prisma.plan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Plan not found');
    await this.prisma.plan.delete({ where: { id } });
    return serviceResponse({ message: 'Plan deleted', data: { id } });
  }

  // ---------- Enforcement (single source of truth) ----------

  /** Resolve a store to its owner's subscription (subscription is per-user/owner). */
  async getSubscriptionForStore(storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: {
        ownerId: true,
        business: { select: { ownerId: true } },
      },
    });
    const ownerId = store?.business.ownerId ?? store?.ownerId;
    if (!ownerId) return null;
    return this.getSubscription(ownerId);
  }

  /** Whether another active seat of `role` may be added to the store. */
  async canAddSeat(storeId: string, role: UserRole): Promise<boolean> {
    return (await this.getSeatLimitMessage(storeId, role)) === null;
  }

  private async getSeatLimitMessage(
    storeId: string,
    role: UserRole,
  ): Promise<string | null> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return null;

    const roleLabel = STAFF_ROLE_LABELS[role]?.label ?? role;
    const roleArticle = /^[aeiou]/i.test(roleLabel) ? 'an' : 'a';
    if (sub.status === SubscriptionStatus.RESTRICTED) {
      return `Your ${sub.plan.name} plan is restricted. Review your subscription or upgrade before adding ${roleArticle} ${roleLabel}.`;
    }

    const seats = (sub.plan.seats ?? {}) as Record<string, number>;
    const limit = seats[role as string];
    if (limit === undefined || limit === null) return null;
    if (limit <= 0) {
      return `Your ${sub.plan.name} plan does not include ${roleLabel} seats. Upgrade your plan to add ${roleArticle} ${roleLabel}.`;
    }

    const active = await this.prisma.user.count({
      where: { storeId, role, active: true },
    });
    if (active >= limit) {
      return `Your ${sub.plan.name} plan includes ${limit} ${roleLabel} seat${limit === 1 ? '' : 's'}, and ${active} ${active === 1 ? 'is' : 'are'} currently in use. Upgrade your plan to add another ${roleLabel}.`;
    }
    return null;
  }

  /** Throws when the seat limit for `role` is reached. */
  async assertCanAddSeat(storeId: string, role: UserRole): Promise<void> {
    const message = await this.getSeatLimitMessage(storeId, role);
    if (message) throw new ForbiddenException(message);
  }

  /** Whether a gated feature is enabled for the store's plan. */
  async canUseFeature(storeId: string, featureKey: string): Promise<boolean> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return true;
    if (sub.status === SubscriptionStatus.RESTRICTED) return false;
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    return Boolean(features[featureKey]);
  }

  /** Numeric/config limit for a feature (e.g. sales_history_months). */
  async getLimit(storeId: string, featureKey: string): Promise<unknown | null> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return null;
    if (sub.status === SubscriptionStatus.RESTRICTED) return null;
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    return features[featureKey] ?? null;
  }

  // ---------- Typed feature enforcement (Starter / Pro / Enterprise) ----------

  /** Sales history retention in months. null = unlimited. */
  async getSalesHistoryMonths(storeId: string): Promise<number | null> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return null;
    if (sub.status === SubscriptionStatus.RESTRICTED) return null;
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    const months = features['sales_history_months'];
    return months === null || months === undefined
      ? null
      : Number(months) || null;
  }

  /** Whether the store may export data (CSV/PDF). */
  async canExportData(storeId: string): Promise<boolean> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return false;
    if (sub.status === SubscriptionStatus.RESTRICTED) return false;
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    return features['data_export'] === true;
  }

  /** Whether the store may use the multi-store dashboard. */
  async canUseMultiStoreDashboard(storeId: string): Promise<boolean> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return false;
    if (sub.status === SubscriptionStatus.RESTRICTED) return false;
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    return features['multi_store_dashboard'] === true;
  }

  /** Inventory adjustment level: "basic" | "full" | "full+custom". */
  async getInventoryAdjustmentLevel(storeId: string): Promise<string> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return 'basic';
    if (sub.status === SubscriptionStatus.RESTRICTED) return 'basic';
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    return (features['inventory_adjustment'] as string) ?? 'basic';
  }

  /** Reports level: "basic" | "full" | "full+scheduled". */
  async getReportsLevel(storeId: string): Promise<string> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return 'basic';
    if (sub.status === SubscriptionStatus.RESTRICTED) return 'basic';
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    return (features['reports'] as string) ?? 'basic';
  }

  /** Roles allowed to add/edit products for this store's plan. */
  async getAllowedProductRoles(storeId: string): Promise<string[]> {
    const sub = await this.getSubscriptionForStore(storeId);
    if (!sub) return [UserRole.ADMIN, UserRole.MANAGER];
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    const roles = features['allowed_product_roles'] as string[] | undefined;
    return roles ?? [UserRole.ADMIN, UserRole.MANAGER];
  }

  /** Throws if the store cannot export data. */
  async assertCanExportData(storeId: string): Promise<void> {
    const ok = await this.canExportData(storeId);
    if (!ok) {
      throw new ForbiddenException(
        'Data export is not included in your plan. Upgrade to Pro or Enterprise.',
      );
    }
  }

  /** Throws if the store cannot use multi-store dashboard. */
  async assertCanUseMultiStoreDashboard(storeId: string): Promise<void> {
    const ok = await this.canUseMultiStoreDashboard(storeId);
    if (!ok) {
      throw new ForbiddenException(
        'Multi-store dashboard is only available on the Enterprise plan.',
      );
    }
  }

  /** Throws if the role is not allowed to add/edit products on this plan. */
  async assertCanManageProducts(storeId: string, role: string): Promise<void> {
    const allowed = await this.getAllowedProductRoles(storeId);
    const ownerInheritsManagerAccess =
      role === UserRole.STORE_OWNER && allowed.includes(UserRole.MANAGER);
    if (!allowed.includes(role) && !ownerInheritsManagerAccess) {
      throw new ForbiddenException(
        `${role} cannot add/edit products on the current plan.`,
      );
    }
  }

  // ---------- Trial provisioning ----------

  /**
   * Start (or restart) a user's free trial on the given tier's plan.
   * Creates a default plan if the tier has not been configured by an admin.
   * Checks freeTrialUsed so a user cannot get another free trial.
   */
  async startTrial(
    userId: string,
    tier: SubscriptionTier = SubscriptionTier.PRO,
  ): Promise<void> {
    const existing = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { freeTrialUsed: true, status: true, tier: true },
    });
    if (existing?.freeTrialUsed) {
      throw new ForbiddenException(
        'Free trial has already been used for this user.',
      );
    }

    const plan = await this.ensurePlan(tier, BillingCycle.MONTHLY);
    const now = new Date();
    const trialEndsAt = new Date(
      now.getTime() + (plan.trialDays ?? 14) * 24 * 60 * 60 * 1000,
    );

    await this.prisma.subscription.upsert({
      where: { userId },
      update: {
        planId: plan.id,
        tier: plan.tier,
        status: SubscriptionStatus.TRIALING,
        trialEndsAt,
        freeTrialUsed: true,
        freeTrialStartedAt: now,
      },
      create: {
        userId,
        planId: plan.id,
        tier: plan.tier,
        status: SubscriptionStatus.TRIALING,
        trialEndsAt,
        freeTrialUsed: true,
        freeTrialStartedAt: now,
      },
    });
  }

  /**
   * Create a subscription for a store.
   *
   * If freeTrial=true: starts a free trial using the plan's trialDays.
   *   - No Paystack customer or subscription is created.
   *   - Can only be used once per store (freeTrialUsed flag).
   *   - When the trial ends, status → RESTRICTED and owner gets a "subscribe to continue" email.
   *
   * If freeTrial=false (paid): creates Paystack customer + subscription,
   *   then the frontend initializes a separate transaction for card payment.
   */
  async createSubscription(
    userId: string,
    ownerEmail: string,
    dto: CreateSubscriptionDto,
  ) {
    const plan = await this.prisma.plan.findUnique({
      where: { id: dto.planId },
    });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    // Default freeTrial to true when not specified
    const freeTrial = dto.freeTrial ?? true;

    // If trialDays is 0, free trial is not available for this plan
    if (freeTrial && plan.trialDays === 0) {
      throw new ForbiddenException(
        'Free trial is not available for this plan. Please subscribe to a paid plan.',
      );
    }
    if (!plan?.planCode && !freeTrial) {
      throw new NotFoundException(
        'Plan has no Paystack planCode. Please configure the plan first.',
      );
    }

    // Check existing subscription
    const existing = await this.prisma.subscription.findUnique({
      where: { userId: userId },
      include: { plan: true },
    });

    if (freeTrial) {
      // ---------- Free trial path (no Paystack) ----------
      if (existing?.freeTrialUsed) {
        throw new ForbiddenException(
          'Free trial has already been used. Please subscribe to a paid plan.',
        );
      }
      if (existing?.status === SubscriptionStatus.ACTIVE) {
        throw new ForbiddenException(
          'Store already has an active paid subscription.',
        );
      }

      const now = new Date();
      const trialDays = plan.trialDays ?? 14;
      const trialEndsAt = new Date(
        now.getTime() + trialDays * 24 * 60 * 60 * 1000,
      );

      const updated = await this.prisma.subscription.upsert({
        where: { userId: userId },
        update: {
          planId: plan.id,
          tier: plan.tier,
          billingCycle: plan.billingCycle,
          status: SubscriptionStatus.TRIALING,
          trialEndsAt,
          freeTrialUsed: true,
          freeTrialStartedAt: now,
          paystackCustomerId: null,
          paystackSubscriptionId: null,
          currentPeriodStart: null,
          currentPeriodEnd: null,
        },
        create: {
          userId: userId,
          planId: plan.id,
          tier: plan.tier,
          billingCycle: plan.billingCycle,
          status: SubscriptionStatus.TRIALING,
          trialEndsAt,
          freeTrialUsed: true,
          freeTrialStartedAt: now,
        },
        include: { plan: true },
      });

      return serviceResponse({
        message: `Free trial started (${trialDays} days). No payment required.`,
        data: {
          id: updated.id,
          tier: updated.tier,
          billingCycle: updated.billingCycle,
          status: updated.status,
          trialEndsAt: updated.trialEndsAt,
          freeTrial: true,
          freeTrialUsed: updated.freeTrialUsed,
          planId: plan.id,
          paystackCustomerId: null,
          paystackSubscriptionId: null,
        },
      });
    }

    // ---------- Paid path (Paystack customer + subscription) ----------
    const billingCycle = plan.billingCycle;
    const amount =
      billingCycle === BillingCycle.ANNUAL && plan.priceAnnual
        ? plan.priceAnnual
        : plan.priceMonthly;
    if (!amount) {
      throw new NotFoundException('Pricing not configured for this plan');
    }

    // Create Paystack customer
    const customerCode = await this.paystack.createCustomer({
      email: ownerEmail,
    });
    if (!customerCode) {
      throw new InternalServerErrorException(
        'Failed to create Paystack customer',
      );
    }

    // Try to create Paystack subscription (may fail without card authorization;
    // the frontend then calls /payments/initialize and the webhook activates)
    let paystackSub: any = null;
    let paystackSubscriptionId: string | null = null;
    let status: SubscriptionStatus = SubscriptionStatus.PENDING;
    let currentPeriodStart: Date | null = null;
    let currentPeriodEnd: Date | null = null;

    try {
      paystackSub = await this.paystack.createSubscription({
        customer: customerCode,
        plan: plan.planCode,
      });
      if (paystackSub) {
        paystackSubscriptionId = paystackSub.subscription_code;
        status = SubscriptionStatus.ACTIVE;
        const now = new Date();
        currentPeriodStart = now;
        currentPeriodEnd = this.addBillingPeriod(now, billingCycle);
      }
    } catch (error) {
      this.logger.warn(
        `Paystack subscription creation failed for user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.subscription.upsert({
      where: { userId: userId },
      update: {
        paystackCustomerId: customerCode,
        paystackSubscriptionId,
        planId: plan.id,
        tier: plan.tier,
        billingCycle,
        status,
        currentPeriodStart,
        currentPeriodEnd,
      },
      create: {
        userId: userId,
        planId: plan.id,
        tier: plan.tier,
        billingCycle,
        status,
        paystackCustomerId: customerCode,
        paystackSubscriptionId,
        currentPeriodStart,
        currentPeriodEnd,
      },
      include: { plan: true },
    });

    return serviceResponse({
      message: paystackSub
        ? 'Subscription created successfully'
        : 'Subscription created. Complete payment to activate.',
      data: {
        id: updated.id,
        tier: updated.tier,
        billingCycle: updated.billingCycle,
        status: updated.status,
        paystackCustomerId: updated.paystackCustomerId,
        paystackSubscriptionId: updated.paystackSubscriptionId,
        currentPeriodStart: updated.currentPeriodStart,
        currentPeriodEnd: updated.currentPeriodEnd,
        subscriptionCode: paystackSub?.subscription_code ?? null,
        nextPaymentDate: paystackSub?.next_payment_date ?? null,
        planId: plan.id,
        amount: Number(amount),
        requiresPayment: !paystackSub,
      },
    });
  }

  private mapBillingCycleToInterval(
    cycle: BillingCycle,
  ): 'monthly' | 'quarterly' | 'annually' {
    switch (cycle) {
      case BillingCycle.ANNUAL:
        return 'annually';
      case BillingCycle.QUARTERLY:
        return 'quarterly';
      case BillingCycle.MONTHLY:
      default:
        return 'monthly';
    }
  }

  /**
   * Update a subscription record from a Paystack webhook event.
   * Matches by paystackSubscriptionId (subscription code).
   */
  async updateFromPaystackWebhook(
    paystackSubscriptionId: string,
    updates: Partial<{
      status: SubscriptionStatus;
      paystackCustomerId: string;
      paystackSubscriptionId: string;
    }>,
  ) {
    const sub = await this.prisma.subscription.findFirst({
      where: { paystackSubscriptionId },
    });
    if (!sub) {
      this.logger.warn(
        `No local subscription found for Paystack ID ${paystackSubscriptionId}`,
      );
      return null;
    }

    return this.prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status: updates.status ?? sub.status,
        paystackCustomerId:
          updates.paystackCustomerId ?? sub.paystackCustomerId,
        paystackSubscriptionId:
          updates.paystackSubscriptionId ?? sub.paystackSubscriptionId,
      },
      include: { plan: true },
    });
  }

  /**
   * Activate a local subscription from a Paystack charge.success webhook.
   * Matches by storeId + planCode (since the transaction was initialized with
   * a plan code, Paystack creates the subscription on the Paystack side;
   * we only need to mark the local Subscription record active).
   */
  async activateSubscriptionFromPaystackCharge(params: {
    userId: string;
    planCode?: string;
    planId?: string;
    customerCode: string;
    subscriptionCode?: string;
    status?: SubscriptionStatus;
  }) {
    let plan: any = null;
    if (params.planId) {
      plan = await this.prisma.plan.findUnique({
        where: { id: params.planId },
      });
    } else if (params.planCode) {
      plan = await this.prisma.plan.findFirst({
        where: { planCode: params.planCode },
      });
    }
    if (!plan) {
      this.logger.warn(
        `No plan found for Paystack charge (planId=${params.planId}, planCode=${params.planCode})`,
      );
      return null;
    }

    const sub = await this.prisma.subscription.findFirst({
      where: { userId: params.userId, planId: plan.id },
    });
    if (!sub) {
      this.logger.warn(
        `No local subscription found for user ${params.userId} and plan ${plan.id}`,
      );
      return null;
    }

    return this.prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status: params.status ?? SubscriptionStatus.ACTIVE,
        paystackCustomerId: params.customerCode,
        paystackSubscriptionId:
          params.subscriptionCode ?? sub.paystackSubscriptionId,
        tier: plan.tier,
      },
      include: { plan: true },
    });
  }

  mapPaystackStatusToInternal(status: string): SubscriptionStatus {
    switch (status?.toLowerCase()) {
      case 'active':
        return SubscriptionStatus.ACTIVE;
      case 'non-renewing':
        return SubscriptionStatus.ACTIVE;
      case 'attention':
        return SubscriptionStatus.GRACE_PERIOD;
      case 'completed':
        return SubscriptionStatus.CANCELED;
      case 'cancelled':
        return SubscriptionStatus.CANCELED;
      default:
        return SubscriptionStatus.RESTRICTED;
    }
  }

  /** Ensure a plan exists for the tier + billing cycle; create a default one if missing. */
  async ensurePlan(
    tier: SubscriptionTier,
    billingCycle: BillingCycle = BillingCycle.MONTHLY,
  ) {
    const level = receiptCustomizationLevel[tier] ?? 'basic';
    const existing = await this.prisma.plan.findFirst({
      where: { tier, billingCycle },
    });
    if (existing) {
      const current = (existing.features ?? {}) as Record<string, unknown>;
      if (current['receipt_customization'] == null) {
        // Backfill the default branding level without clobbering admin config.
        return this.prisma.plan.update({
          where: { id: existing.id },
          data: {
            features: { ...current, receipt_customization: level } as any,
          },
        });
      }
      return existing;
    }
    return this.prisma.plan.create({
      data: {
        tier,
        billingCycle,
        name: `${tier.charAt(0) + tier.slice(1).toLowerCase()} ${billingCycle}`,
        seats: {} as any,
        features: { receipt_customization: level } as any,
        trialDays: 14,
      },
    });
  }

  // ---------- Upgrade / Downgrade / Cancel (Owner-only) ----------

  /**
   * Change a store's subscription tier and/or billing cycle.
   * Upgrade takes effect immediately. Downgrade takes effect at end of current
   * billing period; if current usage exceeds new tier limits, a grace period
   * is started instead.
   */
  async changeSubscription(
    userId: string,
    tier: SubscriptionTier,
    billingCycle: BillingCycle,
  ) {
    const sub = await this.getSubscription(userId);
    if (!sub) throw new NotFoundException('No subscription found for user');

    const plan = await this.ensurePlan(tier, billingCycle);
    const now = new Date();

    // Determine if current usage exceeds new tier limits
    const overLimit = await this.checkOverLimit(userId, plan);

    let status: SubscriptionStatus;
    let gracePeriodEndsAt: Date | null = null;
    let currentPeriodStart: Date | null = sub.currentPeriodStart;
    let currentPeriodEnd: Date | null = sub.currentPeriodEnd;

    if (overLimit) {
      // Downgrade below current usage → 7-day grace period
      status = SubscriptionStatus.GRACE_PERIOD;
      gracePeriodEndsAt = new Date(
        now.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000,
      );
      this.logger.log(
        `User ${userId} downgraded to ${tier} with usage over limit; grace period until ${gracePeriodEndsAt}`,
      );
    } else if (this.isHigherTier(tier, sub.tier)) {
      // Upgrade → immediate effect
      status = SubscriptionStatus.ACTIVE;
      currentPeriodStart = now;
      currentPeriodEnd = this.addBillingPeriod(now, billingCycle);
    } else {
      // Same or lower tier within limits → takes effect at period end
      status =
        sub.status === SubscriptionStatus.ACTIVE
          ? SubscriptionStatus.ACTIVE
          : sub.status;
    }

    const updated = await this.prisma.subscription.update({
      where: { userId: userId },
      data: {
        planId: plan.id,
        tier: plan.tier,
        billingCycle,
        status,
        currentPeriodStart,
        currentPeriodEnd,
        gracePeriodEndsAt,
      },
      include: { plan: true },
    });

    return serviceResponse({
      message:
        status === SubscriptionStatus.GRACE_PERIOD
          ? 'Downgrade scheduled. Grace period started — you have 7 days to adjust seats before restricted mode.'
          : 'Subscription changed successfully',
      data: updated,
    });
  }

  /**
   * Cancel a subscription. Store falls to Free tier at period end (not deleted).
   * Owner keeps account and store data, loses paid features and excess seats.
   */
  async cancelSubscription(userId: string, immediate = false) {
    const sub = await this.getSubscription(userId);
    if (!sub) throw new NotFoundException('No subscription found for user');

    const now = new Date();
    const freePlan = await this.ensurePlan(
      SubscriptionTier.FREE,
      BillingCycle.NONE,
    );

    if (immediate) {
      await this.prisma.subscription.update({
        where: { userId: userId },
        data: {
          planId: freePlan.id,
          tier: SubscriptionTier.FREE,
          billingCycle: BillingCycle.NONE,
          status: SubscriptionStatus.CANCELED,
          currentPeriodEnd: now,
          gracePeriodEndsAt: null,
        },
        include: { plan: true },
      });
      return serviceResponse({
        message: 'Subscription cancelled immediately',
        data: {
          status: SubscriptionStatus.CANCELED,
          tier: SubscriptionTier.FREE,
        },
      });
    }

    // Cancel at period end
    await this.prisma.subscription.update({
      where: { userId: userId },
      data: {
        planId: freePlan.id,
        tier: SubscriptionTier.FREE,
        billingCycle: BillingCycle.NONE,
        status: SubscriptionStatus.CANCELED,
        gracePeriodEndsAt: null,
      },
      include: { plan: true },
    });

    return serviceResponse({
      message: 'Subscription will cancel at end of current billing period',
      data: {
        status: SubscriptionStatus.CANCELED,
        tier: SubscriptionTier.FREE,
      },
    });
  }

  /**
   * Record a payment failure for a store (3.5). Starts a 3-day retry window;
   * sends email + in-app notice; after that, the store enters restricted mode
   * like a downgrade (3.3), not immediate lockout.
   */
  async recordPaymentFailure(
    userId: string,
    invoiceId: string,
    reason?: string,
  ) {
    const sub = await this.getSubscription(userId);
    if (!sub) throw new NotFoundException('No subscription found for user');

    const now = new Date();
    const retryEndsAt = new Date(
      now.getTime() + PAYMENT_RETRY_DAYS * 24 * 60 * 60 * 1000,
    );

    await this.prisma.subscription.update({
      where: { userId: userId },
      data: {
        status: SubscriptionStatus.GRACE_PERIOD,
        gracePeriodEndsAt: retryEndsAt,
        paymentFailedAt: now,
        paymentFailureNoticeSent: false,
      },
      include: { plan: true },
    });

    // Send email + in-app notice (best-effort, never blocks)
    await this.sendPaymentFailureNotice(
      userId,
      sub,
      invoiceId,
      reason,
      retryEndsAt,
    );

    this.logger.log(
      `Payment failure recorded for user ${userId}: invoice ${invoiceId}, reason ${reason ?? 'unknown'}. Retry window until ${retryEndsAt}`,
    );

    return serviceResponse({
      message: 'Payment failure recorded. 3-day retry window started.',
      data: {
        status: SubscriptionStatus.GRACE_PERIOD,
        retryEndsAt,
        invoiceId,
        reason,
        paymentFailedAt: now,
      },
    });
  }

  /**
   * Send payment failure email + mark in-app notice as sent (3.5).
   * Best-effort: never throws.
   */
  private async sendPaymentFailureNotice(
    userId: string,
    sub: any,
    invoiceId: string,
    reason?: string,
    retryEndsAt?: Date,
  ) {
    try {
      const store = await this.prisma.store.findFirst({
        where: { ownerId: userId },
        select: { name: true, ownerId: true },
      });
      if (!store?.ownerId) return;

      const owner = await this.prisma.user.findUnique({
        where: { id: store.ownerId },
        select: { email: true, name: true },
      });
      if (!owner?.email) return;

      // Send email via MailService
      await this.mail.sendPaymentFailureEmail({
        to: owner.email,
        storeName: store.name,
        invoiceId,
        reason: reason ?? 'Payment failed',
        retryEndsAt:
          retryEndsAt ??
          new Date(Date.now() + PAYMENT_RETRY_DAYS * 24 * 60 * 60 * 1000),
      });

      // Mark notice as sent (in-app flag)
      await this.prisma.subscription.update({
        where: { userId },
        data: { paymentFailureNoticeSent: true },
      });

      this.logger.log(
        `Payment failure email sent to ${owner.email} for user ${userId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send payment failure notice for user ${userId}`,
        error instanceof Error ? error.stack : error,
      );
    }
  }

  /**
   * Send trial expiry email to store owner (best-effort, never throws).
   */
  private async sendTrialExpiryNotice(userId: string, trialEndsAt: Date) {
    try {
      const store = await this.prisma.store.findFirst({
        where: { ownerId: userId },
        select: { name: true, ownerId: true },
      });
      if (!store?.ownerId) return;

      const owner = await this.prisma.user.findUnique({
        where: { id: store.ownerId },
        select: { email: true, name: true },
      });
      if (!owner?.email) return;

      await this.mail.sendTrialExpiryEmail({
        to: owner.email,
        storeName: store.name,
        trialEndsAt,
      });

      this.logger.log(
        `Trial expiry email sent to ${owner.email} for user ${userId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send trial expiry notice for user ${userId}`,
        error instanceof Error ? error.stack : error,
      );
    }
  }

  /**
   * Send 5-days-before-trial-ends warning email to store owner (best-effort).
   * Marks trialEndingSoonNoticeSent so we don't spam.
   */
  async sendTrialEndingSoonNotice(userId: string, trialEndsAt: Date) {
    // Check if already sent
    const sub = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { trialEndingSoonNoticeSent: true },
    });
    if (sub?.trialEndingSoonNoticeSent) return;

    try {
      const store = await this.prisma.store.findFirst({
        where: { ownerId: userId },
        select: { name: true, ownerId: true },
      });
      if (!store?.ownerId) return;

      const owner = await this.prisma.user.findUnique({
        where: { id: store.ownerId },
        select: { email: true, name: true },
      });
      if (!owner?.email) return;

      await this.mail.sendTrialEndingSoonEmail({
        to: owner.email,
        storeName: store.name,
        trialEndsAt,
      });

      // Mark as sent
      await this.prisma.subscription.update({
        where: { userId },
        data: { trialEndingSoonNoticeSent: true },
      });

      this.logger.log(
        `Trial ending soon email sent to ${owner.email} for user ${userId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send trial ending soon notice for user ${userId}`,
        error instanceof Error ? error.stack : error,
      );
    }
  }

  /**
   * Process grace period / restricted mode transitions. Meant to be run on a
   * schedule (e.g. daily cron). Expires grace periods into restricted mode and
   * re-evaluates expired trials.
   */
  async processGracePeriodTransitions() {
    const now = new Date();

    // Expire grace periods → restricted
    const expiredGrace = await this.prisma.subscription.updateMany({
      where: {
        status: SubscriptionStatus.GRACE_PERIOD,
        gracePeriodEndsAt: { lt: now },
      },
      data: { status: SubscriptionStatus.RESTRICTED, gracePeriodEndsAt: null },
    });

    // Expire trials → restricted (unless already subscribed)
    const expiredTrials = await this.prisma.subscription.updateMany({
      where: {
        status: SubscriptionStatus.TRIALING,
        trialEndsAt: { lt: now },
      },
      data: { status: SubscriptionStatus.RESTRICTED, trialEndsAt: null },
    });

    this.logger.log(
      `Grace period transitions: ${expiredGrace.count} grace→restricted, ${expiredTrials.count} trial→restricted`,
    );

    return {
      graceExpired: expiredGrace.count,
      trialsExpired: expiredTrials.count,
    };
  }

  /** Daily cron at 02:00 UTC: expire grace periods into restricted mode and expired trials. */
  @Cron('0 2 * * *')
  async processGracePeriodsCron() {
    try {
      await this.processGracePeriodTransitions();
    } catch (error) {
      this.logger.error(
        'Grace period cron failed',
        error instanceof Error ? error.stack : error,
      );
    }
  }

  /** Daily cron at 03:00 UTC: send 5-days-before-trial-ends warning emails. */
  @Cron('0 3 * * *')
  async sendTrialEndingSoonCron() {
    try {
      const now = new Date();
      const fiveDaysFromNow = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
      const oneDayWindow = 24 * 60 * 60 * 1000; // ±1 day window for cron timing

      const trialsEndingSoon = await this.prisma.subscription.findMany({
        where: {
          status: SubscriptionStatus.TRIALING,
          trialEndsAt: {
            gte: new Date(fiveDaysFromNow.getTime() - oneDayWindow),
            lte: new Date(fiveDaysFromNow.getTime() + oneDayWindow),
          },
          trialEndingSoonNoticeSent: false,
        },
        select: { userId: true, trialEndsAt: true },
      });

      for (const sub of trialsEndingSoon) {
        if (sub.trialEndsAt) {
          await this.sendTrialEndingSoonNotice(sub.userId, sub.trialEndsAt);
        }
      }

      this.logger.log(
        `Trial ending soon cron: sent ${trialsEndingSoon.length} warning emails`,
      );
    } catch (error) {
      this.logger.error(
        'Trial ending soon cron failed',
        error instanceof Error ? error.stack : error,
      );
    }
  }

  // ---------- Private helpers ----------

  private async checkOverLimit(
    storeId: string,
    plan: Prisma.PlanGetPayload<{}>,
  ): Promise<boolean> {
    const seats = (plan.seats ?? {}) as Record<string, number>;
    const roles: UserRole[] = [
      UserRole.MANAGER,
      UserRole.CASHIER,
      UserRole.INVENTORY_MANAGER,
      UserRole.ACCOUNTANT,
    ];

    for (const role of roles) {
      const limit = seats[role];
      if (limit === undefined || limit === null) continue; // unlimited
      const active = await this.prisma.user.count({
        where: { storeId, role, active: true },
      });
      if (active > limit) return true; // over limit → grace period needed
    }
    return false;
  }

  private isHigherTier(
    newTier: SubscriptionTier,
    currentTier: SubscriptionTier,
  ): boolean {
    const rank: Record<SubscriptionTier, number> = {
      [SubscriptionTier.FREE]: 0,
      [SubscriptionTier.STARTER]: 1,
      [SubscriptionTier.PRO]: 2,
      [SubscriptionTier.ENTERPRISE]: 3,
    };
    return rank[newTier] > rank[currentTier];
  }

  private addBillingPeriod(start: Date, cycle: string): Date {
    const result = new Date(start);
    switch (cycle) {
      case 'monthly':
        result.setMonth(result.getMonth() + 1);
        break;
      case 'quarterly':
        result.setMonth(result.getMonth() + 3);
        break;
      case 'annual':
        result.setFullYear(result.getFullYear() + 1);
        break;
      default:
        return start;
    }
    return result;
  }
}
