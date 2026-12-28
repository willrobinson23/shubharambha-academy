import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Play, Film } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Card, CardContent } from "@/components/ui/card";
import {
  HOME_VIDEOS_LIST_KEY,
  HOME_VIDEOS_SETTINGS_KEY,
  HomeVideoItem,
  getVideoEmbedInfo,
  parseHomeVideosList,
  parseHomeVideosSettings,
} from "@/lib/videos";
import { cn } from "@/lib/utils";

function VideoPlayerFrame({
  video,
  autoplay,
}: {
  video: HomeVideoItem;
  autoplay: boolean;
}) {
  const embed = getVideoEmbedInfo(video.videoUrl);

  if (embed.kind === "youtube") {
    return (
      <iframe
        key={video.id}
        src={embed.src}
        title={video.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="w-full h-full border-0"
      />
    );
  }

  return (
    <video
      key={video.id}
      src={embed.src}
      controls
      autoPlay={autoplay}
      muted={autoplay}
      loop={autoplay}
      playsInline
      poster={video.posterUrl || undefined}
      className="w-full h-full object-cover"
    >
      Your browser does not support the video tag.
    </video>
  );
}

function renderSplitHeading(title: string) {
  const parts = title.trim().split(/\s+/);
  if (parts.length <= 1) {
    return <span className="text-primary">{title}</span>;
  }
  const last = parts.pop();
  return (
    <>
      {parts.join(" ")} <span className="text-primary">{last}</span>
    </>
  );
}

export const ExploreVideosSection = () => {
  const { data: stats } = useQuery({
    queryKey: ["site-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("site_stats").select("*");
      return data || [];
    },
  });

  const settings = useMemo(
    () => parseHomeVideosSettings(stats?.find((s) => s.key === HOME_VIDEOS_SETTINGS_KEY)?.value),
    [stats]
  );

  const activeVideos = useMemo(() => {
    const rawList = stats?.find((s) => s.key === HOME_VIDEOS_LIST_KEY)?.value;
    const list = parseHomeVideosList(rawList).filter((v) => v.active && v.videoUrl.trim().length > 0);
    return [...list.filter((v) => v.featured), ...list.filter((v) => !v.featured)];
  }, [stats]);

  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (activeVideos.length > 0 && !activeVideos.some((v) => v.id === selectedId)) {
      setSelectedId(activeVideos[0].id);
    }
  }, [activeVideos, selectedId]);

  if (!settings.enabled || activeVideos.length === 0) {
    return null;
  }

  const currentVideo = activeVideos.find((v) => v.id === selectedId) || activeVideos[0];

  return (
    <section className="py-12 sm:py-20 bg-zinc-950/5">
      <div className="container mx-auto px-4">
        <ScrollReveal>
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold">
              {renderSplitHeading(settings.title || "Explore Us")}
            </h2>
            {settings.subtitle && (
              <p className="text-muted-foreground mt-3 max-w-xl mx-auto">
                {settings.subtitle}
              </p>
            )}
          </div>
        </ScrollReveal>

        {settings.layout === "grid" && activeVideos.length > 1 ? (
          <div
            className={cn(
              "grid grid-cols-1 gap-6 mx-auto",
              activeVideos.length === 2
                ? "md:grid-cols-2 max-w-5xl"
                : "md:grid-cols-2 lg:grid-cols-3 max-w-6xl"
            )}
          >
            {activeVideos.map((video, idx) => (
              <ScrollReveal key={video.id} delay={Math.min(idx, 3) * 0.08}>
                <Card className="overflow-hidden border-border/60 shadow-lg hover:shadow-xl transition-shadow h-full flex flex-col">
                  <div className="relative bg-black aspect-video w-full">
                    <VideoPlayerFrame
                      video={video}
                      autoplay={idx === 0 && settings.autoplayFeatured}
                    />
                  </div>
                  <CardContent className="p-4 sm:p-5 flex-1">
                    <h3 className="font-display font-semibold text-base sm:text-lg">
                      {video.title}
                    </h3>
                    {video.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {video.description}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </ScrollReveal>
            ))}
          </div>
        ) : (
          <ScrollReveal delay={0.15}>
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="rounded-2xl overflow-hidden shadow-2xl border-4 border-white/50 relative bg-black aspect-video">
                <VideoPlayerFrame
                  video={currentVideo}
                  autoplay={
                    currentVideo.id === activeVideos[0].id && settings.autoplayFeatured
                  }
                />
              </div>

              {(activeVideos.length > 1 || currentVideo.description) && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                  <div>
                    <h3 className="font-display font-semibold text-lg sm:text-xl">
                      {currentVideo.title}
                    </h3>
                    {currentVideo.description && (
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {currentVideo.description}
                      </p>
                    )}
                  </div>
                  {activeVideos.length > 1 && (
                    <span className="text-xs font-medium text-muted-foreground shrink-0">
                      {activeVideos.findIndex((v) => v.id === currentVideo.id) + 1} of{" "}
                      {activeVideos.length} videos
                    </span>
                  )}
                </div>
              )}

              {activeVideos.length > 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                  {activeVideos.map((video) => {
                    const isSelected = video.id === currentVideo.id;
                    const embed = getVideoEmbedInfo(video.videoUrl);
                    const thumb = video.posterUrl || embed.autoPoster;

                    return (
                      <button
                        key={video.id}
                        type="button"
                        onClick={() => setSelectedId(video.id)}
                        className={cn(
                          "group text-left rounded-xl border p-3 transition-all duration-200 flex items-center gap-3 bg-background",
                          isSelected
                            ? "border-primary ring-2 ring-primary/25 shadow-md"
                            : "border-border/60 hover:border-primary/40 hover:shadow-sm"
                        )}
                      >
                        <div className="relative h-16 w-24 rounded-lg overflow-hidden bg-zinc-900 shrink-0 flex items-center justify-center">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={video.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <Film className="h-6 w-6 text-white/60" />
                          )}
                          <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                            <span
                              className={cn(
                                "h-7 w-7 rounded-full flex items-center justify-center transition-colors",
                                isSelected
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-white/90 text-zinc-950"
                              )}
                            >
                              <Play className="h-3.5 w-3.5 ml-0.5" />
                            </span>
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          {isSelected && (
                            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-primary mb-0.5">
                              Now Playing
                            </span>
                          )}
                          <p className="font-medium text-sm text-foreground line-clamp-1">
                            {video.title}
                          </p>
                          {video.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                              {video.description}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </ScrollReveal>
        )}
      </div>
    </section>
  );
};
