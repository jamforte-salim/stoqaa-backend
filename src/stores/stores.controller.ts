import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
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
import { Response } from 'express';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  CreateStaffDto,
  PaginationDto,
  UpdateStoreDto,
  AssignableRolesResponseDto,
  UsernamePreviewResponseDto,
  StaffCreatedResponseDto,
  StaffListResponseDto,
  StoreDetailResponseDto,
} from '@app/dto';
import { StoresService } from './stores.service';
import { StoreSyncService } from './store-sync.service';

@ApiBearerAuth('access-token')
@ApiTags('Stores (Manager / Admin)')
@Controller('stores')
export class StoresController {
  constructor(
    private readonly stores: StoresService,
    private readonly sync: StoreSyncService,
  ) {}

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
  @ApiParam({
    name: 'storeId',
    example: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
  })
  @ApiQuery({ name: 'fullName', required: false, example: 'John Ade' })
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
  findOne(@CurrentUser() user: AuthUser, @Param('storeId') storeId: string) {
    return this.stores.findByStoreId(user, storeId);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.STORE_OWNER)
  @Get(':storeId/export/csv')
  @ApiOperation({
    summary: 'Export store data as CSV',
    description:
      'Exports store data (products, sales, inventory, expenses, staff) as a downloadable CSV file. Use the type query parameter to select a specific dataset.',
  })
  @ApiParam({
    name: 'storeId',
    description: 'Store organization id (BBB+LLL+####)',
    example: 'BLELAG4821',
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['products', 'sales', 'inventory', 'expenses', 'staff', 'all'],
    example: 'all',
    description: 'Dataset to export. Defaults to all.',
  })
  async exportStoreData(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Query('type')
    type:
      | 'products'
      | 'sales'
      | 'inventory'
      | 'expenses'
      | 'staff'
      | 'all' = 'all',
    @Res() res: Response,
  ) {
    const csv = await this.stores.exportStoreData(user, storeId, type);
    const filename = `stoqaa_store_${storeId}_${type}_${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(csv);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.STORE_OWNER)
  @Post(':storeId/reprovision')
  @ApiOperation({
    summary: 'Re-provision store Neon database',
    description:
      'Re-provisions the store’s isolated Neon database. Use this if provisioning was skipped during initial store verification (e.g. Neon env vars not yet configured).',
  })
  @ApiOkResponse({
    description: 'Reprovisioning result',
  })
  @ApiParam({
    name: 'storeId',
    description: 'Store organization id (BBB+LLL+####)',
    example: 'BLELAG4821',
  })
  async reprovision(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
  ) {
    return this.stores.reprovisionStoreDatabase(user, storeId);
  }

  @Roles(UserRole.ADMIN)
  @Post('sync')
  @ApiOperation({
    summary: 'Sync all verified store databases (manual trigger)',
    description:
      'Runs an on-demand reconciliation of every verified store’s isolated Neon database with the primary database. Normally runs every 15 minutes via cron.',
  })
  @ApiOkResponse({
    description: 'Sync result',
    schema: { example: { message: 'Store databases synced', synced: 3 } },
  })
  async syncAll() {
    const result = await this.sync.syncAllStores();
    return {
      message: 'Store databases synced',
      ...result,
    };
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.STORE_OWNER)
  @Post(':storeId/sync')
  @ApiOperation({
    summary: 'Sync a single store database (manual trigger)',
    description:
      'Reconciles the given store’s isolated Neon database with the primary database. Normally runs every 15 minutes via cron.',
  })
  @ApiOkResponse({
    description: 'Sync result',
    schema: {
      example: {
        message: 'Store database synced',
        synced: 1,
        storeId: 'BLELAG4821',
      },
    },
  })
  @ApiParam({
    name: 'storeId',
    description: 'Store organization id (BBB+LLL+####)',
    example: 'BLELAG4821',
  })
  async syncStore(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
  ) {
    const store = await this.stores.findByStoreId(user, storeId);
    await this.sync.syncStoreById(store.data.id);
    return {
      message: 'Store database synced',
      synced: 1,
      storeId: store.data.storeId,
    };
  }
}
