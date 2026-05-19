import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { Roles, CurrentUser, AuthUser } from '@app/decorator';
import { CreateStaffDto, PaginationDto, UpdateStaffDto } from '@app/dto';
import { UsersService } from './users.service';

@ApiBearerAuth('access-token')
@ApiTags('Users / Staff')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current authenticated user' })
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER)
  @Post()
  @ApiOperation({ summary: 'Create a staff member at the active location' })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateStaffDto) {
    return this.users.createStaff(actor, dto);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER)
  @Get()
  @ApiOperation({ summary: 'List staff in the current store' })
  list(@CurrentUser() actor: AuthUser, @Query() q: PaginationDto) {
    return this.users.list(actor, q);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER)
  @Get(':id')
  findOne(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.users.findOne(actor, id);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER)
  @Patch(':id')
  update(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateStaffDto) {
    return this.users.update(actor, id, dto);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER)
  @Delete(':id')
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.users.remove(actor, id);
  }
}
