import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StoryCast — Web Story to Audio Reader",
  description:
    "Turn any web story, chapter, or pasted text into natural audio narration with multi-country voices, karaoke highlighting, and offline IndexedDB storage.",
  applicationName: "StoryCast",
  appleWebApp: {
    capable: true,
    title: "StoryCast",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#090b10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#090b10] text-zinc-100 selection:bg-amber-500/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
