import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
  StaffRoleLoginDto,
  RefreshTokenDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  AuthTokenResponseDto,
  OwnerLocationsResponseDto,
  SwitchLocationResponseDto,
  MessageOnlyResponseDto,
  DeleteAccountDto,
  PaginationDto,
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
  @ApiOperation({
    summary: 'List all locations owned by the current store owner',
  })
  @ApiOkResponse({ type: OwnerLocationsResponseDto })
  listMyLocations(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
  ) {
    return this.auth.listMyStores(user.id, query);
  }

  /** @deprecated Use GET /auth/locations */
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Get('stores')
  @ApiOkResponse({ type: OwnerLocationsResponseDto })
  listMyStores(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
  ) {
    return this.auth.listMyStores(user.id, query);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Post('locations/:id/switch')
  @ApiOperation({ summary: 'Switch active location and receive fresh tokens' })
  @ApiOkResponse({ type: SwitchLocationResponseDto })
  switchLocation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.auth.switchStore(user.id, id);
  }

  /** @deprecated Use POST /auth/locations/:id/switch */
  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Post('stores/:id/switch')
  @ApiOkResponse({ type: SwitchLocationResponseDto })
  switchStore(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.auth.switchStore(user.id, id);
  }

  @Public()
  @Post('register')
  @ApiOperation({
    summary: 'Register a new store owner account (email + password)',
  })
  @ApiCreatedResponse({ type: AuthTokenResponseDto })
  register(@Body() dto: RegisterOwnerDto) {
    return this.auth.registerOwner(dto);
  }

  @Public()
  @Post('login')
  @ApiOperation({
    summary: 'Admin or store owner login (email + password)',
    description:
      'For ADMIN and STORE_OWNER roles only. Email and temporary password set at registration or when the account was created. Staff and cashiers must use /auth/staff-login or /auth/cashier-login.',
  })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  login(@Body() dto: LoginDto) {
    return this.auth.loginEmail(dto);
  }

  @Public()
  @Post('cashier-login')
  @ApiOperation({
    summary: 'Cashier login with store id + cashier id',
    description:
      'For CASHIER role only. Provide the store UUID or public store code and the 4-digit cashier id assigned by the store owner/manager.',
  })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  cashierLogin(@Body() dto: StaffLoginDto) {
    return this.auth.loginStaff(dto);
  }

  @Public()
  @Post('staff-login')
  @ApiOperation({
    summary: 'Staff login for manager / inventory manager / accountant',
    description:
      'For MANAGER, INVENTORY_MANAGER, and ACCOUNTANT roles only. Provide the store UUID or public store code, staff username, and the temporary password set when the staff member was added.',
  })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  staffLogin(@Body() dto: StaffRoleLoginDto) {
    return this.auth.loginStaffRole(dto);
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

  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Delete('delete-account')
  @ApiOperation({
    summary: 'Soft-delete store owner account',
    description:
      'Soft-deletes the account, cancels subscription, and deactivates all owned businesses and stores. Account can be re-created later with the same email.',
  })
  @ApiOkResponse({ type: MessageOnlyResponseDto })
  deleteAccount(@CurrentUser() user: AuthUser, @Body() dto: DeleteAccountDto) {
    return this.auth.deleteAccount(user.id, dto.password);
  }
}
