import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser, AuthUser, Public } from '@app/decorator';
import { RegisterOwnerDto, LoginDto, StaffLoginDto, RefreshTokenDto } from '@app/dto';
import { Roles } from '@app/decorator';
import { UserRole } from '@prisma/client';
import { AuthService } from './auth.service';

@ApiBearerAuth('access-token')
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Roles(UserRole.OWNER)
  @Get('stores')
  @ApiOperation({ summary: 'List all stores owned by the current owner' })
  listMyStores(@CurrentUser() user: AuthUser) {
    return this.auth.listMyStores(user.id);
  }

  @Roles(UserRole.OWNER)
  @Post('stores/:id/switch')
  @ApiOperation({ summary: 'Switch active store and receive fresh tokens' })
  switchStore(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.auth.switchStore(user.id, id);
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new store owner' })
  register(@Body() dto: RegisterOwnerDto) {
    return this.auth.registerOwner(dto);
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Owner / manager login with email + password' })
  login(@Body() dto: LoginDto) {
    return this.auth.loginEmail(dto);
  }

  @Public()
  @Post('staff-login')
  @ApiOperation({ summary: 'Staff login with store public id + username + password' })
  staffLogin(@Body() dto: StaffLoginDto) {
    return this.auth.loginStaff(dto);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Exchange a refresh token for a new access token' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Public()
  @Post('logout')
  @ApiOperation({ summary: 'Revoke a refresh token' })
  logout(@Body() dto: RefreshTokenDto) {
    return this.auth.logout(dto.refreshToken);
  }
}
