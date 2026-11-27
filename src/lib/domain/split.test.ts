import { describe, expect, it } from "vitest";
import { equalSplit, percentageToAmounts, validateCustom, validatePercentage } from "./split";

describe("equalSplit", () => {
  it("membagi rata tanpa sisa", () => {
    expect(equalSplit(6000000, 3)).toEqual([2000000, 2000000, 2000000]);
    expect(equalSplit(9000000, 3)).toEqual([3000000, 3000000, 3000000]);
  });
  it("sisa dibagikan deterministik (largest remainder)", () => {
    expect(equalSplit(1000000, 3)).toEqual([333334, 333333, 333333]);
    expect(equalSplit(10, 3)).toEqual([4, 3, 3]);
  });
  it("Σ selalu = total", () => {
    for (const total of [1, 7, 999999, 1000000, 6000001]) {
      for (const n of [1, 2, 3, 4, 7]) {
        const parts = equalSplit(total, n);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
        expect(parts.every((p) => Number.isInteger(p) && p >= 0)).toBe(true);
      }
    }
  });
  it("menolak input tidak valid", () => {
    expect(() => equalSplit(-1, 3)).toThrow("INVALID_TOTAL");
    expect(() => equalSplit(100, 0)).toThrow("INVALID_COUNT");
    expect(() => equalSplit(1.5, 2)).toThrow("INVALID_TOTAL");
  });
});

describe("validateCustom", () => {
  it("valid bila Σ = budget", () => {
    expect(validateCustom([4000000, 3000000, 2000000], 9000000)).toBe(true);
  });
  it("tolak bila Σ ≠ budget atau negatif", () => {
    expect(validateCustom([1, 1, 1], 9000000)).toBe(false);
    expect(validateCustom([-1, 9000001], 9000000)).toBe(false);
    expect(validateCustom([], 0)).toBe(false);
  });
});

describe("percentage", () => {
  it("validasi Σ = 100", () => {
    expect(validatePercentage([50, 30, 20])).toBe(true);
    expect(validatePercentage([50, 50, 10])).toBe(false);
  });
  it("konversi ke integer dengan Σ = total", () => {
    const amounts = percentageToAmounts(1000000, [33.33, 33.33, 33.34]);
    expect(amounts.reduce((a, b) => a + b, 0)).toBe(1000000);
    expect(amounts.every((a) => Number.isInteger(a))).toBe(true);
  });
});