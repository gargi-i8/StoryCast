export const MAX_FALLBACK_UTTERANCE_CHARS = 1500;

const TERMINAL_PUNCTUATION_END = /[.!?…"'”’—:\])）】」』]$/;
const CONTINUATION_START = /^[a-z,;:\-–—)\]"'”’]/;
const TRAILING_CONNECTOR_WORD =
  /\b(?:a|an|the|in|on|at|to|of|for|by|with|from|into|onto|upon|and|or|but|as|is|was|were|are|be|been|has|have|had|her|his|my|our|their|its|that|this|these|those|who|whom|whose|which|while|when|where|because|although|though|since|if|unless|until)$/i;
const LIKELY_HEADING =
  /^(?:chapter|part|book|prologue|epilogue|interlude|act|scene|volume|section)\b/i;

const ABBREVIATION_ENDINGS =
  /(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|Fig|No|Vol|Ch|pp)\.\s*$/i;

function isStandaloneHeading(block: string): boolean {
  const trimmed = block.trim();
  if (!trimmed || trimmed.length > 75) return false;
  if (/[,;]$/.test(trimmed)) return false;
  if (LIKELY_HEADING.test(trimmed)) return true;
  // All-caps short title (at least 2 letters)
  if (/^[A-Z0-9\s:'"?!\-—]+$/.test(trimmed) && /[A-Z]{2}/.test(trimmed)) {
    return true;
  }
  return false;
}

function shouldMergeBlocks(prev: string, next: string): boolean {
  const p = prev.trim();
  const n = next.trim();
  if (!p || !n) return false;

  // If previous ends with terminal punctuation, preserve the paragraph break
  // unless next literally begins with a lowercase continuation after a stray quote/etc.
  if (TERMINAL_PUNCTUATION_END.test(p)) {
    return false;
  }

  if (isStandaloneHeading(p)) {
    return false;
  }

  // Previous block did NOT end with terminal punctuation:
  // Merge if next starts with lowercase or continuation punctuation,
  // or if previous ends with comma/connector word (e.g. "born in\n\nPrague").
  if (CONTINUATION_START.test(n)) {
    return true;
  }
  if (/[,;]$/.test(p) || TRAILING_CONNECTOR_WORD.test(p)) {
    return true;
  }

  return false;
}

/**
 * Reflows messy line-wrapped text (e.g. from PDFs, EPUBs, or websites) into clean paragraphs.
 * Joins single hard-wrapped newlines and double-newline sentence splits into smooth paragraphs.
 */
export function reflowParagraphList(rawParagraphs: string[]): string[] {
  const cleaned = rawParagraphs
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  if (cleaned.length <= 1) return cleaned;

  const merged: string[] = [];
  for (const current of cleaned) {
    if (merged.length === 0) {
      merged.push(current);
      continue;
    }

    const previous = merged[merged.length - 1];
    if (shouldMergeBlocks(previous, current)) {
      merged[merged.length - 1] = `${previous} ${current}`;
    } else {
      merged.push(current);
    }
  }
  return merged;
}

export function splitManualTextIntoParagraphs(
  rawText: string,
  options: { reflow?: boolean } = {}
): string[] {
  const { reflow = true } = options;
  const normalized = rawText.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];

  const hasBlankLines = /\n\s*\n/.test(normalized);

  if (!reflow) {
    if (hasBlankLines) {
      return normalized
        .split(/\n{2,}/)
        .map((block) => block.replace(/\s+/g, " ").trim())
        .filter(Boolean);
    }
    return normalized
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter(Boolean);
  }

  if (hasBlankLines) {
    // 1. Join single newlines within each block with a space
    const blocks = normalized
      .split(/\n{2,}/)
      .map((block) =>
        block
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim()
      )
      .filter(Boolean);

    // 2. Join double-newline blocks where a sentence was split mid-way
    return reflowParagraphList(blocks);
  }

  // Only single newlines present: merge wrapped lines while preserving real dialogue/paragraph breaks
  const lines = normalized
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  return reflowParagraphList(lines);
}

export function reflowStoryText(rawText: string): string {
  return splitManualTextIntoParagraphs(rawText, { reflow: true }).join("\n\n");
}

function segmentSentences(paragraph: string): string[] {
  const normalized = paragraph.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    try {
      const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
      const rawSegments = Array.from(segmenter.segment(normalized), (s) =>
        s.segment.trim()
      ).filter(Boolean);

      const merged: string[] = [];
      for (const seg of rawSegments) {
        if (
          merged.length > 0 &&
          ABBREVIATION_ENDINGS.test(merged[merged.length - 1])
        ) {
          merged[merged.length - 1] = `${merged[merged.length - 1]} ${seg}`;
        } else {
          merged.push(seg);
        }
      }
      if (merged.length > 0) return merged;
    } catch {
      // Fallback below
    }
  }

  return normalized
    .split(/(?<=[.!?…]["'”’)\]]*)\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Keeps full paragraphs intact for continuous reading. Only splits on sentence boundaries
 * if a single paragraph exceeds `maxLen` (default 1,500 chars for offline speechSynthesis fallback).
 */
export function splitParagraphForFallback(
  paragraph: string,
  maxLen: number = MAX_FALLBACK_UTTERANCE_CHARS
): string[] {
  const normalized = paragraph.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const sentences = segmentSentences(normalized);
  if (sentences.length <= 1) {
    return [normalized];
  }

  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (!current) {
      current = sentence;
    } else if (current.length + 1 + sentence.length <= maxLen) {
      current = `${current} ${sentence}`;
    } else {
      chunks.push(current);
      current = sentence;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
}

export function splitParagraphIntoChunks(
  paragraph: string,
  maxLen: number = MAX_FALLBACK_UTTERANCE_CHARS
): string[] {
  return splitParagraphForFallback(paragraph, maxLen);
}
