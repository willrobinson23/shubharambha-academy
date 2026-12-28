import { describe, it, expect } from "vitest";
import { getAlbumCover, parseGalleryAlbums } from "@/lib/galleryAlbums";

describe("galleryAlbums helpers", () => {
  it("returns empty array for null or malformed JSON", () => {
    expect(parseGalleryAlbums(null)).toEqual([]);
    expect(parseGalleryAlbums("{broken")).toEqual([]);
    expect(parseGalleryAlbums("{}")).toEqual([]);
  });

  it("parses valid albums (including eventId and newsId) and filters malformed photos", () => {
    const parsed = parseGalleryAlbums(
      JSON.stringify([
        {
          id: "a1",
          title: "Blanket Donation Event",
          eventId: "e1",
          photos: [
            { id: "p1", imageUrl: "https://example.com/1.jpg", createdAt: "2026-01-01" },
            { caption: "missing url and id" },
          ],
          createdAt: "2026-01-01",
        },
        {
          id: "a2",
          title: "SEE Topper News",
          newsId: "n1",
          photos: [],
          createdAt: "2026-01-02",
        },
        { description: "missing id and title" },
      ])
    );

    expect(parsed).toHaveLength(2);
    expect(parsed[0].title).toBe("Blanket Donation Event");
    expect(parsed[0].eventId).toBe("e1");
    expect(parsed[0].photos).toHaveLength(1);
    expect(parsed[1].newsId).toBe("n1");
  });

  it("resolves cover priority: coverUrl -> first photo -> fallbackImage", () => {
    const base = {
      id: "a1",
      title: "Event",
      photos: [{ id: "p1", imageUrl: "photo1.jpg", createdAt: "2026-01-01" }],
      createdAt: "2026-01-01",
    };

    expect(getAlbumCover({ ...base, coverUrl: "cover.jpg" }, "fallback.jpg")).toBe("cover.jpg");
    expect(getAlbumCover(base, "fallback.jpg")).toBe("photo1.jpg");
    expect(getAlbumCover({ ...base, photos: [] }, "fallback.jpg")).toBe("fallback.jpg");
  });
});
