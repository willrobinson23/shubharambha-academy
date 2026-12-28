import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Card, CardContent } from "@/components/ui/card";
import {
  Carousel,
  CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
  isActive = true,
}: {
  video: HomeVideoItem;
  autoplay: boolean;
  isActive?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const embed = getVideoEmbedInfo(video.videoUrl);

  useEffect(() => {
    if (!isActive && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, [isActive]);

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
      ref={videoRef}
      key={video.id}
      src={embed.src}
      controls
      autoPlay={autoplay && isActive}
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

  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (!carouselApi) return;

    const handleSelect = () => {
      setCurrentSlide(carouselApi.selectedScrollSnap());
    };

    handleSelect();
    carouselApi.on("select", handleSelect);
    carouselApi.on("reInit", handleSelect);

    return () => {
      carouselApi.off("select", handleSelect);
      carouselApi.off("reInit", handleSelect);
    };
  }, [carouselApi]);

  if (!settings.enabled || activeVideos.length === 0) {
    return null;
  }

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
            <div className="max-w-4xl mx-auto relative">
              <Carousel
                setApi={setCarouselApi}
                opts={{ align: "center", loop: activeVideos.length > 1 }}
                className="w-full"
              >
                <CarouselContent>
                  {activeVideos.map((video, idx) => (
                    <CarouselItem key={video.id}>
                      <div className="space-y-4">
                        <div className="rounded-2xl overflow-hidden shadow-2xl border-4 border-white/50 relative bg-black aspect-video">
                          <VideoPlayerFrame
                            video={video}
                            autoplay={idx === 0 && settings.autoplayFeatured}
                            isActive={idx === currentSlide}
                          />
                        </div>

                        {(activeVideos.length > 1 || video.description) && (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                            <div>
                              <h3 className="font-display font-semibold text-lg sm:text-xl">
                                {video.title}
                              </h3>
                              {video.description && (
                                <p className="text-sm text-muted-foreground mt-0.5">
                                  {video.description}
                                </p>
                              )}
                            </div>
                            {activeVideos.length > 1 && (
                              <span className="text-xs font-medium text-muted-foreground shrink-0">
                                {idx + 1} / {activeVideos.length}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </CarouselItem>
                  ))}
                </CarouselContent>

                {activeVideos.length > 1 && (
                  <>
                    <CarouselPrevious className="hidden md:flex -left-12 lg:-left-16 h-11 w-11 border-2 hover:bg-primary hover:text-white" />
                    <CarouselNext className="hidden md:flex -right-12 lg:-right-16 h-11 w-11 border-2 hover:bg-primary hover:text-white" />
                  </>
                )}
              </Carousel>

              {activeVideos.length > 1 && (
                <div className="mt-5 flex items-center justify-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="md:hidden h-8 w-8 rounded-full"
                    onClick={() => carouselApi?.scrollPrev()}
                    aria-label="Previous video"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>

                  <div className="flex items-center gap-1.5">
                    {activeVideos.map((video, idx) => (
                      <button
                        key={video.id}
                        type="button"
                        aria-label={`Go to video ${idx + 1}: ${video.title}`}
                        onClick={() => carouselApi?.scrollTo(idx)}
                        className={cn(
                          "h-2.5 rounded-full transition-all duration-300",
                          idx === currentSlide
                            ? "w-7 bg-primary"
                            : "w-2.5 bg-primary/25 hover:bg-primary/50"
                        )}
                      />
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="md:hidden h-8 w-8 rounded-full"
                    onClick={() => carouselApi?.scrollNext()}
                    aria-label="Next video"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </ScrollReveal>
        )}
      </div>
    </section>
  );
};
