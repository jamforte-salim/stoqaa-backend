import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

export class AuthUserSummaryDto {
<<<<<<< HEAD
  @ApiProperty({ example: 1 })
  id: number;
=======
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Ada Okonkwo' })
  name: string;

  @ApiPropertyOptional({ example: 'owner@example.com' })
  email?: string | null;

  @ApiPropertyOptional({ example: '08012345678' })
  phone?: string | null;

  @ApiProperty({ enum: UserRole, example: UserRole.STORE_OWNER })
  role: UserRole;

  @ApiPropertyOptional({
<<<<<<< HEAD
    description: 'Numeric store id when scoped to a location',
    example: 3,
  })
  storeId?: number | null;
=======
    description: 'Store UUID when scoped to a location',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  storeId?: string | null;
>>>>>>> feature-x

  @ApiPropertyOptional({ example: 'johvi4821' })
  username?: string | null;

  @ApiProperty({ example: true })
  isOnline: boolean;
}

export class AuthTokensDataDto {
  @ApiProperty({
    description: 'JWT access token (Bearer)',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;

  @ApiProperty({
    description: 'Opaque refresh token for POST /auth/refresh',
    example: 'a1b2c3d4e5f6...',
  })
  refreshToken: string;

  @ApiProperty({ type: AuthUserSummaryDto })
  user: AuthUserSummaryDto;
<<<<<<< HEAD
=======

  @ApiPropertyOptional({
    description:
      'Current onboarding step for store owners: CREATE_BUSINESS, CREATE_STORE, or COMPLETED when onboarding is finished',
    example: 'CREATE_STORE',
  })
  onboardingStep?: string;
>>>>>>> feature-x
}

export class AuthTokenResponseDto {
  @ApiProperty({ example: 'Login successful' })
  message: string;

  @ApiProperty({ type: AuthTokensDataDto })
  data: AuthTokensDataDto;
}

export class OwnerLocationDto {
  @ApiProperty({ example: 3 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;

  @ApiProperty({ example: 'Lagos — Victoria Island' })
  name: string;

  @ApiProperty({ example: 'VI' })
  location: string | null;

  @ApiProperty({
    type: 'object',
    properties: {
      id: { type: 'number', example: 1 },
      name: { type: 'string', example: 'Blessing Retail Group' },
    },
  })
<<<<<<< HEAD
  business: { id: number; name: string };
=======
  business: { id: string; name: string };
>>>>>>> feature-x
}

export class OwnerLocationsResponseDto {
  @ApiProperty({ example: 'Locations retrieved' })
  message: string;

  @ApiProperty({ type: [OwnerLocationDto] })
  data: OwnerLocationDto[];
}

export class SwitchLocationDataDto extends AuthTokensDataDto {
  @ApiProperty({
    type: 'object',
    properties: {
      id: { type: 'number' },
      organizationId: { type: 'string' },
      name: { type: 'string' },
      location: { type: 'string' },
    },
  })
  store: {
<<<<<<< HEAD
    id: number;
=======
    id: string;
>>>>>>> feature-x
    organizationId: string;
    name: string;
    location: string | null;
  };
}

export class SwitchLocationResponseDto {
  @ApiProperty({ example: 'Location switched' })
  message: string;

  @ApiProperty({ type: SwitchLocationDataDto })
  data: SwitchLocationDataDto;
}
