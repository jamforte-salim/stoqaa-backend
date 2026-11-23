import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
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
  ChangePasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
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

  @Get('me')
  @ApiOperation({ summary: 'Current authenticated user profile' })
  me(@CurrentUser() user: AuthUser) {
    return this.auth.getMe(user.id);
  }

  @Roles(UserRole.ADMIN, UserRole.STORE_OWNER)
  @Patch('password')
  @ApiOperation({ summary: 'Change password (admin or store owner)' })
  @ApiOkResponse({ type: MessageOnlyResponseDto })
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.auth.changePassword(user.id, dto);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Get('locations')
  @ApiOperation({ summary: 'List all locations owned by the current store owner' })
  @ApiOkResponse({ type: OwnerLocationsResponseDto })
  listMyLocations(@CurrentUser() user: AuthUser) {
    return this.auth.listMyStores(user.id);
  }

  /** @deprecated Use GET /auth/locations */
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Get('stores')
  @ApiOkResponse({ type: OwnerLocationsResponseDto })
  listMyStores(@CurrentUser() user: AuthUser) {
    return this.auth.listMyStores(user.id);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Post('locations/:id/switch')
  @ApiOperation({ summary: 'Switch active location and receive fresh tokens' })
  @ApiOkResponse({ type: SwitchLocationResponseDto })
  switchLocation(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.auth.switchStore(user.id, id);
  }

  /** @deprecated Use POST /auth/locations/:id/switch */
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Post('stores/:id/switch')
  @ApiOkResponse({ type: SwitchLocationResponseDto })
  switchStore(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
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
    summary: 'Admin, store owner, or staff login (email + password)',
    description:
      'Email and password for admin, store owner, manager, inventory manager, and accountant. Staff use the temporary password set when they were added. Cashiers must use POST /auth/staff-login.',
  })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  login(@Body() dto: LoginDto) {
    return this.auth.loginEmail(dto);
  }

  @Public()
  @Post('staff-login')
  @ApiOperation({
    summary: 'Cashier login with store id + cashier id',
    description:
      'For cashiers only. Provide the store organizationId (e.g. BLELAG4821) and the 4-digit cashier id assigned by the store owner/manager.',
  })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  staffLogin(@Body() dto: StaffLoginDto) {
    return this.auth.loginStaff(dto);
  }

  @Public()
  @Post('forgot-password')
  @ApiOperation({
    summary: 'Request a password reset link',
    description:
      'Returns a reset link in the response (email delivery will be added later). Admin and store owner only.',
  })
  @ApiOkResponse({
    schema: {
      example: {
        message: 'Password reset link generated',
        data: {
          resetLink: 'http://localhost:3000/reset-password?token=abc123',
          expiresAt: '2026-05-19T12:00:00.000Z',
        },
      },
    },
  })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @ApiOperation({ summary: 'Set a new password using a reset link token' })
  @ApiOkResponse({ type: MessageOnlyResponseDto })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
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
