"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookMarked, BookOpen, Headphones, Mic2, PlusCircle } from "lucide-react";
import { AddStoryView } from "@/components/AddStoryView";
import { LibraryView } from "@/components/LibraryView";
import { ReaderView } from "@/components/ReaderView";
import { VoiceStudioModal } from "@/components/VoiceStudioModal";
import { useSpeechReader } from "@/hooks/useSpeechReader";
import {
  createStoryId,
  DEFAULT_READER_SETTINGS,
  deleteStory,
  importStoriesFromBackup,
  listStories,
  loadActiveStoryId,
  loadReaderSettings,
  saveActiveStoryId,
  saveReaderSettings,
  saveStory,
} from "@/lib/storage";
import { reflowParagraphList } from "@/lib/textChunker";
import type {
  ExtractErrorResponse,
  ExtractSuccessResponse,
  ReaderSettings,
  StoryCastBackupPayload,
  StoryRecord,
} from "@/types/story";

type AppTab = "add" | "reader" | "library";

export function StoryCastApp() {
  const [activeTab, setActiveTab] = useState<AppTab>("add");
  const [stories, setStories] = useState<StoryRecord[]>([]);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [settings, setSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [chapterLoading, setChapterLoading] = useState(false);
  const [chapterError, setChapterError] = useState<string | null>(null);

  const activeStory = stories.find((s) => s.id === activeStoryId) ?? null;

  const activeStoryRef = useRef<StoryRecord | null>(activeStory);
  const storiesRef = useRef<StoryRecord[]>(stories);

  useEffect(() => {
    activeStoryRef.current = activeStory;
    storiesRef.current = stories;
  });

  const handleProgressChange = useCallback(
    (paragraphIdx: number, sentenceIdx: number) => {
      const current = activeStoryRef.current;
      if (!current) return;
      if (
        current.currentParagraph === paragraphIdx &&
        current.currentSentence === sentenceIdx
      ) {
        return;
      }

      const updated: StoryRecord = {
        ...current,
        currentParagraph: paragraphIdx,
        currentSentence: sentenceIdx,
        updatedAt: Date.now(),
      };

      activeStoryRef.current = updated;
      setStories((prev) =>
        prev
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => b.updatedAt - a.updatedAt)
      );
      void saveStory(updated);
    },
    []
  );

  const loadChapterRef = useRef<
    ((url: string, autoPlay?: boolean) => Promise<void>) | null
  >(null);

  const speech = useSpeechReader({
    storyId: activeStory?.id ?? null,
    title: activeStory?.title ?? "",
    siteName: activeStory?.siteName ?? "StoryCast",
    paragraphs: activeStory?.paragraphs ?? [],
    voiceURI: settings.voiceURI,
    rate: settings.rate,
    pitch: settings.pitch,
    autoPlayNext: settings.autoPlayNext,
    hasNextChapter: Boolean(activeStory?.nextChapterUrl),
    hasPrevChapter: Boolean(activeStory?.prevChapterUrl),
    onProgressChange: handleProgressChange,
    onChapterComplete: () => {
      const nextUrl = activeStoryRef.current?.nextChapterUrl;
      if (nextUrl && loadChapterRef.current) {
        void loadChapterRef.current(nextUrl, true);
      }
    },
    onNextChapter: () => {
      const nextUrl = activeStoryRef.current?.nextChapterUrl;
      if (nextUrl && loadChapterRef.current) {
        void loadChapterRef.current(nextUrl, true);
      }
    },
    onPrevChapter: () => {
      const prevUrl = activeStoryRef.current?.prevChapterUrl;
      if (prevUrl && loadChapterRef.current) {
        void loadChapterRef.current(prevUrl, true);
      }
    },
  });

  const syncPositionRef = useRef(speech.syncPositionForStory);
  useEffect(() => {
    syncPositionRef.current = speech.syncPositionForStory;
  });

  // Hydrate persisted settings and IndexedDB story library on mount
  useEffect(() => {
    let cancelled = false;
    const savedSettings = loadReaderSettings();
    const savedActiveId = loadActiveStoryId();

    void listStories().then((loadedStories) => {
      if (cancelled) return;
      setSettings(savedSettings);
      setStories(loadedStories);

      if (loadedStories.length > 0) {
        const matched =
          (savedActiveId &&
            loadedStories.find((s) => s.id === savedActiveId)) ||
          loadedStories[0];
        if (matched) {
          setActiveStoryId(matched.id);
          syncPositionRef.current(
            matched.paragraphs,
            matched.currentParagraph,
            matched.currentSentence,
            false
          );
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleUpdateSettings = useCallback(
    (partial: Partial<ReaderSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        saveReaderSettings(next);
        return next;
      });
    },
    []
  );

  const openStoryRecord = useCallback(
    async (record: StoryRecord, autoPlay: boolean) => {
      await saveStory(record);
      setStories((prev) => {
        const without = prev.filter((item) => item.id !== record.id);
        return [record, ...without].sort((a, b) => b.updatedAt - a.updatedAt);
      });
      setActiveStoryId(record.id);
      saveActiveStoryId(record.id);
      setChapterError(null);
      setActiveTab("reader");

      syncPositionRef.current(
        record.paragraphs,
        record.currentParagraph,
        record.currentSentence,
        autoPlay
      );
    },
    []
  );

  const handleLoadExtractedStory = useCallback(
    async (data: ExtractSuccessResponse, autoPlay = true) => {
      const existing = data.url
        ? storiesRef.current.find((s) => s.url === data.url)
        : undefined;
      const now = Date.now();
      const record: StoryRecord = {
        id: existing?.id ?? createStoryId(),
        title: data.title,
        siteName: data.siteName,
        url: data.url,
        paragraphs: data.paragraphs,
        nextChapterUrl: data.nextChapterUrl,
        prevChapterUrl: data.prevChapterUrl,
        currentParagraph: 0,
        currentSentence: 0,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await openStoryRecord(record, autoPlay);
    },
    [openStoryRecord]
  );

  const handleSaveManualStory = useCallback(
    async (input: {
      title: string;
      paragraphs: string[];
      sourceUrl?: string | null;
    }) => {
      const now = Date.now();
      let siteName = "Manual Paste";
      if (input.sourceUrl) {
        try {
          siteName = new URL(input.sourceUrl).hostname.replace(/^www\./, "");
        } catch {
          siteName = "Manual Paste";
        }
      }

      const record: StoryRecord = {
        id: createStoryId(),
        title: input.title,
        siteName,
        url: input.sourceUrl ?? null,
        paragraphs: input.paragraphs,
        nextChapterUrl: null,
        prevChapterUrl: null,
        currentParagraph: 0,
        currentSentence: 0,
        createdAt: now,
        updatedAt: now,
      };
      await openStoryRecord(record, true);
    },
    [openStoryRecord]
  );

  const handleReflowActiveStory = useCallback(async (): Promise<number> => {
    const current = activeStoryRef.current;
    if (!current) return 0;

    const originalLen = current.paragraphs.length;
    const reflowed = reflowParagraphList(current.paragraphs);
    const mergedCount = Math.max(0, originalLen - reflowed.length);
    if (mergedCount === 0) return 0;

    const wasPlaying = speech.isPlaying;
    const clampedP = Math.min(
      speech.paragraphIndex,
      Math.max(0, reflowed.length - 1)
    );
    const updated: StoryRecord = {
      ...current,
      paragraphs: reflowed,
      currentParagraph: clampedP,
      currentSentence: 0,
      updatedAt: Date.now(),
    };

    await saveStory(updated);
    setStories((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    syncPositionRef.current(reflowed, clampedP, 0, wasPlaying);
    return mergedCount;
  }, [speech.isPlaying, speech.paragraphIndex]);

  const handleLoadChapterUrl = useCallback(
    async (url: string, autoPlay = false) => {
      setChapterLoading(true);
      setChapterError(null);
      try {
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        });
        const data = (await res.json()) as
          | ExtractSuccessResponse
          | ExtractErrorResponse;

        if (!res.ok || "error" in data) {
          const err = data as ExtractErrorResponse;
          setChapterError(
            err.message || "Could not extract the requested chapter."
          );
          return;
        }

        await handleLoadExtractedStory(data, autoPlay);
      } catch {
        setChapterError(
          "Network error while loading chapter. Try opening the source link directly."
        );
      } finally {
        setChapterLoading(false);
      }
    },
    [handleLoadExtractedStory]
  );

  useEffect(() => {
    loadChapterRef.current = handleLoadChapterUrl;
  }, [handleLoadChapterUrl]);

  const handleResumeStory = useCallback((story: StoryRecord) => {
    setActiveStoryId(story.id);
    saveActiveStoryId(story.id);
    setChapterError(null);
    setActiveTab("reader");

    syncPositionRef.current(
      story.paragraphs,
      story.currentParagraph,
      story.currentSentence,
      false
    );
  }, []);

  const handleDeleteStory = useCallback(
    async (storyId: string) => {
      if (activeStoryRef.current?.id === storyId) {
        speech.pause();
        setActiveStoryId(null);
        saveActiveStoryId(null);
      }
      await deleteStory(storyId);
      setStories((prev) => prev.filter((item) => item.id !== storyId));
    },
    [speech]
  );

  const handleExportBackup = useCallback(() => {
    const payload: StoryCastBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      stories: storiesRef.current,
      settings,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = blobUrl;
    link.download = `storycast-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(blobUrl);
  }, [settings]);

  const handleImportBackup = useCallback(async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    const result = await importStoriesFromBackup(parsed);
    const refreshed = await listStories();
    setStories(refreshed);
    if (result.settings) {
      setSettings(result.settings);
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#090b10] text-zinc-100">
      {/* Top App Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090b10]/90 backdrop-blur-xl">
        <div className="mx-auto max-w-4xl px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab("add")}
            className="flex items-center gap-2 text-left shrink-0"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 shadow-sm">
              <Headphones className="h-4 w-4 stroke-[2.4]" />
            </div>
            <span className="font-bold text-sm sm:text-base tracking-tight text-white">
              StoryCast
            </span>
          </button>

          {/* Primary 3 Tabs */}
          <nav
            aria-label="StoryCast views"
            className="flex items-center gap-1 rounded-xl bg-white/[0.04] border border-white/10 p-1"
          >
            <button
              type="button"
              onClick={() => setActiveTab("add")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === "add"
                  ? "bg-amber-500 text-zinc-950 font-semibold"
                  : "text-zinc-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Add</span>
              <span className="hidden sm:inline">Story</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("reader")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === "reader"
                  ? "bg-amber-500 text-zinc-950 font-semibold"
                  : "text-zinc-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Reader</span>
              {speech.isPlaying && (
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("library")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === "library"
                  ? "bg-amber-500 text-zinc-950 font-semibold"
                  : "text-zinc-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <BookMarked className="h-3.5 w-3.5" />
              <span>Library</span>
              {stories.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold ${
                    activeTab === "library"
                      ? "bg-zinc-950/20 text-zinc-950"
                      : "bg-white/10 text-zinc-300"
                  }`}
                >
                  {stories.length}
                </span>
              )}
            </button>
          </nav>

          {/* Voice Studio Shortcut */}
          <button
            type="button"
            onClick={() => setVoiceModalOpen(true)}
            aria-label="Open Voice Studio"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1.5 text-xs font-medium text-zinc-200 shrink-0 transition-colors"
          >
            <Mic2 className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden md:inline max-w-[130px] truncate">
              {speech.activeVoice.countryFlag} {speech.activeVoice.name}
            </span>
          </button>
        </div>
      </header>

      {/* Main Active View */}
      <main className="flex-1 flex flex-col min-h-0">
        {activeTab === "add" && (
          <AddStoryView
            onLoadExtractedStory={(data) =>
              handleLoadExtractedStory(data, true)
            }
            onSaveManualStory={handleSaveManualStory}
          />
        )}

        {activeTab === "reader" && (
          <ReaderView
            key={activeStory?.id ?? "empty"}
            story={activeStory}
            settings={settings}
            speech={speech}
            chapterLoading={chapterLoading}
            chapterError={chapterError}
            onUpdateSettings={handleUpdateSettings}
            onReflowStory={handleReflowActiveStory}
            onLoadChapterUrl={handleLoadChapterUrl}
            onOpenVoiceStudio={() => setVoiceModalOpen(true)}
            onGoToAddStory={() => setActiveTab("add")}
            onGoToLibrary={() => setActiveTab("library")}
          />
        )}

        {activeTab === "library" && (
          <LibraryView
            stories={stories}
            activeStoryId={activeStoryId}
            onResumeStory={handleResumeStory}
            onDeleteStory={handleDeleteStory}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onGoToAddStory={() => setActiveTab("add")}
          />
        )}
      </main>

      {/* Voice Studio Modal */}
      <VoiceStudioModal
        isOpen={voiceModalOpen}
        onClose={() => {
          speech.stopPreview();
          setVoiceModalOpen(false);
        }}
        voices={speech.voices}
        selectedVoiceURI={speech.activeVoice.id}
        previewingVoiceURI={speech.previewingVoiceURI}
        previewLoadingVoiceURI={speech.previewLoadingVoiceURI}
        onSelectVoice={(voiceId) => {
          handleUpdateSettings({ voiceURI: voiceId });
          speech.stopPreview();
        }}
        onPreviewVoice={speech.previewVoice}
      />
    </div>
  );
}
