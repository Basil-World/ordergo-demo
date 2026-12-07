import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { fetchQuery } from "convex/nextjs";
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Check,
  ChefHat,
  ClipboardList,
  CreditCard,
  Image as ImageIcon,
  Megaphone,
  Phone,
  Printer,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  SprayCan,
  Store,
  Tag,
  UserCog,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";

import { api } from "@/../convex/_generated/api";
import { DEFAULT_PRICING, featureInfo, planPrices, type FeatureKey } from "@/../convex/lib/features";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { Reveal } from "./components/Reveal";
import { BRAND_NAME, BRAND_ORANGE, BrandLogo } from "./components/BrandLogo";
import {
  CleaningMock,
  DashboardMock,
  KitchenTicketMock,
  MenuPhone,
  OrderBoardMock,
  ReceiptMock,
  TableQrCard,
  TeamMock,
  TrackingPhone,
} from "./components/Mockups";

export const metadata: Metadata = {
  title: "Taalbe - QR menu, ordering and billing for cafés and restaurants",
  description:
    "Customers scan a QR code to see your menu and order from the table. Your kitchen, waiters and cashier work from one live screen, with GST billing and daily reports.",
  icons: { icon: "/images/taalbe-logo.png", apple: "/images/taalbe-logo.png" },
};

// Plan prices are edited by super admins; refresh them every few minutes.
export const revalidate = 300;

const SUPPORT_PHONE = "8129149078";

type PublicPlan = { id: string; label: string; monthlyPrice: number; features: string[] };

async function loadPlans(): Promise<{ currency: string; plans: PublicPlan[] }> {
  try {
    return await fetchQuery(api.functions.pricing.publicPlans, {});
  } catch {
    // Convex unreachable at build time: show the default prices.
    return { currency: DEFAULT_PRICING.currency, plans: planPrices(DEFAULT_PRICING) };
  }
}

function formatPrice(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

const NAV = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Roles", href: "#roles" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

const HERO_POINTS = [
  "QR code menu",
  "Order from the table",
  "Kitchen display",
  "GST billing",
  "Live dashboard",
  "Staff logins",
];

const STEPS = [
  {
    icon: UtensilsCrossed,
    title: "Add your menu",
    text: "Categories, dishes, prices, veg or non-veg, photos and offers. Change anything later from your phone.",
  },
  {
    icon: Printer,
    title: "Print table QR codes",
    text: "Every table gets its own QR code. Print them once; menu changes show up without reprinting.",
  },
  {
    icon: BellRing,
    title: "Take orders live",
    text: "Guests order from their phone. Waiters, kitchen and cashier see each order the moment it is placed.",
  },
];

type Showcase = {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  points: { icon: React.ComponentType<{ className?: string }>; text: string }[];
  visual: React.ReactNode;
};

const SHOWCASES: Showcase[] = [
  {
    id: "menu",
    eyebrow: "Customer menu",
    title: "A menu guests enjoy scrolling",
    text: "No app to download. Guests scan the code on their table and get a fast, clean menu with your dishes, photos and today's offers.",
    points: [
      { icon: ImageIcon, text: "Food photos on the menu, cart and order screens" },
      { icon: Tag, text: "Offers and combos with their own page" },
      { icon: Megaphone, text: "Promo strip and a featured-dish banner" },
      { icon: Store, text: "Your café's name, logo and colours" },
    ],
    visual: (
      <div className="relative flex justify-center py-6">
        <MenuPhone className="rotate-[-3deg]" />
        <TableQrCard className="absolute -left-2 bottom-2 rotate-[-6deg] sm:left-4" />
      </div>
    ),
  },
  {
    id: "ordering",
    eyebrow: "QR ordering & kitchen",
    title: "Orders go straight to the right people",
    text: "Each order moves from placed to preparing, ready and served. The guest watches it happen on their phone while your team works from one live board.",
    points: [
      { icon: Smartphone, text: "Guests track their order without asking" },
      { icon: ClipboardList, text: "Waiter board to accept, serve and complete" },
      { icon: ChefHat, text: "Kitchen screen to mark dishes preparing and ready" },
      { icon: BellRing, text: "Updates in real time, no refreshing" },
    ],
    visual: (
      <div className="relative py-6">
        <OrderBoardMock />
        <KitchenTicketMock className="absolute -bottom-2 right-2 rotate-[3deg]" />
      </div>
    ),
  },
  {
    id: "billing",
    eyebrow: "Billing & GST",
    title: "Bills that add themselves up",
    text: "Close a table in a tap. Taalbe numbers each bill, records how it was paid and prints a clean receipt, with GST worked out for you.",
    points: [
      { icon: CreditCard, text: "Cash, UPI and card payments" },
      { icon: Receipt, text: "Bill numbers, receipts and GST invoices" },
      { icon: ShieldCheck, text: "CGST and SGST on every bill when GST is on" },
      { icon: Wallet, text: "Day close and export for your accountant" },
    ],
    visual: (
      <div className="relative flex justify-center py-6">
        <TrackingPhone className="mr-24 rotate-[-3deg] sm:mr-32" />
        <ReceiptMock className="absolute right-0 top-14 rotate-[4deg] sm:right-6" />
      </div>
    ),
  },
  {
    id: "insights",
    eyebrow: "Dashboard & expenses",
    title: "Know how today is going",
    text: "Sales, orders and best sellers on one screen, updated as bills are paid. Add your expenses and see the profit, not just the takings.",
    points: [
      { icon: BarChart3, text: "Daily report and weekly trends" },
      { icon: Sparkles, text: "Top-selling dishes and average order value" },
      { icon: Wallet, text: "Record expenses, see profit on the dashboard" },
    ],
    visual: (
      <div className="py-6">
        <DashboardMock />
      </div>
    ),
  },
  {
    id: "team",
    eyebrow: "Staff & table cleaning",
    title: "Everyone sees only their job",
    text: "Give each person their own login. The waiter sees the order board, the kitchen sees the kitchen screen, the cashier sees billing. Paid tables go to the cleaning board on their own.",
    points: [
      { icon: Users, text: "Staff logins with a username" },
      { icon: UserCog, text: "Managers run the shop; owners stay in control" },
      { icon: SprayCan, text: "Cleaning board flags tables after payment" },
    ],
    visual: (
      <div className="relative py-6">
        <TeamMock className="mr-10" />
        <CleaningMock className="absolute -bottom-4 right-0 rotate-[3deg]" />
      </div>
    ),
  },
];

const ROLES = [
  { icon: Store, name: "Owner", text: "Every shop you own, every setting, every report. The only one who adds managers." },
  { icon: UserCog, name: "Manager", text: "Runs one shop: menu, tables, orders, billing, reports and the rest of the team." },
  { icon: ClipboardList, name: "Waiter", text: "Order board to accept new orders, serve them and close them." },
  { icon: ChefHat, name: "Kitchen", text: "Kitchen display to start each order and mark it ready." },
  { icon: Wallet, name: "Cashier", text: "Billing screen to take payment and print the receipt." },
  { icon: SprayCan, name: "Cleaner", text: "Cleaning board showing which tables need attention." },
];

const PLAN_COPY: Record<string, { tagline: string; intro: string; popular?: boolean }> = {
  menu: { tagline: "A digital QR menu for your tables", intro: "Includes" },
  billing: { tagline: "Ordering, kitchen, billing and staff", intro: "Everything in Basic, plus", popular: true },
  all: { tagline: "The full system with GST invoices", intro: "Everything in Elite, plus" },
};

const BASE_FEATURES = ["Menu editor", "Tables and QR codes", "Customer QR menu", "Café settings and owner login"];

const FAQS = [
  {
    q: "Do my customers need to download an app?",
    a: "No. They scan the QR code on their table with the phone camera and the menu opens in the browser.",
  },
  {
    q: "Do I need to reprint QR codes when the menu changes?",
    a: "No. The code points to your live menu, so prices, dishes and offers update the moment you save them.",
  },
  {
    q: "Can I start small and add more later?",
    a: "Yes. Start with Basic and move up to Elite or Business from Settings whenever you are ready. Your menu, tables and everything you set up stay as they are.",
  },
  {
    q: "What devices does it run on?",
    a: "Any phone, tablet or computer with a browser. You can also install Taalbe to the home screen like an app.",
  },
  {
    q: "Can each staff member have their own login?",
    a: "Yes. Owners and managers add staff on the Staff page. Each person signs in with their own username and sees only the screens for their role.",
  },
  {
    q: "Does Taalbe handle GST?",
    a: "On the Business plan, bills and receipts show CGST and SGST, and you can issue GST invoices with your GSTIN.",
  },
];

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-(--brand)">{eyebrow}</p>
      <h2 className="mt-3 font-(family-name:--font-display) text-4xl font-bold tracking-tight sm:text-5xl">
        {title}
      </h2>
      {text && <p className="mt-4 text-lg text-muted-foreground">{text}</p>}
    </div>
  );
}

function PillLink({
  href,
  children,
  variant = "solid",
  className,
}: {
  href: string;
  children: React.ReactNode;
  variant?: "solid" | "outline";
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold transition",
        variant === "solid"
          ? "bg-(--brand) text-white shadow-lg shadow-(--brand)/25 hover:brightness-110"
          : "border bg-background hover:bg-muted",
        className
      )}
    >
      {children}
    </Link>
  );
}

export default async function LandingPage() {
  const { currency, plans } = await loadPlans();

  return (
    <div
      style={{ "--brand": BRAND_ORANGE } as React.CSSProperties}
      className="min-h-screen bg-[#FBF6F1] text-foreground dark:bg-background"
    >
      {/* Header: white bar, apart from the cream page; links centred. */}
      <header className="sticky top-0 z-40 border-b border-black/5 bg-white/90 shadow-[0_1px_12px_rgba(0,0,0,0.04)] backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/90">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto] items-center gap-3 px-4 sm:px-6 md:grid-cols-[1fr_auto_1fr]">
          <Link href="/" aria-label={BRAND_NAME} className="justify-self-start">
            <BrandLogo size={36} />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium md:flex lg:gap-8">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                className="whitespace-nowrap text-foreground/70 transition hover:text-foreground"
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center justify-self-end gap-2">
            <Button asChild variant="ghost" className="hidden rounded-full sm:inline-flex">
              <Link href="/login">Log in</Link>
            </Button>
            <PillLink href="/get-started" className="h-10 whitespace-nowrap px-5">
              Get started
            </PillLink>
          </div>
        </div>
      </header>

      <main className="space-y-6 px-3 pb-6 sm:px-6">
        {/* Hero: full screen, text on the left and the Taalbe logo on the right */}
        <section
          id="home"
          className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl scroll-mt-20 items-center gap-10 px-3 py-12 md:grid-cols-[1.15fr_1fr] md:py-0"
        >
          <div className="order-2 animate-in fade-in slide-in-from-bottom-4 duration-700 md:order-1">
            <h1 className="font-(family-name:--font-display) text-5xl font-bold leading-[1.05] tracking-tight lg:text-6xl">
              Your whole café, run from one QR code
            </h1>
            <p className="mt-5 max-w-lg text-lg text-muted-foreground">
              Guests scan, browse and order from the table. Your waiters, kitchen and cashier work from one live
              screen, and you see every rupee on the dashboard.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <PillLink href="/get-started">
                Get started <ArrowRight className="size-4" />
              </PillLink>
              <PillLink href="#pricing" variant="outline">
                See pricing
              </PillLink>
            </div>
            <ul className="mt-8 grid max-w-md grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
              {HERO_POINTS.map((p) => (
                <li key={p} className="flex items-center gap-2">
                  <span className="flex size-5 items-center justify-center rounded-full bg-(--brand)/15 text-(--brand)">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative order-1 flex items-center justify-center animate-in fade-in zoom-in-95 duration-1000 md:order-2">
            <div className="absolute size-72 rounded-full bg-(--brand)/15 blur-3xl sm:size-96" />
            <div className="relative rounded-[2.5rem] dark:bg-[#FBF6F1] dark:p-6">
              <Image
                src="/images/taalbe-logo.png"
                alt="Taalbe logo"
                width={512}
                height={512}
                priority
                className="size-56 sm:size-72 md:size-80 lg:size-[26rem]"
              />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 py-16">
          <Reveal>
            <SectionHeading eyebrow="How it works" title="Up and running in an afternoon" />
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.title} delay={i * 120}>
                <div className="h-full rounded-3xl border bg-card p-7">
                  <div className="flex items-center justify-between">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-(--brand)/10 text-(--brand)">
                      <s.icon className="size-6" />
                    </span>
                    <span className="font-(family-name:--font-display) text-5xl font-bold text-muted-foreground/25">
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="mt-5 text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 text-muted-foreground">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 space-y-6">
          <Reveal className="pb-6">
            <SectionHeading
              eyebrow="Features"
              title="Everything a busy floor needs"
              text="Switch on what your café uses today. Add the rest when you grow."
            />
          </Reveal>
          {SHOWCASES.map((s, i) => (
            <Reveal key={s.id}>
              <article className="grid items-center gap-8 overflow-hidden rounded-[2rem] border bg-card px-6 py-10 sm:px-12 lg:grid-cols-2 lg:gap-14">
                <div className={cn(i % 2 === 1 && "lg:order-2")}>
                  <p className="text-sm font-semibold uppercase tracking-widest text-(--brand)">{s.eyebrow}</p>
                  <h3 className="mt-3 font-(family-name:--font-display) text-3xl font-bold tracking-tight sm:text-4xl">
                    {s.title}
                  </h3>
                  <p className="mt-4 text-lg text-muted-foreground">{s.text}</p>
                  <ul className="mt-6 space-y-3">
                    {s.points.map((p) => (
                      <li key={p.text} className="flex items-start gap-3">
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-(--brand)">
                          <p.icon className="size-4" />
                        </span>
                        <span className="pt-0.5">{p.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={cn("mx-auto w-full max-w-md", i % 2 === 1 && "lg:order-1")}>{s.visual}</div>
              </article>
            </Reveal>
          ))}
        </section>

        {/* Roles */}
        <section id="roles" className="mx-auto max-w-6xl scroll-mt-20 py-16">
          <Reveal>
            <SectionHeading
              eyebrow="Roles"
              title="A screen for every person on shift"
              text="Each role opens straight to its own page and can only do its own job."
            />
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROLES.map((r, i) => (
              <Reveal key={r.name} delay={(i % 3) * 100}>
                <div className="flex h-full gap-4 rounded-3xl border bg-card p-6">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-(--brand)/10 text-(--brand)">
                    <r.icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold">{r.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{r.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 rounded-[2rem] border bg-card px-6 py-16 sm:px-12">
          <Reveal>
            <SectionHeading
              eyebrow="Pricing"
              title="Simple monthly plans"
              text="Pick the plan that fits your café today. Move up any time; nothing you have set up is lost."
            />
          </Reveal>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {plans.map((plan, i) => {
              const copy = PLAN_COPY[plan.id] ?? { tagline: "", intro: "Includes" };
              const previous = i > 0 ? new Set(plans[i - 1].features) : new Set<string>();
              const added = plan.features.filter((f) => !previous.has(f));
              const list = i === 0 ? [...BASE_FEATURES, ...added.map((f) => featureInfo(f as FeatureKey).label)] : added.map((f) => featureInfo(f as FeatureKey).label);
              return (
                <Reveal key={plan.id} delay={i * 120} className="h-full">
                  <div
                    className={cn(
                      "relative flex h-full flex-col rounded-3xl border bg-background p-7",
                      copy.popular && "border-2 border-(--brand) shadow-xl shadow-(--brand)/10"
                    )}
                  >
                    {copy.popular && (
                      <span className="absolute -top-3 left-7 rounded-full bg-(--brand) px-3 py-1 text-xs font-semibold text-white">
                        Most popular
                      </span>
                    )}
                    <h3 className="text-xl font-semibold">{plan.label}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{copy.tagline}</p>
                    <p className="mt-6 flex items-baseline gap-1 whitespace-nowrap">
                      <span className="font-(family-name:--font-display) text-4xl font-bold tracking-tight xl:text-5xl">
                        {formatPrice(plan.monthlyPrice, currency)}
                      </span>
                      <span className="text-muted-foreground">/ month</span>
                    </p>
                    <PillLink
                      href={`/get-started?plan=${plan.id}`}
                      variant={copy.popular ? "solid" : "outline"}
                      className="mt-6 w-full"
                    >
                      Choose {plan.label}
                    </PillLink>
                    <p className="mt-7 text-sm font-semibold">{copy.intro}</p>
                    <ul className="mt-3 space-y-2.5 text-sm">
                      {list.map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 size-4 shrink-0 text-(--brand)" strokeWidth={2.5} />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Need a different mix of features?{" "}
            <a href={`tel:${SUPPORT_PHONE}`} className="font-semibold text-(--brand) hover:underline">
              Call us
            </a>{" "}
            and we will set up a plan for your café.
          </p>
        </section>

        {/* Call to action */}
        <section className="mx-auto max-w-6xl py-16">
          <Reveal>
            <div className="rounded-[2rem] bg-neutral-900 px-6 py-16 text-center text-white sm:px-12 dark:bg-card">
              <h2 className="mx-auto max-w-2xl font-(family-name:--font-display) text-4xl font-bold tracking-tight sm:text-5xl">
                Ready to take orders from the table?
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-lg text-white/70 dark:text-muted-foreground">
                Create your account and we will help you get your menu and tables set up.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <PillLink href="/get-started">
                  Get started <ArrowRight className="size-4" />
                </PillLink>
                <a
                  href={`tel:${SUPPORT_PHONE}`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/20 px-7 text-sm font-semibold transition hover:bg-white/10 dark:border-border"
                >
                  <Phone className="size-4" /> Talk to us
                </a>
              </div>
            </div>
          </Reveal>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 pb-16">
          <Reveal>
            <SectionHeading eyebrow="FAQ" title="Questions, answered" />
          </Reveal>
          <Reveal className="mt-10">
            <Accordion type="single" collapsible className="space-y-3">
              {FAQS.map((f, i) => (
                <AccordionItem key={f.q} value={`faq-${i}`} className="rounded-2xl border bg-card px-5 last:border-b">
                  <AccordionTrigger className="text-base font-semibold hover:no-underline">{f.q}</AccordionTrigger>
                  <AccordionContent className="text-base text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <BrandLogo size={30} className="text-foreground" />
            <span>© {new Date().getFullYear()}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-foreground">
                {n.label}
              </a>
            ))}
            <Link href="/login" className="hover:text-foreground">
              Log in
            </Link>
            <a href={`tel:${SUPPORT_PHONE}`} className="flex items-center gap-1.5 hover:text-foreground">
              <Phone className="size-3.5" /> {SUPPORT_PHONE}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
