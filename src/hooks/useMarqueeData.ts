import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  HIGHLIGHTED_ITEMS_KEY,
  MARQUEE_HIGHLIGHTS_KEY,
  MARQUEE_SETTINGS_KEY,
  MarqueeCustomItem,
  MarqueeFeedItem,
  MarqueeSettings,
  parseHighlightedItems,
  parseMarqueeHighlights,
  parseMarqueeSettings,
} from "@/lib/marquee";

interface UseMarqueeDataOptions {
  overrideSettings?: MarqueeSettings;
  overrideHighlights?: MarqueeCustomItem[];
  ignorePlacement?: boolean;
}

export function useMarqueeData(options: UseMarqueeDataOptions = {}) {
  const location = useLocation();
  const { overrideSettings, overrideHighlights, ignorePlacement = false } = options;

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["site-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("site_stats").select("*");
      return data || [];
    },
  });

  const settings = useMemo(() => {
    if (overrideSettings) return overrideSettings;
    const raw = stats?.find((s) => s.key === MARQUEE_SETTINGS_KEY)?.value;
    return parseMarqueeSettings(raw);
  }, [overrideSettings, stats]);

  const highlights = useMemo(() => {
    if (overrideHighlights) return overrideHighlights;
    const raw = stats?.find((s) => s.key === MARQUEE_HIGHLIGHTS_KEY)?.value;
    return parseMarqueeHighlights(raw);
  }, [overrideHighlights, stats]);

  const highlightedRefs = useMemo(() => {
    const raw = stats?.find((s) => s.key === HIGHLIGHTED_ITEMS_KEY)?.value;
    return parseHighlightedItems(raw);
  }, [stats]);

  const { data: events } = useQuery({
    queryKey: ["marquee-events", settings.eventsLimit, highlightedRefs.eventIds.length],
    enabled: settings.enabled && (settings.includeEvents || highlightedRefs.eventIds.length > 0),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("id, title, event_date")
        .order("event_date", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: news } = useQuery({
    queryKey: ["marquee-news", settings.newsLimit, highlightedRefs.newsIds.length],
    enabled: settings.enabled && (settings.includeNews || highlightedRefs.newsIds.length > 0),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("news")
        .select("id, title, news_date")
        .order("news_date", { ascending: false })
        .limit(20);
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const items = useMemo<MarqueeFeedItem[]>(() => {
    const activeCustom = highlights.filter(
      (item) => item.active && item.showInMarquee !== false && item.title.trim().length > 0
    );
    const pinnedCustom: MarqueeFeedItem[] = activeCustom
      .filter((item) => item.pinned)
      .map((item) => ({
        id: `custom-${item.id}`,
        title: item.title,
        badge: item.badge || defaultBadgeForType(item.type),
        type: item.type,
        link: item.link,
        date: item.date,
        source: "custom",
        pinned: true,
      }));

    const unpinnedCustom: MarqueeFeedItem[] = activeCustom
      .filter((item) => !item.pinned)
      .map((item) => ({
        id: `custom-${item.id}`,
        title: item.title,
        badge: item.badge || defaultBadgeForType(item.type),
        type: item.type,
        link: item.link,
        date: item.date,
        source: "custom",
        pinned: false,
      }));

    const highlightedAutoFeed: MarqueeFeedItem[] = [];
    const regularAutoFeed: MarqueeFeedItem[] = [];

    if (events) {
      const highlightedSet = new Set(highlightedRefs.eventIds);
      let regularAdded = 0;
      for (const ev of events) {
        if (highlightedSet.has(ev.id)) {
          highlightedAutoFeed.push({
            id: `event-${ev.id}`,
            title: ev.title,
            badge: "Featured Event",
            type: "event",
            link: `/events#event-${ev.id}`,
            date: ev.event_date,
            source: "event",
            pinned: true,
          });
        } else if (settings.includeEvents && regularAdded < settings.eventsLimit) {
          regularAdded += 1;
          regularAutoFeed.push({
            id: `event-${ev.id}`,
            title: ev.title,
            badge: "Event",
            type: "event",
            link: `/events#event-${ev.id}`,
            date: ev.event_date,
            source: "event",
          });
        }
      }
    }

    if (news) {
      const highlightedSet = new Set(highlightedRefs.newsIds);
      let regularAdded = 0;
      for (const item of news) {
        if (highlightedSet.has(item.id)) {
          highlightedAutoFeed.push({
            id: `news-${item.id}`,
            title: item.title,
            badge: "Featured News",
            type: "news",
            link: `/news#news-${item.id}`,
            date: item.news_date,
            source: "news",
            pinned: true,
          });
        } else if (settings.includeNews && regularAdded < settings.newsLimit) {
          regularAdded += 1;
          regularAutoFeed.push({
            id: `news-${item.id}`,
            title: item.title,
            badge: "News",
            type: "news",
            link: "/news",
            date: item.news_date,
            source: "news",
          });
        }
      }
    }

    regularAutoFeed.sort((a, b) => {
      const aTime = a.date ? new Date(a.date).getTime() : 0;
      const bTime = b.date ? new Date(b.date).getTime() : 0;
      return bTime - aTime;
    });

    return [...pinnedCustom, ...highlightedAutoFeed, ...unpinnedCustom, ...regularAutoFeed];
  }, [
    highlights,
    highlightedRefs.eventIds,
    highlightedRefs.newsIds,
    settings.includeEvents,
    settings.eventsLimit,
    settings.includeNews,
    settings.newsLimit,
    events,
    news,
  ]);

  const matchesPlacement =
    ignorePlacement || settings.placement === "all_pages" || location.pathname === "/";

  const isVisible = settings.enabled && matchesPlacement && items.length > 0;

  return {
    settings,
    highlights,
    items,
    isVisible,
    isLoading: statsLoading,
  };
}

function defaultBadgeForType(type: MarqueeCustomItem["type"]): string {
  switch (type) {
    case "news":
      return "News";
    case "notice":
      return "Notice";
    case "event":
      return "Event";
    default:
      return "Highlight";
  }
}
