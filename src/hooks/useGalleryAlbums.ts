import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  GALLERY_ALBUMS_KEY,
  GalleryAlbum,
  GalleryAlbumPhoto,
  parseGalleryAlbums,
} from "@/lib/galleryAlbums";
import { deleteStorageFile } from "@/utils/storage-helpers";
import { useToast } from "@/hooks/use-toast";

export async function uploadMultipleGalleryFiles(files: File[]): Promise<string[]> {
  const uploadedUrls: string[] = [];
  for (const file of files) {
    const ext = file.name.split(".").pop() || "jpg";
    const filePath = `albums/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("gallery")
      .upload(filePath, file);
    if (uploadError) throw uploadError;

    const { data: publicUrlData } = supabase.storage
      .from("gallery")
      .getPublicUrl(filePath);
    uploadedUrls.push(publicUrlData.publicUrl);
  }
  return uploadedUrls;
}

export function createAlbumPhoto(imageUrl: string, caption?: string): GalleryAlbumPhoto {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    imageUrl,
    caption: caption?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };
}

export function useGalleryAlbums() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["site-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("site_stats").select("*");
      return data || [];
    },
  });

  const albums = useMemo(() => {
    const raw = stats?.find((s) => s.key === GALLERY_ALBUMS_KEY)?.value;
    return parseGalleryAlbums(raw);
  }, [stats]);

  const saveAlbumsMutation = useMutation({
    mutationFn: async (nextAlbums: GalleryAlbum[]) => {
      const { error } = await supabase
        .from("site_stats")
        .upsert(
          { key: GALLERY_ALBUMS_KEY, value: JSON.stringify(nextAlbums) },
          { onConflict: "key" }
        );
      if (error) throw error;
      return nextAlbums;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["site-stats"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to save gallery album",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const getAlbumById = (id?: string | null) =>
    id ? albums.find((a) => a.id === id) : undefined;

  const getAlbumByEventId = (eventId?: string | null) =>
    eventId ? albums.find((a) => a.eventId === eventId) : undefined;

  const getAlbumByNewsId = (newsId?: string | null) =>
    newsId ? albums.find((a) => a.newsId === newsId) : undefined;

  const deleteAlbumWithFiles = async (album: GalleryAlbum) => {
    const nextAlbums = albums.filter((a) => a.id !== album.id);
    await saveAlbumsMutation.mutateAsync(nextAlbums);
    for (const photo of album.photos) {
      await deleteStorageFile(photo.imageUrl, "gallery");
    }
  };

  return {
    albums,
    isLoading,
    getAlbumById,
    getAlbumByEventId,
    getAlbumByNewsId,
    saveAlbums: saveAlbumsMutation.mutateAsync,
    isSaving: saveAlbumsMutation.isPending,
    deleteAlbumWithFiles,
  };
}
