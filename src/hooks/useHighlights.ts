import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  HIGHLIGHTED_ITEMS_KEY,
  HighlightedItemsConfig,
  MARQUEE_HIGHLIGHTS_KEY,
  parseHighlightedItems,
  parseMarqueeHighlights,
} from "@/lib/marquee";
import { useToast } from "@/hooks/use-toast";

export function useHighlights() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: stats } = useQuery({
    queryKey: ["site-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("site_stats").select("*");
      return data || [];
    },
  });

  const highlighted = useMemo<HighlightedItemsConfig>(() => {
    const raw = stats?.find((s) => s.key === HIGHLIGHTED_ITEMS_KEY)?.value;
    return parseHighlightedItems(raw);
  }, [stats]);

  const customHighlights = useMemo(() => {
    const raw = stats?.find((s) => s.key === MARQUEE_HIGHLIGHTS_KEY)?.value;
    return parseMarqueeHighlights(raw);
  }, [stats]);

  const updateMutation = useMutation({
    mutationFn: async (next: HighlightedItemsConfig) => {
      const { error } = await supabase
        .from("site_stats")
        .upsert(
          { key: HIGHLIGHTED_ITEMS_KEY, value: JSON.stringify(next) },
          { onConflict: "key" }
        );
      if (error) throw error;
      return next;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["site-stats"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to update highlight",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const toggleHighlight = (kind: "event" | "news", id: string) => {
    const listKey = kind === "event" ? "eventIds" : "newsIds";
    const current = highlighted[listKey];
    const exists = current.includes(id);
    const nextList = exists ? current.filter((x) => x !== id) : [id, ...current];
    const nextConfig: HighlightedItemsConfig = {
      ...highlighted,
      [listKey]: nextList,
    };

    updateMutation.mutate(nextConfig, {
      onSuccess: () => {
        toast({
          title: exists
            ? `${kind === "event" ? "Event" : "News"} unhighlighted`
            : `${kind === "event" ? "Event" : "News"} highlighted on Home & Marquee!`,
        });
      },
    });
  };

  return {
    eventIds: highlighted.eventIds,
    newsIds: highlighted.newsIds,
    customHighlights,
    isEventHighlighted: (id: string) => highlighted.eventIds.includes(id),
    isNewsHighlighted: (id: string) => highlighted.newsIds.includes(id),
    toggleHighlight,
    isUpdating: updateMutation.isPending,
  };
}
