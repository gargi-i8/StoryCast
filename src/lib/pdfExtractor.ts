import {
  reflowParagraphList,
  splitManualTextIntoParagraphs,
} from "@/lib/textChunker";

export interface ExtractedPdfStory {
  title: string;
  siteName: string;
  paragraphs: string[];
  nextChapterUrl: null;
  prevChapterUrl: null;
  url: string | null;
}

const SMALL_TITLE_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "but",
  "by",
  "for",
  "from",
  "in",
  "into",
  "nor",
  "of",
  "on",
  "or",
  "per",
  "the",
  "to",
  "up",
  "via",
  "with",
]);

const GENERIC_PDF_TITLES = new Set([
  "untitled",
  "document",
  "microsoft word",
  "ebook",
  "book",
  "calibre",
]);

export function cleanPdfTitleFromFilename(rawName: string): string {
  let decoded = rawName;
  try {
    decoded = decodeURIComponent(rawName);
  } catch {
    decoded = rawName;
  }

  // Extract basename if a path was passed
  const base = decoded.split("/").filter(Boolean).pop() ?? decoded;

  // Strip .pdf extension
  let cleaned = base.replace(/\.pdf$/i, "");

  // Strip common download domain prefixes like "oceanofpdf.com_"
  cleaned = cleaned.replace(
    /^(?:www\.)?[a-z0-9-]+\.(?:com|org|net|io|info|pdf)[_-]+/i,
    ""
  );

  // Normalize underscores and dashes
  cleaned = cleaned
    .replace(/_/g, " ")
    .replace(/\s*-\s*/g, " - ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "PDF Document";

  const words = cleaned.split(" ");
  return words
    .map((word, index) => {
      if (word === "-" || word === "–" || word === "—") return word;
      const lower = word.toLowerCase();
      const prev = words[index - 1];
      const isBoundary =
        index === 0 ||
        index === words.length - 1 ||
        prev === "-" ||
        prev === "–" ||
        prev === "—" ||
        prev?.endsWith(":");

      if (!isBoundary && SMALL_TITLE_WORDS.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

function cleanPdfPageLines(pageText: string): string[] {
  const lines = pageText.replace(/\r\n?/g, "\n").split("\n");
  const kept: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.replace(/\s+/g, " ").trim();
    if (!trimmed) {
      kept.push("");
      continue;
    }

    // Strip standalone page numbers ("12", "- 12 -", "Page 4", "Page 4 of 210", "4 / 210")
    if (
      /^(?:[-–—]\s*)?\d{1,5}(?:\s*[-–—])?$/.test(trimmed) ||
      /^page\s+\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(trimmed) ||
      /^\d{1,5}\s*\/\s*\d{1,5}$/.test(trimmed) ||
      /^(?:www\.)?oceanofpdf\.com$/i.test(trimmed)
    ) {
      continue;
    }

    kept.push(trimmed);
  }

  return kept;
}

function segmentOversizedParagraph(
  paragraph: string,
  maxChars = 1100
): string[] {
  if (paragraph.length <= maxChars) return [paragraph];

  const sentences = paragraph
    .split(/(?<=[.!?…]["'”’)\]]*)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) return [paragraph];

  const result: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (!current) {
      current = sentence;
    } else if (current.length + 1 + sentence.length <= maxChars) {
      current = `${current} ${sentence}`;
    } else {
      result.push(current);
      current = sentence;
    }
  }
  if (current) result.push(current);
  return result;
}

function formatPdfPagesIntoParagraphs(pages: string[]): string[] {
  const terminalEnd = /[.!?…"'”’—:\])）】」』]$/;
  const dialogueOrHeadingStart = /^[“"‘'—\-A-Z0-9]/;

  const pageBlocks: string[] = [];

  for (const rawPage of pages) {
    const lines = cleanPdfPageLines(rawPage);
    const nonEmptyLengths = lines
      .filter((l) => l.length > 0)
      .map((l) => l.length)
      .sort((a, b) => a - b);

    if (nonEmptyLengths.length === 0) continue;

    const medianLen =
      nonEmptyLengths[Math.floor(nonEmptyLengths.length * 0.65)] || 60;

    const rebuilt: string[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (!line) {
        rebuilt.push("");
        continue;
      }

      rebuilt.push(line);

      // Detect implicit PDF paragraph breaks where a line ends with terminal punctuation
      // noticeably earlier than the page's column width.
      const nextLine = lines[i + 1];
      if (
        nextLine &&
        nextLine.length > 0 &&
        terminalEnd.test(line) &&
        line.length < Math.max(36, medianLen * 0.72) &&
        dialogueOrHeadingStart.test(nextLine)
      ) {
        rebuilt.push("");
      }
    }

    const pageStr = rebuilt.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (pageStr) {
      pageBlocks.push(pageStr);
    }
  }

  if (pageBlocks.length === 0) return [];

  // Join across page breaks: preserve paragraph break if previous page ended with terminal punctuation,
  // otherwise join with single newline so reflow merges split cross-page sentences.
  let combined = pageBlocks[0];
  for (let i = 1; i < pageBlocks.length; i += 1) {
    const prev = combined.trimEnd();
    const next = pageBlocks[i].trimStart();
    if (!next) continue;

    if (terminalEnd.test(prev)) {
      combined = `${prev}\n\n${next}`;
    } else {
      combined = `${prev}\n${next}`;
    }
  }

  const rawParagraphs = splitManualTextIntoParagraphs(combined, { reflow: true });
  const reflowed = reflowParagraphList(rawParagraphs);
  return reflowed.flatMap((p) => segmentOversizedParagraph(p, 1100));
}

function pickPdfTitle(
  metaTitle: string | undefined,
  fallbackFilename: string | undefined,
  url: string | null
): string {
  const cleanedMeta = (metaTitle ?? "").replace(/\s+/g, " ").trim();
  const isUsefulMeta =
    cleanedMeta.length >= 2 &&
    !GENERIC_PDF_TITLES.has(cleanedMeta.toLowerCase()) &&
    !/\.pdf$/i.test(cleanedMeta) &&
    !/^(?:oceanofpdf|microsoft\s+word|adobe|calibre)/i.test(cleanedMeta);

  if (isUsefulMeta) {
    return cleanedMeta;
  }

  if (fallbackFilename) {
    return cleanPdfTitleFromFilename(fallbackFilename);
  }

  if (url) {
    try {
      const parsed = new URL(url);
      const lastSeg = parsed.pathname.split("/").filter(Boolean).pop();
      if (lastSeg) return cleanPdfTitleFromFilename(lastSeg);
      return parsed.hostname.replace(/^www\./, "");
    } catch {
      // Ignore
    }
  }

  return "PDF Document";
}

export async function extractStoryFromPdfBuffer(
  buffer: ArrayBuffer,
  options: {
    fallbackFilename?: string;
    url?: string | null;
    siteName?: string;
  } = {}
): Promise<ExtractedPdfStory | null> {
  const data = new Uint8Array(buffer);
  if (data.byteLength === 0) return null;

  const { getDocumentProxy, extractText, getMeta } = await import("unpdf");
  const pdf = await getDocumentProxy(data);
  try {
    const [metaResult, textResult] = await Promise.all([
      getMeta(pdf).catch(() => null),
      extractText(pdf, { mergePages: false }),
    ]);

    const pages = Array.isArray(textResult.text) ? textResult.text : [];
    const paragraphs = formatPdfPagesIntoParagraphs(pages);

    const totalChars = paragraphs.reduce((sum, p) => sum + p.length, 0);
    if (paragraphs.length === 0 || totalChars < 20) {
      return null;
    }

    const title = pickPdfTitle(
      metaResult?.info?.Title,
      options.fallbackFilename,
      options.url ?? null
    );

    let siteName = options.siteName ?? "PDF Document";
    if (!options.siteName && options.url) {
      try {
        siteName = new URL(options.url).hostname.replace(/^www\./, "");
      } catch {
        siteName = "PDF Document";
      }
    }

    return {
      title,
      siteName,
      paragraphs,
      nextChapterUrl: null,
      prevChapterUrl: null,
      url: options.url ?? null,
    };
  } finally {
    await pdf.loadingTask.destroy().catch(() => {});
  }
}
