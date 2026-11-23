import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsBoolean } from 'class-validator';
import { CreateStaffDto } from './user.dto';

export class CreateStoreDto {
  @ApiProperty({ description: 'Business UUID this location belongs to' })
  @IsString()
  businessId: string;

  @ApiProperty({ example: 'Lagos — Victoria Island' })
  @IsString()
  name: string;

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

  @ApiPropertyOptional({ example: 'NGN' })
  @IsOptional()
  @IsString()
  @Length(2, 5)
  currency?: string;
}

export class UpdateStoreDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() currency?: string;
  @ApiPropertyOptional({ description: 'Deactivate location without deleting' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class VerifyStoreDto {
  @ApiProperty({
    description: 'Store UUID (id) returned when the store was created',
  })
  @IsString()
  storeId: string;

  @ApiProperty({
    description: 'Verification code emailed to the store owner',
    example: '482917',
  })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;
}

export class BulkCreateStaffDto {
  @ApiProperty({ type: [CreateStaffDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateStaffDto)
  members: CreateStaffDto[];
}
