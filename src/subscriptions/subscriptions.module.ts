import { Global, Module } from '@nestjs/common';

import { SubscriptionService } from './subscription.service';
import { SubscriptionsController } from './subscriptions.controller';
import { PaystackService } from './paystack.service';
import { PaymentsController } from './payments.controller';

@Global()
@Module({
  controllers: [SubscriptionsController, PaymentsController],
  providers: [SubscriptionService, PaystackService],
  exports: [SubscriptionService, PaystackService],
})
export class SubscriptionsModule {}
