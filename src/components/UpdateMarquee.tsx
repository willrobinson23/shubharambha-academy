import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { format, isValid, parseISO } from "date-fns";
import {
  ArrowUpRight,
  Calendar,
  Megaphone,
  Newspaper,
  Pause,
  Pin,
  Play,
  Sparkles,
  Bell,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useMarqueeData } from "@/hooks/useMarqueeData";
import {
  MARQUEE_SPEED_BASE_SECONDS,
  MarqueeCustomItem,
  MarqueeFeedItem,
  MarqueeSettings,
  MarqueeTheme,
} from "@/lib/marquee";

interface UpdateMarqueeProps {
  previewSettings?: MarqueeSettings;
  previewHighlights?: MarqueeCustomItem[];
  isPreview?: boolean;
  className?: string;
}

const THEME_STYLES: Record<
  MarqueeTheme,
  {
    wrapper: string;
    labelBox: string;
    labelDot: string;
    itemHover: string;
    dateText: string;
    separator: string;
    controlBtn: string;
  }
> = {
  royal: {
    wrapper:
      "bg-gradient-to-r from-[#0b132b] via-[#1d4ed8] to-[#0b132b] text-white border-b border-gold/30 shadow-sm",
    labelBox:
      "bg-gold text-zinc-950 shadow-sm ring-1 ring-white/20",
    labelDot: "bg-red-600",
    itemHover: "hover:bg-white/10",
    dateText: "text-blue-200/80",
    separator: "text-gold/60",
    controlBtn: "bg-white/10 hover:bg-white/20 text-white border-white/15",
  },
  gold: {
    wrapper:
      "bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-400 text-zinc-950 border-b border-amber-600/30 shadow-sm",
    labelBox:
      "bg-zinc-950 text-amber-300 shadow-sm ring-1 ring-black/10",
    labelDot: "bg-amber-400",
    itemHover: "hover:bg-black/10",
    dateText: "text-zinc-800/80",
    separator: "text-zinc-900/40",
    controlBtn: "bg-black/10 hover:bg-black/20 text-zinc-950 border-black/15",
  },
  midnight: {
    wrapper:
      "bg-zinc-950 text-zinc-100 border-b border-white/10 shadow-sm",
    labelBox:
      "bg-primary text-primary-foreground shadow-sm ring-1 ring-white/10",
    labelDot: "bg-emerald-400",
    itemHover: "hover:bg-white/10",
    dateText: "text-zinc-400",
    separator: "text-zinc-600",
    controlBtn: "bg-white/10 hover:bg-white/15 text-zinc-200 border-white/10",
  },
  glass: {
    wrapper:
      "bg-background/95 backdrop-blur-md text-foreground border-b border-border shadow-sm",
    labelBox:
      "bg-primary text-primary-foreground shadow-sm",
    labelDot: "bg-gold",
    itemHover: "hover:bg-muted",
    dateText: "text-muted-foreground",
    separator: "text-muted-foreground/40",
    controlBtn: "bg-muted hover:bg-muted/80 text-foreground border-border",
  },
};

function getBadgeStyle(type: MarqueeFeedItem["type"], theme: MarqueeTheme): string {
  if (theme === "gold") {
    switch (type) {
      case "highlight":
        return "bg-zinc-950 text-amber-300";
      case "event":
        return "bg-blue-950 text-blue-100";
      case "news":
        return "bg-emerald-950 text-emerald-100";
      case "notice":
        return "bg-rose-950 text-rose-100";
    }
  }
  if (theme === "glass") {
    switch (type) {
      case "highlight":
        return "bg-amber-500/15 text-amber-700 border border-amber-500/30";
      case "event":
        return "bg-primary/10 text-primary border border-primary/20";
      case "news":
        return "bg-emerald-500/15 text-emerald-700 border border-emerald-500/30";
      case "notice":
        return "bg-rose-500/15 text-rose-700 border border-rose-500/30";
    }
  }
  switch (type) {
    case "highlight":
      return "bg-gold text-zinc-950";
    case "event":
      return "bg-sky-400/20 text-sky-200 border border-sky-300/30";
    case "news":
      return "bg-emerald-400/20 text-emerald-200 border border-emerald-300/30";
    case "notice":
      return "bg-rose-400/25 text-rose-100 border border-rose-300/30";
  }
}

function getTypeIcon(type: MarqueeFeedItem["type"]) {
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

function formatSafeDate(dateStr?: string): string | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  if (isValid(parsed)) {
    return format(parsed, "MMM d");
  }
  const fallback = new Date(dateStr);
  return isValid(fallback) ? format(fallback, "MMM d") : null;
}

export const UpdateMarquee = ({
  previewSettings,
  previewHighlights,
  isPreview = false,
  className,
}: UpdateMarqueeProps) => {
  const [paused, setPaused] = useState(false);
  const { settings, items, isVisible } = useMarqueeData({
    overrideSettings: previewSettings,
    overrideHighlights: previewHighlights,
    ignorePlacement: isPreview,
  });

  if (!isPreview && !isVisible) {
    return null;
  }

  if (isPreview && (!settings.enabled || items.length === 0)) {
    return (
      <div className={cn("rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground", className)}>
        {!settings.enabled
          ? "Marquee is currently disabled."
          : "No marquee items to display. Enable events/news or add a custom highlight."}
      </div>
    );
  }

  const themeStyle = THEME_STYLES[settings.theme] || THEME_STYLES.royal;
  const repeatCount = Math.max(1, Math.ceil(6 / items.length));
  const segmentItems = Array.from({ length: repeatCount }, () => items).flat();
  const baseSeconds = MARQUEE_SPEED_BASE_SECONDS[settings.speed] || 30;
  const durationSeconds = Math.max(14, Math.round((baseSeconds * segmentItems.length) / 6));

  const renderItem = (item: MarqueeFeedItem, copyIdx: number, itemIdx: number) => {
    const TypeIcon = getTypeIcon(item.type);
    const formattedDate = settings.showDates ? formatSafeDate(item.date) : null;

    const inner = (
      <span
        className={cn(
          "inline-flex items-center gap-2 px-2.5 py-1 rounded-full transition-colors duration-200 whitespace-nowrap",
          item.link && themeStyle.itemHover
        )}
      >
        <span
          className={cn(
            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-wider shrink-0",
            getBadgeStyle(item.type, settings.theme)
          )}
        >
          {item.pinned ? <Pin className="h-2.5 w-2.5" /> : <TypeIcon className="h-2.5 w-2.5" />}
          {item.badge}
        </span>
        <span className="text-xs sm:text-sm font-medium tracking-tight">{item.title}</span>
        {formattedDate && (
          <span className={cn("text-[11px] font-normal shrink-0", themeStyle.dateText)}>
            • {formattedDate}
          </span>
        )}
        {item.link && <ArrowUpRight className="h-3.5 w-3.5 opacity-70 shrink-0" />}
      </span>
    );

    const key = `${copyIdx}-${itemIdx}-${item.id}`;
    const isExternal = item.link?.startsWith("http");

    return (
      <div key={key} className="inline-flex items-center shrink-0">
        {item.link ? (
          isExternal ? (
            <a
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-full"
            >
              {inner}
            </a>
          ) : (
            <Link
              to={item.link}
              className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-full"
            >
              {inner}
            </Link>
          )
        ) : (
          inner
        )}
        <span aria-hidden="true" className={cn("mx-3 text-xs select-none", themeStyle.separator)}>
          ✦
        </span>
      </div>
    );
  };

  return (
    <div
      role="region"
      aria-label="Latest school updates and announcements"
      className={cn(
        "w-full overflow-hidden",
        isPreview ? "relative z-30" : "fixed top-16 md:top-20 left-0 right-0 z-40",
        themeStyle.wrapper,
        className
      )}
    >
      <div className="container mx-auto px-3 sm:px-4 h-11 flex items-center gap-2 sm:gap-3">
        {/* Sticky Left Live Badge */}
        <div
          className={cn(
            "shrink-0 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold uppercase tracking-wider select-none",
            themeStyle.labelBox
          )}
        >
          <span className="relative flex h-2 w-2">
            <span
              className={cn(
                "animate-ping absolute inline-flex h-full w-full rounded-full opacity-75",
                themeStyle.labelDot
              )}
            />
            <span className={cn("relative inline-flex rounded-full h-2 w-2", themeStyle.labelDot)} />
          </span>
          <Megaphone className="h-3 w-3 hidden sm:inline-block" />
          <span className="max-w-[110px] sm:max-w-none truncate">
            {settings.badgeLabel || "Updates"}
          </span>
        </div>

        {/* Scrolling Track */}
        <div
          className="flex-1 min-w-0 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_18px,black_calc(100%-18px),transparent)]"
        >
          <div
            style={
              {
                "--marquee-duration": `${durationSeconds}s`,
                animationPlayState: paused ? "paused" : undefined,
              } as CSSProperties
            }
            className={cn(
              "flex w-max items-center animate-marquee-track",
              settings.pauseOnHover && "hover:[animation-play-state:paused]"
            )}
          >
            {[0, 1].map((copyIdx) => (
              <div
                key={copyIdx}
                aria-hidden={copyIdx === 1}
                className="flex items-center shrink-0"
              >
                {segmentItems.map((item, itemIdx) => renderItem(item, copyIdx, itemIdx))}
              </div>
            ))}
          </div>
        </div>

        {/* Pause / Play Control */}
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Resume marquee" : "Pause marquee"}
          title={paused ? "Resume marquee" : "Pause marquee"}
          className={cn(
            "shrink-0 h-7 w-7 rounded-full border inline-flex items-center justify-center transition-colors",
            themeStyle.controlBtn
          )}
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        </button>
      </div>
    </div>
  );
};
