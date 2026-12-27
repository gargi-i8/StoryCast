import { NextResponse } from "next/server";
import { reflowParagraphList } from "@/lib/textChunker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface ExtractRequestBody {
  url?: unknown;
}

interface ChapterLinks {
  nextChapterUrl: string | null;
  prevChapterUrl: string | null;
}

interface ExtractedStoryPayload {
  title: string;
  siteName: string;
  paragraphs: string[];
  nextChapterUrl: string | null;
  prevChapterUrl: string | null;
  url: string | null;
}

const TIER1_TIMEOUT_MS = 14_000;
const TIER2_TIMEOUT_MS = 16_000;
const MIN_STORY_CHARS = 200;

const BLOCK_TAGS = new Set([
  "P",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "LI",
  "BLOCKQUOTE",
  "PRE",
  "DIV",
  "SECTION",
  "ARTICLE",
  "FIGCAPTION",
]);

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "SVG",
  "TEMPLATE",
  "IFRAME",
  "BUTTON",
  "NAV",
]);

const SKIP_CLASS_PATTERN =
  /\b(?:comment-marker|num-comment|inline-comment|sr-only|visually-hidden|share-buttons|social-share)\b/i;

const STORY_CONTAINER_SELECTORS = [
  "#chapters .userstuff",
  ".userstuff.module",
  ".panel-reading",
  ".chapter-inner.chapter-content",
  ".chapter-content",
  "#chapter-container",
  ".reading-content",
  "#chapter-content",
  "#storytext",
  ".chp_raw",
  ".entry-content",
  ".post-content",
  '[itemprop="articleBody"]',
];

const ANTI_BOT_PATTERNS = [
  /just a moment\.\.\./i,
  /enable javascript and cookies to continue/i,
  /checking your browser before accessing/i,
  /attention required!\s*\|\s*cloudflare/i,
  /verify you are human/i,
  /please complete the security check/i,
  /ddos protection by/i,
  /target url returned error/i,
];

const BOILERPLATE_LINE_PATTERNS = [
  /^(?:skip to (?:main )?content|jump to (?:main )?content|menu|main menu|navigation|move to sidebar|hide|home|browse|community|log ?in|sign ?in|sign ?up|register|search|subscribe|share|bookmark|comments?)$/i,
  /^(?:accept cookies?|cookie policy|privacy policy|terms of (?:use|service))$/i,
  /^(?:next chapter|previous chapter|prev chapter|table of contents)$/i,
];

function resolveHttpUrl(
  rawHref: string | null | undefined,
  baseUrl: string
): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (
    !trimmed ||
    trimmed.startsWith("#") ||
    /^javascript:/i.test(trimmed) ||
    /^mailto:/i.test(trimmed) ||
    /^tel:/i.test(trimmed) ||
    /^data:/i.test(trimmed)
  ) {
    return null;
  }

  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return null;
    }
    const baseParsed = new URL(baseUrl);
    if (
      resolved.origin === baseParsed.origin &&
      resolved.pathname === baseParsed.pathname &&
      resolved.search === baseParsed.search
    ) {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

function normalizeLabel(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

function scoreNextCandidate(rel: string, label: string): number {
  const relTokens = rel.toLowerCase().split(/\s+/).filter(Boolean);
  const lower = label.toLowerCase();
  const stripped = lower.replace(/[»›→><[\]()]/g, "").trim();

  if (
    lower.includes("comment") ||
    lower.includes("reply") ||
    lower.includes("skip to")
  ) {
    return 0;
  }

  let score = 0;
  if (
    /\bnext\s+(?:chapter|ch\.?|part|episode|ep\.?|page|post|entry|story|section)\b/i.test(
      lower
    )
  ) {
    score = Math.max(score, 100);
  }
  if (relTokens.includes("next")) {
    score = Math.max(score, 90);
  }
  if (stripped === "next" || stripped === "next ch" || stripped === "continue") {
    score = Math.max(score, 75);
  }
  if (
    label.length <= 40 &&
    (/\bnext\b/i.test(lower) || /^(?:»|>>|›|→)$/.test(label))
  ) {
    score = Math.max(score, /^(?:»|>>|›|→)$/.test(label) ? 45 : 55);
  }
  if (
    label.length <= 45 &&
    /[»→]$/.test(label) &&
    /\b(?:ch|chapter|part|next)\b/i.test(lower)
  ) {
    score = Math.max(score, 70);
  }
  return score;
}

function scorePrevCandidate(rel: string, label: string): number {
  const relTokens = rel.toLowerCase().split(/\s+/).filter(Boolean);
  const lower = label.toLowerCase();
  const stripped = lower.replace(/[«‹←><[\]()]/g, "").trim();

  if (lower.includes("comment") || lower.includes("reply")) {
    return 0;
  }

  let score = 0;
  if (
    /\b(?:prev(?:ious)?)\s+(?:chapter|ch\.?|part|episode|ep\.?|page|post|entry|story|section)\b/i.test(
      lower
    )
  ) {
    score = Math.max(score, 100);
  }
  if (relTokens.includes("prev") || relTokens.includes("previous")) {
    score = Math.max(score, 90);
  }
  if (stripped === "prev" || stripped === "previous" || stripped === "prev ch") {
    score = Math.max(score, 75);
  }
  if (
    label.length <= 40 &&
    (/\b(?:prev|previous)\b/i.test(lower) || /^(?:«|<<|‹|←)$/.test(label))
  ) {
    score = Math.max(score, /^(?:«|<<|‹|←)$/.test(label) ? 45 : 55);
  }
  if (
    label.length <= 45 &&
    /^[«←]/.test(label) &&
    /\b(?:ch|chapter|part|prev|previous)\b/i.test(lower)
  ) {
    score = Math.max(score, 70);
  }
  return score;
}

function findChapterLinks(document: Document, currentUrl: string): ChapterLinks {
  let bestNext: { url: string; score: number } | null = null;
  let bestPrev: { url: string; score: number } | null = null;

  const headNext = document.querySelector('link[rel~="next"]');
  if (headNext) {
    const resolved = resolveHttpUrl(headNext.getAttribute("href"), currentUrl);
    if (resolved) {
      bestNext = { url: resolved, score: 85 };
    }
  }

  const headPrev = document.querySelector('link[rel~="prev"]');
  if (headPrev) {
    const resolved = resolveHttpUrl(headPrev.getAttribute("href"), currentUrl);
    if (resolved) {
      bestPrev = { url: resolved, score: 85 };
    }
  }

  const anchors = document.querySelectorAll("a[href]");
  for (const anchor of anchors) {
    const resolved = resolveHttpUrl(anchor.getAttribute("href"), currentUrl);
    if (!resolved) continue;

    const rel = anchor.getAttribute("rel") ?? "";
    const candidates = [
      normalizeLabel(anchor.textContent),
      normalizeLabel(anchor.getAttribute("aria-label")),
      normalizeLabel(anchor.getAttribute("title")),
    ].filter(Boolean);
    const attrHint = `${anchor.id} ${anchor.className}`;

    if (candidates.length === 0 && !rel && !attrHint.trim()) continue;

    const labels = candidates.length > 0 ? candidates : [""];
    for (const label of labels) {
      let nextScore = scoreNextCandidate(rel, label);
      if (
        nextScore === 0 &&
        /\b(?:next[-_ ]?(?:chapter|chap|ch|part|episode)|on-navigate-next)\b/i.test(
          attrHint
        )
      ) {
        nextScore = 65;
      }
      if (nextScore > 0 && (!bestNext || nextScore > bestNext.score)) {
        bestNext = { url: resolved, score: nextScore };
      }

      let prevScore = scorePrevCandidate(rel, label);
      if (
        prevScore === 0 &&
        /\bprev(?:ious)?[-_ ]?(?:chapter|chap|ch|part|episode)\b/i.test(
          attrHint
        )
      ) {
        prevScore = 65;
      }
      if (prevScore > 0 && (!bestPrev || prevScore > bestPrev.score)) {
        bestPrev = { url: resolved, score: prevScore };
      }
    }
  }

  const nextChapterUrl = bestNext?.url ?? null;
  let prevChapterUrl = bestPrev?.url ?? null;
  if (prevChapterUrl && prevChapterUrl === nextChapterUrl) {
    prevChapterUrl = null;
  }

  return { nextChapterUrl, prevChapterUrl };
}

function shouldSkipElement(el: Element): boolean {
  const tagName = (el.tagName ?? "").toUpperCase();
  if (SKIP_TAGS.has(tagName)) return true;
  if (el.getAttribute("aria-hidden") === "true") return true;
  const className =
    typeof el.className === "string"
      ? el.className
      : (el.getAttribute("class") ?? "");
  if (className && SKIP_CLASS_PATTERN.test(className)) return true;
  return false;
}

function hasChildBlockElement(element: Element): boolean {
  for (const child of element.children) {
    const tagName = (child.tagName ?? "").toUpperCase();
    if (BLOCK_TAGS.has(tagName) || hasChildBlockElement(child)) {
      return true;
    }
  }
  return false;
}

function serializeInlineText(node: Node): string {
  if (node.nodeType === 3) {
    return (node.textContent ?? "").replace(/[ \t\r\n]+/g, " ");
  }
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  if (shouldSkipElement(el)) return "";
  if ((el.tagName ?? "").toUpperCase() === "BR") return "\n";

  let out = "";
  for (const child of el.childNodes) {
    out += serializeInlineText(child);
  }
  return out;
}

function extractParagraphsFromRoot(root: ParentNode): string[] {
  const paragraphs: string[] = [];

  const pushTextLines = (raw: string) => {
    const lines = raw
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter((line) => line.length > 0);
    for (const line of lines) {
      paragraphs.push(line);
    }
  };

  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
      if (text.length > 0) {
        paragraphs.push(text);
      }
      return;
    }
    if (node.nodeType !== 1) return;

    const el = node as Element;
    if (shouldSkipElement(el)) return;

    const tagName = (el.tagName ?? "").toUpperCase();
    if (BLOCK_TAGS.has(tagName)) {
      if (hasChildBlockElement(el)) {
        for (const child of el.childNodes) {
          walk(child);
        }
      } else {
        pushTextLines(serializeInlineText(el));
      }
      return;
    }

    for (const child of el.childNodes) {
      walk(child);
    }
  };

  for (const child of root.childNodes) {
    walk(child);
  }

  return paragraphs;
}

async function parseHtmlDocument(
  html: string,
  resolvedUrl: string
): Promise<Document> {
  const { parseHTML } = await import("linkedom");
  const normalizedHtml = /<html[\s>]/i.test(html)
    ? html
    : `<!DOCTYPE html><html><head></head><body>${html}</body></html>`;
  const { document } = parseHTML(normalizedHtml);
  try {
    Object.defineProperty(document, "baseURI", {
      value: resolvedUrl,
      configurable: true,
    });
    Object.defineProperty(document, "documentURI", {
      value: resolvedUrl,
      configurable: true,
    });
  } catch {
    // Ignore if read-only in a future DOM version
  }
  return document;
}

async function extractParagraphsFromHtml(htmlContent: string): Promise<string[]> {
  const { parseHTML } = await import("linkedom");
  const { document } = parseHTML(
    `<!DOCTYPE html><html><body>${htmlContent}</body></html>`
  );
  return extractParagraphsFromRoot(document.body ?? document);
}

function extractFromStorySelectors(doc: Document): string[] {
  // 1. Wattpad [data-p-id] paragraph nodes
  const wattpadNodes = doc.querySelectorAll("[data-p-id]");
  if (wattpadNodes.length >= 2) {
    const collected: string[] = [];
    for (const node of wattpadNodes) {
      const text = serializeInlineText(node).replace(/\s+/g, " ").trim();
      if (text) collected.push(text);
    }
    if (countChars(collected) >= MIN_STORY_CHARS) {
      return collected;
    }
  }

  // 2. Dedicated fiction/chapter containers
  for (const selector of STORY_CONTAINER_SELECTORS) {
    const matches = doc.querySelectorAll(selector);
    if (matches.length === 0) continue;
    const combined: string[] = [];
    for (const match of matches) {
      for (const p of extractParagraphsFromRoot(match)) {
        combined.push(p);
      }
    }
    if (countChars(combined) >= MIN_STORY_CHARS) {
      return combined;
    }
  }

  return [];
}

function countChars(paragraphs: string[]): number {
  return paragraphs.reduce((sum, p) => sum + p.length, 0);
}

function looksLikeAntiBotBlock(title: string, paragraphs: string[]): boolean {
  const sample = `${title}\n${paragraphs.join("\n")}`;
  if (sample.length > 2000) return false;
  return ANTI_BOT_PATTERNS.some((pattern) => pattern.test(sample));
}

function parseJinaMarkdown(
  rawText: string,
  originalUrl: string
): ExtractedStoryPayload | null {
  if (!rawText || !rawText.trim()) return null;

  let title = "";
  let resolvedUrl = originalUrl;
  let body = rawText.replace(/\r\n?/g, "\n");

  const titleMatch = body.match(/^Title:\s*(.+)$/m);
  if (titleMatch?.[1]) {
    title = titleMatch[1].trim();
  }

  const urlMatch = body.match(/^URL Source:\s*(https?:\/\/\S+)$/m);
  if (urlMatch?.[1]) {
    resolvedUrl = urlMatch[1].trim();
  }

  const markerIdx = body.indexOf("Markdown Content:");
  if (markerIdx !== -1) {
    body = body.slice(markerIdx + "Markdown Content:".length).trim();
  }

  // Scan markdown links for Next / Previous chapter URLs before stripping links
  let bestNext: { url: string; score: number } | null = null;
  let bestPrev: { url: string; score: number } | null = null;
  const mdLinkRegex = /(?<!!)\[([^\]]{1,80})\]\((https?:\/\/[^)\s]+|\/[^)\s]+)\)/g;
  for (const match of body.matchAll(mdLinkRegex)) {
    const label = normalizeLabel(match[1]);
    const href = match[2];
    const resolved = resolveHttpUrl(href, resolvedUrl);
    if (!resolved) continue;

    const nextScore = scoreNextCandidate("", label);
    if (nextScore > 0 && (!bestNext || nextScore > bestNext.score)) {
      bestNext = { url: resolved, score: nextScore };
    }
    const prevScore = scorePrevCandidate("", label);
    if (prevScore > 0 && (!bestPrev || prevScore > bestPrev.score)) {
      bestPrev = { url: resolved, score: prevScore };
    }
  }

  // Strip images, markdown links -> readable text, headings, emphasis, and nav chrome
  const cleanedBody = body
    // Remove markdown images
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    // Remove empty/nav-list markdown lines like "* [Home](...) * [Browse](...)" or "- [x] Main menu"
    .replace(/^\s*[-*•]\s+\[[ xX]\]\s+.*$/gm, "")
    // Convert markdown links [text](url "optional title") -> text (drop empty/short/boilerplate links)
    .replace(/\[([^\]]*)\]\((?:[^)\s]+(?:\s+"[^"]*")?)\)/g, (_m, label: string) => {
      const clean = label.trim();
      if (
        clean.length <= 2 ||
        BOILERPLATE_LINE_PATTERNS.some((pat) => pat.test(clean))
      ) {
        return "";
      }
      return clean;
    })
    // Strip markdown heading hashes and blockquote prefixes
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    // Remove horizontal rules and separator lines
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    // Remove bold/italic/code formatting tokens
    .replace(/(\*\*|__|\*|_)(.*?)\1/g, "$2")
    .replace(/`([^`]+)`/g, "$1");

  const rawLines = cleanedBody.split(/\n{2,}/);
  const candidateParagraphs: string[] = [];

  for (const block of rawLines) {
    const rawTrimmed = block.trim();
    if (!rawTrimmed) continue;
    // Skip inline bullet-separated navigation rows (e.g. "* Browse * Community * Write")
    if (/^\s*[*•-]\s+/.test(rawTrimmed) && (rawTrimmed.match(/(?:^|\s)[*•]\s+/g)?.length ?? 0) >= 2) {
      continue;
    }
    const trimmedBlock = rawTrimmed
      .replace(/^\s*[*•-]\s+/, "")
      .replace(/\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!trimmedBlock) continue;
    if (
      BOILERPLATE_LINE_PATTERNS.some((pat) => pat.test(trimmedBlock))
    ) {
      continue;
    }
    if (!title && trimmedBlock.length <= 120) {
      title = trimmedBlock;
      continue;
    }
    candidateParagraphs.push(trimmedBlock);
  }

  const paragraphs = reflowParagraphList(candidateParagraphs);
  const totalChars = countChars(paragraphs);
  if (
    paragraphs.length === 0 ||
    totalChars < 80 ||
    looksLikeAntiBotBlock(title, paragraphs)
  ) {
    return null;
  }

  const hostname = new URL(resolvedUrl).hostname.replace(/^www\./, "");
  return {
    title: title || hostname,
    siteName: hostname,
    paragraphs,
    nextChapterUrl: bestNext?.url ?? null,
    prevChapterUrl:
      bestPrev?.url && bestPrev.url !== bestNext?.url ? bestPrev.url : null,
    url: resolvedUrl,
  };
}

type Tier1Result =
  | { kind: "success"; payload: ExtractedStoryPayload }
  | { kind: "scanned_pdf"; message: string }
  | { kind: "fallback"; shouldFallbackToTier2: boolean };

function buildDirectFetchUrl(targetUrl: URL): URL {
  const host = targetUrl.hostname.toLowerCase();
  if (
    (host === "archiveofourown.org" || host.endsWith(".archiveofourown.org")) &&
    !targetUrl.searchParams.has("view_adult")
  ) {
    const copy = new URL(targetUrl.toString());
    copy.searchParams.set("view_adult", "true");
    return copy;
  }
  return targetUrl;
}

async function tryTier1DirectExtract(targetUrl: URL): Promise<Tier1Result> {
  const fetchUrl = buildDirectFetchUrl(targetUrl);
  const timeoutMs = /\.pdf$/i.test(fetchUrl.pathname)
    ? 30_000
    : TIER1_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(fetchUrl.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Cache-Control": "no-cache",
        "Upgrade-Insecure-Requests": "1",
      },
    });

    if (!response.ok) {
      return { kind: "fallback", shouldFallbackToTier2: true };
    }

    const resolvedUrl = response.url || targetUrl.toString();
    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();

    let resolvedPathname = targetUrl.pathname;
    try {
      resolvedPathname = new URL(resolvedUrl).pathname;
    } catch {
      // Keep original pathname
    }

    const isPdfResponse =
      contentType.includes("application/pdf") ||
      /\.pdf$/i.test(targetUrl.pathname) ||
      /\.pdf$/i.test(resolvedPathname);

    if (isPdfResponse) {
      const buffer = await response.arrayBuffer();
      const { extractStoryFromPdfBuffer } = await import("@/lib/pdfExtractor");
      const pdfStory = await extractStoryFromPdfBuffer(buffer, {
        url: resolvedUrl,
      });

      if (!pdfStory) {
        return {
          kind: "scanned_pdf",
          message:
            "This PDF appears to be scanned images with no selectable text.",
        };
      }

      return { kind: "success", payload: pdfStory };
    }

    if (
      contentType &&
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml") &&
      !contentType.includes("text/plain")
    ) {
      return { kind: "fallback", shouldFallbackToTier2: false };
    }

    const html = await response.text();
    if (!html || html.trim().length < 40) {
      return { kind: "fallback", shouldFallbackToTier2: true };
    }

    if (contentType.includes("text/plain")) {
      const paragraphs = reflowParagraphList(
        html.split(/\r?\n\s*\r?\n+/)
      );
      if (paragraphs.length === 0) {
        return { kind: "fallback", shouldFallbackToTier2: true };
      }
      const hostname = new URL(resolvedUrl).hostname.replace(/^www\./, "");
      const titleFromUrl = decodeURIComponent(
        new URL(resolvedUrl).pathname.split("/").filter(Boolean).pop() ||
          hostname
      );
      return {
        kind: "success",
        payload: {
          title: titleFromUrl,
          siteName: hostname,
          paragraphs,
          nextChapterUrl: null,
          prevChapterUrl: null,
          url: resolvedUrl,
        },
      };
    }

    const doc = await parseHtmlDocument(html, resolvedUrl);

    const fallbackTitle =
      doc.querySelector('meta[property="og:title"]')?.getAttribute("content")?.trim() ||
      doc.querySelector("h1")?.textContent?.trim() ||
      doc.title?.trim() ||
      "";
    const fallbackSiteName =
      doc.querySelector('meta[property="og:site_name"]')?.getAttribute("content")?.trim() ||
      "";

    const { nextChapterUrl, prevChapterUrl } = findChapterLinks(
      doc,
      resolvedUrl
    );

    // 1. Check story-site selectors first (Wattpad, AO3, web fiction themes)
    let paragraphs = extractFromStorySelectors(doc);

    // Capture <article> fallback before Readability mutates the DOM tree
    let articleFallbackParas: string[] = [];
    if (countChars(paragraphs) < MIN_STORY_CHARS) {
      const articleEl = doc.querySelector("article");
      if (articleEl) {
        articleFallbackParas = extractParagraphsFromRoot(articleEl);
      }
    }

    // 2. Fallback to @mozilla/readability
    let readabilityTitle = "";
    let readabilitySiteName = "";
    if (countChars(paragraphs) < MIN_STORY_CHARS) {
      const { Readability } = await import("@mozilla/readability");
      const reader = new Readability(doc);
      const article = reader.parse();
      readabilityTitle = article?.title?.trim() ?? "";
      readabilitySiteName = article?.siteName?.trim() ?? "";

      if (article?.content) {
        const readableParas = await extractParagraphsFromHtml(article.content);
        if (countChars(readableParas) > countChars(paragraphs)) {
          paragraphs = readableParas;
        }
      }
      if (paragraphs.length === 0 && article?.textContent) {
        paragraphs = article.textContent
          .split(/\n{2,}|\n/)
          .map((line) => line.replace(/\s+/g, " ").trim())
          .filter(Boolean);
      }
    }

    // 3. Final direct DOM check on <article> if Readability still came up short
    if (
      countChars(paragraphs) < MIN_STORY_CHARS &&
      countChars(articleFallbackParas) > countChars(paragraphs)
    ) {
      paragraphs = articleFallbackParas;
    }

    const title = (readabilityTitle || fallbackTitle || targetUrl.hostname).trim();
    const siteName = (
      readabilitySiteName ||
      fallbackSiteName ||
      new URL(resolvedUrl).hostname.replace(/^www\./, "")
    ).trim();

    if (
      paragraphs.length === 0 ||
      countChars(paragraphs) < MIN_STORY_CHARS ||
      looksLikeAntiBotBlock(title, paragraphs)
    ) {
      return { kind: "fallback", shouldFallbackToTier2: true };
    }

    return {
      kind: "success",
      payload: {
        title,
        siteName,
        paragraphs,
        nextChapterUrl,
        prevChapterUrl,
        url: resolvedUrl,
      },
    };
  } catch {
    return { kind: "fallback", shouldFallbackToTier2: true };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function tryTier2JinaReader(
  targetUrl: URL
): Promise<ExtractedStoryPayload | null> {
  // Skip Jina Reader for private/loopback URLs which a cloud proxy cannot reach
  const host = targetUrl.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".local")
  ) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIER2_TIMEOUT_MS);

  try {
    const jinaUrl = `https://r.jina.ai/${encodeURIComponent(targetUrl.toString())}`;
    const response = await fetch(jinaUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "text/plain",
        "X-Return-Format": "markdown",
      },
    });

    if (!response.ok) {
      return null;
    }

    const markdown = await response.text();
    return parseJinaMarkdown(markdown, targetUrl.toString());
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function POST(request: Request) {
  let body: ExtractRequestBody;
  try {
    body = (await request.json()) as ExtractRequestBody;
  } catch {
    return NextResponse.json(
      { error: "INVALID_REQUEST", message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  if (!rawUrl) {
    return NextResponse.json(
      { error: "INVALID_URL", message: "Please provide a story URL to extract." },
      { status: 400 }
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
  } catch {
    return NextResponse.json(
      {
        error: "INVALID_URL",
        message: "Please enter a valid web URL starting with http:// or https://.",
      },
      { status: 400 }
    );
  }

  try {
    // Tier 1: Direct Fetch (PDF links, Story-site selectors, Readability)
    const tier1 = await tryTier1DirectExtract(parsedUrl);
    if (tier1.kind === "success") {
      return NextResponse.json(tier1.payload);
    }
    if (tier1.kind === "scanned_pdf") {
      return NextResponse.json(
        {
          error: "BLOCKED_OR_UNREADABLE",
          message: tier1.message,
        },
        { status: 422 }
      );
    }

    // Tier 2: Jina Reader fallback for JS-rendered / anti-bot sites
    if (tier1.shouldFallbackToTier2) {
      const tier2Payload = await tryTier2JinaReader(parsedUrl);
      if (tier2Payload) {
        return NextResponse.json(tier2Payload);
      }
    }

    // Tier 3: Graceful manual paste guidance
    return NextResponse.json(
      {
        error: "BLOCKED_OR_UNREADABLE",
        message:
          "StoryCast could not extract readable story text from this page automatically. Copy the chapter text and paste it into \"Paste Text Manually\" below.",
      },
      { status: 422 }
    );
  } catch (error) {
    console.error("[/api/extract] Unexpected extraction failure:", error);
    return NextResponse.json(
      {
        error: "EXTRACTION_FAILED",
        message:
          "Automatic extraction failed unexpectedly. You can paste the chapter text manually below.",
      },
      { status: 500 }
    );
  }
}
