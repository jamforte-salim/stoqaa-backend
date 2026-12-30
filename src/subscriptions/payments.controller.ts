import { CurrentUser, AuthUser } from '@app/decorator';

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
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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

import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';

import { PaystackService } from './paystack.service';
import { SubscriptionService } from './subscription.service';

class InitializePaymentDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsString()
  @IsNotEmpty()
  planId: string;
}

class VerifyPaymentDto {
  @ApiProperty({ example: 'stoq_pay_1234567890_abc123' })
  @IsString()
  @IsNotEmpty()
  reference: string;
}

class ResolveAccountDto {
  @ApiProperty({ example: '0123456789', description: 'Bank account number' })
  @IsString()
  @IsNotEmpty()
  account_number: string;

  @ApiProperty({ example: '044', description: 'Paystack bank code' })
  @IsString()
  @IsNotEmpty()
  bank_code: string;
}

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name);
  constructor(
    private readonly paystack: PaystackService,
    private readonly subscriptions: SubscriptionService,
    private readonly config: ConfigService,
  ) {}

  @Post('initialize')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Initialize a subscription payment with Paystack',
    description:
      'Creates a Paystack transaction for the selected plan. Returns authorization_url to redirect the user.',
  })
  @ApiOkResponse({
    description: 'Payment initialized',
    schema: {
      example: {
        message: 'Payment initialized',
        data: {
          authorizationUrl: 'https://checkout.paystack.com/3ni8kdavz62431k',
          accessCode: '3ni8kdavz62431k',
          reference: 'stoq_pay_storeId_1234567890',
        },
      },
    },
  })
  async initialize(
    @CurrentUser() user: AuthUser,
    @Body() dto: InitializePaymentDto,
  ) {
    // Fetch the plan to get pricing and planCode
    const plans = await this.subscriptions.listPlans();
    const plan = (plans.data as any[]).find((p) => p.id === dto.planId);
    if (!plan) throw new NotFoundException('Plan not found');
    if (!plan.planCode) {
      throw new NotFoundException(
        'Plan has no Paystack planCode. Please subscribe first.',
      );
    }

    const amount =
      plan.billingCycle === 'ANNUAL' && plan.priceAnnual
        ? plan.priceAnnual
        : plan.priceMonthly;
    if (!amount)
      throw new NotFoundException('Pricing not configured for this plan');

    const reference = `stoq_pay_${user.id}_${Date.now()}`;
    const result = await this.paystack.initializeTransaction({
      email: user.email ?? '',
      amount: Math.round(Number(amount) * 100), // convert to kobo
      currency: plan.currency ?? 'NGN',
      reference,
      callbackUrl:
        this.config.get('PAYSTACK_CALLBACK_URL') ??
        process.env.PAYSTACK_CALLBACK_URL,
      metadata: {
        userId: user.id,
        planId: plan.id,
        billingCycle: plan.billingCycle,
      },
    });

    if (!result.success) {
      const err = result as { success: false; error: string };
      throw new InternalServerErrorException(
        `Failed to initialize payment: ${err.error}`,
      );
    }

    const txData = result as {
      success: true;
      data: { authorizationUrl: string; accessCode: string; reference: string };
    };

    return {
      message: 'Payment initialized',
      data: {
        authorizationUrl: txData.data.authorizationUrl,
        accessCode: txData.data.accessCode,
        reference: txData.data.reference,
      },
    };
  }

  @Get('banks')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'List all banks (Paystack)',
    description:
      'Returns the list of banks available for configuring bank transfer details. Each bank includes a code and name.',
  })
  @ApiOkResponse({
    description: 'Banks list',
    schema: {
      example: {
        message: 'Banks retrieved',
        data: [
          { code: '044', name: 'GTBank' },
          { code: '011', name: 'Access Bank' },
        ],
      },
    },
  })
  async listBanks() {
    const banks = await this.paystack.listBanks();
    if (!banks) {
      throw new InternalServerErrorException(
        'Paystack is not configured or failed to list banks',
      );
    }
    return {
      message: 'Banks retrieved',
      data: banks,
    };
  }

  @Post('resolve-account')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Resolve a bank account number with Paystack',
    description:
      'Given a bank code and account number, returns the account name and bank details so the owner can confirm before saving.',
  })
  @ApiOkResponse({
    description: 'Account resolved',
    schema: {
      example: {
        message: 'Account resolved',
        data: {
          account_name: 'WES GIBBONS',
          account_number: '0022728151',
          bank: { code: '063', name: 'Guaranty Trust Bank' },
        },
      },
    },
  })
  async resolveAccount(@Body() dto: ResolveAccountDto) {
    const account = await this.paystack.resolveAccount({
      accountNumber: dto.account_number,
      bankCode: dto.bank_code,
    });
    if (!account) {
      throw new BadRequestException(
        'Could not resolve account. Check the bank code and account number.',
      );
    }

    // Resolve the bank name from the banks list using the bank code.
    const banks = await this.paystack.listBanks();
    const bank = Array.isArray(banks)
      ? banks.find((b: any) => String(b.code) === String(dto.bank_code))
      : undefined;

    return {
      message: 'Account resolved',
      data: {
        account_name: account.account_name,
        account_number: account.account_number,
        bank: bank
          ? { code: bank.code, name: bank.name }
          : { code: dto.bank_code, name: null },
      },
    };
  }

  @Post('verify')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Verify a Paystack payment by reference' })
  @ApiOkResponse({
    description: 'Payment verification result',
    schema: {
      example: {
        message: 'Payment verified',
        data: {
          verified: true,
          reference: 'stoq_pay_storeId_1234567890',
          metadata: { storeId: 'uuid', planId: 'uuid' },
        },
      },
    },
  })
  async verify(@CurrentUser() user: AuthUser, @Body() dto: VerifyPaymentDto) {
    let tx: any = null;
    let verifyError: string | null = null;

    // Try PayStack transaction verify API with retries. Bank transfer
    // transactions can take a while to be indexed by Paystack, so a single
    // call may return "Transaction reference not found" even though the
    // payment succeeded. Retry with increasing delays up to ~30 seconds.
    const maxAttempts = 6;
    const baseDelayMs = 2000;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(dto.reference.trim())}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            },
          },
        );
        const data = (await res.json()) as any;
        this.logger.log(
          `PayStack verify API: attempt=${attempt} res.ok=${res.ok}, data.status=${data.status}, data.message=${data.message}`,
        );
        if (res.ok && data.status) {
          tx = data.data;
          break;
        }
        verifyError = data.message ?? 'Unknown error';
        if (attempt < maxAttempts) {
          await new Promise((resolve) =>
            setTimeout(resolve, baseDelayMs * attempt),
          );
        }
      } catch (error) {
        verifyError = error instanceof Error ? error.message : String(error);
        this.logger.error('PayStack verify fetch error', verifyError);
        if (attempt < maxAttempts) {
          await new Promise((resolve) =>
            setTimeout(resolve, baseDelayMs * attempt),
          );
        }
      }
    }

    this.logger.log(
      `Verify transaction ${dto.reference}: tx=${!!tx}, status=${tx?.status}, verifyError=${verifyError}`,
    );
    if (tx && tx.status === 'success') {
      // Payment succeeded — activate the user's subscription from metadata planId
      const rawMeta = tx.metadata;
      const meta =
        typeof rawMeta === 'string'
          ? JSON.parse(rawMeta ?? '{}')
          : (rawMeta ?? {});
      const planId = meta?.planId as string | undefined;
      if (planId) {
        const plan = await this.subscriptions.getPlan(planId);
        if (plan?.planCode) {
          await this.subscriptions.activateSubscriptionFromPaystackCharge({
            userId: user.id,
            planCode: plan.planCode,
            customerCode: tx.customer?.customer_code,
            subscriptionCode:
              tx.subscription?.subscription_code ?? tx.subscription_code,
            status: SubscriptionStatus.ACTIVE,
          });
        }
      }
      return {
        message: 'Payment verified',
        data: {
          verified: true,
          reference: tx.reference,
          metadata: tx.metadata,
        },
      };
    }

    // PayStack verify may fail due to timing; check local DB as fallback.
    const sub = await this.subscriptions.getSubscription(user.id);
    this.logger.log(
      `Local subscription: ${sub?.id}, status=${sub?.status}, paystackSubId=${sub?.paystackSubscriptionId}`,
    );
    if (sub && sub.status === SubscriptionStatus.ACTIVE) {
      return {
        message: 'Payment verified (activated via webhook)',
        data: { verified: true, reference: dto.reference, metadata: sub },
      };
    }

    // PayStack verify + local DB both not yet updated; check PayStack directly
    // via the subscription API. If PayStack says active, update local DB.
    if (sub?.paystackSubscriptionId) {
      const paystackSub = await this.paystack.getSubscription(
        sub.paystackSubscriptionId,
      );
      this.logger.log(
        `PayStack subscription: ${sub.paystackSubscriptionId}, status=${paystackSub?.status}`,
      );
      if (paystackSub && paystackSub.status === 'active') {
        await this.subscriptions.updateFromPaystackWebhook(
          sub.paystackSubscriptionId,
          { status: SubscriptionStatus.ACTIVE },
        );
        return {
          message: 'Payment verified (synced from PayStack)',
          data: { verified: true, reference: dto.reference, metadata: sub },
        };
      }
    }

    return {
      message: 'Payment not successful',
      data: {
        verified: false,
        status: tx?.status,
        verifyError,
        secretKeyConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY),
        paystackSubStatus: sub?.paystackSubscriptionId ? 'has-id' : 'no-id',
      },
    };
  }

  @Get('callback')
  @ApiOperation({ summary: 'PayStack callback after payment' })
  @ApiOkResponse({
    description: 'Redirect to frontend with payment result',
  })
  async callback(
    @Query('reference') reference: string,
    @Query('trxref') trxref: string,
  ) {
    const ref = reference ?? trxref;
    if (!ref) {
      return { message: 'No payment reference provided', success: false };
    }

    // Verify the payment via PayStack
    let tx: any = null;
    try {
      const res = await fetch(
        `https://api.paystack.co/transaction/verify/${ref}`,
        {
          headers: {
            Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          },
        },
      );
      const data = (await res.json()) as any;
      if (res.ok && data.status) {
        tx = data.data;
      }
    } catch (error) {
      this.logger.error(
        'Callback verify error',
        error instanceof Error ? error.stack : error,
      );
    }

    if (tx && tx.status === 'success') {
      const rawMeta = tx.metadata;
      const meta =
        typeof rawMeta === 'string'
          ? JSON.parse(rawMeta ?? '{}')
          : (rawMeta ?? {});
      const planId = meta?.planId as string | undefined;
      const userId = meta?.userId as string | undefined;

      if (planId && userId) {
        const plan = await this.subscriptions.getPlan(planId);
        if (plan?.planCode) {
          await this.subscriptions.activateSubscriptionFromPaystackCharge({
            userId,
            planCode: plan.planCode,
            customerCode: tx.customer?.customer_code,
            subscriptionCode:
              tx.subscription?.subscription_code ?? tx.subscription_code,
            status: SubscriptionStatus.ACTIVE,
          });
        }
      }

      // Redirect to frontend success page
      return {
        message: 'Payment successful',
        success: true,
        reference: tx.reference,
        redirectTo: `${process.env.APP_URL ?? 'http://localhost:3000'}/payment-success?reference=${tx.reference}`,
      };
    }

    return {
      message: 'Payment not successful',
      success: false,
      reference: ref,
      redirectTo: `${process.env.APP_URL ?? 'http://localhost:3000'}/payment-failed?reference=${ref}`,
    };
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
        await this.subscriptions.updateFromPaystackWebhook(subscription_code, {
          status: this.subscriptions.mapPaystackStatusToInternal(status),
          paystackSubscriptionId: subscription_code,
          paystackCustomerId: customer.customer_code,
        });
        break;
      }

      case 'charge.success': {
        const { reference, metadata, plan, customer } = data;
        this.logger.log(`Payment successful: ${reference}`, metadata);
        // Activate subscription from metadata planId (plan not passed to
        // initializeTransaction so PayStack shows all channels incl. card).
        const userId = metadata?.userId as string | undefined;
        if (userId) {
          let planCode = plan?.plan_code as string | undefined;
          if (!planCode && metadata?.planId) {
            const p = await this.subscriptions.getPlan(
              metadata.planId as string,
            );
            planCode = p?.planCode;
          }
          if (planCode) {
            await this.subscriptions.activateSubscriptionFromPaystackCharge({
              userId,
              planCode,
              customerCode: customer?.customer_code,
              subscriptionCode:
                data.subscription?.subscription_code ?? data.subscription_code,
              status: SubscriptionStatus.ACTIVE,
            });
          }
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
        // Find the store by Paystack subscription code, then start 3-day retry window
        const sub = await this.subscriptions.getSubscriptionByPaystackCode(
          subscription.subscription_code,
        );
        if (sub) {
          await this.subscriptions.recordPaymentFailure(
            sub.userId,
            data.invoice?.id ?? subscription.subscription_code,
            data.invoice?.failure_reason ?? 'Payment failed',
          );
        }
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
        this.logger.log(`Subscription ${subscription_code} will not renew`);
        break;
      }

      case 'subscription.disable': {
        const { subscription_code, status } = data;
        this.logger.log(`Subscription ${subscription_code} disabled`);
        await this.subscriptions.updateFromPaystackWebhook(subscription_code, {
          status: SubscriptionStatus.CANCELED,
        });
        break;
      }

      default:
        this.logger.log(`Unhandled Paystack event: ${eventType}`);
    }

    return { message: 'Webhook received' };
  }
}
