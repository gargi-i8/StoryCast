"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  Mic2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { PlaybackEngineMode } from "@/hooks/useSpeechReader";
import type { NeuralVoiceOption } from "@/lib/voiceClassifier";
import type { SleepTimerMode } from "@/types/story";

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

const SLEEP_OPTIONS: { id: SleepTimerMode; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "15m", label: "15 min" },
  { id: "30m", label: "30 min" },
  { id: "45m", label: "45 min" },
  { id: "end_of_chapter", label: "End of Chapter" },
];

interface AudioPlayerBarProps {
  isPlaying: boolean;
  isBuffering: boolean;
  playbackEngine: PlaybackEngineMode;
  supported: boolean;
  ttsError: string | null;
  activeVoice: NeuralVoiceOption;
  rate: number;
  pitch: number;
  autoPlayNext: boolean;
  hasNextChapter: boolean;
  paragraphIndex: number;
  totalParagraphs: number;
  progressPercent: number;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSeconds: number | null;
  onTogglePlayPause: () => void;
  onRestartChapter: () => void;
  onPrevSentence: () => void;
  onNextSentence: () => void;
  onPrevParagraph: () => void;
  onNextParagraph: () => void;
  onRateChange: (rate: number) => void;
  onPitchChange: (pitch: number) => void;
  onAutoPlayNextChange: (enabled: boolean) => void;
  onSleepTimerChange: (mode: SleepTimerMode) => void;
  onOpenVoiceStudio: () => void;
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function AudioPlayerBar({
  isPlaying,
  isBuffering,
  playbackEngine,
  supported,
  ttsError,
  activeVoice,
  rate,
  pitch,
  autoPlayNext,
  hasNextChapter,
  paragraphIndex,
  totalParagraphs,
  progressPercent,
  sleepTimerMode,
  sleepRemainingSeconds,
  onTogglePlayPause,
  onRestartChapter,
  onPrevSentence,
  onNextSentence,
  onPrevParagraph,
  onNextParagraph,
  onRateChange,
  onPitchChange,
  onAutoPlayNextChange,
  onSleepTimerChange,
  onOpenVoiceStudio,
}: AudioPlayerBarProps) {
  const [controlsOpen, setControlsOpen] = useState(false);

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.findIndex((s) => Math.abs(s - rate) < 0.01);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onRateChange(next);
  };

  const sleepLabel =
    sleepTimerMode === "off"
      ? "Sleep"
      : sleepTimerMode === "end_of_chapter"
        ? "End Ch."
        : sleepRemainingSeconds !== null
          ? formatCountdown(sleepRemainingSeconds)
          : sleepTimerMode;

  return (
    <div className="sticky bottom-0 z-30 border-t border-white/10 bg-[#0d111a]/95 backdrop-blur-xl text-zinc-100 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_rgba(0,0,0,0.45)]">
      {/* Progress Bar */}
      <div className="h-1 w-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Expanded Audio Settings Drawer */}
      {controlsOpen && (
        <div className="mx-auto max-w-3xl px-4 pt-3.5 pb-2 border-b border-white/10 space-y-3.5 bg-[#0a0d14]/80">
          {/* Speed Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-zinc-400">
                Reading Speed
              </span>
              <span className="font-mono text-amber-300">
                {rate.toFixed(2).replace(/\.00$/, ".0")}x
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {SPEED_OPTIONS.map((speed) => {
                const active = Math.abs(rate - speed) < 0.01;
                return (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => onRateChange(speed)}
                    className={`rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-amber-500 text-zinc-950"
                        : "bg-white/5 text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {speed}x
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pitch Control */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="pitch-slider"
                className="font-semibold uppercase tracking-wider text-zinc-400"
              >
                Voice Pitch
              </label>
              <div className="flex items-center gap-2">
                <span className="font-mono text-amber-300">
                  {pitch.toFixed(2)}
                </span>
                {Math.abs(pitch - 1.0) >= 0.01 && (
                  <button
                    type="button"
                    onClick={() => onPitchChange(1.0)}
                    className="rounded px-1.5 py-0.5 text-[11px] bg-white/10 text-zinc-300 hover:text-white"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
            <input
              id="pitch-slider"
              type="range"
              min={0.8}
              max={1.2}
              step={0.05}
              value={pitch}
              onChange={(e) => onPitchChange(parseFloat(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-zinc-500">
              <span>0.8 (Deeper)</span>
              <span>1.0 (Default)</span>
              <span>1.2 (Brighter)</span>
            </div>
          </div>

          {/* Sleep Timer */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-zinc-400">
                Sleep Timer
              </span>
              {sleepTimerMode !== "off" && (
                <span className="text-amber-300 font-medium">{sleepLabel}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SLEEP_OPTIONS.map((opt) => {
                const active = sleepTimerMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSleepTimerChange(opt.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                      active
                        ? "bg-amber-500/20 border-amber-400/60 text-amber-200"
                        : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-Play Next Chapter */}
          <div className="flex items-center justify-between pt-1 pb-1">
            <div>
              <p className="text-xs font-semibold text-zinc-200">
                Auto-Play Next Chapter
              </p>
              <p className="text-[11px] text-zinc-400">
                {hasNextChapter
                  ? "Automatically loads and narrates the next chapter when finished."
                  : "Available when a Next Chapter link is detected."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoPlayNext}
              aria-label="Toggle Auto-Play Next Chapter"
              onClick={() => onAutoPlayNextChange(!autoPlayNext)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                autoPlayNext ? "bg-amber-500" : "bg-zinc-700"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  autoPlayNext ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>
      )}

      {/* Main Sticky Player Row */}
      <div className="mx-auto max-w-3xl px-3 sm:px-4 py-2.5 space-y-2">
        {ttsError && (
          <p className="text-xs text-rose-300 text-center">{ttsError}</p>
        )}

        {/* Top Info Strip: Voice Picker Trigger + Engine & Progress */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onOpenVoiceStudio}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1 text-xs text-zinc-200 max-w-[65%] transition-colors"
          >
            <Mic2 className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              {activeVoice.countryFlag} {activeVoice.name} ·{" "}
              {activeVoice.gender === "female" ? "Female" : "Male"}
            </span>
          </button>

          <div className="flex items-center gap-2 text-zinc-400 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                playbackEngine === "neural"
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-zinc-700/60 text-zinc-300"
              }`}
            >
              {playbackEngine === "neural" ? "Neural" : "Offline"}
            </span>
            <span className="font-mono text-[11px]">
              Para {Math.min(paragraphIndex + 1, Math.max(1, totalParagraphs))}/
              {totalParagraphs}
            </span>
            <span className="text-amber-300 font-semibold text-[11px]">
              {progressPercent}%
            </span>
          </div>
        </div>

        {/* Transport & Quick Controls */}
        <div className="flex items-center justify-between gap-1.5">
          {/* Left Quick Buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRestartChapter}
              title="Restart Chapter"
              aria-label="Restart Chapter"
              className="rounded-xl p-2 text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={cycleSpeed}
              title="Cycle Playback Speed"
              aria-label={`Playback speed ${rate}x`}
              className="rounded-xl px-2 py-1.5 text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-amber-300 transition-colors"
            >
              {rate}x
            </button>
          </div>

          {/* Center Transport Controls */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={onPrevParagraph}
              title="Previous Paragraph"
              aria-label="Previous Paragraph"
              className="rounded-xl p-2 text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ChevronsLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onPrevSentence}
              title="Rewind 5 seconds / Previous Paragraph"
              aria-label="Rewind 5 seconds"
              className="rounded-xl p-2 text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              disabled={!supported || totalParagraphs === 0}
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? "Pause reading" : "Start reading"}
              className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 shadow-lg shadow-amber-500/25 transition-all active:scale-95"
            >
              {isBuffering ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNextSentence}
              title="Forward 5 seconds / Next Paragraph"
              aria-label="Forward 5 seconds"
              className="rounded-xl p-2 text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onNextParagraph}
              title="Next Paragraph"
              aria-label="Next Paragraph"
              className="rounded-xl p-2 text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ChevronsRight className="h-5 w-5" />
            </button>
          </div>

          {/* Right Quick Buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setControlsOpen((o) => !o)}
              title="Sleep Timer"
              aria-label="Sleep Timer and Audio Controls"
              className={`hidden sm:inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                sleepTimerMode !== "off"
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>{sleepLabel}</span>
            </button>

            {hasNextChapter && (
              <button
                type="button"
                onClick={() => onAutoPlayNextChange(!autoPlayNext)}
                title="Auto-Play Next Chapter"
                aria-label="Toggle Auto-Play Next Chapter"
                className={`hidden md:inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                  autoPlayNext
                    ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                    : "bg-white/5 border-white/10 text-zinc-400 hover:bg-white/10"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Auto Next</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setControlsOpen((o) => !o)}
              aria-expanded={controlsOpen}
              aria-label="Audio settings (Speed, Pitch, Sleep Timer)"
              className={`inline-flex items-center gap-1 rounded-xl p-2 border transition-colors ${
                controlsOpen || sleepTimerMode !== "off"
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
