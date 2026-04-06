export const PAYMENT_PROVIDERS = {
  stripe: 'stripe',
  flouci: 'flouci',
} as const;

export type PaymentProvider =
  (typeof PAYMENT_PROVIDERS)[keyof typeof PAYMENT_PROVIDERS];

export const PAYMENT_STATUS = {
  pending: 'pending',
  completed: 'completed',
  expired: 'expired',
  refunded: 'refunded',
  failed: 'failed',
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const INVOICE_STATUS = {
  draft: 'draft', // Invoice is being prepared and not yet sent to the customer
  sent: 'sent', // Invoice has been sent to the customer but not yet paid
  paid: 'paid', // Invoice has been paid in full
  overdue: 'overdue', // Invoice is past its due date and has not been paid
  cancelled: 'cancelled', // Invoice has been cancelled and will not be paid
  refunded: 'refunded', // Invoice has been refunded after payment
} as const;

export type InvoiceStatus =
  (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];

export type FlouciConfig = {
  api_key: string;
  secret_key: string;
  api_url: string;
};

export const flouciTransactionStatus = {
  success: 'SUCCESS',
  pending: 'PENDING',
  expired: 'EXPIRED',
  failure: 'FAILURE',
} as const;

export type FlouciTransactionStatus =
  (typeof flouciTransactionStatus)[keyof typeof flouciTransactionStatus];

export const StripeTransactiontStatus = {
  open: 'open',
  complete: 'complete',
  expired: 'expired',
} as const;

export type StripeTransactionStatus =
  (typeof StripeTransactiontStatus)[keyof typeof StripeTransactiontStatus];

export const CURRENCY = {
  usd: 'USD',
  eur: 'EUR',
  tnd: 'TND',
} as const;

export type Currency = (typeof CURRENCY)[keyof typeof CURRENCY];

export type flouciResponse = {
  result: {
    success: boolean;
    payment_id: string;
    link: string;
    developer_tracking_id: string;
  };
  name: string;
  code: number;
  version: string;
};

export type flouciRequest = {
  amount: number;

  success_link: string;

  fail_link: string;

  webhook?: string;

  developer_tracking_id?: string;

  session_timeout_secs: number;

  accept_card: boolean;

  client_id?: string;

  image_url?: string;
};

export type PaymentResult= {
  payment_id: string;
  payment_url: string;
  provider: string
}
