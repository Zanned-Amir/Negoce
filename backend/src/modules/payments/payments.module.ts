import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { StripeService } from './stripe.service';
import { FlouciService } from './flouci.service';
import { FLOUCIProvider, STRIPEProvider } from './provider';
import { FLOUCI_CONFIG, STRIPE_CLIENT } from './constant/payments.constant';
import { PaymentTransaction } from './entities/transaction.entity';
import { Invoice } from './entities/invoice.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentTransaction, Invoice]),
    HttpModule,
  ],
  providers: [
    PaymentsService,
    StripeService,
    FlouciService,
    FLOUCIProvider,
    STRIPEProvider,
  ],
  controllers: [PaymentsController],
  exports: [PaymentsService, STRIPE_CLIENT, FLOUCI_CONFIG],
})
export class PaymentsModule {}
