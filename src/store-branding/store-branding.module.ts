import { Module } from '@nestjs/common';
import { StoreBrandingController } from './store-branding.controller';
import { StoreBrandingService } from './store-branding.service';

@Module({
  controllers: [StoreBrandingController],
  providers: [StoreBrandingService],
})
export class StoreBrandingModule {}
