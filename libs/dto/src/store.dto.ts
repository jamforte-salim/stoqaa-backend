import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
<<<<<<< HEAD
  IsInt,
  IsOptional,
  IsString,
  Length,
=======
  IsOptional,
  IsString,
  Length,
  Matches,
>>>>>>> feature-x
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsBoolean } from 'class-validator';
import { CreateStaffDto } from './user.dto';

export class CreateStoreDto {
<<<<<<< HEAD
  @ApiProperty({ description: 'Business this location belongs to' })
  @Type(() => Number)
  @IsInt()
  businessId: number;

  @ApiPropertyOptional({
    example: 'BLELAG4821',
    description:
      'Omit to auto-generate from business name + location (BBB+LLL+####)',
  })
  @IsOptional()
  @IsString()
  organizationId?: string;
=======
  @ApiProperty({ description: 'Business UUID this location belongs to' })
  @IsString()
  businessId: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Lagos — Victoria Island' })
  @IsString()
  name: string;

<<<<<<< HEAD
  @ApiProperty({
    example: 'VI',
    description: 'Short location label for store id / username generation',
  })
  @IsString()
  location: string;

=======
>>>>>>> feature-x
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
<<<<<<< HEAD
  @ApiProperty({ example: 'NGN' }) @IsString() @Length(2, 5) currency: string;
=======

  @ApiPropertyOptional({ example: 'NGN' })
  @IsOptional()
  @IsString()
  @Length(2, 5)
  currency?: string;
>>>>>>> feature-x
}

export class UpdateStoreDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
<<<<<<< HEAD
  @ApiPropertyOptional({
    description: 'Short location label (used in store id / usernames)',
  })
  @IsOptional()
  @IsString()
  location?: string;
=======
>>>>>>> feature-x
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() currency?: string;
  @ApiPropertyOptional({ description: 'Deactivate location without deleting' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

<<<<<<< HEAD
/** Create store + optional initial staff (manager, cashiers, etc.) in one step. */
export class CreateStoreWithTeamDto extends CreateStoreDto {
  @ApiPropertyOptional({
    type: [CreateStaffDto],
    description:
      'Optional staff to add immediately after the store is created',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateStaffDto)
  staff?: CreateStaffDto[];
=======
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
>>>>>>> feature-x
}

export class BulkCreateStaffDto {
  @ApiProperty({ type: [CreateStaffDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateStaffDto)
  members: CreateStaffDto[];
}
