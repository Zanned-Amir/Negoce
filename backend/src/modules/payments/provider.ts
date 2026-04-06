// provider.ts
import { FLOUCI_CONFIG, STRIPE_CLIENT } from './constant/payments.constant';
import { ConfigService } from '@nestjs/config';
import { Provider } from '@nestjs/common';
import Stripe from 'stripe';

export const FLOUCIProvider: Provider = {
  provide: FLOUCI_CONFIG,
  useFactory: (config: ConfigService) => {
    if (!config.get<boolean>('FLOUCI_ENABLED')) return null;
    return {
      api_key: config.getOrThrow<string>('FLOUCI_API_KEY'),
      secret_key: config.getOrThrow<string>('FLOUCI_SECRET_KEY'),
      api_url: config.getOrThrow<string>('FLOUCI_API_URL'),
    };
  },
  inject: [ConfigService],
};

export const STRIPEProvider: Provider = {
  provide: STRIPE_CLIENT,
  useFactory: (config: ConfigService) => {
    if (!config.get<boolean>('STRIPE_ENABLED')) return null;
    return new Stripe(config.getOrThrow<string>('STRIPE_SECRET_KEY'), {
      apiVersion: '2026-02-25.clover',
    });
  },
  inject: [ConfigService],
};
