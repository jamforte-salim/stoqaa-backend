import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
  MinLength,
} from 'class-validator';

export class CreateStaffDto {
  @ApiProperty({ example: 'John Ade' })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description:
      'Auto-generated if omitted: 3 letters of name + 3 of location + 4 digits (see GET .../staff/preview)',
    example: 'johvi4821',
  })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({
    description: 'Six unique digits used for staff sign-in',
    example: '482917',
  })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  signInPin: string;

  @ApiProperty({ enum: UserRole, example: UserRole.CASHIER })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;

  @ApiPropertyOptional({
    description: 'Optional stock PIN for inventory managers',
  })
  @IsOptional()
  @IsString()
  stockPin?: string;
}

export class UpdateStaffDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(6) password?: string;
  @ApiPropertyOptional({ enum: UserRole }) @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() stockPin?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(6, 6) signInPin?: string;
}
