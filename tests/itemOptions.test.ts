import { describe, expect, it } from "vitest";
import { cleanNote, comboPortion, lineName, normalizeOptions, portionLabels, resolveAddonLine, resolveChoice, startingPrice } from "../convex/lib/itemOptions";

const pizza = {
  name: "Pizza",
  price: 200,
  variants: [
    { name: "Half", price: 150 },
    { name: "Full", price: 280 },
  ],
  addons: [
    { name: "Extra cheese", price: 40 },
    { name: "Olives", price: 30 },
  ],
};

describe("resolveChoice", () => {
  it("uses the variant price plus add-ons", () => {
    expect(resolveChoice(pizza, "Full", ["Extra cheese", "Olives"])).toEqual({
      price: 350,
      variant: "Full",
      addons: ["Extra cheese", "Olives"],
    });
  });

  it("requires a variant when the dish has them", () => {
    expect(resolveChoice(pizza, undefined, [])).toHaveProperty("error");
    expect(resolveChoice(pizza, "Jumbo", [])).toHaveProperty("error");
  });

  it("rejects add-ons that are not on the menu and ignores repeats", () => {
    expect(resolveChoice(pizza, "Half", ["Gold leaf"])).toHaveProperty("error");
    expect(resolveChoice(pizza, "Half", ["Olives", "Olives"])).toEqual({ price: 180, variant: "Half", addons: ["Olives"] });
  });

  it("keeps the item price for plain dishes", () => {
    expect(resolveChoice({ name: "Tea", price: 20 }, undefined, undefined)).toEqual({ price: 20, variant: undefined, addons: [] });
    expect(resolveChoice({ name: "Tea", price: 20 }, "Large", undefined)).toHaveProperty("error");
  });
});

describe("normalizeOptions", () => {
  it("trims, drops blanks and rejects duplicates or bad prices", () => {
    expect(normalizeOptions([{ name: "  Half ", price: 150 }, { name: "", price: 0 }], "variant")).toEqual({
      options: [{ name: "Half", price: 150 }],
    });
    expect(normalizeOptions([{ name: "Half", price: 1 }, { name: "half", price: 2 }], "variant").error).toBeDefined();
    expect(normalizeOptions([{ name: "Cheese", price: -1 }], "add-on").error).toBeDefined();
  });
});

describe("labels and notes", () => {
  it("names a customised line", () => {
    expect(lineName("Pizza", "Full", ["Extra cheese"])).toBe("Pizza (Full) + Extra cheese");
    expect(lineName("Tea")).toBe("Tea");
    expect(startingPrice(pizza)).toBe(150);
  });

  it("cleans notes", () => {
    expect(cleanNote("  less   spicy ")).toBe("less spicy");
    expect(cleanNote("")).toBeUndefined();
    expect(cleanNote(42)).toBeUndefined();
    expect(cleanNote("x".repeat(500))).toHaveLength(140);
  });
});

describe("comboPortion", () => {
  it("uses the dish price without a portion", () => {
    expect(comboPortion(pizza)).toEqual({ price: 200 });
  });
  it("uses the chosen portion's price", () => {
    expect(comboPortion(pizza, "Full")).toEqual({ price: 280 });
  });
  it("is null when the portion is gone from the menu", () => {
    expect(comboPortion(pizza, "Family")).toBeNull();
  });
});

describe("portionLabels", () => {
  const opt = (name: string) => ({ name, price: 1 });
  it("shortens Quarter/Half/Full to Q/H/F", () => {
    expect(portionLabels([opt("Quarter"), opt("Half (4 pcs)"), opt("Full (8 pcs)")])).toEqual(["Q", "H", "F"]);
  });
  it("keeps full names when initials clash", () => {
    expect(portionLabels([opt("Regular"), opt("Royal")])).toEqual(["Regular", "Royal"]);
  });
});

describe("resolveAddonLine", () => {
  const mandi = { name: "Alfaham Mandi", addons: [{ name: "Extra mayonnaise", price: 20 }] };
  it("prices an add-on ordered without its dish", () => {
    expect(resolveAddonLine(mandi, "Extra mayonnaise")).toEqual({
      price: 20,
      addon: "Extra mayonnaise",
      name: "Extra mayonnaise (for Alfaham Mandi)",
    });
  });
  it("rejects an add-on the dish does not have", () => {
    expect(resolveAddonLine(mandi, "Extra rice")).toHaveProperty("error");
  });
});
