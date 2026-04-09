import { IsIn } from 'class-validator';
import { INVOICE_STATUS, type InvoiceStatusType } from '../types/invoice.types';

export class UpdateInvoiceStatusDto {
  @IsIn(Object.values(INVOICE_STATUS))
  status: InvoiceStatusType;
}
