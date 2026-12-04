import { describe, expect, it } from "vitest";
import type { Id } from "../convex/_generated/dataModel";
import { requireCategoryInShop, requireItemInShop } from "../convex/lib/ownership";

const shopA = "shopA" as Id<"restaurants">;
const shopB = "shopB" as Id<"restaurants">;

const docs: Record<string, { restaurantId: Id<"restaurants"> }> = {
  catB: { restaurantId: shopB },
  itemB: { restaurantId: shopB },
};
// Minimal stand-in for ctx.db.get.
const ctx = { db: { get: async (id: string) => docs[id] ?? null } } as never;

describe("menu ownership checks", () => {
  it("allows a shop's own category and item", async () => {
    await expect(requireCategoryInShop(ctx, shopB, "catB" as Id<"menuCategories">)).resolves.toBeTruthy();
    await expect(requireItemInShop(ctx, shopB, "itemB" as Id<"menuItems">)).resolves.toBeTruthy();
  });

  it("refuses another shop's category and item", async () => {
    await expect(requireCategoryInShop(ctx, shopA, "catB" as Id<"menuCategories">)).rejects.toThrow(
      "Category not found"
    );
    await expect(requireItemInShop(ctx, shopA, "itemB" as Id<"menuItems">)).rejects.toThrow("Item not found");
  });

  it("refuses ids that do not exist", async () => {
    await expect(requireItemInShop(ctx, shopA, "missing" as Id<"menuItems">)).rejects.toThrow("Item not found");
  });
});
