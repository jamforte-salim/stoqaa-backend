import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BusinessesModule } from '../businesses/businesses.module';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';
import { NeonProvisioningService } from './neon-provisioning.service';

@Module({
  imports: [AuthModule, BusinessesModule],
  controllers: [StoresController],
  providers: [StoresService, NeonProvisioningService],
  exports: [StoresService, NeonProvisioningService],
})
export class StoresModule {}
