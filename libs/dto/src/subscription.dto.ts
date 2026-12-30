import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BillingCycle,
  SubscriptionStatus,
  SubscriptionTier,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class SubscriptionPlansQueryDto {
  @ApiPropertyOptional({ enum: SubscriptionTier })
  @IsOptional()
  @IsEnum(SubscriptionTier)
  tier?: SubscriptionTier;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class CreatePlanDto {
  @ApiProperty({ enum: SubscriptionTier, example: SubscriptionTier.STARTER })
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;

  @ApiProperty({ enum: BillingCycle, example: BillingCycle.MONTHLY })
  @IsEnum(BillingCycle)
  billingCycle: BillingCycle;

  @ApiProperty({ example: 'Starter Monthly' })
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 4900 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 'NGN' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiProperty({
    description:
      'Per-role seat limits, e.g. { "MANAGER": 1, "CASHIER": 2, "ACCOUNTANT": 0 }. Missing role = unlimited.',
    example: { MANAGER: 1, CASHIER: 2, INVENTORY_MANAGER: 1, ACCOUNTANT: 0 },
  })
  @IsObject()
  seats: Record<string, number>;

  @ApiProperty({
    description:
      'Feature gating config as an object, e.g. { "sales_history_months": 6, "data_export": false, "multi_store_dashboard": false, "inventory_adjustment": "basic", "reports": "basic", "receipt_customization": "basic", "allowed_product_roles": ["ADMIN", "MANAGER"] }.',
    example: {
      sales_history_months: 6,
      data_export: false,
      multi_store_dashboard: false,
      inventory_adjustment: 'basic',
      reports: 'basic',
      receipt_customization: 'basic',
      allowed_product_roles: ['ADMIN', 'MANAGER'],
    },
  })
  @IsObject()
  features: Record<string, unknown>;

  @ApiProperty({
    description: 'Human-readable sentences describing what the plan includes.',
    example: [
      'Includes 1 store.',
      'Includes 2 POS terminals.',
      'Includes 4 staff seats (excluding the Owner): 1 Manager, 2 Cashiers and 1 Inventory Officer.',
    ],
  })
  @IsArray()
  @IsString({ each: true })
  featuresSentence: string[];

  @ApiPropertyOptional({
    description:
      'Free trial length in days granted to new stores on this plan.',
    example: 14,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  trialDays?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class PlanResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ enum: SubscriptionTier, example: SubscriptionTier.STARTER })
  tier: SubscriptionTier;

  @ApiProperty({ enum: BillingCycle, example: BillingCycle.MONTHLY })
  billingCycle: BillingCycle;

  @ApiProperty({ example: 'Starter' })
  name: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiPropertyOptional({ example: 4900 })
  priceMonthly?: number;

  @ApiPropertyOptional({ example: 49000 })
  priceAnnual?: number;

  @ApiPropertyOptional({ example: 'NGN' })
  currency?: string;

  @ApiPropertyOptional({
    description: 'Paystack plan code (e.g. PLN_gx2wn530m0i3w3m).',
    example: 'PLN_gx2wn530m0i3w3m',
  })
  planCode?: string;

  @ApiPropertyOptional({
    description: 'Per-role seat limits.',
    example: { MANAGER: 1, CASHIER: 2, INVENTORY_MANAGER: 1, ACCOUNTANT: 0 },
  })
  seats?: Record<string, number>;

  @ApiPropertyOptional({
    description: 'Feature gating config as an object.',
    example: {
      sales_history_months: 6,
      data_export: false,
      multi_store_dashboard: false,
      inventory_adjustment: 'basic',
      reports: 'basic',
      receipt_customization: 'basic',
      allowed_product_roles: ['ADMIN', 'MANAGER'],
    },
  })
  features?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Human-readable sentences describing what the plan includes.',
    example: ['Includes 1 store.', 'Includes 2 POS terminals.'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  featuresSentence?: string[];

  @ApiPropertyOptional({ example: 14 })
  trialDays?: number;

  @ApiPropertyOptional({ default: true })
  isActive?: boolean;

  @ApiPropertyOptional()
  createdAt?: Date;

  @ApiPropertyOptional()
  updatedAt?: Date;
}

export class UpdatePlanDto {
  @ApiPropertyOptional({ example: 'Starter' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 4900 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ example: 'NGN' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({
    description: 'Per-role seat limits. Missing role = unlimited.',
    example: { MANAGER: 1, CASHIER: 2, INVENTORY_MANAGER: 1, ACCOUNTANT: 0 },
  })
  @IsOptional()
  @IsObject()
  seats?: Record<string, number>;

  @ApiPropertyOptional({
    description: 'Feature gating config as an object.',
    example: {
      sales_history_months: 6,
      data_export: false,
      multi_store_dashboard: false,
      inventory_adjustment: 'basic',
      reports: 'basic',
      receipt_customization: 'basic',
      allowed_product_roles: ['ADMIN', 'MANAGER'],
    },
  })
  @IsOptional()
  @IsObject()
  features?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Human-readable sentences describing what the plan includes.',
    example: ['Includes 1 store.', 'Includes 2 POS terminals.'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  featuresSentence?: string[];

  @ApiPropertyOptional({
    description: 'Free trial length in days.',
    example: 14,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  trialDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ChangeSubscriptionDto {
  @ApiProperty({ enum: SubscriptionTier, example: SubscriptionTier.PRO })
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;

  @ApiProperty({ enum: BillingCycle, example: BillingCycle.MONTHLY })
  @IsEnum(BillingCycle)
  billingCycle: BillingCycle;
}

export class CreateSubscriptionDto {
  @ApiProperty({
    description: 'Plan UUID to subscribe to (monthly or annual plan)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsString()
  @IsNotEmpty()
  planId: string;

  @ApiProperty({
    description:
      'If true, start a free trial without payment (no Paystack customer/subscription created). Can only be used once per store.',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  freeTrial?: boolean;
}

export class SubscriptionDetailsDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ example: 'PRO' })
  tier: SubscriptionTier;

  @ApiProperty({ example: 'MONTHLY' })
  billingCycle: BillingCycle;

  @ApiProperty({ example: 'ACTIVE' })
  status: SubscriptionStatus;

  @ApiPropertyOptional({
    description: 'Paystack customer code',
    example: 'CUS_00w4ath3e2ukno4',
  })
  paystackCustomerId?: string;

  @ApiPropertyOptional({
    description: 'Paystack subscription code',
    example: 'SUB_fq7dbe8tju0i1v8',
  })
  paystackSubscriptionId?: string;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  currentPeriodEnd?: Date;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  trialEndsAt?: Date;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  gracePeriodEndsAt?: Date;

  @ApiPropertyOptional()
  createdAt?: Date;

  @ApiPropertyOptional()
  updatedAt?: Date;
}

export class CancelSubscriptionDto {
  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  immediate?: boolean;
}

export class PaymentFailureDto {
  @ApiProperty({ example: 'inv_1234567890' })
  @IsString()
  invoiceId: string;

  @ApiPropertyOptional({ example: 'insufficient_funds' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class SubscriptionResponseDto {
  @ApiProperty({ example: 'ACTIVE' })
  status: SubscriptionStatus;

  @ApiProperty({ example: 'PRO' })
  tier: SubscriptionTier;

  @ApiProperty({ example: 'MONTHLY' })
  billingCycle: BillingCycle;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  currentPeriodEnd?: Date;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  trialEndsAt?: Date;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  gracePeriodEndsAt?: Date;

  @ApiPropertyOptional({
    description: 'Whether the store is in restricted mode',
  })
  restricted: boolean;

  @ApiPropertyOptional({ description: 'Days remaining in grace period' })
  graceDaysRemaining?: number;
}

/** Current store-owner subscription with the next billing date. */
export class SubscriptionCurrentResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ example: 'PRO' })
  tier: SubscriptionTier;

  @ApiProperty({ example: 'MONTHLY' })
  billingCycle: BillingCycle;

  @ApiProperty({ example: 'ACTIVE' })
  status: SubscriptionStatus;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  currentPeriodStart?: Date;

  @ApiPropertyOptional({
    description: 'Next billing date (end of the current billing period, or trial end for trials).',
    example: '2026-12-26T00:00:00Z',
  })
  nextBillingDate?: Date;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  trialEndsAt?: Date;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  gracePeriodEndsAt?: Date;

  @ApiPropertyOptional()
  planId?: string;

  @ApiPropertyOptional({ example: 'NGN' })
  currency?: string;

  @ApiPropertyOptional()
  createdAt?: Date;

  @ApiPropertyOptional()
  updatedAt?: Date;
}

export enum BillingRecordStatus {
  PAID = 'PAID',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  PENDING = 'PENDING',
}

export class BillingHistoryItemDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ example: 4900 })
  amount: number;

  @ApiProperty({ example: 'NGN' })
  currency: string;

  @ApiProperty({ enum: BillingRecordStatus, example: BillingRecordStatus.PAID })
  status: BillingRecordStatus;

  @ApiPropertyOptional({ example: 'inv_1234567890' })
  invoiceId?: string;

  @ApiPropertyOptional({ example: 'Monthly subscription renewal' })
  description?: string;

  @ApiPropertyOptional({ example: '2026-11-27T00:00:00Z' })
  periodStart?: Date;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  periodEnd?: Date;

  @ApiPropertyOptional({ example: '2026-12-26T00:00:00Z' })
  billedAt?: Date;

  @ApiPropertyOptional()
  createdAt?: Date;
}

export class BillingHistoryQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class BillingHistoryResponseDto {
  @ApiProperty({ example: 'Billing history retrieved' })
  message: string;

  @ApiProperty({ type: [BillingHistoryItemDto] })
  data: BillingHistoryItemDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiPropertyOptional()
  metadata?: Record<string, unknown>;
}
