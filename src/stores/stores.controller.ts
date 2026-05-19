import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  BulkCreateStaffDto,
  CreateStaffDto,
  CreateStoreDto,
  PaginationDto,
  UpdateStoreDto,
  AssignableRolesResponseDto,
  OrganizationIdPreviewResponseDto,
  StoreCreatedResponseDto,
  UsernamePreviewResponseDto,
  StaffCreatedResponseDto,
  BulkStaffCreatedResponseDto,
  StaffListResponseDto,
  StoreDetailResponseDto,
} from '@app/dto';
import { StoresService } from './stores.service';

@ApiBearerAuth('access-token')
@ApiTags('Onboarding — Stores & Staff')
@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get('roles')
  @ApiOperation({ summary: 'Assignable staff roles for a location' })
  @ApiOkResponse({ type: AssignableRolesResponseDto })
  getRoles() {
    return this.stores.getRoles();
  }

  @Get('me')
  @ApiOperation({ summary: 'Get the active location for the current user' })
  getMe(@CurrentUser() user: AuthUser) {
    return this.stores.findMyStore(user);
  }

  @Roles(UserRole.STORE_OWNER)
  @Get('preview-id')
  @ApiOperation({
    summary: 'Preview auto-generated organization ID for a new location',
    description: 'Format: 3 letters of business name + 3 of location + 4 random digits.',
  })
  @ApiOkResponse({ type: OrganizationIdPreviewResponseDto })
  @ApiQuery({ name: 'businessId', type: Number, example: 1 })
  @ApiQuery({ name: 'location', example: 'VI' })
  previewId(
    @Query('businessId') businessId: string,
    @Query('location') location: string,
  ) {
    return this.stores.previewOrganizationId(Number(businessId), location);
  }

  @Roles(UserRole.STORE_OWNER)
  @Post()
  @ApiOperation({
    summary: 'Create a store location under a business',
    description:
      'Auto-generates organizationId (BBB+LLL+####) when omitted. Returns store, access token, and refresh token.',
  })
  @ApiCreatedResponse({ type: StoreCreatedResponseDto })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateStoreDto) {
    return this.stores.createForOwner(user, dto);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the current store location' })
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateStoreDto) {
    return this.stores.update(user, dto);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN, UserRole.MANAGER)
  @Get(':storeId/staff/preview')
  @ApiOperation({
    summary: 'Preview auto-generated staff username',
    description:
      'Format: 3 letters of full name + 3 letters of location + 4 random digits (e.g. johvi4821).',
  })
  @ApiOkResponse({ type: UsernamePreviewResponseDto })
  @ApiParam({ name: 'storeId', example: 'BLELAG4821' })
  @ApiQuery({ name: 'fullName', example: 'John Ade' })
  @ApiQuery({ name: 'location', required: false, example: 'VI' })
  previewUsername(
    @Param('storeId') storeId: string,
    @Query('fullName') fullName: string,
    @Query('location') location?: string,
  ) {
    return this.stores.previewStaffUsername(storeId, fullName, location ?? '');
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.ADMIN)
  @Post(':storeId/staff')
  @ApiOperation({
    summary: 'Add staff to a store',
    description:
      'Create cashier, general manager, inventory manager, or accountant. Requires name, role, and 6-digit unique signInPin.',
  })
  @ApiCreatedResponse({ type: StaffCreatedResponseDto })
  @ApiParam({ name: 'storeId', example: 'BLELAG4821' })
  addStaff(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() dto: CreateStaffDto,
  ) {
    return this.stores.addMember(user, storeId, dto);
  }

  @Roles(UserRole.STORE_OWNER)
  @Post(':storeId/team')
  @ApiOperation({ summary: 'Bulk-add staff during onboarding' })
  @ApiCreatedResponse({ type: BulkStaffCreatedResponseDto })
  @ApiParam({ name: 'storeId', example: 'BLELAG4821' })
  createTeam(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() dto: BulkCreateStaffDto,
  ) {
    return this.stores.createTeam(user, storeId, dto);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.ADMIN)
  @Get(':storeId/staff')
  @ApiOperation({ summary: 'List staff at a store (paginated)' })
  @ApiOkResponse({ type: StaffListResponseDto })
  @ApiParam({ name: 'storeId', example: 'BLELAG4821' })
  getStaff(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Query() q: PaginationDto,
  ) {
    return this.stores.getMembers(user, storeId, q);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN, UserRole.MANAGER)
  @Get(':storeId')
  @ApiOperation({
    summary: 'Get store by organization id including all staff',
  })
  @ApiOkResponse({ type: StoreDetailResponseDto })
  @ApiParam({
    name: 'storeId',
    description: 'Store organization id (BBB+LLL+####)',
    example: 'BLELAG4821',
  })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
  ) {
    return this.stores.findByOrganizationId(user, storeId);
  }
}
