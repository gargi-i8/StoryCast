import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      {
        error: "INVALID_REQUEST",
        message: "Expected multipart/form-data containing a PDF file.",
      },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      {
        error: "MISSING_FILE",
        message: "Please select a .pdf file to upload.",
      },
      { status: 400 }
    );
  }

  const filename = file.name || "document.pdf";
  const isPdfType =
    file.type === "application/pdf" ||
    /\.pdf$/i.test(filename) ||
    file.type === "";

  if (!isPdfType) {
    return NextResponse.json(
      {
        error: "INVALID_FILE_TYPE",
        message: "Only PDF files (.pdf) are supported.",
      },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      {
        error: "BLOCKED_OR_UNREADABLE",
        message: "The uploaded PDF file is empty.",
      },
      { status: 422 }
    );
  }

  if (file.size > MAX_PDF_BYTES) {
    return NextResponse.json(
      {
        error: "FILE_TOO_LARGE",
        message: "Please choose a PDF file smaller than 50 MB.",
      },
      { status: 413 }
    );
  }

  try {
    const buffer = await file.arrayBuffer();
    const { extractStoryFromPdfBuffer } = await import("@/lib/pdfExtractor");
    const extracted = await extractStoryFromPdfBuffer(buffer, {
      fallbackFilename: filename,
      siteName: "Local PDF",
      url: null,
    });

    if (!extracted) {
      return NextResponse.json(
        {
          error: "BLOCKED_OR_UNREADABLE",
          message:
            "This PDF appears to be scanned images with no selectable text.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json(extracted);
  } catch {
    return NextResponse.json(
      {
        error: "BLOCKED_OR_UNREADABLE",
        message:
          "Could not parse this PDF file. It may be corrupted or password-protected.",
      },
      { status: 422 }
    );
  }
}
