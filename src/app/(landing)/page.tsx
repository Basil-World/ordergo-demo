import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { fetchQuery } from "convex/nextjs";
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Check,
  ChevronDown,
  ChefHat,
  ClipboardList,
  CreditCard,
  Image as ImageIcon,
  Megaphone,
  MessageCircle,
  Phone,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  SprayCan,
  Store,
  Tag,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";

import { api } from "@/../convex/_generated/api";
import { DEFAULT_PRICING, featureInfo, planPrices, type FeatureKey } from "@/../convex/lib/features";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { Reveal } from "./components/Reveal";
import { FeatureCarousel } from "./components/FeatureCarousel";
import { EmailSignup, Scribble } from "./components/EmailSignup";
import { FooterPattern } from "./components/FooterDoodles";
import { FooterLogoReveal } from "./components/FooterLogoReveal";
import { ScrollHeader } from "./components/ScrollHeader";
import { BRAND_NAME, BRAND_ORANGE, BrandLogo } from "./components/BrandLogo";
import { TaalbeIcon, TaalbeWordmark } from "@/components/brand/taalbe-logo";
import {
  CleaningMock,
  DashboardMock,
  KitchenTicketMock,
  MenuEditorPhone,
  MenuPhone,
  NewOrderPhone,
  OrderBoardMock,
  ReceiptMock,
  TableQrCard,
  TablesQrPhone,
  TeamMock,
  TrackingPhone,
} from "./components/Mockups";

export const metadata: Metadata = {
  title: "Taalbe - QR menu, ordering and billing for cafés and restaurants",
  description:
    "Customers scan a QR code to see your menu and order from the table. Your kitchen, waiters and cashier work from one live screen, with GST billing and daily reports.",
  icons: { icon: "/brand/taalbe-icon.png", apple: "/apple-icon.png" },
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

type NavItem = {
  label: string;
  href: string;
  items?: { label: string; text: string; href: string }[];
};

const NAV: NavItem[] = [
  {
    label: "Product",
    href: "#features",
    items: [
      {
        label: "QR menu",
        text: "A menu guests open from the table",
        href: "#feature-menu",
      },
      {
        label: "Ordering & kitchen",
        text: "Orders straight to the right screen",
        href: "#feature-ordering",
      },
      {
        label: "Billing & GST",
        text: "Bills, receipts and GST invoices",
        href: "#feature-billing",
      },
      {
        label: "Dashboard",
        text: "Sales, expenses and best sellers",
        href: "#feature-insights",
      },
      {
        label: "Staff & cleaning",
        text: "Logins for every role",
        href: "#feature-team",
      },
    ],
  },
  {
    label: "Solutions",
    href: "#how-it-works",
    items: [
      {
        label: "How it works",
        text: "Set up in three steps",
        href: "#how-it-works",
      },
      {
        label: "For every role",
        text: "Owner, manager, waiter, kitchen and more",
        href: "#feature-team",
      },
    ],
  },
  { label: "Pricing", href: "#pricing" },
  {
    label: "Resources",
    href: "#faq",
    items: [
      { label: "FAQ", text: "Answers to common questions", href: "#faq" },
      {
        label: "Talk to us",
        text: "Call or WhatsApp our team",
        href: `tel:+91${SUPPORT_PHONE}`,
      },
    ],
  },
];

const FOOTER_COLUMNS: {
  title: string;
  links: { label: string; href: string }[];
}[] = [
  {
    title: "Product",
    links: NAV[0].items!.map(({ label, href }) => ({ label, href })),
  },
  {
    title: "Company",
    links: [
      { label: "How it works", href: "#how-it-works" },
      { label: "For every role", href: "#feature-team" },
      { label: "Pricing", href: "#pricing" },
    ],
  },
  {
    title: "Customers",
    links: [
      { label: "Log in", href: "/login" },
      { label: "Get a demo", href: "/demo" },
      { label: "Start a new café", href: "/get-started" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "FAQ", href: "#faq" },
      { label: "Call support", href: `tel:+91${SUPPORT_PHONE}` },
      { label: "WhatsApp", href: `https://wa.me/91${SUPPORT_PHONE}` },
    ],
  },
];

type IconProps = { className?: string };
const brandIcon = (path: string) =>
  function BrandIcon({ className }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden
        className={className}
      >
        <path d={path} />
      </svg>
    );
  };

function InstagramIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
      className={className}
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" />
    </svg>
  );
}

// Social profiles in the footer. Replace "#" with the real profile links.
const SOCIAL_LINKS: {
  label: string;
  href: string;
  icon: React.ComponentType<IconProps>;
}[] = [
  { label: "Instagram", href: "#", icon: InstagramIcon },
  {
    label: "Facebook",
    href: "#",
    icon: brandIcon(
      "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z",
    ),
  },
  {
    label: "LinkedIn",
    href: "#",
    icon: brandIcon(
      "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.064 2.064 0 1 1 0-4.128 2.064 2.064 0 0 1 0 4.128zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
    ),
  },
  {
    label: "YouTube",
    href: "#",
    icon: brandIcon(
      "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
    ),
  },
  {
    label: "X",
    href: "#",
    icon: brandIcon(
      "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z",
    ),
  },
  {
    label: "WhatsApp",
    href: `https://wa.me/91${SUPPORT_PHONE}`,
    icon: MessageCircle,
  },
];

const STEPS = [
  {
    phone: MenuEditorPhone,
    title: "Add your menu",
    text: "Categories, dishes, prices, veg or non-veg, photos and offers. Change anything later from your phone.",
  },
  {
    phone: TablesQrPhone,
    title: "Print table QR codes",
    text: "Every table gets its own QR code. Print them once; menu changes show up without reprinting.",
  },
  {
    phone: NewOrderPhone,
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

const FEATURE_CTAS: Record<string, { label: string; href: string }> = {
  menu: { label: "Try the QR menu", href: "/get-started" },
  ordering: { label: "Start taking orders", href: "/get-started" },
  billing: { label: "See plans", href: "#pricing" },
  insights: { label: "See plans", href: "#pricing" },
  team: { label: "Add your team", href: "/get-started" },
};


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

// Large two-line heading: dark first line, orange gradient second line.
function BigHeading({ lead, accent, text }: { lead: string; accent: string; text?: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <h2 className="font-(family-name:--font-display) text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
        {lead}
        <br />
        <span className="bg-linear-to-r from-(--brand) to-amber-500 bg-clip-text text-transparent">{accent}</span>
      </h2>
      {text && <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">{text}</p>}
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
      {/* Header: logo and nav on the left, Login and Get a Demo on the right. */}
      <ScrollHeader className="sticky top-0 z-40 border-b border-transparent transition-[background-color,border-color,box-shadow] duration-300 data-[scrolled=true]:border-black/5 data-[scrolled=true]:bg-white/95 data-[scrolled=true]:shadow-sm data-[scrolled=true]:backdrop-blur-md dark:data-[scrolled=true]:border-white/10 dark:data-[scrolled=true]:bg-neutral-950/90">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-8 px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label={BRAND_NAME} className="shrink-0">
            <BrandLogo size={32} />
          </Link>
          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map((n) =>
              n.items ? (
                <div key={n.label} className="group relative">
                  <a
                    href={n.href}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[15px] font-medium text-white/90 transition hover:bg-white/10 hover:text-white group-data-[scrolled=true]/header:text-foreground/85 group-data-[scrolled=true]/header:hover:bg-muted group-data-[scrolled=true]/header:hover:text-foreground"
                  >
                    {n.label}
                    <ChevronDown className="size-4 transition group-focus-within:rotate-180 group-hover:rotate-180" />
                  </a>
                  <div className="invisible absolute left-0 top-full pt-2 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                    <div className="w-72 rounded-2xl border bg-popover p-2 text-popover-foreground shadow-xl">
                      {n.items.map((it) => (
                        <a
                          key={it.href}
                          href={it.href}
                          className="block rounded-xl px-3 py-2.5 transition hover:bg-muted"
                        >
                          <span className="block text-sm font-semibold">
                            {it.label}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {it.text}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <a
                  key={n.label}
                  href={n.href}
                  className="whitespace-nowrap rounded-full px-3.5 py-2 text-[15px] font-medium text-white/90 transition hover:bg-white/10 hover:text-white group-data-[scrolled=true]/header:text-foreground/85 group-data-[scrolled=true]/header:hover:bg-muted group-data-[scrolled=true]/header:hover:text-foreground"
                >
                  {n.label}
                </a>
              ),
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <a
              href={`tel:+91${SUPPORT_PHONE}`}
              className="hidden items-center gap-2 text-[15px] font-medium text-white/90 transition hover:text-white group-data-[scrolled=true]/header:text-foreground/85 group-data-[scrolled=true]/header:hover:text-foreground xl:flex"
            >
              <Phone className="size-5 text-(--brand)" />
              Contact us
            </a>
            <Link
              href="/login"
              className="hidden h-11 items-center rounded-full border-[1.5px] border-white/70 px-6 text-[15px] font-medium text-white transition hover:bg-white/10 group-data-[scrolled=true]/header:border-(--brand) group-data-[scrolled=true]/header:text-(--brand) group-data-[scrolled=true]/header:hover:bg-(--brand)/5 sm:inline-flex"
            >
              Login
            </Link>
            <Link
              href="/demo"
              className="inline-flex h-11 items-center whitespace-nowrap rounded-full bg-linear-to-r from-(--brand) to-[#C2410C] px-6 text-[15px] font-semibold text-white shadow-md shadow-(--brand)/25 transition hover:brightness-110"
            >
              Get a Demo
            </Link>
          </div>
        </div>
      </ScrollHeader>

      <main className="-mt-[73px] space-y-6 px-3 pb-6 sm:px-6">
        {/* Hero: dark full-width panel with rounded bottom corners, headline
            on the left with a hand-drawn circle, email box to get started. */}
        <section
          id="home"
          className="relative -mx-3 scroll-mt-20 overflow-hidden rounded-b-[2.5rem] bg-black text-white sm:-mx-6"
        >
          {/* Café photo on the right, fading to black behind the text. */}
          <div aria-hidden className="absolute inset-y-0 right-0 w-full lg:w-[68%]">
            <Image
              src="/landing/hero-taalbe-qr.png"
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 68vw, 100vw"
              className="object-cover object-[62%_center]"
            />
            <div className="absolute inset-0 bg-linear-to-r from-black via-black/55 to-black/10" />
            <div className="absolute inset-0 bg-linear-to-t from-black/70 via-transparent to-black/30" />
          </div>
          {/* Phones: the text sits over the photo, so darken it more. */}
          <div aria-hidden className="absolute inset-0 bg-black/45 lg:hidden" />

          <div className="relative mx-auto flex min-h-svh max-w-7xl items-center px-6 pb-16 pt-[136px] lg:px-8">
            <div className="max-w-2xl animate-in fade-in slide-in-from-bottom-4 duration-700">
              <h1 className="font-(family-name:--font-display) text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
                Your whole café, one QR away
              </h1>

              <p className="mt-6 max-w-xl text-lg text-white/85 sm:text-xl">
                QR ordering, kitchen display and GST billing built for busy cafés and restaurants. Guests order from
                the table, your team works from one live screen.
              </p>

              <EmailSignup id="hero-email" className="mt-10" />

              <a
                href="#pricing"
                className="mt-8 inline-flex items-center gap-2 pl-5 text-[15px] font-medium text-white/90 transition hover:text-white"
              >
                Just a QR menu? See plans from Basic <ArrowRight className="size-4" />
              </a>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 py-16">
          <Reveal>
            <SectionHeading eyebrow="How it works" title="Up and running in an afternoon" />
          </Reveal>
          <div className="mt-14 grid gap-12 md:grid-cols-3 md:gap-6">
            {STEPS.map((s, i) => (
              <Reveal key={s.title} delay={i * 120}>
                <div className="flex h-full flex-col items-center text-center">
                  {/* Phone sits on a soft tinted plate; scaled down to fit three across. */}
                  <div className="relative flex h-[440px] w-full items-start justify-center overflow-hidden rounded-[2rem] bg-(--brand)/[0.07] pt-8">
                    <s.phone className="origin-top scale-[0.82]" />
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-[#FBF6F1] to-transparent dark:from-background" />
                  </div>
                  <span className="relative z-10 -mt-5 flex size-10 items-center justify-center rounded-full bg-(--brand) text-base font-bold text-white ring-4 ring-[#FBF6F1] dark:ring-background">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 max-w-xs text-muted-foreground">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Features: one big card at a time, neighbours peeking either side. */}
        <section id="features" className="scroll-mt-20 py-8">
          <Reveal className="pb-10">
            <BigHeading
              lead="Everything a busy floor needs,"
              accent="in one place."
              text="Switch on what your café uses today. Add the rest when you grow."
            />
          </Reveal>
          <FeatureCarousel
            slides={SHOWCASES.map((s) => ({
              id: s.id,
              title: s.title,
              text: s.text,
              cta: FEATURE_CTAS[s.id] ?? { label: "Get started", href: "/get-started" },
              visual: s.visual,
            }))}
          />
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

      {/* Footer: a white card on an orange band, with the big wordmark below. */}
      <footer className="relative mt-10 rounded-t-[2.5rem] bg-linear-to-b from-(--brand) to-[#C2410C] px-3 sm:px-6 lg:mt-32">
        {/* Intro band: "Let's get busy" with Taalbe on an iPhone. It shares the
            footer's orange; on wide screens the phone rises above the top edge. */}
        <section className="relative text-white">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-3 py-20 sm:px-0 lg:grid-cols-[1.15fr_1fr] lg:py-24">
            <div>
              <h2 className="font-(family-name:--font-display) text-5xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
                Ready to take orders from the <Scribble className="text-white">table?</Scribble>
              </h2>
              <p className="mt-6 max-w-xl text-lg text-white/90 sm:text-xl">
                Create your account and we will help you get your menu and tables set up.
              </p>
              <div className="mt-10 flex flex-wrap gap-3">
                <Link
                  href="/get-started"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-(--brand) shadow-lg shadow-black/15 transition hover:bg-white/90"
                >
                  Get started <ArrowRight className="size-4" />
                </Link>
                <a
                  href={`tel:+91${SUPPORT_PHONE}`}
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-white/50 px-7 text-[15px] font-semibold transition hover:bg-white/10"
                >
                  <Phone className="size-4" /> Talk to us
                </a>
              </div>
            </div>
            <div className="relative hidden justify-center md:flex lg:-mt-48 lg:justify-end lg:self-start">
              <MenuPhone className="rotate-[-4deg] drop-shadow-[0_35px_35px_rgba(0,0,0,0.35)] lg:mr-16 lg:origin-top lg:scale-125" />
            </div>
          </div>
        </section>

        {/* Doodles only around the card; the logo area below stays plain. */}
        <div className="relative -mx-3 px-3 pt-20 sm:-mx-6 sm:px-6 sm:pt-28">
          <FooterPattern className="[mask-image:linear-gradient(to_bottom,transparent,black_220px,black_55%,transparent)]" />
          <div className="relative z-10 mx-auto max-w-6xl rounded-[2rem] bg-white p-8 text-foreground shadow-[0_30px_60px_-20px_rgba(0,0,0,0.35)] sm:p-12 dark:bg-neutral-950">
            <Link href="/" aria-label={BRAND_NAME} className="inline-block">
              <TaalbeIcon size={64} className="rounded-2xl" />
            </Link>

            <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.title}>
                  <p className="text-[15px] font-medium">{col.title}</p>
                  <ul className="mt-4 space-y-3">
                    {col.links.map((l) => (
                      <li key={l.label}>
                        <a
                          href={l.href}
                          className="text-[15px] text-muted-foreground transition hover:text-(--brand)"
                        >
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-12 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <p className="font-(family-name:--font-display) text-3xl leading-tight tracking-tight sm:text-4xl">
                How can we help?
                <br />
                Contact us.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={`tel:+91${SUPPORT_PHONE}`}
                  className="inline-flex h-11 items-center rounded-full border-[1.5px] border-(--brand) px-5 text-[15px] text-(--brand) transition hover:bg-(--brand)/5"
                >
                  Contact us
                </a>
              </div>
            </div>

            <div className="mt-10 flex sm:justify-end">
              <ul
                className="flex items-center gap-2"
                aria-label="Taalbe on social media"
              >
                {SOCIAL_LINKS.map((sl) => (
                  <li key={sl.label}>
                    <a
                      href={sl.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={sl.label}
                      title={sl.label}
                      className="flex size-9 items-center justify-center rounded-lg bg-muted text-foreground/70 transition hover:bg-(--brand) hover:text-white"
                    >
                      <sl.icon className="size-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex text-xs text-muted-foreground sm:justify-end">
              <div className="flex gap-5">
                <Link href="/login" className="hover:text-foreground">
                  Log in
                </Link>
                <a href="#home" className="hover:text-foreground">
                  Back to top
                </a>
              </div>
            </div>
          </div>
        </div>

        <FooterLogoReveal className="flex h-64 items-center justify-center sm:h-80">
          <div className="flex flex-col items-center gap-4 text-center text-white">
            <TaalbeWordmark
              height={96}
              tone="white"
              className="h-20 w-auto sm:h-28"
            />
            <p className="text-base text-white/85 sm:text-lg">
              Your whole café, run from one QR code.
            </p>
            <p className="-mt-2.5 text-xs text-white/70">
              © 2025 {BRAND_NAME}. Made for cafés and restaurants.
            </p>
          </div>
        </FooterLogoReveal>
      </footer>
    </div>
  );
}
