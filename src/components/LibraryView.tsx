"use client";

import { useMemo, useRef, useState } from "react";
import {
  BookMarked,
  Download,
  Play,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { StoryRecord } from "@/types/story";

interface LibraryViewProps {
  stories: StoryRecord[];
  activeStoryId: string | null;
  onResumeStory: (story: StoryRecord) => void;
  onDeleteStory: (storyId: string) => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
  onGoToAddStory: () => void;
}

function computeStoryProgress(story: StoryRecord): number {
  const total = story.paragraphs.length;
  if (total <= 0) return 0;
  if (total === 1) return story.currentParagraph > 0 ? 100 : 0;
  return Math.min(
    100,
    Math.max(0, Math.round(((story.currentParagraph + 1) / total) * 100))
  );
}

function formatUpdatedDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

export function LibraryView({
  stories,
  activeStoryId,
  onResumeStory,
  onDeleteStory,
  onExportBackup,
  onImportBackup,
  onGoToAddStory,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return stories;
    return stories.filter((s) => {
      const hay = `${s.title} ${s.siteName} ${s.url ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [stories, searchQuery]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setStatusMessage(null);
    try {
      await onImportBackup(file);
      setStatusMessage({
        type: "success",
        text: "Backup imported into your offline library.",
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not import backup JSON file.",
      });
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-8 space-y-5">
      {/* Header & Backup Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            My Offline Library
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400">
            Stored locally in your browser (IndexedDB). No account needed.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={stories.length === 0}
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors"
          >
            <Upload className="h-3.5 w-3.5 text-amber-400" />
            <span>Import JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm flex items-center justify-between ${
            statusMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss status message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search saved stories by title or website..."
          className="w-full rounded-2xl bg-white/[0.04] border border-white/10 pl-10 pr-9 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label="Clear library search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Stories List */}
      {stories.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-10 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <BookMarked className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-white">
              Your library is empty
            </h2>
            <p className="text-sm text-zinc-400 max-w-sm mx-auto">
              Load any story URL or paste chapter text to automatically save it
              with your exact listening bookmark.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToAddStory}
            className="inline-flex items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors"
          >
            Add Your First Story
          </button>
        </div>
      ) : filteredStories.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-zinc-400">
          No saved stories match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredStories.map((story) => {
            const progress = computeStoryProgress(story);
            const isActive = story.id === activeStoryId;

            return (
              <div
                key={story.id}
                className={`rounded-2xl border p-4 transition-all ${
                  isActive
                    ? "bg-amber-500/[0.08] border-amber-500/40"
                    : "bg-white/[0.03] border-white/10 hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-base text-zinc-100 truncate max-w-full">
                        {story.title}
                      </h3>
                      {isActive && (
                        <span className="rounded-full bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                          Current
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                      <span>{story.siteName}</span>
                      <span>·</span>
                      <span>
                        {story.paragraphs.length}{" "}
                        {story.paragraphs.length === 1
                          ? "paragraph"
                          : "paragraphs"}
                      </span>
                      <span>·</span>
                      <span>Updated {formatUpdatedDate(story.updatedAt)}</span>
                    </div>

                    {/* Progress Bar */}
                    <div className="pt-1 flex items-center gap-3">
                      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono text-amber-300 shrink-0">
                        {progress}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onResumeStory(story)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Resume</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void onDeleteStory(story.id)}
                      aria-label={`Delete ${story.title}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 px-2.5 py-2 text-xs font-medium text-zinc-300 hover:text-rose-300 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="sr-only sm:not-sr-only">Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
