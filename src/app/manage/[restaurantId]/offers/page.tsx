"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { BackButton } from "@/components/back-button";
import { ImageUploadInput } from "@/components/image-upload-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertTriangle,
  Edit,
  Layers,
  Minus,
  Percent,
  Plus,
  Tag,
  Trash,
} from "lucide-react";
import { toast } from "sonner";

type OfferKind = "offer" | "combo";
type DiscountType = "none" | "percent" | "fixed";

type ComboEntry = {
  itemId: Id<"menuItems">;
  quantity: number;
  // Portion (Half/Full) for dishes with variants.
  variant?: string;
};

const sameEntry = (a: ComboEntry, b: { itemId: string; variant?: string }) =>
  a.itemId === b.itemId && (a.variant ?? "") === (b.variant ?? "");

function formatCurrency(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export default function OffersPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });
  const offers = useQuery(api.functions.offers.list, { restaurantId });
  const menuItems = useQuery(api.functions.menu.listItems, { restaurantId });

  const createOffer = useMutation(api.functions.offers.create);
  const updateOffer = useMutation(api.functions.offers.update);
  const setOfferActive = useMutation(api.functions.offers.setActive);
  const removeOffer = useMutation(api.functions.offers.remove);

  const [filterKind, setFilterKind] = useState<"all" | OfferKind>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<Id<"offers"> | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});

  // Form state
  const [kind, setKind] = useState<OfferKind>("combo");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [badgeText, setBadgeText] = useState("");
  const [comboItems, setComboItems] = useState<ComboEntry[]>([]);
  const [selectedAddItemId, setSelectedAddItemId] = useState<string>("");
  const [comboPrice, setComboPrice] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("percent");
  const [discountValue, setDiscountValue] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageStorageId, setImageStorageId] = useState<Id<"_storage"> | undefined>(
    undefined
  );
  const [isActive, setIsActive] = useState(true);

  const currency = restaurant?.currency ?? "INR";
  const format = (n: number) => formatCurrency(n, currency);

  const itemsList = menuItems ?? [];
  const itemById = new Map(itemsList.map((i) => [i._id as string, i]));

  const resetForm = (defaultKind: OfferKind = "combo") => {
    setEditingId(null);
    setKind(defaultKind);
    setTitle("");
    setDescription("");
    setBadgeText("");
    setComboItems([]);
    setSelectedAddItemId("");
    setComboPrice("");
    setDiscountType("percent");
    setDiscountValue("");
    setMinOrderAmount("");
    setImageUrl("");
    setImageStorageId(undefined);
    setIsActive(true);
  };

  const openNewDialog = (initialKind: OfferKind) => {
    resetForm(initialKind);
    setDialogOpen(true);
  };

  const openEditDialog = (offer: NonNullable<typeof offers>[number]) => {
    setEditingId(offer._id);
    setKind(offer.kind);
    setTitle(offer.title);
    setDescription(offer.description ?? "");
    setBadgeText(offer.badgeText ?? "");
    setComboItems(
      (offer.items ?? []).map((entry) => ({
        itemId: entry.itemId,
        quantity: entry.quantity,
        variant: entry.variant,
      }))
    );
    setSelectedAddItemId("");
    setComboPrice(offer.comboPrice !== undefined ? String(offer.comboPrice) : "");
    setDiscountType(offer.discountType ?? "none");
    setDiscountValue(
      offer.discountValue !== undefined ? String(offer.discountValue) : ""
    );
    setMinOrderAmount(
      offer.minOrderAmount !== undefined ? String(offer.minOrderAmount) : ""
    );
    setImageUrl(offer.imageStorageId ? "" : offer.imageUrl ?? "");
    setImageStorageId(offer.imageStorageId);
    setIsActive(offer.isActive);
    setDialogOpen(true);
  };

  const addComboItem = (itemId: string) => {
    if (!itemId) return;
    const typedId = itemId as Id<"menuItems">;
    // A dish with portions starts on its first one; change it on the row.
    const added = { itemId: typedId, variant: itemById.get(itemId)?.variants?.[0]?.name };
    setComboItems((prev) => {
      if (prev.some((i) => sameEntry(i, added))) {
        return prev.map((i) => (sameEntry(i, added) ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { ...added, quantity: 1 }];
    });
    setSelectedAddItemId("");
  };

  const updateComboQty = (index: number, delta: number) => {
    setComboItems((prev) =>
      prev
        .map((entry, i) => (i === index ? { ...entry, quantity: entry.quantity + delta } : entry))
        .filter((entry) => entry.quantity > 0)
    );
  };

  // Switching a row to a portion another row already has merges the two.
  const setComboVariant = (index: number, variant: string) => {
    setComboItems((prev) => {
      const entry = prev[index];
      const twin = prev.findIndex((e, i) => i !== index && sameEntry(e, { itemId: entry.itemId, variant }));
      if (twin === -1) return prev.map((e, i) => (i === index ? { ...e, variant } : e));
      return prev
        .map((e, i) => (i === twin ? { ...e, quantity: e.quantity + entry.quantity } : e))
        .filter((_, i) => i !== index);
    });
  };

  // What one of a combo dish costs on the menu, at its chosen portion.
  const entryPrice = (entry: ComboEntry) => {
    const item = itemById.get(entry.itemId);
    if (!item) return 0;
    return item.variants?.find((v) => v.name === entry.variant)?.price ?? item.price;
  };

  const comboRegularTotal = comboItems.reduce((sum, entry) => sum + entryPrice(entry) * entry.quantity, 0);

  const handleSave = async () => {
    if (saving) return;
    if (title.trim().length < 2) {
      toast.error("Enter a title (at least 2 characters)");
      return;
    }

    let parsedComboPrice: number | undefined;
    if (kind === "combo") {
      if (comboItems.length === 0) {
        toast.error("Add at least one menu item to the combo");
        return;
      }
      parsedComboPrice = parseFloat(comboPrice);
      if (Number.isNaN(parsedComboPrice) || parsedComboPrice < 0) {
        toast.error("Enter a valid combo price");
        return;
      }
    }

    let parsedDiscountValue: number | undefined;
    let parsedMinOrder: number | undefined;
    if (kind === "offer") {
      if (discountType !== "none") {
        parsedDiscountValue = parseFloat(discountValue);
        if (Number.isNaN(parsedDiscountValue) || parsedDiscountValue <= 0) {
          toast.error("Enter a valid discount value");
          return;
        }
        if (discountType === "percent" && parsedDiscountValue > 100) {
          toast.error("Percentage discount cannot exceed 100%");
          return;
        }
      }
      if (minOrderAmount.trim()) {
        parsedMinOrder = parseFloat(minOrderAmount);
        if (Number.isNaN(parsedMinOrder) || parsedMinOrder < 0) {
          toast.error("Enter a valid minimum order amount");
          return;
        }
      }
    }

    setSaving(true);
    try {
      const payload = {
        restaurantId,
        kind,
        title: title.trim(),
        description: description.trim() || undefined,
        badgeText: badgeText.trim() || undefined,
        items: kind === "combo" ? comboItems : undefined,
        comboPrice: kind === "combo" ? parsedComboPrice : undefined,
        discountType: kind === "offer" ? discountType : undefined,
        discountValue: kind === "offer" ? parsedDiscountValue : undefined,
        minOrderAmount: kind === "offer" ? parsedMinOrder : undefined,
        imageUrl: imageStorageId ? undefined : imageUrl.trim() || undefined,
        imageStorageId,
        isActive,
      };

      if (editingId) {
        await updateOffer({ ...payload, offerId: editingId });
        toast.success(`${kind === "combo" ? "Combo" : "Offer"} updated`);
      } else {
        await createOffer(payload);
        toast.success(`${kind === "combo" ? "Combo" : "Offer"} created`);
      }
      setDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error(
        error instanceof ConvexError && typeof error.data === "string"
          ? error.data
          : "Failed to save"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (
    offerId: Id<"offers">,
    offerTitle: string,
    nextActive: boolean
  ) => {
    setTogglingIds((prev) => ({ ...prev, [offerId]: true }));
    try {
      await setOfferActive({ restaurantId, offerId, isActive: nextActive });
      toast.success(
        nextActive
          ? `"${offerTitle}" is now live in customer view`
          : `"${offerTitle}" paused`
      );
    } catch {
      toast.error("Failed to update status");
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[offerId];
        return next;
      });
    }
  };

  const handleDelete = async (offerId: Id<"offers">, offerTitle: string) => {
    if (!confirm(`Delete "${offerTitle}"?`)) return;
    try {
      await removeOffer({ restaurantId, offerId });
      toast.success("Deleted");
    } catch {
      toast.error("Failed to delete");
    }
  };

  const visibleOffers = (offers ?? []).filter((o) =>
    filterKind === "all" ? true : o.kind === filterKind
  );

  const previewUrlForEdit =
    editingId && imageStorageId
      ? offers?.find((o) => o._id === editingId)?.imageUrl
      : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
        <div className="flex items-center gap-3">
          <BackButton href={`/manage/${restaurantId}/settings`} />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Offers & Combos</h1>
            <p className="text-sm text-muted-foreground">
              Active offers and combos appear in the top bar of the customer QR menu.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 w-full lg:flex lg:w-auto">
          <Button
            variant="outline"
            className="rounded-full"
            onClick={() => openNewDialog("offer")}
          >
            <Percent className="mr-2 h-4 w-4" />
            Add Offer
          </Button>
          <Button
            className="rounded-full bg-black dark:bg-white text-white dark:text-black hover:opacity-90 transition"
            onClick={() => openNewDialog("combo")}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Combo
          </Button>
        </div>
      </div>

      <Tabs
        value={filterKind}
        onValueChange={(v) => setFilterKind(v as "all" | OfferKind)}
      >
        <TabsList>
          <TabsTrigger value="all">All ({offers?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="offer">
            Offers ({(offers ?? []).filter((o) => o.kind === "offer").length})
          </TabsTrigger>
          <TabsTrigger value="combo">
            Combos ({(offers ?? []).filter((o) => o.kind === "combo").length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {offers === undefined ? (
        <div className="flex items-center justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : visibleOffers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16 text-center px-4">
          <Tag className="h-10 w-10 text-muted-foreground mb-3" />
          <p className="font-medium">No offers or combos yet</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            Create an offer or meal combo to highlight it at the top of your customer QR menu.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleOffers.map((offer) => {
            const isCombo = offer.kind === "combo";
            const offerHighlight =
              offer.badgeText ||
              (isCombo
                ? "COMBO"
                : offer.discountType === "percent" && offer.discountValue
                  ? `${offer.discountValue}% OFF`
                  : offer.discountType === "fixed" && offer.discountValue
                    ? `${format(offer.discountValue)} OFF`
                    : "OFFER");

            return (
              <div
                key={offer._id}
                className="bg-white/70 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-4 shadow-sm flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-12 w-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center overflow-hidden shrink-0">
                      {offer.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={offer.imageUrl}
                          alt={offer.title}
                          className="h-full w-full object-cover"
                        />
                      ) : isCombo ? (
                        <Layers className="h-5 w-5 text-orange-500" />
                      ) : (
                        <Tag className="h-5 w-5 text-orange-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge
                          variant={isCombo ? "default" : "secondary"}
                          className="text-[10px] uppercase tracking-wider"
                        >
                          {offerHighlight}
                        </Badge>
                        {!isCombo && offer.minOrderAmount ? (
                          <span className="text-[11px] text-muted-foreground">
                            Min {format(offer.minOrderAmount)}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="font-semibold truncate mt-1">{offer.title}</h3>
                    </div>
                  </div>

                  {isCombo && offer.comboPrice !== undefined && (
                    <div className="text-right shrink-0">
                      <p className="font-bold text-orange-500">
                        {format(offer.comboPrice)}
                      </p>
                      {offer.originalPrice > offer.comboPrice && (
                        <p className="text-xs text-muted-foreground line-through">
                          {format(offer.originalPrice)}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {offer.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {offer.description}
                  </p>
                )}

                {isCombo && offer.comboItems.length > 0 && (
                  <div className="rounded-xl bg-muted/50 px-3 py-2 text-xs space-y-1">
                    <p className="font-medium text-muted-foreground">Includes:</p>
                    <p className="text-foreground">
                      {offer.comboItems
                        .map((i) => `${i.quantity}× ${i.name}`)
                        .join(", ")}
                    </p>
                    {!offer.allItemsAvailable && (
                      <p className="flex items-center gap-1 text-amber-600 dark:text-amber-400 pt-0.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        One or more items are currently out of stock
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-full"
                      onClick={() => openEditDialog(offer)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-full text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                      onClick={() => handleDelete(offer._id, offer.title)}
                    >
                      <Trash className="h-4 w-4" />
                    </Button>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <span
                      className={`text-xs font-medium ${
                        offer.isActive
                          ? "text-green-600 dark:text-green-400"
                          : "text-muted-foreground"
                      }`}
                    >
                      {offer.isActive ? "Active" : "Paused"}
                    </span>
                    <Switch
                      checked={offer.isActive}
                      disabled={Boolean(togglingIds[offer._id])}
                      onCheckedChange={(checked) =>
                        handleToggleActive(offer._id, offer.title, checked)
                      }
                      className="data-[state=checked]:bg-green-500 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId
                ? `Edit ${kind === "combo" ? "Combo" : "Offer"}`
                : `Create ${kind === "combo" ? "Combo" : "Offer"}`}
            </DialogTitle>
            <DialogDescription>
              Active offers and combos show in the top bar of the customer QR view.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={kind === "offer" ? "default" : "outline"}
                onClick={() => setKind("offer")}
              >
                <Percent className="mr-2 h-4 w-4" />
                Offer
              </Button>
              <Button
                type="button"
                variant={kind === "combo" ? "default" : "outline"}
                onClick={() => setKind("combo")}
              >
                <Layers className="mr-2 h-4 w-4" />
                Combo
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Title</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    kind === "combo" ? "Tikka & Lassi Combo" : "Happy Hour 20% Off"
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Badge (optional)</Label>
                <Input
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  placeholder={kind === "combo" ? "SAVE ₹40" : "20% OFF"}
                  maxLength={20}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Description (optional)</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  kind === "combo"
                    ? "Includes Paneer Tikka and chilled Mango Lassi"
                    : "Valid on all dine-in orders today"
                }
              />
            </div>

            {kind === "combo" ? (
              <div className="space-y-3 rounded-xl border p-3 bg-muted/20">
                <div className="space-y-1.5">
                  <Label>Combo Items</Label>
                  <Select
                    value={selectedAddItemId}
                    onValueChange={addComboItem}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Add a menu item to this combo..." />
                    </SelectTrigger>
                    <SelectContent>
                      {itemsList.map((item) => (
                        <SelectItem key={item._id} value={item._id}>
                          {item.name} ({format(item.price)})
                          {!item.isAvailable ? " — Out of stock" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {comboItems.length > 0 && (
                  <div className="space-y-2">
                    {comboItems.map((entry, index) => {
                      const item = itemById.get(entry.itemId);
                      const variants = item?.variants ?? [];
                      return (
                        <div
                          key={`${entry.itemId}|${entry.variant ?? ""}`}
                          className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-sm"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="font-medium truncate">
                              {item?.name ?? "Unknown item"}
                            </p>
                            {variants.length > 0 && (
                              <Select
                                value={entry.variant ?? ""}
                                onValueChange={(v) => setComboVariant(index, v)}
                              >
                                <SelectTrigger className="h-7 w-full max-w-[200px] text-xs" aria-label={`Portion of ${item?.name}`}>
                                  <SelectValue placeholder="Choose portion" />
                                </SelectTrigger>
                                <SelectContent>
                                  {variants.map((v) => (
                                    <SelectItem key={v.name} value={v.name}>
                                      {v.name} ({format(v.price)})
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                            {item && (
                              <p className="text-xs text-muted-foreground">
                                {format(entryPrice(entry))} each
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => updateComboQty(index, -1)}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </Button>
                            <span className="w-6 text-center font-medium tabular-nums">
                              {entry.quantity}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => updateComboQty(index, 1)}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    <p className="text-xs text-muted-foreground text-right">
                      Regular items total: {format(comboRegularTotal)}
                    </p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label>Combo Price ({currency})</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={comboPrice}
                    onChange={(e) => setComboPrice(e.target.value)}
                    placeholder="350"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border p-3 bg-muted/20">
                <div className="space-y-1.5">
                  <Label>Discount Type</Label>
                  <Select
                    value={discountType}
                    onValueChange={(v) => setDiscountType(v as DiscountType)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percentage (% off order)</SelectItem>
                      <SelectItem value="fixed">Fixed amount off order</SelectItem>
                      <SelectItem value="none">Banner only (no auto-discount)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {discountType !== "none" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>
                        {discountType === "percent"
                          ? "Discount (%)"
                          : `Discount (${currency})`}
                      </Label>
                      <Input
                        type="number"
                        min="1"
                        max={discountType === "percent" ? "100" : undefined}
                        step="0.01"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        placeholder={discountType === "percent" ? "20" : "50"}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min Order (optional)</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={minOrderAmount}
                        onChange={(e) => setMinOrderAmount(e.target.value)}
                        placeholder="300"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Banner Image (optional)</Label>
              <ImageUploadInput
                restaurantId={restaurantId}
                initialPreviewUrl={previewUrlForEdit}
                onUploadComplete={(storageId) => {
                  setImageStorageId(storageId);
                  setImageUrl("");
                }}
                onRemove={() => {
                  setImageStorageId(undefined);
                  setImageUrl("");
                }}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <p className="text-sm font-medium">Show in customer top bar</p>
                <p className="text-xs text-muted-foreground">
                  Customers scanning table QR codes will see this immediately.
                </p>
              </div>
              <Switch
                checked={isActive}
                onCheckedChange={setIsActive}
                className="data-[state=checked]:bg-green-500"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
