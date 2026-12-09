/**
 * Invoice calculation — MUST stay in sync with
 * backend/src/modules/invoice/utils/invoice-calc.util.ts
 *
 *   brut HT     = PU HT × Qté
 *   remise      = brut HT × taux remise
 *   net HT      = brut HT − remise
 *   TVA         = Σ per rate ( Σ net HT of the rate × rate )
 *   TTC         = net HT + TVA
 *   Net à payer = TTC + timbre fiscal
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
  puTTC?: number | null; // gross unit price TTC (fallback only)
  tva: number | null; // rate %, null = unknown
  remisePct: number;
}

export interface ComputedLine {
  qty: number;
  tva: number;
  remisePct: number;
  puHT: number;
  puNetHT: number;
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
  const puTTC = input.puTTC ?? 0;
  let rate = input.tva;

  if (rate == null || !Number.isFinite(rate) || rate < 0) {
    rate =
      puHT > 0 && puTTC > 0
        ? Math.round((puTTC / puHT - 1) * 100)
        : DEFAULT_TVA_RATE;
  }
  if (puHT <= 0 && puTTC > 0) puHT = puTTC / (1 + rate / 100);

  const pct = Math.min(Math.max(input.remisePct || 0, 0), 100);

  const puHtMill = toMill(puHT);
  const brutMill = Math.round(puHtMill * qty);
  const remiseMill = Math.round((brutMill * pct) / 100);
  const netMill = brutMill - remiseMill;
  const puNetMill = Math.round(puHtMill * (1 - pct / 100));
  const puTtcMill = Math.round(puNetMill * (1 + rate / 100));
  const tvaMill = Math.round((netMill * rate) / 100);

  return {
    qty,
    tva: rate,
    remisePct: pct,
    puHT: fromMill(puHtMill),
    puNetHT: fromMill(puNetMill),
    puTTC: fromMill(puTtcMill),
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

/** "6%" when every line has the same discount, otherwise "" */
export function uniformRemiseLabel(items: Pick<InvoiceItem, "remisePct">[]) {
  const rates = new Set(items.map((i) => i.remisePct || 0));
  if (rates.size !== 1) return "";
  const [r] = [...rates];
  return r > 0 ? `${r}%` : "";
}
