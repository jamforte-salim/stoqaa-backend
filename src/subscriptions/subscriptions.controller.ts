import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { BillingCycle, SubscriptionTier, UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Public, Roles } from '@app/decorator';
import {
  ChangeSubscriptionDto,
  CancelSubscriptionDto,
  CreateSubscriptionDto,
  PaymentFailureDto,
  SubscriptionResponseDto,
} from '@app/dto';
import { SubscriptionService } from './subscription.service';

@ApiTags('Subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionService) {}

  @Get('plans')
  @Public()
  @ApiOperation({
    summary: 'List available subscription plans (public)',
    description:
      'Returns active plans with tier, name, pricing, seat limits, features, and trial days. No authentication required.',
  })
  @ApiOkResponse({
    description: 'Active subscription plans',
    schema: {
      example: {
        message: 'Plans retrieved',
        data: [
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            tier: 'STARTER',
            billingCycle: 'MONTHLY',
            name: 'Starter Monthly',
            description: 'For single-store businesses getting started.',
            priceMonthly: 4900,
            priceAnnual: null,
            currency: 'NGN',
            planCode: 'PLN_starter_monthly',
            seats: { MANAGER: 1, CASHIER: 2 },
            features: {
              sales_history_months: 6,
              data_export: false,
              multi_store_dashboard: false,
              inventory_adjustment: 'basic',
              reports: 'basic',
              receipt_customization: 'basic',
              allowed_product_roles: ['ADMIN', 'MANAGER'],
            },
            trialDays: 14,
            isActive: true,
            createdAt: '2026-11-27T00:00:00Z',
            updatedAt: '2026-11-27T00:00:00Z',
          },
        ],
      },
    },
  })
  @ApiQuery({
    name: 'tier',
    required: false,
    enum: SubscriptionTier,
    description: 'Filter by tier',
  })
  async listPlans(@Query('tier') tier?: SubscriptionTier) {
    const plans = await this.subscriptions.listPlans();
    const filtered = tier ? plans.data.filter((p: any) => p.tier === tier) : plans.data;
    return { message: 'Plans retrieved', data: filtered };
  }

  @Get('plans/:id')
  @Public()
  @ApiOperation({ summary: 'Get a single plan by ID' })
  @ApiParam({ name: 'id', description: 'Plan UUID' })
  async getPlan(@Param('id', ParseUUIDPipe) id: string) {
    const plan = await this.subscriptions.getPlan(id);
    if (!plan) return { message: 'Plan not found', data: null };
    return { message: 'Plan retrieved', data: plan };
  }

  @Post('subscribe')
  @ApiBearerAuth('access-token')
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Initialize subscription payment (planId only)',
    description:
      'Initializes a Paystack transaction for the selected plan. The store owner email is taken from the auth context. On successful payment, the webhook activates the subscription.',
  })
  @ApiOkResponse({
    description: 'Subscription initialized',
    schema: {
      example: {
        message: 'Subscription created successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          tier: 'PRO',
          billingCycle: 'MONTHLY',
          status: 'ACTIVE',
          paystackCustomerId: 'CUS_00w4ath3e2ukno4',
          paystackSubscriptionId: 'SUB_fq7dbe8tju0i1v8',
          currentPeriodStart: '2026-11-27T00:00:00Z',
          currentPeriodEnd: '2026-12-27T00:00:00Z',
          subscriptionCode: 'SUB_fq7dbe8tju0i1v8',
          nextPaymentDate: '2026-12-27T00:00:00Z',
          planId: '550e8400-e29b-41d4-a716-446655440000',
          amount: 4900,
        },
      },
    },
  })
  async createSubscription(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSubscriptionDto,
  ) {
    if (!user.storeId) {
      throw new Error('No store context');
    }
    return this.subscriptions.createSubscription(user.storeId, user.email ?? '', dto);
  }

  // ---------- Owner-only subscription management ----------

  @Get('status')
  @ApiBearerAuth('access-token')
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get the current store subscription status',
    description:
      'Returns tier, billing cycle, status, trial/grace dates, and whether the store is in restricted mode.',
  })
  @ApiOkResponse({
    type: SubscriptionResponseDto,
  })
  async getStatus(@CurrentUser() user: AuthUser) {
    if (!user.storeId) {
      return { message: 'No store context', data: { restricted: false, status: null } };
    }
    return this.subscriptions.getSubscriptionStatus(user.storeId);
  }

  @Post('change')
  @ApiBearerAuth('access-token')
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Change subscription tier and/or billing cycle (Owner-only)',
    description:
      'Upgrade takes effect immediately. Downgrade takes effect at end of current billing period; if usage exceeds new tier limits, a 7-day grace period is started.',
  })
  @ApiOkResponse({
    description: 'Subscription changed',
    schema: {
      example: {
        message: 'Subscription changed successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          tier: 'PRO',
          billingCycle: 'MONTHLY',
          status: 'ACTIVE',
        },
      },
    },
  })
  async changeSubscription(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangeSubscriptionDto,
  ) {
    if (!user.storeId) {
      throw new Error('No store context');
    }
    return this.subscriptions.changeSubscription(
      user.storeId,
      dto.tier,
      dto.billingCycle,
    );
  }

  @Post('cancel')
  @ApiBearerAuth('access-token')
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cancel subscription (Owner-only)',
    description:
      'Store falls to Free tier at period end (not deleted). Owner keeps account and data, loses paid features and excess seats.',
  })
  @ApiOkResponse({
    description: 'Subscription cancelled',
    schema: {
      example: {
        message: 'Subscription cancelled',
        data: {
          status: 'CANCELED',
          tier: 'FREE',
        },
      },
    },
  })
  async cancelSubscription(
    @CurrentUser() user: AuthUser,
    @Body() dto: CancelSubscriptionDto,
  ) {
    if (!user.storeId) {
      throw new Error('No store context');
    }
    return this.subscriptions.cancelSubscription(
      user.storeId,
      dto.immediate ?? false,
    );
  }

  @Post('payment-failure')
  @ApiBearerAuth('access-token')
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Record a payment failure (Owner-only)',
    description:
      'Starts a 3-day retry window. After that, the store enters grace/restricted mode like a downgrade.',
  })
  @ApiOkResponse({
    description: 'Payment failure recorded',
    schema: {
      example: {
        message: 'Payment failure recorded. 3-day retry window started.',
        data: {
          status: 'GRACE_PERIOD',
          retryEndsAt: '2026-11-30T00:00:00Z',
          invoiceId: 'inv_1234567890',
          reason: 'insufficient_funds',
          paymentFailedAt: '2026-11-27T00:00:00Z',
        },
      },
    },
  })
  async recordPaymentFailure(
    @CurrentUser() user: AuthUser,
    @Body() dto: PaymentFailureDto,
  ) {
    if (!user.storeId) {
      throw new Error('No store context');
    }
    return this.subscriptions.recordPaymentFailure(
      user.storeId,
      dto.invoiceId,
      dto.reason,
    );
  }

  @Post('process-grace-periods')
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Process grace period transitions (Admin cron)',
    description:
      'Expires grace periods into restricted mode and expired trials into restricted. Intended for scheduled cron execution.',
  })
  @ApiOkResponse({
    description: 'Grace period transitions processed',
    schema: {
      example: {
        message: 'Grace period transitions processed',
        data: {
          graceExpired: 3,
          trialsExpired: 2,
        },
      },
    },
  })
  async processGracePeriods() {
    return this.subscriptions.processGracePeriodTransitions();
  }
}