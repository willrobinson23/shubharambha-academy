import { describe, it, expect } from "vitest";
import {
  DEFAULT_MARQUEE_SETTINGS,
  parseHighlightedItems,
  parseMarqueeHighlights,
  parseMarqueeSettings,
} from "@/lib/marquee";

describe("marquee helpers", () => {
  it("returns default settings when input is null or invalid JSON", () => {
    expect(parseMarqueeSettings(null)).toEqual(DEFAULT_MARQUEE_SETTINGS);
    expect(parseMarqueeSettings("{broken")).toEqual(DEFAULT_MARQUEE_SETTINGS);
  });

  it("merges partial settings and clamps event/news limits", () => {
    const parsed = parseMarqueeSettings(
      JSON.stringify({
        theme: "gold",
        speed: "fast",
        eventsLimit: 99,
        newsLimit: 0,
      })
    );
    expect(parsed.theme).toBe("gold");
    expect(parsed.speed).toBe("fast");
    expect(parsed.eventsLimit).toBe(10);
    expect(parsed.newsLimit).toBe(1);
    expect(parsed.enabled).toBe(true);
  });

  it("parses valid custom highlights and ignores malformed entries", () => {
    expect(parseMarqueeHighlights(null)).toEqual([]);
    expect(parseMarqueeHighlights("not-json")).toEqual([]);
    expect(
      parseMarqueeHighlights(
        JSON.stringify([
          { id: "1", title: "Admission Open", badge: "Highlight", type: "highlight", active: true, pinned: true, createdAt: "2026-01-01" },
          { title: "Missing ID" },
        ])
      )
    ).toHaveLength(1);
  });

  it("parses highlighted event and news IDs safely", () => {
    expect(parseHighlightedItems(null)).toEqual({ eventIds: [], newsIds: [] });
    expect(parseHighlightedItems("bad-json")).toEqual({ eventIds: [], newsIds: [] });
    expect(
      parseHighlightedItems(
        JSON.stringify({ eventIds: ["e1", 123], newsIds: ["n1"] })
      )
    ).toEqual({ eventIds: ["e1"], newsIds: ["n1"] });
  });
});
