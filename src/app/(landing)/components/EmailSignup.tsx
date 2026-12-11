import { cn } from "@/lib/utils";

// White pill with an email box and an orange "Get started" button. Sends the
// email on to /get-started, which fills it in as the owner's email.
export function EmailSignup({ id, className }: { id: string; className?: string }) {
  return (
    <form action="/get-started" method="get" className={cn("max-w-lg", className)}>
      <div className="flex items-center rounded-full bg-white p-1.5 shadow-xl shadow-black/25">
        <label htmlFor={id} className="sr-only">
          Email address
        </label>
        <input
          id={id}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Email address*"
          className="min-w-0 flex-1 bg-transparent px-5 text-base text-neutral-900 outline-none placeholder:text-neutral-500"
        />
        <button
          type="submit"
          className="h-12 shrink-0 rounded-full bg-linear-to-r from-(--brand) to-[#C2410C] px-6 text-[15px] font-semibold text-white transition hover:brightness-110"
        >
          Get started
        </button>
      </div>
    </form>
  );
}

// The hand-drawn orange loop around a word in a headline.
export function Scribble({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      {children}
      <svg
        aria-hidden
        viewBox="0 0 300 110"
        preserveAspectRatio="none"
        className={cn(
          "pointer-events-none absolute -inset-x-5 -inset-y-4 h-[calc(100%+2rem)] w-[calc(100%+2.5rem)] text-(--brand)",
          className
        )}
      >
        <path
          d="M222 14C170 2 70 4 30 28 2 45 6 80 52 94c52 16 160 12 210-8 34-14 40-44 6-62C232 6 150 4 96 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={1}
          className="hero-scribble"
        />
      </svg>
    </span>
  );
}

// A hand-drawn tick in a loose circle, for checklists on orange.
export function ScribbleCheck({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M27 9c-3-2-6-3-9-3C10 6 5 12 5 20s6 15 14 15 14-6 14-14c0-2-.4-4-1-5.5" />
      <path d="M12 19l6 7L36 4" />
    </svg>
  );
}
