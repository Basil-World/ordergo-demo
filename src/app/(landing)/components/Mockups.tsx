// Small illustrated screens of the product for the landing page, drawn in
// markup so they stay sharp and follow the light/dark theme.
import {
  Bell,
  Check,
  ChefHat,
  Clock,
  IndianRupee,
  Minus,
  Plus,
  QrCode,
  Receipt,
  Search,
  Signal,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Wifi,
} from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { SiteQr } from "./SiteQr";

// An iPhone: titanium edge, side buttons, black bezel, Dynamic Island,
// status bar and home indicator.
function Phone({ children, className }: { children: React.ReactNode; className?: string }) {
  const edge = "bg-[#3a3a3c] dark:bg-[#5a5a5e]";
  return (
    <div className={cn("relative w-[264px] shrink-0", className)}>
      {/* Side buttons: action, volume up, volume down; power on the right */}
      <span className={cn("absolute -left-[3px] top-[92px] h-7 w-[4px] rounded-l-md", edge)} />
      <span className={cn("absolute -left-[3px] top-[136px] h-12 w-[4px] rounded-l-md", edge)} />
      <span className={cn("absolute -left-[3px] top-[194px] h-12 w-[4px] rounded-l-md", edge)} />
      <span className={cn("absolute -right-[3px] top-[150px] h-[72px] w-[4px] rounded-r-md", edge)} />

      <div
        className={cn(
          "rounded-[3.1rem] p-[3px] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.35),0_0_0_1px_rgba(0,0,0,0.25)]",
          edge
        )}
      >
        <div className="rounded-[2.95rem] bg-black p-[9px]">
          <div className="relative flex aspect-[9/19.5] flex-col overflow-hidden rounded-[2.4rem] bg-background text-foreground">
            {/* Status bar around the Dynamic Island */}
            <div className="relative flex h-11 shrink-0 items-center justify-between pl-7 pr-5 pt-1 text-[11px] font-semibold">
              <span>9:41</span>
              <span className="absolute left-1/2 top-[9px] flex h-[24px] w-[76px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-2.5">
                <span className="size-[9px] rounded-full bg-[#1a1a2e] ring-1 ring-white/10" />
              </span>
              <span className="flex items-center gap-1">
                <Signal className="size-[11px]" strokeWidth={2.5} />
                <Wifi className="size-[11px]" strokeWidth={2.5} />
                <span className="relative ml-0.5 flex h-[11px] w-[22px] items-center rounded-[3.5px] border border-current/40 p-[1.5px]">
                  <span className="h-full w-[80%] rounded-[2px] bg-current" />
                  <span className="absolute -right-[3px] h-1 w-[1.5px] rounded-r bg-current/40" />
                </span>
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
            {/* Home indicator */}
            <div className="flex h-5 shrink-0 items-center justify-center">
              <span className="h-[4px] w-24 rounded-full bg-foreground/85" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function VegDot({ veg = true }: { veg?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex size-3 shrink-0 items-center justify-center rounded-[3px] border",
        veg ? "border-green-600" : "border-red-600"
      )}
    >
      <span className={cn("size-1.5 rounded-full", veg ? "bg-green-600" : "bg-red-600")} />
    </span>
  );
}

// Free-to-use photos from Unsplash (allowed by the CSP and next.config images).
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=160&h=160&fit=crop&q=70`;

const DISHES = [
  { name: "Masala Dosa", price: 120, veg: true, image: photo("1668236543090-82eba5ee5976") },
  { name: "Chicken Biryani", price: 240, veg: false, image: photo("1589302168068-964664d93dc0") },
  { name: "Cold Coffee", price: 90, veg: true, image: photo("1461023058943-07fcbe16d735") },
];

// The customer's QR menu on their phone.
export function MenuPhone({ className }: { className?: string }) {
  return (
    <Phone className={className}>
      <div className="space-y-3 px-3 pb-4 text-[11px]">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold">Blue Leaf Café</p>
            <p className="text-[9px] text-muted-foreground">Table 4</p>
          </div>
          <div className="flex size-7 items-center justify-center rounded-full bg-muted">
            <Search className="size-3.5" />
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-(--brand) p-2.5 text-white">
          <Sparkles className="size-4 shrink-0" />
          <div>
            <p className="font-semibold leading-tight">Combo of the day</p>
            <p className="text-[9px] opacity-90">Dosa + coffee for ₹180</p>
          </div>
        </div>
        <div className="flex gap-1.5">
          {["Breakfast", "Mains", "Drinks"].map((c, i) => (
            <span
              key={c}
              className={cn(
                "rounded-full px-2.5 py-1 text-[9px] font-medium",
                i === 0 ? "bg-foreground text-background" : "bg-muted text-muted-foreground"
              )}
            >
              {c}
            </span>
          ))}
        </div>
        <div className="space-y-2">
          {DISHES.map((d, i) => (
            <div key={d.name} className="flex items-center gap-2.5 rounded-xl border bg-card p-1.5">
              <div className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                <Image src={d.image} alt={d.name} fill sizes="44px" className="object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <VegDot veg={d.veg} />
                  <p className="truncate font-medium">{d.name}</p>
                </div>
                <p className="text-[10px] text-muted-foreground">₹{d.price}</p>
              </div>
              {i === 0 ? (
                <div className="flex items-center gap-1.5 rounded-lg bg-(--brand) px-1.5 py-1 text-white">
                  <Minus className="size-2.5" />
                  <span className="text-[10px] font-semibold">1</span>
                  <Plus className="size-2.5" />
                </div>
              ) : (
                <span className="rounded-lg border border-(--brand) px-2 py-1 text-[9px] font-semibold text-(--brand)">
                  ADD
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between rounded-xl bg-foreground px-3 py-2 text-background">
          <span className="flex items-center gap-1.5 font-medium">
            <ShoppingBag className="size-3.5" /> 1 item · ₹120
          </span>
          <span className="font-semibold">Place order</span>
        </div>
      </div>
    </Phone>
  );
}

// Order tracking on the customer's phone.
export function TrackingPhone({ className }: { className?: string }) {
  const steps = ["Order placed", "Preparing", "Ready", "Served"];
  return (
    <Phone className={className}>
      <div className="space-y-4 px-4 pb-6 text-[11px]">
        <div className="text-center">
          <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-full bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400">
            <Check className="size-5" />
          </div>
          <p className="font-semibold">Order #42 received</p>
          <p className="text-[9px] text-muted-foreground">We will bring it to Table 4</p>
        </div>
        <ol className="space-y-2.5">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-2.5">
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[9px] font-semibold",
                  i < 2 ? "bg-(--brand) text-white" : "bg-muted text-muted-foreground"
                )}
              >
                {i < 2 ? <Check className="size-3" /> : i + 1}
              </span>
              <span className={cn(i < 2 ? "font-medium" : "text-muted-foreground")}>{s}</span>
              {i === 1 && <span className="ml-auto text-[9px] text-(--brand)">now</span>}
            </li>
          ))}
        </ol>
        <div className="rounded-xl border bg-card p-2.5">
          <div className="flex justify-between">
            <span>1 x Masala Dosa</span>
            <span>₹120</span>
          </div>
          <div className="flex justify-between">
            <span>1 x Cold Coffee</span>
            <span>₹90</span>
          </div>
          <div className="mt-1.5 flex justify-between border-t pt-1.5 font-semibold">
            <span>Total</span>
            <span>₹210</span>
          </div>
        </div>
      </div>
    </Phone>
  );
}

// A printed table tent with a real QR code, on an acrylic stand.
export function TableQrCard({ className }: { className?: string }) {
  return (
    <div className={cn("w-40", className)}>
      <div className="overflow-hidden rounded-2xl bg-white text-neutral-900 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.35),0_0_0_1px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-center gap-1.5 bg-(--brand) py-1.5 text-[10px] font-semibold text-white">
          <QrCode className="size-3" /> Scan to order
        </div>
        <div className="px-3.5 pb-3 pt-3 text-center">
          <div className="relative mx-auto size-[104px] p-1.5">
            {/* Corner marks around the code */}
            {[
              "left-0 top-0 border-l-2 border-t-2 rounded-tl-md",
              "right-0 top-0 border-r-2 border-t-2 rounded-tr-md",
              "bottom-0 left-0 border-b-2 border-l-2 rounded-bl-md",
              "bottom-0 right-0 border-b-2 border-r-2 rounded-br-md",
            ].map((c) => (
              <span key={c} className={cn("absolute size-4 border-(--brand)", c)} />
            ))}
            <SiteQr className="size-full" />
          </div>
          <p className="mt-2 text-sm font-bold leading-none">Table 4</p>
          <p className="mt-1 text-[9px] text-neutral-500">Blue Leaf Café · no app needed</p>
        </div>
      </div>
      {/* Acrylic stand */}
      <div className="mx-auto -mt-1 h-3 w-[86%] rounded-b-lg bg-neutral-300/90 shadow-md dark:bg-neutral-500/80" />
    </div>
  );
}

function Window({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border bg-card text-xs shadow-xl shadow-black/10", className)}>
      <div className="flex items-center gap-1.5 border-b bg-muted/60 px-3 py-2">
        <span className="size-2 rounded-full bg-red-400" />
        <span className="size-2 rounded-full bg-amber-400" />
        <span className="size-2 rounded-full bg-green-400" />
        <span className="ml-2 text-[10px] text-muted-foreground">{title}</span>
      </div>
      {children}
    </div>
  );
}

// Waiter order board and the kitchen display.
export function OrderBoardMock({ className }: { className?: string }) {
  const columns = [
    { title: "New", tone: "bg-amber-500", orders: [{ no: 44, table: "T2", items: "2 x Tea, 1 x Samosa" }] },
    {
      title: "Preparing",
      tone: "bg-(--brand)",
      orders: [
        { no: 42, table: "T4", items: "Masala Dosa, Cold Coffee" },
        { no: 43, table: "T7", items: "Chicken Biryani" },
      ],
    },
    { title: "Ready", tone: "bg-green-600", orders: [{ no: 41, table: "T1", items: "Paneer Roll x 2" }] },
  ];
  return (
    <Window title="Order board" className={className}>
      <div className="grid grid-cols-3 gap-2 p-3">
        {columns.map((col) => (
          <div key={col.title} className="space-y-2 rounded-xl bg-muted/50 p-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              <span className={cn("size-1.5 rounded-full", col.tone)} />
              {col.title}
              <span className="ml-auto text-muted-foreground">{col.orders.length}</span>
            </div>
            {col.orders.map((o) => (
              <div key={o.no} className="space-y-1 rounded-lg border bg-card p-2">
                <div className="flex justify-between text-[10px] font-semibold">
                  <span>#{o.no}</span>
                  <span className="text-muted-foreground">{o.table}</span>
                </div>
                <p className="text-[9px] leading-snug text-muted-foreground">{o.items}</p>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Window>
  );
}

export function KitchenTicketMock({ className }: { className?: string }) {
  return (
    <div className={cn("w-48 rounded-2xl border bg-card p-3 text-xs shadow-xl shadow-black/10", className)}>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-semibold">
          <ChefHat className="size-3.5 text-(--brand)" /> Kitchen
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <Clock className="size-3" /> 4 min
        </span>
      </div>
      <p className="mt-2 font-semibold">#43 · Table 7</p>
      <p className="text-[10px] text-muted-foreground">1 x Chicken Biryani</p>
      <div className="mt-2.5 rounded-lg bg-green-600 py-1.5 text-center text-[10px] font-semibold text-white">
        Mark ready
      </div>
    </div>
  );
}

// A GST receipt.
export function ReceiptMock({ className }: { className?: string }) {
  const lines = [
    ["Masala Dosa", "120.00"],
    ["Cold Coffee", "90.00"],
    ["Paneer Roll x 2", "200.00"],
  ];
  return (
    <div
      className={cn(
        "w-60 rounded-2xl border bg-card p-4 font-mono text-[10px] shadow-xl shadow-black/10",
        className
      )}
    >
      <div className="text-center">
        <Receipt className="mx-auto size-4 text-(--brand)" />
        <p className="mt-1 font-sans text-xs font-semibold">Blue Leaf Café</p>
        <p className="text-muted-foreground">GSTIN 32ABCDE1234F1Z5</p>
        <p className="text-muted-foreground">Bill #B-1024 · Table 4</p>
      </div>
      <div className="my-2.5 border-t border-dashed" />
      {lines.map(([n, p]) => (
        <div key={n} className="flex justify-between">
          <span>{n}</span>
          <span>{p}</span>
        </div>
      ))}
      <div className="my-2.5 border-t border-dashed" />
      <div className="flex justify-between text-muted-foreground">
        <span>CGST 2.5%</span>
        <span>10.25</span>
      </div>
      <div className="flex justify-between text-muted-foreground">
        <span>SGST 2.5%</span>
        <span>10.25</span>
      </div>
      <div className="mt-1.5 flex justify-between font-sans text-xs font-semibold">
        <span>Total</span>
        <span>₹430.50</span>
      </div>
      <div className="mt-3 flex gap-1.5 font-sans">
        {["Cash", "UPI", "Card"].map((m, i) => (
          <span
            key={m}
            className={cn(
              "flex-1 rounded-md py-1 text-center font-medium",
              i === 1 ? "bg-(--brand) text-white" : "bg-muted text-muted-foreground"
            )}
          >
            {m}
          </span>
        ))}
      </div>
    </div>
  );
}

// The owner's dashboard.
export function DashboardMock({ className }: { className?: string }) {
  const bars = [38, 52, 45, 64, 58, 80, 72];
  const stats = [
    { label: "Sales today", value: "₹18,420", icon: IndianRupee },
    { label: "Orders", value: "126", icon: ShoppingBag },
    { label: "Profit", value: "₹6,950", icon: Wallet },
  ];
  return (
    <Window title="Dashboard" className={className}>
      <div className="space-y-3 p-3">
        <div className="grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border bg-background p-2">
              <s.icon className="size-3.5 text-(--brand)" />
              <p className="mt-1 text-sm font-semibold">{s.value}</p>
              <p className="text-[9px] text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
        <div className="rounded-xl border bg-background p-2.5">
          <div className="mb-2 flex items-center justify-between text-[10px]">
            <span className="font-semibold">This week</span>
            <span className="flex items-center gap-1 text-green-600">
              <TrendingUp className="size-3" /> 12%
            </span>
          </div>
          <div className="flex h-20 items-end gap-1.5">
            {bars.map((h, i) => (
              <div
                key={i}
                className={cn("flex-1 rounded-t-md", i === 5 ? "bg-(--brand)" : "bg-(--brand)/25")}
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </div>
        <div className="space-y-1.5 rounded-xl border bg-background p-2.5 text-[10px]">
          <p className="font-semibold">Top sellers</p>
          {[
            ["Masala Dosa", 42],
            ["Cold Coffee", 35],
            ["Chicken Biryani", 28],
          ].map(([n, c]) => (
            <div key={n} className="flex justify-between text-muted-foreground">
              <span>{n}</span>
              <span>{c} sold</span>
            </div>
          ))}
        </div>
      </div>
    </Window>
  );
}

// Staff list with roles, and the cleaning board.
export function TeamMock({ className }: { className?: string }) {
  const staff = [
    { name: "Anjali", role: "Manager" },
    { name: "Rahul", role: "Waiter" },
    { name: "Fathima", role: "Cashier" },
    { name: "Joseph", role: "Kitchen" },
  ];
  return (
    <Window title="Staff" className={className}>
      <div className="space-y-1.5 p-3">
        {staff.map((s) => (
          <div key={s.name} className="flex items-center gap-2.5 rounded-xl border bg-background p-2">
            <span className="flex size-7 items-center justify-center rounded-full bg-(--brand)/15 text-[10px] font-semibold text-(--brand)">
              {s.name[0]}
            </span>
            <span className="font-medium">{s.name}</span>
            <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[9px] text-muted-foreground">
              {s.role}
            </span>
          </div>
        ))}
        <div className="flex items-center gap-2 pt-1 text-[10px] text-muted-foreground">
          <Users className="size-3" /> Each one signs in with their own username
        </div>
      </div>
    </Window>
  );
}

export function CleaningMock({ className }: { className?: string }) {
  const tables = [
    { t: "T1", clean: true },
    { t: "T2", clean: true },
    { t: "T3", clean: false },
    { t: "T4", clean: true },
    { t: "T5", clean: false },
    { t: "T6", clean: true },
  ];
  return (
    <div className={cn("w-52 rounded-2xl border bg-card p-3 text-xs shadow-xl shadow-black/10", className)}>
      <p className="mb-2 flex items-center gap-1.5 font-semibold">
        <Bell className="size-3.5 text-(--brand)" /> Cleaning board
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {tables.map(({ t, clean }) => (
          <div
            key={t}
            className={cn(
              "rounded-lg py-2 text-center text-[10px] font-semibold",
              clean
                ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
                : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
            )}
          >
            {t}
            <span className="block text-[8px] font-normal">{clean ? "Clean" : "Needs cleaning"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- How it works: one phone per step -------------------------------------

// Step 1: the manager adding a dish from their phone.
export function MenuEditorPhone({ className }: { className?: string }) {
  return (
    <Phone className={className}>
      <div className="space-y-3 px-3 pb-4 text-[11px]">
        <div>
          <p className="text-[9px] text-muted-foreground">Menu · Breakfast</p>
          <p className="text-sm font-semibold">Add a dish</p>
        </div>
        <div className="relative h-24 overflow-hidden rounded-xl bg-muted">
          <Image src={DISHES[0].image} alt="" fill sizes="240px" className="object-cover" />
          <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[9px] text-white">
            Change photo
          </span>
        </div>
        {[
          ["Name", "Masala Dosa"],
          ["Price", "₹120"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-card px-2.5 py-1.5">
            <p className="text-[9px] text-muted-foreground">{label}</p>
            <p className="font-medium">{value}</p>
          </div>
        ))}
        <div className="flex gap-1.5">
          <span className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-green-600 py-1.5 font-medium">
            <VegDot /> Veg
          </span>
          <span className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-1.5 text-muted-foreground">
            <VegDot veg={false} /> Non-veg
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border bg-card px-2.5 py-2">
          <span>Show on menu</span>
          <span className="flex h-4 w-7 items-center justify-end rounded-full bg-(--brand) p-0.5">
            <span className="size-3 rounded-full bg-white" />
          </span>
        </div>
        <div className="rounded-xl bg-(--brand) py-2 text-center font-semibold text-white">Save dish</div>
      </div>
    </Phone>
  );
}

// Step 2: every table with its own QR code, ready to print.
export function TablesQrPhone({ className }: { className?: string }) {
  return (
    <Phone className={className}>
      <div className="space-y-3 px-3 pb-4 text-[11px]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">Tables</p>
            <p className="text-[9px] text-muted-foreground">6 tables · 6 QR codes</p>
          </div>
          <span className="rounded-lg bg-foreground px-2 py-1 text-[9px] font-semibold text-background">Print all</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className={cn("rounded-xl border bg-card p-2 text-center", n === 4 && "border-(--brand) ring-1 ring-(--brand)")}
            >
              <div className="mx-auto size-14 rounded-md bg-white p-1">
                <SiteQr className="size-full" />
              </div>
              <p className="mt-1 font-semibold">Table {n}</p>
            </div>
          ))}
        </div>
      </div>
    </Phone>
  );
}

// Step 3: a new order arriving on the waiter's phone.
export function NewOrderPhone({ className }: { className?: string }) {
  return (
    <Phone className={className}>
      <div className="space-y-3 px-3 pb-4 text-[11px]">
        <div className="flex items-center gap-2 rounded-2xl bg-foreground p-2.5 text-background shadow-lg">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-(--brand) text-white">
            <Bell className="size-3.5" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold leading-tight">New order · Table 4</p>
            <p className="truncate text-[9px] opacity-70">Masala Dosa, Cold Coffee · just now</p>
          </div>
        </div>
        <p className="pt-1 text-sm font-semibold">Orders</p>
        {[
          { no: 42, table: "Table 4", items: "1 x Masala Dosa, 1 x Cold Coffee", total: 210, state: "new" },
          { no: 41, table: "Table 2", items: "2 x Tea, 1 x Samosa", total: 110, state: "kitchen" },
          { no: 40, table: "Table 7", items: "1 x Chicken Biryani", total: 240, state: "ready" },
        ].map((o) => (
          <div key={o.no} className={cn("rounded-xl border bg-card p-2.5", o.state === "new" && "border-(--brand)")}>
            <div className="flex items-center justify-between font-semibold">
              <span>
                #{o.no} · {o.table}
              </span>
              <span>₹{o.total}</span>
            </div>
            <p className="mt-0.5 text-[9px] text-muted-foreground">{o.items}</p>
            {o.state === "new" ? (
              <div className="mt-2 grid grid-cols-2 gap-1.5 text-center text-[10px] font-semibold">
                <span className="rounded-lg border py-1">Decline</span>
                <span className="rounded-lg bg-(--brand) py-1 text-white">Accept</span>
              </div>
            ) : (
              <span
                className={cn(
                  "mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-medium",
                  o.state === "ready"
                    ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400"
                    : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400"
                )}
              >
                {o.state === "ready" ? <Check className="size-2.5" /> : <ChefHat className="size-2.5" />}
                {o.state === "ready" ? "Ready to serve" : "In the kitchen"}
              </span>
            )}
          </div>
        ))}
      </div>
    </Phone>
  );
}
