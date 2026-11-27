import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MinLength,
} from 'class-validator';

export class RegisterOwnerDto {
  @ApiProperty({ example: 'Ada Okonkwo' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'owner@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiPropertyOptional({ example: '08012345678' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({
<<<<<<< HEAD
    minLength: 8,
    description: 'Min 8 chars with uppercase, lowercase, and number',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
=======
    minLength: 6,
    description: 'Min 6 chars with uppercase, lowercase, and number',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
>>>>>>> feature-x
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password: string;
}

/** Admin and store owner only — email + password. */
export class LoginDto {
  @ApiProperty({ example: 'owner@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'Pass@123' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

<<<<<<< HEAD
/** Staff (manager, cashier, inventory manager, accountant) — username + 6-digit unique PIN. */
export class StaffLoginDto {
  @ApiProperty({
    description:
      'Auto-generated username: first 3 letters of name + 3 of location + 4 digits',
    example: 'johvi4821',
=======
/** Cashier only — store organization id + 4-digit cashier id. */
export class StaffLoginDto {
  @ApiProperty({
    description: 'Store organization id (e.g. BLELAG4821)',
    example: 'BLELAG4821',
  })
  @IsString()
  @IsNotEmpty()
  storeId: string;

  @ApiProperty({
    description: '4-digit cashier id assigned by store owner/manager',
    example: '0001',
  })
  @IsString()
  @IsNotEmpty()
  @Length(4, 4)
  @Matches(/^\d{4}$/)
  cashierId: string;
}

/** Staff roles (MANAGER, INVENTORY_MANAGER, ACCOUNTANT) — store id + username + temp password. */
export class StaffRoleLoginDto {
  @ApiProperty({
    description: 'Store organization id (e.g. BLELAG4821)',
    example: 'BLELAG4821',
  })
  @IsString()
  @IsNotEmpty()
  storeId: string;

  @ApiProperty({
    description: 'Staff username',
    example: 'demvi4821',
>>>>>>> feature-x
  })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({
<<<<<<< HEAD
    description: 'Six unique digits (no repeated digit)',
    example: '482917',
  })
  @IsString()
  @IsNotEmpty()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  signInPin: string;
=======
    description: 'Temporary password set when the staff member was added',
    example: 'Pass@123',
  })
  @IsString()
  @IsNotEmpty()
  password: string;
>>>>>>> feature-x
}

export class RefreshTokenDto {
  @ApiProperty() @IsString() refreshToken: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'owner@example.com' })
  @IsEmail()
  email: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  currentPassword: string;

<<<<<<< HEAD
  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
=======
  @ApiProperty({ minLength: 6 })
  @IsString()
  @MinLength(6)
>>>>>>> feature-x
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  newPassword: string;
}

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Token from the password reset link query string',
  })
  @IsString()
  token: string;

<<<<<<< HEAD
  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
=======
  @ApiProperty({ minLength: 6 })
  @IsString()
  @MinLength(6)
>>>>>>> feature-x
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password: string;
}
