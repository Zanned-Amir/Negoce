export const INVOICE_STATUS = {
  ACTIVE: 'active',
  CANCELLED: 'cancelled',
};

export type InvoiceStatusType =
  (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];

// Temporary compatibility enum for database synchronize.
// Existing rows may still contain legacy values from the previous model.
export const INVOICE_STATUS_DB = {
  ...INVOICE_STATUS,
  PENDING: 'pending',
  PAID: 'paid',
} as const;

export type InvoiceStatusDbType =
  (typeof INVOICE_STATUS_DB)[keyof typeof INVOICE_STATUS_DB];
