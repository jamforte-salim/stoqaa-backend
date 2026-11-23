import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { IsEmail, IsOptional, IsString, Length, MinLength, IsNotEmpty } from 'class-validator';

export class CreateBusinessDto {
  @ApiProperty({
    example: 'Blessing Retail Group',
    description: 'Legal or trading name of the business',
  })
  @IsString()
  @MinLength(2)
  businessName: string;

  @ApiPropertyOptional({
    example: 'Ada Okonkwo',
    description: 'Full name of the store owner (updates your profile)',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  ownerName?: string;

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

  @ApiProperty({ example: 'hello@blessingretail.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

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
