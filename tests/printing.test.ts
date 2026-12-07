import { describe, expect, it } from "vitest";
import { splitGst } from "../convex/lib/payments";
import { COLUMNS, EscPos, toAscii, wrap } from "../src/lib/printing/escpos";
import { layoutBill, layoutKot, toEscPos, type PrintLine, type PrintOrder } from "../src/lib/printing/documents";

const text = (lines: PrintLine[]) => lines.map((l) => ("rule" in l ? l.rule.repeat(5) : l.text));
const find = (lines: PrintLine[], start: string) => text(lines).find((t) => t.startsWith(start));

const restaurant = {
  name: "Test Cafe",
  address: "MG Road, Kochi",
  currency: "INR",
  gstEnabled: true,
  gstPercentage: 5,
  gstNumber: "32ABCDE1234F1Z5",
};

const order = (over: Partial<PrintOrder> = {}): PrintOrder => ({
  items: JSON.stringify([
    { name: "Biryani (Full)", quantity: 2, price: 250, note: "Less spicy" },
    { name: "Lime soda", quantity: 1, price: 61, hsn: "2202" },
  ]),
  orderNumber: 12,
  createdAt: Date.UTC(2026, 0, 5, 7, 0),
  totalAmount: 561,
  ...over,
});

describe("splitGst", () => {
  it("halves the rate and keeps the total exact", () => {
    expect(splitGst(28.05, 5)).toEqual({ cgst: 14.03, sgst: 14.02, halfRate: 2.5 });
    const { cgst, sgst } = splitGst(10.01, 18);
    expect(Math.round((cgst + sgst) * 100) / 100).toBe(10.01);
  });
});

describe("escpos helpers", () => {
  it("replaces characters thermal printers can't print", () => {
    expect(toAscii("₹120 – “nice”")).toBe("Rs.120 - \"nice\"");
  });

  it("wraps to the paper width", () => {
    const parts = wrap("Paneer butter masala with extra butter naan", 16);
    expect(parts.every((p) => p.length <= 16)).toBe(true);
    expect(parts.join(" ")).toBe("Paneer butter masala with extra butter naan");
  });

  it("starts with init and ends with a cut", () => {
    const bytes = new EscPos(80).line("Hi").cut().encode();
    expect([...bytes.slice(0, 2)]).toEqual([0x1b, 0x40]);
    expect([...bytes.slice(-4, -2)]).toEqual([0x1d, 0x56]);
  });
});

describe("bill layout", () => {
  it("prints CGST and SGST at half the rate that add up to the total", () => {
    const lines = layoutBill([order()], restaurant, "Table 4", 80);
    expect(find(lines, "CGST @ 2.5%")).toMatch(/14\.03$/);
    expect(find(lines, "SGST @ 2.5%")).toMatch(/14\.02$/);
    expect(find(lines, "TOTAL")).toMatch(/589\.05$/);
    expect(text(lines)).toContain("GSTIN: 32ABCDE1234F1Z5");
    expect(text(lines).some((t) => t.includes("HSN 2202"))).toBe(true);
    expect(text(lines).some((t) => t.startsWith("SAC 996331"))).toBe(true);
  });

  it("keeps every line within the paper width", () => {
    for (const paper of [58, 80] as const) {
      for (const l of layoutBill([order()], restaurant, "Table 4", paper)) {
        if ("rule" in l) continue;
        expect(l.text.length).toBeLessThanOrEqual(l.big ? COLUMNS[paper] / 2 : COLUMNS[paper]);
      }
    }
  });

  it("merges the same dish across orders of one table", () => {
    const lines = layoutBill([order(), order({ orderNumber: 13 })], restaurant, "Table 4", 80);
    expect(find(lines, "Biryani (Full)")).toMatch(/\s4\s/);
    expect(text(lines)).toContain("Orders: #12, #13");
  });

  it("has no tax lines without GST", () => {
    const lines = layoutBill([order()], { ...restaurant, gstEnabled: false }, "Table 4", 58);
    expect(find(lines, "CGST")).toBeUndefined();
    expect(find(lines, "TOTAL")).toMatch(/561\.00$/);
  });

  it("prints the cash change on a paid bill", () => {
    const paid = order({ paidAt: Date.now(), billNumber: 7, paymentMethod: "cash", amountPaid: 589.05, cashReceived: 600 });
    const lines = layoutBill([paid], restaurant, "Table 4", 80);
    expect(text(lines)).toContain("TAX INVOICE");
    expect(find(lines, "Change")).toMatch(/10\.95$/);
  });
});

describe("KOT layout", () => {
  it("has the table, items and notes but no prices", () => {
    const lines = layoutKot(order({ source: "staff", takenBy: "Ravi" }), "Table 4", 80);
    const all = text(lines).join("\n");
    expect(all).toContain("Table 4");
    expect(all).toContain("2 x Biryani (Full)");
    expect(all).toContain(">> Less spicy");
    expect(all).toContain("Taken by: Ravi");
    expect(all).not.toContain("250");
  });

  it("marks reprints", () => {
    expect(text(layoutKot(order(), "T1", 58, true))).toContain("** REPRINT **");
  });

  it("opens the cash drawer only when asked", () => {
    const lines = layoutKot(order(), "T1", 58);
    const kick = (b: Uint8Array) => [...b].some((x, i) => x === 0x1b && b[i + 1] === 0x70);
    expect(kick(toEscPos(lines, 58))).toBe(false);
    expect(kick(toEscPos(lines, 58, { openDrawer: true }))).toBe(true);
  });
});
