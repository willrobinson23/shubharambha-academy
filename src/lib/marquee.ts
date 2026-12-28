export type MarqueeTheme = "royal" | "gold" | "midnight" | "glass";
export type MarqueeSpeed = "slow" | "normal" | "fast";
export type MarqueePlacement = "all_pages" | "home_only";
export type MarqueeCustomType = "highlight" | "news" | "notice" | "event";

export interface MarqueeCustomItem {
  id: string;
  title: string;
  description?: string;
  badge: string;
  type: MarqueeCustomType;
  link?: string;
  imageUrl?: string;
  active: boolean;
  pinned: boolean;
  showInMarquee?: boolean;
  showOnHome?: boolean;
  date?: string;
  createdAt: string;
}

export interface HighlightedItemsConfig {
  eventIds: string[];
  newsIds: string[];
}

export interface MarqueeSettings {
  enabled: boolean;
  badgeLabel: string;
  theme: MarqueeTheme;
  speed: MarqueeSpeed;
  pauseOnHover: boolean;
  placement: MarqueePlacement;
  includeEvents: boolean;
  eventsLimit: number;
  includeNews: boolean;
  newsLimit: number;
  showDates: boolean;
}

export interface MarqueeFeedItem {
  id: string;
  title: string;
  badge: string;
  type: MarqueeCustomType;
  link?: string;
  date?: string;
  source: "custom" | "event" | "news";
  pinned?: boolean;
}

export const MARQUEE_SETTINGS_KEY = "marquee_settings";
export const MARQUEE_HIGHLIGHTS_KEY = "marquee_highlights";
export const HIGHLIGHTED_ITEMS_KEY = "highlighted_items";

export const DEFAULT_MARQUEE_SETTINGS: MarqueeSettings = {
  enabled: true,
  badgeLabel: "Updates",
  theme: "royal",
  speed: "normal",
  pauseOnHover: true,
  placement: "all_pages",
  includeEvents: true,
  eventsLimit: 5,
  includeNews: true,
  newsLimit: 5,
  showDates: true,
};

export const MARQUEE_SPEED_BASE_SECONDS: Record<MarqueeSpeed, number> = {
  slow: 46,
  normal: 30,
  fast: 18,
};

export function parseMarqueeSettings(raw?: string | null): MarqueeSettings {
  if (!raw) return DEFAULT_MARQUEE_SETTINGS;
  try {
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_MARQUEE_SETTINGS,
      ...parsed,
      eventsLimit: clampLimit(parsed?.eventsLimit, DEFAULT_MARQUEE_SETTINGS.eventsLimit),
      newsLimit: clampLimit(parsed?.newsLimit, DEFAULT_MARQUEE_SETTINGS.newsLimit),
    };
  } catch {
    return DEFAULT_MARQUEE_SETTINGS;
  }
}

export function parseMarqueeHighlights(raw?: string | null): MarqueeCustomItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MarqueeCustomItem =>
        Boolean(item && typeof item.id === "string" && typeof item.title === "string")
    );
  } catch {
    return [];
  }
}

export function parseHighlightedItems(raw?: string | null): HighlightedItemsConfig {
  if (!raw) return { eventIds: [], newsIds: [] };
  try {
    const parsed = JSON.parse(raw);
    return {
      eventIds: Array.isArray(parsed?.eventIds)
        ? parsed.eventIds.filter((id: unknown): id is string => typeof id === "string")
        : [],
      newsIds: Array.isArray(parsed?.newsIds)
        ? parsed.newsIds.filter((id: unknown): id is string => typeof id === "string")
        : [],
    };
  } catch {
    return { eventIds: [], newsIds: [] };
  }
}

function clampLimit(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(10, Math.max(1, Math.round(num)));
}
