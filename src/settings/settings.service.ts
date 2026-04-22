import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService, serviceResponse } from '@app/service';
import { AuthUser } from '@app/decorator';
import { UpdateSettingsDto } from '@app/dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  async get(user: AuthUser) {
    const settings = await this.prisma.settings.findUnique({
      where: { storeId: this.storeId(user) },
    });
    if (!settings) throw new NotFoundException('Settings not initialized');
    return serviceResponse({ message: 'Settings retrieved', data: settings });
  }

  async update(user: AuthUser, data: UpdateSettingsDto) {
    const storeId = this.storeId(user);
    const settings = await this.prisma.settings.upsert({
      where: { storeId },
      update: data,
      create: { storeId, ...data },
    });
    return serviceResponse({ message: 'Settings updated', data: settings });
  }
}
