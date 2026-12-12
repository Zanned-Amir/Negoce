/**
 * Invoice calculation — MUST stay in sync with
 * backend/src/modules/invoice/utils/invoice-calc.util.ts
 *
 * Fiscal rule (TVA = Base HT × taux, rounded once per rate):
 *   brut HT     = PU HT × Qté
 *   remise HT   = brut HT × remise %   (0 when there is no discount)
 *   HT ligne    = brut HT − remise HT
 *   Base HT     = Σ HT ligne of the rate
 *   TVA         = round(Base HT × taux)   ← e.g. 159.552 × 19 % = 30.315
 *   Total TTC   = Total HT + Total TVA
 *   Net à payer = Total TTC + timbre fiscal
 * Everything is computed in integer millimes (no float drift).
 */
import type { InvoiceItem } from "./types";

export const DEFAULT_TVA_RATE = 19;
export const TIMBRE_FISCAL = 1;

const toMill = (v: number) => Math.round(v * 1000);
const fromMill = (v: number) => v / 1000;

export interface LineInput {
  qty: number;
  puHT: number | null; // gross unit price HT
  puTTC?: number | null; // gross unit price TTC (reference price)
  tva: number | null; // rate %, null = unknown
  remisePct: number;
}

export interface ComputedLine {
  qty: number;
  tva: number;
  remisePct: number;
  /** gross unit price HT */
  puHT: number;
  /** unit price HT after discount */
  puNetHT: number;
  /** gross unit price TTC (before discount) */
  puTTCBrut: number;
  /** unit price TTC after discount */
  puTTC: number;
  brutHT: number;
  remise: number;
  totalHT: number;
  pTva: number;
  total: number;
}

export function computeLine(input: LineInput): ComputedLine {
  const qty = Number.isFinite(input.qty) ? input.qty : 0;
  let puHT = input.puHT ?? 0;
  let puTTC = input.puTTC ?? 0;
  let rate = input.tva;

  if (rate == null || !Number.isFinite(rate) || rate < 0) {
    rate =
      puHT > 0 && puTTC > 0
        ? Math.round((puTTC / puHT - 1) * 100)
        : DEFAULT_TVA_RATE;
  }
  if (puTTC <= 0 && puHT > 0) puTTC = puHT * (1 + rate / 100);
  if (puHT <= 0 && puTTC > 0) puHT = puTTC / (1 + rate / 100);

  const pct = Math.min(Math.max(input.remisePct || 0, 0), 100);
  const puTtcMill = toMill(puTTC);
  const puHtMill = toMill(puHT);
  const brutMill = Math.round(puHtMill * qty);
  // real discount only (no rounding artefact when remise = 0)
  const remiseMill = Math.round((brutMill * pct) / 100);
  const netMill = brutMill - remiseMill;
  // line TVA is informative; invoice TVA is rounded once per rate (computeTotals)
  const tvaMill = Math.round((netMill * rate) / 100);

  return {
    qty,
    tva: rate,
    remisePct: pct,
    puHT: fromMill(puHtMill),
    puNetHT: fromMill(Math.round((puHtMill * (100 - pct)) / 100)),
    puTTCBrut: fromMill(puTtcMill),
    puTTC: fromMill(Math.round((puTtcMill * (100 - pct)) / 100)),
    brutHT: fromMill(brutMill),
    remise: fromMill(remiseMill),
    totalHT: fromMill(netMill),
    pTva: fromMill(tvaMill),
    total: fromMill(netMill + tvaMill),
  };
}

export function computeTotals(
  items: Pick<InvoiceItem, "brutHT" | "remise" | "totalHT" | "tva">[],
  timbre = TIMBRE_FISCAL,
) {
  let brut = 0;
  let remise = 0;
  let net = 0;
  const bases: Record<string, number> = {};

  for (const it of items) {
    brut += toMill(it.brutHT);
    remise += toMill(it.remise);
    net += toMill(it.totalHT);
    const key = String(it.tva);
    bases[key] = (bases[key] ?? 0) + toMill(it.totalHT);
  }

  const tvaMap: Record<string, { base: number; tva: number }> = {};
  let tva = 0;
  for (const [rate, base] of Object.entries(bases)) {
    const t = Math.round((base * Number(rate)) / 100);
    tva += t;
    tvaMap[rate] = { base: fromMill(base), tva: fromMill(t) };
  }

  const timbreMill = toMill(timbre);
  return {
    totalBrutHT: fromMill(brut),
    totalRemise: fromMill(remise),
    totalHT: fromMill(net),
    totalTVA: fromMill(tva),
    totalTTC: fromMill(net + tva),
    timbre: fromMill(timbreMill),
    netAPayer: fromMill(net + tva + timbreMill),
    tvaMap,
  };
}

/** Number of boxes = Qté / colisage (null when colisage is unknown) */
export function boxCount(qty: number, colisage?: number | null): number | null {
  if (!colisage || colisage <= 0) return null;
  return Math.round((qty / colisage) * 100) / 100;
}

/** "6%" when every line has the same discount, otherwise "" */
export function uniformRemiseLabel(items: Pick<InvoiceItem, "remisePct">[]) {
  const rates = new Set(items.map((i) => i.remisePct || 0));
  if (rates.size !== 1) return "";
  const [r] = [...rates];
  return r > 0 ? `${r}%` : "";
}
