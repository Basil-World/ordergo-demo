"use client";

// Printers & KOT: this device's thermal printers (bill and kitchen ticket),
// and the cafe's own external KOT system.
import { useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { useParams } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Bluetooth, Copy, Globe, Loader2, Monitor, Printer, Usb } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { canInShop, hasFeature } from "@/../convex/lib/features";
import { useShopAccess } from "@/hooks/use-shop-role";
import { BackButton } from "@/components/back-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { convexErrorText } from "@/lib/convex-error";
import {
  type PrinterMode,
  type PrinterRole,
  connectPrinter,
  isConnected,
  printTestPage,
  savePrinterSettings,
  setBrowserPrint,
  usePrinterSettings,
} from "@/lib/printing/printers";
import { supportsBluetooth, supportsUsb } from "@/lib/printing/transports";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

const MODES: { mode: PrinterMode; label: string; icon: typeof Usb; hint: string }[] = [
  { mode: "usb", label: "USB", icon: Usb, hint: "Thermal printer plugged into this device" },
  { mode: "bluetooth", label: "Bluetooth", icon: Bluetooth, hint: "Bluetooth (BLE) receipt printer" },
  { mode: "browser", label: "Browser print", icon: Monitor, hint: "Any printer set up on this computer, incl. network/LAN" },
];

function PrinterCard({ role, title, description }: { role: PrinterRole; title: string; description: string }) {
  const settings = usePrinterSettings();
  const slot = settings[role];
  const [busy, setBusy] = useState(false);
  const [, rerender] = useState(0);
  const connected = slot.mode === "browser" || isConnected(role);

  const choose = async (mode: PrinterMode) => {
    if (mode === "browser") {
      setBrowserPrint(role, slot.paper);
      return;
    }
    setBusy(true);
    try {
      await connectPrinter(role, mode);
      toast.success("Printer connected");
    } catch (e) {
      // Closing the browser's device picker is not an error worth showing.
      if (!(e instanceof DOMException && e.name === "NotFoundError")) toast.error(errorText(e));
    } finally {
      setBusy(false);
      rerender((n) => n + 1);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      await printTestPage(role);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
      rerender((n) => n + 1);
    }
  };

  const available = (mode: PrinterMode) =>
    mode === "browser" || (mode === "usb" ? supportsUsb() : supportsBluetooth());

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
            connected
              ? "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300"
              : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
          )}
        >
          {slot.mode === "browser" ? "Browser print" : connected ? slot.name ?? "Connected" : "Not connected"}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {MODES.map(({ mode, label, icon: Icon, hint }) => {
          const active = slot.mode === mode;
          const ok = available(mode);
          return (
            <button
              key={mode}
              type="button"
              disabled={busy || !ok}
              onClick={() => choose(mode)}
              title={ok ? hint : "Not supported in this browser (use Chrome or Edge)"}
              className={cn(
                "flex flex-col items-start gap-1 rounded-xl border p-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                active ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10" : "hover:bg-muted"
              )}
            >
              <span className="flex items-center gap-2 font-medium">
                <Icon className="h-4 w-4 text-orange-600" />
                {label}
              </span>
              <span className="text-xs text-muted-foreground">{ok ? hint : "Not supported in this browser"}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Paper width">
          <span className="text-sm text-muted-foreground">Paper</span>
          {([58, 80] as const).map((paper) => (
            <button
              key={paper}
              type="button"
              role="radio"
              aria-checked={slot.paper === paper}
              onClick={() => savePrinterSettings({ ...settings, [role]: { ...slot, paper } })}
              className={cn(
                "rounded-full border px-3 py-1 text-sm",
                slot.paper === paper ? "border-orange-500 bg-orange-500 text-white" : "hover:bg-muted"
              )}
            >
              {paper} mm
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {slot.mode !== "browser" && !connected && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => choose(slot.mode)}>
              Connect
            </Button>
          )}
          <Button size="sm" disabled={busy} onClick={test} className="gap-1.5 bg-orange-500 text-white hover:bg-orange-600">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
            Test print
          </Button>
        </div>
      </div>
    </section>
  );
}

function ToggleRow({
  id,
  title,
  description,
  checked,
  onChange,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <label htmlFor={id} className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function ExternalKot({ restaurantId }: { restaurantId: Id<"restaurants"> }) {
  const integration = useQuery(api.functions.kot.getIntegration, { restaurantId });
  const save = useMutation(api.functions.kot.saveIntegration);
  const test = useAction(api.functions.kot.testIntegration);
  const [url, setUrl] = useState<string | null>(null);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (integration === undefined) return null;
  const currentUrl = url ?? integration?.url ?? "";
  const currentEnabled = enabled ?? integration?.enabled ?? true;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(convexErrorText(e, "Something went wrong"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex items-start gap-3">
        <Globe className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
        <div>
          <h2 className="font-semibold">Your existing KOT system</h2>
          <p className="text-sm text-muted-foreground">
            Already use a KOT or kitchen system? Taalbe sends it every accepted order as a kitchen ticket (JSON over
            HTTPS), signed so your system can check it came from us.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="kot-url">Address (webhook URL)</Label>
        <Input
          id="kot-url"
          value={currentUrl}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://your-kot-system.example.com/taalbe"
          inputMode="url"
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="kot-enabled" className="text-sm font-medium">
          Send tickets
        </label>
        <Switch id="kot-enabled" checked={currentEnabled} onCheckedChange={setEnabled} />
      </div>

      {secret && (
        <div className="space-y-1.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
          <p className="font-medium">Signing secret — copy it now, it is shown only once</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-background px-2 py-1 text-xs">{secret}</code>
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8 shrink-0"
              aria-label="Copy secret"
              onClick={() => navigator.clipboard.writeText(secret).then(() => toast.success("Copied"))}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Each ticket has the header <code>X-Taalbe-Signature: sha256=…</code>, the HMAC-SHA256 of the request body
            with this secret.
          </p>
        </div>
      )}

      {integration?.lastAt && (
        <p className="text-xs text-muted-foreground">
          Last ticket {formatDistanceToNow(integration.lastAt, { addSuffix: true })}:{" "}
          <span className={integration.lastStatus === "ok" ? "text-green-600" : "text-red-600"}>
            {integration.lastStatus === "ok" ? "delivered" : integration.lastStatus}
          </span>
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          disabled={busy || !currentUrl.trim()}
          className="bg-orange-500 text-white hover:bg-orange-600"
          onClick={() =>
            run(async () => {
              const s = await save({ restaurantId, url: currentUrl, enabled: currentEnabled });
              if (s) setSecret(s);
              toast.success("Saved");
            })
          }
        >
          Save
        </Button>
        {integration && (
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await test({ restaurantId });
                  if (r.ok) toast.success(`Test ticket delivered (${r.status})`);
                  else toast.error(`Test ticket failed: ${r.status}`);
                })
              }
            >
              Send test ticket
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const s = await save({ restaurantId, url: currentUrl, enabled: currentEnabled, newSecret: true });
                  if (s) setSecret(s);
                })
              }
            >
              New secret
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

export default function PrintersPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const access = useShopAccess(restaurantId);
  const settings = usePrinterSettings();

  if (!access) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  const thermal = hasFeature(access.features, "thermalPrinting");
  const externalKot = hasFeature(access.features, "kotIntegration") && canInShop(access.role, access.features, "settings");

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-28">
      <div className="flex items-center gap-3">
        <BackButton href={`/manage/${restaurantId}/settings`} />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Printers & KOT</h1>
          <p className="text-sm text-muted-foreground">
            Printer settings are saved on this device. Set up each tablet or PC that prints.
          </p>
        </div>
      </div>

      {thermal && (
        <>
          <PrinterCard
            role="bill"
            title="Bill printer"
            description="Prints the customer's bill / tax invoice at the counter."
          />
          <PrinterCard
            role="kot"
            title="Kitchen printer (KOT)"
            description="Prints kitchen order tickets. Can be the same printer as the bill."
          />
          <section className="divide-y rounded-2xl border bg-card">
            <ToggleRow
              id="auto-kot"
              title="Auto-print KOT on this device"
              description="Prints each order's kitchen ticket the moment it is accepted. Turn on for one device, e.g. the kitchen tablet."
              checked={settings.autoKot}
              onChange={(autoKot) => savePrinterSettings({ ...settings, autoKot })}
            />
            <ToggleRow
              id="auto-bill"
              title="Auto-print bill after payment"
              description="Prints the bill as soon as it is marked paid on this device."
              checked={settings.autoBill}
              onChange={(autoBill) => savePrinterSettings({ ...settings, autoBill })}
            />
            <ToggleRow
              id="drawer"
              title="Open cash drawer on cash payments"
              description="For a cash drawer connected to the bill printer (USB or Bluetooth only)."
              checked={settings.openDrawer}
              onChange={(openDrawer) => savePrinterSettings({ ...settings, openDrawer })}
            />
          </section>
        </>
      )}

      {externalKot && <ExternalKot restaurantId={restaurantId} />}

      {!thermal && !externalKot && (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Thermal printing and external KOT are not part of this cafe&apos;s plan.
        </p>
      )}
    </div>
  );
}
