"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { splitParagraphForFallback } from "@/lib/textChunker";
import {
  classifyAndSortVoices,
  findNeuralVoice,
  NEURAL_VOICE_CATALOG,
  pickMatchingBrowserVoice,
  type ClassifiedVoice,
  type NeuralVoiceOption,
} from "@/lib/voiceClassifier";
import type { SleepTimerMode } from "@/types/story";

const PREVIEW_SAMPLE_TEXT =
  "Hello! Here is how I will read your stories aloud.";
const TTS_FETCH_TIMEOUT_MS = 22_000;
const PREVIEW_FETCH_TIMEOUT_MS = 15_000;
const MAX_TTS_FETCH_ATTEMPTS = 3;
const FALLBACK_CHUNK_MAX_CHARS = 240;
const SPEAKABLE_TEXT_PATTERN = /[\p{L}\p{N}]/u;

export type PlaybackEngineMode = "neural" | "browser";

export interface UseSpeechReaderOptions {
  storyId: string | null;
  title: string;
  siteName: string;
  paragraphs: string[];
  voiceURI: string | null;
  rate: number;
  pitch: number;
  autoPlayNext: boolean;
  hasNextChapter: boolean;
  hasPrevChapter: boolean;
  onProgressChange?: (paragraphIndex: number, sentenceIndex: number) => void;
  onChapterComplete?: () => void;
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
}

export interface UseSpeechReaderReturn {
  supported: boolean;
  voices: NeuralVoiceOption[];
  browserVoices: ClassifiedVoice[];
  voicesLoaded: boolean;
  activeVoice: NeuralVoiceOption;
  playbackEngine: PlaybackEngineMode;
  isBuffering: boolean;
  isPlaying: boolean;
  previewingVoiceURI: string | null;
  previewLoadingVoiceURI: string | null;
  paragraphIndex: number;
  sentenceIndex: number;
  totalParagraphs: number;
  progressPercent: number;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSeconds: number | null;
  ttsError: string | null;
  play: () => void;
  pause: () => void;
  togglePlayPause: () => void;
  restartChapter: () => void;
  nextSentence: () => void;
  prevSentence: () => void;
  nextParagraph: () => void;
  prevParagraph: () => void;
  jumpToPosition: (
    paragraphIdx: number,
    sentenceIdx?: number,
    autoPlay?: boolean
  ) => void;
  syncPositionForStory: (
    paragraphsSource: string[],
    paragraphIdx: number,
    sentenceIdx: number,
    autoPlay?: boolean
  ) => void;
  previewVoice: (voiceId: string) => void;
  stopPreview: () => void;
  setSleepTimer: (mode: SleepTimerMode) => void;
}

function getSleepDurationSeconds(mode: SleepTimerMode): number | null {
  switch (mode) {
    case "15m":
      return 15 * 60;
    case "30m":
      return 30 * 60;
    case "45m":
      return 45 * 60;
    default:
      return null;
  }
}

function makeCacheKey(
  cacheEpoch: number,
  paragraphIdx: number,
  voiceId: string,
  rate: number,
  pitch: number
): string {
  return `${cacheEpoch}|${voiceId}|${rate.toFixed(2)}|${pitch.toFixed(2)}|${paragraphIdx}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useSpeechReader(
  options: UseSpeechReaderOptions
): UseSpeechReaderReturn {
  const {
    storyId,
    title,
    siteName,
    paragraphs,
    voiceURI,
    rate,
    pitch,
    autoPlayNext,
    hasNextChapter,
    hasPrevChapter,
    onProgressChange,
    onChapterComplete,
    onNextChapter,
    onPrevChapter,
  } = options;

  const [browserVoices, setBrowserVoices] = useState<ClassifiedVoice[]>([]);
  const [playbackEngine, setPlaybackEngine] =
    useState<PlaybackEngineMode>("neural");
  const [isBuffering, setIsBuffering] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewingVoiceURI, setPreviewingVoiceURI] = useState<string | null>(
    null
  );
  const [previewLoadingVoiceURI, setPreviewLoadingVoiceURI] = useState<
    string | null
  >(null);
  const [paragraphIndex, setParagraphIndex] = useState(0);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>("off");
  const [sleepRemainingSeconds, setSleepRemainingSeconds] = useState<
    number | null
  >(null);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const activeVoice = useMemo(
    () => findNeuralVoice(voiceURI),
    [voiceURI]
  );

  // Persistent single HTMLAudioElements for reliable Safari/iOS/Chrome transitions
  const storyAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewTokenRef = useRef(0);

  // Blob URL cache & in-flight deduplication for zero-gap pre-fetching
  const cacheEpochRef = useRef(0);
  const syncedParagraphsRef = useRef<string[]>(paragraphs);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightRef = useRef<Map<string, Promise<string | null>>>(new Map());

  const sessionTokenRef = useRef(0);
  const dividerTimeoutRef = useRef<number | null>(null);
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const sleepEndAtRef = useRef<number | null>(null);
  const playParagraphRef = useRef<
    ((targetP: number, bypassCache?: boolean) => Promise<void>) | null
  >(null);

  const stateRef = useRef({
    paragraphs,
    activeVoice,
    browserVoices,
    rate,
    pitch,
    autoPlayNext,
    hasNextChapter,
    hasPrevChapter,
    isPlaying,
    paragraphIndex,
    sentenceIndex,
    sleepTimerMode,
    onProgressChange,
    onChapterComplete,
    onNextChapter,
    onPrevChapter,
  });

  useEffect(() => {
    stateRef.current = {
      paragraphs,
      activeVoice,
      browserVoices,
      rate,
      pitch,
      autoPlayNext,
      hasNextChapter,
      hasPrevChapter,
      isPlaying,
      paragraphIndex,
      sentenceIndex,
      sleepTimerMode,
      onProgressChange,
      onChapterComplete,
      onNextChapter,
      onPrevChapter,
    };
  });

  const getStoryAudio = useCallback((): HTMLAudioElement | null => {
    if (typeof window === "undefined") return null;
    if (!storyAudioRef.current) {
      const audio = new Audio();
      audio.preload = "auto";
      storyAudioRef.current = audio;
    }
    return storyAudioRef.current;
  }, []);

  const getPreviewAudio = useCallback((): HTMLAudioElement | null => {
    if (typeof window === "undefined") return null;
    if (!previewAudioRef.current) {
      const audio = new Audio();
      audio.preload = "auto";
      previewAudioRef.current = audio;
    }
    return previewAudioRef.current;
  }, []);

  const clearAudioCache = useCallback(() => {
    cacheEpochRef.current += 1;
    for (const url of audioCacheRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    audioCacheRef.current.clear();
    inFlightRef.current.clear();
  }, []);

  const pruneOldCacheEntries = useCallback((currentP: number) => {
    const activeEpochPrefix = `${cacheEpochRef.current}|`;
    for (const [key, url] of audioCacheRef.current.entries()) {
      if (!key.startsWith(activeEpochPrefix)) {
        URL.revokeObjectURL(url);
        audioCacheRef.current.delete(key);
        continue;
      }
      const parts = key.split("|");
      const idx = Number(parts[parts.length - 1]);
      if (Number.isFinite(idx) && idx < currentP - 2) {
        URL.revokeObjectURL(url);
        audioCacheRef.current.delete(key);
      }
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (lock) {
      try {
        await lock.release();
      } catch {
        // Ignore already released wake lock errors
      }
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !("wakeLock" in navigator) ||
      typeof navigator.wakeLock?.request !== "function"
    ) {
      return;
    }
    if (document.visibilityState !== "visible") return;
    if (wakeLockRef.current && !wakeLockRef.current.released) return;
    try {
      wakeLockRef.current = await navigator.wakeLock.request("screen");
    } catch {
      // Wake Lock may be denied on low battery or unsupported contexts
    }
  }, []);

  const stopAllPlaybackPrimitives = useCallback(() => {
    sessionTokenRef.current += 1;
    if (dividerTimeoutRef.current !== null) {
      window.clearTimeout(dividerTimeoutRef.current);
      dividerTimeoutRef.current = null;
    }
    currentUtteranceRef.current = null;
    setIsBuffering(false);

    const audio = storyAudioRef.current;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.ontimeupdate = null;
      audio.onloadedmetadata = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    }
  }, []);

  const stopPreview = useCallback(() => {
    previewTokenRef.current += 1;
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    setPreviewingVoiceURI(null);
    setPreviewLoadingVoiceURI(null);

    const previewAudio = previewAudioRef.current;
    if (previewAudio) {
      previewAudio.onended = null;
      previewAudio.onerror = null;
      previewAudio.pause();
      previewAudio.removeAttribute("src");
      previewAudio.load();
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    }
  }, []);

  // Load fallback browser voices quietly for offline use
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      const raw = synth.getVoices();
      if (raw.length > 0) {
        setBrowserVoices(classifyAndSortVoices(raw));
      }
    };
    queueMicrotask(loadVoices);
    synth.addEventListener("voiceschanged", loadVoices);
    return () => {
      synth.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  const fetchNeuralAudioUrl = useCallback(
    (
      paragraphIdx: number,
      text: string,
      voiceId: string,
      speechRate: number,
      speechPitch: number,
      options?: { bypassCache?: boolean }
    ): Promise<string | null> => {
      const epoch = cacheEpochRef.current;
      const key = makeCacheKey(
        epoch,
        paragraphIdx,
        voiceId,
        speechRate,
        speechPitch
      );

      if (options?.bypassCache) {
        const staleUrl = audioCacheRef.current.get(key);
        if (staleUrl) {
          URL.revokeObjectURL(staleUrl);
          audioCacheRef.current.delete(key);
        }
        inFlightRef.current.delete(key);
      } else {
        const cached = audioCacheRef.current.get(key);
        if (cached) {
          return Promise.resolve(cached);
        }

        const existingFlight = inFlightRef.current.get(key);
        if (existingFlight) {
          return existingFlight;
        }
      }

      let promise: Promise<string | null> | null = null;
      promise = (async () => {
        try {
          for (let attempt = 1; attempt <= MAX_TTS_FETCH_ATTEMPTS; attempt += 1) {
            if (epoch !== cacheEpochRef.current) {
              return null;
            }
            if (typeof navigator !== "undefined" && navigator.onLine === false) {
              return null;
            }

            const controller = new AbortController();
            const timeoutId = window.setTimeout(
              () => controller.abort(),
              TTS_FETCH_TIMEOUT_MS
            );

            try {
              const response = await fetch("/api/tts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({
                  text,
                  voice: voiceId,
                  rate: speechRate,
                  pitch: speechPitch,
                }),
              });

              if (response.ok) {
                const blob = await response.blob();
                if (blob.size > 0) {
                  if (epoch !== cacheEpochRef.current) {
                    return null;
                  }
                  const blobUrl = URL.createObjectURL(blob);
                  audioCacheRef.current.set(key, blobUrl);
                  return blobUrl;
                }
              } else if (
                response.status < 500 &&
                response.status !== 429 &&
                response.status !== 408
              ) {
                return null;
              }
            } catch {
              // Retry transient timeouts and wake-up network errors
            } finally {
              window.clearTimeout(timeoutId);
            }

            if (attempt < MAX_TTS_FETCH_ATTEMPTS) {
              await sleep(450 * attempt);
            }
          }

          return null;
        } finally {
          if (promise && inFlightRef.current.get(key) === promise) {
            inFlightRef.current.delete(key);
          }
        }
      })();

      inFlightRef.current.set(key, promise);
      return promise;
    },
    []
  );

  const prefetchParagraph = useCallback(
    (paragraphIdx: number) => {
      const { paragraphs: list, activeVoice: voice, rate: r, pitch: p } =
        stateRef.current;
      if (paragraphIdx < 0 || paragraphIdx >= list.length) return;
      const text = list[paragraphIdx]?.trim();
      if (!text) return;
      void fetchNeuralAudioUrl(paragraphIdx, text, voice.id, r, p);
    },
    [fetchNeuralAudioUrl]
  );

  const handleChapterFinished = useCallback(() => {
    setIsPlaying(false);
    setIsBuffering(false);
    stateRef.current.isPlaying = false;
    void releaseWakeLock();

    const mode = stateRef.current.sleepTimerMode;
    if (mode === "end_of_chapter") {
      setSleepTimerMode("off");
      setSleepRemainingSeconds(null);
      return;
    }

    if (stateRef.current.autoPlayNext && stateRef.current.hasNextChapter) {
      stateRef.current.onChapterComplete?.();
    }
  }, [releaseWakeLock]);

  const speakParagraphViaBrowserFallback = useCallback(
    (targetP: number, text: string, token: number) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setIsPlaying(false);
        setIsBuffering(false);
        stateRef.current.isPlaying = false;
        setTtsError(
          "Audio stream is unavailable offline and this browser has no local speech synthesis."
        );
        void releaseWakeLock();
        return;
      }

      setPlaybackEngine("browser");
      setIsBuffering(false);
      setTtsError(
        "Neural voice temporarily unavailable — using offline voice for this paragraph."
      );
      const chunks = splitParagraphForFallback(text, FALLBACK_CHUNK_MAX_CHARS);
      if (chunks.length === 0) {
        void playParagraphRef.current?.(targetP + 1);
        return;
      }

      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        synth.cancel();
      }

      const liveRawVoices = synth.getVoices();
      const availableVoices =
        liveRawVoices.length > 0
          ? classifyAndSortVoices(liveRawVoices)
          : stateRef.current.browserVoices;
      if (
        liveRawVoices.length > 0 &&
        stateRef.current.browserVoices.length === 0
      ) {
        setBrowserVoices(availableVoices);
      }

      const fallbackVoice = pickMatchingBrowserVoice(
        availableVoices,
        stateRef.current.activeVoice
      );

      const speakPart = (partIdx: number) => {
        if (token !== sessionTokenRef.current) return;
        if (partIdx >= chunks.length) {
          void playParagraphRef.current?.(targetP + 1);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[partIdx]);
        if (fallbackVoice) {
          utterance.voice = fallbackVoice.voice;
          utterance.lang = fallbackVoice.lang;
        } else {
          utterance.lang = stateRef.current.activeVoice.lang;
        }
        utterance.rate = stateRef.current.rate;
        utterance.pitch = stateRef.current.pitch;
        currentUtteranceRef.current = utterance;

        utterance.onend = () => {
          if (token !== sessionTokenRef.current) return;
          speakPart(partIdx + 1);
        };

        utterance.onerror = (event) => {
          if (token !== sessionTokenRef.current) return;
          if (event.error === "canceled" || event.error === "interrupted") {
            return;
          }
          speakPart(partIdx + 1);
        };

        synth.speak(utterance);
      };

      speakPart(0);
    },
    [releaseWakeLock]
  );

  const playParagraph = useCallback(
    async (targetP: number, bypassCache = false) => {
      const list = stateRef.current.paragraphs;
      let p = Math.max(0, targetP);
      while (p < list.length && !list[p]?.trim()) {
        p += 1;
      }

      if (p >= list.length) {
        stopAllPlaybackPrimitives();
        handleChapterFinished();
        return;
      }

      stopPreview();
      stopAllPlaybackPrimitives();
      const token = sessionTokenRef.current;

      const text = list[p].trim();
      const voice = stateRef.current.activeVoice;
      const speechRate = stateRef.current.rate;
      const speechPitch = stateRef.current.pitch;

      setTtsError(null);
      setParagraphIndex(p);
      setSentenceIndex(0);
      setIsPlaying(true);
      setIsBuffering(true);
      stateRef.current.paragraphIndex = p;
      stateRef.current.sentenceIndex = 0;
      stateRef.current.isPlaying = true;
      stateRef.current.onProgressChange?.(p, 0);

      void requestWakeLock();
      pruneOldCacheEntries(p);

      // Pause briefly on decorative scene breaks (e.g. "***", "---") instead of
      // risking empty TTS audio or browser voice fallback reading punctuation aloud.
      if (!SPEAKABLE_TEXT_PATTERN.test(text)) {
        setIsBuffering(false);
        prefetchParagraph(p + 1);
        dividerTimeoutRef.current = window.setTimeout(() => {
          dividerTimeoutRef.current = null;
          if (token !== sessionTokenRef.current) return;
          void playParagraphRef.current?.(p + 1);
        }, 350);
        return;
      }

      // Start background pre-fetch for N+1 right away if N is already cached,
      // otherwise wait until N resolves so first-paragraph latency stays minimal.
      const currentKey = makeCacheKey(
        cacheEpochRef.current,
        p,
        voice.id,
        speechRate,
        speechPitch
      );
      const isCurrentCached =
        !bypassCache && audioCacheRef.current.has(currentKey);
      if (isCurrentCached) {
        prefetchParagraph(p + 1);
      }

      const blobUrl = await fetchNeuralAudioUrl(
        p,
        text,
        voice.id,
        speechRate,
        speechPitch,
        { bypassCache }
      );

      if (token !== sessionTokenRef.current) {
        return;
      }

      if (!blobUrl) {
        // Automatic offline/error fallback to whole-paragraph browser TTS
        speakParagraphViaBrowserFallback(p, text, token);
        return;
      }

      const audio = getStoryAudio();
      if (!audio) {
        speakParagraphViaBrowserFallback(p, text, token);
        return;
      }

      setPlaybackEngine("neural");
      audio.src = blobUrl;

      audio.onloadedmetadata = () => {
        if (token !== sessionTokenRef.current) return;
        if (
          typeof navigator !== "undefined" &&
          "mediaSession" in navigator &&
          typeof navigator.mediaSession.setPositionState === "function" &&
          Number.isFinite(audio.duration) &&
          audio.duration > 0
        ) {
          try {
            navigator.mediaSession.setPositionState({
              duration: audio.duration,
              playbackRate: 1,
              position: Math.min(audio.currentTime, audio.duration),
            });
          } catch {
            // Ignore partial browser MediaSession implementations
          }
        }
      };

      audio.onended = () => {
        if (token !== sessionTokenRef.current) return;
        void playParagraphRef.current?.(p + 1);
      };

      audio.onerror = () => {
        if (token !== sessionTokenRef.current) return;
        // If a cached blob URL was evicted/invalidated while idle, re-fetch fresh
        // Neural audio once before falling back to browser speechSynthesis.
        if (!bypassCache) {
          void playParagraphRef.current?.(p, true);
          return;
        }
        speakParagraphViaBrowserFallback(p, text, token);
      };

      try {
        await audio.play();
        if (token !== sessionTokenRef.current) {
          audio.pause();
          return;
        }
        setIsBuffering(false);
        if (!isCurrentCached) {
          prefetchParagraph(p + 1);
        }
      } catch {
        if (token !== sessionTokenRef.current) return;
        // Browser blocked play() or audio playback failed; fall back cleanly or pause
        setIsBuffering(false);
        setIsPlaying(false);
        stateRef.current.isPlaying = false;
        setTtsError("Tap Play to start audio playback.");
        void releaseWakeLock();
      }
    },
    [
      fetchNeuralAudioUrl,
      getStoryAudio,
      handleChapterFinished,
      prefetchParagraph,
      pruneOldCacheEntries,
      releaseWakeLock,
      requestWakeLock,
      speakParagraphViaBrowserFallback,
      stopAllPlaybackPrimitives,
      stopPreview,
    ]
  );

  useEffect(() => {
    playParagraphRef.current = playParagraph;
  }, [playParagraph]);

  // Clear cached blobs when the active story is closed or cleared outside syncPositionForStory
  const prevStoryIdRef = useRef<string | null>(storyId);
  useEffect(() => {
    const prev = prevStoryIdRef.current;
    prevStoryIdRef.current = storyId;
    if (storyId === null && prev !== null) {
      stopAllPlaybackPrimitives();
      clearAudioCache();
      syncedParagraphsRef.current = [];
    }
  }, [storyId, clearAudioCache, stopAllPlaybackPrimitives]);

  // Re-acquire wake lock when returning to visible tab while playing
  useEffect(() => {
    const handleVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        stateRef.current.isPlaying
      ) {
        void requestWakeLock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [requestWakeLock]);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      stopPreview();
      stopAllPlaybackPrimitives();
      clearAudioCache();
      void releaseWakeLock();
    };
  }, [clearAudioCache, releaseWakeLock, stopAllPlaybackPrimitives, stopPreview]);

  const pause = useCallback(() => {
    stopAllPlaybackPrimitives();
    setIsPlaying(false);
    stateRef.current.isPlaying = false;
    void releaseWakeLock();
  }, [releaseWakeLock, stopAllPlaybackPrimitives]);

  const play = useCallback(() => {
    const list = stateRef.current.paragraphs;
    if (list.length === 0) return;

    // Prime persistent audio element inside user gesture for iOS Safari
    const audio = getStoryAudio();
    if (audio && !audio.src) {
      audio.load();
    }

    let p = stateRef.current.paragraphIndex;
    if (p >= list.length) {
      p = 0;
    }
    void playParagraph(p);
  }, [getStoryAudio, playParagraph]);

  const togglePlayPause = useCallback(() => {
    if (stateRef.current.isPlaying) {
      pause();
    } else {
      play();
    }
  }, [pause, play]);

  const restartChapter = useCallback(() => {
    if (stateRef.current.paragraphs.length === 0) return;
    void playParagraph(0);
  }, [playParagraph]);

  const jumpToPosition = useCallback(
    (paragraphIdx: number, sentenceIdx = 0, autoPlay?: boolean) => {
      const list = stateRef.current.paragraphs;
      if (list.length === 0) return;
      const clampedP = Math.min(Math.max(0, paragraphIdx), list.length - 1);
      const shouldPlay =
        autoPlay !== undefined ? autoPlay : stateRef.current.isPlaying;

      if (shouldPlay) {
        void playParagraph(clampedP);
      } else {
        setParagraphIndex(clampedP);
        setSentenceIndex(sentenceIdx);
        stateRef.current.paragraphIndex = clampedP;
        stateRef.current.sentenceIndex = sentenceIdx;
        stateRef.current.onProgressChange?.(clampedP, sentenceIdx);
      }
    },
    [playParagraph]
  );

  const syncPositionForStory = useCallback(
    (
      paragraphsSource: string[],
      paragraphIdx: number,
      sentenceIdx: number,
      autoPlay = false
    ) => {
      stopAllPlaybackPrimitives();
      setIsPlaying(false);
      stateRef.current.isPlaying = false;
      stateRef.current.paragraphs = paragraphsSource;

      if (paragraphsSource !== syncedParagraphsRef.current) {
        syncedParagraphsRef.current = paragraphsSource;
        clearAudioCache();
      }

      if (paragraphsSource.length === 0) {
        setParagraphIndex(0);
        setSentenceIndex(0);
        stateRef.current.paragraphIndex = 0;
        stateRef.current.sentenceIndex = 0;
        void releaseWakeLock();
        return;
      }

      const clampedP = Math.min(
        Math.max(0, paragraphIdx),
        paragraphsSource.length - 1
      );

      if (autoPlay) {
        void playParagraph(clampedP);
      } else {
        setParagraphIndex(clampedP);
        setSentenceIndex(sentenceIdx);
        stateRef.current.paragraphIndex = clampedP;
        stateRef.current.sentenceIndex = sentenceIdx;
        void releaseWakeLock();
      }
    },
    [clearAudioCache, playParagraph, releaseWakeLock, stopAllPlaybackPrimitives]
  );

  const nextParagraph = useCallback(() => {
    const { paragraphs: list, paragraphIndex: p, isPlaying: playing } =
      stateRef.current;
    if (list.length === 0) return;
    if (p + 1 >= list.length) {
      if (stateRef.current.hasNextChapter) {
        stateRef.current.onNextChapter?.();
      }
      return;
    }
    if (playing) {
      void playParagraph(p + 1);
    } else {
      setParagraphIndex(p + 1);
      setSentenceIndex(0);
      stateRef.current.paragraphIndex = p + 1;
      stateRef.current.sentenceIndex = 0;
      stateRef.current.onProgressChange?.(p + 1, 0);
    }
  }, [playParagraph]);

  const prevParagraph = useCallback(() => {
    const { paragraphs: list, paragraphIndex: p, isPlaying: playing } =
      stateRef.current;
    if (list.length === 0) return;
    if (p - 1 < 0) {
      if (stateRef.current.hasPrevChapter) {
        stateRef.current.onPrevChapter?.();
      }
      return;
    }
    if (playing) {
      void playParagraph(p - 1);
    } else {
      setParagraphIndex(p - 1);
      setSentenceIndex(0);
      stateRef.current.paragraphIndex = p - 1;
      stateRef.current.sentenceIndex = 0;
      stateRef.current.onProgressChange?.(p - 1, 0);
    }
  }, [playParagraph]);

  // Seek forward 5s inside current paragraph audio, or advance to next paragraph
  const nextSentence = useCallback(() => {
    const audio = storyAudioRef.current;
    if (
      stateRef.current.isPlaying &&
      audio &&
      Number.isFinite(audio.duration) &&
      audio.duration > 0 &&
      audio.currentTime + 5 < audio.duration - 0.8
    ) {
      audio.currentTime = audio.currentTime + 5;
      return;
    }
    nextParagraph();
  }, [nextParagraph]);

  // Rewind 5s inside current paragraph audio, or step back to previous paragraph
  const prevSentence = useCallback(() => {
    const audio = storyAudioRef.current;
    if (
      stateRef.current.isPlaying &&
      audio &&
      audio.currentTime > 3
    ) {
      audio.currentTime = Math.max(0, audio.currentTime - 5);
      return;
    }
    prevParagraph();
  }, [prevParagraph]);

  // Seamlessly apply Neural voice, rate, or pitch changes during active playback
  const prevSettingsRef = useRef({
    voiceId: activeVoice.id,
    rate,
    pitch,
  });

  useEffect(() => {
    const prev = prevSettingsRef.current;
    const changed =
      prev.voiceId !== activeVoice.id ||
      prev.rate !== rate ||
      prev.pitch !== pitch;

    prevSettingsRef.current = {
      voiceId: activeVoice.id,
      rate,
      pitch,
    };

    if (changed) {
      clearAudioCache();
      if (stateRef.current.isPlaying) {
        void playParagraph(stateRef.current.paragraphIndex);
      }
    }
  }, [activeVoice.id, rate, pitch, clearAudioCache, playParagraph]);

  const previewVoice = useCallback(
    (voiceId: string) => {
      if (previewingVoiceURI === voiceId || previewLoadingVoiceURI === voiceId) {
        stopPreview();
        return;
      }

      if (stateRef.current.isPlaying) {
        pause();
      }
      stopPreview();

      const token = previewTokenRef.current;
      const controller = new AbortController();
      previewAbortRef.current = controller;
      setPreviewLoadingVoiceURI(voiceId);

      const previewSpeechRate = stateRef.current.rate;
      const previewSpeechPitch = stateRef.current.pitch;

      void (async () => {
        const previewTimeoutId = window.setTimeout(
          () => controller.abort(),
          PREVIEW_FETCH_TIMEOUT_MS
        );
        try {
          const response = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              text: PREVIEW_SAMPLE_TEXT,
              voice: voiceId,
              rate: previewSpeechRate,
              pitch: previewSpeechPitch,
            }),
          });

          if (!response.ok) {
            throw new Error("Preview TTS request failed");
          }

          const blob = await response.blob();
          if (token !== previewTokenRef.current || blob.size === 0) return;

          const previewUrl = URL.createObjectURL(blob);
          const audio = getPreviewAudio();
          if (!audio) {
            URL.revokeObjectURL(previewUrl);
            return;
          }

          setPreviewLoadingVoiceURI(null);
          setPreviewingVoiceURI(voiceId);
          audio.src = previewUrl;

          const cleanup = () => {
            URL.revokeObjectURL(previewUrl);
            if (token === previewTokenRef.current) {
              setPreviewingVoiceURI(null);
            }
          };

          audio.onended = cleanup;
          audio.onerror = cleanup;

          await audio.play();
        } catch {
          if (token !== previewTokenRef.current) return;
          setPreviewLoadingVoiceURI(null);

          // Offline fallback preview via browser speechSynthesis
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            const targetOption = findNeuralVoice(voiceId);
            const liveRawVoices = window.speechSynthesis.getVoices();
            const availableVoices =
              liveRawVoices.length > 0
                ? classifyAndSortVoices(liveRawVoices)
                : stateRef.current.browserVoices;
            const fallback = pickMatchingBrowserVoice(
              availableVoices,
              targetOption
            );
            const utter = new SpeechSynthesisUtterance(PREVIEW_SAMPLE_TEXT);
            if (fallback) {
              utter.voice = fallback.voice;
              utter.lang = fallback.lang;
            } else {
              utter.lang = targetOption.lang;
            }
            utter.rate = previewSpeechRate;
            utter.pitch = previewSpeechPitch;
            currentUtteranceRef.current = utter;
            setPreviewingVoiceURI(voiceId);
            utter.onend = () => {
              if (token === previewTokenRef.current) setPreviewingVoiceURI(null);
            };
            utter.onerror = () => {
              if (token === previewTokenRef.current) setPreviewingVoiceURI(null);
            };
            window.speechSynthesis.speak(utter);
          } else {
            setPreviewingVoiceURI(null);
          }
        } finally {
          window.clearTimeout(previewTimeoutId);
        }
      })();
    },
    [
      getPreviewAudio,
      pause,
      previewLoadingVoiceURI,
      previewingVoiceURI,
      stopPreview,
    ]
  );

  const setSleepTimer = useCallback((mode: SleepTimerMode) => {
    const duration = getSleepDurationSeconds(mode);
    sleepEndAtRef.current =
      duration !== null ? Date.now() + duration * 1000 : null;
    setSleepTimerMode(mode);
    setSleepRemainingSeconds(duration);
  }, []);

  // Wall-clock Sleep Timer countdown
  useEffect(() => {
    if (
      sleepTimerMode !== "15m" &&
      sleepTimerMode !== "30m" &&
      sleepTimerMode !== "45m"
    ) {
      sleepEndAtRef.current = null;
      return;
    }

    if (sleepEndAtRef.current === null) {
      const duration = getSleepDurationSeconds(sleepTimerMode);
      if (duration !== null) {
        sleepEndAtRef.current = Date.now() + duration * 1000;
      }
    }

    const interval = window.setInterval(() => {
      const endAt = sleepEndAtRef.current;
      if (endAt === null) return;
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (remaining <= 0) {
        window.clearInterval(interval);
        sleepEndAtRef.current = null;
        setSleepTimerMode("off");
        setSleepRemainingSeconds(null);
        pause();
      } else {
        setSleepRemainingSeconds(remaining);
      }
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [sleepTimerMode, pause]);

  // Media Session API for lock-screen & Bluetooth earbud controls
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }

    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({
        title: title || "StoryCast Reader",
        artist: siteName || "StoryCast",
        album: "StoryCast — Neural Story Reader",
        artwork: [
          {
            src: "/icon.svg",
            sizes: "512x512",
            type: "image/svg+xml",
          },
        ],
      });
    } catch {
      // Ignore partial MediaMetadata implementations
    }

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported MediaSessionAction
      }
    };

    safeSetHandler("play", () => play());
    safeSetHandler("pause", () => pause());
    safeSetHandler("stop", () => pause());
    safeSetHandler("previoustrack", () => prevParagraph());
    safeSetHandler("nexttrack", () => nextParagraph());
    safeSetHandler("seekbackward", () => prevSentence());
    safeSetHandler("seekforward", () => nextSentence());

    return () => {
      safeSetHandler("play", null);
      safeSetHandler("pause", null);
      safeSetHandler("stop", null);
      safeSetHandler("previoustrack", null);
      safeSetHandler("nexttrack", null);
      safeSetHandler("seekbackward", null);
      safeSetHandler("seekforward", null);
    };
  }, [
    storyId,
    title,
    siteName,
    play,
    pause,
    prevParagraph,
    nextParagraph,
    prevSentence,
    nextSentence,
  ]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    try {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    } catch {
      // Ignore playbackState errors
    }
  }, [isPlaying]);

  const totalParagraphs = paragraphs.length;
  const progressPercent = useMemo(() => {
    if (totalParagraphs <= 0) return 0;
    const clampedP = Math.min(paragraphIndex, totalParagraphs - 1);
    return Math.min(
      100,
      Math.max(0, Math.round(((clampedP + 1) / totalParagraphs) * 100))
    );
  }, [totalParagraphs, paragraphIndex]);

  return {
    supported: true,
    voices: NEURAL_VOICE_CATALOG,
    browserVoices,
    voicesLoaded: true,
    activeVoice,
    playbackEngine,
    isBuffering,
    isPlaying,
    previewingVoiceURI,
    previewLoadingVoiceURI,
    paragraphIndex,
    sentenceIndex,
    totalParagraphs,
    progressPercent,
    sleepTimerMode,
    sleepRemainingSeconds,
    ttsError,
    play,
    pause,
    togglePlayPause,
    restartChapter,
    nextSentence,
    prevSentence,
    nextParagraph,
    prevParagraph,
    jumpToPosition,
    syncPositionForStory,
    previewVoice,
    stopPreview,
    setSleepTimer,
  };
}
