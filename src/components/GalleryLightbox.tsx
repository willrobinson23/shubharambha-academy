import { useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface LightboxPhoto {
  imageUrl: string;
  caption?: string;
}

interface GalleryLightboxProps {
  photos: LightboxPhoto[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export const GalleryLightbox = ({
  photos,
  activeIndex,
  onClose,
  onChangeIndex,
}: GalleryLightboxProps) => {
  const isOpen = activeIndex !== null && photos.length > 0 && !!photos[activeIndex];
  const current = isOpen && activeIndex !== null ? photos[activeIndex] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null || photos.length <= 1) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
      } else if (e.key === "ArrowRight") {
        onChangeIndex((activeIndex + 1) % photos.length);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, activeIndex, photos.length, onChangeIndex]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-5xl w-[92vw] p-0 overflow-hidden bg-transparent border-none shadow-none"
        closeClassName="right-3 top-3 bg-yellow-500 opacity-100 hover:opacity-90 hover:bg-yellow-400 text-black border-2 border-white rounded-full h-10 w-10 flex items-center justify-center shadow-lg z-20"
      >
        {current && activeIndex !== null && (
          <div className="relative flex flex-col items-center justify-center">
            <img
              src={current.imageUrl}
              alt={current.caption || "Gallery preview"}
              className="w-full h-auto max-h-[82vh] object-contain rounded-lg bg-black/70"
            />

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() =>
                    onChangeIndex((activeIndex - 1 + photos.length) % photos.length)
                  }
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center border border-white/25 transition-colors"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() => onChangeIndex((activeIndex + 1) % photos.length)}
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center border border-white/25 transition-colors"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {(current.caption || photos.length > 1) && (
              <div className="mt-3 px-4 py-1.5 rounded-full bg-black/75 text-white text-xs sm:text-sm flex items-center gap-3 backdrop-blur-sm">
                {current.caption && <span>{current.caption}</span>}
                {photos.length > 1 && (
                  <span className="text-white/75 font-semibold">
                    {activeIndex + 1} / {photos.length}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
