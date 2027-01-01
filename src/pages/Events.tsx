import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PublicLayout } from "@/components/PublicLayout";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { GalleryLightbox, type LightboxPhoto } from "@/components/GalleryLightbox";
import { PageCTABanner } from "@/components/PageCTABanner";
import { useGalleryAlbums } from "@/hooks/useGalleryAlbums";
import { ArrowRight, Calendar, Images } from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

const Events = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [albumLightboxPhotos, setAlbumLightboxPhotos] = useState<LightboxPhoto[]>([]);
  const [albumLightboxIndex, setAlbumLightboxIndex] = useState<number | null>(null);
  const [focusedEventId, setFocusedEventId] = useState<string | null>(null);
  const { hash } = useLocation();
  const { getAlbumByEventId } = useGalleryAlbums();
  const { data: events, isLoading } = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const { data } = await supabase.from("events").select("*").order("event_date", { ascending: false });
      return data || [];
    },
  });

  useEffect(() => {
    if (!hash || !events?.length) return;
    const targetId = hash.replace(/^#/, "");
    if (!targetId.startsWith("event-")) return;

    const timer = window.setTimeout(() => {
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        setFocusedEventId(targetId);
      }
    }, 120);

    const clearTimer = window.setTimeout(() => {
      setFocusedEventId((current) => (current === targetId ? null : current));
    }, 3600);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearTimer);
    };
  }, [hash, events]);

  return (
    <PublicLayout>
      <section className="relative mt-16 md:mt-20 min-h-[30vh] sm:min-h-[40vh] flex items-center justify-center overflow-hidden bg-zinc-900 shadow-inner py-8 sm:py-0">
        <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url('/hero3.jpg')` }} />
        <div className="absolute inset-0 bg-black/60" />
        <div className="container mx-auto px-4 relative z-10 text-center">
          <ScrollReveal>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold text-white drop-shadow-md">
              School <span className="text-primary-foreground drop-shadow-lg">Events</span>
            </h1>
            <p className="text-white/90 mt-3 sm:mt-4 max-w-2xl mx-auto text-sm sm:text-lg drop-shadow px-2 sm:px-0">
              Stay updated with all our latest programs, celebrations, and activities.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="container mx-auto px-4 max-w-4xl">
          {isLoading ? (
            <div className="space-y-6">
              {[1, 2, 3].map(i => (
                <Card key={i}><CardContent className="p-6"><Skeleton className="h-32" /></CardContent></Card>
              ))}
            </div>
          ) : events && events.length > 0 ? (
            <div className="space-y-6">
              {events.map((event, i) => {
                const cardDomId = `event-${event.id}`;
                const isFocused = focusedEventId === cardDomId;
                const eventAlbum = getAlbumByEventId(event.id);
                const albumPhotos = eventAlbum?.photos || [];
                return (
                <ScrollReveal key={event.id} delay={i * 0.08}>
                  <Card
                    id={cardDomId}
                    className={`overflow-hidden hover:shadow-lg transition-all duration-500 scroll-mt-36 md:scroll-mt-40 ${
                      isFocused ? "ring-2 ring-primary ring-offset-2 shadow-2xl bg-primary/[0.03]" : ""
                    }`}
                  >
                    <div className="md:flex h-full">
                      {event.image_url ? (
                        <div
                          className="h-56 md:h-auto md:w-72 shrink-0 overflow-hidden bg-muted relative cursor-pointer"
                          onClick={() => setSelectedImage(event.image_url)}
                        >
                          <img src={event.image_url} alt={event.title} className="md:absolute md:inset-0 w-full h-full object-cover hover:scale-105 transition-transform duration-500" />
                        </div>
                      ) : (
                        <div className="h-56 md:h-auto md:w-72 shrink-0 bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center relative">
                          <Calendar className="h-12 w-12 text-primary/50" />
                        </div>
                      )}
                      <CardContent className="p-6 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <span className="text-xs font-semibold text-gold uppercase tracking-wider">
                            {format(new Date(event.event_date), "MMMM d, yyyy")}
                          </span>
                          <h3 className="text-xl font-display font-semibold mt-1">{event.title}</h3>
                          <p className="text-muted-foreground mt-2">{event.description}</p>
                        </div>

                        {albumPhotos.length > 0 && (
                          <div className="pt-3 border-t space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                <Images className="h-3.5 w-3.5 text-primary" /> Event Gallery ({albumPhotos.length} photo{albumPhotos.length === 1 ? "" : "s"})
                              </span>
                              <Link to={`/gallery?event=${event.id}`}>
                                <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                                  Open Full Gallery <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            </div>
                            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                              {albumPhotos.slice(0, 5).map((photo, pIdx) => (
                                <button
                                  key={photo.id}
                                  type="button"
                                  onClick={() => {
                                    setAlbumLightboxPhotos(
                                      albumPhotos.map((p) => ({
                                        imageUrl: p.imageUrl,
                                        caption: p.caption || event.title,
                                      }))
                                    );
                                    setAlbumLightboxIndex(pIdx);
                                  }}
                                  className="h-14 w-14 rounded-lg overflow-hidden border shrink-0 hover:ring-2 hover:ring-primary transition-all"
                                >
                                  <img
                                    src={photo.imageUrl}
                                    alt={photo.caption || event.title}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                              {albumPhotos.length > 5 && (
                                <Link
                                  to={`/gallery?event=${event.id}`}
                                  className="h-14 px-3 rounded-lg border bg-muted/60 hover:bg-muted flex items-center justify-center text-xs font-semibold text-primary shrink-0"
                                >
                                  +{albumPhotos.length - 5} more
                                </Link>
                              )}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </div>
                  </Card>
                </ScrollReveal>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-12">No events scheduled at the moment. Check back soon!</p>
          )}
        </div>
      </section>

      <GalleryLightbox
        photos={albumLightboxPhotos}
        activeIndex={albumLightboxIndex}
        onClose={() => setAlbumLightboxIndex(null)}
        onChangeIndex={setAlbumLightboxIndex}
      />

      <Dialog open={!!selectedImage} onOpenChange={(open) => !open && setSelectedImage(null)}>
        <DialogContent
          className="max-w-4xl w-[90vw] p-0 overflow-hidden bg-transparent border-none shadow-none"
          closeClassName="right-4 top-4 bg-yellow-500 opacity-100 hover:opacity-90 hover:bg-yellow-400 text-black border-2 border-white rounded-full h-10 w-10 flex items-center justify-center shadow-lg"
        >
          {selectedImage && (
            <img src={selectedImage} alt="Event Preview" className="w-full h-auto max-h-[85vh] object-contain rounded-md" />
          )}
        </DialogContent>
      </Dialog>

      <PageCTABanner
        title="Join Our Next School Event"
        subtitle="Explore our school photo gallery or start your child's admission application for 2083 B.S."
        primaryLabel="Apply for Admission"
        primaryTo="/admission"
        secondaryLabel="Browse Photo Gallery"
        secondaryTo="/gallery"
      />
    </PublicLayout>
  );
};

export default Events;
