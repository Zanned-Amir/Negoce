import { IsIn } from 'class-validator';
import { INVOICE_STATUS, type InvoiceStatusType } from '../types/invoice.types';

export class UpdateInvoiceStatusDto {
  @IsIn([INVOICE_STATUS.ACTIVE, INVOICE_STATUS.CANCELLED])
  status: InvoiceStatusType;
}
