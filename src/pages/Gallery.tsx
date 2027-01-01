import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format, isValid, parseISO } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { PublicLayout } from "@/components/PublicLayout";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GalleryLightbox, type LightboxPhoto } from "@/components/GalleryLightbox";
import { PageCTABanner } from "@/components/PageCTABanner";
import { useGalleryAlbums } from "@/hooks/useGalleryAlbums";
import { getAlbumCover } from "@/lib/galleryAlbums";
import { ArrowLeft, Calendar, FolderOpen, ImageIcon, Images, Newspaper } from "lucide-react";

function formatSafeDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  if (isValid(parsed)) return format(parsed, "MMMM d, yyyy");
  const fallback = new Date(dateStr);
  return isValid(fallback) ? format(fallback, "MMMM d, yyyy") : null;
}

const Gallery = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [lightboxPhotos, setLightboxPhotos] = useState<LightboxPhoto[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const {
    albums,
    isLoading: albumsLoading,
    getAlbumById,
    getAlbumByEventId,
    getAlbumByNewsId,
  } = useGalleryAlbums();

  const { data: images, isLoading: imagesLoading } = useQuery({
    queryKey: ["gallery"],
    queryFn: async () => {
      const { data } = await supabase
        .from("gallery_images")
        .select("*")
        .order("created_at", { ascending: false });
      return data || [];
    },
  });

  const { data: events } = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const { data } = await supabase
        .from("events")
        .select("id, title, image_url, event_date")
        .order("event_date", { ascending: false });
      return data || [];
    },
  });

  const { data: newsItems } = useQuery({
    queryKey: ["news"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("news")
        .select("id, title, image_url, news_date")
        .order("news_date", { ascending: false });
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const albumParam = searchParams.get("album");
  const eventParam = searchParams.get("event");
  const newsParam = searchParams.get("news");

  const activeAlbum = useMemo(() => {
    if (albumParam) return getAlbumById(albumParam);
    if (eventParam) return getAlbumByEventId(eventParam);
    if (newsParam) return getAlbumByNewsId(newsParam);
    return undefined;
  }, [albumParam, eventParam, newsParam, getAlbumById, getAlbumByEventId, getAlbumByNewsId]);

  const visibleAlbums = useMemo(
    () => albums.filter((a) => a.photos.length > 0),
    [albums]
  );

  const openLightbox = (photos: LightboxPhoto[], index: number) => {
    setLightboxPhotos(photos);
    setLightboxIndex(index);
  };

  const openAlbum = (albumId: string) => {
    setSearchParams({ album: albumId });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeAlbum = () => {
    setSearchParams({});
  };

  const generalLightboxPhotos: LightboxPhoto[] = useMemo(
    () =>
      (images || []).map((img) => ({
        imageUrl: img.image_url,
        caption: img.caption || undefined,
      })),
    [images]
  );

  const activeAlbumLightboxPhotos: LightboxPhoto[] = useMemo(
    () =>
      (activeAlbum?.photos || []).map((p) => ({
        imageUrl: p.imageUrl,
        caption: p.caption || activeAlbum?.title,
      })),
    [activeAlbum]
  );

  return (
    <PublicLayout>
      <section className="relative mt-16 md:mt-20 min-h-[30vh] sm:min-h-[40vh] flex items-center justify-center overflow-hidden bg-zinc-900 shadow-inner py-8 sm:py-0">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url('/gallery-banner.png')` }}
        />
        <div className="absolute inset-0 bg-black/60" />
        <div className="container mx-auto px-4 relative z-10 text-center">
          <ScrollReveal>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold text-white drop-shadow-md">
              {activeAlbum ? (
                activeAlbum.title
              ) : (
                <>
                  Photo <span className="text-primary-foreground drop-shadow-lg">Gallery</span>
                </>
              )}
            </h1>
            <p className="text-white/90 text-center mt-3 sm:mt-4 max-w-2xl mx-auto text-sm sm:text-lg drop-shadow px-2 sm:px-0">
              {activeAlbum?.description ||
                "Glimpses of life at Shubharambha Academy — our events, classrooms, and school."}
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="container mx-auto px-4 space-y-14">
          {activeAlbum ? (
            /* Individual Album / Event Gallery View */
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b">
                <div className="space-y-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={closeAlbum}
                    className="gap-1.5 mb-2"
                  >
                    <ArrowLeft className="h-4 w-4" /> Back to All Galleries
                  </Button>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-2xl sm:text-3xl font-display font-bold">
                      {activeAlbum.title}
                    </h2>
                    <Badge variant="secondary" className="gap-1">
                      <Images className="h-3.5 w-3.5" /> {activeAlbum.photos.length} Photo
                      {activeAlbum.photos.length === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  {formatSafeDate(activeAlbum.date) && (
                    <p className="text-sm text-gold font-semibold flex items-center gap-1.5">
                      <Calendar className="h-4 w-4" />
                      {formatSafeDate(activeAlbum.date)}
                    </p>
                  )}
                  {activeAlbum.description && (
                    <p className="text-muted-foreground max-w-3xl pt-1">
                      {activeAlbum.description}
                    </p>
                  )}
                </div>

                {activeAlbum.eventId && (
                  <Link to={`/events#event-${activeAlbum.eventId}`} className="shrink-0">
                    <Button variant="outline" className="gap-2">
                      <Calendar className="h-4 w-4" /> View Event Details
                    </Button>
                  </Link>
                )}
                {!activeAlbum.eventId && activeAlbum.newsId && (
                  <Link to={`/news#news-${activeAlbum.newsId}`} className="shrink-0">
                    <Button variant="outline" className="gap-2">
                      <Newspaper className="h-4 w-4" /> View News Details
                    </Button>
                  </Link>
                )}
              </div>

              {activeAlbum.photos.length === 0 ? (
                <div className="text-center py-16">
                  <ImageIcon className="h-14 w-14 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground">No photos added to this album yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {activeAlbum.photos.map((photo, idx) => (
                    <ScrollReveal key={photo.id} delay={Math.min(idx, 8) * 0.04}>
                      <div
                        className="aspect-square rounded-xl overflow-hidden cursor-pointer group relative border bg-muted shadow-sm hover:shadow-md transition-all"
                        onClick={() => openLightbox(activeAlbumLightboxPhotos, idx)}
                      >
                        <img
                          src={photo.imageUrl}
                          alt={photo.caption || activeAlbum.title}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          loading="lazy"
                        />
                        {photo.caption && (
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                            <span className="text-white text-sm font-medium">
                              {photo.caption}
                            </span>
                          </div>
                        )}
                      </div>
                    </ScrollReveal>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Event & Individual Gallery Albums */}
              {(albumsLoading || visibleAlbums.length > 0) && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-display font-bold">
                        Event, News & Individual <span className="text-primary">Galleries</span>
                      </h2>
                      <p className="text-muted-foreground text-sm sm:text-base mt-1">
                        Click any event, news story, or album below to browse all its photos.
                      </p>
                    </div>
                  </div>

                  {albumsLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-64 rounded-xl" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {visibleAlbums.map((album, i) => {
                        const linkedEvent = album.eventId
                          ? events?.find((e) => e.id === album.eventId)
                          : undefined;
                        const linkedNews = album.newsId
                          ? newsItems?.find((n) => n.id === album.newsId)
                          : undefined;
                        const cover = getAlbumCover(
                          album,
                          linkedEvent?.image_url || linkedNews?.image_url
                        );
                        const dateText = formatSafeDate(
                          album.date || linkedEvent?.event_date || linkedNews?.news_date
                        );

                        return (
                          <ScrollReveal key={album.id} delay={Math.min(i, 6) * 0.06}>
                            <Card
                              onClick={() => openAlbum(album.id)}
                              className="overflow-hidden cursor-pointer group hover:shadow-xl transition-all duration-300 hover:-translate-y-1 h-full flex flex-col border-border/60"
                            >
                              <div className="relative aspect-[16/10] bg-muted overflow-hidden">
                                {cover ? (
                                  <img
                                    src={cover}
                                    alt={album.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary">
                                    <FolderOpen className="h-12 w-12 opacity-50" />
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                                <Badge className="absolute top-3 right-3 bg-black/75 text-white hover:bg-black/75 gap-1">
                                  <Images className="h-3 w-3" /> {album.photos.length} Photo
                                  {album.photos.length === 1 ? "" : "s"}
                                </Badge>
                                <span className="absolute bottom-3 left-3 text-xs font-semibold text-white/95 bg-primary/90 px-2.5 py-1 rounded-full shadow">
                                  Open Gallery →
                                </span>
                              </div>
                              <CardContent className="p-5 flex-1 flex flex-col justify-between">
                                <div>
                                  {dateText && (
                                    <span className="text-xs font-semibold text-gold uppercase tracking-wider">
                                      {dateText}
                                    </span>
                                  )}
                                  <h3 className="text-lg font-display font-bold mt-1 group-hover:text-primary transition-colors">
                                    {album.title}
                                  </h3>
                                  {album.description && (
                                    <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2">
                                      {album.description}
                                    </p>
                                  )}
                                </div>
                              </CardContent>
                            </Card>
                          </ScrollReveal>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* General Gallery Photos */}
              <div className="space-y-6">
                {visibleAlbums.length > 0 && (
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-display font-bold">
                      School <span className="text-primary">Moments</span>
                    </h2>
                    <p className="text-muted-foreground text-sm sm:text-base mt-1">
                      Highlights from around Shubharambha Academy.
                    </p>
                  </div>
                )}

                {imagesLoading ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {[...Array(8)].map((_, i) => (
                      <Skeleton key={i} className="aspect-square rounded-lg" />
                    ))}
                  </div>
                ) : images && images.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {images.map((img, i) => (
                      <ScrollReveal key={img.id} delay={Math.min(i, 8) * 0.04}>
                        <div
                          className="aspect-square rounded-lg overflow-hidden cursor-pointer group relative"
                          onClick={() => openLightbox(generalLightboxPhotos, i)}
                        >
                          <img
                            src={img.image_url}
                            alt={img.caption || "Gallery image"}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                            loading="lazy"
                          />
                          {img.caption && (
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                              <span className="text-white text-sm">{img.caption}</span>
                            </div>
                          )}
                        </div>
                      </ScrollReveal>
                    ))}
                  </div>
                ) : visibleAlbums.length === 0 ? (
                  <div className="text-center py-20">
                    <ImageIcon className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" />
                    <p className="text-muted-foreground">Gallery photos will be added soon.</p>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      </section>

      <GalleryLightbox
        photos={lightboxPhotos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />

      <PageCTABanner
        title="Experience Life at Shubharambha Academy"
        subtitle="See our latest school events or start your child's admission application online."
        primaryLabel="Apply for Admission"
        primaryTo="/admission"
        secondaryLabel="View School Events"
        secondaryTo="/events"
      />
    </PublicLayout>
  );
};

export default Gallery;
