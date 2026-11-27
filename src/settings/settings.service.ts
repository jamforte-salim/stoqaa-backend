import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService, serviceResponse } from '@app/service';
import { AuthUser } from '@app/decorator';
import { UpdateSettingsDto } from '@app/dto';
<<<<<<< HEAD

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}
=======
import { SubscriptionService } from '../subscriptions/subscription.service';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionService,
  ) {}
>>>>>>> feature-x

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
<<<<<<< HEAD
=======

    // Gate: receipt customization level from plan features
    const sub = await this.subscriptions.getSubscriptionForStore(storeId);
    const features = (sub?.plan?.features ?? {}) as Record<string, unknown>;
    const receiptLevel = (features['receipt_customization'] as string) ?? 'basic';

    if (receiptLevel === 'basic') {
      // Basic plan: only basic receipt settings allowed
      const restrictedFields = ['bankName', 'bankAccountNumber', 'bankAccountName'];
      for (const field of restrictedFields) {
        if (data[field as keyof UpdateSettingsDto] !== undefined) {
          throw new ForbiddenException(
            `${field} requires Pro or Enterprise plan for receipt customization.`,
          );
        }
      }
    }

>>>>>>> feature-x
    const settings = await this.prisma.settings.upsert({
      where: { storeId },
      update: data,
      create: { storeId, ...data },
    });
    return serviceResponse({ message: 'Settings updated', data: settings });
  }
}
