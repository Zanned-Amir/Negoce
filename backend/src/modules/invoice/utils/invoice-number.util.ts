export interface InvoiceNumberingConfig {
  /** Tokens: {YYYY} {YY} {MM} {SEQ} — e.g. "FA {YYYY}/{SEQ}" → FA 2026/001 */
  format: string;
  padding: number;
  resetYearly: boolean;
  start: number;
}

export const DEFAULT_INVOICE_NUMBERING: InvoiceNumberingConfig = {
  format: 'FA {YYYY}/{SEQ}',
  padding: 3,
  resetYearly: true,
  start: 1,
};

export function formatInvoiceNumber(
  cfg: InvoiceNumberingConfig,
  seq: number,
  date: Date,
): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const format = cfg.format?.trim() || DEFAULT_INVOICE_NUMBERING.format;
  const padding = Math.min(Math.max(cfg.padding || 0, 1), 10);
  const seqText = String(seq).padStart(padding, '0');
  const out = format
    .replace(/\{YYYY\}/g, String(year))
    .replace(/\{YY\}/g, String(year).slice(-2))
    .replace(/\{MM\}/g, String(month).padStart(2, '0'))
    .replace(/\{SEQ\}/g, seqText);
  // a format without {SEQ} would produce duplicates → append it
  return /\{SEQ\}/.test(format) ? out : `${out}${seqText}`;
}

/** Extract the trailing sequence of a manually typed invoice number. */
export function extractSeq(invoiceNumber: string): number | null {
  const m = String(invoiceNumber).match(/(\d+)\s*$/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}
