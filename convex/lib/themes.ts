export const RESTAURANT_THEMES = [
  { id: "orange", label: "Orange", hex: "#f97316", hoverHex: "#ea580c", softHex: "#fff7ed" },
  { id: "terracotta", label: "Terracotta", hex: "#c85a32", hoverHex: "#ae4722", softHex: "#fcece6" },
  { id: "emerald", label: "Emerald", hex: "#10b981", hoverHex: "#059669", softHex: "#ecfdf5" },
  { id: "blue", label: "Ocean Blue", hex: "#2563eb", hoverHex: "#1d4ed8", softHex: "#eff6ff" },
  { id: "violet", label: "Violet", hex: "#7c3aed", hoverHex: "#6d28d9", softHex: "#f5f3ff" },
  { id: "rose", label: "Rose", hex: "#e11d48", hoverHex: "#be123c", softHex: "#fff1f2" },
] as const;

export type RestaurantThemeId = (typeof RESTAURANT_THEMES)[number]["id"];
export const DEFAULT_RESTAURANT_THEME: RestaurantThemeId = "orange";

export function getRestaurantTheme(themeColor?: string | null) {
  return (
    RESTAURANT_THEMES.find((t) => t.id === themeColor) ?? RESTAURANT_THEMES[0]
  );
}
