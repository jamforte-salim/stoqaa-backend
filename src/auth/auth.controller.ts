import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, AuthUser, Public } from '@app/decorator';
import {
  RegisterOwnerDto,
  LoginDto,
  StaffLoginDto,
  RefreshTokenDto,
  AuthTokenResponseDto,
  OwnerLocationsResponseDto,
  SwitchLocationResponseDto,
  MessageOnlyResponseDto,
} from '@app/dto';
import { Roles } from '@app/decorator';
import { UserRole } from '@prisma/client';
import { AuthService } from './auth.service';

@ApiBearerAuth('access-token')
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Roles(UserRole.STORE_OWNER)
  @Get('locations')
  @ApiOperation({ summary: 'List all locations owned by the current store owner' })
  @ApiOkResponse({ type: OwnerLocationsResponseDto })
  listMyLocations(@CurrentUser() user: AuthUser) {
    return this.auth.listMyStores(user.id);
  }

  /** @deprecated Use GET /auth/locations */
  @Roles(UserRole.STORE_OWNER)
  @Get('stores')
  @ApiOkResponse({ type: OwnerLocationsResponseDto })
  listMyStores(@CurrentUser() user: AuthUser) {
    return this.auth.listMyStores(user.id);
  }

  @Roles(UserRole.STORE_OWNER)
  @Post('locations/:id/switch')
  @ApiOperation({ summary: 'Switch active location and receive fresh tokens' })
  @ApiOkResponse({ type: SwitchLocationResponseDto })
  switchLocation(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.auth.switchStore(user.id, id);
  }

  /** @deprecated Use POST /auth/locations/:id/switch */
  @Roles(UserRole.STORE_OWNER)
  @Post('stores/:id/switch')
  @ApiOkResponse({ type: SwitchLocationResponseDto })
  switchStore(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.auth.switchStore(user.id, id);
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new store owner account (email + password)' })
  @ApiCreatedResponse({ type: AuthTokenResponseDto })
  register(@Body() dto: RegisterOwnerDto) {
    return this.auth.registerOwner(dto);
  }

  @Public()
  @Post('login')
  @ApiOperation({
    summary: 'Admin or store owner login',
    description:
      'Email and password only. Staff (manager, cashier, inventory manager, accountant) must use POST /auth/staff-login with username and 6-digit PIN.',
  })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  login(@Body() dto: LoginDto) {
    return this.auth.loginEmail(dto);
  }

  @Public()
  @Post('staff-login')
  @ApiOperation({
    summary: 'Staff login with username + 6-digit PIN',
    description:
      'For manager, cashier, inventory manager, and accountant. Username format: 3 letters of name + 3 of location + 4 digits (e.g. johvi4821).',
  })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  staffLogin(@Body() dto: StaffLoginDto) {
    return this.auth.loginStaff(dto);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Exchange a refresh token for a new access token' })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid or expired refresh token' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Public()
  @Post('logout')
  @ApiOperation({ summary: 'Revoke a refresh token' })
  @ApiOkResponse({ type: MessageOnlyResponseDto })
  logout(@Body() dto: RefreshTokenDto) {
    return this.auth.logout(dto.refreshToken);
  }
}
