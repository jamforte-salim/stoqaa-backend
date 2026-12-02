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
  @ApiPropertyOptional({
    description:
      'Required for non-cashier staff (manager, inventory manager, accountant). Auto-generated if omitted. Not used for cashiers.',
    example: 'johvi4821',
  })
  @IsOptional()
  @IsString()
  username?: string;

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

  @ApiProperty({ enum: UserRole, example: UserRole.CASHIER })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiPropertyOptional({
    description: 'Required for non-cashier staff. Email for login.',
    example: 'john@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;
}

export class UpdateStaffDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional({ example: 'inventory23' })
  @IsOptional()
  @IsString()
  username?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;
  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() stockPin?: string;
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
}
