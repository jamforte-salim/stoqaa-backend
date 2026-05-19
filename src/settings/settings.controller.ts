import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { Roles, CurrentUser, AuthUser } from '@app/decorator';
import { UpdateSettingsDto } from '@app/dto';
import { SettingsService } from './settings.service';

@ApiBearerAuth('access-token')
@ApiTags('Settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.settings.get(user);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER)
  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateSettingsDto) {
    return this.settings.update(user, dto);
  }
}
