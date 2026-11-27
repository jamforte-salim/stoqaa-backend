import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
<<<<<<< HEAD
import { IsEmail, IsOptional, IsString, Length, MinLength } from 'class-validator';
=======
import { SubscriptionTier } from '@prisma/client';

import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MinLength,
  IsNotEmpty,
} from 'class-validator';
>>>>>>> feature-x

export class CreateBusinessDto {
  @ApiProperty({
    example: 'Blessing Retail Group',
    description: 'Legal or trading name of the business',
  })
  @IsString()
  @MinLength(2)
  businessName: string;

<<<<<<< HEAD
  @ApiProperty({
    example: 'Ada Okonkwo',
    description: 'Full name of the store owner (updates your profile)',
  })
  @IsString()
  @MinLength(2)
  ownerName: string;
=======
  @ApiPropertyOptional({
    example: 'Ada Okonkwo',
    description: 'Full name of the store owner (updates your profile)',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  ownerName?: string;

  @ApiPropertyOptional({
    enum: SubscriptionTier,
    description: 'Subscription plan tier to start the business with. If omitted, a 14-day Pro trial is started.',
  })
  @IsOptional()
  @IsEnum(SubscriptionTier)
  planId?: SubscriptionTier;

  @ApiPropertyOptional({
    description: 'Paystack payment reference from a successful transaction. Required for paid tiers (STARTER, PRO, ENTERPRISE).',
    example: 'stoq_1234567890_abc123',
  })
  @IsOptional()
  @IsString()
  paymentReference?: string;
>>>>>>> feature-x

  @ApiPropertyOptional({ example: 'Retail & Supermarket' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: 'Nigeria' })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({ example: 'Lagos' })
  @IsOptional()
  @IsString()
  stateCity?: string;

  @ApiPropertyOptional({ example: '12 Admiralty Way, Lekki' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: '08012345678' })
  @IsOptional()
  @IsString()
  phone?: string;

<<<<<<< HEAD
  @ApiPropertyOptional({ example: 'hello@blessingretail.com' })
  @IsOptional()
  @IsEmail()
  email?: string;
=======
  @ApiProperty({ example: 'hello@blessingretail.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'NGN', default: 'NGN' })
  @IsString()
  @Length(2, 5)
  currency: string;
}

export class UpdateBusinessDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  stateCity?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 5)
  currency?: string;
}
