/**
 * Invoice calculation — single source of truth on the backend.
 * MUST stay in sync with frontend/app/features/invoice/calc.ts
 *
 * Flow (all amounts in TND with 3 decimals, computed in integer millimes):
 *   brut HT   = PU HT × Qté
 *   remise    = brut HT × taux remise
 *   net HT    = brut HT − remise
 *   TVA       = Σ per rate ( Σ net HT of the rate × rate )   ← rounded once per rate
 *   TTC       = net HT + TVA
 *   Net à payer = TTC + timbre fiscal
 */

export const DEFAULT_TVA_RATE = 19;
export const TIMBRE_FISCAL = 1;

export const toMill = (v: number): number => Math.round(v * 1000);
export const fromMill = (v: number): number => v / 1000;

export const parseNumber = (value: unknown): number | null => {
  if (value == null) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const text = String(value)
    .trim()
    .replace(/\s/g, '')
    .replace(/,/g, '.')
    .replace(/[^\d.-]/g, '');
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
};

export interface LineInput {
  qty: unknown;
  pu_ht?: unknown; // gross unit price HT (before discount)
  pu_ttc?: unknown; // gross unit price TTC — used only as fallback
  tva?: unknown; // rate in %
  remise_pct?: unknown; // discount in %
}

export interface LineResult {
  qty: number;
  tvaRate: number;
  remisePct: number;
  puHtMill: number;
  puNetHtMill: number;
  puTtcMill: number;
  brutHtMill: number;
  remiseMill: number;
  netHtMill: number;
  tvaMill: number;
}

export function computeLine(input: LineInput): LineResult {
  const qty = parseNumber(input.qty) ?? 0;
  let puHT = parseNumber(input.pu_ht) ?? 0;
  const puTTC = parseNumber(input.pu_ttc) ?? 0;
  let rate = parseNumber(input.tva);

  // missing rate → infer from PU TTC / PU HT, else default
  if (rate == null || rate < 0) {
    rate =
      puHT > 0 && puTTC > 0
        ? Math.round((puTTC / puHT - 1) * 100)
        : DEFAULT_TVA_RATE;
  }
  // missing PU HT → derive from PU TTC
  if (puHT <= 0 && puTTC > 0) puHT = puTTC / (1 + rate / 100);

  const pct = Math.min(Math.max(parseNumber(input.remise_pct) ?? 0, 0), 100);

  const puHtMill = toMill(puHT);
  const brutHtMill = Math.round(puHtMill * qty);
  const remiseMill = Math.round((brutHtMill * pct) / 100);
  const netHtMill = brutHtMill - remiseMill;
  const puNetHtMill = Math.round(puHtMill * (1 - pct / 100));
  const puTtcMill = Math.round(puNetHtMill * (1 + rate / 100));
  const tvaMill = Math.round((netHtMill * rate) / 100);

  return {
    qty,
    tvaRate: rate,
    remisePct: pct,
    puHtMill,
    puNetHtMill,
    puTtcMill,
    brutHtMill,
    remiseMill,
    netHtMill,
    tvaMill,
  };
}

export function computeTotals(lines: LineResult[], timbre = TIMBRE_FISCAL) {
  const byRate = new Map<number, number>();
  let brut = 0;
  let remise = 0;
  let net = 0;
  for (const l of lines) {
    brut += l.brutHtMill;
    remise += l.remiseMill;
    net += l.netHtMill;
    byRate.set(l.tvaRate, (byRate.get(l.tvaRate) ?? 0) + l.netHtMill);
  }
  let tva = 0;
  for (const [rate, base] of byRate) tva += Math.round((base * rate) / 100);

  const timbreMill = toMill(timbre);
  return {
    totalBrutHt: fromMill(brut),
    totalRemise: fromMill(remise),
    totalHt: fromMill(net),
    totalTva: fromMill(tva),
    totalTtc: fromMill(net + tva),
    timbre: fromMill(timbreMill),
    netAPayer: fromMill(net + tva + timbreMill),
  };
}
