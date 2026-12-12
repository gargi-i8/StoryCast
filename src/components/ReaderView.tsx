"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Type,
  WrapText,
} from "lucide-react";
import { AudioPlayerBar } from "@/components/AudioPlayerBar";
import type { UseSpeechReaderReturn } from "@/hooks/useSpeechReader";
import type {
  ReaderFontSize,
  ReaderFontStyle,
  ReaderSettings,
  ReaderTheme,
  SleepTimerMode,
  StoryRecord,
} from "@/types/story";

const SECTION_SIZE = 80;
const PAGINATION_THRESHOLD = 100;

interface ReaderViewProps {
  story: StoryRecord | null;
  settings: ReaderSettings;
  speech: UseSpeechReaderReturn;
  chapterLoading: boolean;
  chapterError: string | null;
  onUpdateSettings: (partial: Partial<ReaderSettings>) => void;
  onReflowStory: () => Promise<number>;
  onLoadChapterUrl: (url: string, autoPlay?: boolean) => Promise<void>;
  onOpenVoiceStudio: () => void;
  onGoToAddStory: () => void;
  onGoToLibrary: () => void;
}

const THEME_STYLES: Record<
  ReaderTheme,
  {
    pageBg: string;
    cardBg: string;
    text: string;
    muted: string;
    border: string;
    activePara: string;
    pillActive: string;
    selectBg: string;
  }
> = {
  dark: {
    pageBg: "bg-[#090b10]",
    cardBg: "bg-[#10141f]",
    text: "text-zinc-200",
    muted: "text-zinc-400",
    border: "border-white/10",
    activePara:
      "bg-amber-500/[0.10] border-l-4 border-amber-400 pl-4 pr-3 py-2.5 rounded-r-xl text-amber-50",
    pillActive: "bg-amber-500 text-zinc-950",
    selectBg: "bg-[#090b10] text-zinc-200",
  },
  sepia: {
    pageBg: "bg-[#f4ecd8]",
    cardBg: "bg-[#ece2c8]",
    text: "text-[#3b2f22]",
    muted: "text-[#6e5a44]",
    border: "border-[#d8c8a8]",
    activePara:
      "bg-[#e5d4b0] border-l-4 border-amber-700 pl-4 pr-3 py-2.5 rounded-r-xl text-[#24190f]",
    pillActive: "bg-amber-800 text-amber-50",
    selectBg: "bg-[#f4ecd8] text-[#3b2f22]",
  },
  light: {
    pageBg: "bg-[#fafaf9]",
    cardBg: "bg-white",
    text: "text-zinc-800",
    muted: "text-zinc-500",
    border: "border-zinc-200",
    activePara:
      "bg-amber-50 border-l-4 border-amber-500 pl-4 pr-3 py-2.5 rounded-r-xl text-zinc-950",
    pillActive: "bg-zinc-900 text-white",
    selectBg: "bg-white text-zinc-800",
  },
};

const FONT_SIZE_CLASS: Record<ReaderFontSize, string> = {
  sm: "text-[15px] leading-7",
  md: "text-[17px] leading-8",
  lg: "text-[19px] leading-8",
  xl: "text-[22px] leading-9",
};

interface DetectedHeading {
  index: number;
  label: string;
}

export function ReaderView({
  story,
  settings,
  speech,
  chapterLoading,
  chapterError,
  onUpdateSettings,
  onReflowStory,
  onLoadChapterUrl,
  onOpenVoiceStudio,
  onGoToAddStory,
  onGoToLibrary,
}: ReaderViewProps) {
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [userScrolledAway, setUserScrolledAway] = useState(false);
  const [reflowNotice, setReflowNotice] = useState<string | null>(null);
  const [manualSection, setManualSection] = useState<number | null>(null);

  const activeParagraphRef = useRef<HTMLParagraphElement | null>(null);
  const suppressScrollUntilRef = useRef(0);
  const lastTrackedParaRef = useRef(-1);

  const theme = THEME_STYLES[settings.theme];

  const totalParagraphs = story?.paragraphs.length ?? 0;
  const isPaginated = totalParagraphs > PAGINATION_THRESHOLD;
  const totalSections = isPaginated
    ? Math.ceil(totalParagraphs / SECTION_SIZE)
    : 1;
  const activeAudioSection = Math.floor(speech.paragraphIndex / SECTION_SIZE);
  const currentSection = isPaginated
    ? Math.min(totalSections - 1, Math.max(0, manualSection ?? activeAudioSection))
    : 0;
  const sectionStart = currentSection * SECTION_SIZE;
  const sectionEnd = isPaginated
    ? Math.min(totalParagraphs, sectionStart + SECTION_SIZE)
    : totalParagraphs;

  const visibleParagraphs = useMemo(() => {
    if (!story) return [];
    return story.paragraphs.slice(sectionStart, sectionEnd);
  }, [story, sectionStart, sectionEnd]);

  const detectedHeadings = useMemo<DetectedHeading[]>(() => {
    if (!story || story.paragraphs.length <= PAGINATION_THRESHOLD) return [];
    const found: DetectedHeading[] = [];
    for (let i = 0; i < story.paragraphs.length; i += 1) {
      const p = story.paragraphs[i].trim();
      if (p.length > 90) continue;
      if (
        /^(?:chapter|part|book|letter|section|prologue|epilogue|preface|introduction|appendix)\b/i.test(
          p
        ) ||
        (/^[IVXLCDM]{1,7}[.\s:-]*$/.test(p) && p.length <= 12)
      ) {
        found.push({
          index: i,
          label: p.length > 48 ? `${p.slice(0, 45)}...` : p,
        });
      }
      if (found.length >= 120) break;
    }
    return found;
  }, [story]);

  // Scroll to saved bookmark when opening a resumed story mid-chapter
  useEffect(() => {
    if (!story || speech.paragraphIndex <= 0) return;
    const el = activeParagraphRef.current;
    if (el) {
      suppressScrollUntilRef.current = Date.now() + 850;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    // Run only when this ReaderView instance mounts for a story
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story?.id]);

  // Auto-scroll active paragraph into view unless user manually scrolled away
  useEffect(() => {
    if (!story) return;
    const changed = lastTrackedParaRef.current !== speech.paragraphIndex;
    lastTrackedParaRef.current = speech.paragraphIndex;

    if (!changed || userScrolledAway || !speech.isPlaying) return;
    if (manualSection !== null && manualSection !== activeAudioSection) return;

    const el = activeParagraphRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const comfortablyVisible =
      rect.top >= 90 && rect.bottom <= viewportHeight - 170;

    if (!comfortablyVisible) {
      suppressScrollUntilRef.current = Date.now() + 850;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [
    story,
    speech.paragraphIndex,
    speech.isPlaying,
    userScrolledAway,
    manualSection,
    activeAudioSection,
  ]);

  // Detect manual user scroll away from active paragraph
  useEffect(() => {
    if (!story) return;

    const checkIfAway = () => {
      if (Date.now() < suppressScrollUntilRef.current) return;
      const el = activeParagraphRef.current;
      if (!el) {
        if (isPaginated && manualSection !== null) {
          setUserScrolledAway(true);
        }
        return;
      }
      const rect = el.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const outOfView =
        rect.bottom < 70 || rect.top > viewportHeight - 130;
      if (outOfView) {
        setUserScrolledAway(true);
      }
    };

    window.addEventListener("wheel", checkIfAway, { passive: true });
    window.addEventListener("touchmove", checkIfAway, { passive: true });
    window.addEventListener("scroll", checkIfAway, { passive: true });
    return () => {
      window.removeEventListener("wheel", checkIfAway);
      window.removeEventListener("touchmove", checkIfAway);
      window.removeEventListener("scroll", checkIfAway);
    };
  }, [story, isPaginated, manualSection]);

  const handleReturnToPosition = () => {
    setManualSection(null);
    setUserScrolledAway(false);
    window.setTimeout(() => {
      const el = activeParagraphRef.current;
      if (el) {
        suppressScrollUntilRef.current = Date.now() + 850;
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 30);
  };

  const handleSwitchSection = (targetSection: number) => {
    const clamped = Math.min(totalSections - 1, Math.max(0, targetSection));
    setManualSection(clamped === activeAudioSection ? null : clamped);
    suppressScrollUntilRef.current = Date.now() + 600;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCleanLineBreaks = async () => {
    const mergedCount = await onReflowStory();
    setReflowNotice(
      mergedCount > 0
        ? `Joined ${mergedCount} broken ${mergedCount === 1 ? "line" : "lines"}`
        : "Paragraphs are already clean"
    );
    window.setTimeout(() => setReflowNotice(null), 2600);
  };

  if (!story) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-400">
          <BookOpen className="h-8 w-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-white">
            No story open yet
          </h2>
          <p className="text-sm text-zinc-400">
            Load a web story URL, upload a PDF book, paste text manually, or
            resume a saved story from your offline library.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoToAddStory}
            className="rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors"
          >
            Add Story or PDF
          </button>
          <button
            type="button"
            onClick={onGoToLibrary}
            className="rounded-xl bg-white/10 hover:bg-white/15 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors"
          >
            Open My Library
          </button>
        </div>
      </div>
    );
  }

  const showReturnPill =
    userScrolledAway || (isPaginated && currentSection !== activeAudioSection);

  return (
    <div
      className={`flex-1 flex flex-col min-h-0 transition-colors ${theme.pageBg}`}
    >
      {/* Reader Sub-Header Toolbar */}
      <div
        className={`border-b ${theme.border} ${theme.cardBg} transition-colors`}
      >
        <div className="mx-auto max-w-3xl px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs">
              <span className={`font-medium truncate ${theme.muted}`}>
                {story.siteName}
              </span>
              {story.url && (
                <a
                  href={story.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 hover:underline shrink-0 ${theme.muted}`}
                >
                  <span>Source</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCleanLineBreaks()}
              title="Join broken PDF/website line wraps into clean paragraphs"
              className={`inline-flex items-center gap-1.5 rounded-xl border ${theme.border} px-2.5 sm:px-3 py-1.5 text-xs font-medium ${theme.text} hover:opacity-80 transition-opacity`}
            >
              {reflowNotice ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">{reflowNotice}</span>
                  <span className="sm:hidden">Cleaned</span>
                </>
              ) : (
                <>
                  <WrapText className="h-3.5 w-3.5 text-amber-400" />
                  <span>Clean Line Breaks</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAppearanceOpen((prev) => !prev)}
              aria-expanded={appearanceOpen}
              className={`inline-flex items-center gap-1.5 rounded-xl border ${theme.border} px-2.5 sm:px-3 py-1.5 text-xs font-medium ${theme.text} hover:opacity-80 transition-opacity`}
            >
              <Type className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reader Style</span>
              <span className="sm:hidden">Style</span>
            </button>
          </div>
        </div>

        {/* Appearance Customizer Panel */}
        {appearanceOpen && (
          <div
            className={`mx-auto max-w-3xl px-4 pb-3.5 pt-2 border-t ${theme.border} grid grid-cols-1 sm:grid-cols-3 gap-3`}
          >
            {/* Theme */}
            <div className="space-y-1.5">
              <span
                className={`block text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}
              >
                Theme
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: "dark", label: "Dark" },
                    { id: "sepia", label: "Sepia" },
                    { id: "light", label: "Light" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className={`rounded-lg py-1.5 text-xs font-medium border ${theme.border} transition-colors ${
                      settings.theme === t.id ? theme.pillActive : theme.text
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Font Size */}
            <div className="space-y-1.5">
              <span
                className={`block text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}
              >
                Font Size
              </span>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: "sm", label: "S" },
                    { id: "md", label: "M" },
                    { id: "lg", label: "L" },
                    { id: "xl", label: "XL" },
                  ] as const
                ).map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => onUpdateSettings({ fontSize: sz.id })}
                    className={`rounded-lg py-1.5 text-xs font-medium border ${theme.border} transition-colors ${
                      settings.fontSize === sz.id
                        ? theme.pillActive
                        : theme.text
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Font Style */}
            <div className="space-y-1.5">
              <span
                className={`block text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}
              >
                Font Style
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: "sans", label: "Sans" },
                    { id: "serif", label: "Serif" },
                  ] as { id: ReaderFontStyle; label: string }[]
                ).map((fs) => (
                  <button
                    key={fs.id}
                    type="button"
                    onClick={() => onUpdateSettings({ fontStyle: fs.id })}
                    className={`rounded-lg py-1.5 text-xs font-medium border ${theme.border} transition-colors ${
                      settings.fontStyle === fs.id
                        ? theme.pillActive
                        : theme.text
                    }`}
                  >
                    {fs.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Story Reading Canvas */}
      <article className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-20">
        {/* Title & Chapter Nav */}
        <header className={`space-y-4 pb-5 border-b ${theme.border}`}>
          <h1
            className={`text-2xl sm:text-3xl font-bold tracking-tight ${theme.text} ${
              settings.fontStyle === "serif" ? "font-serif" : "font-sans"
            }`}
          >
            {story.title}
          </h1>

          {(story.prevChapterUrl || story.nextChapterUrl) && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!story.prevChapterUrl || chapterLoading}
                onClick={() =>
                  story.prevChapterUrl &&
                  void onLoadChapterUrl(story.prevChapterUrl, false)
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border ${theme.border} px-3 py-2 text-xs font-medium ${theme.text} disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-80 transition-opacity`}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous Chapter</span>
              </button>

              <button
                type="button"
                disabled={!story.nextChapterUrl || chapterLoading}
                onClick={() =>
                  story.nextChapterUrl &&
                  void onLoadChapterUrl(story.nextChapterUrl, false)
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border ${theme.border} px-3 py-2 text-xs font-medium ${theme.text} disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-80 transition-opacity`}
              >
                <span>Next Chapter</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Windowed Book Section & Heading Jump Controls for Large Books */}
          {isPaginated && (
            <div
              className={`rounded-2xl border ${theme.border} ${theme.cardBg} p-3 space-y-2.5`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentSection <= 0}
                    onClick={() => handleSwitchSection(currentSection - 1)}
                    aria-label="Previous book section"
                    className={`inline-flex items-center gap-1 rounded-lg border ${theme.border} px-2.5 py-1.5 text-xs font-medium ${theme.text} disabled:opacity-40`}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>

                  <select
                    aria-label="Jump to book section"
                    value={currentSection}
                    onChange={(e) => handleSwitchSection(Number(e.target.value))}
                    className={`rounded-lg border ${theme.border} ${theme.selectBg} px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/50`}
                  >
                    {Array.from({ length: totalSections }, (_, idx) => {
                      const start = idx * SECTION_SIZE + 1;
                      const end = Math.min(
                        totalParagraphs,
                        (idx + 1) * SECTION_SIZE
                      );
                      return (
                        <option key={idx} value={idx}>
                          Section {idx + 1}/{totalSections} (Para {start}–{end})
                        </option>
                      );
                    })}
                  </select>

                  <button
                    type="button"
                    disabled={currentSection >= totalSections - 1}
                    onClick={() => handleSwitchSection(currentSection + 1)}
                    aria-label="Next book section"
                    className={`inline-flex items-center gap-1 rounded-lg border ${theme.border} px-2.5 py-1.5 text-xs font-medium ${theme.text} disabled:opacity-40`}
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {detectedHeadings.length > 0 && (
                  <select
                    aria-label="Jump to chapter or heading"
                    value=""
                    onChange={(e) => {
                      const targetPara = Number(e.target.value);
                      if (Number.isFinite(targetPara)) {
                        setManualSection(null);
                        setUserScrolledAway(false);
                        speech.jumpToPosition(targetPara, 0, speech.isPlaying);
                      }
                    }}
                    className={`max-w-full sm:max-w-[230px] rounded-lg border ${theme.border} ${theme.selectBg} px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/50`}
                  >
                    <option value="">Jump to chapter / heading...</option>
                    {detectedHeadings.map((h) => (
                      <option key={h.index} value={h.index}>
                        ¶{h.index + 1}: {h.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <p className={`text-[11px] ${theme.muted}`}>
                Showing paragraphs {sectionStart + 1}–{sectionEnd} of{" "}
                {totalParagraphs} for smooth rendering.
              </p>
            </div>
          )}

          {chapterLoading && (
            <div className="inline-flex items-center gap-2 text-xs text-amber-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading chapter...</span>
            </div>
          )}

          {chapterError && (
            <p className="text-xs text-rose-400">{chapterError}</p>
          )}
        </header>

        <p className={`text-xs ${theme.muted}`}>
          Tap any paragraph to jump straight there and listen continuously.
        </p>

        {/* Windowed Paragraphs with Continuous Active Paragraph Highlighting */}
        <div
          className={`space-y-4 ${FONT_SIZE_CLASS[settings.fontSize]} ${
            settings.fontStyle === "serif" ? "font-serif" : "font-sans"
          }`}
        >
          {visibleParagraphs.map((paragraph, localIdx) => {
            const pIdx = sectionStart + localIdx;
            const isActiveParagraph = pIdx === speech.paragraphIndex;

            return (
              <p
                key={`${story.id}-p-${pIdx}`}
                ref={isActiveParagraph ? activeParagraphRef : null}
                onClick={() => {
                  setManualSection(null);
                  setUserScrolledAway(false);
                  speech.jumpToPosition(pIdx, 0, true);
                }}
                className={`cursor-pointer rounded-xl transition-all duration-200 ${
                  isActiveParagraph
                    ? theme.activePara
                    : `${theme.text} opacity-85 hover:opacity-100 px-1 py-1`
                }`}
              >
                {paragraph}
              </p>
            );
          })}
        </div>

        {/* Bottom Section / Chapter Navigation */}
        {isPaginated && (
          <div
            className={`pt-4 border-t ${theme.border} flex items-center justify-between gap-2`}
          >
            <button
              type="button"
              disabled={currentSection <= 0}
              onClick={() => handleSwitchSection(currentSection - 1)}
              className={`inline-flex items-center gap-1.5 rounded-xl border ${theme.border} px-3.5 py-2 text-xs font-medium ${theme.text} disabled:opacity-40`}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous Section</span>
            </button>
            <span className={`text-xs ${theme.muted}`}>
              Section {currentSection + 1} / {totalSections}
            </span>
            <button
              type="button"
              disabled={currentSection >= totalSections - 1}
              onClick={() => handleSwitchSection(currentSection + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors"
            >
              <span>Next Section</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {(story.prevChapterUrl || story.nextChapterUrl) && (
          <footer
            className={`pt-6 border-t ${theme.border} flex items-center justify-between gap-3`}
          >
            <button
              type="button"
              disabled={!story.prevChapterUrl || chapterLoading}
              onClick={() =>
                story.prevChapterUrl &&
                void onLoadChapterUrl(story.prevChapterUrl, speech.isPlaying)
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border ${theme.border} px-4 py-2.5 text-sm font-medium ${theme.text} disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-80`}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Prev Chapter</span>
            </button>

            <button
              type="button"
              disabled={!story.nextChapterUrl || chapterLoading}
              onClick={() =>
                story.nextChapterUrl &&
                void onLoadChapterUrl(story.nextChapterUrl, speech.isPlaying)
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors"
            >
              <span>Next Chapter</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </footer>
        )}
      </article>

      {/* Floating Resume Auto-Scroll Pill */}
      {showReturnPill && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={handleReturnToPosition}
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 px-4 py-2 text-xs font-semibold shadow-xl shadow-black/40 transition-transform active:scale-95"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>Jump to Active Paragraph (#{speech.paragraphIndex + 1})</span>
          </button>
        </div>
      )}

      {/* Sticky Bottom Audio Player */}
      <AudioPlayerBar
        isPlaying={speech.isPlaying}
        isBuffering={speech.isBuffering}
        playbackEngine={speech.playbackEngine}
        supported={speech.supported}
        ttsError={speech.ttsError}
        activeVoice={speech.activeVoice}
        rate={settings.rate}
        pitch={settings.pitch}
        autoPlayNext={settings.autoPlayNext}
        hasNextChapter={Boolean(story.nextChapterUrl)}
        paragraphIndex={speech.paragraphIndex}
        totalParagraphs={speech.totalParagraphs}
        progressPercent={speech.progressPercent}
        sleepTimerMode={speech.sleepTimerMode}
        sleepRemainingSeconds={speech.sleepRemainingSeconds}
        onTogglePlayPause={speech.togglePlayPause}
        onRestartChapter={speech.restartChapter}
        onPrevSentence={speech.prevSentence}
        onNextSentence={speech.nextSentence}
        onPrevParagraph={speech.prevParagraph}
        onNextParagraph={speech.nextParagraph}
        onRateChange={(rate) => onUpdateSettings({ rate })}
        onPitchChange={(pitch) => onUpdateSettings({ pitch })}
        onAutoPlayNextChange={(autoPlayNext) =>
          onUpdateSettings({ autoPlayNext })
        }
        onSleepTimerChange={(mode: SleepTimerMode) =>
          speech.setSleepTimer(mode)
        }
        onOpenVoiceStudio={onOpenVoiceStudio}
      />
    </div>
  );
}
