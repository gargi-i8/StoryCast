"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Globe2,
  Loader2,
  Mic2,
  Play,
  Search,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import {
  getNeuralCountries,
  type NeuralVoiceOption,
} from "@/lib/voiceClassifier";
import { loadEdgeTipDismissed, saveEdgeTipDismissed } from "@/lib/storage";

interface VoiceStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  voices: NeuralVoiceOption[];
  selectedVoiceURI: string;
  previewingVoiceURI: string | null;
  previewLoadingVoiceURI: string | null;
  onSelectVoice: (voiceId: string) => void;
  onPreviewVoice: (voiceId: string) => void;
}

type GenderFilter = "all" | "female" | "male";

export function VoiceStudioModal({
  isOpen,
  onClose,
  voices,
  selectedVoiceURI,
  previewingVoiceURI,
  previewLoadingVoiceURI,
  onSelectVoice,
  onPreviewVoice,
}: VoiceStudioModalProps) {
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [tipDismissed, setTipDismissed] = useState<boolean>(() =>
    loadEdgeTipDismissed()
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const countries = useMemo(() => getNeuralCountries(voices), [voices]);

  const voicesInCountryAndQuery = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return voices.filter((v) => {
      if (countryFilter !== "ALL" && v.countryCode !== countryFilter) {
        return false;
      }
      if (q) {
        const hay =
          `${v.name} ${v.subtitle} ${v.countryName} ${v.lang} ${v.gender} ${v.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [voices, countryFilter, searchQuery]);

  const genderCounts = useMemo(() => {
    let female = 0;
    let male = 0;
    for (const v of voicesInCountryAndQuery) {
      if (v.gender === "female") female += 1;
      else if (v.gender === "male") male += 1;
    }
    return {
      all: voicesInCountryAndQuery.length,
      female,
      male,
    };
  }, [voicesInCountryAndQuery]);

  const filteredVoices = useMemo(() => {
    if (genderFilter === "all") return voicesInCountryAndQuery;
    return voicesInCountryAndQuery.filter((v) => v.gender === genderFilter);
  }, [voicesInCountryAndQuery, genderFilter]);

  if (!isOpen) return null;

  const handleDismissTip = () => {
    setTipDismissed(true);
    saveEdgeTipDismissed(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Voice Studio"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#11151f] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/25">
              <Mic2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-100">
                Neural Voice Studio
              </h2>
              <p className="text-xs text-zinc-400">
                {voices.length} continuous Neural narrators across{" "}
                {countries.length} countries — works on any browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Voice Studio"
            className="rounded-xl p-2 text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter Controls */}
        <div className="px-5 pt-3.5 pb-3 border-b border-white/10 space-y-3 shrink-0 bg-[#0d111a]">
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search voice name, style, or accent (e.g. Sonia, India, Aria)..."
              className="w-full rounded-xl bg-white/5 border border-white/10 pl-9 pr-8 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear voice search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Gender Filter Tabs */}
          <div
            className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/5 p-1"
            role="tablist"
            aria-label="Filter voices by gender"
          >
            {(
              [
                { id: "all", label: "All Voices", count: genderCounts.all },
                { id: "female", label: "Female", count: genderCounts.female },
                { id: "male", label: "Male", count: genderCounts.male },
              ] as const
            ).map((tab) => {
              const active = genderFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGenderFilter(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs sm:text-sm font-medium transition-all ${
                    active
                      ? "bg-amber-500 text-zinc-950 shadow-sm"
                      : "text-zinc-300 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none font-semibold ${
                      active
                        ? "bg-zinc-950/20 text-zinc-950"
                        : "bg-white/10 text-zinc-400"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Country / Accent Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setCountryFilter("ALL")}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                countryFilter === "ALL"
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
              }`}
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span>All Countries</span>
            </button>
            {countries.map((c) => {
              const active = countryFilter === c.code;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setCountryFilter(c.code)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                    active
                      ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                      : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  <span>{c.shortLabel}</span>
                  <span className="text-[10px] opacity-70">{c.count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Voice List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-2.5">
          {filteredVoices.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-300">
                No voices match the current filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setGenderFilter("all");
                  setCountryFilter("ALL");
                  setSearchQuery("");
                }}
                className="inline-flex items-center rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-white/15"
              >
                Reset Voice Filters
              </button>
            </div>
          ) : (
            filteredVoices.map((item) => {
              const isSelected = item.id === selectedVoiceURI;
              const isPreviewing = item.id === previewingVoiceURI;
              const isLoadingPreview = item.id === previewLoadingVoiceURI;

              return (
                <div
                  key={item.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl p-3.5 border transition-all ${
                    isSelected
                      ? "bg-amber-500/10 border-amber-500/50 shadow-sm"
                      : "bg-white/[0.03] border-white/10 hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-zinc-100">
                        {item.name}
                      </span>
                      <span className="text-xs text-zinc-400">
                        {item.subtitle}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        Neural
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-zinc-300">{item.countryBadge}</span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          item.gender === "female"
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                            : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                        }`}
                      >
                        {item.gender === "female" ? "Female" : "Male"}
                      </span>
                      <span className="text-[11px] text-zinc-500 font-mono">
                        {item.id}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onPreviewVoice(item.id)}
                      aria-label={
                        isPreviewing
                          ? `Stop previewing ${item.name}`
                          : `Preview ${item.name}`
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium border transition-colors ${
                        isPreviewing || isLoadingPreview
                          ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                          : "bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10"
                      }`}
                    >
                      {isLoadingPreview ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Loading</span>
                        </>
                      ) : isPreviewing ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-current" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Preview</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectVoice(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                        isSelected
                          ? "bg-amber-500 text-zinc-950"
                          : "bg-white/10 text-zinc-100 hover:bg-amber-500 hover:text-zinc-950"
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                          <span>Selected</span>
                        </>
                      ) : (
                        <span>Select</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Subtle Dismissible Tip */}
        {!tipDismissed && (
          <div className="px-5 py-3 border-t border-white/10 bg-amber-500/10 flex items-start justify-between gap-3 shrink-0">
            <p className="text-xs text-amber-200/90 leading-relaxed">
              <strong className="font-semibold text-amber-200">Tip:</strong>{" "}
              Neural voices stream continuous audio across Chrome, Safari, and
              Edge. If you go offline, StoryCast automatically falls back to
              your device&apos;s built-in speech voices.
            </p>
            <button
              type="button"
              onClick={handleDismissTip}
              aria-label="Dismiss voice tip"
              className="shrink-0 rounded-lg p-1 text-amber-200/70 hover:text-amber-100 hover:bg-amber-500/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
