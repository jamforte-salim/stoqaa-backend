import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class RegisterOwnerDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty() @IsEmail() email: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiProperty({ minLength: 8, description: 'Min 8 chars with uppercase, lowercase, and number' })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password: string;
}

export class LoginDto {
  @ApiPropertyOptional({ description: 'Owner/manager may log in by email' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty() @IsString() password: string;
}

export class StaffLoginDto {
  @ApiProperty({ description: 'Store public id (e.g. 0099889)' })
  @IsString()
  storeId: string;

  @ApiProperty()
  @IsString() username: string;
  @ApiProperty() @IsString() password: string;
}

export class RefreshTokenDto {
  @ApiProperty() @IsString() refreshToken: string;
}
