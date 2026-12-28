import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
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
  Bot,
  GraduationCap,
  HelpCircle,
  MessageSquareHeart,
  Pencil,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import {
  ALL_ADMISSION_CLASSES,
  CHATBOT_SETTINGS_KEY,
  ChatbotCustomFaq,
  ChatbotSettings,
  DEFAULT_CHATBOT_SETTINGS,
  parseChatbotSettings,
} from "@/lib/chatbot";
import { cn } from "@/lib/utils";

type FaqForm = {
  question: string;
  keywords: string;
  answer: string;
};

const EMPTY_FAQ_FORM: FaqForm = {
  question: "",
  keywords: "",
  answer: "",
};

const AdminChatbot = () => {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [settings, setSettings] = useState<ChatbotSettings>(DEFAULT_CHATBOT_SETTINGS);
  const [faqDialogOpen, setFaqDialogOpen] = useState(false);
  const [editFaqId, setEditFaqId] = useState<string | null>(null);
  const [faqForm, setFaqForm] = useState<FaqForm>(EMPTY_FAQ_FORM);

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
    const raw = stats.find((s) => s.key === CHATBOT_SETTINGS_KEY)?.value;
    setSettings(parseChatbotSettings(raw));
  }, [stats]);

  const saveMutation = useMutation({
    mutationFn: async (next: ChatbotSettings) => {
      const { error } = await supabase
        .from("site_stats")
        .upsert(
          { key: CHATBOT_SETTINGS_KEY, value: JSON.stringify(next) },
          { onConflict: "key" }
        );
      if (error) throw error;
      return next;
    },
    onSuccess: (saved) => {
      setSettings(saved);
      qc.invalidateQueries({ queryKey: ["site-stats"] });
      toast({ title: "Mr. Shubhu settings saved!" });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to save chatbot settings",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const toggleClass = (cls: string) => {
    setSettings((prev) => {
      const exists = prev.openClasses.includes(cls);
      const nextClasses = exists
        ? prev.openClasses.filter((c) => c !== cls)
        : ALL_ADMISSION_CLASSES.filter(
            (c) => c === cls || prev.openClasses.includes(c)
          );
      return { ...prev, openClasses: nextClasses };
    });
  };

  const resetFaqForm = () => {
    setEditFaqId(null);
    setFaqForm(EMPTY_FAQ_FORM);
  };

  const openEditFaq = (faq: ChatbotCustomFaq) => {
    setEditFaqId(faq.id);
    setFaqForm({
      question: faq.question,
      keywords: faq.keywords,
      answer: faq.answer,
    });
    setFaqDialogOpen(true);
  };

  const handleSaveFaq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqForm.question.trim() || !faqForm.answer.trim()) {
      toast({ title: "Question and answer are required", variant: "destructive" });
      return;
    }

    const newFaq: ChatbotCustomFaq = {
      id: editFaqId || (crypto.randomUUID ? crypto.randomUUID() : `faq-${Date.now()}`),
      question: faqForm.question.trim(),
      keywords: faqForm.keywords.trim(),
      answer: faqForm.answer.trim(),
    };

    const nextFaqs = editFaqId
      ? settings.customFaqs.map((f) => (f.id === editFaqId ? newFaq : f))
      : [newFaq, ...settings.customFaqs];

    const nextSettings = { ...settings, customFaqs: nextFaqs };
    saveMutation.mutate(nextSettings, {
      onSuccess: () => {
        setFaqDialogOpen(false);
        resetFaqForm();
      },
    });
  };

  const handleDeleteFaq = (id: string) => {
    const nextSettings = {
      ...settings,
      customFaqs: settings.customFaqs.filter((f) => f.id !== id),
    };
    saveMutation.mutate(nextSettings);
  };

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold flex items-center gap-2">
              <Bot className="h-6 w-6 text-primary" /> Mr. Shubhu AI Chatbot
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Control admission registration availability, review submissions, and custom school Q&A for Mr. Shubhu.
            </p>
          </div>
          <Button
            onClick={() => saveMutation.mutate(settings)}
            disabled={saveMutation.isPending || isLoading}
            className="gap-2 shrink-0"
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? "Saving..." : "Save Settings"}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Bot & Admission Availability Controls */}
          <div className="lg:col-span-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Bot Status & Identity</CardTitle>
                <CardDescription>
                  Mr. Shubhu automatically reads your live Events, News, Teachers, Achievers, Stats, and Gallery albums.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
                  <div>
                    <Label htmlFor="bot-enabled" className="text-sm font-semibold">
                      Enable {settings.botName} on Website
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Show the floating AI chat assistant on all public pages.
                    </p>
                  </div>
                  <Switch
                    id="bot-enabled"
                    checked={settings.enabled}
                    onCheckedChange={(enabled) => setSettings((p) => ({ ...p, enabled }))}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="bot-name">Bot Name</Label>
                    <Input
                      id="bot-name"
                      value={settings.botName}
                      onChange={(e) => setSettings((p) => ({ ...p, botName: e.target.value }))}
                      placeholder="Mr. Shubhu"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bot-tagline">Subtitle / Tagline</Label>
                    <Input
                      id="bot-tagline"
                      value={settings.tagline}
                      onChange={(e) => setSettings((p) => ({ ...p, tagline: e.target.value }))}
                      placeholder="Shubharambha Academy AI Assistant"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bot-header-subtext">Header Subtext (below bot name)</Label>
                  <Input
                    id="bot-header-subtext"
                    value={settings.headerSubtext}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, headerSubtext: e.target.value }))
                    }
                    placeholder="Admission Opens 2083"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Small text shown under {settings.botName} in the chat header.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bot-welcome">Welcome Greeting</Label>
                  <Textarea
                    id="bot-welcome"
                    value={settings.welcomeMessage}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, welcomeMessage: e.target.value }))
                    }
                    rows={3}
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-2.5">
                    <MessageSquareHeart className="h-4 w-4 text-primary shrink-0" />
                    <div>
                      <Label htmlFor="bot-reviews" className="text-sm font-medium">
                        Allow Review Submissions in Chat
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Visitors can submit reviews directly through Mr. Shubhu (pending your approval).
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="bot-reviews"
                    checked={settings.reviewsEnabled}
                    onCheckedChange={(reviewsEnabled) =>
                      setSettings((p) => ({ ...p, reviewsEnabled }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <Label htmlFor="bot-roaming" className="text-sm font-medium">
                      Playful Walking Robot Mascot
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Cute robot runs on first visit and occasionally strolls across asking visitors to chat.
                    </p>
                  </div>
                  <Switch
                    id="bot-roaming"
                    checked={settings.roamingMascotEnabled}
                    onCheckedChange={(roamingMascotEnabled) =>
                      setSettings((p) => ({ ...p, roamingMascotEnabled }))
                    }
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t">
                  <Label htmlFor="gemini-key">Optional Gemini API Key (ChatGPT-like freeform AI)</Label>
                  <Input
                    id="gemini-key"
                    type="password"
                    value={settings.geminiApiKey}
                    onChange={(e) => setSettings((p) => ({ ...p, geminiApiKey: e.target.value }))}
                    placeholder="AIza... (leave empty to use built-in smart school AI)"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Works great with or without an API key; adding a Gemini key enhances open-ended conversation.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className={cn(settings.admissionsOpen ? "border-emerald-500/40" : "border-amber-500/40")}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-primary" /> New Admission Availability
                  </CardTitle>
                  <Badge variant={settings.admissionsOpen ? "default" : "secondary"}>
                    {settings.admissionsOpen ? "Admissions Open" : "Admissions Closed"}
                  </Badge>
                </div>
                <CardDescription>
                  Controls whether Mr. Shubhu (and the Admission page) accepts new student registrations.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
                  <div>
                    <Label htmlFor="admissions-open" className="text-sm font-semibold">
                      Accept New Admissions
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Turn off when admissions are full or closed for the season.
                    </p>
                  </div>
                  <Switch
                    id="admissions-open"
                    checked={settings.admissionsOpen}
                    onCheckedChange={(admissionsOpen) =>
                      setSettings((p) => ({ ...p, admissionsOpen }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="academic-year">Academic Year Label</Label>
                  <Input
                    id="academic-year"
                    value={settings.admissionsAcademicYear}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, admissionsAcademicYear: e.target.value }))
                    }
                    placeholder="2083"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Classes Open for Registration ({settings.openClasses.length})</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_ADMISSION_CLASSES.map((cls) => {
                      const active = settings.openClasses.includes(cls);
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => toggleClass(cls)}
                          className={cn(
                            "text-xs px-2.5 py-1 rounded-full border transition-colors",
                            active
                              ? "bg-primary text-primary-foreground border-primary font-medium"
                              : "bg-background text-muted-foreground hover:border-primary/50"
                          )}
                        >
                          {cls}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="closed-msg">Message When Admissions Are Closed</Label>
                  <Textarea
                    id="closed-msg"
                    value={settings.admissionsClosedMessage}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        admissionsClosedMessage: e.target.value,
                      }))
                    }
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Custom Knowledge & FAQs */}
          <Card className="lg:col-span-6 h-fit">
            <CardHeader className="flex flex-row items-start sm:items-center justify-between gap-4 space-y-0">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-primary" /> Custom School Knowledge (FAQs)
                </CardTitle>
                <CardDescription className="mt-1">
                  Teach {settings.botName} extra answers (e.g., bus routes, fee structure, uniform, exam dates).
                </CardDescription>
              </div>
              <Dialog
                open={faqDialogOpen}
                onOpenChange={(open) => {
                  setFaqDialogOpen(open);
                  if (!open) resetFaqForm();
                }}
              >
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5 shrink-0" onClick={resetFaqForm}>
                    <Plus className="h-4 w-4" /> Add Q&A
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>
                      {editFaqId ? "Edit Custom Q&A" : `Teach ${settings.botName}`}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSaveFaq} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="faq-q">Sample Question</Label>
                      <Input
                        id="faq-q"
                        value={faqForm.question}
                        onChange={(e) => setFaqForm((p) => ({ ...p, question: e.target.value }))}
                        placeholder="e.g., What are the school bus routes?"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="faq-kw">Trigger Keywords (comma separated)</Label>
                      <Input
                        id="faq-kw"
                        value={faqForm.keywords}
                        onChange={(e) => setFaqForm((p) => ({ ...p, keywords: e.target.value }))}
                        placeholder="e.g., bus route, pickup, van, transport"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="faq-a">Bot Answer</Label>
                      <Textarea
                        id="faq-a"
                        value={faqForm.answer}
                        onChange={(e) => setFaqForm((p) => ({ ...p, answer: e.target.value }))}
                        placeholder="Write the exact response Mr. Shubhu should give..."
                        rows={4}
                        required
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={saveMutation.isPending}>
                      {saveMutation.isPending ? "Saving..." : editFaqId ? "Update Q&A" : "Save Q&A"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>

            <CardContent>
              {settings.customFaqs.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                  <HelpCircle className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm font-medium">No custom FAQs added yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {settings.botName} already knows your site's events, news, teachers, achievers, academics, contact info, and galleries. Add custom Q&As here for any extra details!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {settings.customFaqs.map((faq) => (
                    <div key={faq.id} className="rounded-lg border p-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm">{faq.question}</p>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => openEditFaq(faq)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete this Q&A?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  "{faq.question}" will be removed from {settings.botName}'s knowledge.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteFaq(faq.id)}>
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                      {faq.keywords && (
                        <p className="text-[11px] text-primary">Keywords: {faq.keywords}</p>
                      )}
                      <p className="text-xs text-muted-foreground whitespace-pre-line">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminChatbot;
