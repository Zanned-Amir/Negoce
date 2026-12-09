import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateAppConfigDto {
  @IsOptional()
  @IsString()
  app_name: string;

  @IsOptional()
  @IsString()
  app_description: string;

  @IsOptional()
  @IsString()
  tva_number?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone_number?: string;

  @IsOptional()
  @IsString()
  adresse?: string;

  @IsOptional()
  @IsBoolean()
  is_under_maintenance?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  invoice_number_format?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  invoice_seq_padding?: number;

  @IsOptional()
  @IsBoolean()
  invoice_seq_reset_yearly?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  invoice_seq_start?: number;
}
