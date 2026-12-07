// Ways to reach a thermal printer from the browser:
// - USB: WebUSB (Chrome / Edge on Windows, Mac, Android with OTG).
// - Bluetooth: Web Bluetooth BLE printers (Chrome / Edge, Android).
// - Browser: the normal print dialog, laid out for 58/80 mm paper. Works
//   everywhere, including network printers installed on the computer.
// Connections are kept for the browser tab; USB printers allowed once are
// found again without asking.

// Minimal typings: WebUSB / Web Bluetooth are not in TypeScript's DOM lib.
type UsbEndpoint = { direction: "in" | "out"; type: string; endpointNumber: number };
type UsbInterface = {
  interfaceNumber: number;
  alternate: { interfaceClass: number; endpoints: UsbEndpoint[] };
};
type UsbDevice = {
  productName?: string;
  manufacturerName?: string;
  serialNumber?: string;
  vendorId: number;
  productId: number;
  opened: boolean;
  configuration: { interfaces: UsbInterface[] } | null;
  open(): Promise<void>;
  selectConfiguration(n: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  transferOut(endpoint: number, data: Uint8Array): Promise<unknown>;
};
type Usb = {
  requestDevice(o: { filters: object[] }): Promise<UsbDevice>;
  getDevices(): Promise<UsbDevice[]>;
};
type BleCharacteristic = {
  properties: { write: boolean; writeWithoutResponse: boolean };
  writeValue?(data: Uint8Array): Promise<void>;
  writeValueWithoutResponse?(data: Uint8Array): Promise<void>;
  writeValueWithResponse?(data: Uint8Array): Promise<void>;
};
type BleService = { getCharacteristics(): Promise<BleCharacteristic[]> };
type BleServer = { connected: boolean; getPrimaryServices(): Promise<BleService[]> };
type BleDevice = { name?: string; id: string; gatt?: { connected: boolean; connect(): Promise<BleServer> } };
type Bluetooth = { requestDevice(o: object): Promise<BleDevice> };

const nav = () => (typeof navigator === "undefined" ? undefined : (navigator as unknown as { usb?: Usb; bluetooth?: Bluetooth }));

export const supportsUsb = () => !!nav()?.usb;
export const supportsBluetooth = () => !!nav()?.bluetooth;

export interface PrinterConnection {
  kind: "usb" | "bluetooth";
  name: string;
  write(data: Uint8Array): Promise<void>;
}

// ---- USB ------------------------------------------------------------------

const PRINTER_CLASS = 7;

function usbName(d: UsbDevice) {
  return [d.manufacturerName, d.productName].filter(Boolean).join(" ") || `USB printer ${d.vendorId.toString(16)}`;
}

export const usbKey = (d: { vendorId: number; productId: number; serialNumber?: string }) =>
  `${d.vendorId}:${d.productId}:${d.serialNumber ?? ""}`;

async function openUsb(device: UsbDevice): Promise<PrinterConnection> {
  if (!device.opened) await device.open();
  if (!device.configuration) await device.selectConfiguration(1);
  const interfaces = device.configuration?.interfaces ?? [];
  // The printer-class interface, else any with a bulk OUT endpoint.
  const pick =
    interfaces.find((i) => i.alternate.interfaceClass === PRINTER_CLASS) ??
    interfaces.find((i) => i.alternate.endpoints.some((e) => e.direction === "out" && e.type === "bulk"));
  const endpoint = pick?.alternate.endpoints.find((e) => e.direction === "out");
  if (!pick || !endpoint) throw new Error("This USB device doesn't look like a printer");
  try {
    await device.claimInterface(pick.interfaceNumber);
  } catch {
    throw new Error(
      "Couldn't take over the USB printer. On Windows, the printer's own driver may be holding it: use \"Browser print\" for this printer, or replace its driver with WinUSB (Zadig)."
    );
  }
  return {
    kind: "usb",
    name: usbName(device),
    async write(data) {
      // Some printers drop large transfers; send in chunks.
      for (let i = 0; i < data.length; i += 4096) {
        await device.transferOut(endpoint.endpointNumber, data.slice(i, i + 4096));
      }
    },
  };
}

export async function pickUsbPrinter(): Promise<PrinterConnection & { key: string }> {
  const usb = nav()?.usb;
  if (!usb) throw new Error("This browser can't use USB printers. Use Chrome or Edge, or Browser print.");
  const device = await usb.requestDevice({ filters: [] });
  return { ...(await openUsb(device)), key: usbKey(device) };
}

// A USB printer this site was allowed to use before (no prompt needed).
export async function reconnectUsb(key: string): Promise<PrinterConnection | null> {
  const usb = nav()?.usb;
  if (!usb) return null;
  const device = (await usb.getDevices()).find((d) => usbKey(d) === key);
  return device ? await openUsb(device) : null;
}

// ---- Bluetooth --------------------------------------------------------------

// Services used by common BLE receipt printers (generic Chinese 58/80 mm,
// Epson/Star-style serial bridges, Microchip "Transparent UART").
const BLE_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
];

async function openBle(device: BleDevice): Promise<PrinterConnection> {
  if (!device.gatt) throw new Error("This Bluetooth device can't be used as a printer");
  const server = await device.gatt.connect();
  let target: BleCharacteristic | undefined;
  for (const service of await server.getPrimaryServices()) {
    const chars = await service.getCharacteristics().catch(() => [] as BleCharacteristic[]);
    target = chars.find((c) => c.properties.writeWithoutResponse || c.properties.write);
    if (target) break;
  }
  if (!target) throw new Error("Couldn't find the printer's data channel on this Bluetooth device");
  const ch = target;
  const send = (chunk: Uint8Array) =>
    ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse
      ? ch.writeValueWithoutResponse(chunk)
      : ch.writeValueWithResponse
        ? ch.writeValueWithResponse(chunk)
        : ch.writeValue!(chunk);
  return {
    kind: "bluetooth",
    name: device.name || "Bluetooth printer",
    async write(data) {
      if (!device.gatt!.connected) await device.gatt!.connect();
      // BLE packets are small; pace them so cheap printers keep up.
      for (let i = 0; i < data.length; i += 180) {
        await send(data.slice(i, i + 180));
        await new Promise((r) => setTimeout(r, 20));
      }
    },
  };
}

export async function pickBluetoothPrinter(): Promise<PrinterConnection> {
  const bt = nav()?.bluetooth;
  if (!bt) throw new Error("This browser can't use Bluetooth printers. Use Chrome on Android or a computer.");
  const device = await bt.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERVICES });
  return await openBle(device);
}

// ---- Browser print ------------------------------------------------------------

// Prints HTML through the browser's print dialog, sized for receipt paper.
export function printHtml(html: string, title: string, paper: 58 | 80) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title.replace(/</g, "&lt;")}</title>
<style>
@page { size: ${paper}mm auto; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; padding: 2mm; width: ${paper}mm; font: ${paper === 58 ? "10.5px" : "11.5px"}/1.35 "Courier New", ui-monospace, monospace; color: #000; }
pre { margin: 0; font: inherit; white-space: pre; overflow: hidden; }
.big { font-size: 18px; font-weight: bold; }
.b { font-weight: bold; }
.c { text-align: center; }
hr { border: 0; border-top: 1px dashed #000; margin: 4px 0; }
</style></head><body>${html}</body></html>`);
  doc.close();
  const win = iframe.contentWindow!;
  const cleanup = () => setTimeout(() => iframe.remove(), 1000);
  win.addEventListener("afterprint", cleanup);
  setTimeout(() => {
    win.focus();
    win.print();
    cleanup();
  }, 250);
}
