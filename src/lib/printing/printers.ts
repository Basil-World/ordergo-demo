"use client";

// This device's printers: one for bills (counter) and one for kitchen
// tickets (KOT). They can be the same printer. Settings live in this
// browser; a cafe sets up each tablet/PC that prints.
import { useSyncExternalStore } from "react";
import type { PaperWidth } from "./escpos";
import {
  type PrinterConnection,
  pickBluetoothPrinter,
  pickUsbPrinter,
  printHtml,
  reconnectUsb,
} from "./transports";
import { layoutBill, layoutKot, type PrintLine, type PrintOrder, type PrintRestaurant, toEscPos, toHtml } from "./documents";

export type PrinterMode = "browser" | "usb" | "bluetooth";
export type PrinterRole = "bill" | "kot";

export type PrinterSlot = {
  mode: PrinterMode;
  paper: PaperWidth;
  // Remembered USB printer, and the printer's name for the settings screen.
  usbKey?: string;
  name?: string;
};

export type PrinterSettings = {
  bill: PrinterSlot;
  kot: PrinterSlot;
  // Print the bill as soon as it is paid.
  autoBill: boolean;
  // Print each kitchen ticket as soon as the order is accepted (one device
  // per cafe should have this on, e.g. the kitchen tablet).
  autoKot: boolean;
  // Kick the cash drawer wired to the bill printer on cash payments.
  openDrawer: boolean;
};

const KEY = "taalbe.printers.v1";
// Settings saved before the rename to Taalbe.
const OLD_KEY = "ordergo.printers.v1";
const DEFAULTS: PrinterSettings = {
  bill: { mode: "browser", paper: 80 },
  kot: { mode: "browser", paper: 80 },
  autoBill: false,
  autoKot: false,
  openDrawer: false,
};

let cached: PrinterSettings | null = null;
const listeners = new Set<() => void>();

function read(): PrinterSettings {
  if (cached) return cached;
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    cached = raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    cached = DEFAULTS;
  }
  return cached!;
}

export function savePrinterSettings(next: PrinterSettings) {
  cached = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode: settings last for this tab only.
  }
  listeners.forEach((l) => l());
}

export function usePrinterSettings(): PrinterSettings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => DEFAULTS
  );
}

export const getPrinterSettings = () => (typeof window === "undefined" ? DEFAULTS : read());

// ---- Connections ------------------------------------------------------------

const connections: Partial<Record<PrinterRole, PrinterConnection>> = {};

export const isConnected = (role: PrinterRole) => !!connections[role];

// Pair a printer for a role. Must run from a click (browsers require it).
export async function connectPrinter(role: PrinterRole, mode: Exclude<PrinterMode, "browser">) {
  const settings = read();
  if (mode === "usb") {
    const conn = await pickUsbPrinter();
    connections[role] = conn;
    savePrinterSettings({ ...settings, [role]: { ...settings[role], mode, usbKey: conn.key, name: conn.name } });
  } else {
    const conn = await pickBluetoothPrinter();
    connections[role] = conn;
    savePrinterSettings({ ...settings, [role]: { ...settings[role], mode, usbKey: undefined, name: conn.name } });
  }
  // Same printer for both? Share the connection.
  const other: PrinterRole = role === "bill" ? "kot" : "bill";
  const s = read();
  if (s[other].mode === mode && s[other].name === s[role].name && s[other].usbKey === s[role].usbKey) {
    connections[other] = connections[role];
  }
}

export function setBrowserPrint(role: PrinterRole, paper: PaperWidth) {
  const settings = read();
  delete connections[role];
  savePrinterSettings({ ...settings, [role]: { mode: "browser", paper } });
}

async function connectionFor(role: PrinterRole, slot: PrinterSlot) {
  const existing = connections[role];
  if (existing) return existing;
  if (slot.mode === "usb" && slot.usbKey) {
    const conn = await reconnectUsb(slot.usbKey);
    if (conn) return (connections[role] = conn);
  }
  throw new Error(
    slot.mode === "bluetooth"
      ? "The Bluetooth printer is not connected. Open Printers and tap Connect."
      : "The printer is not connected. Open Printers and connect it again."
  );
}

async function send(role: PrinterRole, lines: PrintLine[], title: string, opts: { openDrawer?: boolean } = {}) {
  const slot = read()[role];
  if (slot.mode === "browser") {
    printHtml(toHtml(lines, slot.paper), title, slot.paper);
    return;
  }
  const conn = await connectionFor(role, slot);
  try {
    await conn.write(toEscPos(lines, slot.paper, opts));
  } catch (e) {
    delete connections[role];
    throw new Error(`Printing failed: ${e instanceof Error ? e.message : "printer did not respond"}`);
  }
}

// ---- What the app prints --------------------------------------------------------

export async function printBill(orders: PrintOrder[], restaurant: PrintRestaurant, tableLabel: string) {
  const settings = read();
  const title = orders[0]?.billNumber !== undefined ? `Bill ${orders[0].billNumber}` : `Bill ${tableLabel}`;
  const cash = orders[0]?.paymentMethod === "cash" && orders[0]?.paidAt !== undefined;
  await send("bill", layoutBill(orders, restaurant, tableLabel, settings.bill.paper), title, {
    openDrawer: settings.openDrawer && cash,
  });
}

export async function printKot(order: PrintOrder, tableLabel: string, reprint = false) {
  const settings = read();
  await send("kot", layoutKot(order, tableLabel, settings.kot.paper, reprint), `KOT ${order.orderNumber ?? ""}`);
}

export async function printTestPage(role: PrinterRole) {
  const slot = read()[role];
  const lines: PrintLine[] = [
    { text: "Taalbe", align: "center", bold: true, big: true },
    { text: role === "bill" ? "Bill printer test" : "Kitchen (KOT) printer test", align: "center" },
    { rule: "-" },
    { text: `Paper: ${slot.paper} mm`, align: "left" },
    { text: `Connection: ${slot.mode === "browser" ? "Browser print" : slot.name ?? slot.mode}`, align: "left" },
    { rule: "-" },
    { text: "If this prints cleanly, you're set.", align: "center" },
  ];
  await send(role, lines, "Printer test");
}
