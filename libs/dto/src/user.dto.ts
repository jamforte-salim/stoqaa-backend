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
<<<<<<< HEAD
  @ApiProperty({ example: 'John Ade' })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description:
      'Auto-generated if omitted: 3 letters of name + 3 of location + 4 digits (see GET .../staff/preview)',
=======
  @ApiPropertyOptional({
    description: 'Required for non-cashier staff. Auto-generated if omitted.',
>>>>>>> feature-x
    example: 'johvi4821',
  })
  @IsOptional()
  @IsString()
  username?: string;

<<<<<<< HEAD
  @ApiProperty({
    description: 'Six unique digits used for staff sign-in',
    example: '482917',
  })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  signInPin: string;
=======
  @ApiPropertyOptional({
    description:
      'Required for cashiers. 4-digit id unique within the store (auto-generated if omitted).',
    example: '0001',
  })
  @IsOptional()
  @IsString()
  @Length(4, 4)
  @Matches(/^\d{4}$/)
  cashierId?: string;

  @ApiPropertyOptional({
    description: 'Required for cashiers. 4-digit checkout PIN.',
    example: '4829',
  })
  @IsOptional()
  @IsString()
  @Length(4, 4)
  @Matches(/^\d{4}$/)
  checkoutPin?: string;

  @ApiPropertyOptional({
    description:
      'Required for non-cashier staff (manager, inventory manager, accountant). Temporary password for email login.',
    example: 'TempPass123',
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;
>>>>>>> feature-x

  @ApiProperty({ enum: UserRole, example: UserRole.CASHIER })
  @IsEnum(UserRole)
  role: UserRole;

<<<<<<< HEAD
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;

  @ApiPropertyOptional({
    description: 'Optional stock PIN for inventory managers',
  })
  @IsOptional()
  @IsString()
  stockPin?: string;
=======
  @ApiPropertyOptional({
    description: 'Required for non-cashier staff. Email for login.',
    example: 'john@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;
>>>>>>> feature-x
}

export class UpdateStaffDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(6) password?: string;
  @ApiPropertyOptional({ enum: UserRole }) @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() stockPin?: string;
<<<<<<< HEAD
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(6, 6) signInPin?: string;
=======
  @ApiPropertyOptional({
    description: '4-digit checkout PIN (cashiers only)',
    example: '4829',
  })
  @IsOptional()
  @IsString()
  @Length(4, 4)
  @Matches(/^\d{4}$/)
  checkoutPin?: string;
  @ApiPropertyOptional({
    description: '4-digit cashier id (cashiers only)',
    example: '0001',
  })
  @IsOptional()
  @IsString()
  @Length(4, 4)
  @Matches(/^\d{4}$/)
  cashierId?: string;
>>>>>>> feature-x
}
