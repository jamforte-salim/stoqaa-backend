import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService, serviceResponse } from '@app/service';
import { AuthUser } from '@app/decorator';
import { UpdateSettingsDto } from '@app/dto';
import { SubscriptionService } from '../subscriptions/subscription.service';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionService,
  ) {}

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

    // Gate: receipt customization level from plan features
    // 'basic'  -> no branding (no logo, no bank/transfer details)
    // 'custom' -> custom logo + footer + bank details (Pro)
    // 'full'   -> full customization (Enterprise)
    const sub = await this.subscriptions.getSubscriptionForStore(storeId);
    const features = (sub?.plan?.features ?? {}) as Record<string, unknown>;
    const receiptLevel = (
      (features['receipt_customization'] as string) ?? 'basic'
    ).toLowerCase();

    if (receiptLevel === 'basic') {
      const restrictedFields = [
        'bankName',
        'bankAccountNumber',
        'bankAccountName',
        'receiptLogoUrl',
      ];
      for (const field of restrictedFields) {
        if (data[field as keyof UpdateSettingsDto] !== undefined) {
          throw new ForbiddenException(
            `${field} requires a Pro or Enterprise plan for receipt customization.`,
          );
        }
      }
    }

    const settings = await this.prisma.settings.upsert({
      where: { storeId },
      update: data,
      create: { storeId, ...data },
    });
    return serviceResponse({ message: 'Settings updated', data: settings });
  }
}
