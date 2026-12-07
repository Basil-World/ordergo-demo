"use client";

import { BackButton } from "@/components/back-button";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import { Plus, Edit, Trash, Image as ImageIcon, Tag } from "lucide-react";
import Image from "next/image";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { ImageUploadInput } from "@/components/image-upload-input";
import { useShopAccess } from "@/hooks/use-shop-role";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { LOW_STOCK } from "@/../convex/lib/stock";
import { convexErrorText } from "@/lib/convex-error";
import { ItemOptionsEditor, OptionRow, optionRowsOf, optionsFromRows } from "@/components/menu/item-options-editor";

const EMPTY_STOCK_FORM = { stockLimited: false, stockQty: "", refillDaily: false, dailyStock: "" };

function DietIndicator({ type }: { type: "veg" | "non-veg" }) {
  const isVeg = type === "veg";
  return (
    <span
      title={isVeg ? "Veg" : "Non-veg"}
      aria-label={isVeg ? "Veg" : "Non-veg"}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border bg-white ${
        isVeg ? "border-green-600" : "border-red-600"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          isVeg ? "bg-green-600" : "bg-red-600"
        }`}
      />
    </span>
  );
}

export default function MenuPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const shopFeatures = useShopAccess(restaurantId)?.features;
  const hasOffers = shopFeatures?.includes("offers") ?? false;
  // Limited stock goes down as orders are accepted, so it needs QR ordering.
  const hasStock = shopFeatures?.includes("orders") ?? false;
  const hasItemOptions = shopFeatures?.includes("itemOptions") ?? false;
  // HSN codes print on GST invoices.
  const hasGst = shopFeatures?.includes("gst") ?? false;

  const { categories, items } = useQuery(api.functions.menu.getFullMenu, { restaurantId }) || { categories: [], items: [] };

  const createCategory = useMutation(api.functions.menu.createCategory);
  const updateCategory = useMutation(api.functions.menu.updateCategory);
  const deleteCategory = useMutation(api.functions.menu.deleteCategory);
  const createItem = useMutation(api.functions.menu.createItem);
  const updateItem = useMutation(api.functions.menu.updateItem);
  const setItemAvailability = useMutation(api.functions.menu.setItemAvailability);
  const deleteItem = useMutation(api.functions.menu.deleteItem);
  const [togglingItemIds, setTogglingItemIds] = useState<Record<string, boolean>>({});

  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [isCategoryManageOpen, setIsCategoryManageOpen] = useState(false);
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryImage, setNewCategoryImage] = useState<Id<"_storage"> | undefined>(undefined);
  // imageStorageId: unset = keep the current picture, null = remove it.
  const [editingCategory, setEditingCategory] = useState<{
    id: Id<"menuCategories">;
    name: string;
    imageUrl?: string;
    imageStorageId?: Id<"_storage"> | null;
  } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("all");

  const filteredItems = selectedCategory === "all"
    ? items
    : items.filter((item) => item.categoryId === selectedCategory);

  // Item Form State
  const [editingItem, setEditingItem] = useState<any>(null);
  const [itemForm, setItemForm] = useState<{
    name: string;
    description: string;
    price: string;
    categoryId: string;
    type: "veg" | "non-veg";
    isAvailable: boolean;
    imageUrl: string;
    imageStorageId?: Id<"_storage">;
    // Limited or unlimited stock
    stockLimited: boolean;
    stockQty: string;
    refillDaily: boolean;
    dailyStock: string;
    // Variants (Half/Full) and add-ons (extra cheese)
    variants: OptionRow[];
    addons: OptionRow[];
    hsnCode: string;
  }>({
    name: "",
    description: "",
    price: "",
    categoryId: "",
    type: "veg",
    isAvailable: true,
    imageUrl: "",
    imageStorageId: undefined,
    ...EMPTY_STOCK_FORM,
    variants: [],
    addons: [],
    hsnCode: "",
  });
  // Stock settings when the edit dialog opened, to send them only if changed
  // (so an order accepted meanwhile is not overwritten).
  const [initialStock, setInitialStock] = useState(EMPTY_STOCK_FORM);

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return toast.error("Enter a category name");
    try {
      await createCategory({
        restaurantId,
        name: newCategoryName,
        order: categories.length,
        imageStorageId: newCategoryImage,
      });
      toast.success("Category created");
      setIsCategoryDialogOpen(false);
      setNewCategoryName("");
      setNewCategoryImage(undefined);
    } catch (e) {
      toast.error(convexErrorText(e, "Failed to create category"));
    }
  };

  const handleItemSubmit = async () => {
    const price = parseFloat(itemForm.price);
    if (isNaN(price)) return toast.error("Invalid price");
    if (!itemForm.categoryId) return toast.error("Please select a category");

    const stockQty = Number(itemForm.stockQty || 0);
    const dailyStock = Number(itemForm.dailyStock || 0);
    if (itemForm.stockLimited) {
      if (!Number.isInteger(stockQty) || stockQty < 0) return toast.error("Enter how many are in stock (0 or more)");
      if (itemForm.refillDaily && (!Number.isInteger(dailyStock) || dailyStock < 0)) {
        return toast.error("Enter the daily stock (0 or more)");
      }
    }
    const stockChanged =
      itemForm.stockLimited !== initialStock.stockLimited ||
      (itemForm.stockLimited &&
        (itemForm.stockQty !== initialStock.stockQty ||
          itemForm.refillDaily !== initialStock.refillDaily ||
          itemForm.dailyStock !== initialStock.dailyStock));
    const variants = optionsFromRows(itemForm.variants, "variant");
    if (variants.error) return toast.error(variants.error);
    if (variants.options.length === 1) return toast.error("Add at least two variants (like Half and Full), or remove it");
    const addons = optionsFromRows(itemForm.addons, "add-on");
    if (addons.error) return toast.error(addons.error);
    const optionArgs = hasItemOptions ? { variants: variants.options, addons: addons.options } : {};

    const stockArgs = !hasStock || (editingItem && !stockChanged)
      ? {}
      : {
          stockLimited: itemForm.stockLimited,
          stockQty: itemForm.stockLimited ? stockQty : undefined,
          dailyStock: itemForm.stockLimited && itemForm.refillDaily ? dailyStock : null,
        };

    try {
      if (editingItem) {
        await updateItem({
          itemId: editingItem._id,
          restaurantId,
          name: itemForm.name,
          description: itemForm.description,
          price,
          type: itemForm.type,
          isAvailable: itemForm.isAvailable,
          imageUrl: itemForm.imageUrl,
          imageStorageId: itemForm.imageStorageId,
          ...stockArgs,
          ...optionArgs,
          ...(hasGst && { hsnCode: itemForm.hsnCode }),
        });
        toast.success("Item updated");
      } else {
        await createItem({
          restaurantId,
          categoryId: itemForm.categoryId as Id<"menuCategories">,
          name: itemForm.name,
          description: itemForm.description,
          price,
          type: itemForm.type,
          isAvailable: itemForm.isAvailable,
          imageUrl: itemForm.imageUrl,
          imageStorageId: itemForm.imageStorageId,
          ...stockArgs,
          ...optionArgs,
          ...(hasGst && itemForm.hsnCode.trim() && { hsnCode: itemForm.hsnCode }),
        });
        toast.success("Item created");
      }
      setIsItemDialogOpen(false);
      resetItemForm();
    } catch (e) {
      toast.error(convexErrorText(e, "Failed to save item"));
    }
  };

  const resetItemForm = () => {
    setEditingItem(null);
    setItemForm({
      name: "",
      description: "",
      price: "",
      categoryId: "",
      type: "veg",
      isAvailable: true,
      imageUrl: "",
      imageStorageId: undefined,
      ...EMPTY_STOCK_FORM,
      variants: [],
      addons: [],
      hsnCode: "",
    });
    setInitialStock(EMPTY_STOCK_FORM);
  };

  const openEditItem = (item: any) => {
    setEditingItem(item);
    const stock = {
      stockLimited: !!item.stockLimited,
      stockQty: item.stockLimited ? String(item.stockLeft ?? 0) : "",
      refillDaily: item.dailyStock !== undefined,
      dailyStock: item.dailyStock !== undefined ? String(item.dailyStock) : "",
    };
    setInitialStock(stock);
    setItemForm({
      ...stock,
      name: item.name,
      description: item.description,
      price: item.price.toString(),
      categoryId: item.categoryId,
      type: item.type,
      isAvailable: item.isAvailable,
      imageUrl: item.imageUrl || "",
      imageStorageId: item.imageStorageId,
      variants: optionRowsOf(item.variants),
      addons: optionRowsOf(item.addons),
      hsnCode: item.hsnCode || "",
    });
    setIsItemDialogOpen(true);
  };

  const handleDeleteItem = async (itemId: Id<"menuItems">) => {
    if (confirm("Are you sure?")) {
      await deleteItem({ restaurantId, itemId });
      toast.success("Item deleted");
    }
  };

  const handleToggleAvailability = async (
    itemId: Id<"menuItems">,
    itemName: string,
    isAvailable: boolean
  ) => {
    setTogglingItemIds((prev) => ({ ...prev, [itemId]: true }));
    try {
      await setItemAvailability({ restaurantId, itemId, isAvailable });
      toast.success(
        isAvailable
          ? `${itemName} marked as available`
          : `${itemName} marked as out of stock`
      );
    } catch {
      toast.error("Failed to update item status");
    } finally {
      setTogglingItemIds((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
        <div className="flex items-center gap-3">
          <BackButton href={`/manage/${restaurantId}/settings`} />
          <h1 className="text-3xl font-bold tracking-tight">Menu</h1>
          <Dialog open={isCategoryManageOpen} onOpenChange={setIsCategoryManageOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <Edit className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Manage Categories</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 py-4">
                {categories.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No categories yet</p>
                ) : (
                  categories.map((category) => (
                    <div key={category._id} className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                      {editingCategory?.id === category._id ? (
                        <div className="w-full space-y-3 p-1">
                          <ImageUploadInput
                            restaurantId={restaurantId}
                            initialPreviewUrl={editingCategory.imageUrl}
                            onUploadComplete={(storageId) =>
                              setEditingCategory((prev) => (prev ? { ...prev, imageStorageId: storageId } : prev))
                            }
                            onRemove={() =>
                              setEditingCategory((prev) => (prev ? { ...prev, imageStorageId: null, imageUrl: undefined } : prev))
                            }
                          />
                          <Input
                            value={editingCategory.name}
                            onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                            className="h-9"
                            aria-label="Category name"
                            autoFocus
                          />
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="ghost" onClick={() => setEditingCategory(null)}>
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              onClick={async () => {
                                try {
                                  await updateCategory({
                                    restaurantId,
                                    categoryId: editingCategory.id,
                                    name: editingCategory.name,
                                    imageStorageId: editingCategory.imageStorageId,
                                  });
                                  toast.success("Category updated");
                                  setEditingCategory(null);
                                } catch (e) {
                                  toast.error(convexErrorText(e, "Failed to update"));
                                }
                              }}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md bg-background">
                            {category.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={category.imageUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <ImageIcon className="absolute inset-0 m-auto h-4 w-4 text-muted-foreground/50" />
                            )}
                          </div>
                          <span className="flex-1 text-sm font-medium">{category.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {items.filter(i => i.categoryId === category._id).length} items
                          </span>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() =>
                              setEditingCategory({ id: category._id, name: category.name, imageUrl: category.imageUrl })
                            }
                            aria-label={`Edit ${category.name}`}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                            onClick={async () => {
                              const itemCount = items.filter(i => i.categoryId === category._id).length;
                              const msg = itemCount > 0
                                ? `Delete "${category.name}" and its ${itemCount} item(s)?`
                                : `Delete "${category.name}"?`;
                              if (confirm(msg)) {
                                try {
                                  await deleteCategory({ restaurantId, categoryId: category._id });
                                  toast.success("Category deleted");
                                } catch {
                                  toast.error("Failed to delete");
                                }
                              }
                            }}
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCategoryManageOpen(false)}>Close</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <div className="grid grid-cols-2 gap-2 w-full lg:flex lg:w-auto">
          {hasOffers && (
            <Button variant="outline" className="w-full lg:w-auto rounded-full col-span-2 lg:col-span-1" asChild>
              <Link href={`/manage/${restaurantId}/offers`}>
                <Tag className="mr-2 h-4 w-4" /> Offers &amp; Combos
              </Link>
            </Button>
          )}
          <Dialog
            open={isCategoryDialogOpen}
            onOpenChange={(open) => {
              setIsCategoryDialogOpen(open);
              if (!open) {
                setNewCategoryName("");
                setNewCategoryImage(undefined);
              }
            }}
          >
            <DialogTrigger asChild>
              <Button variant="outline" className="w-full lg:w-auto rounded-full"><Plus className="mr-2 h-4 w-4" /> Add Category</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New Category</DialogTitle>
              </DialogHeader>
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label>
                    Image <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <ImageUploadInput
                    key={isCategoryDialogOpen ? "open" : "closed"}
                    restaurantId={restaurantId}
                    onUploadComplete={(storageId) => setNewCategoryImage(storageId)}
                    onRemove={() => setNewCategoryImage(undefined)}
                  />
                  <p className="text-xs text-muted-foreground">Shown on the category bar of your customer menu.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-category-name">Name</Label>
                  <Input
                    id="new-category-name"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreateCategory()}
                    placeholder="Starters"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  onClick={handleCreateCategory}
                  disabled={!newCategoryName.trim()}
                  className="w-full bg-orange-500 text-white hover:bg-orange-600"
                >
                  Create
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isItemDialogOpen} onOpenChange={(open) => {
            setIsItemDialogOpen(open);
            if (!open) resetItemForm();
          }}>
            <DialogTrigger asChild>
              <Button className="w-full lg:w-auto rounded-full bg-black dark:bg-white text-white dark:text-black hover:opacity-90 transition"><Plus className="mr-2 h-4 w-4" /> Add Item</Button>
            </DialogTrigger>
            <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-[560px]">
              <DialogHeader className="border-b px-6 py-4">
                <DialogTitle>{editingItem ? "Edit Item" : "Add New Item"}</DialogTitle>
                <DialogDescription className="sr-only">
                  {editingItem ? "Make changes to your menu item here." : "Add a new item to your menu."}
                </DialogDescription>
              </DialogHeader>

              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                {/* Photo */}
                <section className="space-y-2">
                  <Label>Photo</Label>
                  <ImageUploadInput
                    restaurantId={restaurantId}
                    initialPreviewUrl={itemForm.imageUrl}
                    onUploadComplete={(storageId, url) => {
                      setItemForm(prev => ({ ...prev, imageStorageId: storageId, imageUrl: url }));
                    }}
                    onRemove={() => {
                      setItemForm(prev => ({ ...prev, imageStorageId: undefined, imageUrl: "" }));
                    }}
                  />
                </section>

                {/* Details */}
                <section className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="item-name">Name</Label>
                    <Input
                      id="item-name"
                      value={itemForm.name}
                      onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                      placeholder="Paneer Tikka"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Category</Label>
                      <Select
                        value={itemForm.categoryId}
                        onValueChange={(value) => setItemForm({ ...itemForm, categoryId: value })}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories.map(c => (
                            <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="item-price">
                        Price
                        {hasItemOptions && itemForm.variants.length > 0 && (
                          <span className="font-normal text-muted-foreground"> (variants set their own)</span>
                        )}
                      </Label>
                      <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">₹</span>
                        <Input
                          id="item-price"
                          type="number"
                          inputMode="decimal"
                          value={itemForm.price}
                          onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                          className="pl-7"
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Type</Label>
                    <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-2">
                      {(["veg", "non-veg"] as const).map((type) => (
                        <button
                          key={type}
                          type="button"
                          role="radio"
                          aria-checked={itemForm.type === type}
                          onClick={() => setItemForm({ ...itemForm, type })}
                          className={`flex h-10 items-center justify-center gap-2 rounded-md border text-sm font-medium transition-colors ${
                            itemForm.type === type
                              ? type === "veg"
                                ? "border-green-600 bg-green-50 text-green-800 dark:bg-green-500/10 dark:text-green-300"
                                : "border-red-600 bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-300"
                              : "border-input text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          <DietIndicator type={type} />
                          {type === "veg" ? "Veg" : "Non-veg"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="item-description">Description</Label>
                    <textarea
                      id="item-description"
                      value={itemForm.description}
                      onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                      placeholder="A short line customers see under the name"
                      rows={3}
                      className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 w-full resize-none rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none transition-[color,box-shadow] focus-visible:ring-[3px] md:text-sm"
                    />
                  </div>

                  {hasGst && (
                    <div className="space-y-2">
                      <Label htmlFor="item-hsn">HSN code (optional)</Label>
                      <Input
                        id="item-hsn"
                        value={itemForm.hsnCode}
                        onChange={(e) => setItemForm({ ...itemForm, hsnCode: e.target.value })}
                        placeholder="e.g. 2106 for packaged food"
                        inputMode="numeric"
                        maxLength={10}
                      />
                      <p className="text-xs text-muted-foreground">
                        Printed on GST invoices. Leave empty for dishes served here: they use the restaurant SAC code.
                      </p>
                    </div>
                  )}
                </section>

                {hasItemOptions && (
                  <ItemOptionsEditor
                    variants={itemForm.variants}
                    addons={itemForm.addons}
                    onVariantsChange={(variants) => setItemForm((f) => ({ ...f, variants }))}
                    onAddonsChange={(addons) => setItemForm((f) => ({ ...f, addons }))}
                  />
                )}

                {/* Availability & stock */}
                <section className="space-y-2">
                  <Label>Availability{hasStock ? " & stock" : ""}</Label>
                  <div className="divide-y rounded-lg border">
                    <div className="flex items-center justify-between gap-3 p-4">
                      <label htmlFor="item-available" className="min-w-0">
                        <span className="block text-sm font-medium">{itemForm.isAvailable ? "Available" : "Out of stock"}</span>
                        <span className="block text-xs text-muted-foreground">
                          {itemForm.isAvailable ? "Shown to customers" : "Hidden from customers for now"}
                        </span>
                      </label>
                      <Switch
                        id="item-available"
                        checked={itemForm.isAvailable}
                        onCheckedChange={(c) => setItemForm({ ...itemForm, isAvailable: c })}
                        className="data-[state=checked]:bg-green-500"
                      />
                    </div>

                    {hasStock && (
                      <div className="space-y-4 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <label htmlFor="item-stock-limited" className="min-w-0">
                            <span className="block text-sm font-medium">
                              {itemForm.stockLimited ? "Limited stock" : "Unlimited stock"}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {itemForm.stockLimited
                                ? "Goes down as orders are accepted; sold out at 0"
                                : "Turn on to track how many are left"}
                            </span>
                          </label>
                          <Switch
                            id="item-stock-limited"
                            checked={itemForm.stockLimited}
                            onCheckedChange={(c) => setItemForm({ ...itemForm, stockLimited: c })}
                            className="data-[state=checked]:bg-orange-500"
                          />
                        </div>

                        {itemForm.stockLimited && (
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                              <Label htmlFor="item-stock-qty" className="text-xs text-muted-foreground">In stock now</Label>
                              <Input
                                id="item-stock-qty"
                                type="number"
                                inputMode="numeric"
                                min={0}
                                step={1}
                                value={itemForm.stockQty}
                                onChange={(e) => setItemForm({ ...itemForm, stockQty: e.target.value })}
                                placeholder="e.g. 20"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Checkbox
                                  checked={itemForm.refillDaily}
                                  onCheckedChange={(c) =>
                                    setItemForm({
                                      ...itemForm,
                                      refillDaily: c === true,
                                      dailyStock: itemForm.dailyStock || itemForm.stockQty,
                                    })
                                  }
                                />
                                Refill every day to
                              </label>
                              <Input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                step={1}
                                aria-label="Daily stock"
                                disabled={!itemForm.refillDaily}
                                value={itemForm.dailyStock}
                                onChange={(e) => setItemForm({ ...itemForm, dailyStock: e.target.value })}
                                placeholder="Daily stock"
                              />
                            </div>
                            <p className="text-xs text-muted-foreground sm:col-span-2">
                              {itemForm.refillDaily
                                ? "Each morning the stock goes back to the daily number, even if it sold out."
                                : "Once sold out, it stays off the menu until you update the stock."}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>
              </div>

              <DialogFooter className="flex-row gap-2 border-t px-6 py-4">
                <Button variant="outline" className="flex-1" onClick={() => setIsItemDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleItemSubmit} className="flex-1 bg-orange-500 text-white hover:bg-orange-600">
                  {editingItem ? "Save changes" : "Add item"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <div className="w-full lg:w-[250px]">
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category._id} value={category._id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-16 text-center">
              <p className="text-gray-500 dark:text-gray-400">No items found</p>
            </div>
          ) : (
            filteredItems.map((item) => (
              <div key={item._id} className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col h-full p-4">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-lg relative bg-gray-100 dark:bg-white/10 flex items-center justify-center overflow-hidden shrink-0">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          className={`object-cover ${!item.isAvailable ? 'opacity-60' : ''}`}
                          sizes="44px"
                          unoptimized
                        />
                      ) : (
                        <ImageIcon className="h-5 w-5 text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="font-semibold truncate text-lg text-gray-900 dark:text-white">{item.name}</h3>
                      <DietIndicator type={item.type} />
                    </div>
                  </div>
                  <span className="font-bold text-lg text-orange-500 shrink-0">₹{item.price}</span>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mb-3">{item.description}</p>
                {hasItemOptions && ((item.variants?.length ?? 0) > 0 || (item.addons?.length ?? 0) > 0) && (
                  <p className="mb-3 text-xs text-muted-foreground">
                    {[
                      item.variants?.length ? item.variants.map((v) => `${v.name} ₹${v.price}`).join(" · ") : null,
                      item.addons?.length ? `${item.addons.length} add-on${item.addons.length === 1 ? "" : "s"}` : null,
                    ]
                      .filter(Boolean)
                      .join("  |  ")}
                  </p>
                )}
                {hasStock && item.stockLimited && (
                  <p
                    className={`mb-3 w-fit rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      item.soldOut
                        ? "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                        : (item.stockLeft ?? 0) <= LOW_STOCK
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                          : "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300"
                    }`}
                  >
                    {item.soldOut ? "Sold out" : `${item.stockLeft} left`}
                  </p>
                )}
                <div className="mt-auto pt-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => openEditItem(item)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10" onClick={() => handleDeleteItem(item._id)}>
                      <Trash className="h-4 w-4" />
                    </Button>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <span className={`text-xs font-medium ${item.isAvailable ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
                      {item.isAvailable ? 'Available' : 'Out of stock'}
                    </span>
                    <Switch
                      checked={item.isAvailable}
                      disabled={Boolean(togglingItemIds[item._id])}
                      onCheckedChange={(checked) => handleToggleAvailability(item._id, item.name, checked)}
                      aria-label={`Toggle availability for ${item.name}`}
                      className="data-[state=checked]:bg-green-500 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
