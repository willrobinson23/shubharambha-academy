import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  createAlbumPhoto,
  uploadMultipleGalleryFiles,
  useGalleryAlbums,
} from "@/hooks/useGalleryAlbums";
import { GalleryAlbum, GalleryAlbumPhoto } from "@/lib/galleryAlbums";
import { deleteStorageFile } from "@/utils/storage-helpers";
import { Check, ImagePlus, Plus, Star, Trash2, UploadCloud, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlbumManagerTarget =
  | { kind: "album"; albumId: string }
  | {
      kind: "event";
      event: {
        id: string;
        title: string;
        description?: string | null;
        event_date: string;
        image_url?: string | null;
      };
    }
  | {
      kind: "news";
      news: {
        id: string;
        title: string;
        description?: string | null;
        news_date: string;
        image_url?: string | null;
      };
    };

interface AlbumPhotoManagerDialogProps {
  target: AlbumManagerTarget | null;
  onClose: () => void;
}

export const AlbumPhotoManagerDialog = ({
  target,
  onClose,
}: AlbumPhotoManagerDialogProps) => {
  const { toast } = useToast();
  const { albums, getAlbumById, getAlbumByEventId, getAlbumByNewsId, saveAlbums, isSaving } =
    useGalleryAlbums();

  const [files, setFiles] = useState<File[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [captionInput, setCaptionInput] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const activeAlbum: GalleryAlbum | undefined = target
    ? target.kind === "album"
      ? getAlbumById(target.albumId)
      : target.kind === "event"
      ? getAlbumByEventId(target.event.id)
      : getAlbumByNewsId(target.news.id)
    : undefined;

  const displayTitle =
    activeAlbum?.title ||
    (target?.kind === "event"
      ? target.event.title
      : target?.kind === "news"
      ? target.news.title
      : "Album");
  const photos = activeAlbum?.photos || [];

  const ensureAndSavePhotos = async (newPhotos: GalleryAlbumPhoto[]) => {
    if (!target) return;

    if (activeAlbum) {
      const updated = albums.map((a) =>
        a.id === activeAlbum.id
          ? {
              ...a,
              coverUrl: a.coverUrl || newPhotos[0]?.imageUrl,
              photos: [...newPhotos, ...a.photos],
            }
          : a
      );
      await saveAlbums(updated);
    } else if (target.kind === "event") {
      const newAlbum: GalleryAlbum = {
        id: crypto.randomUUID ? crypto.randomUUID() : `album-${Date.now()}`,
        title: target.event.title,
        description: target.event.description || undefined,
        eventId: target.event.id,
        coverUrl: newPhotos[0]?.imageUrl || target.event.image_url || undefined,
        date: target.event.event_date,
        photos: newPhotos,
        createdAt: new Date().toISOString(),
      };
      await saveAlbums([newAlbum, ...albums]);
    } else if (target.kind === "news") {
      const newAlbum: GalleryAlbum = {
        id: crypto.randomUUID ? crypto.randomUUID() : `album-${Date.now()}`,
        title: target.news.title,
        description: target.news.description || undefined,
        newsId: target.news.id,
        coverUrl: newPhotos[0]?.imageUrl || target.news.image_url || undefined,
        date: target.news.news_date,
        photos: newPhotos,
        createdAt: new Date().toISOString(),
      };
      await saveAlbums([newAlbum, ...albums]);
    }
  };

  const handleUploadFiles = async () => {
    if (files.length === 0) return;
    setIsUploading(true);
    try {
      const urls = await uploadMultipleGalleryFiles(files);
      const newPhotos = urls.map((url) => createAlbumPhoto(url, captionInput));
      await ensureAndSavePhotos(newPhotos);
      toast({
        title: `Added ${newPhotos.length} photo${newPhotos.length === 1 ? "" : "s"} to "${displayTitle}"!`,
      });
      setFiles([]);
      setCaptionInput("");
    } catch (err: any) {
      toast({
        title: "Failed to upload photos",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    try {
      const photo = createAlbumPhoto(trimmed, captionInput);
      await ensureAndSavePhotos([photo]);
      toast({ title: "Photo added to album!" });
      setUrlInput("");
      setCaptionInput("");
    } catch {
      // handled in hook
    }
  };

  const handleSetCover = async (photoUrl: string) => {
    if (!activeAlbum) return;
    const updated = albums.map((a) =>
      a.id === activeAlbum.id ? { ...a, coverUrl: photoUrl } : a
    );
    await saveAlbums(updated);
    toast({ title: "Album cover updated!" });
  };

  const handleDeletePhoto = async (photo: GalleryAlbumPhoto) => {
    if (!activeAlbum) return;
    const remaining = activeAlbum.photos.filter((p) => p.id !== photo.id);
    const updated = albums.map((a) =>
      a.id === activeAlbum.id
        ? {
            ...a,
            coverUrl:
              a.coverUrl === photo.imageUrl ? remaining[0]?.imageUrl : a.coverUrl,
            photos: remaining,
          }
        : a
    );
    await saveAlbums(updated);
    await deleteStorageFile(photo.imageUrl, "gallery");
    toast({ title: "Photo removed from album" });
  };

  const handleFilesSelected = (selected: FileList | null) => {
    if (!selected) return;
    const imageFiles = Array.from(selected).filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) {
      toast({ title: "Please select valid image files", variant: "destructive" });
      return;
    }
    setFiles((prev) => [...prev, ...imageFiles]);
  };

  return (
    <Dialog
      open={!!target}
      onOpenChange={(open) => {
        if (!open) {
          setFiles([]);
          setUrlInput("");
          setCaptionInput("");
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-xl font-display">
              {displayTitle} — Gallery
            </DialogTitle>
            <Badge variant="secondary">{photos.length} Photos</Badge>
          </div>
          <DialogDescription>
            Upload multiple photos at once or paste image URLs for this individual gallery section.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          {/* Multi-file Dropzone */}
          <div
            className={cn(
              "border-2 border-dashed rounded-xl p-5 text-center transition-colors",
              isDragging
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50"
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
          >
            <div className="flex flex-col items-center gap-1.5">
              <div className="bg-primary/10 text-primary p-2.5 rounded-full">
                <UploadCloud className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold">
                Drag & drop multiple photos here
              </p>
              <Input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                id="album-multi-upload"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = "";
                }}
              />
              <Label htmlFor="album-multi-upload" className="cursor-pointer">
                <span className="text-xs text-primary hover:underline font-medium">
                  Browse multiple images from your device
                </span>
              </Label>
            </div>

            {files.length > 0 && (
              <div className="mt-4 pt-4 border-t text-left space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {files.length} file{files.length === 1 ? "" : "s"} ready to upload
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setFiles([])}
                  >
                    Clear All
                  </Button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-36 overflow-y-auto">
                  {files.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="relative rounded-lg border bg-muted/40 p-1.5 flex items-center gap-2"
                    >
                      <ImagePlus className="h-4 w-4 text-primary shrink-0" />
                      <span className="text-[11px] truncate flex-1">{f.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={captionInput}
                    onChange={(e) => setCaptionInput(e.target.value)}
                    placeholder="Optional caption for uploaded photos..."
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    onClick={handleUploadFiles}
                    disabled={isUploading || isSaving}
                    className="gap-1.5 shrink-0"
                  >
                    <UploadCloud className="h-4 w-4" />
                    {isUploading
                      ? "Uploading..."
                      : `Upload ${files.length} Photo${files.length === 1 ? "" : "s"}`}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Or Add via URL */}
          <form onSubmit={handleAddByUrl} className="flex flex-col sm:flex-row gap-2">
            <Input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Or paste an image URL (https://...)"
              className="flex-1"
            />
            <Button
              type="submit"
              variant="outline"
              disabled={!urlInput.trim() || isSaving}
              className="gap-1.5 shrink-0"
            >
              <Plus className="h-4 w-4" /> Add URL
            </Button>
          </form>

          {/* Existing Album Photos */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Photos in this Gallery
            </h3>
            {photos.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                No photos uploaded for this gallery yet. Upload multiple photos above!
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {photos.map((photo) => {
                  const isCover = activeAlbum?.coverUrl === photo.imageUrl;
                  return (
                    <div
                      key={photo.id}
                      className={cn(
                        "group relative aspect-square rounded-lg overflow-hidden border bg-muted",
                        isCover && "ring-2 ring-primary ring-offset-1"
                      )}
                    >
                      <img
                        src={photo.imageUrl}
                        alt={photo.caption || displayTitle}
                        className="w-full h-full object-cover"
                      />
                      {isCover && (
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center gap-1 shadow">
                          <Check className="h-2.5 w-2.5" /> Cover
                        </span>
                      )}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                        {!isCover && (
                          <Button
                            type="button"
                            size="icon"
                            variant="secondary"
                            className="h-8 w-8"
                            onClick={() => handleSetCover(photo.imageUrl)}
                            title="Set as album cover"
                          >
                            <Star className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="icon"
                          variant="destructive"
                          className="h-8 w-8"
                          disabled={isSaving}
                          onClick={() => handleDeletePhoto(photo)}
                          title="Delete photo"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
