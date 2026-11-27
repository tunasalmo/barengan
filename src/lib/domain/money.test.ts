import { describe, expect, it } from "vitest";
import { balanceLabel, formatNumber, formatRupiah, isPositiveRupiah, parseRupiah } from "./money";

describe("formatRupiah", () => {
  it("memformat ribuan dengan titik", () => {
    expect(formatRupiah(1500000)).toBe("Rp1.500.000");
    expect(formatRupiah(0)).toBe("Rp0");
    expect(formatRupiah(500)).toBe("Rp500");
  });
  it("negatif di depan", () => {
    expect(formatRupiah(-850000)).toBe("-Rp850.000");
  });
  it("menerima bigint", () => {
    expect(formatRupiah(6000000n)).toBe("Rp6.000.000");
  });
});

describe("parseRupiah", () => {
  it("menerima berbagai format", () => {
    expect(parseRupiah("1.500.000")).toBe(1500000);
    expect(parseRupiah("Rp1.500.000")).toBe(1500000);
    expect(parseRupiah("1500000")).toBe(1500000);
  });
  it("menolak desimal dan kosong", () => {
    expect(parseRupiah("1.500,50")).toBeNull();
    expect(parseRupiah("")).toBeNull();
    expect(parseRupiah("abc")).toBeNull();
  });
});

describe("guard & label", () => {
  it("isPositiveRupiah", () => {
    expect(isPositiveRupiah(1000)).toBe(true);
    expect(isPositiveRupiah(0)).toBe(false);
    expect(isPositiveRupiah(-5)).toBe(false);
    expect(isPositiveRupiah(1.5)).toBe(false);
    expect(isPositiveRupiah("1000")).toBe(false);
  });
  it("balanceLabel", () => {
    expect(balanceLabel(150000)).toBe("receive");
    expect(balanceLabel(-850000)).toBe("pay");
    expect(balanceLabel(0)).toBe("settled");
  });
  it("formatNumber tanpa Rp", () => {
    expect(formatNumber(1500000)).toBe("1.500.000");
  });
});