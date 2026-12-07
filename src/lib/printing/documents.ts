// Bill (tax invoice) and kitchen order ticket (KOT) layouts. Each document
// is laid out once as fixed-width text lines, then sent either as ESC/POS
// bytes to a thermal printer or as HTML to the browser's print dialog, so
// both look the same.
import { format } from "date-fns";
import { DEFAULT_SAC, PAYMENT_METHOD_LABELS, splitGst, type PaymentMethod } from "@/../convex/lib/payments";
import { COLUMNS, EscPos, type PaperWidth, toAscii, wrap } from "./escpos";

type Align = "left" | "center" | "right";
export type PrintLine = { text: string; align?: Align; bold?: boolean; big?: boolean } | { rule: string };

const round2 = (n: number) => Math.round(n * 100) / 100;

export type PrintLineItem = {
  name: string;
  quantity: number;
  price: number;
  note?: string;
  hsn?: string;
};

export type PrintOrder = {
  items: string; // JSON PrintLineItem[]
  orderNumber?: number;
  createdAt: number;
  totalAmount: number;
  originalAmount?: number;
  discountAmount?: number;
  tipAmount?: number;
  amountPaid?: number;
  cashReceived?: number;
  paymentMethod?: PaymentMethod;
  paidAt?: number;
  billNumber?: number;
  customerName?: string;
  preparingAt?: number;
  source?: "qr" | "staff";
  takenBy?: string;
};

export type PrintRestaurant = {
  name: string;
  address: string;
  phone?: string;
  currency: string;
  gstEnabled?: boolean;
  gstPercentage?: number;
  gstNumber?: string;
  sacCode?: string;
};

const itemsOf = (o: PrintOrder): PrintLineItem[] => {
  try {
    return JSON.parse(o.items);
  } catch {
    return [];
  }
};

// Plain-ASCII money: thermal printers have no rupee sign.
const moneyFor = (currency: string) => (n: number) => `${currency === "INR" ? "" : "$"}${n.toFixed(2)}`;

// ---- Layout helpers ---------------------------------------------------------

class Layout {
  lines: PrintLine[] = [];
  constructor(readonly cols: number) {}

  text(text: string, opts: { align?: Align; bold?: boolean; big?: boolean } = {}) {
    const width = opts.big ? Math.floor(this.cols / 2) : this.cols;
    for (const part of wrap(text, width)) this.lines.push({ text: part, ...opts });
  }
  rule(ch = "-") {
    this.lines.push({ rule: ch });
  }
  blank() {
    this.lines.push({ text: "" });
  }
  pair(left: string, right: string, bold = false) {
    const r = toAscii(right);
    const parts = wrap(left, Math.max(1, this.cols - r.length - 1));
    parts.slice(0, -1).forEach((p) => this.lines.push({ text: p, bold }));
    const last = parts[parts.length - 1];
    this.lines.push({ text: last + " ".repeat(Math.max(1, this.cols - last.length - r.length)) + r, bold });
  }
  // Item | Qty | Rate | Amount
  itemRow(name: string, qty: string, rate: string, amount: string, bold = false) {
    const [wq, wr, wa] = this.cols >= 48 ? [5, 10, 11] : [4, 7, 8];
    const wn = this.cols - wq - wr - wa;
    const parts = wrap(name, wn - 1);
    parts.forEach((p, i) => {
      const tail = i === 0 ? qty.padStart(wq) + rate.padStart(wr) + amount.padStart(wa) : "";
      this.lines.push({ text: (i === 0 ? p.padEnd(wn) : p) + tail, bold });
    });
  }
}

// ---- Bill ---------------------------------------------------------------------

// A bill for one or more orders paid together (or a pre-bill before payment).
export function layoutBill(
  orders: PrintOrder[],
  restaurant: PrintRestaurant,
  tableLabel: string,
  paper: PaperWidth
): PrintLine[] {
  const L = new Layout(COLUMNS[paper]);
  const money = moneyFor(restaurant.currency);
  const first = orders[0];
  const paid = orders.every((o) => o.paidAt !== undefined);
  const rate = restaurant.gstEnabled ? restaurant.gstPercentage ?? 0 : 0;
  const gstOn = rate > 0;

  L.text(restaurant.name, { align: "center", bold: true, big: true });
  if (restaurant.address) L.text(restaurant.address, { align: "center" });
  if (restaurant.phone) L.text(`Ph: ${restaurant.phone}`, { align: "center" });
  if (gstOn && restaurant.gstNumber) L.text(`GSTIN: ${restaurant.gstNumber}`, { align: "center", bold: true });
  L.rule("=");
  L.text(paid ? (gstOn ? "TAX INVOICE" : "BILL") : "BILL (NOT PAID)", { align: "center", bold: true });
  L.rule();

  const when = new Date(paid ? first.paidAt! : Date.now());
  if (first.billNumber !== undefined) L.pair(`Bill No: ${first.billNumber}`, format(when, "dd/MM/yy"));
  else L.pair(`Date: ${format(when, "dd/MM/yy")}`, format(when, "hh:mm a"));
  if (first.billNumber !== undefined) L.pair(`Table: ${tableLabel}`, format(when, "hh:mm a"));
  else L.text(`Table: ${tableLabel}`);
  const orderNos = orders.map((o) => o.orderNumber).filter((n) => n !== undefined);
  if (orderNos.length) L.text(`Order${orderNos.length > 1 ? "s" : ""}: ${orderNos.map((n) => `#${n}`).join(", ")}`);
  const customer = orders.map((o) => o.customerName).find((n) => n && n !== "Guest");
  if (customer) L.text(`Customer: ${customer}`);
  L.rule();

  L.itemRow("Item", "Qty", "Rate", "Amt", true);
  L.rule();
  // Same dish at the same price across orders is printed once.
  const merged = new Map<string, PrintLineItem>();
  for (const item of orders.flatMap(itemsOf)) {
    const key = `${item.name}|${item.price}|${item.hsn ?? ""}`;
    const prev = merged.get(key);
    merged.set(key, prev ? { ...prev, quantity: prev.quantity + item.quantity } : { ...item });
  }
  for (const item of merged.values()) {
    L.itemRow(item.name, String(item.quantity), item.price.toFixed(2), (item.price * item.quantity).toFixed(2));
    if (gstOn && item.hsn) L.text(`  HSN ${item.hsn}`);
  }
  L.rule();

  const itemTotal = round2(orders.reduce((s, o) => s + (o.originalAmount ?? o.totalAmount), 0));
  const discount = round2(orders.reduce((s, o) => s + (o.discountAmount ?? 0), 0));
  const taxable = round2(orders.reduce((s, o) => s + o.totalAmount, 0));
  const tip = round2(orders.reduce((s, o) => s + (o.tipAmount ?? 0), 0));
  // Paid bills print what was collected; GST is what remains after the
  // items and tip, so the lines always add up to the total.
  const total = paid
    ? round2(orders.reduce((s, o) => s + (o.amountPaid ?? o.totalAmount), 0))
    : round2(taxable + round2((taxable * rate) / 100) + tip);
  const gst = gstOn ? round2(total - taxable - tip) : 0;

  L.pair("Sub Total", money(itemTotal));
  if (discount > 0) L.pair("Discount", `-${money(discount)}`);
  if (gstOn) {
    const { cgst, sgst, halfRate } = splitGst(gst, rate);
    L.pair("Taxable Value", money(taxable));
    L.pair(`CGST @ ${halfRate}%`, money(cgst));
    L.pair(`SGST @ ${halfRate}%`, money(sgst));
  }
  if (tip > 0) L.pair("Tip", money(tip));
  L.rule("=");
  L.pair(`TOTAL ${restaurant.currency === "INR" ? "Rs." : ""}`, money(total), true);
  L.rule("=");
  if (gstOn) L.text(`SAC ${restaurant.sacCode || DEFAULT_SAC} - Restaurant service`, { align: "center" });

  const method = first.paymentMethod;
  if (paid && method) {
    L.pair("Paid by", PAYMENT_METHOD_LABELS[method]);
    const cash = orders.reduce((s, o) => s + (o.cashReceived ?? 0), 0);
    if (method === "cash" && cash > 0) {
      L.pair("Cash received", money(cash));
      L.pair("Change", money(round2(cash - total)));
    }
  }
  L.blank();
  L.text("Thank you! Please visit again.", { align: "center" });
  L.text("Powered by Taalbe", { align: "center" });
  return L.lines;
}

// ---- Kitchen order ticket -----------------------------------------------------

export function layoutKot(order: PrintOrder, tableLabel: string, paper: PaperWidth, reprint = false): PrintLine[] {
  const L = new Layout(COLUMNS[paper]);
  const items = itemsOf(order);
  L.text("KOT", { align: "center", bold: true, big: true });
  if (reprint) L.text("** REPRINT **", { align: "center", bold: true });
  L.rule("=");
  L.text(tableLabel, { align: "center", bold: true, big: true });
  const at = new Date(order.preparingAt ?? order.createdAt);
  L.pair(`Order #${order.orderNumber ?? "-"}`, format(at, "dd/MM hh:mm a"), true);
  L.text(order.source === "staff" ? `Taken by: ${order.takenBy ?? "Waiter"}` : "QR order");
  if (order.customerName && order.customerName !== "Guest") L.text(`Guest: ${order.customerName}`);
  L.rule();
  for (const item of items) {
    L.text(`${item.quantity} x ${item.name}`, { bold: true, big: paper === 80 });
    if (item.note) L.text(`   >> ${item.note}`);
  }
  L.rule();
  const count = items.reduce((s, i) => s + i.quantity, 0);
  L.text(`${count} item${count === 1 ? "" : "s"}`, { align: "right" });
  return L.lines;
}

// ---- Renderers ----------------------------------------------------------------

export function toEscPos(lines: PrintLine[], paper: PaperWidth, opts: { openDrawer?: boolean } = {}) {
  const p = new EscPos(paper);
  for (const line of lines) {
    if ("rule" in line) {
      p.align("left").rule(line.rule);
      continue;
    }
    p.align(line.align ?? "left").bold(!!line.bold).size(line.big ? 2 : 1, line.big ? 2 : 1).line(line.text);
    p.size(1, 1).bold(false);
  }
  p.align("left").cut();
  if (opts.openDrawer) p.openDrawer();
  return p.encode();
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function toHtml(lines: PrintLine[], paper: PaperWidth) {
  return lines
    .map((line) => {
      if ("rule" in line) return `<pre>${esc(line.rule.repeat(COLUMNS[paper]))}</pre>`;
      const cls = [line.big ? "big" : "", line.bold ? "b" : "", line.align === "center" ? "c" : ""].filter(Boolean).join(" ");
      const style = line.align === "right" ? ' style="text-align:right"' : "";
      return `<pre class="${cls}"${style}>${esc(line.text) || "&nbsp;"}</pre>`;
    })
    .join("");
}
