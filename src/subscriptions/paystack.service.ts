import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Paystack payment integration (https://paystack.com).
 *
 * Uses Paystack REST API directly via Node 22 global fetch.
 * Configure with:
 *   PAYSTACK_SECRET_KEY  – secret key from Paystack dashboard
 *   PAYSTACK_PUBLIC_KEY  – public key (for frontend)
 *   PAYSTACK_WEBHOOK_SECRET – webhook signature secret
 *   PAYSTACK_BASE_URL    – optional, default https://api.paystack.co
 */
@Injectable()
export class PaystackService {
  private readonly logger = new Logger(PaystackService.name);
  private readonly secretKey?: string;
  private readonly publicKey?: string;
  private readonly webhookSecret?: string;
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.secretKey =
      this.config.get<string>('PAYSTACK_SECRET_KEY') ?? process.env.PAYSTACK_SECRET_KEY;
    this.publicKey =
      this.config.get<string>('PAYSTACK_PUBLIC_KEY') ?? process.env.PAYSTACK_PUBLIC_KEY;
    this.webhookSecret =
      this.config.get<string>('PAYSTACK_WEBHOOK_SECRET') ?? process.env.PAYSTACK_WEBHOOK_SECRET;
    this.baseUrl =
      this.config.get<string>('PAYSTACK_BASE_URL') ??
      process.env.PAYSTACK_BASE_URL ??
      'https://api.paystack.co';

    if (!this.secretKey) {
      this.logger.warn('PAYSTACK_SECRET_KEY not set — payments are disabled.');
    }
  }

  get enabled(): boolean {
    return Boolean(this.secretKey);
  }

  /** Initialize a transaction. Returns { authorization_url, access_code, reference }. */
  async initializeTransaction(params: {
    email: string;
    amount: number; // in kobo (smallest currency unit)
    currency?: string;
    reference?: string;
    callbackUrl?: string;
    metadata?: Record<string, unknown>;
    plan?: string; // plan code for subscriptions
  }): Promise<{
    authorizationUrl: string;
    accessCode: string;
    reference: string;
  } | null> {
    if (!this.secretKey) {
      this.logger.warn('Paystack not configured — cannot initialize transaction');
      return null;
    }
    const body = {
      email: params.email,
      amount: params.amount,
      currency: params.currency ?? 'NGN',
      reference: params.reference ?? this.generateReference(),
      callback_url: params.callbackUrl,
      metadata: params.metadata,
      plan: params.plan,
      channels: ['card', 'bank', 'ussd', 'qr', 'mobile_money', 'bank_transfer'],
    };
    try {
      const res = await fetch(`${this.baseUrl}/transaction/initialize`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.error(`Paystack init failed: ${data.message ?? JSON.stringify(data)}`);
        return null;
      }
      return {
        authorizationUrl: data.data.authorization_url,
        accessCode: data.data.access_code,
        reference: data.data.reference,
      };
    } catch (error) {
      this.logger.error('Paystack init error', error instanceof Error ? error.stack : error);
      return null;
    }
  }

  /** Verify a transaction by reference. Returns the transaction object or null. */
  async verifyTransaction(reference: string): Promise<any | null> {
    if (!this.secretKey) return null;
    try {
      const res = await fetch(`${this.baseUrl}/transaction/verify/${reference}`, {
        headers: { Authorization: `Bearer ${this.secretKey}` },
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.warn(`Paystack verify failed for ${reference}: ${data.message}`);
        return null;
      }
      return data.data;
    } catch (error) {
      this.logger.error(`Paystack verify error for ${reference}`, error instanceof Error ? error.stack : error);
      return null;
    }
  }

  /** Create a subscription plan on Paystack. Returns plan code. */
  async createPlan(params: {
    name: string;
    amount: number; // in kobo
    interval: 'monthly' | 'quarterly' | 'annually';
    description?: string;
    currency?: string;
  }): Promise<string | null> {
    if (!this.secretKey) return null;
    try {
      const res = await fetch(`${this.baseUrl}/plan`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: params.name,
          amount: params.amount,
          interval: params.interval,
          description: params.description,
          currency: params.currency ?? 'NGN',
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.error(`Paystack create plan failed: ${data.message}`);
        return null;
      }
      return data.data.plan_code;
    } catch (error) {
      this.logger.error('Paystack create plan error', error instanceof Error ? error.stack : error);
      return null;
    }
  }

  /** Update a subscription plan on Paystack. */
  async updatePlan(
    planCode: string,
    params: {
      name: string;
      amount: number; // in kobo
      interval: 'monthly' | 'quarterly' | 'annually';
      description?: string;
      currency?: string;
    },
  ): Promise<boolean> {
    if (!this.secretKey) return false;
    try {
      const res = await fetch(`${this.baseUrl}/plan/${planCode}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: params.name,
          amount: params.amount,
          interval: params.interval,
          description: params.description,
          currency: params.currency ?? 'NGN',
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.error(`Paystack update plan failed: ${data.message}`);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.error('Paystack update plan error', error instanceof Error ? error.stack : error);
      return false;
    }
  }

  /** Verify webhook signature. */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    if (!this.webhookSecret) return false;
    const crypto = require('crypto');
    const expected = crypto
      .createHmac('sha512', this.webhookSecret)
      .update(payload)
      .digest('hex');
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  }

  private generateReference(): string {
    return `stoq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
}