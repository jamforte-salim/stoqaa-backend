import { Module } from '@nestjs/common';

import { BusinessesService } from './businesses.service';

/** Business CRUD for owners lives under `/v1/store-owner/*`. This module exports the service only. */
@Module({
  providers: [BusinessesService],
  exports: [BusinessesService],
})
export class BusinessesModule {}
