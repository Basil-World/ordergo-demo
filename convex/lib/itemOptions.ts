// Variants (Half/Full, sizes) and add-ons (extra cheese) for menu items, and
// guests' special instructions per dish. Shared by Convex functions and the
// Next.js UI, so keep it free of Convex server imports.
import { v } from "convex/values";

export const optionValidator = v.object({ name: v.string(), price: v.number() });
export type ItemOption = { name: string; price: number };

// Stored on menuItems. With variants, the guest picks one and its price
// replaces the item's price. Add-ons are optional extras added on top.
export const menuItemOptionFields = {
  variants: v.optional(v.array(optionValidator)),
  addons: v.optional(v.array(optionValidator)),
};

export const MAX_OPTIONS = 12;
export const MAX_OPTION_NAME = 40;
export const MAX_NOTE = 140;
const MAX_PRICE = 1_000_000;

// Quick picks for a dish's special instructions; guests can also type their own.
export const NOTE_SUGGESTIONS = [
  "Less spicy",
  "Extra spicy",
  "No onion",
  "No garlic",
  "Less oil",
  "Jain",
] as const;

// Tidies a variant or add-on list from the item form. Returns an error
// message for the cafe when something is wrong.
export function normalizeOptions(
  list: readonly ItemOption[],
  what: "variant" | "add-on"
): { options: ItemOption[]; error?: string } {
  const options: ItemOption[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const name = raw.name.trim().replace(/\s+/g, " ");
    if (!name) continue;
    if (name.length > MAX_OPTION_NAME) {
      return { options, error: `Keep each ${what} name under ${MAX_OPTION_NAME} characters` };
    }
    if (!Number.isFinite(raw.price) || raw.price < 0 || raw.price > MAX_PRICE) {
      return { options, error: `Enter a price of 0 or more for "${name}"` };
    }
    const key = name.toLowerCase();
    if (seen.has(key)) return { options, error: `"${name}" is listed twice` };
    seen.add(key);
    options.push({ name, price: Math.round(raw.price * 100) / 100 });
  }
  if (options.length > MAX_OPTIONS) return { options, error: `Up to ${MAX_OPTIONS} ${what}s per item` };
  return { options };
}

// The guest's special instruction, tidied; undefined when empty.
export function cleanNote(note: unknown): string | undefined {
  if (typeof note !== "string") return undefined;
  const text = note.trim().replace(/\s+/g, " ").slice(0, MAX_NOTE);
  return text || undefined;
}

// What a guest chose for one dish, checked against the menu. The variant's
// price replaces the item's price; add-ons add theirs.
export function resolveChoice(
  item: { name: string; price: number; variants?: ItemOption[]; addons?: ItemOption[] },
  variantName: unknown,
  addonNames: unknown
): { price: number; variant?: string; addons: string[] } | { error: string } {
  const variants = item.variants ?? [];
  let price = item.price;
  let variant: string | undefined;
  if (variants.length > 0) {
    const chosen = variants.find((v) => v.name === variantName);
    if (!chosen) return { error: `Choose an option for ${item.name}` };
    variant = chosen.name;
    price = chosen.price;
  } else if (variantName !== undefined && variantName !== null) {
    return { error: `${item.name} has changed. Please add it again.` };
  }

  const addons: string[] = [];
  if (addonNames !== undefined && addonNames !== null) {
    if (!Array.isArray(addonNames) || addonNames.length > MAX_OPTIONS) {
      return { error: `${item.name} has changed. Please add it again.` };
    }
    for (const name of addonNames) {
      const addon = (item.addons ?? []).find((a) => a.name === name);
      if (!addon) return { error: `${item.name} has changed. Please add it again.` };
      if (addons.includes(addon.name)) continue;
      addons.push(addon.name);
      price += addon.price;
    }
  }
  return { price: Math.round(price * 100) / 100, variant, addons };
}

// "Paneer Pizza (Full) + Extra cheese, Olives" — the name staff, bills and
// receipts show for an order line.
export function lineName(name: string, variant?: string, addons?: readonly string[]) {
  let label = variant ? `${name} (${variant})` : name;
  if (addons && addons.length > 0) label += ` + ${addons.join(", ")}`;
  return label;
}

// An add-on ordered on its own, without the dish: extra mayonnaise for an
// Alfaham Mandi the table already has. Priced at the add-on's price.
export function resolveAddonLine(
  item: { name: string; addons?: ItemOption[] },
  addonName: unknown
): { price: number; addon: string; name: string } | { error: string } {
  const addon = (item.addons ?? []).find((a) => a.name === addonName);
  if (!addon) return { error: `${item.name} has changed. Please add it again.` };
  return { price: addon.price, addon: addon.name, name: addonLineName(item.name, addon.name) };
}

// "Extra mayonnaise (for Alfaham Mandi)" — an add-on-only order line.
export function addonLineName(itemName: string, addon: string) {
  return `${addon} (for ${itemName})`;
}

// The portion of a dish that a combo uses, with its price. No variant means
// the dish's own price. Null when the dish no longer has that portion.
export function comboPortion(
  item: { price: number; variants?: ItemOption[] },
  variant?: string
): { price: number } | null {
  if (variant === undefined) return { price: item.price };
  const found = (item.variants ?? []).find((v) => v.name === variant);
  return found ? { price: found.price } : null;
}

// Short labels for a dish's portions on the menu card: Quarter/Half/Full
// become Q/H/F. Full names when two portions share a first letter.
export function portionLabels(variants: readonly ItemOption[]): string[] {
  const initials = variants.map((v) => v.name.trim().charAt(0).toUpperCase());
  return new Set(initials).size === initials.length ? initials : variants.map((v) => v.name);
}

// Lowest price a guest can pay for the item (the cheapest variant).
export function startingPrice(item: { price: number; variants?: ItemOption[] }) {
  const variants = item.variants ?? [];
  return variants.length > 0 ? Math.min(...variants.map((v) => v.price)) : item.price;
}
