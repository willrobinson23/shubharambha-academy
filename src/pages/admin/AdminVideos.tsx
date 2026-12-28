import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { deleteStorageFile } from "@/utils/storage-helpers";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import {
  ArrowDown,
  ArrowUp,
  Film,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import {
  DEFAULT_HOME_VIDEOS,
  DEFAULT_HOME_VIDEOS_SETTINGS,
  HOME_VIDEOS_LIST_KEY,
  HOME_VIDEOS_SETTINGS_KEY,
  HomeVideoItem,
  HomeVideosSettings,
  VideoSectionLayout,
  getVideoEmbedInfo,
  parseHomeVideosList,
  parseHomeVideosSettings,
} from "@/lib/videos";
import { cn } from "@/lib/utils";

type VideoForm = {
  title: string;
  description: string;
  videoUrl: string;
  posterUrl: string;
  active: boolean;
  featured: boolean;
};

const EMPTY_VIDEO_FORM: VideoForm = {
  title: "",
  description: "",
  videoUrl: "",
  posterUrl: "",
  active: true,
  featured: false,
};

const AdminVideos = () => {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [settings, setSettings] = useState<HomeVideosSettings>(DEFAULT_HOME_VIDEOS_SETTINGS);
  const [videos, setVideos] = useState<HomeVideoItem[]>(DEFAULT_HOME_VIDEOS);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<VideoForm>(EMPTY_VIDEO_FORM);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const { data: stats, isLoading } = useQuery({
    queryKey: ["site-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_stats").select("*");
      if (error) throw error;
      return data || [];
    },
  });

  useEffect(() => {
    if (!stats) return;
    const rawSettings = stats.find((s) => s.key === HOME_VIDEOS_SETTINGS_KEY)?.value;
    const rawList = stats.find((s) => s.key === HOME_VIDEOS_LIST_KEY)?.value;
    setSettings(parseHomeVideosSettings(rawSettings));
    setVideos(parseHomeVideosList(rawList));
  }, [stats]);

  const saveSettingsMutation = useMutation({
    mutationFn: async (nextSettings: HomeVideosSettings) => {
      const { error } = await supabase
        .from("site_stats")
        .upsert(
          { key: HOME_VIDEOS_SETTINGS_KEY, value: JSON.stringify(nextSettings) },
          { onConflict: "key" }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["site-stats"] });
      toast({ title: "Video section settings saved!" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to save settings", description: err.message, variant: "destructive" });
    },
  });

  const saveVideosMutation = useMutation({
    mutationFn: async (nextList: HomeVideoItem[]) => {
      const { error } = await supabase
        .from("site_stats")
        .upsert(
          { key: HOME_VIDEOS_LIST_KEY, value: JSON.stringify(nextList) },
          { onConflict: "key" }
        );
      if (error) throw error;
      return nextList;
    },
    onSuccess: (nextList) => {
      setVideos(nextList);
      qc.invalidateQueries({ queryKey: ["site-stats"] });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to update videos", description: err.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setEditId(null);
    setForm(EMPTY_VIDEO_FORM);
    setVideoFile(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setDialogOpen(true);
  };

  const handleOpenEdit = (item: HomeVideoItem) => {
    setEditId(item.id);
    setForm({
      title: item.title,
      description: item.description || "",
      videoUrl: item.videoUrl,
      posterUrl: item.posterUrl || "",
      active: item.active,
      featured: item.featured,
    });
    setVideoFile(null);
    setDialogOpen(true);
  };

  const handleSubmitVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      toast({ title: "Video title is required", variant: "destructive" });
      return;
    }

    let finalVideoUrl = form.videoUrl.trim();
    if (!finalVideoUrl && !videoFile) {
      toast({ title: "Provide a video URL or upload a video file", variant: "destructive" });
      return;
    }

    if (videoFile) {
      setIsUploading(true);
      try {
        const ext = videoFile.name.split(".").pop() || "mp4";
        const filePath = `videos/campus-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("events")
          .upload(filePath, videoFile);

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from("events")
          .getPublicUrl(filePath);

        finalVideoUrl = publicUrlData.publicUrl;
      } catch (err: any) {
        toast({
          title: "Video upload failed",
          description: `${err.message}. For larger videos, paste a YouTube or direct MP4 URL instead.`,
          variant: "destructive",
        });
        setIsUploading(false);
        return;
      }
      setIsUploading(false);
    }

    const newItem: HomeVideoItem = {
      id: editId || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
      title: trimmedTitle,
      description: form.description.trim() || undefined,
      videoUrl: finalVideoUrl,
      posterUrl: form.posterUrl.trim() || undefined,
      active: form.active,
      featured: form.featured,
      createdAt:
        editId
          ? videos.find((v) => v.id === editId)?.createdAt || new Date().toISOString()
          : new Date().toISOString(),
    };

    let nextList = editId
      ? videos.map((v) => (v.id === editId ? newItem : v))
      : [...videos, newItem];

    if (newItem.featured) {
      nextList = nextList.map((v) => ({ ...v, featured: v.id === newItem.id }));
    }

    saveVideosMutation.mutate(nextList, {
      onSuccess: () => {
        toast({ title: editId ? "Video updated!" : "Video added!" });
        setDialogOpen(false);
        resetForm();
      },
    });
  };

  const handleToggleActive = (id: string, active: boolean) => {
    const nextList = videos.map((v) => (v.id === id ? { ...v, active } : v));
    saveVideosMutation.mutate(nextList, {
      onSuccess: () => toast({ title: active ? "Video enabled" : "Video hidden" }),
    });
  };

  const handleSetFeatured = (id: string) => {
    const nextList = videos.map((v) => ({ ...v, featured: v.id === id }));
    saveVideosMutation.mutate(nextList, {
      onSuccess: () => toast({ title: "Featured video updated!" }),
    });
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= videos.length) return;
    const next = [...videos];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    saveVideosMutation.mutate(next);
  };

  const handleDelete = async (item: HomeVideoItem) => {
    const nextList = videos.filter((v) => v.id !== item.id);
    saveVideosMutation.mutate(nextList, {
      onSuccess: async () => {
        await deleteStorageFile(item.videoUrl, "events");
        toast({ title: "Video deleted" });
      },
    });
  };

  const detectedKind = form.videoUrl ? getVideoEmbedInfo(form.videoUrl).kind : null;

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold flex items-center gap-2">
              <Video className="h-6 w-6 text-primary" /> Home Videos ("Explore Us")
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Control the Home page video showcase, customize its layout, and add YouTube or MP4 campus videos.
            </p>
          </div>
          <Button
            onClick={() => saveSettingsMutation.mutate(settings)}
            disabled={saveSettingsMutation.isPending || isLoading}
            className="gap-2 shrink-0"
          >
            <Save className="h-4 w-4" />
            {saveSettingsMutation.isPending ? "Saving..." : "Save Section Settings"}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Section Settings */}
          <Card className="lg:col-span-5 h-fit">
            <CardHeader>
              <CardTitle className="text-lg">Section Controls</CardTitle>
              <CardDescription>Customize visibility, headings, and video layout.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
                <div>
                  <Label htmlFor="videos-enabled" className="text-sm font-semibold">
                    Show Video Section
                  </Label>
                  <p className="text-xs text-muted-foreground">Display on the Home page.</p>
                </div>
                <Switch
                  id="videos-enabled"
                  checked={settings.enabled}
                  onCheckedChange={(enabled) => setSettings((p) => ({ ...p, enabled }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="videos-title">Section Heading</Label>
                <Input
                  id="videos-title"
                  value={settings.title}
                  onChange={(e) => setSettings((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Explore Us"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="videos-subtitle">Section Subtitle</Label>
                <Textarea
                  id="videos-subtitle"
                  value={settings.subtitle}
                  onChange={(e) => setSettings((p) => ({ ...p, subtitle: e.target.value }))}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label>Multi-Video Layout</Label>
                <Select
                  value={settings.layout}
                  onValueChange={(v) =>
                    setSettings((p) => ({ ...p, layout: v as VideoSectionLayout }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="featured_playlist">Featured Player + Playlist</SelectItem>
                    <SelectItem value="grid">Multi-Video Grid</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="videos-autoplay" className="font-medium">
                    Autoplay Featured MP4 (Muted)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Applies to direct MP4/WebM featured videos.
                  </p>
                </div>
                <Switch
                  id="videos-autoplay"
                  checked={settings.autoplayFeatured}
                  onCheckedChange={(autoplayFeatured) =>
                    setSettings((p) => ({ ...p, autoplayFeatured }))
                  }
                />
              </div>
            </CardContent>
          </Card>

          {/* Right: Video List */}
          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-start sm:items-center justify-between gap-4 space-y-0">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Film className="h-5 w-5 text-primary" /> Campus Videos ({videos.length})
                </CardTitle>
                <CardDescription className="mt-1">
                  Add multiple YouTube links or MP4 videos and choose which one plays first.
                </CardDescription>
              </div>

              <Dialog
                open={dialogOpen}
                onOpenChange={(open) => {
                  setDialogOpen(open);
                  if (!open) resetForm();
                }}
              >
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5 shrink-0" onClick={handleOpenAdd}>
                    <Plus className="h-4 w-4" /> Add Video
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{editId ? "Edit Video" : "Add New Video"}</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSubmitVideo} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="vid-title">Video Title</Label>
                      <Input
                        id="vid-title"
                        value={form.title}
                        onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g., Annual Sports Day Highlights"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="vid-desc">Description (optional)</Label>
                      <Textarea
                        id="vid-desc"
                        value={form.description}
                        onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                        placeholder="Short caption shown below the player..."
                        rows={2}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="vid-url">YouTube Link or Video URL</Label>
                        {detectedKind && (
                          <Badge variant="secondary" className="text-[10px]">
                            {detectedKind === "youtube" ? "YouTube Detected" : "Direct Video URL"}
                          </Badge>
                        )}
                      </div>
                      <Input
                        id="vid-url"
                        value={form.videoUrl}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, videoUrl: e.target.value }));
                          if (e.target.value) setVideoFile(null);
                        }}
                        placeholder="https://www.youtube.com/watch?v=... or /video1.mp4"
                        disabled={!!videoFile}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Or Upload Video File (MP4 / WebM)</Label>
                      <div className="border-2 border-dashed rounded-lg p-4 text-center">
                        {videoFile ? (
                          <div className="flex items-center justify-between gap-3">
                            <div className="text-left min-w-0">
                              <p className="text-sm font-medium truncate">{videoFile.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {(videoFile.size / 1024 / 1024).toFixed(2)} MB
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setVideoFile(null)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-1.5">
                            <UploadCloud className="w-6 h-6 text-muted-foreground" />
                            <Input
                              type="file"
                              accept="video/mp4,video/webm,video/*"
                              className="hidden"
                              id="video-file-upload"
                              onChange={(e) => {
                                if (e.target.files?.[0]) {
                                  setVideoFile(e.target.files[0]);
                                  setForm((p) => ({ ...p, videoUrl: "" }));
                                }
                              }}
                            />
                            <Label
                              htmlFor="video-file-upload"
                              className="text-xs text-primary cursor-pointer hover:underline"
                            >
                              Browse video file
                            </Label>
                            <p className="text-[11px] text-muted-foreground">
                              For large videos, YouTube links load fastest.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="vid-poster">Thumbnail / Poster URL (optional)</Label>
                      <Input
                        id="vid-poster"
                        value={form.posterUrl}
                        onChange={(e) => setForm((p) => ({ ...p, posterUrl: e.target.value }))}
                        placeholder="/hero1.jpg or https://..."
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <Label htmlFor="vid-featured" className="font-medium">
                          Featured Video
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Plays first in the Explore Us section.
                        </p>
                      </div>
                      <Switch
                        id="vid-featured"
                        checked={form.featured}
                        onCheckedChange={(featured) => setForm((p) => ({ ...p, featured }))}
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <Label htmlFor="vid-active" className="font-medium">
                          Active
                        </Label>
                        <p className="text-xs text-muted-foreground">Show publicly on Home page.</p>
                      </div>
                      <Switch
                        id="vid-active"
                        checked={form.active}
                        onCheckedChange={(active) => setForm((p) => ({ ...p, active }))}
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={saveVideosMutation.isPending || isUploading}
                    >
                      {isUploading
                        ? "Uploading video..."
                        : saveVideosMutation.isPending
                        ? "Saving..."
                        : editId
                        ? "Update Video"
                        : "Add Video"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>

            <CardContent>
              {isLoading ? (
                <p className="text-sm text-muted-foreground py-6 text-center">Loading videos...</p>
              ) : videos.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                  <Film className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm font-medium">No videos added yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Click "Add Video" to add campus tours, event highlights, or YouTube videos.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {videos.map((item, idx) => {
                    const embed = getVideoEmbedInfo(item.videoUrl);
                    const thumb = item.posterUrl || embed.autoPoster;

                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "rounded-lg border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors",
                          !item.active && "opacity-60 bg-muted/30",
                          item.featured && "border-primary/40 bg-primary/[0.02]"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="h-14 w-20 rounded-md overflow-hidden bg-zinc-900 shrink-0 flex items-center justify-center border">
                            {thumb ? (
                              <img src={thumb} alt={item.title} className="w-full h-full object-cover" />
                            ) : (
                              <Film className="h-5 w-5 text-white/60" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                              <Badge variant="secondary" className="text-[10px]">
                                {embed.kind === "youtube" ? "YouTube" : "Video File"}
                              </Badge>
                              {item.featured && (
                                <Badge variant="default" className="text-[10px] gap-1">
                                  <Star className="h-2.5 w-2.5 fill-current" /> Featured
                                </Badge>
                              )}
                            </div>
                            <p className="font-medium text-sm truncate">{item.title}</p>
                            <p className="text-xs text-muted-foreground truncate">{item.videoUrl}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            disabled={idx === 0 || saveVideosMutation.isPending}
                            onClick={() => handleMove(idx, -1)}
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            disabled={idx === videos.length - 1 || saveVideosMutation.isPending}
                            onClick={() => handleMove(idx, 1)}
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant={item.featured ? "secondary" : "ghost"}
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleSetFeatured(item.id)}
                            title="Set as featured video"
                          >
                            <Star
                              className={cn(
                                "h-3.5 w-3.5",
                                item.featured && "fill-amber-500 text-amber-500"
                              )}
                            />
                          </Button>
                          <Switch
                            checked={item.active}
                            onCheckedChange={(checked) => handleToggleActive(item.id, checked)}
                            aria-label="Toggle video active"
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleOpenEdit(item)}
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete "{item.title}"?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will remove the video from the Home page Explore Us section.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDelete(item)}>
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminVideos;
