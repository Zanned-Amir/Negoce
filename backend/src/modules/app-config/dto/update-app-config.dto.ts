import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';
import { CURRENCY } from 'src/modules/payments/types/payments.types';

export class UpdateAppConfigDto {
  @IsOptional()
  @IsString()
  app_name: string;

  @IsOptional()
  @IsIn(Object.values(CURRENCY))
  currency?: string;

  @IsOptional()
  @IsBoolean()
  is_under_maintenance?: boolean;
}
