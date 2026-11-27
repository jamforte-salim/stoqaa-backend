import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
  Post,
  Query,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { Logger } from '@nestjs/common';
import { SubscriptionStatus } from '@prisma/client';

import { CurrentUser, AuthUser } from '@app/decorator';
import { PaystackService } from './paystack.service';
import { SubscriptionService } from './subscription.service';

class InitializePaymentDto {
  @ApiProperty({ example: 'customer@example.com' })
  email: string;

  @ApiProperty({ description: 'Plan tier to subscribe to', enum: ['STARTER', 'PRO', 'ENTERPRISE'] })
  planTier: 'STARTER' | 'PRO' | 'ENTERPRISE';

  @ApiProperty({ description: 'Billing cycle', enum: ['monthly', 'annual'] })
  billingCycle: 'monthly' | 'annual';

  @ApiPropertyOptional({ description: 'Frontend callback URL after payment' })
  callbackUrl?: string;
}

class VerifyPaymentDto {
  @ApiProperty({ example: 'stoq_1234567890_abc123' })
  reference: string;
}

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name);
  constructor(
    private readonly paystack: PaystackService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  @Post('initialize')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Initialize a subscription payment with Paystack',
    description:
      'Creates a Paystack transaction for the selected plan. Returns authorization_url to redirect the user.',
  })
  @ApiOkResponse({ description: 'Payment initialized' })
  async initialize(
    @CurrentUser() user: AuthUser,
    @Body() dto: InitializePaymentDto,
  ) {
    // Fetch the plan to get pricing
    const plans = await this.subscriptions.listPlans();
    const plan = (plans.data as any[]).find((p) => p.tier === dto.planTier);
    if (!plan) throw new NotFoundException('Plan not found');

    const amount = dto.billingCycle === 'annual' ? plan.priceAnnual : plan.priceMonthly;
    if (!amount) throw new NotFoundException('Pricing not configured for this plan');

    const reference = `stoq_${user.id}_${Date.now()}`;
    const result = await this.paystack.initializeTransaction({
      email: dto.email,
      amount: Math.round(amount * 100), // convert to kobo
      currency: plan.currency ?? 'NGN',
      reference,
      callbackUrl: dto.callbackUrl,
      metadata: { userId: user.id, planTier: dto.planTier, billingCycle: dto.billingCycle },
    });

    if (!result) throw new InternalServerErrorException('Failed to initialize payment');

    return {
      message: 'Payment initialized',
      data: {
        authorizationUrl: result.authorizationUrl,
        accessCode: result.accessCode,
        reference: result.reference,
      },
    };
  }

  @Post('verify')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Verify a Paystack payment by reference' })
  @ApiOkResponse({ description: 'Payment verification result' })
  async verify(@CurrentUser() user: AuthUser, @Body() dto: VerifyPaymentDto) {
    const tx = await this.paystack.verifyTransaction(dto.reference);
    if (!tx || tx.status !== 'success') {
      return { message: 'Payment not successful', data: { verified: false, status: tx?.status } };
    }
    // Attach the plan reference to the user's session/business for later use
    return { message: 'Payment verified', data: { verified: true, reference: tx.reference, metadata: tx.metadata } };
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Paystack webhook endpoint' })
  @ApiBody({ description: 'Raw Paystack webhook payload' })
  async webhook(@Req() req: RawBodyRequest<Request>) {
    const signature = req.headers['x-paystack-signature'] as string;
    const payload = req.rawBody?.toString() ?? JSON.stringify(req.body);

    if (!this.paystack.verifyWebhookSignature(payload, signature)) {
      return { message: 'Invalid signature' };
    }

    const event = JSON.parse(payload);
    const { event: eventType, data } = event;

    // Handle subscription lifecycle events
    switch (eventType) {
      case 'subscription.create': {
        const { subscription_code, customer, plan, status } = data;
        this.logger.log(
          `Paystack subscription created: ${subscription_code} for customer ${customer.customer_code}`,
        );
        // Update our subscription record with Paystack data
        await this.subscriptions.updateFromPaystackWebhook(
          subscription_code,
          {
            status: this.subscriptions.mapPaystackStatusToInternal(status),
            paystackSubscriptionId: subscription_code,
            paystackCustomerId: customer.customer_code,
          },
        );
        break;
      }

      case 'charge.success': {
        const { reference, metadata, plan } = data;
        this.logger.log(`Payment successful: ${reference}`, metadata);
        // If this was a subscription initialization with a plan code
        if (plan?.plan_code) {
          await this.subscriptions.updateFromPaystackWebhook(
            plan.plan_code,
            { status: SubscriptionStatus.ACTIVE },
          );
        }
        break;
      }

      case 'invoice.create': {
        const { subscription, status } = data;
        this.logger.log(
          `Invoice created for subscription ${subscription.subscription_code}, status: ${status}`,
        );
        break;
      }

      case 'invoice.payment_failed': {
        const { subscription } = data;
        this.logger.warn(
          `Payment failed for subscription ${subscription.subscription_code}`,
        );
        await this.subscriptions.updateFromPaystackWebhook(
          subscription.subscription_code,
          { status: SubscriptionStatus.RESTRICTED },
        );
        break;
      }

      case 'invoice.update': {
        const { subscription, status } = data;
        this.logger.log(
          `Invoice updated for subscription ${subscription.subscription_code}, status: ${status}`,
        );
        break;
      }

      case 'subscription.not_renew': {
        const { subscription_code } = data;
        this.logger.log(
          `Subscription ${subscription_code} will not renew`,
        );
        break;
      }

      case 'subscription.disable': {
        const { subscription_code, status } = data;
        this.logger.log(
          `Subscription ${subscription_code} disabled`,
        );
        await this.subscriptions.updateFromPaystackWebhook(
          subscription_code,
          { status: SubscriptionStatus.CANCELED },
        );
        break;
      }

      default:
        this.logger.log(`Unhandled Paystack event: ${eventType}`);
    }

    return { message: 'Webhook received' };
  }
}