export interface GalleryAlbumPhoto {
  id: string;
  imageUrl: string;
  caption?: string;
  createdAt: string;
}

export interface GalleryAlbum {
  id: string;
  title: string;
  description?: string;
  eventId?: string;
  newsId?: string;
  coverUrl?: string;
  date?: string;
  photos: GalleryAlbumPhoto[];
  createdAt: string;
}

export const GALLERY_ALBUMS_KEY = "gallery_albums";

export function parseGalleryAlbums(raw?: string | null): GalleryAlbum[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (album): album is GalleryAlbum =>
          Boolean(album && typeof album.id === "string" && typeof album.title === "string")
      )
      .map((album) => ({
        ...album,
        photos: Array.isArray(album.photos)
          ? album.photos.filter(
              (p): p is GalleryAlbumPhoto =>
                Boolean(p && typeof p.id === "string" && typeof p.imageUrl === "string")
            )
          : [],
      }));
  } catch {
    return [];
  }
}

export function getAlbumCover(album: GalleryAlbum, fallbackImage?: string | null): string | undefined {
  return album.coverUrl || album.photos[0]?.imageUrl || fallbackImage || undefined;
}
