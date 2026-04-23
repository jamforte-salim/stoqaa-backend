import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser, AuthUser } from '@app/decorator';
import {
  BulkCreateStaffDto,
  CreateStaffDto,
  CreateStoreDto,
  PaginationDto,
  UpdateStoreDto,
} from '@app/dto';
import { Roles } from '@app/decorator';
import { UserRole } from '@prisma/client';
import { StoresService } from './stores.service';

@ApiBearerAuth('access-token')
@ApiTags('Stores')
@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Roles(UserRole.OWNER)
  @Get('generate-id')
  @ApiOperation({
    summary: 'Generate a unique organization ID for a new store',
  })
  generateId() {
    return this.stores.generateId();
  }

  @Post()
  @ApiOperation({ summary: 'Owner creates a new store' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateStoreDto) {
    return this.stores.createForOwner(user, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get the store the current user belongs to' })
  me(@CurrentUser() user: AuthUser) {
    return this.stores.findMyStore(user);
  }

  @Roles(UserRole.OWNER)
  @Post('team')
  @ApiOperation({
    summary: 'Bulk-add team members during onboarding (owner only)',
  })
  createTeam(@CurrentUser() user: AuthUser, @Body() dto: BulkCreateStaffDto) {
    return this.stores.createTeam(user, dto);
  }

  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @Post('members')
  @ApiOperation({ summary: 'Add a single team member to the store' })
  addMember(@CurrentUser() user: AuthUser, @Body() dto: CreateStaffDto) {
    return this.stores.addMember(user, dto);
  }

  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @Get('members')
  @ApiOperation({ summary: 'List all team members in the store' })
  getMembers(@CurrentUser() user: AuthUser, @Query() q: PaginationDto) {
    return this.stores.getMembers(user, q);
  }

  @Get('roles')
  @ApiOperation({ summary: 'List all assignable staff roles' })
  getRoles() {
    return this.stores.getRoles();
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the current store' })
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateStoreDto) {
    return this.stores.update(user, dto);
  }
}
