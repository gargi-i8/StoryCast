export interface StoryRecord {
  id: string;
  title: string;
  siteName: string;
  url: string | null;
  paragraphs: string[];
  nextChapterUrl: string | null;
  prevChapterUrl: string | null;
  currentParagraph: number;
  currentSentence: number;
  createdAt: number;
  updatedAt: number;
}

export interface ExtractSuccessResponse {
  title: string;
  siteName: string;
  paragraphs: string[];
  nextChapterUrl: string | null;
  prevChapterUrl: string | null;
  url: string | null;
}

export interface ExtractErrorResponse {
  error: string;
  message: string;
}

export type SleepTimerMode = "off" | "15m" | "30m" | "45m" | "end_of_chapter";
export type ReaderTheme = "dark" | "sepia" | "light";
export type ReaderFontSize = "sm" | "md" | "lg" | "xl";
export type ReaderFontStyle = "sans" | "serif";

export interface ReaderSettings {
  voiceURI: string | null;
  rate: number;
  pitch: number;
  autoPlayNext: boolean;
  theme: ReaderTheme;
  fontSize: ReaderFontSize;
  fontStyle: ReaderFontStyle;
}

export interface StoryCastBackupPayload {
  version: 1;
  exportedAt: string;
  stories: StoryRecord[];
  settings?: ReaderSettings;
}
