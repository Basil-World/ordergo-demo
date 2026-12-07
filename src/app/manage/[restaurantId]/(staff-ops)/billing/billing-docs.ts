// Billing documents: accountant exports (CSV / PDF), shareable text
// receipts and GST tax invoices. All generated in the browser.
import { format } from "date-fns";
import { DEFAULT_SAC, PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/../convex/lib/payments";

export type BillingOrder = {
  _id: string;
  orderNumber?: number;
  billNumber?: number;
  tableLabel: string;
  items: string;
  createdAt: number;
  paidAt?: number;
  totalAmount: number;
  originalAmount?: number;
  discountAmount?: number;
  tipAmount?: number;
  amountPaid?: number;
  cashReceived?: number;
  paymentMethod?: PaymentMethod;
};

export type BillingRestaurant = {
  name: string;
  address: string;
  phone?: string;
  currency: string;
  gstEnabled?: boolean;
  gstPercentage?: number;
  gstNumber?: string;
  sacCode?: string;
  features?: string[];
};

type Item = { name: string; quantity: number; price: number; hsn?: string };

const gstRate = (r: BillingRestaurant) => (r.gstEnabled ? r.gstPercentage ?? 0 : 0);
const round2 = (n: number) => Math.round(n * 100) / 100;

// Amounts for one order, worked out the same way as the payment and receipt.
export function orderAmounts(order: BillingOrder, restaurant: BillingRestaurant) {
  const itemTotal = order.originalAmount ?? order.totalAmount;
  const discount = order.discountAmount ?? 0;
  const tip = order.tipAmount ?? 0;
  const gst = round2(order.totalAmount * (gstRate(restaurant) / 100));
  const paid = order.amountPaid ?? round2(order.totalAmount + gst + tip);
  return { itemTotal, discount, gst, tip, paid };
}

const itemsOf = (order: BillingOrder): Item[] => JSON.parse(order.items);
const methodLabel = (m?: PaymentMethod) => (m ? PAYMENT_METHOD_LABELS[m] : "");
// PDF core fonts have no rupee sign.
const pdfCurrency = (r: BillingRestaurant) => (r.currency === "INR" ? "Rs." : "$");

function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fileStamp = () => format(new Date(), "yyyy-MM-dd");
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// ---------- Export ----------

const EXPORT_COLUMNS = [
  "Bill No",
  "Order No",
  "Paid date",
  "Paid time",
  "Table",
  "Items",
  "Item total",
  "Discount",
  "GST",
  "Tip",
  "Amount paid",
  "Method",
  "Cash received",
];

function exportRows(orders: BillingOrder[], restaurant: BillingRestaurant) {
  return [...orders]
    .sort((a, b) => (a.paidAt ?? a.createdAt) - (b.paidAt ?? b.createdAt))
    .map((o) => {
      const a = orderAmounts(o, restaurant);
      const when = new Date(o.paidAt ?? o.createdAt);
      return [
        o.billNumber ?? "",
        o.orderNumber ?? "",
        format(when, "yyyy-MM-dd"),
        format(when, "HH:mm"),
        o.tableLabel,
        itemsOf(o).map((i) => `${i.quantity} x ${i.name}`).join("; "),
        a.itemTotal.toFixed(2),
        a.discount.toFixed(2),
        a.gst.toFixed(2),
        a.tip.toFixed(2),
        a.paid.toFixed(2),
        methodLabel(o.paymentMethod),
        o.cashReceived !== undefined ? o.cashReceived.toFixed(2) : "",
      ];
    });
}

export function exportCsv(orders: BillingOrder[], restaurant: BillingRestaurant, rangeLabel: string) {
  const escape = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [EXPORT_COLUMNS, ...exportRows(orders, restaurant)].map((row) => row.map(escape).join(","));
  // BOM so Excel opens it as UTF-8.
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  download(`${slug(restaurant.name)}-payments-${slug(rangeLabel)}-${fileStamp()}.csv`, blob);
}

export async function exportPdf(orders: BillingOrder[], restaurant: BillingRestaurant, rangeLabel: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const cur = pdfCurrency(restaurant);
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;

  doc.setFontSize(16);
  doc.text(`${restaurant.name} - Payments`, margin, 16);
  doc.setFontSize(10);
  doc.text(`${rangeLabel} · exported ${format(new Date(), "dd MMM yyyy, hh:mm a")}`, margin, 22);

  // Bill, order, date, table, items, item total, discount, GST, tip, paid, method
  const cols = [
    { title: "Bill", w: 14 },
    { title: "Order", w: 14 },
    { title: "Paid at", w: 30 },
    { title: "Table", w: 20 },
    { title: "Items", w: 90 },
    { title: "Items amt", w: 20, right: true },
    { title: "Discount", w: 18, right: true },
    { title: "GST", w: 16, right: true },
    { title: "Tip", w: 14, right: true },
    { title: "Paid", w: 22, right: true },
    { title: "Method", w: 15 },
  ];
  let y = 32;
  const drawHeader = () => {
    doc.setFont("helvetica", "bold");
    let x = margin;
    for (const c of cols) {
      doc.text(c.title, c.right ? x + c.w - 1 : x, y, { align: c.right ? "right" : "left" });
      x += c.w;
    }
    doc.setFont("helvetica", "normal");
    doc.line(margin, y + 2, pageW - margin, y + 2);
    y += 7;
  };
  doc.setFontSize(9);
  drawHeader();

  const totals = { itemTotal: 0, discount: 0, gst: 0, tip: 0, paid: 0 };
  const byMethod: Record<string, number> = {};
  for (const o of [...orders].sort((a, b) => (a.paidAt ?? 0) - (b.paidAt ?? 0))) {
    const a = orderAmounts(o, restaurant);
    for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] = round2(totals[k] + a[k]);
    const m = methodLabel(o.paymentMethod) || "Other";
    byMethod[m] = round2((byMethod[m] ?? 0) + a.paid);

    const itemText = doc.splitTextToSize(
      itemsOf(o).map((i) => `${i.quantity} x ${i.name}`).join(", "),
      cols[4].w - 2
    ) as string[];
    const rowH = Math.max(1, itemText.length) * 4.2 + 1.5;
    if (y + rowH > pageH - 24) {
      doc.addPage();
      y = 16;
      drawHeader();
    }
    const cells = [
      String(o.billNumber ?? "-"),
      String(o.orderNumber ?? "-"),
      format(new Date(o.paidAt ?? o.createdAt), "dd MMM, hh:mm a"),
      o.tableLabel,
      itemText,
      a.itemTotal.toFixed(2),
      a.discount ? a.discount.toFixed(2) : "-",
      a.gst ? a.gst.toFixed(2) : "-",
      a.tip ? a.tip.toFixed(2) : "-",
      a.paid.toFixed(2),
      methodLabel(o.paymentMethod) || "-",
    ];
    let x = margin;
    cells.forEach((cell, i) => {
      const c = cols[i];
      doc.text(cell, c.right ? x + c.w - 1 : x, y, { align: c.right ? "right" : "left" });
      x += c.w;
    });
    y += rowH;
  }

  if (y > pageH - 30) {
    doc.addPage();
    y = 16;
  }
  doc.line(margin, y - 2, pageW - margin, y - 2);
  doc.setFont("helvetica", "bold");
  doc.text(
    `${orders.length} orders · Items ${cur} ${totals.itemTotal.toFixed(2)} · Discount ${cur} ${totals.discount.toFixed(2)} · GST ${cur} ${totals.gst.toFixed(2)} · Tips ${cur} ${totals.tip.toFixed(2)} · Collected ${cur} ${totals.paid.toFixed(2)}`,
    margin,
    y + 4
  );
  doc.setFont("helvetica", "normal");
  doc.text(
    Object.entries(byMethod)
      .map(([m, amt]) => `${m}: ${cur} ${amt.toFixed(2)}`)
      .join("   "),
    margin,
    y + 10
  );

  doc.save(`${slug(restaurant.name)}-payments-${slug(rangeLabel)}-${fileStamp()}.pdf`);
}

// ---------- Share receipt ----------

export function receiptText(orders: BillingOrder[], restaurant: BillingRestaurant) {
  const cur = restaurant.currency === "INR" ? "₹" : "$";
  const first = orders[0];
  const lines: string[] = [restaurant.name];
  lines.push(
    first.billNumber !== undefined ? `Bill No. ${first.billNumber}` : `Order ${first.orderNumber ?? ""}`,
    `${first.tableLabel} · ${format(new Date(first.paidAt ?? first.createdAt), "dd MMM yyyy, hh:mm a")}`,
    ""
  );
  let itemTotal = 0;
  let discount = 0;
  let gst = 0;
  let tip = 0;
  let paid = 0;
  for (const o of orders) {
    for (const i of itemsOf(o)) lines.push(`${i.quantity} x ${i.name}  ${cur}${(i.price * i.quantity).toFixed(2)}`);
    const a = orderAmounts(o, restaurant);
    itemTotal += a.itemTotal;
    discount += a.discount;
    gst += a.gst;
    tip += a.tip;
    paid += a.paid;
  }
  lines.push("", `Subtotal ${cur}${itemTotal.toFixed(2)}`);
  if (discount) lines.push(`Discount -${cur}${discount.toFixed(2)}`);
  if (gst) lines.push(`GST (${gstRate(restaurant)}%) ${cur}${gst.toFixed(2)}`);
  if (tip) lines.push(`Tip ${cur}${tip.toFixed(2)}`);
  lines.push(`Total paid ${cur}${paid.toFixed(2)}${first.paymentMethod ? ` by ${methodLabel(first.paymentMethod)}` : ""}`);
  lines.push("", "Thank you for dining with us!");
  return lines.join("\n");
}

// Uses the phone's share sheet when available, otherwise opens WhatsApp.
export async function shareReceipt(orders: BillingOrder[], restaurant: BillingRestaurant) {
  const text = receiptText(orders, restaurant);
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title: `${restaurant.name} receipt`, text });
      return;
    } catch (e) {
      // Closing the share sheet is not an error.
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}

// ---------- GST invoice ----------

export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export async function gstInvoicePdf(
  orders: BillingOrder[],
  restaurant: BillingRestaurant,
  customer: { name: string; gstin: string }
) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const cur = pdfCurrency(restaurant);
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 15;
  const first = orders[0];
  const rate = gstRate(restaurant);

  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("TAX INVOICE", pageW / 2, 18, { align: "center" });

  doc.setFontSize(11);
  doc.text(restaurant.name, margin, 30);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const sellerLines = [
    ...(doc.splitTextToSize(restaurant.address, 85) as string[]),
    ...(restaurant.phone ? [`Phone: ${restaurant.phone}`] : []),
    `GSTIN: ${restaurant.gstNumber || "Not set"}`,
  ];
  doc.text(sellerLines, margin, 35);

  const invoiceNo = first.billNumber !== undefined ? `INV-${first.billNumber}` : `INV-${first._id.slice(-6).toUpperCase()}`;
  doc.text(
    [
      `Invoice No: ${invoiceNo}`,
      `Date: ${format(new Date(first.paidAt ?? first.createdAt), "dd MMM yyyy")}`,
      `Table: ${first.tableLabel}`,
      ...(first.paymentMethod ? [`Paid by: ${methodLabel(first.paymentMethod)}`] : []),
    ],
    pageW - margin,
    30,
    { align: "right" }
  );

  let y = 35 + sellerLines.length * 4.5 + 6;
  doc.setFont("helvetica", "bold");
  doc.text("Bill to", margin, y);
  doc.setFont("helvetica", "normal");
  doc.text([customer.name, `GSTIN: ${customer.gstin}`], margin, y + 5);
  y += 18;

  // Items
  const cols = [
    { title: "#", x: margin },
    { title: "Item", x: margin + 8 },
    { title: "HSN/SAC", x: pageW - margin - 88 },
    { title: "Qty", x: pageW - margin - 60, right: true },
    { title: "Rate", x: pageW - margin - 30, right: true },
    { title: "Amount", x: pageW - margin, right: true },
  ];
  doc.setFont("helvetica", "bold");
  cols.forEach((c) => doc.text(c.title, c.x, y, { align: c.right ? "right" : "left" }));
  doc.line(margin, y + 2, pageW - margin, y + 2);
  doc.setFont("helvetica", "normal");
  y += 7;
  let n = 1;
  let itemTotal = 0;
  let discount = 0;
  let tip = 0;
  for (const o of orders) {
    for (const i of itemsOf(o)) {
      const amount = i.price * i.quantity;
      doc.text(String(n++), cols[0].x, y);
      const nameLines = doc.splitTextToSize(i.name, 72) as string[];
      doc.text(nameLines, cols[1].x, y);
      doc.text(i.hsn || restaurant.sacCode || DEFAULT_SAC, cols[2].x, y);
      doc.text(String(i.quantity), cols[3].x, y, { align: "right" });
      doc.text(i.price.toFixed(2), cols[4].x, y, { align: "right" });
      doc.text(amount.toFixed(2), cols[5].x, y, { align: "right" });
      y += 2 + nameLines.length * 4;
    }
    const a = orderAmounts(o, restaurant);
    itemTotal += a.itemTotal;
    discount += a.discount;
    tip += a.tip;
  }
  doc.line(margin, y - 2, pageW - margin, y - 2);
  y += 4;

  const taxable = round2(itemTotal - discount);
  const cgst = round2((taxable * rate) / 2 / 100);
  const sgst = round2((taxable * rate) / 2 / 100);
  const summary: [string, number][] = [
    ["Item total", itemTotal],
    ...(discount ? ([["Discount", -discount]] as [string, number][]) : []),
    ["Taxable value", taxable],
    [`CGST @ ${(rate / 2).toFixed(2)}%`, cgst],
    [`SGST @ ${(rate / 2).toFixed(2)}%`, sgst],
    ...(tip ? ([["Tip (not taxed)", tip]] as [string, number][]) : []),
  ];
  for (const [label, value] of summary) {
    doc.text(label, pageW - margin - 50, y, { align: "right" });
    doc.text(`${cur} ${value.toFixed(2)}`, pageW - margin, y, { align: "right" });
    y += 5.5;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Total", pageW - margin - 50, y + 2, { align: "right" });
  doc.text(`${cur} ${round2(taxable + cgst + sgst + tip).toFixed(2)}`, pageW - margin, y + 2, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("This is a computer-generated invoice.", pageW / 2, 285, { align: "center" });

  doc.save(`invoice-${invoiceNo}.pdf`);
}
