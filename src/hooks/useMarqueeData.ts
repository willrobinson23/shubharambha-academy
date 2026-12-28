import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  MARQUEE_HIGHLIGHTS_KEY,
  MARQUEE_SETTINGS_KEY,
  MarqueeCustomItem,
  MarqueeFeedItem,
  MarqueeSettings,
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

  const { data: events } = useQuery({
    queryKey: ["marquee-events", settings.eventsLimit],
    enabled: settings.enabled && settings.includeEvents,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("id, title, event_date")
        .order("event_date", { ascending: false })
        .limit(settings.eventsLimit);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: news } = useQuery({
    queryKey: ["marquee-news", settings.newsLimit],
    enabled: settings.enabled && settings.includeNews,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("news")
        .select("id, title, news_date")
        .order("news_date", { ascending: false })
        .limit(settings.newsLimit);
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const items = useMemo<MarqueeFeedItem[]>(() => {
    const activeCustom = highlights.filter((item) => item.active && item.title.trim().length > 0);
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

    const autoFeed: MarqueeFeedItem[] = [];

    if (settings.includeEvents && events) {
      for (const ev of events) {
        autoFeed.push({
          id: `event-${ev.id}`,
          title: ev.title,
          badge: "Event",
          type: "event",
          link: "/events",
          date: ev.event_date,
          source: "event",
        });
      }
    }

    if (settings.includeNews && news) {
      for (const item of news) {
        autoFeed.push({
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

    autoFeed.sort((a, b) => {
      const aTime = a.date ? new Date(a.date).getTime() : 0;
      const bTime = b.date ? new Date(b.date).getTime() : 0;
      return bTime - aTime;
    });

    return [...pinnedCustom, ...unpinnedCustom, ...autoFeed];
  }, [highlights, settings.includeEvents, settings.includeNews, events, news]);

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
