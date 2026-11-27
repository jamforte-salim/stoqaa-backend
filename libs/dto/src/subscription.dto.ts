import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BillingCycle, SubscriptionStatus, SubscriptionTier } from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreatePlanDto {
  @ApiProperty({ enum: SubscriptionTier, example: SubscriptionTier.STARTER })
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;

  @ApiProperty({ example: 'Starter' })
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 4900 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceMonthly?: number;

  @ApiPropertyOptional({ example: 49000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceAnnual?: number;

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
      'Feature gating config, e.g. { "reports": true, "data_export": false, "sales_history_days": 180 }.',
    example: { reports: true, data_export: false, sales_history_days: 180 },
  })
  @IsObject()
  features: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Free trial length in days granted to new stores on this plan.',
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
    description: 'Feature gating config.',
    example: { reports: true, data_export: false, sales_history_days: 180 },
  })
  features?: Record<string, unknown>;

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
  priceMonthly?: number;

  @ApiPropertyOptional({ example: 49000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceAnnual?: number;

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
    description: 'Feature gating config.',
    example: { reports: true, data_export: false, sales_history_days: 180 },
  })
  @IsOptional()
  @IsObject()
  features?: Record<string, unknown>;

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
    description: 'Email of the customer (store owner) to subscribe',
    example: 'owner@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'Plan tier to subscribe to',
    enum: SubscriptionTier,
    example: SubscriptionTier.PRO,
  })
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;

  @ApiProperty({
    description: 'Billing cycle',
    enum: BillingCycle,
    example: BillingCycle.MONTHLY,
  })
  @IsEnum(BillingCycle)
  billingCycle: BillingCycle;

  @ApiPropertyOptional({
    description: 'Optional first name of the customer',
    example: 'John',
  })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({
    description: 'Optional last name of the customer',
    example: 'Doe',
  })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({
    description: 'Optional phone number of the customer',
    example: '+2348012345678',
  })
  @IsOptional()
  @IsString()
  phone?: string;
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

  @ApiPropertyOptional({ description: 'Whether the store is in restricted mode' })
  restricted: boolean;

  @ApiPropertyOptional({ description: 'Days remaining in grace period' })
  graceDaysRemaining?: number;
}