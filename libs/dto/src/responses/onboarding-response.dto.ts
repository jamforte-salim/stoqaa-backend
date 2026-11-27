import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { AuthUserSummaryDto } from './auth-response.dto';

export class BusinessDto {
  @ApiProperty({ example: 1 })
<<<<<<< HEAD
  id: number;
=======
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'Blessing Retail Group' })
  name: string;

  @ApiPropertyOptional({ example: '12 Admiralty Way, Lekki' })
  address?: string | null;

  @ApiPropertyOptional({ example: '08012345678' })
  phone?: string | null;

  @ApiPropertyOptional({ example: 'hello@blessingretail.com' })
  email?: string | null;

  @ApiProperty({ example: 'NGN' })
  currency: string;

  @ApiProperty({ example: 2 })
  ownerId: number;
}

export class BusinessCreatedResponseDto {
  @ApiProperty({ example: 'Business created' })
  message: string;

  @ApiProperty({ type: BusinessDto })
  data: BusinessDto;
}

export class StoreSummaryDto {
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
}

export class StaffMemberDto {
<<<<<<< HEAD
  @ApiProperty({ example: 10 })
  id: number;
=======
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;
>>>>>>> feature-x

  @ApiProperty({ example: 'John Ade' })
  name: string;

  @ApiProperty({ example: 'johvi4821' })
  username: string | null;

  @ApiProperty({ enum: UserRole, example: UserRole.CASHIER })
  role: UserRole;

  @ApiPropertyOptional({ example: 'john@example.com' })
  email?: string | null;

  @ApiPropertyOptional({ example: '08098765432' })
  phone?: string | null;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ example: false })
  isOnline: boolean;

  @ApiPropertyOptional()
  lastLoginAt?: Date | null;
}

export class StoreSettingsDto {
  @ApiProperty({ example: 'NGN' })
  currency: string;
}

export class StoreWithStaffDto extends StoreSummaryDto {
  @ApiPropertyOptional({ type: StoreSettingsDto })
  settings?: StoreSettingsDto | null;

  @ApiProperty({
    type: 'object',
    properties: {
      id: { type: 'number' },
      name: { type: 'string' },
      currency: { type: 'string' },
    },
  })
<<<<<<< HEAD
  business: { id: number; name: string; currency: string };
=======
  business: { id: string; name: string; currency: string };
>>>>>>> feature-x

  @ApiProperty({ type: [StaffMemberDto] })
  staff: StaffMemberDto[];

  @ApiProperty({ example: 4 })
  staffCount: number;
}

export class StoreDetailResponseDto {
  @ApiProperty({ example: 'Store retrieved with staff' })
  message: string;

  @ApiProperty({ type: StoreWithStaffDto })
  data: StoreWithStaffDto;
}

export class OrganizationIdPreviewDto {
  @ApiProperty({ example: 'BLELAG4821' })
  organizationId: string;
}

export class OrganizationIdPreviewResponseDto {
  @ApiProperty({ example: 'Organization ID preview' })
  message: string;

  @ApiProperty({ type: OrganizationIdPreviewDto })
  data: OrganizationIdPreviewDto;
}

export class UsernamePreviewDto {
  @ApiProperty({ example: 'johvi4821' })
  username: string;

  @ApiProperty({
    description: 'Store organization id',
    example: 'BLELAG4821',
  })
  storeId: string;
}

export class UsernamePreviewResponseDto {
  @ApiProperty({ example: 'Username preview' })
  message: string;

  @ApiProperty({ type: UsernamePreviewDto })
  data: UsernamePreviewDto;
}

export class StaffCreatedResponseDto {
  @ApiProperty({ example: 'Staff member added' })
  message: string;

  @ApiProperty({ type: StaffMemberDto })
  data: StaffMemberDto;
}

export class StaffListDataDto {
  @ApiProperty({ type: [StaffMemberDto] })
  members: StaffMemberDto[];

  @ApiProperty({ example: 4 })
  total: number;

  @ApiProperty({ example: 'BLELAG4821' })
  storeId: string;
}

export class StaffListResponseDto {
  @ApiProperty({ example: 'Staff retrieved' })
  message: string;

  @ApiProperty({ type: StaffListDataDto })
  data: StaffListDataDto;
}

export class StoreCreatedDataDto {
  @ApiProperty({ type: StoreSummaryDto })
  store: StoreSummaryDto;

  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;

  @ApiProperty({ type: AuthUserSummaryDto })
  user: AuthUserSummaryDto;
}

export class StoreCreatedResponseDto {
  @ApiProperty({ example: 'Location created' })
  message: string;

  @ApiProperty({ type: StoreCreatedDataDto })
  data: StoreCreatedDataDto;
}

export class AssignableRoleDto {
  @ApiProperty({ enum: UserRole, example: UserRole.CASHIER })
  value: UserRole;

  @ApiProperty({ example: 'Cashier' })
  label: string;

  @ApiProperty({ example: 'Operates the POS terminal' })
  description: string;
}

export class AssignableRolesResponseDto {
  @ApiProperty({ example: 'Assignable roles' })
  message: string;

  @ApiProperty({ type: [AssignableRoleDto] })
  data: AssignableRoleDto[];
}

export class BusinessWithStoresDto extends BusinessDto {
  @ApiProperty({ type: [StoreSummaryDto] })
  stores: StoreSummaryDto[];
}

export class BusinessListResponseDto {
  @ApiProperty({ example: 'Businesses retrieved' })
  message: string;

  @ApiProperty({ type: [BusinessWithStoresDto] })
  data: BusinessWithStoresDto[];
}

export class BusinessDetailStoreDto extends StoreSummaryDto {
  @ApiPropertyOptional({ type: StoreSettingsDto })
  settings?: StoreSettingsDto | null;

  @ApiProperty({ type: [StaffMemberDto] })
  staff: StaffMemberDto[];
}

export class BusinessDetailDataDto extends BusinessDto {
  @ApiProperty({ example: 2 })
  storeCount: number;

  @ApiProperty({ example: 6 })
  staffCount: number;

  @ApiProperty({ type: [BusinessDetailStoreDto] })
  stores: BusinessDetailStoreDto[];
}

export class BusinessDetailResponseDto {
  @ApiProperty({ example: 'Business retrieved with stores and staff' })
  message: string;

  @ApiProperty({ type: BusinessDetailDataDto })
  data: BusinessDetailDataDto;
}

export class BulkStaffCreatedResponseDto {
  @ApiProperty({ example: 'Staff members added' })
  message: string;

  @ApiProperty({ type: [StaffMemberDto] })
  data: StaffMemberDto[];
}
