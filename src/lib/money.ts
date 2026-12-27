/**
 * Integer-based monetary helpers for Egyptian Pounds (EGP).
 * All financial values are stored in the database as integer piastres (1 EGP = 100 piastres)
 * to eliminate floating-point arithmetic errors.
 */

export function toPiastres(egp: number | string): number {
  if (typeof egp === "number") {
    if (!Number.isFinite(egp)) {
      throw new Error("قيمة مالية غير صالحة");
    }
    return Math.round(egp * 100);
  }

  const cleaned = egp.trim().replace(/,/g, "");
  if (!cleaned) return 0;

  const match = cleaned.match(/^(-)?(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) {
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) {
      throw new Error("قيمة مالية غير صالحة");
    }
    return Math.round(parsed * 100);
  }

  const sign = match[1] === "-" ? -1 : 1;
  const pounds = parseInt(match[2], 10);
  const fraction = (match[3] ?? "").padEnd(2, "0");
  const piastres = parseInt(fraction, 10);

  return sign * (pounds * 100 + piastres);
}

export function fromPiastres(piastres: number): number {
  if (!Number.isFinite(piastres)) return 0;
  return Math.round(piastres) / 100;
}

export function formatEGP(
  piastres: number,
  options: { showCurrency?: boolean; decimals?: boolean } = {}
): string {
  const { showCurrency = true, decimals = true } = options;
  const safe = Number.isFinite(piastres) ? Math.round(piastres) : 0;
  const value = safe / 100;

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals ? 2 : safe % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);

  return showCurrency ? `${formatted} ج.م` : formatted;
}

export function formatCompactEGP(piastres: number): string {
  const value = (Number.isFinite(piastres) ? piastres : 0) / 100;
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}م ج.م`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${(value / 1_000).toFixed(1)}ألف ج.م`;
  }
  return `${value.toFixed(0)} ج.م`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(Number.isFinite(value) ? value : 0);
}

/**
 * Computes percentage in integer basis points (1% = 100 bps) without float drift.
 */
export function applyBasisPoints(amountPiastres: number, bps: number): number {
  return Math.round((amountPiastres * bps) / 10000);
}
