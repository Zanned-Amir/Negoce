/**
 * Invoice calculation — MUST stay in sync with
 * backend/src/modules/invoice/utils/invoice-calc.util.ts
 *
 * The BL system prices in TTC, so TTC is the reference (it matches the
 * "total_net" column of the BL exports to the millime):
 *
 *   TTC ligne   = PU TTC × Qté × (1 − remise %)      ← rounded per line
 *   brut HT     = PU HT × Qté
 *   remise HT   = brut HT × remise %   (0 when there is no discount)
 *   HT ligne    = brut HT − remise HT
 *   TVA ligne   = TTC ligne − HT ligne  (absorbs the PU HT / PU TTC rounding)
 *   Total TTC   = Σ TTC ligne   ·  Total HT = Σ HT ligne  ·  TVA = TTC − HT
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
  const ttcMill = Math.round((puTtcMill * qty * (100 - pct)) / 100);
  const brutMill = Math.round(puHtMill * qty);
  // real discount only (no rounding artefact when remise = 0)
  const remiseMill = Math.round((brutMill * pct) / 100);
  const netMill = brutMill - remiseMill;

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
    pTva: fromMill(ttcMill - netMill),
    total: fromMill(ttcMill),
  };
}

export function computeTotals(
  items: Pick<InvoiceItem, "brutHT" | "remise" | "totalHT" | "tva" | "total">[],
  timbre = TIMBRE_FISCAL,
) {
  let brut = 0;
  let remise = 0;
  let net = 0;
  let ttc = 0;
  const tvaMap: Record<string, { base: number; tva: number }> = {};
  const acc: Record<string, { base: number; ttc: number }> = {};

  for (const it of items) {
    brut += toMill(it.brutHT);
    remise += toMill(it.remise);
    net += toMill(it.totalHT);
    ttc += toMill(it.total);
    const key = String(it.tva);
    acc[key] ??= { base: 0, ttc: 0 };
    acc[key].base += toMill(it.totalHT);
    acc[key].ttc += toMill(it.total);
  }
  for (const [rate, a] of Object.entries(acc)) {
    tvaMap[rate] = { base: fromMill(a.base), tva: fromMill(a.ttc - a.base) };
  }

  const timbreMill = toMill(timbre);
  return {
    totalBrutHT: fromMill(brut),
    totalRemise: fromMill(remise),
    totalHT: fromMill(net),
    totalTVA: fromMill(ttc - net),
    totalTTC: fromMill(ttc),
    timbre: fromMill(timbreMill),
    netAPayer: fromMill(ttc + timbreMill),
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
