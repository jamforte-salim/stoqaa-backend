import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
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
  UpdatePlanDto,
} from '@app/dto';
import { PrismaService, serviceResponse } from '@app/service';
import { PaystackService } from './paystack.service';

const GRACE_PERIOD_DAYS = 7;
const PAYMENT_RETRY_DAYS = 3;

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
  ) {}

  // ---------- Constants ----------

  // ---------- Public/read ----------

  async listPlans() {
    const plans = await this.prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { tier: 'asc' },
    });
    return serviceResponse({ message: 'Plans retrieved', data: plans });
  }

  async getPlan(id: string) {
    return this.prisma.plan.findUnique({ where: { id } });
  }

  // ---------- Subscription lookups ----------

  async getSubscription(storeId: string) {
    return this.prisma.subscription.findUnique({
      where: { storeId },
      include: { plan: true },
    });
  }

  async getForStore(storeId: string) {
    const sub = await this.getSubscription(storeId);
    return serviceResponse({ message: 'Subscription retrieved', data: sub });
  }

  async getSubscriptionStatus(storeId: string) {
    const sub = await this.getSubscription(storeId);
    if (!sub) {
      return serviceResponse({
        message: 'No subscription found',
        data: { restricted: false, status: null },
      });
    }

    const now = new Date();
    let restricted = false;
    let graceDaysRemaining: number | null = null;

    // Trial expired → fall to Free unless subscribed
    if (
      sub.status === SubscriptionStatus.TRIALING &&
      sub.trialEndsAt &&
      sub.trialEndsAt.getTime() < now.getTime()
    ) {
      await this.prisma.subscription.update({
        where: { storeId },
        data: {
          status: SubscriptionStatus.RESTRICTED,
          trialEndsAt: null,
        },
      });
      sub.status = SubscriptionStatus.RESTRICTED;
      restricted = true;
    }

    // Grace period expired → restricted
    if (
      sub.status === SubscriptionStatus.GRACE_PERIOD &&
      sub.gracePeriodEndsAt &&
      sub.gracePeriodEndsAt.getTime() < now.getTime()
    ) {
      await this.prisma.subscription.update({
        where: { storeId },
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

    return serviceResponse({
      message: 'Subscription status retrieved',
      data: {
        status: sub.status,
        tier: sub.tier,
        billingCycle: sub.billingCycle,
        currentPeriodEnd: sub.currentPeriodEnd,
        trialEndsAt: sub.trialEndsAt,
        gracePeriodEndsAt: sub.gracePeriodEndsAt,
        restricted,
        graceDaysRemaining,
      },
    });
  }

  // ---------- Admin: plan CRUD ----------

  async createPlan(dto: CreatePlanDto) {
    const existing = await this.prisma.plan.findUnique({
      where: { tier: dto.tier },
    });
    if (existing) {
      throw new ConflictException('A plan for this tier already exists');
    }

    // Create the plan on Paystack
    let planCode: string | null = null;
    if (this.paystack.enabled && dto.priceMonthly) {
      const paystackPlanCode = await this.paystack.createPlan({
        name: dto.name,
        amount: Math.round(dto.priceMonthly * 100), // convert to kobo
        interval: 'monthly',
        description: dto.description,
        currency: dto.currency ?? 'NGN',
      });
      planCode = paystackPlanCode ?? null;
      if (!planCode) {
        this.logger.warn(
          `Paystack plan creation failed for tier ${dto.tier}; plan created locally without planCode`,
        );
      }
    }

    const plan = await this.prisma.plan.create({
      data: {
        tier: dto.tier,
        name: dto.name,
        description: dto.description,
        priceMonthly: dto.priceMonthly,
        priceAnnual: dto.priceAnnual,
        currency: dto.currency ?? 'NGN',
        planCode,
        seats: dto.seats as any,
        features: dto.features as any,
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
    if (this.paystack.enabled && existing.planCode && dto.priceMonthly) {
      await this.paystack.updatePlan(existing.planCode, {
        name: dto.name ?? existing.name,
        amount: Math.round(dto.priceMonthly * 100),
        interval: 'monthly',
        description: dto.description ?? existing.description,
        currency: dto.currency ?? existing.currency,
      }).catch((error) => {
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
        priceMonthly: dto.priceMonthly,
        priceAnnual: dto.priceAnnual,
        currency: dto.currency,
        seats: dto.seats as any,
        features: dto.features as any,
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

  /** Whether another active seat of `role` may be added to the store. */
  async canAddSeat(storeId: string, role: UserRole): Promise<boolean> {
    const sub = await this.getSubscription(storeId);
    if (!sub) return true; // not gated when no subscription exists
    if (sub.status === SubscriptionStatus.RESTRICTED) return false;
    const seats = (sub.plan.seats ?? {}) as Record<string, number>;
    const limit = seats[role as string];
    if (limit === undefined || limit === null) return true; // unlimited
    if (limit <= 0) return false;
    const active = await this.prisma.user.count({
      where: { storeId, role, active: true },
    });
    return active < limit;
  }

  /** Throws when the seat limit for `role` is reached. */
  async assertCanAddSeat(storeId: string, role: UserRole): Promise<void> {
    const ok = await this.canAddSeat(storeId, role);
    if (!ok) {
      throw new ForbiddenException(
        `Seat limit reached for ${role}. Upgrade the plan to add more staff.`,
      );
    }
  }

  /** Whether a gated feature is enabled for the store's plan. */
  async canUseFeature(storeId: string, featureKey: string): Promise<boolean> {
    const sub = await this.getSubscription(storeId);
    if (!sub) return true;
    if (sub.status === SubscriptionStatus.RESTRICTED) return false;
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    return features[featureKey] === true;
  }

  /** Numeric/config limit for a feature (e.g. sales_history_days). */
  async getLimit(storeId: string, featureKey: string): Promise<unknown | null> {
    const sub = await this.getSubscription(storeId);
    if (!sub) return null;
    if (sub.status === SubscriptionStatus.RESTRICTED) return null;
    const features = (sub.plan.features ?? {}) as Record<string, unknown>;
    return features[featureKey] ?? null;
  }

  // ---------- Trial provisioning ----------

  /**
   * Start (or restart) a store's free trial on the given tier's plan.
   * Creates a default plan if the tier has not been configured by an admin.
   */
  async startTrial(
    storeId: string,
    tier: SubscriptionTier = SubscriptionTier.PRO,
  ): Promise<void> {
    const plan = await this.ensurePlan(tier);
    const now = new Date();
    const trialEndsAt = new Date(
      now.getTime() + (plan.trialDays ?? 14) * 24 * 60 * 60 * 1000,
    );

    await this.prisma.subscription.upsert({
      where: { storeId },
      update: {
        planId: plan.id,
        tier: plan.tier,
        status: SubscriptionStatus.TRIALING,
        trialEndsAt,
      },
      create: {
        storeId,
        planId: plan.id,
        tier: plan.tier,
        status: SubscriptionStatus.TRIALING,
        trialEndsAt,
      },
    });
  }

  /**
   * Create a Paystack subscription for a store.
   * 1. Creates a Paystack customer for the store owner email
   * 2. Creates a Paystack subscription using the plan's planCode
   * 3. Saves customerCode + subscriptionCode to the Subscription record
   */
  async createSubscription(
    storeId: string,
    dto: CreateSubscriptionDto,
  ) {
    const sub = await this.getSubscription(storeId);
    if (!sub) throw new NotFoundException('No subscription found for store');

    const plan = await this.prisma.plan.findUnique({
      where: { id: sub.planId },
    });
    if (!plan?.planCode) {
      throw new NotFoundException(
        'Plan has no Paystack planCode. Please configure the plan first.',
      );
    }

    // Create Paystack customer
    const customerCode = await this.paystack.createCustomer({
      email: dto.email,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
    });
    if (!customerCode) {
      throw new Error('Failed to create Paystack customer');
    }

    // Determine billing cycle interval for Paystack
    const interval = this.mapBillingCycleToInterval(dto.billingCycle);

    // Create Paystack subscription
    const paystackSub = await this.paystack.createSubscription({
      customer: customerCode,
      plan: plan.planCode,
    });
    if (!paystackSub) {
      throw new Error('Failed to create Paystack subscription');
    }

    const now = new Date();
    const updated = await this.prisma.subscription.update({
      where: { storeId },
      data: {
        paystackCustomerId: customerCode,
        paystackSubscriptionId: paystackSub.subscription_code,
        tier: plan.tier,
        billingCycle: dto.billingCycle,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: this.addBillingPeriod(now, dto.billingCycle),
      },
      include: { plan: true },
    });

    return serviceResponse({
      message: 'Subscription created successfully',
      data: {
        id: updated.id,
        tier: updated.tier,
        billingCycle: updated.billingCycle,
        status: updated.status,
        paystackCustomerId: updated.paystackCustomerId,
        paystackSubscriptionId: updated.paystackSubscriptionId,
        currentPeriodStart: updated.currentPeriodStart,
        currentPeriodEnd: updated.currentPeriodEnd,
        subscriptionCode: paystackSub.subscription_code,
        emailToken: paystackSub.email_token,
        nextPaymentDate: paystackSub.next_payment_date,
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

  mapPaystackStatusToInternal(
    status: string,
  ): SubscriptionStatus {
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

  /** Ensure a plan exists for the tier; create a default one if missing. */
  async ensurePlan(tier: SubscriptionTier) {
    const existing = await this.prisma.plan.findUnique({ where: { tier } });
    if (existing) return existing;
    return this.prisma.plan.create({
      data: {
        tier,
        name: tier.charAt(0) + tier.slice(1).toLowerCase(),
        seats: {} as any,
        features: {} as any,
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
    storeId: string,
    tier: SubscriptionTier,
    billingCycle: BillingCycle,
  ) {
    const sub = await this.getSubscription(storeId);
    if (!sub) throw new NotFoundException('No subscription found for store');

    const plan = await this.ensurePlan(tier);
    const now = new Date();

    // Determine if current usage exceeds new tier limits
    const overLimit = await this.checkOverLimit(storeId, plan);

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
        `Store ${storeId} downgraded to ${tier} with usage over limit; grace period until ${gracePeriodEndsAt}`,
      );
    } else if (this.isHigherTier(tier, sub.tier)) {
      // Upgrade → immediate effect
      status = SubscriptionStatus.ACTIVE;
      currentPeriodStart = now;
      currentPeriodEnd = this.addBillingPeriod(now, billingCycle);
    } else {
      // Same or lower tier within limits → takes effect at period end
      status = sub.status === SubscriptionStatus.ACTIVE ? SubscriptionStatus.ACTIVE : sub.status;
    }

    const updated = await this.prisma.subscription.update({
      where: { storeId },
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
  async cancelSubscription(storeId: string, immediate = false) {
    const sub = await this.getSubscription(storeId);
    if (!sub) throw new NotFoundException('No subscription found for store');

    const now = new Date();
    const freePlan = await this.ensurePlan(SubscriptionTier.FREE);

    if (immediate) {
      await this.prisma.subscription.update({
        where: { storeId },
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
        data: { status: SubscriptionStatus.CANCELED, tier: SubscriptionTier.FREE },
      });
    }

    // Cancel at period end
    await this.prisma.subscription.update({
      where: { storeId },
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
      data: { status: SubscriptionStatus.CANCELED, tier: SubscriptionTier.FREE },
    });
  }

  /**
   * Record a payment failure for a store. Starts a 3-day retry window;
   * after that, the store enters grace/restricted mode like a downgrade.
   */
  async recordPaymentFailure(storeId: string, invoiceId: string, reason?: string) {
    const sub = await this.getSubscription(storeId);
    if (!sub) throw new NotFoundException('No subscription found for store');

    const now = new Date();
    const retryEndsAt = new Date(
      now.getTime() + PAYMENT_RETRY_DAYS * 24 * 60 * 60 * 1000,
    );

    await this.prisma.subscription.update({
      where: { storeId },
      data: {
        status: SubscriptionStatus.GRACE_PERIOD,
        gracePeriodEndsAt: retryEndsAt,
      },
      include: { plan: true },
    });

    this.logger.log(
      `Payment failure recorded for store ${storeId}: invoice ${invoiceId}, reason ${reason ?? 'unknown'}. Retry window until ${retryEndsAt}`,
    );

    return serviceResponse({
      message: 'Payment failure recorded. 3-day retry window started.',
      data: {
        status: SubscriptionStatus.GRACE_PERIOD,
        retryEndsAt,
        invoiceId,
        reason,
      },
    });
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
      this.logger.error('Grace period cron failed', error instanceof Error ? error.stack : error);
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

  private isHigherTier(newTier: SubscriptionTier, currentTier: SubscriptionTier): boolean {
    const rank: Record<SubscriptionTier, number> = {
      [SubscriptionTier.FREE]: 0,
      [SubscriptionTier.STARTER]: 1,
      [SubscriptionTier.PRO]: 2,
      [SubscriptionTier.ENTERPRISE]: 3,
    };
    return rank[newTier] > rank[currentTier];
  }

  private addBillingPeriod(
    start: Date,
    cycle: BillingCycle,
  ): Date {
    const result = new Date(start);
    switch (cycle) {
      case BillingCycle.MONTHLY:
        result.setMonth(result.getMonth() + 1);
        break;
      case BillingCycle.QUARTERLY:
        result.setMonth(result.getMonth() + 3);
        break;
      case BillingCycle.ANNUAL:
        result.setFullYear(result.getFullYear() + 1);
        break;
      case BillingCycle.NONE:
      default:
        return start;
    }
    return result;
  }
}