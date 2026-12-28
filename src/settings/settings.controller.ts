import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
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
  @ApiOperation({
    summary: 'Get store settings',
    description:
      'Returns the store POS settings (tax rate, receipt footer, currency, barcode format, low stock alert, bank transfer details, and receipt branding logo URL). Gated fields such as receiptLogoUrl and bank details depend on the store plan subscription level.',
  })
  @ApiOkResponse({
    description: 'Settings retrieved',
    schema: {
      example: {
        message: 'Settings retrieved',
        data: {
          id: 'c2b1d3e4-f567-4a8b-9c0d-123456789abc',
          storeId: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
          taxPercentage: 7.5,
          receiptFooter:
            'Thank you for shopping with us! Follow us @FreshMartNG.',
          currency: 'NGN',
          barcodeFormat: 'EAN13',
          lowStockAlert: 5,
          bankName: 'GTBank',
          bankAccountNumber: '0123456789',
          bankAccountName: 'Fresh Mart Enterprise',
          receiptLogoUrl: 'https://cdn.stoqaa.dev/logos/fresh-mart/logo.png',
          updatedAt: '2026-12-28T09:45:30.000Z',
        },
      },
    },
  })
  async get(@CurrentUser() user: AuthUser) {
    return this.settings.get(user);
  }

  @Roles(UserRole.MANAGER)
  @Patch()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update store settings',
    description:
      'Update POS settings for the store. Fields are optional — send only the fields you want to change.\n\nPlan-gating rules:\n- Starter / Free (receipt_customization=basic): bankName, bankAccountNumber, bankAccountName and receiptLogoUrl are BLOCKED.\n- Pro (receipt_customization=custom): receiptLogoUrl + receiptFooter + bank details allowed.\n- Enterprise (receipt_customization=full): all fields allowed.',
  })
  @ApiBody({
    type: UpdateSettingsDto,
    examples: {
      'Basic POS settings': {
        summary: 'Change tax, footer and currency only (all plans)',
        value: {
          taxPercentage: 7.5,
          receiptFooter:
            'Thank you for shopping with us! Follow us @FreshMartNG.',
          currency: 'NGN',
          lowStockAlert: 5,
        },
      },
      'Bank transfer details (Pro / Enterprise only)': {
        summary: 'Add bank details shown to cashiers at checkout',
        value: {
          bankName: 'GTBank',
          bankAccountNumber: '0123456789',
          bankAccountName: 'Fresh Mart Enterprise',
        },
      },
      'Receipt branding (Pro / Enterprise only)': {
        summary: 'Set the receipt logo image URL',
        value: {
          receiptLogoUrl: 'https://cdn.stoqaa.dev/logos/fresh-mart/logo.png',
        },
      },
      'Full settings update': {
        summary: 'Update every configurable field at once',
        value: {
          taxPercentage: 7.5,
          receiptFooter:
            'Thank you for your purchase. Do visit again! Follow us @FreshMartNG.',
          currency: 'NGN',
          barcodeFormat: 'EAN13',
          lowStockAlert: 10,
          bankName: 'GTBank',
          bankAccountNumber: '0123456789',
          bankAccountName: 'Fresh Mart Enterprise',
          receiptLogoUrl: 'https://cdn.stoqaa.dev/logos/fresh-mart/logo.png',
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Settings updated',
    schema: {
      example: {
        message: 'Settings updated',
        data: {
          id: 'c2b1d3e4-f567-4a8b-9c0d-123456789abc',
          storeId: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
          taxPercentage: 7.5,
          receiptFooter:
            'Thank you for your purchase. Do visit again! Follow us @FreshMartNG.',
          currency: 'NGN',
          barcodeFormat: 'EAN13',
          lowStockAlert: 10,
          bankName: 'GTBank',
          bankAccountNumber: '0123456789',
          bankAccountName: 'Fresh Mart Enterprise',
          receiptLogoUrl: 'https://cdn.stoqaa.dev/logos/fresh-mart/logo.png',
          updatedAt: '2026-12-28T10:12:45.000Z',
        },
      },
    },
  })
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateSettingsDto) {
    return this.settings.update(user, dto);
  }
}
