/**
 * Invoice calculation — single source of truth on the backend.
 * MUST stay in sync with frontend/app/features/invoice/calc.ts
 *
 * The BL system prices in TTC, so TTC is the reference (it matches the
 * "total_net" column of the BL exports to the millime). In integer millimes:
 *   TTC ligne   = PU TTC × Qté × (1 − remise %)      ← rounded per line
 *   brut HT     = PU HT × Qté
 *   remise HT   = brut HT × remise %   (0 when there is no discount)
 *   HT ligne    = brut HT − remise HT
 *   TVA ligne   = TTC ligne − HT ligne  (absorbs the PU HT / PU TTC rounding)
 *   Total TTC   = Σ TTC ligne   ·  Total HT = Σ HT ligne  ·  TVA = TTC − HT
 *   Net à payer = Total TTC + timbre fiscal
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
  pu_ttc?: unknown; // gross unit price TTC (reference price)
  tva?: unknown; // rate in %
  remise_pct?: unknown; // discount in %
}

export interface LineResult {
  qty: number;
  tvaRate: number;
  remisePct: number;
  puHtMill: number;
  puNetHtMill: number;
  /** gross unit TTC */
  puTtcBrutMill: number;
  /** unit TTC after discount */
  puTtcMill: number;
  brutHtMill: number;
  remiseMill: number;
  netHtMill: number;
  tvaMill: number;
  ttcMill: number;
}

export function computeLine(input: LineInput): LineResult {
  const qty = parseNumber(input.qty) ?? 0;
  let puHT = parseNumber(input.pu_ht) ?? 0;
  let puTTC = parseNumber(input.pu_ttc) ?? 0;
  let rate = parseNumber(input.tva);

  // missing rate → infer from PU TTC / PU HT, else default
  if (rate == null || rate < 0) {
    rate =
      puHT > 0 && puTTC > 0
        ? Math.round((puTTC / puHT - 1) * 100)
        : DEFAULT_TVA_RATE;
  }
  if (puTTC <= 0 && puHT > 0) puTTC = puHT * (1 + rate / 100);
  if (puHT <= 0 && puTTC > 0) puHT = puTTC / (1 + rate / 100);

  const pct = Math.min(Math.max(parseNumber(input.remise_pct) ?? 0, 0), 100);
  const puTtcBrutMill = toMill(puTTC);
  const puHtMill = toMill(puHT);
  const ttcMill = Math.round((puTtcBrutMill * qty * (100 - pct)) / 100);
  const brutHtMill = Math.round(puHtMill * qty);
  // real discount only (no rounding artefact when remise = 0)
  const remiseMill = Math.round((brutHtMill * pct) / 100);
  const netHtMill = brutHtMill - remiseMill;

  return {
    qty,
    tvaRate: rate,
    remisePct: pct,
    puHtMill,
    puNetHtMill: Math.round((puHtMill * (100 - pct)) / 100),
    puTtcBrutMill,
    puTtcMill: Math.round((puTtcBrutMill * (100 - pct)) / 100),
    brutHtMill,
    remiseMill,
    netHtMill,
    tvaMill: ttcMill - netHtMill,
    ttcMill,
  };
}

export function computeTotals(lines: LineResult[], timbre = TIMBRE_FISCAL) {
  let brut = 0;
  let remise = 0;
  let net = 0;
  let ttc = 0;
  for (const l of lines) {
    brut += l.brutHtMill;
    remise += l.remiseMill;
    net += l.netHtMill;
    ttc += l.ttcMill;
  }

  const timbreMill = toMill(timbre);
  return {
    totalBrutHt: fromMill(brut),
    totalRemise: fromMill(remise),
    totalHt: fromMill(net),
    totalTva: fromMill(ttc - net),
    totalTtc: fromMill(ttc),
    timbre: fromMill(timbreMill),
    netAPayer: fromMill(ttc + timbreMill),
  };
}
