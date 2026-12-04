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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { UnsplashGallery } from "./components/UnsplashGallery";
import { useShopAccess } from "@/hooks/use-shop-role";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
  const hasOffers = useShopAccess(restaurantId)?.features.includes("offers") ?? false;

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
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<{ id: Id<"menuCategories">; name: string } | null>(null);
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
  }>({
    name: "",
    description: "",
    price: "",
    categoryId: "",
    type: "veg",
    isAvailable: true,
    imageUrl: "",
    imageStorageId: undefined,
  });

  const handleCreateCategory = async () => {
    try {
      await createCategory({
        restaurantId,
        name: newCategoryName,
        order: categories.length,
      });
      toast.success("Category created");
      setIsCategoryDialogOpen(false);
      setNewCategoryName("");
    } catch (e) {
      toast.error("Failed to create category");
    }
  };

  const handleItemSubmit = async () => {
    const price = parseFloat(itemForm.price);
    if (isNaN(price)) return toast.error("Invalid price");
    if (!itemForm.categoryId) return toast.error("Please select a category");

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
        });
        toast.success("Item created");
      }
      setIsItemDialogOpen(false);
      resetItemForm();
    } catch (e) {
      toast.error("Failed to save item");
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
    });
  };

  const openEditItem = (item: any) => {
    setEditingItem(item);
    setItemForm({
      name: item.name,
      description: item.description,
      price: item.price.toString(),
      categoryId: item.categoryId,
      type: item.type,
      isAvailable: item.isAvailable,
      imageUrl: item.imageUrl || "",
      imageStorageId: item.imageStorageId,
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
                        <>
                          <Input
                            value={editingCategory.name}
                            onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                            className="flex-1 h-9"
                            autoFocus
                          />
                          <Button
                            size="sm"
                            onClick={async () => {
                              try {
                                await updateCategory({
                                  restaurantId,
                                  categoryId: editingCategory.id,
                                  name: editingCategory.name,
                                });
                                toast.success("Category updated");
                                setEditingCategory(null);
                              } catch {
                                toast.error("Failed to update");
                              }
                            }}
                          >
                            Save
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingCategory(null)}>
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="flex-1 text-sm font-medium">{category.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {items.filter(i => i.categoryId === category._id).length} items
                          </span>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => setEditingCategory({ id: category._id, name: category.name })}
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
          <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="w-full lg:w-auto rounded-full"><Plus className="mr-2 h-4 w-4" /> Add Category</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New Category</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="Starters" />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleCreateCategory}>Create</Button>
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
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingItem ? "Edit Item" : "Add New Item"}</DialogTitle>
                <DialogDescription className="sr-only">
                  {editingItem ? "Make changes to your menu item here." : "Add a new item to your menu."}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-6 py-4">

                {/* Unified Image Input */}
                <div className="space-y-2">
                  <Label>Item Image</Label>
                  <Tabs defaultValue="upload" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="upload">Upload</TabsTrigger>
                      <TabsTrigger value="url">Image URL</TabsTrigger>
                    </TabsList>
                    <TabsContent value="upload" className="pt-4">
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
                    </TabsContent>
                    <TabsContent value="url" className="pt-4">
                      <div className="flex items-center gap-4">
                        <div className="relative flex h-32 w-32 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/50">
                          {itemForm.imageUrl && !itemForm.imageStorageId ? (
                            <Image
                              src={itemForm.imageUrl}
                              alt="Preview"
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          ) : (
                            <ImageIcon className="h-8 w-8 text-muted-foreground/50" />
                          )}
                        </div>
                        <div className="flex-1 space-y-2">
                          <Input
                            value={itemForm.imageUrl}
                            onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value, imageStorageId: undefined })}
                            placeholder="https://images.unsplash.com/..."
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsGalleryOpen(true)}
                            className="w-full"
                          >
                            Image library
                          </Button>
                        </div>
                      </div>
                    </TabsContent>
                  </Tabs>
                </div>

                {/* Category and Type */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2 space-y-2">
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
                    <Label>Type</Label>
                    <Select
                      value={itemForm.type}
                      onValueChange={(value: "veg" | "non-veg") => setItemForm({ ...itemForm, type: value })}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="veg">
                          <div className="flex items-center gap-2">
                            <DietIndicator type="veg" />
                            <span>Veg</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="non-veg">
                          <div className="flex items-center gap-2">
                            <DietIndicator type="non-veg" />
                            <span>Non-Veg</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Name and Price */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2 space-y-2">
                    <Label>Name</Label>
                    <Input value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="Paneer Tikka" />
                  </div>
                  <div className="space-y-2">
                    <Label>Price</Label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-gray-500">₹</span>
                      <Input
                        type="number"
                        value={itemForm.price}
                        onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                        className="pl-7"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label>Description</Label>
                  <textarea
                    value={itemForm.description}
                    onChange={(e) => {
                      setItemForm({ ...itemForm, description: e.target.value });
                      e.target.style.height = 'auto';
                      e.target.style.height = `${e.target.scrollHeight}px`;
                    }}
                    placeholder="Delicious description..."
                    className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-input/30 min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 md:text-sm resize-none max-w-full break-words overflow-hidden flex"
                    rows={1}
                  />
                </div>

                {/* Available Toggle */}
                <div className="flex flex-col gap-2">
                  <Label>Status</Label>
                  <div className="flex items-center justify-between space-x-2 bg-gray-50 dark:bg-white/5 p-4 rounded-lg border border-gray-100 dark:border-white/10 h-fit">
                    <div className="space-y-0.5">
                      <Label className="text-base font-medium text-gray-900 dark:text-gray-100">
                        {itemForm.isAvailable ? 'Available' : 'Out of stock'}
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        {itemForm.isAvailable ? 'Item is visible to customers' : 'Item is marked as out of stock'}
                      </p>
                    </div>
                    <Switch
                      checked={itemForm.isAvailable}
                      onCheckedChange={(c) => setItemForm({ ...itemForm, isAvailable: c })}
                      className="data-[state=checked]:bg-green-500"
                    />
                  </div>
                </div>

              </div>
              <DialogFooter>
                <Button onClick={handleItemSubmit} className="w-full">{editingItem ? "Update Item" : "Create Item"}</Button>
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

      <UnsplashGallery
        open={isGalleryOpen}
        onOpenChange={setIsGalleryOpen}
        onSelect={(url) => {
          console.log("Gallery selected URL:", url);
          setItemForm(prev => ({ ...prev, imageUrl: url, imageStorageId: undefined }));
        }}
      />
    </div>
  );
}
