import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsPositive,
} from 'class-validator';
import { INVOICE_STATUS, type InvoiceStatusType } from '../types/invoice.types';

/** Ids-array-in-body shape shared by every invoices/bulk/* endpoint. */
export class BulkInvoiceIdsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @IsPositive({ each: true })
  ids: number[];
}

export class BulkInvoiceStatusDto extends BulkInvoiceIdsDto {
  @IsIn([INVOICE_STATUS.ACTIVE, INVOICE_STATUS.CANCELLED])
  status: InvoiceStatusType;
}
