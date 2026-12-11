import { cn } from "@/lib/utils";


// Faint hand-drawn line doodles (food, QR codes, a phone scanning a menu)
// tiled across the whole orange footer, behind the white card. Decorative only.

type Doodle = { d: string; dots?: [number, number][] };

const DOODLES: Record<string, Doodle> = {
  coffee: {
    d: "M14 26h30v12c0 8-6 14-15 14s-15-6-15-14z M44 30c6 0 9 3 9 7s-3 7-9 7 M22 19c-3-3 3-5 0-9 M30 19c-3-3 3-5 0-9 M38 19c-3-3 3-5 0-9 M9 57h40",
  },
  qr: {
    d: "M9 9h15v15H9z M40 9h15v15H40z M9 40h15v15H9z M15 15h3v3h-3z M46 15h3v3h-3z M15 46h3v3h-3z M31 10v7 M31 24h7 M40 31h7v7 M53 31v6 M31 32v5 M40 46h7 M31 44v11 M40 53h15 M53 44v5",
  },
  burger: {
    d: "M10 29c0-9 10-15 22-15s22 6 22 15z M8 35c4-3 6 3 10 0s6 3 10 0 6 3 10 0 6 3 10 0 6 3 10 0 M10 41h44 M12 46h40c0 5-4 8-8 8H20c-4 0-8-3-8-8z M24 21l2 1 M32 19l2 1 M40 22l2 1",
  },
  pizza: {
    d: "M9 14c15-7 31-7 46 0L32 57z M13 21c12-5 26-5 38 0",
    dots: [[26, 29], [38, 30], [32, 41]],
  },
  cutlery: {
    d: "M18 7v15c0 4 3 7 7 7v28 M25 7v11 M32 7v15c0 4-3 7-7 7 M46 7c7 7 7 19 0 24v26",
  },
  phone: {
    d: "M21 6h22a4 4 0 0 1 4 4v44a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z M28 52h8 M24 21v-4h4 M36 17h4v4 M40 33v4h-4 M28 37h-4v-4 M22 27h20",
  },
  chefHat: {
    d: "M20 40c-7 0-11-6-9-12s9-8 12-5c1-7 7-11 13-10s10 5 10 10c4-4 12-2 13 4s-3 13-9 13z M21 40v13h25V40 M21 47h25",
  },
  receipt: {
    d: "M16 7h32v49l-5-4-5 4-6-4-6 4-5-4-5 4z M23 17h18 M23 25h18 M23 33h11 M35 44h7",
  },
  noodles: {
    d: "M8 31h48c0 14-10 22-24 22S8 45 8 31z M22 31c0-8 4-14 3-22 M31 31c0-8 4-14 3-22 M39 4l12 23 M46 3l10 24",
  },
  icecream: {
    d: "M20 27a12 12 0 1 1 24 0z M20 27l12 30 12-30 M25 35l14 0 M28 43h8",
  },
  sparkle: {
    d: "M32 10c2 12 8 18 20 20-12 2-18 8-20 20-2-12-8-18-20-20 12-2 18-8 20-20z",
  },
  squiggle: {
    d: "M6 34c6-10 12-10 16 0s10 10 16 0 10-10 16 0",
  },
};

// One 420px tile of large, overlapping doodles: [name, x, y, scale, rotation].
const TILE = 420;
const TILE_ITEMS: [keyof typeof DOODLES, number, number, number, number][] = [
  ["coffee", 0, 6, 2.1, -8],
  ["qr", 150, -10, 1.7, 6],
  ["chefHat", 290, 20, 1.9, 10],
  ["pizza", 10, 150, 1.9, 14],
  ["phone", 150, 120, 2.2, -6],
  ["receipt", 300, 150, 1.8, 8],
  ["burger", -10, 290, 2.0, -6],
  ["noodles", 140, 280, 2.1, 4],
  ["cutlery", 280, 290, 1.9, -12],
  ["icecream", 360, 90, 1.2, 18],
  ["sparkle", 110, 90, 0.7, 0],
  ["squiggle", 250, 390, 1.2, -4],
];

export function FooterPattern({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 h-full w-full select-none", className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="taalbe-footer-doodles"
          width={TILE}
          height={TILE}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-6)"
        >
          <g fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          {TILE_ITEMS.map(([name, x, y, scale, rotate], i) => {
            const doodle = DOODLES[name];
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${rotate} ${32 * scale} ${32 * scale}) scale(${scale})`}>
                <path d={doodle.d} vectorEffect="non-scaling-stroke" />
                {doodle.dots?.map(([cx, cy]) => (
                  <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={3} vectorEffect="non-scaling-stroke" />
                ))}
              </g>
            );
          })}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#taalbe-footer-doodles)" />
    </svg>
  );
}
