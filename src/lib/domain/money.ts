// Uang = integer Rupiah bulat (PRD v1.2 §8.1). Tidak ada float untuk nominal.

const idGroup = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** "Rp1.500.000"; negatif → "-Rp850.000". */
export function formatRupiah(value: number | bigint): string {
  const n = typeof value === "bigint" ? Number(value) : value;
  if (!Number.isFinite(n)) return "Rp0";
  const sign = n < 0 ? "-" : "";
  return `${sign}Rp${idGroup.format(Math.abs(Math.trunc(n)))}`;
}

/** Hanya angka (tanpa "Rp"), untuk tabel/kolom numerik. */
export function formatNumber(value: number | bigint): string {
  const n = typeof value === "bigint" ? Number(value) : value;
  return idGroup.format(Math.trunc(n));
}

/**
 * Parse input pengguna menjadi integer Rupiah.
 * Menerima "1.500.000", "Rp1.500.000", "1500000". Menolak desimal/pecahan.
 * Mengembalikan null bila tidak valid.
 */
export function parseRupiah(input: string): number | null {
  const s = input.trim().replace(/^Rp\s*/i, "").replace(/\s/g, "");
  if (s.includes(",")) return null; // koma = penanda desimal id-ID → tolak
  // terima digit polos, atau pengelompokan ribuan bertitik (1.500.000)
  if (!/^-?\d+$/.test(s) && !/^-?\d{1,3}(\.\d{3})+$/.test(s)) return null;
  const cleaned = s.replace(/\./g, "");
  const n = Number(cleaned);
  if (!Number.isSafeInteger(n)) return null;
  return n;
}

/** Guard: nominal wajib integer >= 0 (PRD: tidak ada nominal negatif/pecahan). */
export function isPositiveRupiah(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n > 0;
}

/** Tanda saldo untuk UI: positif = harus menerima, negatif = harus membayar. */
export function balanceLabel(net: number): "receive" | "pay" | "settled" {
  if (net > 0) return "receive";
  if (net < 0) return "pay";
  return "settled";
}

export function getContributionProgress(target: number, paid: number) {
  if (target <= 0) {
    return paid > 0
      ? { status: "exceeded", amount: paid } as const
      : { status: "no_target", amount: 0 } as const;
  }

  const remaining = target - paid;
  if (remaining > 0) {
    return paid <= 0
      ? { status: "not_started", amount: remaining } as const
      : { status: "incomplete", amount: remaining } as const;
  }
  if (remaining < 0) return { status: "exceeded", amount: -remaining } as const;
  return { status: "complete", amount: 0 } as const;
}