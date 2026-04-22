import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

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
}
