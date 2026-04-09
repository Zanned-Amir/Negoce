import { IsDateString, IsOptional, IsString } from 'class-validator';

export class UpdateInvoiceDto {
  @IsOptional()
  @IsString()
  bl_number?: string;

  @IsOptional()
  @IsDateString()
  date?: string;
}
