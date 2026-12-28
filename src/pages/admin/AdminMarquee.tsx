import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/AdminLayout";
import { UpdateMarquee } from "@/components/UpdateMarquee";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Calendar,
  Eye,
  Image as ImageIcon,
  Link as LinkIcon,
  Megaphone,
  Newspaper,
  Pencil,
  Pin,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { useHighlights } from "@/hooks/useHighlights";
import {
  DEFAULT_MARQUEE_SETTINGS,
  MARQUEE_HIGHLIGHTS_KEY,
  MARQUEE_SETTINGS_KEY,
  MarqueeCustomItem,
  MarqueeCustomType,
  MarqueePlacement,
  MarqueeSettings,
  MarqueeSpeed,
  MarqueeTheme,
  parseMarqueeHighlights,
  parseMarqueeSettings,
} from "@/lib/marquee";
import { cn } from "@/lib/utils";

type HighlightForm = {
  title: string;
  description: string;
  badge: string;
  type: MarqueeCustomType;
  link: string;
  imageUrl: string;
  date: string;
  active: boolean;
  pinned: boolean;
  showInMarquee: boolean;
  showOnHome: boolean;
};

const EMPTY_HIGHLIGHT_FORM: HighlightForm = {
  title: "",
  description: "",
  badge: "Highlight",
  type: "highlight",
  link: "",
  imageUrl: "",
  date: "",
  active: true,
  pinned: false,
  showInMarquee: true,
  showOnHome: true,
};

const THEME_OPTIONS: { value: MarqueeTheme; label: string; previewClass: string }[] = [
  {
    value: "royal",
    label: "Royal Navy & Gold",
    previewClass: "bg-gradient-to-r from-[#0b132b] via-[#1d4ed8] to-[#0b132b] text-white border-gold/50",
  },
  {
    value: "gold",
    label: "Academy Gold",
    previewClass: "bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-400 text-zinc-950 border-amber-600/40",
  },
  {
    value: "midnight",
    label: "Midnight Dark",
    previewClass: "bg-zinc-950 text-zinc-100 border-zinc-700",
  },
  {
    value: "glass",
    label: "Clean Light",
    previewClass: "bg-background text-foreground border-border",
  },
];

const QUICK_LINKS = [
  { label: "Admission", value: "/admission" },
  { label: "Events", value: "/events" },
  { label: "News", value: "/news" },
  { label: "Contact", value: "/contact" },
];

const AdminMarquee = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { isEventHighlighted, isNewsHighlighted, toggleHighlight, isUpdating: isTogglingFeatured } = useHighlights();

  const [settings, setSettings] = useState<MarqueeSettings>(DEFAULT_MARQUEE_SETTINGS);
  const [highlights, setHighlights] = useState<MarqueeCustomItem[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<HighlightForm>(EMPTY_HIGHLIGHT_FORM);

  const { data: stats, isLoading } = useQuery({
    queryKey: ["site-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_stats").select("*");
      if (error) throw error;
      return data || [];
    },
  });

  const { data: allEvents } = useQuery({
    queryKey: ["admin-events"],
    queryFn: async () => {
      const { data } = await supabase.from("events").select("*").order("event_date", { ascending: false });
      return data || [];
    },
  });

  const { data: allNews } = useQuery({
    queryKey: ["admin-news"],
    queryFn: async () => {
      const { data, error } = await supabase.from("news").select("*").order("news_date", { ascending: false });
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  useEffect(() => {
    if (!stats) return;
    const rawSettings = stats.find((s) => s.key === MARQUEE_SETTINGS_KEY)?.value;
    const rawHighlights = stats.find((s) => s.key === MARQUEE_HIGHLIGHTS_KEY)?.value;
    setSettings(parseMarqueeSettings(rawSettings));
    setHighlights(parseMarqueeHighlights(rawHighlights));
  }, [stats]);

  const saveSettingsMutation = useMutation({
    mutationFn: async (nextSettings: MarqueeSettings) => {
      const { error } = await supabase
        .from("site_stats")
        .upsert(
          { key: MARQUEE_SETTINGS_KEY, value: JSON.stringify(nextSettings) },
          { onConflict: "key" }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["site-stats"] });
      toast({ title: "Marquee settings saved!" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to save settings", description: err.message, variant: "destructive" });
    },
  });

  const saveHighlightsMutation = useMutation({
    mutationFn: async (nextHighlights: MarqueeCustomItem[]) => {
      const { error } = await supabase
        .from("site_stats")
        .upsert(
          { key: MARQUEE_HIGHLIGHTS_KEY, value: JSON.stringify(nextHighlights) },
          { onConflict: "key" }
        );
      if (error) throw error;
      return nextHighlights;
    },
    onSuccess: (nextHighlights) => {
      setHighlights(nextHighlights);
      qc.invalidateQueries({ queryKey: ["site-stats"] });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to update highlights", description: err.message, variant: "destructive" });
    },
  });

  const handleOpenAdd = () => {
    setEditId(null);
    setForm(EMPTY_HIGHLIGHT_FORM);
    setDialogOpen(true);
  };

  const handleOpenEdit = (item: MarqueeCustomItem) => {
    setEditId(item.id);
    setForm({
      title: item.title,
      description: item.description || "",
      badge: item.badge || "Highlight",
      type: item.type,
      link: item.link || "",
      imageUrl: item.imageUrl || "",
      date: item.date || "",
      active: item.active,
      pinned: item.pinned,
      showInMarquee: item.showInMarquee !== false,
      showOnHome: item.showOnHome !== false,
    });
    setDialogOpen(true);
  };

  const handleSubmitHighlight = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }

    const cleanedItem: MarqueeCustomItem = {
      id: editId || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
      title: trimmedTitle,
      description: form.description.trim() || undefined,
      badge: form.badge.trim() || "Highlight",
      type: form.type,
      link: form.link.trim() || undefined,
      imageUrl: form.imageUrl.trim() || undefined,
      date: form.date || undefined,
      active: form.active,
      pinned: form.pinned,
      showInMarquee: form.showInMarquee,
      showOnHome: form.showOnHome,
      createdAt:
        editId
          ? highlights.find((h) => h.id === editId)?.createdAt || new Date().toISOString()
          : new Date().toISOString(),
    };

    const nextHighlights = editId
      ? highlights.map((h) => (h.id === editId ? cleanedItem : h))
      : [cleanedItem, ...highlights];

    saveHighlightsMutation.mutate(nextHighlights, {
      onSuccess: () => {
        toast({ title: editId ? "Highlight updated!" : "Highlight added to marquee!" });
        setDialogOpen(false);
        setEditId(null);
        setForm(EMPTY_HIGHLIGHT_FORM);
      },
    });
  };

  const handleToggleHighlightActive = (id: string, active: boolean) => {
    const nextHighlights = highlights.map((h) => (h.id === id ? { ...h, active } : h));
    saveHighlightsMutation.mutate(nextHighlights, {
      onSuccess: () => toast({ title: active ? "Highlight enabled" : "Highlight paused" }),
    });
  };

  const handleToggleHighlightPinned = (id: string) => {
    const nextHighlights = highlights.map((h) => (h.id === id ? { ...h, pinned: !h.pinned } : h));
    saveHighlightsMutation.mutate(nextHighlights, {
      onSuccess: () => toast({ title: "Pin order updated" }),
    });
  };

  const handleMoveHighlight = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= highlights.length) return;
    const next = [...highlights];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    saveHighlightsMutation.mutate(next);
  };

  const handleDeleteHighlight = (id: string) => {
    const nextHighlights = highlights.filter((h) => h.id !== id);
    saveHighlightsMutation.mutate(nextHighlights, {
      onSuccess: () => toast({ title: "Highlight removed" }),
    });
  };

  const handleTypeChange = (type: MarqueeCustomType) => {
    const defaultBadges: Record<MarqueeCustomType, string> = {
      highlight: "Highlight",
      news: "News",
      notice: "Notice",
      event: "Event",
    };
    const isUsingDefaultBadge = Object.values(defaultBadges).includes(form.badge);
    setForm((prev) => ({
      ...prev,
      type,
      badge: isUsingDefaultBadge || !prev.badge ? defaultBadges[type] : prev.badge,
    }));
  };

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold flex items-center gap-2">
              <Megaphone className="h-6 w-6 text-primary" /> Marquee & Highlights
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Customize the live announcement ticker and manage pinned highlights, custom news, and auto-fed updates.
            </p>
          </div>
          <Button
            onClick={() => saveSettingsMutation.mutate(settings)}
            disabled={saveSettingsMutation.isPending || isLoading}
            className="gap-2 shrink-0"
          >
            <Save className="h-4 w-4" />
            {saveSettingsMutation.isPending ? "Saving..." : "Save Settings"}
          </Button>
        </div>

        {/* Live Preview */}
        <Card className="overflow-hidden border-primary/20">
          <CardHeader className="py-3 px-4 bg-muted/40 border-b flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Eye className="h-4 w-4 text-primary" /> Live Preview
            </div>
            <Badge variant={settings.enabled ? "default" : "secondary"}>
              {settings.enabled ? "Visible on Site" : "Hidden"}
            </Badge>
          </CardHeader>
          <CardContent className="p-4 bg-secondary/20">
            <UpdateMarquee
              isPreview
              previewSettings={settings}
              previewHighlights={highlights}
              className="rounded-lg"
            />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Appearance & Feed Settings */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-lg">Marquee Controls</CardTitle>
              <CardDescription>Control visibility, look, speed, and automatic content feeds.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
                <div>
                  <Label htmlFor="marquee-enabled" className="text-sm font-semibold">
                    Enable Marquee Banner
                  </Label>
                  <p className="text-xs text-muted-foreground">Turn the ticker on or off site-wide.</p>
                </div>
                <Switch
                  id="marquee-enabled"
                  checked={settings.enabled}
                  onCheckedChange={(enabled) => setSettings((p) => ({ ...p, enabled }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="badge-label">Left Ticker Label</Label>
                <Input
                  id="badge-label"
                  value={settings.badgeLabel}
                  onChange={(e) => setSettings((p) => ({ ...p, badgeLabel: e.target.value }))}
                  placeholder="Updates"
                  maxLength={24}
                />
              </div>

              <div className="space-y-2">
                <Label>Visual Theme</Label>
                <div className="grid grid-cols-2 gap-2">
                  {THEME_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSettings((p) => ({ ...p, theme: opt.value }))}
                      className={cn(
                        "rounded-lg border p-2.5 text-left transition-all",
                        settings.theme === opt.value
                          ? "ring-2 ring-primary ring-offset-2"
                          : "opacity-80 hover:opacity-100"
                      )}
                    >
                      <div className={cn("h-5 w-full rounded mb-1.5 border", opt.previewClass)} />
                      <span className="text-xs font-medium block truncate">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Scroll Speed</Label>
                  <Select
                    value={settings.speed}
                    onValueChange={(v) => setSettings((p) => ({ ...p, speed: v as MarqueeSpeed }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="slow">Slow</SelectItem>
                      <SelectItem value="normal">Normal</SelectItem>
                      <SelectItem value="fast">Fast</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Show On</Label>
                  <Select
                    value={settings.placement}
                    onValueChange={(v) =>
                      setSettings((p) => ({ ...p, placement: v as MarqueePlacement }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all_pages">All Public Pages</SelectItem>
                      <SelectItem value="home_only">Home Page Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Automatic Content Sources
                </p>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="include-events" className="font-medium">
                      Recent Events
                    </Label>
                    <p className="text-xs text-muted-foreground">Auto-sync latest events</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {settings.includeEvents && (
                      <Select
                        value={String(settings.eventsLimit)}
                        onValueChange={(v) => setSettings((p) => ({ ...p, eventsLimit: Number(v) }))}
                      >
                        <SelectTrigger className="w-20 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 5, 8, 10].map((n) => (
                            <SelectItem key={n} value={String(n)}>
                              Top {n}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <Switch
                      id="include-events"
                      checked={settings.includeEvents}
                      onCheckedChange={(includeEvents) =>
                        setSettings((p) => ({ ...p, includeEvents }))
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="include-news" className="font-medium">
                      Latest News
                    </Label>
                    <p className="text-xs text-muted-foreground">Auto-sync latest news items</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {settings.includeNews && (
                      <Select
                        value={String(settings.newsLimit)}
                        onValueChange={(v) => setSettings((p) => ({ ...p, newsLimit: Number(v) }))}
                      >
                        <SelectTrigger className="w-20 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 5, 8, 10].map((n) => (
                            <SelectItem key={n} value={String(n)}>
                              Top {n}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <Switch
                      id="include-news"
                      checked={settings.includeNews}
                      onCheckedChange={(includeNews) => setSettings((p) => ({ ...p, includeNews }))}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pause-hover" className="font-medium">
                    Pause on Hover
                  </Label>
                  <Switch
                    id="pause-hover"
                    checked={settings.pauseOnHover}
                    onCheckedChange={(pauseOnHover) => setSettings((p) => ({ ...p, pauseOnHover }))}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-dates" className="font-medium">
                    Show Item Dates
                  </Label>
                  <Switch
                    id="show-dates"
                    checked={settings.showDates}
                    onCheckedChange={(showDates) => setSettings((p) => ({ ...p, showDates }))}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right: Admin-Specified Highlights & News */}
          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-start sm:items-center justify-between gap-4 space-y-0">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-gold" /> Admin Highlights & Custom News
                </CardTitle>
                <CardDescription className="mt-1">
                  Add custom announcements, admission alerts, or highlighted news directly to the marquee.
                </CardDescription>
              </div>
              <Dialog
                open={dialogOpen}
                onOpenChange={(open) => {
                  setDialogOpen(open);
                  if (!open) {
                    setEditId(null);
                    setForm(EMPTY_HIGHLIGHT_FORM);
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5 shrink-0" onClick={handleOpenAdd}>
                    <Plus className="h-4 w-4" /> Add Item
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>
                      {editId ? "Edit Marquee Highlight" : "Add Highlight / Featured News"}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSubmitHighlight} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="hl-title">Headline Title</Label>
                      <Input
                        id="hl-title"
                        value={form.title}
                        onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g., Admissions Open for 2083 — Scholarships Available!"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="hl-description">Description (shown on Home Page Spotlight)</Label>
                      <Textarea
                        id="hl-description"
                        value={form.description}
                        onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                        placeholder="Write detailed description for this highlight, event, or news..."
                        rows={3}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Category Type</Label>
                        <Select
                          value={form.type}
                          onValueChange={(v) => handleTypeChange(v as MarqueeCustomType)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="highlight">Highlight</SelectItem>
                            <SelectItem value="news">News</SelectItem>
                            <SelectItem value="notice">Notice</SelectItem>
                            <SelectItem value="event">Event</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="hl-badge">Custom Badge Label</Label>
                        <Input
                          id="hl-badge"
                          value={form.badge}
                          onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))}
                          placeholder="Highlight"
                          maxLength={18}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="hl-date">Date (optional)</Label>
                        <Input
                          id="hl-date"
                          type="date"
                          value={form.date}
                          onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="hl-link" className="flex items-center gap-1.5">
                          <LinkIcon className="h-3.5 w-3.5" /> Link URL (optional)
                        </Label>
                        <Input
                          id="hl-link"
                          value={form.link}
                          onChange={(e) => setForm((p) => ({ ...p, link: e.target.value }))}
                          placeholder="/admission or https://..."
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="hl-image" className="flex items-center gap-1.5">
                        <ImageIcon className="h-3.5 w-3.5" /> Image URL (optional, for Home Spotlight)
                      </Label>
                      <Input
                        id="hl-image"
                        value={form.imageUrl}
                        onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                        placeholder="https://example.com/banner.jpg"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground mr-1">Quick links:</span>
                      {QUICK_LINKS.map((ql) => (
                        <button
                          key={ql.value}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, link: ql.value }))}
                          className="text-[11px] px-2 py-0.5 rounded-full bg-muted hover:bg-primary/10 hover:text-primary transition-colors"
                        >
                          {ql.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="flex items-center justify-between rounded-lg border p-3">
                        <div>
                          <Label htmlFor="hl-marquee" className="font-medium text-xs sm:text-sm">
                            Show in Marquee
                          </Label>
                        </div>
                        <Switch
                          id="hl-marquee"
                          checked={form.showInMarquee}
                          onCheckedChange={(showInMarquee) => setForm((p) => ({ ...p, showInMarquee }))}
                        />
                      </div>

                      <div className="flex items-center justify-between rounded-lg border p-3">
                        <div>
                          <Label htmlFor="hl-home" className="font-medium text-xs sm:text-sm">
                            Show on Home Spotlight
                          </Label>
                        </div>
                        <Switch
                          id="hl-home"
                          checked={form.showOnHome}
                          onCheckedChange={(showOnHome) => setForm((p) => ({ ...p, showOnHome }))}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <Label htmlFor="hl-pinned" className="font-medium">
                          Pin to Front
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Show before regular events and news.
                        </p>
                      </div>
                      <Switch
                        id="hl-pinned"
                        checked={form.pinned}
                        onCheckedChange={(pinned) => setForm((p) => ({ ...p, pinned }))}
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <Label htmlFor="hl-active" className="font-medium">
                          Active
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Display immediately on the site.
                        </p>
                      </div>
                      <Switch
                        id="hl-active"
                        checked={form.active}
                        onCheckedChange={(active) => setForm((p) => ({ ...p, active }))}
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={saveHighlightsMutation.isPending}
                    >
                      {saveHighlightsMutation.isPending
                        ? "Saving..."
                        : editId
                        ? "Update Highlight"
                        : "Save Highlight"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>

            <CardContent>
              {isLoading ? (
                <p className="text-sm text-muted-foreground py-6 text-center">Loading highlights...</p>
              ) : highlights.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                  <Sparkles className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm font-medium">No custom highlights yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Add custom announcements, featured news, or urgent notices to showcase alongside recent events and news.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {highlights.map((item, idx) => (
                    <div
                      key={item.id}
                      className={cn(
                        "rounded-lg border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors",
                        !item.active && "opacity-60 bg-muted/30"
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={item.type === "highlight" ? "default" : "secondary"} className="text-[10px]">
                            {item.badge}
                          </Badge>
                          {item.pinned && (
                            <Badge variant="outline" className="text-[10px] gap-1 border-gold text-amber-600">
                              <Pin className="h-2.5 w-2.5" /> Pinned
                            </Badge>
                          )}
                          {item.date && (
                            <span className="text-[11px] text-muted-foreground">{item.date}</span>
                          )}
                          {item.link && (
                            <span className="text-[11px] text-primary truncate max-w-[180px]">
                              → {item.link}
                            </span>
                          )}
                        </div>
                        <p className="font-medium text-sm break-words">{item.title}</p>
                        {item.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                        )}
                        <div className="flex flex-wrap gap-2 pt-0.5 text-[10px] text-muted-foreground">
                          <span>{item.showInMarquee !== false ? "✓ Marquee" : "× Marquee"}</span>
                          <span>{item.showOnHome !== false ? "✓ Home Spotlight" : "× Home Spotlight"}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={idx === 0 || saveHighlightsMutation.isPending}
                          onClick={() => handleMoveHighlight(idx, -1)}
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={idx === highlights.length - 1 || saveHighlightsMutation.isPending}
                          onClick={() => handleMoveHighlight(idx, 1)}
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant={item.pinned ? "secondary" : "ghost"}
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleToggleHighlightPinned(item.id)}
                          title={item.pinned ? "Unpin" : "Pin to front"}
                        >
                          <Pin className={cn("h-3.5 w-3.5", item.pinned && "text-amber-600")} />
                        </Button>
                        <Switch
                          checked={item.active}
                          onCheckedChange={(checked) => handleToggleHighlightActive(item.id, checked)}
                          aria-label="Toggle highlight active"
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
                              <AlertDialogTitle>Delete this marquee highlight?</AlertDialogTitle>
                              <AlertDialogDescription>
                                "{item.title}" will be permanently removed from the marquee.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDeleteHighlight(item.id)}>
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Highlight Existing Events & News */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-500 fill-amber-500" /> Highlight Existing Events & News
            </CardTitle>
            <CardDescription>
              Star any event or news item to feature it with its full description on the Home Page Spotlight, prioritize it in the Home Events/News sections, and pin it to the Marquee.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="events">
              <TabsList className="mb-4">
                <TabsTrigger value="events" className="gap-1.5">
                  <Calendar className="h-3.5 w-3.5" /> Events ({allEvents?.length || 0})
                </TabsTrigger>
                <TabsTrigger value="news" className="gap-1.5">
                  <Newspaper className="h-3.5 w-3.5" /> News ({allNews?.length || 0})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="events">
                {!allEvents?.length ? (
                  <p className="text-sm text-muted-foreground">No events created yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {allEvents.map((ev) => {
                      const highlighted = isEventHighlighted(ev.id);
                      return (
                        <div
                          key={ev.id}
                          className={cn(
                            "rounded-lg border p-3 flex items-start justify-between gap-3 transition-colors",
                            highlighted && "border-amber-400/60 bg-amber-50/30 dark:bg-amber-950/10"
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm truncate">{ev.title}</p>
                            <p className="text-xs text-muted-foreground">{ev.event_date}</p>
                            {ev.description && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{ev.description}</p>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant={highlighted ? "default" : "outline"}
                            disabled={isTogglingFeatured}
                            onClick={() => toggleHighlight("event", ev.id)}
                            className="gap-1.5 shrink-0"
                          >
                            <Star className={cn("h-3.5 w-3.5", highlighted && "fill-current")} />
                            {highlighted ? "Highlighted" : "Highlight"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="news">
                {!allNews?.length ? (
                  <p className="text-sm text-muted-foreground">No news created yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {allNews.map((item) => {
                      const highlighted = isNewsHighlighted(item.id);
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "rounded-lg border p-3 flex items-start justify-between gap-3 transition-colors",
                            highlighted && "border-amber-400/60 bg-amber-50/30 dark:bg-amber-950/10"
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm truncate">{item.title}</p>
                            <p className="text-xs text-muted-foreground">{item.news_date}</p>
                            {item.description && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant={highlighted ? "default" : "outline"}
                            disabled={isTogglingFeatured}
                            onClick={() => toggleHighlight("news", item.id)}
                            className="gap-1.5 shrink-0"
                          >
                            <Star className={cn("h-3.5 w-3.5", highlighted && "fill-current")} />
                            {highlighted ? "Highlighted" : "Highlight"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminMarquee;
