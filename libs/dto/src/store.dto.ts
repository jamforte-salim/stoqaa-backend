import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreateStaffDto } from './user.dto';

export class CreateStoreDto {
  @ApiProperty({
    example: 'SQAA-0123',
    description: 'Pre-generated organization ID from GET /stores/generate-id',
  })
  @IsString()
  organizationId: string;

  @ApiProperty()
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
  @ApiProperty({ example: 'NGN' }) @IsString() @Length(2, 5) currency: string;
}

export class UpdateStoreDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() currency?: string;
}

export class BulkCreateStaffDto {
  @ApiProperty({ type: [CreateStaffDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateStaffDto)
  members: CreateStaffDto[];
}
