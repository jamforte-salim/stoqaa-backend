import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '@app/decorator';
import { RegisterOwnerDto, LoginDto, StaffLoginDto, RefreshTokenDto } from '@app/dto';
import { AuthService } from './auth.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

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
