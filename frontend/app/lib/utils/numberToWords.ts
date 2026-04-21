const ONES = [
  "",
  "un",
  "deux",
  "trois",
  "quatre",
  "cinq",
  "six",
  "sept",
  "huit",
  "neuf",
  "dix",
  "onze",
  "douze",
  "treize",
  "quatorze",
  "quinze",
  "seize",
  "dix-sept",
  "dix-huit",
  "dix-neuf",
];

const TENS = [
  "",
  "",
  "vingt",
  "trente",
  "quarante",
  "cinquante",
  "soixante",
  "soixante",
  "quatre-vingt",
  "quatre-vingt",
];

function tensWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const u = n % 10;
  // 70s and 90s: soixante-dix... / quatre-vingt-dix...
  if (t === 7 || t === 9) {
    return TENS[t] + (u > 0 ? "-" + ONES[10 + u] : t === 9 ? "-dix" : "");
  }
  // 80: quatre-vingts (with s if alone), quatre-vingt-X
  if (t === 8) {
    return TENS[t] + (u > 0 ? "-" + ONES[u] : "s");
  }
  // 20-69
  return TENS[t] + (u > 0 ? "-" + ONES[u] : "");
}

function hundredsWords(n: number): string {
  if (n < 100) return tensWords(n);
  const h = Math.floor(n / 100);
  const r = n % 100;
  const hs = h > 1 ? ONES[h] + " cent" : "cent";
  return r === 0 ? hs + (h > 1 ? "s" : "") : hs + " " + tensWords(r);
}

export function toWords(amount: number): string {
  const n = Math.round(amount * 1000) / 1000;
  const dinars = Math.floor(n);
  const mills = Math.round((n - dinars) * 1000);

  let w = "";
  if (dinars === 0) {
    w = "zéro";
  } else if (dinars < 1000) {
    w = hundredsWords(dinars);
  } else {
    const th = Math.floor(dinars / 1000);
    const r = dinars % 1000;
    w =
      (th === 1 ? "mille" : hundredsWords(th) + " mille") +
      (r ? " " + hundredsWords(r) : "");
  }

  let res = w + " dinar" + (dinars > 1 ? "s" : "");
  if (mills > 0) {
    res += " et " + hundredsWords(mills) + " millime" + (mills > 1 ? "s" : "");
  }
  return res.charAt(0).toUpperCase() + res.slice(1) + ".";
}

export const fmt = (n: number | null | undefined, d = 3): string => {
  if (n == null || isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("fr-TN", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
};
