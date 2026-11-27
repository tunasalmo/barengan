// Rekomendasi pelunasan greedy (PRD v1.2 §8.6). Cermin SQL suggest_settlements.
// Hasil berupa daftar transfer minimum; bukan satu-satunya solusi optimal.

export interface Balance {
  id: string;
  net: number; // > 0 menerima, < 0 membayar
}
export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

/**
 * Greedy: debitur terbesar membayar kreditur terbesar, ulang sampai nol.
 * Mengabaikan saldo 0. Σ debitur harus = Σ kreditur (invarian plan).
 */
export function greedyTransfers(balances: Balance[]): Transfer[] {
  const debtors = balances
    .filter((b) => b.net < 0)
    .map((b) => ({ id: b.id, amt: -b.net }))
    .sort((a, b) => b.amt - a.amt || (a.id < b.id ? -1 : 1));
  const creditors = balances
    .filter((b) => b.net > 0)
    .map((b) => ({ id: b.id, amt: b.net }))
    .sort((a, b) => b.amt - a.amt || (a.id < b.id ? -1 : 1));

  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  let guard = 0;
  while (i < debtors.length && j < creditors.length && guard < 10000) {
    guard += 1;
    const pay = Math.min(debtors[i].amt, creditors[j].amt);
    if (pay > 0) out.push({ from: debtors[i].id, to: creditors[j].id, amount: pay });
    debtors[i].amt -= pay;
    creditors[j].amt -= pay;
    if (debtors[i].amt === 0) i += 1;
    if (creditors[j].amt === 0) j += 1;
  }
  return out;
}