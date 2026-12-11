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

  /** EAN / barcode */
  @IsOptional()
  @IsString()
  code_barre?: string;

  /** units per box */
  @IsOptional()
  @IsNumber()
  colisage?: number;

  @IsNumber()
  qty: number;

  /** gross unit price HT (before discount) */
  @IsNumber()
  pu_ht: number;

  /** gross unit price TTC (before discount) — reference price for the totals */
  @IsOptional()
  @IsNumber()
  pu_ttc?: number;

  /** TVA rate in % */
  @IsNumber()
  tva: number;

  /** discount rate in % */
  @IsOptional()
  @IsNumber()
  remise_pct?: number;

  // ── informative only — totals are always recomputed on the server ──
  @IsOptional()
  @IsNumber()
  p_tva?: number;

  @IsOptional()
  @IsNumber()
  total?: number;

  @IsOptional()
  @IsNumber()
  total_ht?: number;

  @IsOptional()
  @IsNumber()
  remise?: number;

  @IsOptional()
  @IsString()
  taux?: string;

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

  /** Optional manual invoice number — generated from app config when empty */
  @IsOptional()
  @IsString()
  invoice_number?: string;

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

  @IsOptional()
  @IsNumber()
  total_ht?: number;

  @IsOptional()
  @IsNumber()
  total_tva?: number;

  @IsOptional()
  @IsNumber()
  total_ttc?: number;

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
