import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { deleteStorageFile } from "@/utils/storage-helpers";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  Trash2,
  ImagePlus,
  UploadCloud,
  X,
  Pencil,
  Plus,
  FolderPlus,
  Images,
  Calendar,
  Newspaper,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  uploadMultipleGalleryFiles,
  useGalleryAlbums,
} from "@/hooks/useGalleryAlbums";
import { GalleryAlbum, getAlbumCover } from "@/lib/galleryAlbums";
import {
  AlbumPhotoManagerDialog,
  type AlbumManagerTarget,
} from "@/components/admin/AlbumPhotoManagerDialog";

type AlbumForm = {
  title: string;
  description: string;
  date: string;
  linkRef: string;
};

const EMPTY_ALBUM_FORM: AlbumForm = {
  title: "",
  description: "",
  date: "",
  linkRef: "none",
};

const AdminGallery = () => {
  const { toast } = useToast();
  const qc = useQueryClient();

  // General gallery state (supports single or multiple upload)
  const [editId, setEditId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Individual Albums state
  const { albums, isLoading: albumsLoading, saveAlbums, deleteAlbumWithFiles, isSaving } =
    useGalleryAlbums();
  const [albumDialogOpen, setAlbumDialogOpen] = useState(false);
  const [editAlbumId, setEditAlbumId] = useState<string | null>(null);
  const [albumForm, setAlbumForm] = useState<AlbumForm>(EMPTY_ALBUM_FORM);
  const [managerTarget, setManagerTarget] = useState<AlbumManagerTarget | null>(null);

  const { data: events } = useQuery({
    queryKey: ["admin-events"],
    queryFn: async () => {
      const { data } = await supabase
        .from("events")
        .select("*")
        .order("event_date", { ascending: false });
      return data || [];
    },
  });

  const { data: newsItems } = useQuery({
    queryKey: ["admin-news"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("news")
        .select("*")
        .order("news_date", { ascending: false });
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const { data: images, isLoading } = useQuery({
    queryKey: ["admin-gallery"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gallery_images")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFiles = Array.from(e.dataTransfer.files || []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (droppedFiles.length > 0) {
      setFiles((prev) => (editId ? [droppedFiles[0]] : [...prev, ...droppedFiles]));
      setImageUrl("");
    } else {
      toast({ title: "Please drop valid image file(s)", variant: "destructive" });
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      setIsUploading(true);

      if (editId) {
        let finalImageUrl = imageUrl;
        if (files[0]) {
          const urls = await uploadMultipleGalleryFiles([files[0]]);
          finalImageUrl = urls[0];
        }
        const { error } = await supabase
          .from("gallery_images")
          .update({ image_url: finalImageUrl, caption })
          .eq("id", editId);
        if (error) throw error;
        return 1;
      }

      if (files.length > 0) {
        const urls = await uploadMultipleGalleryFiles(files);
        const rows = urls.map((url) => ({ image_url: url, caption }));
        const { error } = await supabase.from("gallery_images").insert(rows);
        if (error) throw error;
        return rows.length;
      }

      const { error } = await supabase
        .from("gallery_images")
        .insert([{ image_url: imageUrl, caption }]);
      if (error) throw error;
      return 1;
    },
    onSuccess: (count) => {
      qc.invalidateQueries({ queryKey: ["admin-gallery"] });
      toast({
        title: editId
          ? "Image updated!"
          : `Added ${count} image${count === 1 ? "" : "s"} to gallery!`,
      });
      resetForm();
      setDialogOpen(false);
      setIsUploading(false);
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
      setIsUploading(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: any) => {
      const { error } = await supabase.from("gallery_images").delete().eq("id", item.id);
      if (error) throw error;
      await deleteStorageFile(item.image_url, "gallery");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-gallery"] });
      toast({ title: "Image removed from gallery!" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to delete image", description: err.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setImageUrl("");
    setCaption("");
    setFiles([]);
    setEditId(null);
  };

  const handleOpenEdit = (img: any) => {
    setEditId(img.id);
    setImageUrl(img.image_url);
    setCaption(img.caption || "");
    setFiles([]);
    setDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim() && files.length === 0) {
      toast({
        title: "Image missing",
        description: "Please provide an image URL or upload file(s).",
        variant: "destructive",
      });
      return;
    }
    saveMutation.mutate();
  };

  const resetAlbumForm = () => {
    setEditAlbumId(null);
    setAlbumForm(EMPTY_ALBUM_FORM);
  };

  const handleOpenEditAlbum = (album: GalleryAlbum) => {
    setEditAlbumId(album.id);
    const linkRef = album.eventId
      ? `event:${album.eventId}`
      : album.newsId
      ? `news:${album.newsId}`
      : "none";
    setAlbumForm({
      title: album.title,
      description: album.description || "",
      date: album.date || "",
      linkRef,
    });
    setAlbumDialogOpen(true);
  };

  const handleSelectLinkedItem = (linkRef: string) => {
    if (linkRef === "none") {
      setAlbumForm((prev) => ({ ...prev, linkRef: "none" }));
      return;
    }
    if (linkRef.startsWith("event:")) {
      const id = linkRef.slice("event:".length);
      const ev = events?.find((e) => e.id === id);
      setAlbumForm((prev) => ({
        ...prev,
        linkRef,
        title: prev.title.trim() ? prev.title : ev?.title || "",
        description: prev.description.trim() ? prev.description : ev?.description || "",
        date: prev.date || ev?.event_date || "",
      }));
    } else if (linkRef.startsWith("news:")) {
      const id = linkRef.slice("news:".length);
      const item = newsItems?.find((n) => n.id === id);
      setAlbumForm((prev) => ({
        ...prev,
        linkRef,
        title: prev.title.trim() ? prev.title : item?.title || "",
        description: prev.description.trim() ? prev.description : item?.description || "",
        date: prev.date || item?.news_date || "",
      }));
    }
  };

  const handleSaveAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = albumForm.title.trim();
    if (!title) {
      toast({ title: "Album title is required", variant: "destructive" });
      return;
    }

    const linkedEventId = albumForm.linkRef.startsWith("event:")
      ? albumForm.linkRef.slice("event:".length)
      : undefined;
    const linkedNewsId = albumForm.linkRef.startsWith("news:")
      ? albumForm.linkRef.slice("news:".length)
      : undefined;

    if (editAlbumId) {
      const updated = albums.map((a) =>
        a.id === editAlbumId
          ? {
              ...a,
              title,
              description: albumForm.description.trim() || undefined,
              date: albumForm.date || undefined,
              eventId: linkedEventId,
              newsId: linkedNewsId,
            }
          : a
      );
      await saveAlbums(updated);
      toast({ title: "Gallery album updated!" });
      setAlbumDialogOpen(false);
      resetAlbumForm();
    } else {
      const newAlbum: GalleryAlbum = {
        id: crypto.randomUUID ? crypto.randomUUID() : `album-${Date.now()}`,
        title,
        description: albumForm.description.trim() || undefined,
        date: albumForm.date || undefined,
        eventId: linkedEventId,
        newsId: linkedNewsId,
        photos: [],
        createdAt: new Date().toISOString(),
      };
      await saveAlbums([newAlbum, ...albums]);
      toast({ title: "Gallery album created! Now upload photos to it." });
      setAlbumDialogOpen(false);
      resetAlbumForm();
      setManagerTarget({ kind: "album", albumId: newAlbum.id });
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold">Manage Gallery</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Create individual event/program gallery sections with multiple photos, or add general school photos.
            </p>
          </div>
        </div>

        <Tabs defaultValue="albums">
          <TabsList className="mb-4">
            <TabsTrigger value="albums" className="gap-1.5">
              <Images className="h-4 w-4" /> Individual Galleries ({albums.length})
            </TabsTrigger>
            <TabsTrigger value="general" className="gap-1.5">
              <ImagePlus className="h-4 w-4" /> General Photos ({images?.length || 0})
            </TabsTrigger>
          </TabsList>

          {/* Individual Galleries / Event Albums */}
          <TabsContent value="albums" className="space-y-4">
            <div className="flex justify-end">
              <Dialog
                open={albumDialogOpen}
                onOpenChange={(o) => {
                  if (!o) resetAlbumForm();
                  setAlbumDialogOpen(o);
                }}
              >
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <FolderPlus className="h-4 w-4" /> Create Individual Gallery
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>
                      {editAlbumId ? "Edit Gallery Section" : "New Individual Gallery Section"}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSaveAlbum} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label>Link to Event or News (optional)</Label>
                      <Select
                        value={albumForm.linkRef}
                        onValueChange={handleSelectLinkedItem}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Standalone gallery (no link)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Standalone Gallery (No Link)</SelectItem>
                          {(events || []).map((ev) => (
                            <SelectItem key={`ev-${ev.id}`} value={`event:${ev.id}`}>
                              Event: {ev.title} ({ev.event_date})
                            </SelectItem>
                          ))}
                          {(newsItems || []).map((n) => (
                            <SelectItem key={`nw-${n.id}`} value={`news:${n.id}`}>
                              News: {n.title} ({n.news_date})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="album-title">Gallery Title</Label>
                      <Input
                        id="album-title"
                        value={albumForm.title}
                        onChange={(e) =>
                          setAlbumForm((p) => ({ ...p, title: e.target.value }))
                        }
                        placeholder="e.g., Blanket Donation Event"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="album-desc">Description (optional)</Label>
                      <Textarea
                        id="album-desc"
                        value={albumForm.description}
                        onChange={(e) =>
                          setAlbumForm((p) => ({ ...p, description: e.target.value }))
                        }
                        placeholder="Brief story about this event or photo collection..."
                        rows={3}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="album-date">Date (optional)</Label>
                      <Input
                        id="album-date"
                        type="date"
                        value={albumForm.date}
                        onChange={(e) =>
                          setAlbumForm((p) => ({ ...p, date: e.target.value }))
                        }
                      />
                    </div>

                    <Button type="submit" className="w-full" disabled={isSaving}>
                      {isSaving
                        ? "Saving..."
                        : editAlbumId
                        ? "Update Gallery Section"
                        : "Create & Upload Photos"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {albumsLoading ? (
              <p className="text-muted-foreground">Loading gallery albums...</p>
            ) : albums.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center space-y-2">
                  <Images className="h-10 w-10 text-muted-foreground/40 mx-auto" />
                  <p className="font-medium">No individual gallery sections yet</p>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Create a gallery section for an event like "Blanket Donation Event" (or click Gallery on any event in Admin → Events) to upload multiple photos inside it.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {albums.map((album) => {
                  const linkedEvent = album.eventId
                    ? events?.find((e) => e.id === album.eventId)
                    : undefined;
                  const linkedNews = album.newsId
                    ? newsItems?.find((n) => n.id === album.newsId)
                    : undefined;
                  const cover = getAlbumCover(
                    album,
                    linkedEvent?.image_url || linkedNews?.image_url
                  );

                  return (
                    <Card key={album.id} className="overflow-hidden flex flex-col">
                      <div
                        className="relative aspect-video bg-muted cursor-pointer group"
                        onClick={() => setManagerTarget({ kind: "album", albumId: album.id })}
                      >
                        {cover ? (
                          <img
                            src={cover}
                            alt={album.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground">
                            <Images className="h-10 w-10 mb-1 opacity-40" />
                            <span className="text-xs">Click to add photos</span>
                          </div>
                        )}
                        <Badge className="absolute top-2.5 right-2.5 bg-black/75 text-white hover:bg-black/75">
                          {album.photos.length} Photo{album.photos.length === 1 ? "" : "s"}
                        </Badge>
                        {linkedEvent && (
                          <Badge
                            variant="secondary"
                            className="absolute top-2.5 left-2.5 gap-1 text-[10px]"
                          >
                            <Calendar className="h-3 w-3" /> Linked Event
                          </Badge>
                        )}
                        {!linkedEvent && linkedNews && (
                          <Badge
                            variant="secondary"
                            className="absolute top-2.5 left-2.5 gap-1 text-[10px]"
                          >
                            <Newspaper className="h-3 w-3" /> Linked News
                          </Badge>
                        )}
                      </div>

                      <CardContent className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <h3 className="font-display font-semibold text-lg truncate">
                            {album.title}
                          </h3>
                          {album.date && (
                            <p className="text-xs text-muted-foreground mt-0.5">{album.date}</p>
                          )}
                          {album.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                              {album.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t">
                          <Button
                            size="sm"
                            className="gap-1.5 flex-1"
                            onClick={() =>
                              setManagerTarget({ kind: "album", albumId: album.id })
                            }
                          >
                            <UploadCloud className="h-3.5 w-3.5" /> Manage Photos
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => handleOpenEditAlbum(album)}
                            title="Edit album details"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-destructive"
                                title="Delete album"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete "{album.title}"?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will delete the album and all {album.photos.length} photo
                                  {album.photos.length === 1 ? "" : "s"} inside it.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={async () => {
                                    await deleteAlbumWithFiles(album);
                                    toast({ title: "Gallery album deleted" });
                                  }}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* General Gallery Photos */}
          <TabsContent value="general" className="space-y-4">
            <div className="flex justify-end">
              <Dialog
                open={dialogOpen}
                onOpenChange={(o) => {
                  if (!o) resetForm();
                  setDialogOpen(o);
                }}
              >
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <Plus className="h-4 w-4" /> Add General Photos
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>
                      {editId ? "Edit Gallery Image" : "Add General Gallery Photos"}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-6 pt-4">
                    <div
                      className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                        isDragging
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      }`}
                      onDragOver={onDragOver}
                      onDragLeave={onDragLeave}
                      onDrop={onDrop}
                    >
                      {files.length > 0 ? (
                        <div className="space-y-2 text-left">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-muted-foreground">
                              {files.length} file{files.length === 1 ? "" : "s"} selected
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => setFiles([])}
                            >
                              Clear
                            </Button>
                          </div>
                          <div className="max-h-28 overflow-y-auto space-y-1">
                            {files.map((f, idx) => (
                              <div
                                key={`${f.name}-${idx}`}
                                className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded px-2 py-1"
                              >
                                <span className="truncate">{f.name}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFiles((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1">
                          <div className="bg-primary/10 text-primary p-2 rounded-full mb-1">
                            <UploadCloud className="w-5 h-5" />
                          </div>
                          <p className="text-sm font-semibold">
                            Drag & drop or click to upload
                          </p>
                          <Input
                            type="file"
                            accept="image/*"
                            multiple={!editId}
                            className="hidden"
                            id="file-upload"
                            onChange={(e) => {
                              const picked = Array.from(e.target.files || []);
                              if (picked.length > 0) {
                                setFiles(editId ? [picked[0]] : picked);
                                setImageUrl("");
                              }
                            }}
                          />
                          <Label htmlFor="file-upload" className="cursor-pointer">
                            <span className="text-xs text-primary hover:underline">
                              Browse from computer
                            </span>
                          </Label>
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">
                          OR PROVIDE URL
                        </span>
                      </div>
                    </div>

                    <div className="grid gap-4">
                      <div>
                        <Label htmlFor="image_url">Image URL</Label>
                        <Input
                          id="image_url"
                          value={imageUrl}
                          onChange={(e) => {
                            setImageUrl(e.target.value);
                            if (e.target.value) setFiles([]);
                          }}
                          placeholder="https://example.com/image.jpg"
                          disabled={files.length > 0}
                        />
                      </div>
                      <div>
                        <Label htmlFor="caption">Caption (Optional)</Label>
                        <Input
                          id="caption"
                          value={caption}
                          onChange={(e) => setCaption(e.target.value)}
                          placeholder="Annual Sports Day 2024"
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={saveMutation.isPending || isUploading}
                    >
                      {saveMutation.isPending || isUploading
                        ? "Saving..."
                        : editId
                        ? "Update Image"
                        : "Add to Gallery"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {isLoading ? (
              <p className="text-muted-foreground">Loading gallery...</p>
            ) : !images?.length ? (
              <p className="text-muted-foreground">No general photos in the gallery yet.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {images.map((img) => (
                  <Card key={img.id} className="overflow-hidden group relative">
                    <img
                      src={img.image_url}
                      alt={img.caption || "Gallery"}
                      className="w-full aspect-square object-cover"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="icon"
                          variant="secondary"
                          className="h-8 w-8"
                          onClick={() => handleOpenEdit(img)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              size="icon"
                              variant="destructive"
                              className="h-8 w-8"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete this image?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will remove the image from the public gallery forever.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteMutation.mutate(img)}>
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                      {img.caption && (
                        <p className="text-white text-sm font-medium drop-shadow-md line-clamp-2">
                          {img.caption}
                        </p>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <AlbumPhotoManagerDialog
        target={managerTarget}
        onClose={() => setManagerTarget(null)}
      />
    </AdminLayout>
  );
};

export default AdminGallery;
