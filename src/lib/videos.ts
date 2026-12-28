export type VideoSectionLayout = "carousel" | "grid";

export interface HomeVideoItem {
  id: string;
  title: string;
  description?: string;
  videoUrl: string;
  posterUrl?: string;
  active: boolean;
  featured: boolean;
  createdAt: string;
}

export interface HomeVideosSettings {
  enabled: boolean;
  title: string;
  subtitle: string;
  layout: VideoSectionLayout;
  autoplayFeatured: boolean;
}

export const HOME_VIDEOS_SETTINGS_KEY = "home_videos_settings";
export const HOME_VIDEOS_LIST_KEY = "home_videos_list";

export const DEFAULT_HOME_VIDEOS_SETTINGS: HomeVideosSettings = {
  enabled: true,
  title: "Explore Us",
  subtitle:
    "Take a glimpse into our vibrant campus life, academic excellence, and student activities.",
  layout: "carousel",
  autoplayFeatured: true,
};

export const DEFAULT_HOME_VIDEOS: HomeVideoItem[] = [
  {
    id: "default-campus-video",
    title: "Campus Life & Activities",
    description: "Discover our classrooms, student activities, and vibrant campus environment.",
    videoUrl: "/video1.mp4",
    posterUrl: "/hero1.jpg",
    active: true,
    featured: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export function parseHomeVideosSettings(raw?: string | null): HomeVideosSettings {
  if (!raw) return DEFAULT_HOME_VIDEOS_SETTINGS;
  try {
    const parsed = JSON.parse(raw);
    const normalizedLayout: VideoSectionLayout =
      parsed?.layout === "grid" ? "grid" : "carousel";
    return {
      ...DEFAULT_HOME_VIDEOS_SETTINGS,
      ...parsed,
      layout: normalizedLayout,
    };
  } catch {
    return DEFAULT_HOME_VIDEOS_SETTINGS;
  }
}

export function parseHomeVideosList(raw?: string | null): HomeVideoItem[] {
  if (raw === undefined || raw === null) return DEFAULT_HOME_VIDEOS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_HOME_VIDEOS;
    return parsed.filter(
      (item): item is HomeVideoItem =>
        Boolean(item && typeof item.id === "string" && typeof item.videoUrl === "string")
    );
  } catch {
    return DEFAULT_HOME_VIDEOS;
  }
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function getVideoEmbedInfo(url: string): {
  kind: "youtube" | "direct";
  src: string;
  autoPoster?: string;
} {
  const ytId = extractYouTubeId(url);
  if (ytId) {
    return {
      kind: "youtube",
      src: `https://www.youtube.com/embed/${ytId}?rel=0`,
      autoPoster: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
    };
  }
  return {
    kind: "direct",
    src: url,
  };
}
