import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  loginWelcomeTemplate,
  paymentFailureEmailTemplate,
  staffCredentialsTemplate,
  storeActivatedTemplate,
  storeVerificationTemplate,
  trialExpiryEmailTemplate,
  trialEndingSoonEmailTemplate,
  inventoryAdjustmentCodeTemplate,
} from './mail.templates';

interface SendParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SendStoreVerificationParams {
  to: string;
  storeName: string;
  code: string;
  expiresAt: Date;
}

export interface SendLoginWelcomeParams {
  to: string;
  name: string;
  role: string;
  loginAt: Date;
}

export interface SendPaymentFailureEmailParams {
  to: string;
  storeName: string;
  invoiceId: string;
  reason: string;
  retryEndsAt: Date;
}

export interface SendStoreActivatedParams {
  to: string;
  storeName: string;
  ownerName: string;
  storeId: string;
}

export interface SendStaffCredentialsParams {
  to: string;
  storeName: string;
  ownerName: string;
  staffName: string;
  username: string;
  password: string;
}

export interface SendTrialExpiryEmailParams {
  to: string;
  storeName: string;
  trialEndsAt: Date;
}

export interface SendTrialEndingSoonEmailParams {
  to: string;
  storeName: string;
  trialEndsAt: Date;
}

export interface SendInventoryAdjustmentCodeParams {
  to: string;
  storeName: string;
  code: string;
  productName: string;
  adjustmentType: string;
  quantity?: number;
  newQuantity?: number;
  expiresAt: Date;
  appUrl?: string;
}

/**
 * Transactional email delivery through Resend (https://resend.com).
 *
 * Uses the Resend REST API directly (Node 22 global fetch) so the app does not
 * need the `resend` npm package. Configure with:
 *   RESEND_API_KEY  – Resend API key
 *   FROM_EMAIL      – verified sender, e.g. "Stoqaa <no-reply@yourdomain.com>"
 *   APP_URL         – optional link included in templates
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly apiKey?: string;
  private readonly fromEmail: string;
  private readonly appUrl?: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey =
      this.config.get<string>('RESEND_API_KEY') ?? process.env.RESEND_API_KEY;
    this.fromEmail =
      this.config.get<string>('FROM_EMAIL') ??
      process.env.FROM_EMAIL ??
      'Stoqaa <onboarding@resend.dev>';
    this.appUrl = this.config.get<string>('APP_URL') ?? process.env.APP_URL;

    if (!this.apiKey) {
      this.logger.warn(
        'RESEND_API_KEY is not set — outbound email is disabled.',
      );
    }
  }

  /** True when an API key is configured. */
  get enabled(): boolean {
    return Boolean(this.apiKey);
  }

  /** Send the store activation verification code email. */
  async sendStoreVerification(
    params: SendStoreVerificationParams,
  ): Promise<boolean> {
    const { subject, html } = storeVerificationTemplate({
      storeName: params.storeName,
      code: params.code,
      expiresAt: params.expiresAt,
      appUrl: this.appUrl,
    });
    const sent = await this.send({ to: params.to, subject, html });
    if (sent) {
      this.logger.log(`Store verification email sent to ${params.to}`);
    }
    return sent;
  }

  /** Send the store activated confirmation email (after successful verification). */
  async sendStoreActivated(params: SendStoreActivatedParams): Promise<boolean> {
    const { subject, html } = storeActivatedTemplate({
      storeName: params.storeName,
      ownerName: params.ownerName,
      storeId: params.storeId,
      appUrl: this.appUrl,
    });
    const sent = await this.send({ to: params.to, subject, html });
    if (sent) {
      this.logger.log(`Store activation email sent to ${params.to}`);
    }
    return sent;
  }

  /** Send staff credentials email (non-cashier staff added with temp password). */
  async sendStaffCredentials(
    params: SendStaffCredentialsParams,
  ): Promise<boolean> {
    const { subject, html } = staffCredentialsTemplate({
      storeName: params.storeName,
      ownerName: params.ownerName,
      staffName: params.staffName,
      username: params.username,
      password: params.password,
      appUrl: this.appUrl,
    });
    const sent = await this.send({ to: params.to, subject, html });
    if (sent) {
      this.logger.log(`Staff credentials email sent to ${params.to}`);
    }
    return sent;
  }

  /** Send the welcome back / login notification email. */
  async sendLoginWelcome(params: SendLoginWelcomeParams): Promise<boolean> {
    const { subject, html } = loginWelcomeTemplate({
      name: params.name,
      email: params.to,
      role: params.role,
      loginAt: params.loginAt,
      appUrl: this.appUrl,
    });
    const sent = await this.send({ to: params.to, subject, html });
    if (sent) {
      this.logger.log(`Login welcome email sent to ${params.to}`);
    }
    return sent;
  }

  /** Send the payment failure notice email (3-day retry window). */
  async sendPaymentFailureEmail(
    params: SendPaymentFailureEmailParams,
  ): Promise<boolean> {
    const { subject, html } = paymentFailureEmailTemplate({
      storeName: params.storeName,
      invoiceId: params.invoiceId,
      reason: params.reason,
      retryEndsAt: params.retryEndsAt,
      appUrl: this.appUrl,
    });
    const sent = await this.send({ to: params.to, subject, html });
    if (sent) {
      this.logger.log(`Payment failure email sent to ${params.to}`);
    }
    return sent;
  }

  /** Send the trial expiry notice email (ask store owner to subscribe). */
  async sendTrialExpiryEmail(
    params: SendTrialExpiryEmailParams,
  ): Promise<boolean> {
    const { subject, html } = trialExpiryEmailTemplate({
      storeName: params.storeName,
      trialEndsAt: params.trialEndsAt,
      appUrl: this.appUrl,
    });
    const sent = await this.send({ to: params.to, subject, html });
    if (sent) {
      this.logger.log(`Trial expiry email sent to ${params.to}`);
    }
    return sent;
  }

  /** Send the trial ending soon notice email (5 days before expiry). */
  async sendTrialEndingSoonEmail(
    params: SendTrialEndingSoonEmailParams,
  ): Promise<boolean> {
    const { subject, html } = trialEndingSoonEmailTemplate({
      storeName: params.storeName,
      trialEndsAt: params.trialEndsAt,
      appUrl: this.appUrl,
    });
    const sent = await this.send({ to: params.to, subject, html });
    if (sent) {
      this.logger.log(`Trial ending soon email sent to ${params.to}`);
    }
    return sent;
  }

  /** Send inventory adjustment verification code email. */
  async sendInventoryAdjustmentCode(
    params: SendInventoryAdjustmentCodeParams,
  ): Promise<boolean> {
    const { subject, html } = inventoryAdjustmentCodeTemplate({
      storeName: params.storeName,
      code: params.code,
      productName: params.productName,
      adjustmentType: params.adjustmentType,
      quantity: params.quantity,
      newQuantity: params.newQuantity,
      expiresAt: params.expiresAt,
      appUrl: this.appUrl,
    });
    const sent = await this.send({ to: params.to, subject, html });
    if (sent) {
      this.logger.log(`Inventory adjustment code sent to ${params.to}`);
    }
    return sent;
  }

  /** Low-level send. Returns false (never throws) when disabled or on failure. */
  async send({ to, subject, html, text }: SendParams): Promise<boolean> {
    if (!this.apiKey) {
      this.logger.warn(`Email not sent (disabled) to ${to}: ${subject}`);
      return false;
    }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromEmail,
          to: [to],
          subject,
          html,
          ...(text ? { text } : {}),
        }),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        this.logger.error(
          `Resend request failed (${res.status}) for ${to}: ${detail}`,
        );
        return false;
      }
      return true;
    } catch (error) {
      this.logger.error(
        `Resend request errored for ${to}`,
        error instanceof Error ? error.stack : error,
      );
      return false;
    }
  }
}
