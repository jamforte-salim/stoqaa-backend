import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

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
      this.config.get<string>('PAYSTACK_SECRET_KEY') ??
      process.env.PAYSTACK_SECRET_KEY;
    this.publicKey =
      this.config.get<string>('PAYSTACK_PUBLIC_KEY') ??
      process.env.PAYSTACK_PUBLIC_KEY;
    this.webhookSecret =
      this.config.get<string>('PAYSTACK_WEBHOOK_SECRET') ??
      process.env.PAYSTACK_WEBHOOK_SECRET;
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
    channels?: string[];
  }): Promise<
    | {
        success: true;
        data: {
          authorizationUrl: string;
          accessCode: string;
          reference: string;
        };
      }
    | { success: false; error: string }
  > {
    if (!this.secretKey) {
      this.logger.warn(
        'Paystack not configured — cannot initialize transaction',
      );
      return { success: false, error: 'Paystack not configured' };
    }
    const body = {
      email: params.email,
      amount: params.amount,
      currency: params.currency ?? 'NGN',
      reference: params.reference ?? this.generateReference(),
      callback_url: params.callbackUrl,
      metadata: params.metadata,
      plan: params.plan,
      channels: params.channels ?? [
        'card',
        'bank',
        'ussd',
        'qr',
        'mobile_money',
        'bank_transfer',
      ],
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
        this.logger.error(
          `Paystack init failed: ${data.message ?? JSON.stringify(data)}`,
        );
        return {
          success: false,
          error: data.message ?? 'Paystack initialize failed',
        };
      }
      return {
        success: true,
        data: {
          authorizationUrl: data.data.authorization_url,
          accessCode: data.data.access_code,
          reference: data.data.reference,
        },
      };
    } catch (error) {
      this.logger.error(
        'Paystack init error',
        error instanceof Error ? error.stack : error,
      );
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /** Verify a transaction by reference. Returns the transaction object or null. */
  async verifyTransaction(reference: string): Promise<any | null> {
    if (!this.secretKey) return null;
    try {
      const res = await fetch(
        `${this.baseUrl}/transaction/verify/${reference}`,
        {
          headers: { Authorization: `Bearer ${this.secretKey}` },
        },
      );
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.warn(
          `Paystack verify failed for ${reference}: ${data.message}`,
        );
        return null;
      }
      return data.data;
    } catch (error) {
      this.logger.error(
        `Paystack verify error for ${reference}`,
        error instanceof Error ? error.stack : error,
      );
      return null;
    }
  }

  /** List all banks (for bank account configuration). */
  async listBanks(): Promise<any | null> {
    if (!this.secretKey) return null;
    try {
      const res = await fetch(`${this.baseUrl}/bank`, {
        headers: { Authorization: `Bearer ${this.secretKey}` },
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.error(`Paystack list banks failed: ${data.message}`);
        return null;
      }
      return data.data; // [{ code, name, ... }]
    } catch (error) {
      this.logger.error(
        'Paystack list banks error',
        error instanceof Error ? error.stack : error,
      );
      return null;
    }
  }

  /**
   * Resolve/verify a bank account number. Returns the account name and bank
   * details so the owner can confirm the account before saving.
   * Note: Paystack's /bank/resolve is a GET with query params and returns
   * { account_number, account_name } (no bank object).
   */
  async resolveAccount(params: {
    accountNumber: string;
    bankCode: string;
  }): Promise<any | null> {
    if (!this.secretKey) return null;
    try {
      const url =
        `${this.baseUrl}/bank/resolve` +
        `?account_number=${encodeURIComponent(params.accountNumber)}` +
        `&bank_code=${encodeURIComponent(params.bankCode)}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${this.secretKey}` },
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.error(`Paystack resolve account failed: ${data.message}`);
        return null;
      }
      return data.data; // { account_number, account_name }
    } catch (error) {
      this.logger.error(
        'Paystack resolve account error',
        error instanceof Error ? error.stack : error,
      );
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
      this.logger.error(
        'Paystack create plan error',
        error instanceof Error ? error.stack : error,
      );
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
      this.logger.error(
        'Paystack update plan error',
        error instanceof Error ? error.stack : error,
      );
      return false;
    }
  }

  /** Verify webhook signature. */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    if (!this.webhookSecret) return false;
    const expected = crypto
      .createHmac('sha512', this.webhookSecret)
      .update(payload)
      .digest('hex');
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected),
    );
  }

  /** Create a customer on Paystack. Returns customer code. */
  async createCustomer(params: {
    email: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  }): Promise<string | null> {
    if (!this.secretKey) return null;
    try {
      const res = await fetch(`${this.baseUrl}/customer`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: params.email,
          first_name: params.firstName,
          last_name: params.lastName,
          phone: params.phone,
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.error(`Paystack create customer failed: ${data.message}`);
        return null;
      }
      return data.data.customer_code;
    } catch (error) {
      this.logger.error(
        'Paystack create customer error',
        error instanceof Error ? error.stack : error,
      );
      return null;
    }
  }

  /** Create a subscription on Paystack. Returns subscription object. */
  async createSubscription(params: {
    customer: string; // customer code
    plan: string; // plan code
    authorization?: string; // authorization code
    startDate?: string; // ISO date string
  }): Promise<any | null> {
    if (!this.secretKey) return null;
    try {
      const res = await fetch(`${this.baseUrl}/subscription`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customer: params.customer,
          plan: params.plan,
          authorization: params.authorization,
          start_date: params.startDate,
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.error(
          `Paystack create subscription failed: ${data.message}`,
        );
        return null;
      }
      return data.data;
    } catch (error) {
      this.logger.error(
        'Paystack create subscription error',
        error instanceof Error ? error.stack : error,
      );
      return null;
    }
  }

  /** Disable (cancel) a subscription on Paystack. */
  async disableSubscription(
    subscriptionCode: string,
    token?: string,
  ): Promise<any | null> {
    if (!this.secretKey) return null;
    try {
      const res = await fetch(`${this.baseUrl}/subscription/disable`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: subscriptionCode,
          token,
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.error(
          `Paystack disable subscription failed: ${data.message}`,
        );
        return null;
      }
      return data.data;
    } catch (error) {
      this.logger.error(
        'Paystack disable subscription error',
        error instanceof Error ? error.stack : error,
      );
      return null;
    }
  }

  /** Fetch a subscription from Paystack. */
  async getSubscription(subscriptionCodeOrId: string): Promise<any | null> {
    if (!this.secretKey) return null;
    try {
      const res = await fetch(
        `${this.baseUrl}/subscription/${subscriptionCodeOrId}`,
        {
          headers: { Authorization: `Bearer ${this.secretKey}` },
        },
      );
      const data = (await res.json()) as any;
      if (!res.ok || !data.status) {
        this.logger.warn(`Paystack get subscription failed: ${data.message}`);
        return null;
      }
      return data.data;
    } catch (error) {
      this.logger.error(
        'Paystack get subscription error',
        error instanceof Error ? error.stack : error,
      );
      return null;
    }
  }

  private generateReference(): string {
    return `stoq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
}
