// Access is checked against the restaurantId the caller sends, so every
// document they name must belong to that same shop. Without this a manager
// of one cafe could edit or delete another cafe's data (ids are visible on
// the public QR menu).
import type { QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

type Reader = { db: Pick<QueryCtx["db"], "get"> };

export async function requireCategoryInShop(
  ctx: Reader,
  restaurantId: Id<"restaurants">,
  categoryId: Id<"menuCategories">
) {
  const category = await ctx.db.get(categoryId);
  if (!category || category.restaurantId !== restaurantId) throw new Error("Category not found");
  return category;
}

export async function requireItemInShop(ctx: Reader, restaurantId: Id<"restaurants">, itemId: Id<"menuItems">) {
  const item = await ctx.db.get(itemId);
  if (!item || item.restaurantId !== restaurantId) throw new Error("Item not found");
  return item;
}
