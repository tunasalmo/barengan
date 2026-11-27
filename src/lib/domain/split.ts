// Pembagian kontribusi (PRD v1.2 §8.3). Cermin logika SQL recompute_equal_targets.
// Semua hasil integer Rupiah; Σ hasil wajib = total (sisa dibagikan deterministik).

/**
 * Equal Split dengan largest-remainder: floor(total/n), sisa dibagikan
 * satu-per-satu mulai indeks 0 (urut joined_at). Σ = total selalu.
 */
export function equalSplit(total: number, n: number): number[] {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error("INVALID_TOTAL");
  if (!Number.isInteger(n) || n <= 0) throw new Error("INVALID_COUNT");
  const base = Math.floor(total / n);
  const remainder = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

/** Custom Amount valid bila setiap target integer >= 0 dan Σ = budget. */
export function validateCustom(targets: number[], budget: number): boolean {
  if (targets.length === 0) return false;
  if (!targets.every((t) => Number.isSafeInteger(t) && t >= 0)) return false;
  return targets.reduce((a, b) => a + b, 0) === budget;
}

/** Persentase valid bila Σ = 100 (toleransi 0.01 untuk pembulatan input). */
export function validatePercentage(percents: number[]): boolean {
  if (percents.length === 0) return false;
  if (!percents.every((p) => Number.isFinite(p) && p >= 0)) return false;
  const sum = percents.reduce((a, b) => a + b, 0);
  return Math.abs(sum - 100) <= 0.01;
}

/** Konversi persentase → nominal integer, sisa dibagikan largest-remainder. */
export function percentageToAmounts(total: number, percents: number[]): number[] {
  if (!validatePercentage(percents)) throw new Error("PERCENTAGE_SUM_MISMATCH");
  const raw = percents.map((p) => (total * p) / 100);
  const floors = raw.map((r) => Math.floor(r));
  let remainder = total - floors.reduce((a, b) => a + b, 0);
  // urutkan berdasarkan bagian pecahan terbesar, lalu indeks (deterministik)
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  const out = [...floors];
  for (const { i } of order) {
    if (remainder <= 0) break;
    out[i] += 1;
    remainder -= 1;
  }
  return out;
}