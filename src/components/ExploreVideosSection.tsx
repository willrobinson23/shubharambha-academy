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
import { Slider } from "@/components/ui/slider";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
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
    const el = videoRef.current;
    if (!el) return;
    if (isActive && autoplay) {
      el.muted = true;
      el.play().catch(() => {});
    } else if (!isActive && !el.paused) {
      el.pause();
    }
  }, [isActive, autoplay]);

  if (embed.kind === "youtube") {
    const src = isActive && autoplay ? `${embed.src}&autoplay=1&mute=1` : embed.src;
    return (
      <iframe
        key={`${video.id}-${isActive ? "active" : "idle"}`}
        src={src}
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
            <div className={cn("mx-auto relative", activeVideos.length > 1 ? "max-w-6xl" : "max-w-4xl")}>
              <Carousel
                setApi={setCarouselApi}
                opts={{ align: "center", loop: activeVideos.length > 1 }}
                className="w-full"
              >
                <CarouselContent className={activeVideos.length > 1 ? "-ml-3 md:-ml-6" : ""}>
                  {activeVideos.map((video, idx) => {
                    const isActive = idx === currentSlide;
                    return (
                      <CarouselItem
                        key={video.id}
                        className={
                          activeVideos.length > 1
                            ? "pl-3 md:pl-6 basis-[88%] sm:basis-[82%] md:basis-[74%]"
                            : ""
                        }
                      >
                        <div
                          className={cn(
                            "space-y-4 transition-all duration-300",
                            activeVideos.length > 1 && !isActive && "opacity-60 scale-[0.94] hover:opacity-85"
                          )}
                        >
                          <div
                            className={cn(
                              "rounded-2xl overflow-hidden shadow-2xl border-4 relative bg-black aspect-video transition-colors",
                              isActive ? "border-primary/40" : "border-white/40"
                            )}
                          >
                            <VideoPlayerFrame
                              video={video}
                              autoplay={settings.autoplayFeatured}
                              isActive={isActive}
                            />
                            {activeVideos.length > 1 && !isActive && (
                              <button
                                type="button"
                                aria-label={`Focus video: ${video.title}`}
                                onClick={() => carouselApi?.scrollTo(idx)}
                                className="absolute inset-0 z-10 bg-black/20 hover:bg-black/10 transition-colors flex items-center justify-center cursor-pointer"
                              >
                                <span className="h-12 w-12 rounded-full bg-white/90 text-zinc-950 flex items-center justify-center shadow-lg">
                                  <Play className="h-5 w-5 ml-0.5" />
                                </span>
                              </button>
                            )}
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
                                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary shrink-0 w-fit">
                                  {idx + 1} / {activeVideos.length}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </CarouselItem>
                    );
                  })}
                </CarouselContent>

                {activeVideos.length > 1 && (
                  <>
                    <CarouselPrevious className="left-2 md:-left-4 lg:-left-6 h-10 w-10 border-2 bg-background/90 backdrop-blur-sm hover:bg-primary hover:text-white shadow-lg" />
                    <CarouselNext className="right-2 md:-right-4 lg:-right-6 h-10 w-10 border-2 bg-background/90 backdrop-blur-sm hover:bg-primary hover:text-white shadow-lg" />
                  </>
                )}
              </Carousel>

              {activeVideos.length > 1 && (
                <div className="mt-6 max-w-4xl mx-auto">
                  {/* Visible Range Slider + Arrow Bar */}
                  <div className="flex items-center gap-3 px-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-full shrink-0"
                      onClick={() => carouselApi?.scrollPrev()}
                      aria-label="Previous video"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <div className="flex-1">
                      <Slider
                        value={[currentSlide]}
                        min={0}
                        max={activeVideos.length - 1}
                        step={1}
                        aria-label="Slide through videos"
                        className="[&>span:first-child]:bg-zinc-300 dark:[&>span:first-child]:bg-zinc-700"
                        onValueChange={(vals) => {
                          if (typeof vals[0] === "number") {
                            carouselApi?.scrollTo(vals[0]);
                          }
                        }}
                      />
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-full shrink-0"
                      onClick={() => carouselApi?.scrollNext()}
                      aria-label="Next video"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </ScrollReveal>
        )}
      </div>
    </section>
  );
};
