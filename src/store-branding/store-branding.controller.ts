import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  ApplyBrandingDto,
  GoogleFontsQueryDto,
  PreviewBrandingDto,
  UpdateBrandingDto,
} from '@app/dto';
import { StoreBrandingService } from './store-branding.service';

@ApiBearerAuth('access-token')
@ApiTags('Store Branding')
@Controller('store-branding')
export class StoreBrandingController {
  constructor(private readonly branding: StoreBrandingService) {}

  @Get()
  @Roles(UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'View store branding' })
  viewBranding(@CurrentUser() user: AuthUser) {
    return this.branding.getBranding(user);
  }

  @Patch()
  @Roles(UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Update store branding' })
  updateBranding(
    @CurrentUser() user: AuthUser,
    @Body() data: UpdateBrandingDto,
  ) {
    return this.branding.updateBranding(user, data);
  }

  @Get('fonts')
  @Roles(UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Get Google Fonts for store branding' })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getGoogleFonts(@Query() query: GoogleFontsQueryDto) {
    return this.branding.getGoogleFonts(query);
  }

  @Post('preview')
  @Roles(UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Preview store branding' })
  previewBranding(
    @CurrentUser() user: AuthUser,
    @Body() data: PreviewBrandingDto,
  ) {
    return this.branding.previewBranding(user, data);
  }

  @Post('apply')
  @Roles(UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Apply previewed store branding' })
  applyBranding(@CurrentUser() user: AuthUser, @Body() data: ApplyBrandingDto) {
    return this.branding.applyBranding(user, data);
  }
}
