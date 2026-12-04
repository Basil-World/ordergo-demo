"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { toast } from "sonner";

interface UseImageUploadProps {
  onUploadComplete?: (storageId: Id<"_storage">, url: string) => void;
  initialPreviewUrl?: string;
  // The shop the image belongs to. Leave out only for a new shop's logo
  // (super admins only).
  restaurantId?: Id<"restaurants">;
}

export function useImageUpload({ onUploadComplete, initialPreviewUrl, restaurantId }: UseImageUploadProps = {}) {
  const generateUploadUrl = useMutation(api.functions.storage.generateUploadUrl);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialPreviewUrl || null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [storageId, setStorageId] = useState<Id<"_storage"> | null>(null);

  // Show a new initial image when the caller passes one (e.g. opening the
  // editor for another item). Adjusted during render, not in an effect.
  const [lastInitialUrl, setLastInitialUrl] = useState(initialPreviewUrl);
  if (initialPreviewUrl !== lastInitialUrl) {
    setLastInitialUrl(initialPreviewUrl);
    if (initialPreviewUrl) setPreviewUrl(initialPreviewUrl);
  }

  const handleThumbnailClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Resizes to at most 1200px and re-encodes as WebP (JPEG where the browser
  // cannot make WebP). Browsers that cannot encode a requested type return a
  // PNG instead of failing, so the result type is checked: an uncompressed
  // PNG of a photo is ~8x larger and made uploads and menus slow.
  const compressImage = async (file: File): Promise<Blob> => {
    const MAX_SIZE = 1200;
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = objectUrl;
      await img.decode();

      const scale = Math.min(1, MAX_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context not available");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const encode = (type: string) =>
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.8));
      const webp = await encode("image/webp");
      if (webp && webp.type === "image/webp") return webp;
      const jpeg = await encode("image/jpeg");
      if (jpeg && jpeg.type === "image/jpeg") return jpeg;
      throw new Error("Compression failed");
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const uploadToConvex = async (file: File) => {
    setIsUploading(true);
    // Show the chosen picture straight away while it uploads.
    const localPreview = URL.createObjectURL(file);
    setPreviewUrl(localPreview);
    try {
        // 1 + 2. Get the upload URL and compress at the same time.
        const [postUrl, compressedBlob] = await Promise.all([
          generateUploadUrl({ restaurantId }),
          compressImage(file),
        ]);

        // 3. POST to Convex
        const result = await fetch(postUrl, {
            method: "POST",
            headers: { "Content-Type": compressedBlob.type },
            body: compressedBlob,
        });

        if (!result.ok) throw new Error("Upload failed");
        
        const { storageId } = await result.json();
        setStorageId(storageId);
        
        onUploadComplete?.(storageId, localPreview);
        toast.success("Image uploaded");

    } catch (error) {
        console.error(error);
        URL.revokeObjectURL(localPreview);
        setPreviewUrl(initialPreviewUrl || null);
        toast.error("Failed to upload image");
    } finally {
        setIsUploading(false);
    }
  };

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        setFileName(file.name);
        await uploadToConvex(file);
      }
    },
    [generateUploadUrl, onUploadComplete, restaurantId]
  );

  const handleRemove = useCallback(() => {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setFileName(null);
    setStorageId(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [previewUrl]);

  return {
    previewUrl,
    fileName,
    fileInputRef,
    handleThumbnailClick,
    handleFileChange,
    handleRemove,
    isUploading,
    storageId
  };
}