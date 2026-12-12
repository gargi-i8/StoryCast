import { del, get, keys, set, setMany } from "idb-keyval";
import type {
  ReaderSettings,
  StoryCastBackupPayload,
  StoryRecord,
} from "@/types/story";

const STORY_KEY_PREFIX = "storycast:story:";
const ACTIVE_STORY_KEY = "storycast:activeStoryId";
const SETTINGS_KEY = "storycast:readerSettings";
const EDGE_TIP_DISMISSED_KEY = "storycast:edgeTipDismissed";

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  voiceURI: "en-GB-SoniaNeural",
  rate: 1.0,
  pitch: 1.0,
  autoPlayNext: true,
  theme: "dark",
  fontSize: "md",
  fontStyle: "serif",
};

function storyKey(id: string): string {
  return `${STORY_KEY_PREFIX}${id}`;
}

export function createStoryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `story-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function listStories(): Promise<StoryRecord[]> {
  if (typeof window === "undefined") return [];
  const allKeys = await keys<string>();
  const storyKeys = allKeys.filter(
    (k) => typeof k === "string" && k.startsWith(STORY_KEY_PREFIX)
  );
  const loaded = await Promise.all(storyKeys.map((k) => get<StoryRecord>(k)));
  return loaded
    .filter((item): item is StoryRecord => Boolean(item && Array.isArray(item.paragraphs)))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveStory(story: StoryRecord): Promise<void> {
  if (typeof window === "undefined") return;
  await set(storyKey(story.id), story);
}

export async function getStory(id: string): Promise<StoryRecord | undefined> {
  if (typeof window === "undefined") return undefined;
  return get<StoryRecord>(storyKey(id));
}

export async function deleteStory(id: string): Promise<void> {
  if (typeof window === "undefined") return;
  await del(storyKey(id));
}

export async function importStoriesFromBackup(
  payload: unknown
): Promise<{ importedCount: number; settings?: ReaderSettings }> {
  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid backup file format.");
  }

  const candidate = payload as Partial<StoryCastBackupPayload>;
  if (!Array.isArray(candidate.stories)) {
    throw new Error("Backup file does not contain a stories list.");
  }

  const entriesToSave: [string, StoryRecord][] = [];
  for (const raw of candidate.stories) {
    if (!raw || typeof raw !== "object") continue;
    const rec = raw as Partial<StoryRecord>;
    if (
      typeof rec.title !== "string" ||
      !Array.isArray(rec.paragraphs) ||
      rec.paragraphs.length === 0
    ) {
      continue;
    }

    const paragraphs = rec.paragraphs
      .filter((p): p is string => typeof p === "string")
      .map((p) => p.trim())
      .filter(Boolean);
    if (paragraphs.length === 0) continue;

    const id = typeof rec.id === "string" && rec.id.trim() ? rec.id : createStoryId();
    const maxParagraph = Math.max(0, paragraphs.length - 1);
    const currentParagraph =
      typeof rec.currentParagraph === "number" && Number.isFinite(rec.currentParagraph)
        ? Math.min(Math.max(0, Math.floor(rec.currentParagraph)), maxParagraph)
        : 0;
    const currentSentence =
      typeof rec.currentSentence === "number" && Number.isFinite(rec.currentSentence)
        ? Math.max(0, Math.floor(rec.currentSentence))
        : 0;

    const sanitized: StoryRecord = {
      id,
      title: rec.title.trim() || "Untitled Story",
      siteName:
        typeof rec.siteName === "string" && rec.siteName.trim()
          ? rec.siteName.trim()
          : "Imported",
      url: typeof rec.url === "string" && rec.url.trim() ? rec.url.trim() : null,
      paragraphs,
      nextChapterUrl:
        typeof rec.nextChapterUrl === "string" && rec.nextChapterUrl.trim()
          ? rec.nextChapterUrl.trim()
          : null,
      prevChapterUrl:
        typeof rec.prevChapterUrl === "string" && rec.prevChapterUrl.trim()
          ? rec.prevChapterUrl.trim()
          : null,
      currentParagraph,
      currentSentence,
      createdAt:
        typeof rec.createdAt === "number" && Number.isFinite(rec.createdAt)
          ? rec.createdAt
          : Date.now(),
      updatedAt:
        typeof rec.updatedAt === "number" && Number.isFinite(rec.updatedAt)
          ? rec.updatedAt
          : Date.now(),
    };

    entriesToSave.push([storyKey(sanitized.id), sanitized]);
  }

  if (entriesToSave.length === 0) {
    throw new Error("No valid stories were found in this backup file.");
  }

  await setMany(entriesToSave);

  let importedSettings: ReaderSettings | undefined;
  if (candidate.settings && typeof candidate.settings === "object") {
    importedSettings = sanitizeSettings(candidate.settings);
    saveReaderSettings(importedSettings);
  }

  return { importedCount: entriesToSave.length, settings: importedSettings };
}

export function sanitizeSettings(raw: Partial<ReaderSettings>): ReaderSettings {
  const rate =
    typeof raw.rate === "number" && Number.isFinite(raw.rate)
      ? Math.min(2.0, Math.max(0.75, raw.rate))
      : DEFAULT_READER_SETTINGS.rate;
  const pitch =
    typeof raw.pitch === "number" && Number.isFinite(raw.pitch)
      ? Math.min(1.2, Math.max(0.8, raw.pitch))
      : DEFAULT_READER_SETTINGS.pitch;

  const theme =
    raw.theme === "dark" || raw.theme === "sepia" || raw.theme === "light"
      ? raw.theme
      : DEFAULT_READER_SETTINGS.theme;
  const fontSize =
    raw.fontSize === "sm" ||
    raw.fontSize === "md" ||
    raw.fontSize === "lg" ||
    raw.fontSize === "xl"
      ? raw.fontSize
      : DEFAULT_READER_SETTINGS.fontSize;
  const fontStyle =
    raw.fontStyle === "sans" || raw.fontStyle === "serif"
      ? raw.fontStyle
      : DEFAULT_READER_SETTINGS.fontStyle;

  return {
    voiceURI: typeof raw.voiceURI === "string" ? raw.voiceURI : null,
    rate,
    pitch,
    autoPlayNext:
      typeof raw.autoPlayNext === "boolean"
        ? raw.autoPlayNext
        : DEFAULT_READER_SETTINGS.autoPlayNext,
    theme,
    fontSize,
    fontStyle,
  };
}

export function loadReaderSettings(): ReaderSettings {
  if (typeof window === "undefined") return DEFAULT_READER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_READER_SETTINGS;
    return sanitizeSettings(JSON.parse(raw) as Partial<ReaderSettings>);
  } catch {
    return DEFAULT_READER_SETTINGS;
  }
}

export function saveReaderSettings(settings: ReaderSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveStoryId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACTIVE_STORY_KEY);
  } catch {
    return null;
  }
}

export function saveActiveStoryId(id: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_STORY_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_STORY_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadEdgeTipDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(EDGE_TIP_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveEdgeTipDismissed(dismissed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EDGE_TIP_DISMISSED_KEY, dismissed ? "1" : "0");
  } catch {
    // Ignore storage quota errors
  }
}
