import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsBoolean } from 'class-validator';
import { CreateStaffDto } from './user.dto';

export class CreateStoreDto {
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

  @ApiProperty({ example: 'Lagos — Victoria Island' })
  @IsString()
  name: string;

  @ApiProperty({
    example: 'VI',
    description: 'Short location label for store id / username generation',
  })
  @IsString()
  location: string;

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
  @ApiProperty({ example: 'NGN' }) @IsString() @Length(2, 5) currency: string;
}

export class UpdateStoreDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional({
    description: 'Short location label (used in store id / usernames)',
  })
  @IsOptional()
  @IsString()
  location?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() currency?: string;
  @ApiPropertyOptional({ description: 'Deactivate location without deleting' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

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
}

export class BulkCreateStaffDto {
  @ApiProperty({ type: [CreateStaffDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateStaffDto)
  members: CreateStaffDto[];
}
