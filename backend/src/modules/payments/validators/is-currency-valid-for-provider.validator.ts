import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { PAYMENT_PROVIDERS, CURRENCY } from '../types/payments.types';

// ── Rules map — extend here if you add more providers ──────────────────────
const PROVIDER_CURRENCY_MAP: Record<string, string[]> = {
  [PAYMENT_PROVIDERS.flouci]: [CURRENCY.tnd],
  [PAYMENT_PROVIDERS.stripe]: [CURRENCY.usd, CURRENCY.eur],
};

@ValidatorConstraint({ name: 'IsCurrencyValidForProvider', async: false })
export class IsCurrencyValidForProviderConstraint implements ValidatorConstraintInterface {
  validate(currency: string, args: ValidationArguments): boolean {
    const dto = args.object as { provider?: string };
    const provider = dto.provider;

    if (!provider || !PROVIDER_CURRENCY_MAP[provider]) {
      return true;
    }

    return PROVIDER_CURRENCY_MAP[provider].includes(currency);
  }

  defaultMessage(args: ValidationArguments): string {
    const dto = args.object as { provider?: string; currency?: string };
    const allowed = PROVIDER_CURRENCY_MAP[dto.provider ?? ''] ?? [];
    return (
      `Currency "${dto.currency}" is not supported by provider "${dto.provider}". ` +
      `Allowed: ${allowed.join(', ')}`
    );
  }
}

export function IsCurrencyValidForProvider(options?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options,
      constraints: [],
      validator: IsCurrencyValidForProviderConstraint,
    });
  };
}
