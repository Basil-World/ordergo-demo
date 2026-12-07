import { describe, expect, it } from "vitest";
import { isSoldOut, statusUsesStock, stockLeft, validStockCount } from "../convex/lib/stock";

const today = "2026-12-04";
const yesterday = "2026-12-03";

describe("stockLeft", () => {
  it("is unlimited unless the item has limited stock", () => {
    expect(stockLeft({}, today)).toBeNull();
    expect(stockLeft({ stockLimited: false, stockQty: 0 }, today)).toBeNull();
    expect(isSoldOut({ stockLimited: false, stockQty: 0 }, today)).toBe(false);
  });

  it("uses the saved count on the same day", () => {
    expect(stockLeft({ stockLimited: true, stockQty: 7, stockDay: today }, today)).toBe(7);
    expect(isSoldOut({ stockLimited: true, stockQty: 0, stockDay: today }, today)).toBe(true);
  });

  it("stays sold out on later days without a daily refill", () => {
    expect(stockLeft({ stockLimited: true, stockQty: 0, stockDay: yesterday }, today)).toBe(0);
  });

  it("refills to the daily stock on a new day", () => {
    const item = { stockLimited: true, stockQty: 0, dailyStock: 20, stockDay: yesterday };
    expect(stockLeft(item, today)).toBe(20);
    expect(isSoldOut(item, today)).toBe(false);
    // ...but not again later the same day once it has been used.
    expect(stockLeft({ ...item, stockQty: 3, stockDay: today }, today)).toBe(3);
  });

  it("never reports less than zero", () => {
    expect(stockLeft({ stockLimited: true, stockQty: -4, stockDay: today }, today)).toBe(0);
  });
});

describe("statusUsesStock", () => {
  it("counts accepted orders only", () => {
    expect(statusUsesStock("pending")).toBe(false);
    expect(statusUsesStock("cancelled")).toBe(false);
    for (const s of ["preparing", "ready", "served", "completed", "paid"]) expect(statusUsesStock(s)).toBe(true);
  });
});

describe("validStockCount", () => {
  it("accepts whole numbers from 0", () => {
    expect(validStockCount(0)).toBe(true);
    expect(validStockCount(25)).toBe(true);
    expect(validStockCount(-1)).toBe(false);
    expect(validStockCount(2.5)).toBe(false);
  });
});
