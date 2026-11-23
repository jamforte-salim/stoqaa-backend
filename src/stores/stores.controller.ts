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
  CreateStaffDto,
  PaginationDto,
  UpdateStoreDto,
  VerifyStoreDto,
  AssignableRolesResponseDto,
  UsernamePreviewResponseDto,
  StaffCreatedResponseDto,
  StaffListResponseDto,
  StoreDetailResponseDto,
} from '@app/dto';
import { StoresService } from './stores.service';

@ApiBearerAuth('access-token')
@ApiTags('Stores (Manager / Admin)')
@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get('roles')
  @ApiOperation({ summary: 'Assignable staff roles for a location' })
  @ApiOkResponse({ type: AssignableRolesResponseDto })
  getRoles() {
    return this.stores.getRoles();
  }

  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Post('verify')
  @ApiOperation({
    summary: 'Verify a store with its emailed code and provision its database',
    description:
      'Enter the 6-digit code emailed after store creation. On success the store is activated and its isolated Neon database is provisioned (when Neon is configured).',
  })
  verifyStore(
    @CurrentUser() user: AuthUser,
    @Body() dto: VerifyStoreDto,
  ) {
    return this.stores.verifyStore(user, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get the active location for the current user' })
  getMe(@CurrentUser() user: AuthUser) {
    return this.stores.findMyStore(user);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the current store location' })
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateStoreDto) {
    return this.stores.update(user, dto);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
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

  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  @Post(':storeId/staff')
  @ApiOperation({
    summary: 'Add staff to a store',
    description:
      'Create cashier, general manager, inventory manager, or accountant. Cashiers require name, role, 4-digit checkoutPin. Other staff require name, role, email, password.',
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

  @Roles(UserRole.MANAGER, UserRole.ADMIN)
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

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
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
