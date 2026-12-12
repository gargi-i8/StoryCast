"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ClipboardPaste,
  FileText,
  FileUp,
  Globe,
  Headphones,
  Loader2,
  Sparkles,
  Upload,
  WrapText,
  X,
} from "lucide-react";
import {
  reflowStoryText,
  splitManualTextIntoParagraphs,
} from "@/lib/textChunker";
import type { ExtractErrorResponse, ExtractSuccessResponse } from "@/types/story";

interface AddStoryViewProps {
  onLoadExtractedStory: (data: ExtractSuccessResponse) => Promise<void>;
  onSaveManualStory: (input: {
    title: string;
    paragraphs: string[];
    sourceUrl?: string | null;
  }) => Promise<void>;
}

const SAMPLE_STORY = {
  title: "The Clockmaker of Lantern Alley",
  siteName: "StoryCast Sample",
  paragraphs: [
    "Rain fell in silver threads over Lantern Alley as Mara unlocked the brass-trimmed door of her grandfather's workshop. Inside, forty-two pendulums swung in quiet harmony, ticking just slightly out of step like whispers in a crowded theater.",
    "On the cedar workbench sat an unfinished pocket watch with an indigo dial and no hands. Beside it lay a folded slip of parchment written in her grandfather's sharp ink: 'Wind only at midnight, when the harbor fog turns gold.'",
    "Mara picked up the tiny silver key. She had listened to stories about the storm clock since childhood, half believing it was only a bedtime fable meant to keep her awake during winter blackouts.",
    "As the distant cathedral bell began its twelfth toll, the key slid smoothly into the crown. Three gentle turns awakened a soft chime—not metallic, but warm and clear, like a distant cello echoing across calm water.",
    "Through the rain-streaked shop window, the streetlamps along the pier flickered from pale white to deep amber, and for the first time in twenty years, the fog over the bay parted to reveal an unfamiliar lighthouse blinking steadily on the horizon.",
  ],
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AddStoryView({
  onLoadExtractedStory,
  onSaveManualStory,
}: AddStoryViewProps) {
  const [mode, setMode] = useState<"url" | "pdf" | "manual">("url");
  const [urlInput, setUrlInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);

  const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const [isDraggingPdf, setIsDraggingPdf] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const [manualTitle, setManualTitle] = useState("");
  const [manualText, setManualText] = useState("");
  const [cleanLineBreaks, setCleanLineBreaks] = useState(true);
  const [manualSourceUrl, setManualSourceUrl] = useState<string | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);
  const [isSavingManual, setIsSavingManual] = useState(false);

  const handlePasteClipboardUrl = async () => {
    setClipboardNotice(null);
    setExtractError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard ||
      typeof navigator.clipboard.readText !== "function"
    ) {
      setClipboardNotice(
        "Clipboard read is unavailable in this browser. Paste manually with Ctrl+V / Cmd+V."
      );
      return;
    }

    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        setClipboardNotice("Your clipboard is empty.");
        return;
      }
      setUrlInput(clip);
    } catch {
      setClipboardNotice(
        "Clipboard permission denied. Tap the input and paste directly."
      );
    }
  };

  const handlePasteClipboardStory = async () => {
    setManualError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard ||
      typeof navigator.clipboard.readText !== "function"
    ) {
      setManualError(
        "Clipboard read is unavailable here. Please paste directly into the text box."
      );
      return;
    }

    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setManualError("Your clipboard appears empty.");
        return;
      }
      const nextRaw = manualText.trim() ? `${manualText}\n\n${clip}` : clip;
      setManualText(cleanLineBreaks ? reflowStoryText(nextRaw) : nextRaw);
    } catch {
      setManualError(
        "Clipboard permission denied. Tap the text area and paste manually."
      );
    }
  };

  const handleReflowNow = () => {
    if (!manualText.trim()) return;
    setManualText((prev) => reflowStoryText(prev));
    setCleanLineBreaks(true);
  };

  const handleExtractSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtractError(null);
    setClipboardNotice(null);

    const raw = urlInput.trim();
    if (!raw) {
      setExtractError("Paste a web story, chapter, or .pdf URL first.");
      return;
    }

    const normalizedUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setUrlInput(normalizedUrl);
    setIsLoading(true);

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalizedUrl }),
      });

      const data = (await res.json()) as
        | ExtractSuccessResponse
        | ExtractErrorResponse;

      if (!res.ok || "error" in data) {
        const errPayload = data as ExtractErrorResponse;
        if (errPayload.error === "BLOCKED_OR_UNREADABLE") {
          setExtractError(errPayload.message);
          if (!/\.pdf(?:$|\?)/i.test(normalizedUrl)) {
            setManualSourceUrl(normalizedUrl);
            setMode("manual");
          }
        } else {
          setExtractError(
            errPayload.message || "Could not load story from this URL."
          );
        }
        return;
      }

      await onLoadExtractedStory(data);
    } catch {
      setExtractError(
        "Network error while extracting the story. If the site blocks extraction, paste the chapter text manually."
      );
      setManualSourceUrl(normalizedUrl);
      setMode("manual");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePdfSelect = (file: File | null) => {
    setPdfError(null);
    if (!file) {
      setSelectedPdfFile(null);
      return;
    }
    const looksLikePdf =
      file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!looksLikePdf) {
      setPdfError("Please select a valid .pdf file.");
      setSelectedPdfFile(null);
      return;
    }
    setSelectedPdfFile(file);
  };

  const handlePdfSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPdfError(null);

    if (!selectedPdfFile) {
      setPdfError("Choose a PDF file from your device first.");
      return;
    }

    setIsUploadingPdf(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedPdfFile);

      const res = await fetch("/api/extract-pdf", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as
        | ExtractSuccessResponse
        | ExtractErrorResponse;

      if (!res.ok || "error" in data) {
        const errPayload = data as ExtractErrorResponse;
        setPdfError(
          errPayload.message || "Could not extract text from this PDF."
        );
        return;
      }

      setSelectedPdfFile(null);
      await onLoadExtractedStory(data);
    } catch {
      setPdfError("Failed to upload or parse this PDF file.");
    } finally {
      setIsUploadingPdf(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);

    const paragraphs = splitManualTextIntoParagraphs(manualText, {
      reflow: cleanLineBreaks,
    });
    if (paragraphs.length === 0) {
      setManualError("Paste or type at least one paragraph of your story.");
      return;
    }

    const derivedTitle =
      manualTitle.trim() ||
      (paragraphs[0].length <= 80
        ? paragraphs[0]
        : `${paragraphs[0].slice(0, 56).trim()}...`);

    setIsSavingManual(true);
    try {
      await onSaveManualStory({
        title: derivedTitle,
        paragraphs,
        sourceUrl: manualSourceUrl,
      });
      setManualTitle("");
      setManualText("");
      setManualSourceUrl(null);
      setExtractError(null);
    } finally {
      setIsSavingManual(false);
    }
  };

  const handleTrySample = async () => {
    setExtractError(null);
    setPdfError(null);
    await onSaveManualStory({
      title: SAMPLE_STORY.title,
      paragraphs: SAMPLE_STORY.paragraphs,
      sourceUrl: null,
    });
  };

  const manualParagraphCount = splitManualTextIntoParagraphs(manualText, {
    reflow: cleanLineBreaks,
  }).length;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-10 space-y-6">
      {/* Hero Banner */}
      <div className="text-center space-y-2.5">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 border border-amber-500/25 px-3.5 py-1 text-xs font-medium text-amber-300">
          <Headphones className="h-3.5 w-3.5" />
          <span>Zero login · Continuous Neural Audio · PDF &amp; Web</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Listen to any story or PDF book
        </h1>
        <p className="text-sm sm:text-base text-zinc-400 max-w-lg mx-auto">
          Paste a web story or direct{" "}
          <code className="text-amber-300">.pdf</code> link, upload a local PDF
          from your device, or paste text directly.
        </p>
      </div>

      {/* Mode Switcher */}
      <div
        className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/[0.04] border border-white/10 p-1.5"
        role="tablist"
        aria-label="Add story method"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "url"}
          onClick={() => setMode("url")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-medium transition-all ${
            mode === "url"
              ? "bg-amber-500 text-zinc-950 shadow-sm font-semibold"
              : "text-zinc-300 hover:text-white hover:bg-white/5"
          }`}
        >
          <Globe className="h-4 w-4 shrink-0" />
          <span>URL / PDF Link</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "pdf"}
          onClick={() => setMode("pdf")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-medium transition-all ${
            mode === "pdf"
              ? "bg-amber-500 text-zinc-950 shadow-sm font-semibold"
              : "text-zinc-300 hover:text-white hover:bg-white/5"
          }`}
        >
          <FileUp className="h-4 w-4 shrink-0" />
          <span>Upload PDF</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          onClick={() => setMode("manual")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-medium transition-all ${
            mode === "manual"
              ? "bg-amber-500 text-zinc-950 shadow-sm font-semibold"
              : "text-zinc-300 hover:text-white hover:bg-white/5"
          }`}
        >
          <FileText className="h-4 w-4 shrink-0" />
          <span>Paste Text</span>
        </button>
      </div>

      {/* Error / Fallback Alert */}
      {extractError && mode !== "pdf" && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3"
        >
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-2 text-sm">
            <p className="font-medium text-amber-200">
              {mode === "manual"
                ? "Automatic extraction was blocked — manual paste is ready below"
                : "Could not extract this URL"}
            </p>
            <p className="text-amber-100/80 text-xs sm:text-sm leading-relaxed">
              {extractError}
            </p>
            {mode === "url" && (
              <button
                type="button"
                onClick={() => setMode("manual")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Paste Text Manually</span>
              </button>
            )}
          </div>
        </div>
      )}

      {mode === "url" && (
        <form
          onSubmit={handleExtractSubmit}
          className="rounded-3xl bg-white/[0.03] border border-white/10 p-5 sm:p-6 space-y-4 shadow-xl"
        >
          <div className="space-y-2">
            <label
              htmlFor="story-url-input"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
            >
              Web Story, Chapter, or Direct PDF URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="story-url-input"
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/book.pdf or story chapter URL"
                className="flex-1 rounded-2xl bg-[#0d111a] border border-white/10 px-4 py-3.5 text-sm sm:text-base text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
              />
              <button
                type="button"
                onClick={handlePasteClipboardUrl}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-sm font-medium text-zinc-200 hover:bg-white/10 transition-colors shrink-0"
              >
                <ClipboardPaste className="h-4 w-4 text-amber-400" />
                <span>Paste URL</span>
              </button>
            </div>
            {clipboardNotice && (
              <p className="text-xs text-zinc-400">{clipboardNotice}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed px-5 py-3.5 text-base font-semibold text-zinc-950 shadow-lg shadow-amber-500/15 transition-all"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Downloading &amp; extracting content...</span>
              </>
            ) : (
              <>
                <BookOpen className="h-5 w-5" />
                <span>Load &amp; Listen</span>
              </>
            )}
          </button>

          <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-zinc-400">
              Supports direct <code className="text-zinc-300">.pdf</code>{" "}
              books, Wattpad, AO3, blogs, and JS-rendered story pages.
            </p>
            <button
              type="button"
              onClick={handleTrySample}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 text-xs font-medium text-amber-300 shrink-0 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Try Sample Story</span>
            </button>
          </div>
        </form>
      )}

      {mode === "pdf" && (
        <form
          onSubmit={handlePdfSubmit}
          className="rounded-3xl bg-white/[0.03] border border-white/10 p-5 sm:p-6 space-y-4 shadow-xl"
        >
          <div className="space-y-2">
            <label
              htmlFor="pdf-file-input"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
            >
              Upload Local PDF Book or Document
            </label>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPdf(true);
              }}
              onDragLeave={() => setIsDraggingPdf(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingPdf(false);
                const dropped = e.dataTransfer.files?.[0] ?? null;
                handlePdfSelect(dropped);
              }}
              onClick={() => pdfInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-colors ${
                isDraggingPdf
                  ? "border-amber-400 bg-amber-500/10"
                  : "border-white/15 bg-[#0d111a] hover:border-amber-500/50 hover:bg-white/[0.04]"
              }`}
            >
              <input
                ref={pdfInputRef}
                id="pdf-file-input"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) =>
                  handlePdfSelect(e.target.files?.[0] ?? null)
                }
                className="hidden"
              />

              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/25">
                <Upload className="h-6 w-6" />
              </div>

              {selectedPdfFile ? (
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-zinc-100 break-all">
                    {selectedPdfFile.name}
                  </p>
                  <p className="text-xs text-amber-300">
                    {formatFileSize(selectedPdfFile.size)} · Ready to extract
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPdfFile(null);
                      if (pdfInputRef.current) pdfInputRef.current.value = "";
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs text-zinc-300 hover:text-white mt-1"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Clear file</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-200">
                    Tap to choose a <span className="text-amber-300">.pdf</span>{" "}
                    file or drag &amp; drop here
                  </p>
                  <p className="text-xs text-zinc-500">
                    Extracts pages, strips page numbers, and reflows sentences
                    into smooth paragraphs (up to 50 MB).
                  </p>
                </div>
              )}
            </div>
          </div>

          {pdfError && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-amber-200"
            >
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{pdfError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!selectedPdfFile || isUploadingPdf}
            className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3.5 text-base font-semibold text-zinc-950 shadow-lg shadow-amber-500/15 transition-all"
          >
            {isUploadingPdf ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Extracting PDF text &amp; reflowing book...</span>
              </>
            ) : (
              <>
                <Headphones className="h-5 w-5" />
                <span>Load PDF &amp; Listen</span>
              </>
            )}
          </button>
        </form>
      )}

      {mode === "manual" && (
        <form
          onSubmit={handleManualSubmit}
          className="rounded-3xl bg-white/[0.03] border border-white/10 p-5 sm:p-6 space-y-4 shadow-xl"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="manual-title-input"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
            >
              Story or Chapter Title (optional)
            </label>
            <input
              id="manual-title-input"
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="e.g. Chapter 12 — The Harbor Fog"
              className="w-full rounded-2xl bg-[#0d111a] border border-white/10 px-4 py-3 text-sm sm:text-base text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="manual-story-textarea"
                className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
              >
                Chapter or Story Text
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleReflowNow}
                  disabled={!manualText.trim()}
                  title="Join broken line wraps into smooth paragraphs"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200 transition-colors"
                >
                  <WrapText className="h-3.5 w-3.5 text-amber-400" />
                  <span>Clean Line Breaks</span>
                </button>
                <button
                  type="button"
                  onClick={handlePasteClipboardStory}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1 text-xs font-medium text-amber-300 transition-colors"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Paste</span>
                </button>
              </div>
            </div>

            <textarea
              id="manual-story-textarea"
              rows={8}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Paste your chapter or PDF/EPUB text here. Broken line wraps like 'Her\n\nfather...' are automatically rejoined when Clean Line Breaks is enabled."
              className="w-full rounded-2xl bg-[#0d111a] border border-white/10 px-4 py-3 text-sm sm:text-base leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/60 resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span>
                {manualParagraphCount}{" "}
                {manualParagraphCount === 1 ? "paragraph" : "paragraphs"}{" "}
                detected
              </span>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={cleanLineBreaks}
                  onChange={(e) => setCleanLineBreaks(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 accent-amber-500"
                />
                <span>Auto-clean line breaks on save</span>
              </label>

              {manualSourceUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setManualSourceUrl(null);
                    setExtractError(null);
                    setMode("url");
                  }}
                  className="text-amber-300 hover:underline"
                >
                  Back to URL loader
                </button>
              )}
            </div>
          </div>

          {manualError && (
            <p className="text-xs sm:text-sm text-rose-400">{manualError}</p>
          )}

          <button
            type="submit"
            disabled={isSavingManual}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 px-5 py-3.5 text-base font-semibold text-zinc-950 shadow-lg shadow-amber-500/15 transition-all"
          >
            {isSavingManual ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Saving to Offline Library...</span>
              </>
            ) : (
              <>
                <Headphones className="h-5 w-5" />
                <span>Save &amp; Start Reading</span>
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
