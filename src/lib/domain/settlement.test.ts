import { describe, expect, it } from "vitest";
import { greedyTransfers } from "./settlement";

describe("greedyTransfers", () => {
  it("contoh PRD §8.4 → 3 transfer dari pemegang kas", () => {
    const transfers = greedyTransfers([
      { id: "A", net: -850000 },
      { id: "B", net: 550000 },
      { id: "C", net: 150000 },
      { id: "D", net: 150000 },
    ]);
    expect(transfers).toHaveLength(3);
    expect(transfers).toEqual([
      { from: "A", to: "B", amount: 550000 },
      { from: "A", to: "C", amount: 150000 },
      { from: "A", to: "D", amount: 150000 },
    ]);
  });

  it("mengabaikan saldo nol", () => {
    expect(greedyTransfers([{ id: "A", net: 0 }, { id: "B", net: 0 }])).toEqual([]);
  });

  it("satu debitur menutup beberapa kreditur (sisa bertahap)", () => {
    const transfers = greedyTransfers([
      { id: "A", net: -1000 },
      { id: "B", net: 600 },
      { id: "C", net: 400 },
    ]);
    expect(transfers).toEqual([
      { from: "A", to: "B", amount: 600 },
      { from: "A", to: "C", amount: 400 },
    ]);
  });

  it("beberapa debitur menutup satu kreditur", () => {
    const transfers = greedyTransfers([
      { id: "A", net: -300 },
      { id: "B", net: -200 },
      { id: "C", net: 500 },
    ]);
    expect(transfers).toEqual([
      { from: "A", to: "C", amount: 300 },
      { from: "B", to: "C", amount: 200 },
    ]);
  });

  it("konservasi: total transfer = total kreditur", () => {
    const balances = [
      { id: "A", net: -700 },
      { id: "B", net: -300 },
      { id: "C", net: 500 },
      { id: "D", net: 500 },
    ];
    const transfers = greedyTransfers(balances);
    const total = transfers.reduce((a, t) => a + t.amount, 0);
    expect(total).toBe(1000);
    expect(transfers.every((t) => t.amount > 0)).toBe(true);
  });
});