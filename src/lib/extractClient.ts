import type { ExtractErrorResponse, ExtractSuccessResponse } from "@/types/story";

const EXTRACT_TIMEOUT_MS = 45_000;

export type ExtractStoryClientResult =
  | { ok: true; data: ExtractSuccessResponse }
  | { ok: false; blocked: boolean; message: string };

function tryParseJson<T>(raw: string): T | null {
  if (!raw || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Calls `/api/extract` with a timeout and safe JSON parsing so non-JSON server
 * errors (such as 502/504 responses) produce accurate messages instead of
 * throwing a JSON parse SyntaxError into the network-error handler.
 */
export async function extractStoryFromUrl(
  url: string
): Promise<ExtractStoryClientResult> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), EXTRACT_TIMEOUT_MS);

  try {
    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
      signal: controller.signal,
    });

    const rawText = await res.text();
    const parsed = tryParseJson<ExtractSuccessResponse | ExtractErrorResponse>(
      rawText
    );

    if (!res.ok || !parsed || "error" in parsed) {
      const errPayload =
        parsed && "error" in parsed ? (parsed as ExtractErrorResponse) : null;

      if (errPayload?.error === "BLOCKED_OR_UNREADABLE") {
        return {
          ok: false,
          blocked: true,
          message: errPayload.message,
        };
      }

      if (errPayload?.message) {
        return {
          ok: false,
          blocked: errPayload.error === "EXTRACTION_FAILED",
          message: errPayload.message,
        };
      }

      if (res.status === 504 || res.status === 408) {
        return {
          ok: false,
          blocked: true,
          message:
            "The target site took too long to respond. You can retry or paste the chapter text manually below.",
        };
      }

      return {
        ok: false,
        blocked: res.status >= 500,
        message: `Could not extract this URL (server returned HTTP ${res.status}). You can paste the chapter text manually below.`,
      };
    }

    return { ok: true, data: parsed };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        ok: false,
        blocked: true,
        message:
          "Extraction timed out while waiting for the site to respond. Try again or paste the chapter text manually below.",
      };
    }

    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    return {
      ok: false,
      blocked: true,
      message: offline
        ? "You appear to be offline. Reconnect to extract a URL, or paste the chapter text manually below."
        : "Network error while contacting StoryCast's extraction service. If the site blocks extraction, paste the chapter text manually.",
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
