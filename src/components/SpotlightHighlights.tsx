import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { format, isValid, parseISO } from "date-fns";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Calendar,
  Maximize2,
  Newspaper,
  Sparkles,
  Star,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollReveal } from "@/components/ScrollReveal";
import { cn } from "@/lib/utils";
import { MarqueeCustomType } from "@/lib/marquee";

export interface SpotlightItem {
  id: string;
  title: string;
  description?: string | null;
  badge: string;
  type: MarqueeCustomType;
  imageUrl?: string | null;
  date?: string | null;
  link?: string | null;
  source: "custom" | "event" | "news";
}

interface SpotlightHighlightsProps {
  items: SpotlightItem[];
  onImageClick?: (imageUrl: string) => void;
  onReadMore?: (item: SpotlightItem) => void;
}

function formatSafeDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  if (isValid(parsed)) return format(parsed, "MMMM d, yyyy");
  const fallback = new Date(dateStr);
  return isValid(fallback) ? format(fallback, "MMMM d, yyyy") : null;
}

function getTypeIcon(type: MarqueeCustomType) {
  switch (type) {
    case "event":
      return Calendar;
    case "news":
      return Newspaper;
    case "notice":
      return Bell;
    default:
      return Sparkles;
  }
}

export const SpotlightHighlights = ({
  items,
  onImageClick,
  onReadMore,
}: SpotlightHighlightsProps) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(0);
    }
  }, [items.length, activeIndex]);

  useEffect(() => {
    if (items.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [items.length, isPaused]);

  if (items.length === 0) return null;

  const activeItem = items[activeIndex] || items[0];
  const ActiveIcon = getTypeIcon(activeItem.type);
  const formattedDate = formatSafeDate(activeItem.date);
  const isExternalLink = activeItem.link?.startsWith("http");

  return (
    <section className="py-12 sm:py-16 bg-gradient-to-b from-primary/[0.04] via-gold/[0.04] to-background border-y border-gold/20">
      <div className="container mx-auto px-4">
        <ScrollReveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 text-amber-700 dark:text-gold text-xs font-bold uppercase tracking-wider mb-3 border border-gold/30">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                Spotlight & Highlights
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold">
                Featured <span className="text-primary">Highlights</span>
              </h2>
              <p className="text-muted-foreground mt-1.5 text-sm sm:text-base">
                Key announcements, featured events, and important school stories.
              </p>
            </div>
            {items.length > 1 && (
              <div className="flex items-center gap-1.5">
                {items.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`View highlight ${idx + 1}: ${item.title}`}
                    onClick={() => setActiveIndex(idx)}
                    className={cn(
                      "h-2 rounded-full transition-all duration-300",
                      idx === activeIndex
                        ? "w-7 bg-primary"
                        : "w-2 bg-primary/25 hover:bg-primary/50"
                    )}
                  />
                ))}
              </div>
            )}
          </div>
        </ScrollReveal>

        <div
          className={cn(
            "grid grid-cols-1 gap-6 items-stretch",
            items.length > 1 && "lg:grid-cols-12"
          )}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Main Featured Card */}
          <Card
            className={cn(
              "overflow-hidden border-gold/40 shadow-xl bg-background/95 backdrop-blur-sm",
              items.length > 1 ? "lg:col-span-7" : "max-w-5xl mx-auto w-full"
            )}
          >
            <div className="grid grid-cols-1 md:grid-cols-12 h-full">
              {/* Visual / Image */}
              <div
                className={cn(
                  "md:col-span-5 relative min-h-[220px] md:min-h-[300px] overflow-hidden bg-muted",
                  activeItem.imageUrl && onImageClick && "cursor-pointer group"
                )}
                onClick={() => {
                  if (activeItem.imageUrl && onImageClick) {
                    onImageClick(activeItem.imageUrl);
                  }
                }}
              >
                {activeItem.imageUrl ? (
                  <>
                    <img
                      src={activeItem.imageUrl}
                      alt={activeItem.title}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-medium backdrop-blur-sm opacity-90 group-hover:opacity-100">
                      <Maximize2 className="h-3 w-3" /> View Image
                    </span>
                  </>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0b132b] via-[#1d4ed8] to-amber-500/80 flex flex-col items-center justify-center p-6 text-white text-center">
                    <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center mb-3 border border-white/20">
                      <ActiveIcon className="h-7 w-7 text-gold" />
                    </div>
                    <span className="text-xs uppercase tracking-widest text-white/80 font-semibold">
                      {activeItem.badge}
                    </span>
                  </div>
                )}

                <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gold text-zinc-950 text-[11px] font-bold uppercase tracking-wider shadow-md">
                  <Star className="h-3 w-3 fill-zinc-950" /> Featured
                </span>
              </div>

              {/* Content */}
              <CardContent className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                      <ActiveIcon className="h-3 w-3" />
                      {activeItem.badge}
                    </span>
                    {formattedDate && (
                      <span className="text-xs font-semibold text-gold uppercase tracking-wider">
                        {formattedDate}
                      </span>
                    )}
                  </div>

                  <h3 className="text-xl sm:text-2xl font-display font-bold leading-snug text-foreground">
                    {activeItem.title}
                  </h3>

                  {activeItem.description ? (
                    <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed whitespace-pre-line line-clamp-5">
                      {activeItem.description}
                    </p>
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground italic">
                      Click below to view full details for this highlighted update.
                    </p>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-border/60 flex flex-wrap items-center gap-3">
                  {onReadMore && (
                    <Button
                      size="sm"
                      variant="default"
                      className="gap-1.5"
                      onClick={() => onReadMore(activeItem)}
                    >
                      <BookOpen className="h-3.5 w-3.5" /> Read Full Details
                    </Button>
                  )}
                  {activeItem.link && (
                    isExternalLink ? (
                      <a
                        href={activeItem.link}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button size="sm" variant="outline" className="gap-1.5">
                          Open Link <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </a>
                    ) : (
                      <Link to={activeItem.link}>
                        <Button size="sm" variant="outline" className="gap-1.5">
                          View Section <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    )
                  )}
                </div>
              </CardContent>
            </div>
          </Card>

          {/* Selector Queue when multiple highlights exist */}
          {items.length > 1 && (
            <div className="lg:col-span-5 flex flex-col gap-3 max-h-[380px] overflow-y-auto pr-1">
              {items.map((item, idx) => {
                const ItemIcon = getTypeIcon(item.type);
                const isSelected = idx === activeIndex;
                const itemDate = formatSafeDate(item.date);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={cn(
                      "w-full text-left rounded-xl border p-3.5 transition-all duration-200 flex items-start gap-3.5",
                      isSelected
                        ? "bg-background border-primary shadow-md ring-1 ring-primary/30"
                        : "bg-background/70 border-border/60 hover:bg-background hover:border-primary/40"
                    )}
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-16 w-16 rounded-lg object-cover shrink-0 border"
                      />
                    ) : (
                      <div
                        className={cn(
                          "h-16 w-16 rounded-lg shrink-0 flex items-center justify-center",
                          isSelected
                            ? "bg-primary text-primary-foreground"
                            : "bg-primary/10 text-primary"
                        )}
                      >
                        <ItemIcon className="h-6 w-6" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gold/15 text-amber-700 dark:text-gold">
                          {item.badge}
                        </span>
                        {itemDate && (
                          <span className="text-[11px] text-muted-foreground truncate">
                            {itemDate}
                          </span>
                        )}
                      </div>
                      <p className="font-display font-semibold text-sm text-foreground line-clamp-1">
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
