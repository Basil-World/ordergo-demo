// Minimal ESC/POS encoder for 58 mm (32 columns) and 80 mm (48 columns)
// thermal receipt printers. Text is sent as plain ASCII (most printers'
// default code page); characters outside it are replaced (₹ -> "Rs.").

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

export type PaperWidth = 58 | 80;
export const COLUMNS: Record<PaperWidth, number> = { 58: 32, 80: 48 };

// Printable ASCII only.
export function toAscii(text: string) {
  return text
    .replace(/₹/g, "Rs.")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/×/g, "x")
    .replace(/·/g, "-")
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "");
}

// Breaks text into lines of at most `width` characters, on spaces where possible.
export function wrap(text: string, width: number): string[] {
  const words = toAscii(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let word of words) {
    while (word.length > width) {
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(word.slice(0, width));
      word = word.slice(width);
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= width) line += " " + word;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export class EscPos {
  private bytes: number[] = [];
  readonly columns: number;

  constructor(readonly paper: PaperWidth) {
    this.columns = COLUMNS[paper];
    this.raw(ESC, 0x40); // initialise
  }

  raw(...b: number[]) {
    this.bytes.push(...b);
    return this;
  }

  text(t: string) {
    for (const ch of toAscii(t)) this.bytes.push(ch.charCodeAt(0));
    return this;
  }

  line(t = "") {
    return this.text(t).raw(LF);
  }

  feed(n = 1) {
    return this.raw(ESC, 0x64, n);
  }

  align(a: "left" | "center" | "right") {
    return this.raw(ESC, 0x61, a === "left" ? 0 : a === "center" ? 1 : 2);
  }

  bold(on: boolean) {
    return this.raw(ESC, 0x45, on ? 1 : 0);
  }

  // Character size: 1 = normal, 2 = double width and/or height.
  size(width: 1 | 2, height: 1 | 2) {
    return this.raw(GS, 0x21, ((width - 1) << 4) | (height - 1));
  }

  // How many characters fit on a line at the current width multiplier.
  cols(wide = false) {
    return wide ? Math.floor(this.columns / 2) : this.columns;
  }

  rule(ch = "-") {
    return this.line(ch.repeat(this.columns));
  }

  // Left text and right text on one line; long left text wraps above.
  pair(left: string, right: string, width = this.columns) {
    const r = toAscii(right);
    const room = Math.max(1, width - r.length - 1);
    const lines = wrap(left, room);
    lines.slice(0, -1).forEach((l) => this.line(l));
    const last = lines[lines.length - 1];
    return this.line(last + " ".repeat(Math.max(1, width - last.length - r.length)) + r);
  }

  // Fixed columns: widths in characters, aligned left or right. The first
  // column wraps; the others are cut to fit.
  row(cells: string[], widths: number[], aligns: ("left" | "right")[]) {
    const first = wrap(cells[0], widths[0]);
    first.forEach((part, i) => {
      let out = "";
      cells.forEach((cell, c) => {
        const value = c === 0 ? part : i === 0 ? toAscii(cell).slice(0, widths[c]) : "";
        const pad = widths[c] - value.length;
        out += aligns[c] === "right" ? " ".repeat(Math.max(0, pad)) + value : value + " ".repeat(Math.max(0, pad));
      });
      this.line(out.replace(/\s+$/, ""));
    });
    return this;
  }

  // Feed past the tear bar and cut (printers without a cutter ignore it).
  cut() {
    return this.feed(4).raw(GS, 0x56, 0x42, 0x00);
  }

  // Open the cash drawer wired to the printer (pin 2).
  openDrawer() {
    return this.raw(ESC, 0x70, 0x00, 0x19, 0xfa);
  }

  encode() {
    return new Uint8Array(this.bytes);
  }
}
