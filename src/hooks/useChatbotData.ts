import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  CHATBOT_SETTINGS_KEY,
  ChatbotSettings,
  parseChatbotSettings,
} from "@/lib/chatbot";
import { SchoolKnowledgeSnapshot } from "@/lib/chatbotEngine";
import { GALLERY_ALBUMS_KEY, parseGalleryAlbums } from "@/lib/galleryAlbums";
import { HIGHLIGHTED_ITEMS_KEY, parseHighlightedItems } from "@/lib/marquee";

export function useChatbotData(enableFullKnowledge = true) {
  const { data: statsRows, isLoading: statsLoading } = useQuery({
    queryKey: ["site-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("site_stats").select("*");
      return data || [];
    },
  });

  const settings = useMemo<ChatbotSettings>(() => {
    const raw = statsRows?.find((s) => s.key === CHATBOT_SETTINGS_KEY)?.value;
    return parseChatbotSettings(raw);
  }, [statsRows]);

  const { data: events } = useQuery({
    queryKey: ["chatbot-events"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data } = await supabase
        .from("events")
        .select("id, title, description, event_date")
        .order("event_date", { ascending: false })
        .limit(15);
      return data || [];
    },
  });

  const { data: news } = useQuery({
    queryKey: ["chatbot-news"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("news")
        .select("id, title, description, news_date")
        .order("news_date", { ascending: false })
        .limit(15);
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const { data: achievers } = useQuery({
    queryKey: ["chatbot-achievers"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("achievers")
        .select("id, name, passed_class, gpa")
        .order("created_at", { ascending: false })
        .limit(15);
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const { data: teamMembers } = useQuery({
    queryKey: ["chatbot-team"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data } = await supabase
        .from("team_members")
        .select("id, name, role")
        .order("created_at", { ascending: true });
      return data || [];
    },
  });

  const { data: supportStaff } = useQuery({
    queryKey: ["chatbot-support-staff"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_staff")
        .select("id, name, role")
        .order("created_at", { ascending: true });
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const { data: testimonials } = useQuery({
    queryKey: ["chatbot-testimonials"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data } = await supabase
        .from("testimonials")
        .select("id, name, role, quote")
        .eq("approved", true)
        .limit(10);
      return data || [];
    },
  });

  const knowledge = useMemo<SchoolKnowledgeSnapshot>(() => {
    const statsMap: Record<string, string> = {};
    for (const row of statsRows || []) {
      statsMap[row.key] = row.value;
    }
    const albums = parseGalleryAlbums(statsMap[GALLERY_ALBUMS_KEY]);
    const highlighted = parseHighlightedItems(statsMap[HIGHLIGHTED_ITEMS_KEY]);

    return {
      stats: statsMap,
      events: events || [],
      news: news || [],
      achievers: achievers || [],
      teamMembers: teamMembers || [],
      supportStaff: supportStaff || [],
      testimonials: testimonials || [],
      albums,
      highlightedEventIds: highlighted.eventIds,
      highlightedNewsIds: highlighted.newsIds,
    };
  }, [statsRows, events, news, achievers, teamMembers, supportStaff, testimonials]);

  return {
    settings,
    knowledge,
    isLoading: statsLoading,
  };
}
