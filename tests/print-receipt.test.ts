import { describe, expect, it } from "vitest";
import { escapeHtml, generateReceiptHTML } from "../src/lib/print-receipt";

const attack = `<img src=x onerror="alert(1)">`;

describe("escapeHtml", () => {
  it("escapes every HTML-significant character", () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;"
    );
  });

  it("handles empty values", () => {
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(null)).toBe("");
  });
});

describe("generateReceiptHTML", () => {
  it("never emits people-supplied text as markup", () => {
    const html = generateReceiptHTML(
      {
        _id: "order1234",
        items: JSON.stringify([{ itemId: "i1", name: attack, price: 10, quantity: 1 }]),
        totalAmount: 10,
        createdAt: Date.now(),
        customerName: attack,
      } as unknown as Parameters<typeof generateReceiptHTML>[0],
      { name: attack, address: attack, phone: attack, currency: "INR" } as unknown as Parameters<
        typeof generateReceiptHTML
      >[1],
      1
    );
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
