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

const News = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [albumLightboxPhotos, setAlbumLightboxPhotos] = useState<LightboxPhoto[]>([]);
  const [albumLightboxIndex, setAlbumLightboxIndex] = useState<number | null>(null);
  const [focusedNewsId, setFocusedNewsId] = useState<string | null>(null);
  const { hash } = useLocation();
  const { getAlbumByNewsId } = useGalleryAlbums();
  const { data: newsItems, isLoading } = useQuery({
    queryKey: ["news"],
    queryFn: async () => {
      const { data } = await supabase.from("news").select("*").order("news_date", { ascending: false });
      return data || [];
    },
  });

  useEffect(() => {
    if (!hash || !newsItems?.length) return;
    const targetId = hash.replace(/^#/, "");
    if (!targetId.startsWith("news-")) return;

    const timer = window.setTimeout(() => {
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        setFocusedNewsId(targetId);
      }
    }, 120);

    const clearTimer = window.setTimeout(() => {
      setFocusedNewsId((current) => (current === targetId ? null : current));
    }, 3600);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearTimer);
    };
  }, [hash, newsItems]);

  return (
    <PublicLayout>
      <section className="relative mt-16 md:mt-20 min-h-[30vh] sm:min-h-[40vh] flex items-center justify-center overflow-hidden bg-zinc-900 shadow-inner py-8 sm:py-0">
        <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url('/hero3.jpg')` }} />
        <div className="absolute inset-0 bg-black/60" />
        <div className="container mx-auto px-4 relative z-10 text-center">
          <ScrollReveal>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold text-white drop-shadow-md">
              School <span className="text-primary-foreground drop-shadow-lg">News</span>
            </h1>
            <p className="text-white/90 mt-3 sm:mt-4 max-w-2xl mx-auto text-sm sm:text-lg drop-shadow px-2 sm:px-0">
              Stay updated with all our latest announcements, stories, and achievements.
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
          ) : newsItems && newsItems.length > 0 ? (
            <div className="space-y-6">
              {newsItems.map((newsItem, i) => {
                const cardDomId = `news-${newsItem.id}`;
                const isFocused = focusedNewsId === cardDomId;
                const newsAlbum = getAlbumByNewsId(newsItem.id);
                const albumPhotos = newsAlbum?.photos || [];
                return (
                <ScrollReveal key={newsItem.id} delay={i * 0.08}>
                  <Card
                    id={cardDomId}
                    className={`overflow-hidden hover:shadow-lg transition-all duration-500 scroll-mt-36 md:scroll-mt-40 ${
                      isFocused ? "ring-2 ring-primary ring-offset-2 shadow-2xl bg-primary/[0.03]" : ""
                    }`}
                  >
                    <div className="md:flex h-full">
                      {newsItem.image_url ? (
                        <div 
                          className="h-56 md:h-auto md:w-72 shrink-0 overflow-hidden bg-muted relative cursor-pointer"
                          onClick={() => setSelectedImage(newsItem.image_url)}
                        >
                          <img src={newsItem.image_url} alt={newsItem.title} className="md:absolute md:inset-0 w-full h-full object-cover hover:scale-105 transition-transform duration-500" />
                        </div>
                      ) : (
                        <div className="h-56 md:h-auto md:w-72 shrink-0 bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center relative">
                          <Calendar className="h-12 w-12 text-primary/50" />
                        </div>
                      )}
                      <CardContent className="p-6 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <span className="text-xs font-semibold text-gold uppercase tracking-wider">
                            {format(new Date(newsItem.news_date), "MMMM d, yyyy")}
                          </span>
                          <h3 className="text-xl font-display font-semibold mt-1">{newsItem.title}</h3>
                          <p className="text-muted-foreground mt-2">{newsItem.description}</p>
                        </div>

                        {albumPhotos.length > 0 && (
                          <div className="pt-3 border-t space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                <Images className="h-3.5 w-3.5 text-primary" /> News Gallery ({albumPhotos.length} photo{albumPhotos.length === 1 ? "" : "s"})
                              </span>
                              <Link to={`/gallery?news=${newsItem.id}`}>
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
                                        caption: p.caption || newsItem.title,
                                      }))
                                    );
                                    setAlbumLightboxIndex(pIdx);
                                  }}
                                  className="h-14 w-14 rounded-lg overflow-hidden border shrink-0 hover:ring-2 hover:ring-primary transition-all"
                                >
                                  <img
                                    src={photo.imageUrl}
                                    alt={photo.caption || newsItem.title}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                              {albumPhotos.length > 5 && (
                                <Link
                                  to={`/gallery?news=${newsItem.id}`}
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
            <p className="text-center text-muted-foreground py-12">No news available at the moment. Check back soon!</p>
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
            <img src={selectedImage} alt="News Preview" className="w-full h-auto max-h-[85vh] object-contain rounded-md" />
          )}
        </DialogContent>
      </Dialog>

      <PageCTABanner
        title="Stay Connected With Shubharambha Academy"
        subtitle="Have questions about announcements or admissions? Apply online or ask Mr. Shubhu directly."
        primaryLabel="Apply for Admission"
        primaryTo="/admission"
        secondaryLabel="Contact School"
        secondaryTo="/contact"
      />
    </PublicLayout>
  );
};

export default News;
