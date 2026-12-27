import { NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface TtsRequestBody {
  text?: unknown;
  voice?: unknown;
  rate?: unknown;
  pitch?: unknown;
}

const DEFAULT_NEURAL_VOICE = "en-GB-SoniaNeural";
const VALID_VOICE_PATTERN = /^[a-z]{2,3}-[A-Z]{2,3}-[A-Za-z0-9]+Neural$/;
const MAX_TEXT_CHARS = 6000;
const MAX_SYNTHESIS_ATTEMPTS = 2;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function synthesizeSpeechBuffer(
  escapedText: string,
  voice: string,
  rate: string,
  pitch: string
): Promise<Buffer> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 10_000,
    synthesisTimeoutMs: 25_000,
  });

  try {
    await tts.setMetadata(
      voice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    const { audioStream } = tts.toStream(escapedText, {
      rate,
      pitch,
    });

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
  } finally {
    tts.close();
  }
}

function escapeSsmlText(input: string): string {
  // Strip XML-disallowed control characters, then escape SSML reserved chars.
  const sanitized = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ");
  return sanitized
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatProsodyRate(rawRate: unknown): string {
  const num =
    typeof rawRate === "number" && Number.isFinite(rawRate) ? rawRate : 1.0;
  const clamped = Math.min(2.0, Math.max(0.75, num));
  const pct = Math.round((clamped - 1.0) * 100);
  return `${pct >= 0 ? "+" : ""}${pct}%`;
}

function formatProsodyPitch(rawPitch: unknown): string {
  const num =
    typeof rawPitch === "number" && Number.isFinite(rawPitch) ? rawPitch : 1.0;
  const clamped = Math.min(1.2, Math.max(0.8, num));
  if (Math.abs(clamped - 1.0) < 0.005) {
    return "+0Hz";
  }
  const pct = Math.round((clamped - 1.0) * 60);
  return `${pct >= 0 ? "+" : ""}${pct}%`;
}

export async function POST(request: Request) {
  let body: TtsRequestBody;
  try {
    body = (await request.json()) as TtsRequestBody;
  } catch {
    return NextResponse.json(
      { error: "INVALID_REQUEST", message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const rawText = typeof body.text === "string" ? body.text.trim() : "";
  if (!rawText) {
    return NextResponse.json(
      { error: "EMPTY_TEXT", message: "Text is required for speech synthesis." },
      { status: 400 }
    );
  }

  const clippedText =
    rawText.length > MAX_TEXT_CHARS
      ? rawText.slice(0, MAX_TEXT_CHARS)
      : rawText;

  const requestedVoice =
    typeof body.voice === "string" ? body.voice.trim() : "";
  const voice = VALID_VOICE_PATTERN.test(requestedVoice)
    ? requestedVoice
    : DEFAULT_NEURAL_VOICE;

  const rate = formatProsodyRate(body.rate);
  const pitch = formatProsodyPitch(body.pitch);
  const escapedText = escapeSsmlText(clippedText);

  let lastError: unknown = null;
  for (let attempt = 1; attempt <= MAX_SYNTHESIS_ATTEMPTS; attempt += 1) {
    try {
      const audioBuffer = await synthesizeSpeechBuffer(
        escapedText,
        voice,
        rate,
        pitch
      );

      if (audioBuffer.byteLength > 0) {
        return new Response(new Uint8Array(audioBuffer), {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Content-Length": String(audioBuffer.byteLength),
            "Cache-Control": "private, max-age=300",
          },
        });
      }

      lastError = new Error("Neural TTS returned empty audio.");
    } catch (error) {
      lastError = error;
    }

    if (attempt < MAX_SYNTHESIS_ATTEMPTS) {
      await sleep(250 * attempt);
    }
  }

  const message =
    lastError instanceof Error
      ? lastError.message
      : "Failed to synthesize speech.";
  const isEmpty = message.includes("empty audio");
  return NextResponse.json(
    { error: isEmpty ? "TTS_EMPTY" : "TTS_FAILED", message },
    { status: 502 }
  );
}
