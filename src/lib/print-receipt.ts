/**
* Utility for printing receipts in thermal printer format
*/
import { DEFAULT_SAC, splitGst } from "@/../convex/lib/payments";

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Escapes text for an HTML string. Receipts are written as HTML into a popup
 * that shares this app's origin, so every value that comes from people
 * (customer names, item names, shop details, expense titles) must go through
 * this, or a customer could run script in the cashier's session.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface PrintReceiptOptions {
  content: string;
  title?: string;
}

/**
 * Opens a new window with the receipt content and triggers print dialog
 */
export function printReceipt({ content, title = "Receipt" }: PrintReceiptOptions): void {
  const printWindow = window.open("", "_blank", "width=320,height=600");

  if (!printWindow) {
    alert("Please allow popups to print receipts");
    return;
  }

  const styles = `
    <style>
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      body {
        font-family: 'Courier New', Courier, monospace;
        font-size: 10px; /* Reduced font size for 55mm width */
        width: 55mm;    /* Business card / 2-inch printer width */
        padding: 2mm;
        background: white;
        color: black;
      }
      @media print {
        @page {
          size: 55mm auto; /* Set page width to 55mm, auto height */
          margin: 0;
        }
        body {
          width: 55mm;
          padding: 2mm;
        }
      }
    </style>
  `;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        ${styles}
      </head>
      <body>
        ${content}
      </body>
    </html>
  `);

  printWindow.document.close();
  printWindow.focus();

  // Allow time for styles to apply and rendering to finish
  // Increased delay for mobile devices
  setTimeout(() => {
    printWindow.print();
    // Do not auto-close on mobile as it might kill the print process before it starts
    // printWindow.close(); 
  }, 500);
}

/**
 * Generates HTML content for a receipt
 */
export function generateReceiptHTML(
  order: {
    _id: string;
    totalAmount: number;
    customerName?: string;
    createdAt: number;
    paidAt?: number;
    items: string;
    orderNumber?: number;
    billNumber?: number;
    paymentMethod?: "cash" | "upi" | "card";
    originalAmount?: number;
    discountAmount?: number;
    tipAmount?: number;
    cashReceived?: number;
  },
  restaurant: {
    name: string;
    address: string;
    phone?: string;
    currency: string;
    gstEnabled?: boolean;
    gstPercentage?: number;
    gstNumber?: string;
    sacCode?: string;
  },
  tableNumber: number
): string {
  const items = JSON.parse(order.items) as Array<{
    itemId: string;
    name: string;
    price: number;
    quantity: number;
  }>;

  const orderId = order._id.slice(-4).toUpperCase();
  const orderDate = new Date(order.createdAt);

  // Calculate GST (Additional / Exclusive)
  const isGstEnabled = restaurant.gstEnabled ?? false;
  const gstPercentage = isGstEnabled ? (restaurant.gstPercentage ?? 0) : 0;

  // Item total before any discount; order.totalAmount is the discounted total.
  const subtotal = order.originalAmount ?? order.totalAmount;
  const discount = order.discountAmount ?? 0;
  const tip = order.tipAmount ?? 0;

  // GST on the discounted total, added on top
  const gstAmount = order.totalAmount * (gstPercentage / 100);

  // Final Total to Pay
  const finalTotal = order.totalAmount + gstAmount + tip;
  const methodLabel = order.paymentMethod
    ? { cash: "Cash", upi: "UPI", card: "Card" }[order.paymentMethod]
    : undefined;
  const change =
    order.paymentMethod === "cash" && order.cashReceived !== undefined
      ? order.cashReceived - finalTotal
      : undefined;
  const line = (label: string, value: string) =>
    `<div style="display: flex; justify-content: space-between; margin-top: 5px;"><span>${label}</span><span>${value}</span></div>`;

  const currencySymbol = restaurant.currency === "INR" ? "₹" : "$";

  const formatDate = (date: Date) => {
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const formatTime = (date: Date) => {
    let hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${hours}:${minutes} ${ampm}`;
  };

  const itemsHTML = items.map(item => `
    <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
      <span style="width: 25px;">${item.quantity}</span>
      <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: 5px;">${escapeHtml(item.name)}</span>
      <span style="text-align: right; min-width: 60px;">${currencySymbol}${(item.price * item.quantity).toFixed(2)}</span>
    </div>
  `).join("");

  return `
    <div style="text-align: center; border-bottom: 2px dashed #000; padding-bottom: 10px; margin-bottom: 10px;">
      <div style="font-size: 14px; font-weight: bold; text-transform: uppercase;">${escapeHtml(restaurant.name)}</div>
      <div style="margin-top: 5px; font-size: 10px;">${escapeHtml(restaurant.address)}</div>
      ${restaurant.phone ? `<div style="font-size: 10px;">Phone: ${escapeHtml(restaurant.phone)}</div>` : ""}
      ${restaurant.gstEnabled && restaurant.gstNumber ? `<div style="margin-top: 2px; font-size: 10px;">GST: ${escapeHtml(restaurant.gstNumber)}</div>` : ""}
    </div>

    <div style="border-bottom: 1px dashed #000; padding-bottom: 10px; margin-bottom: 10px; font-size: 11px;">
      <div style="display: flex; justify-content: space-between;">
        <span>${order.billNumber !== undefined ? `Bill No. ${order.billNumber}` : `Order #${order.orderNumber ?? orderId}`}</span>
        <span>Table: ${tableNumber}</span>
      </div>
      <div style="display: flex; justify-content: space-between; margin-top: 5px;">
        <span>${formatDate(orderDate)}</span>
        <span>${formatTime(orderDate)}</span>
      </div>
      ${order.customerName ? `<div style="margin-top: 5px;">Customer: ${escapeHtml(order.customerName)}</div>` : ""}
    </div>

    <div style="border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 5px; font-weight: bold; font-size: 11px;">
      <div style="display: flex; justify-content: space-between;">
        <span style="width: 25px;">Qty</span>
        <span style="flex: 1;">Item</span>
        <span style="text-align: right; min-width: 60px;">Amount</span>
      </div>
    </div>

    <div style="border-bottom: 1px dashed #000; padding-bottom: 10px; margin-bottom: 10px; font-size: 11px;">
      ${itemsHTML}
    </div>

    <div style="border-bottom: 2px dashed #000; padding-bottom: 10px; margin-bottom: 10px; font-size: 12px;">
      <div style="display: flex; justify-content: space-between;">
        <span>Subtotal</span>
        <span>${currencySymbol}${subtotal.toFixed(2)}</span>
      </div>
      ${discount > 0 ? line("Discount", `-${currencySymbol}${discount.toFixed(2)}`) : ""}
      ${isGstEnabled && gstPercentage > 0 ? (() => {
        const { cgst, sgst, halfRate } = splitGst(round2(gstAmount), gstPercentage);
        return line(`CGST @ ${halfRate}%`, `${currencySymbol}${cgst.toFixed(2)}`) +
          line(`SGST @ ${halfRate}%`, `${currencySymbol}${sgst.toFixed(2)}`) +
          `<div style="margin-top: 3px; font-size: 10px;">SAC ${escapeHtml(restaurant.sacCode || DEFAULT_SAC)}</div>`;
      })() : ""}
      ${tip > 0 ? line("Tip", `${currencySymbol}${tip.toFixed(2)}`) : ""}
      <div style="display: flex; justify-content: space-between; margin-top: 10px; font-weight: bold; font-size: 14px;">
        <span>TOTAL</span>
        <span>${currencySymbol}${finalTotal.toFixed(2)}</span>
      </div>
    </div>

    ${order.paidAt ? `
      <div style="text-align: center; margin-bottom: 10px; border-bottom: 1px dashed #000; padding-bottom: 10px; font-size: 11px;">
        <strong>PAID</strong>${methodLabel ? ` by ${methodLabel}` : ""} ${formatDate(new Date(order.paidAt))} ${formatTime(new Date(order.paidAt))}
        ${change !== undefined ? `<div style="margin-top: 4px;">Cash ${currencySymbol}${order.cashReceived!.toFixed(2)} &middot; Balance ${currencySymbol}${change.toFixed(2)}</div>` : ""}
      </div>
    ` : ""}

    <div style="text-align: center; font-size: 11px;">
      <div style="font-weight: bold;">Thank you for dining!</div>
      <div style="margin-top: 5px;">Please visit again</div>
    </div>
  `;
}

/**
 * Prints a receipt for an order
 */
export function printOrderReceipt(
  order: {
    _id: string;
    totalAmount: number;
    customerName?: string;
    createdAt: number;
    paidAt?: number;
    items: string;
    orderNumber?: number;
    billNumber?: number;
    paymentMethod?: "cash" | "upi" | "card";
    originalAmount?: number;
    discountAmount?: number;
    tipAmount?: number;
    cashReceived?: number;
  },
  restaurant: {
    name: string;
    address: string;
    phone?: string;
    currency: string;
    gstEnabled?: boolean;
    gstPercentage?: number;
    gstNumber?: string;
  },
  tableNumber: number
): void {
  const content = generateReceiptHTML(order, restaurant, tableNumber);
  printReceipt({
    content,
    title: order.billNumber !== undefined ? `Bill ${order.billNumber}` : `Receipt #${order._id.slice(-4).toUpperCase()}`,
  });
}
