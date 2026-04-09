export const INVOICE_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  CANCELLED: 'cancelled',
};

export type InvoiceStatusType =
  (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];
