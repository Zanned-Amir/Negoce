export function formatCurrency(value: number, currency = "TND") {
  return new Intl.NumberFormat("fr-TN", {
    style: "currency",
    currency,
    minimumFractionDigits: 3,
  }).format(value);
}

export function formatDecimal(
  value: number | string | null | undefined,
  digits = 3,
) {
  const numeric = Number(value ?? 0);
  return Number.isFinite(numeric)
    ? numeric.toFixed(digits)
    : (0).toFixed(digits);
}

export function formatPhone(
  value: string | null | undefined,
  defaultCountryCode = "216",
) {
  const raw = value?.trim();
  if (!raw) return "";

  const plusNormalized = raw.replace(/[^\d+]/g, "");

  if (plusNormalized.startsWith("+")) {
    const digits = plusNormalized.slice(1).replace(/\D/g, "");
    return digits ? `+${digits}` : "";
  }

  if (plusNormalized.startsWith("00")) {
    const digits = plusNormalized.slice(2).replace(/\D/g, "");
    return digits ? `+${digits}` : "";
  }

  const digits = plusNormalized.replace(/\D/g, "");
  if (!digits) return "";

  if (digits.startsWith(defaultCountryCode)) {
    return `+${digits}`;
  }

  return `+${defaultCountryCode}${digits}`;
}
