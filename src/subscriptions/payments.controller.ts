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
    if (event.event === 'charge.success') {
      const { reference, metadata } = event.data;
      // Here you would mark the business/subscription as paid
      this.logger.log(`Payment successful: ${reference}`, metadata);
    }
    return { message: 'Webhook received' };
  }
}