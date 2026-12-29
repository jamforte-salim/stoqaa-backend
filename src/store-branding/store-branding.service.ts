import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService, serviceResponse } from '@app/service';
import { AuthUser } from '@app/decorator';
import {
  ApplyBrandingDto,
  GoogleFontsQueryDto,
  PreviewBrandingDto,
  PreviewBrandingResponseDto,
  UpdateBrandingDto,
} from '@app/dto';
import { SubscriptionService } from '../subscriptions/subscription.service';

@Injectable()
export class StoreBrandingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  async getBranding(user: AuthUser) {
    const branding = await this.prisma.branding.findUnique({
      where: { storeId: this.storeId(user) },
    });
    return serviceResponse({
      message: 'Store branding retrieved',
      data: branding ?? {},
    });
  }

  async updateBranding(user: AuthUser, data: UpdateBrandingDto) {
    const storeId = this.storeId(user);

    // Gate: receipt customization level from plan features (logo gated on Pro+)
    const sub = await this.subscriptions.getSubscriptionForStore(storeId);
    const features = (sub?.plan?.features ?? {}) as Record<string, unknown>;
    const receiptLevel = (
      (features['receipt_customization'] as string) ?? 'basic'
    ).toLowerCase();

    if (
      receiptLevel === 'basic' &&
      (data.logoUrl !== undefined ||
        data.primaryColor !== undefined ||
        data.secondaryColor !== undefined ||
        data.fontName !== undefined ||
        data.fontUrl !== undefined)
    ) {
      throw new ForbiddenException(
        'Branding customization requires a Pro or Enterprise plan.',
      );
    }

    const branding = await this.prisma.branding.upsert({
      where: { storeId },
      update: data,
      create: { storeId, ...data },
    });
    return serviceResponse({
      message: 'Store branding updated',
      data: branding,
    });
  }

  async previewBranding(user: AuthUser, data: PreviewBrandingDto) {
    const storeId = this.storeId(user);
    const previewId = `preview-${storeId}-${Date.now()}`;
    const preview: PreviewBrandingResponseDto = {
      storeId,
      branding: {
        logoUrl: data.logoUrl,
        primaryColor: data.primaryColor,
        secondaryColor: data.secondaryColor,
        fontName: data.fontName,
        fontUrl: data.fontUrl,
      },
      previewUrl: `/preview/store/${previewId}`,
    };
    return serviceResponse({
      message: 'Store preview generated',
      data: preview,
    });
  }

  async applyBranding(user: AuthUser, data: ApplyBrandingDto) {
    return this.updateBranding(user, data);
  }

  async getGoogleFonts(query: GoogleFontsQueryDto) {
    const limit = query.limit ?? 20;
    const sort = 'popularity';
    const url = new URL('https://www.googleapis.com/webfonts/v1/webfonts');
    url.searchParams.set('sort', sort);
    url.searchParams.set('limit', String(limit));
    if (query.q) url.searchParams.set('q', query.q);

    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new ForbiddenException('Failed to fetch Google Fonts');
    }
    const json = await res.json();

    const items: Array<{
      family: string;
      category: string;
      variants: string[];
      subsets: string[];
      files?: Record<string, string>;
    }> = (json.items ?? []).map((f: any) => ({
      family: f.family,
      category: f.category,
      variants: f.variants ?? [],
      subsets: f.subsets ?? [],
      files: f.files,
    }));

    return serviceResponse({
      message: 'Google Fonts retrieved',
      data: { items },
    });
  }
}
