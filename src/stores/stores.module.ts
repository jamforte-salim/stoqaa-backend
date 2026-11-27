import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BusinessesModule } from '../businesses/businesses.module';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';
<<<<<<< HEAD
=======
import { NeonProvisioningService } from './neon-provisioning.service';
>>>>>>> feature-x

@Module({
  imports: [AuthModule, BusinessesModule],
  controllers: [StoresController],
<<<<<<< HEAD
  providers: [StoresService],
  exports: [StoresService],
=======
  providers: [StoresService, NeonProvisioningService],
  exports: [StoresService, NeonProvisioningService],
>>>>>>> feature-x
})
export class StoresModule {}
