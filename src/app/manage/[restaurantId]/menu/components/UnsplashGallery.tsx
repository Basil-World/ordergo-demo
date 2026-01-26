"use client";

import { useState } from "react";
import { Search, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const INDIAN_FOOD_IMAGES = [
  { id: "1", url: "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?w=400&h=400&fit=crop", alt: "Butter Chicken" },
  { id: "2", url: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=400&h=400&fit=crop", alt: "Dal Makhani" },
  { id: "3", url: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&h=400&fit=crop", alt: "Biryani" },
  { id: "4", url: "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=400&h=400&fit=crop", alt: "Gulab Jamun" },
  { id: "5", url: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=400&h=400&fit=crop", alt: "Kulfi" },
  { id: "6", url: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=400&h=400&fit=crop", alt: "Tandoori Chicken" },
  { id: "7", url: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&h=400&fit=crop", alt: "Samosa" },
  { id: "8", url: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=400&h=400&fit=crop", alt: "Curry" },
  { id: "9", url: "https://images.unsplash.com/photo-1567188040754-5835e0594991?w=400&h=400&fit=crop", alt: "Paneer Tikka" },
  { id: "10", url: "https://images.unsplash.com/photo-1626132647523-66f5bf380027?w=400&h=400&fit=crop", alt: "Dosa" },
  { id: "11", url: "https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?w=400&h=400&fit=crop", alt: "Thali" },
  { id: "12", url: "https://images.unsplash.com/photo-1552590635-27c2c2128abf?w=400&h=400&fit=crop", alt: "Pickle" },
];

interface UnsplashGalleryProps {
  onSelect: (url: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UnsplashGallery({ onSelect, open, onOpenChange }: UnsplashGalleryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);

  const filteredImages = INDIAN_FOOD_IMAGES.filter(img =>
    img.alt.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleConfirmSelection = () => {
    if (selectedUrl) {
      onSelect(selectedUrl);
      onOpenChange(false);
      setSelectedUrl(null);
    }
  };

  const handleImageClick = (url: string) => {
    setSelectedUrl(url);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      onOpenChange(isOpen);
      if (!isOpen) setSelectedUrl(null);
    }}>
      <DialogContent className="max-w-[95vw] sm:max-w-4xl h-[90vh] flex flex-col p-0 gap-0 overflow-hidden text-foreground">
        <DialogHeader className="flex-shrink-0 p-4 border-b bg-background z-10">
          <DialogTitle>Select Image</DialogTitle>
          <div className="relative mt-2">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search food..."
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 min-h-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {filteredImages.map((image) => (
              <div
                key={image.id}
                className={cn(
                  "relative aspect-square cursor-pointer rounded-lg overflow-hidden border-2 transition-all hover:opacity-80",
                  selectedUrl === image.url ? "border-orange-500 ring-2 ring-orange-500/30" : "border-transparent"
                )}
                onClick={() => handleImageClick(image.url)}
              >
                <img
                  src={image.url}
                  alt={image.alt}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                {selectedUrl === image.url && (
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <div className="bg-orange-500 text-white p-2 rounded-full">
                      <Check className="h-5 w-5" />
                    </div>
                  </div>
                )}
                <div className="absolute bottom-0 left-0 right-0 bg-black/70 p-2 text-white text-xs truncate">
                  {image.alt}
                </div>
              </div>
            ))}
          </div>
          {filteredImages.length === 0 && (
            <div className="text-center py-10 text-muted-foreground">
              No images found
            </div>
          )}
        </div>

        <div className="shrink-0 p-4 border-t bg-background z-10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {selectedUrl ? "1 image selected" : "No image selected"}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button
                onClick={handleConfirmSelection}
                disabled={!selectedUrl}
                className="bg-orange-500 hover:bg-orange-600 px-8"
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
