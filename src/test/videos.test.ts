import { describe, it, expect } from "vitest";
import {
  DEFAULT_HOME_VIDEOS,
  DEFAULT_HOME_VIDEOS_SETTINGS,
  extractYouTubeId,
  getVideoEmbedInfo,
  parseHomeVideosList,
  parseHomeVideosSettings,
} from "@/lib/videos";

describe("video helpers", () => {
  it("falls back to default settings and default video when site_stats keys are unset", () => {
    expect(parseHomeVideosSettings(null)).toEqual(DEFAULT_HOME_VIDEOS_SETTINGS);
    expect(parseHomeVideosSettings(JSON.stringify({ layout: "featured_playlist" })).layout).toBe("carousel");
    expect(parseHomeVideosSettings(JSON.stringify({ layout: "grid" })).layout).toBe("grid");
    expect(parseHomeVideosList(null)).toEqual(DEFAULT_HOME_VIDEOS);
    expect(parseHomeVideosList(undefined)).toEqual(DEFAULT_HOME_VIDEOS);
  });

  it("extracts YouTube IDs across watch, short, embed, and shorts URLs", () => {
    expect(extractYouTubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeId("https://youtu.be/dQw4w9WgXcQ?t=10")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeId("/video1.mp4")).toBeNull();
  });

  it("builds embed info for YouTube and direct video URLs", () => {
    expect(getVideoEmbedInfo("https://youtu.be/dQw4w9WgXcQ")).toEqual({
      kind: "youtube",
      src: "https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0",
      autoPoster: "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    });
    expect(getVideoEmbedInfo("/video1.mp4")).toEqual({
      kind: "direct",
      src: "/video1.mp4",
    });
  });
});
