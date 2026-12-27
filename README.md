<div align="center">

# 🎧 StoryCast

### Turn any web story, chapter link, or book PDF into continuous Neural audio — zero login required.

[![Live Demo](https://img.shields.io/badge/Live_Demo-story--cast--rho.vercel.app-F59E0B?style=for-the-badge&logo=vercel&logoColor=090B10)](https://story-cast-rho.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-App_Router-090B10?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=090B10)](https://tailwindcss.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable-10B981?style=for-the-badge&logo=pwa&logoColor=white)](https://story-cast-rho.vercel.app/)

[🚀 Try It Live](https://story-cast-rho.vercel.app/) · [✨ Features](#-key-features) · [🎙️ Voice Studio](#%EF%B8%8F-voice-studio) · [⚙️ Architecture](#%EF%B8%8F-how-it-works) · [🛠️ Quick Start](#%EF%B8%8F-getting-started)

</div>

---

## ✨ Why StoryCast?

Listening to long web stories or PDF books usually means fighting paywalls, mandatory accounts, broken PDF line wraps, or choppy browser speech that pauses awkwardly at every comma.

**StoryCast** is a mobile-first Progressive Web App (PWA) built to make reading aloud feel effortless—just paste a link, drop a PDF, pick from **38 Male & Female Neural voices across 12 accents**, and press play.

---

## 🚀 Key Features

| Category | What's Built In |
| :--- | :--- |
| **Multi-Source Extraction** | Extracts clean chapters from web URLs (Wattpad, AO3, blogs, JS-rendered pages), downloads & parses direct `.pdf` links, supports local `.pdf` uploads, and handles manual text paste. |
| **Gapless Neural Narration** | Streams entire paragraphs as continuous MP3 audio while pre-fetching paragraph `N + 1` in the background—eliminating pauses at commas and sentence breaks. |
| **Smart Line-Break Reflow** | Automatically merges hard-wrapped single and mid-sentence double newlines (common in copied PDFs/EPUBs) into smooth, readable paragraphs. |
| **Distraction-Free Reader** | **Dark** (default), **Sepia**, and **Light** themes, 4 font sizes (`S`–`XL`), `Sans`/`Serif` typography, live paragraph highlighting, tap-any-paragraph jump, and windowed 80-paragraph rendering for 1,000+ paragraph books. |
| **Native App Experience** | Installable PWA with **Media Session API** (lock-screen & Bluetooth earbud controls), **Screen Wake Lock**, Sleep Timer (`15m`, `30m`, `45m`, `End of Chapter`), and Auto-Play Next Chapter. |
| **Zero-Login Offline Library** | Saves stories, books, and exact paragraph bookmarks locally in **IndexedDB**, with one-click **JSON Backup & Restore** to transfer your library across devices. |

---

## 🎙️ Voice Studio

StoryCast ships with **38 verified Male & Female Microsoft Neural voices across 12 regions**—accessible on any device or browser without API keys—plus instant preview and automatic locale/gender-matched offline fallback (`window.speechSynthesis`).

| Region | Available Voices |
| :--- | :--- |
| 🇬🇧 **United Kingdom** | Sonia *(default)*, Libby, Maisie, Ryan, Thomas |
| 🇺🇸 **United States** | Aria, Jenny, Ava, Emma, Michelle, Guy, Andrew, Christopher, Brian, Eric, Roger, Steffan |
| 🇮🇳 **India** | Neerja, Neerja Expressive, Prabhat |
| 🇦🇺 **Australia** | Natasha, William |
| 🇨🇦 **Canada** | Clara, Liam |
| 🇮🇪 **Ireland** | Emily, Connor |
| 🌍 **More Regions** | 🇿🇦 South Africa · 🇳🇿 New Zealand · 🇸🇬 Singapore · 🇵🇭 Philippines · 🇳🇬 Nigeria · 🇭🇰 Hong Kong |

> **Playback Tuning:** Adjust speed (`0.75x` – `2.0x`) and pitch (`0.8` – `1.2`) live without losing your reading position.

---

## ⚙️ How It Works

```mermaid
flowchart LR
    A["URL / Direct .pdf / Upload / Paste"] --> B{"Source Type"}
    B -->|Web Page| C["Tier 1: linkedom + Readability\n+ Story Selectors"]
    C -->|Blocked or JS-Heavy| D["Tier 2: Jina Reader Fallback"]
    B -->|PDF Link / File| E["Lazy-Loaded unpdf\nPage & Number Cleaner"]
    B -->|Manual Text| F["Smart Line-Break Reflow"]
    C --> F
    D --> F
    E --> F
    F --> G["IndexedDB Offline Library"]
    F --> H["/api/tts Neural Stream\n+ N+1 Pre-Fetcher"]
    H -->|Offline / Retry Fallback| I["Locale-Matched\nBrowser Speech"]
```

### Engineering Highlights
- **Serverless-Safe DOM Parsing:** Replaced `jsdom` with lightweight, dynamically imported `linkedom` to eliminate `ERR_REQUIRE_ESM` cold-start crashes on Vercel's Node.js serverless runtime.
- **Lazy PDF Pipeline:** Dynamically imports `unpdf` only when handling `.pdf` links or uploads, keeping HTML story extraction fast and isolated.
- **Resilient Long-Paragraph TTS:** Server-side sentence chunking and MP3 buffer concatenation prevent timeouts on dense PDF paragraphs, paired with socket cleanup, retry backoff, and non-sticky per-paragraph fallback so playback automatically recovers to Neural audio after network blips.

---

## 🧰 Tech Stack

- **Framework & UI:** Next.js (App Router), React, TypeScript, Tailwind CSS, `lucide-react`
- **Audio Engine:** `msedge-tts`, HTML5 Audio Queue, Web Speech API (fallback), Media Session API, Screen Wake Lock API
- **Extraction & Parsing:** `linkedom`, `@mozilla/readability`, `unpdf`
- **Client Persistence:** `idb-keyval` (IndexedDB) + `localStorage`
- **Hosting:** Vercel Serverless Functions

---

## 🛠️ Getting Started

### Prerequisites
- Node.js `18.18+` (or `20+`)
- `npm`

### Run Locally

```bash
# 1. Clone the repository
git clone [https://github.com/gargi-i8/StoryCast.git](https://github.com/gargi-i8/StoryCast.git)
cd StoryCast

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Visit **`http://localhost:3000`**. Zero `.env` variables or external API keys required.

### Production Build

```bash
npm run build
npm start
```

---

## 📁 Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── extract/route.ts       # Multi-tier web URL & direct .pdf link extractor
│   │   ├── extract-pdf/route.ts   # Multipart local PDF upload extractor
│   │   └── tts/route.ts           # Neural MP3 synthesis, chunking & retry endpoint
│   ├── apple-icon.tsx             # Dynamic iOS home screen icon
│   ├── icon.svg                   # Vector app icon
│   ├── manifest.ts                # PWA Web App Manifest
│   └── page.tsx                   # Entry page
├── components/
│   ├── AddStoryView.tsx           # URL loader, PDF uploader & manual text paste
│   ├── AudioPlayerBar.tsx         # Sticky player bar, speed/pitch, sleep timer & status
│   ├── LibraryView.tsx            # Offline library, search & JSON export/import
│   ├── ReaderView.tsx             # Windowed reader, themes, chapter jumper & live sync
│   ├── StoryCastApp.tsx           # Main application state coordinator
│   └── VoiceStudioModal.tsx       # Region & gender voice selector with live preview
├── hooks/
│   └── useSpeechReader.ts         # Gapless audio queue, N+1 pre-fetcher & Media Session
├── lib/
│   ├── extractClient.ts           # Client extraction helper & error handling
│   ├── pdfExtractor.ts            # Lazy unpdf parsing, page stripping & title cleanup
│   ├── storage.ts                 # IndexedDB & localStorage persistence layer
│   ├── textChunker.ts             # Smart line-break reflow & fallback chunking
│   └── voiceClassifier.ts         # 38-voice Neural catalog & region/gender metadata
└── types/
    └── story.ts                   # Shared TypeScript interfaces
```

---

## ☁️ Deploy Your Own

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/gargi-i8/StoryCast)

1. Push or fork this repository on GitHub.
2. Import into **Vercel** with the default **Next.js** framework preset (no environment variables needed).
3. Open your live URL on mobile and tap **Add to Home Screen** to install StoryCast as a standalone app.

> **Tip for Large Books:** Direct `.pdf` URLs are fetched server-side and handle full-length books smoothly. Local file uploads via the **Upload PDF** tab are subject to Vercel Hobby's 4.5 MB request payload limit.

---

<div align="center">

Built with ☕ by **[Gargi Baranwal](https://github.com/gargi-i8)**

⭐ If you found StoryCast useful, consider giving the repo a star!

</div>
