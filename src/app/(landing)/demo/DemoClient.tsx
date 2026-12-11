"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { ArrowLeft, ArrowRight, BellRing, ChefHat, Phone, QrCode, ScanLine, ShoppingBag, Smartphone } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { BRAND_ORANGE, BrandLogo } from "../components/BrandLogo";
import { SiteQr } from "../components/SiteQr";

const SUPPORT_PHONE = "8129149078";

const STEPS = [
  {
    icon: ScanLine,
    title: "Scan the QR code",
    text: "Point your phone camera at the code. The café's menu opens in your browser, no app needed.",
  },
  {
    icon: ShoppingBag,
    title: "Order something",
    text: "Browse dishes and offers, add a few to your cart and place the order, just like a guest at the table.",
  },
  {
    icon: BellRing,
    title: "Watch it move",
    text: "Keep the page open: the demo kitchen accepts, prepares and serves it in about a minute. In your café, your team moves it from their screens.",
  },
];

// Hands-on demo: a real table QR code for the demo café, with three steps.
export function DemoClient() {
  const demo = useQuery(api.functions.demo.info);
  const path = demo ? `/qr/${demo.restaurantId}/${demo.tableId}` : null;

  return (
    <div
      style={{ "--brand": BRAND_ORANGE } as React.CSSProperties}
      className="min-h-screen bg-[#FBF6F1] text-foreground dark:bg-background"
    >
      <header className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Taalbe home">
          <BrandLogo size={32} />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back to home
        </Link>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-6 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-12">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-(--brand)">Live demo</p>
          <h1 className="mt-3 font-(family-name:--font-display) text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
            Order like your guests would
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            This is a real demo café running on Taalbe. Scan the code, place an order and see how it feels from the
            table. Nothing is charged and no food is made.
          </p>

          <ol className="mt-10 space-y-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-(--brand)/10 text-(--brand)">
                  <s.icon className="size-6" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold">
                    <span className="text-(--brand)">{i + 1}.</span> {s.title}
                  </h2>
                  <p className="mt-1 text-muted-foreground">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* The table QR card */}
        <div className="flex flex-col items-center">
          <div className="w-full max-w-sm overflow-hidden rounded-[2rem] bg-white text-neutral-900 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.35)] ring-1 ring-black/5">
            <div className="flex items-center justify-center gap-2 bg-(--brand) py-3 text-sm font-semibold text-white">
              <QrCode className="size-4" /> Scan to order
            </div>
            <div className="px-8 pb-8 pt-7 text-center">
              <div className="relative mx-auto aspect-square w-full max-w-[240px] p-3">
                {[
                  "left-0 top-0 border-l-[3px] border-t-[3px] rounded-tl-xl",
                  "right-0 top-0 border-r-[3px] border-t-[3px] rounded-tr-xl",
                  "bottom-0 left-0 border-b-[3px] border-l-[3px] rounded-bl-xl",
                  "bottom-0 right-0 border-b-[3px] border-r-[3px] rounded-br-xl",
                ].map((c) => (
                  <span key={c} className={`absolute size-8 border-(--brand) ${c}`} />
                ))}
                {path ? (
                  <SiteQr path={path} alt="QR code that opens the demo café menu" className="size-full" />
                ) : (
                  <div className="flex size-full items-center justify-center rounded-lg bg-neutral-100 text-sm text-neutral-500">
                    {demo === null ? "Demo is not available right now" : "Loading…"}
                  </div>
                )}
              </div>
              <p className="mt-4 text-xl font-bold">{demo?.tableLabel ?? "Table"}</p>
              <p className="mt-1 text-sm text-neutral-500">{demo?.name ?? "Demo café"} · no app needed</p>
            </div>
          </div>

          {path && (
            <Link
              href={path}
              target="_blank"
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-full border-[1.5px] border-(--brand) px-6 font-semibold text-(--brand) transition hover:bg-(--brand)/5"
            >
              <Smartphone className="size-4" /> On your phone? Open the menu here
            </Link>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
            <ChefHat className="size-4" /> The demo kitchen runs itself, so no one is waiting on you.
          </p>
        </div>
      </main>

      {/* Next step */}
      <section className="px-4 pb-16 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-[2rem] bg-linear-to-r from-(--brand) to-[#C2410C] p-8 text-white sm:p-10 md:flex-row md:items-center">
          <div>
            <h2 className="font-(family-name:--font-display) text-3xl font-bold">Want this for your café?</h2>
            <p className="mt-2 text-white/85">We will help you set up your menu and tables, usually in an afternoon.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/get-started"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 font-semibold text-neutral-900 transition hover:bg-white/90"
            >
              Get started <ArrowRight className="size-4" />
            </Link>
            <a
              href={`tel:+91${SUPPORT_PHONE}`}
              className="inline-flex h-12 items-center gap-2 rounded-full border-[1.5px] border-white/70 px-6 font-semibold text-white transition hover:bg-white/10"
            >
              <Phone className="size-4" /> Talk to us
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
