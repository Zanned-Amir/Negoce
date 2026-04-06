import {
  IsNumber,
  IsPositive,
  IsString,
  IsOptional,
  IsObject,
  IsArray,
  ValidateNested,
  Min,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  CURRENCY,
  PAYMENT_PROVIDERS,
  type PaymentProvider,
} from '../types/payments.types';
import { IsCurrencyValidForProvider } from '../validators/is-currency-valid-for-provider.validator';

export class LineItemDto {
  @IsString()
  name: string;

  @IsNumber({ maxDecimalPlaces: 3 }) // allows up to 29.999 TND
  @Min(0.01)
  unit_amount: number; // human-readable: 29.99 or 29.999

  @IsNumber()
  @Min(1)
  quantity: number;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreatePaymentDto {
  @IsIn(Object.values(PAYMENT_PROVIDERS), {
    message: `provider must be one of: ${Object.values(PAYMENT_PROVIDERS).join(', ')}`,
  })
  provider: PaymentProvider;

  @IsIn(Object.values(CURRENCY), {
    message: `currency must be one of: ${Object.values(CURRENCY).join(', ')}`,
  })
  @IsCurrencyValidForProvider()
  currency: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LineItemDto)
  line_items: LineItemDto[];

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
