export const ZERO_DECIMAL_CURRENCIES = ['jpy', 'krw', 'clp']; // Stripe zero-decimal list

export function toStripeAmount(unit_amount: number, currency: string): number {
  if (ZERO_DECIMAL_CURRENCIES.includes(currency.toLowerCase())) {
    return Math.round(unit_amount); // no conversion needed
  }
  return Math.round(unit_amount * 100); // 29.99 → 2999
}

export function toFlouciAmount(unit_amount: number): number {
  // Flouci is TND only — 1 TND = 1000 millimes
  return Math.round(unit_amount * 1000); // 29.999 → 29999
}
