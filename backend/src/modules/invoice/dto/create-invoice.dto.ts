import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class CreateInvoiceItemDto {
  @IsString()
  code: string;

  @IsString()
  produit: string;

  @IsNumber()
  qty: number;

  @IsNumber()
  pu_ht: number;

  @IsNumber()
  pu_ttc: number;

  @IsNumber()
  tva: number;

  @IsNumber()
  p_tva: number;

  @IsNumber()
  total: number;

  @IsNumber()
  total_ht: number;

  @IsNumber()
  remise: number;

  @IsString()
  taux: string;

  @IsOptional()
  @IsString()
  brand?: string;

  @IsOptional()
  @IsString()
  famille?: string;
}

export class CreateInvoiceDto {
  @IsString()
  bl_number: string;

  @IsDateString()
  date: string;

  @IsOptional()
  @IsString()
  commercial?: string;

  @IsOptional()
  @IsString()
  commercial_code?: string;

  @IsOptional()
  @IsString()
  sous_societe?: string;

  @IsString()
  customer_code: string;

  @IsString()
  customer_name: string;

  @IsOptional()
  @IsString()
  magasin?: string;

  @IsOptional()
  @IsString()
  adresse?: string;

  @IsOptional()
  @IsString()
  localite?: string;

  @IsOptional()
  @IsString()
  gouvernorat?: string;

  @IsOptional()
  @IsString()
  matricule_fiscale?: string;

  @IsOptional()
  @IsString()
  rc?: string;

  @IsNumber()
  total_ht: number;

  @IsNumber()
  total_tva: number;

  @IsNumber()
  total_ttc: number;

  @IsOptional()
  @IsDateString()
  date_echeance?: string;

  @IsOptional()
  @IsString()
  commercial_gsm?: string;

  @IsOptional()
  @IsString()
  v_matricule?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items: CreateInvoiceItemDto[];

  @IsOptional()
  @IsBoolean()
  overwrite_existing?: boolean;
}
