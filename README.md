<div align="center">

<img src="./public/hunarho_small_logo.png" alt="Hunarho Analytics AI Logo" width="76" height="76" />

# Hunarho Analytics AI

**Voice- & Chat-Controlled Google Analytics 4 Command Center**

[![Next.js](https://img.shields.io/badge/Next.js-16.5.1-36348E?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-297757?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-36348E?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Google Analytics 4](https://img.shields.io/badge/GA4_Data_API-Live-ffc53a?style=for-the-badge&logo=googleanalytics&logoColor=414042)](https://developers.google.com/analytics/devguides/reporting/data/v1)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.10-297757?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)

Ask questions by **voice or text**, inspect **real-time multi-site GA4 telemetry**, generate **executive AI briefs**, and export **print-ready A4 PDF reports** — styled in Hunarho's signature Indigo, Periwinkle, Gold, and Emerald glassmorphic UI.

[Key Features](#-key-features) • [Architecture](#-architecture--ai-pipeline) • [App Routes & API](#-app-routes--api-reference) • [Quick Start](#-quick-start) • [Vercel Deployment](#-vercel--mongodb-atlas-notes)

</div>

---

## ✨ Key Features

- **🎙️ Hands-Free Live Voice & Multi-Turn Chat**
  - **Live Voice Mode (`/live`)**: Continuous voice conversation loop powered by Groq Whisper speech-to-text (`/api/transcribe`), natural conversational answers, and neural TTS playback (`msedge-tts` via `/api/tts`) with Hold/Resume and clean session teardown.
  - **Analytics Chat (`/chat`)**: Multi-turn ChatGPT-style thread with natural-language date-range detection (e.g., *"How did we perform in the last 1 month?"*), follow-up date carryover, copy/listen actions, Markdown transcript export, and MongoDB session history (`/api/chats`).

- **📊 Executive Overview Dashboard (`/`)**
  - **1-Row Property & Date Controls**: Instant switching between configured GA4 properties (`All Websites` or individual sites) synced with preset and custom date ranges (`useSavedFilters`).
  - **Live Bento KPI Cards**: Real-time `Active Users` (45-second polling + `useValueFlash` red/green value change indicators + live sparklines), `Visitors`, `Pageviews`, `Pages / Visitor`, `Top Country`, and `Top Traffic Source` with matching period-over-period % comparisons.
  - **Interactive Visuals & Compare Mode**: `DevicePieCard` (Active users by Device), `AnalyticsTrendChart` (with **Compare prev** period dashed gold overlay), `WorldHeatMap`, `AnomalyAlertBanner` (traffic spike, drop & bounce alerts), plus Views by Page Title, City, Primary Channel, and Source / Medium cards.

- **📈 Executive Insights & A4 PDF Export (`/manager`)**
  - **AI Executive Brief (`ExecutiveBriefCard`)**: 3-bullet executive summary with deterministic fallback and 1-click copy.
  - **Audience Quality & GA4 Key Events Funnel**: New vs returning split, engagement/bounce/session duration, `/contact` intent rate, and real GA4 `keyEvents` conversion metrics.
  - **Site Comparison & Peak Hours (`SiteComparisonCard`, `PeakHoursHeatmap`)**: Side-by-side multi-property comparison table + day-of-week × 24-hour heatmap.
  - **All Date Filters & Ranges Live Table (`DateRangesLiveTable`)**: Real-time comparison across every preset range backed by MongoDB (`analytics_date_ranges`), CSV export, and 1-click **Print PDF** formatted cleanly for A4 portrait in both Light and Dark themes.

- **🔒 Security, Cron Reliability & PWA**
  - **Passcode Gate (`src/proxy.ts`, `/login`)**: Optional per-user HMAC-SHA256 passcode lock (`DASHBOARD_PASSCODES` / `DASHBOARD_PASSCODE`) protecting pages/APIs and scoping saved chats cleanly per logged-in user.
  - **24/7 Snapshot Cron & Alerts (`vercel.json`, `/api/cron/snapshot`)**: Automated 30-minute MongoDB snapshot sync + Slack/Discord webhook alerts (`ALERT_WEBHOOK_URL`).
  - **Daily 10 AM Yesterday Email Digest (`vercel.json`, `/api/cron/daily-report`)**: Automated 10:00 AM IST HTML email report (`30 4 * * *` UTC) with yesterday's full-day KPIs, AI executive summary, top pages/sources/geo, and manual **Email Yesterday** button on `/manager`.
  - **System Health & Installable PWA**: `/api/health` diagnostics + `src/app/manifest.ts` standalone app manifest.

- **🔍 Detailed Overview & Dedicated Drilldowns**
  - **Detailed View (`/analytics`)**: Multi-site breakdown cards and MongoDB 30-minute snapshot history management.
  - **Full Report Pages**: Dedicated searchable, sortable, CSV-exportable trend & table pages for [`/countries`](src/app/countries/page.tsx), [`/cities`](src/app/cities/page.tsx), [`/pages`](src/app/pages/page.tsx), [`/traffic`](src/app/traffic/page.tsx), [`/sources`](src/app/sources/page.tsx), and [`/tech`](src/app/tech/page.tsx).

---

## 🏗️ Architecture & AI Pipeline

```mermaid
flowchart LR
  UI["Next.js 16 App Router UI\n(/, /manager, /analytics, /chat, /live)"]
  GA4["Google Analytics 4 Data API\n(@google-analytics/data)"]
  AI["Multi-Provider AI Engine\nGroq -> Gemini -> Rule Intents"]
  Voice["Voice Pipeline\nGroq Whisper STT + msedge-tts"]
  DB["MongoDB (hunarho_analytics)\nsnapshots • date_ranges • chats"]

  UI <-->|"Live JSON & Queries"| GA4
  UI <-->|"POST /api/analytics"| AI
  AI -->|"Context + Date Carryover"| GA4
  UI <-->|"POST /api/transcribe & /api/tts"| Voice
  UI <-->|"History, Ranges & Sessions"| DB
```

### AI Fallback Chain
1. **Groq** (`src/lib/groq.ts`): Cycles across configured Groq models (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `llama-3.3-70b-versatile`, `openai/gpt-oss-20b`, `llama-3.1-8b-instant`, Llama 4, Qwen 3, Compound, etc.) with automatic model-error fallback.
2. **Google Gemini** (`src/lib/gemini.ts`): Falls back across `gemini-3.5-flash-lite`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-4-hydrogen`, and `gemini-2.5-pro`.
3. **Rule-Based Analytics Intents** (`src/lib/intents.ts`): Guaranteed deterministic GA4 answers even if external LLM keys are absent or rate-limited.

---

## 🧭 App Routes & API Reference

### Pages (`src/app/`)

| Route | Title / Role | Key Components |
| :--- | :--- | :--- |
| [`/`](src/app/page.tsx) | **Overview** | Voice hero, marquee, Bento KPIs, `DevicePieCard`, `AnalyticsTrendChart`, `WorldHeatMap` |
| [`/manager`](src/app/manager/page.tsx) | **Insights** | `ExecutiveBriefCard`, `AudienceQualityCard`, `KeyEventsFunnelCard`, `PeakHoursHeatmap`, `DateRangesLiveTable`, A4 PDF print |
| [`/analytics`](src/app/analytics/page.tsx) | **Detailed** | Side-by-side `SiteComparisonCard`, `/api/health` pill & 30m snapshot history |
| [`/login`](src/app/login/page.tsx) | **Passcode Auth** | Optional HMAC-SHA256 dashboard lock screen (`DASHBOARD_PASSCODE`) |
| [`/chat`](src/app/chat/page.tsx) | **Analytics Chat** | Multi-turn chat, voice input mic, follow-ups, TTS playback, export |
| [`/live`](src/app/live/page.tsx) | **Live Voice** | Hands-free continuous voice assistant |
| `/countries`, `/cities`, `/pages` | **Audience & Content** | Time-series charts, searchable tables, CSV export |
| `/traffic`, `/sources`, `/tech` | **Acquisition & Tech** | Channels, Source/Medium, Browser/OS/Device analytics |

### API Endpoints (`src/app/api/`)

| Endpoint | Methods | Purpose |
| :--- | :--- | :--- |
| `/api/analytics` | `GET`, `POST` | Live GA4 snapshot (`no-store`), saves 30m snapshot, answers AI Q&A |
| `/api/analytics/history` | `GET`, `POST`, `DELETE` | `siteId`-filtered 30-minute snapshot history (`analytics_snapshots`) |
| `/api/analytics/ranges` | `GET` | All date preset metrics + MongoDB upsert sync (`analytics_date_ranges`) |
| `/api/analytics/executive-brief` | `POST` | 3-bullet AI executive brief generation |
| `/api/analytics/{countries,cities,pages,traffic,sources,tech}` | `GET` | Drilldown time-series and table datasets |
| `/api/chats` | `GET`, `POST`, `PATCH`, `DELETE` | Session-grouped persistent chat threads (`chats` collection) |
| `/api/transcribe` | `POST` | Groq `whisper-large-v3-turbo` audio transcription |
| `/api/tts` | `POST` | Edge neural MP3 speech synthesis (`msedge-tts`) |
| `/api/auth` | `GET`, `POST`, `DELETE` | Passcode verification & session cookie management |
| `/api/health` | `GET` | Live GA4, MongoDB ping latency, AI & security status check |
| `/api/cron/snapshot` | `GET` | 30-minute Vercel Cron snapshot sync + webhook alerts |
| `/api/cron/daily-report` | `GET`, `POST` | Daily 10:00 AM IST full-day yesterday GA4 email digest |

---

## 🎨 Brand Design System

Defined in [`src/app/globals.css`](src/app/globals.css) with isolated **Light Mode** (periwinkle-tinted frosted glass + subtle brand accents) and **Dark Mode** themes, plus A4 portrait `@media print` styling:

| Token | Light Hex | Dark Hex | Role |
| :--- | :--- | :--- | :--- |
| `--brand-primary` | `#36348E` | `#5b59c7` | Deep Indigo (primary actions & highlights) |
| `--bg-accent-soft` | `#CDD4FB` | `#252842` | Soft Periwinkle (hover pills & soft gradients) |
| `--brand-highlight` | `#ffc53a` | `#ffc53a` | Warm Gold (chart & funnel accents) |
| `--status-live` | `#297757` | `#38a176` | Live Emerald (real-time status & positive trends) |
| `--text-primary` | `#414042` | `#f3f4fa` | Charcoal Ink / Soft White typography |

---

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy [`env.example`](env.example) to `.env.local` and fill in your credentials:

```env
# Primary GA4 numeric Property ID (Admin -> Property Details)
GA4_PROPERTY_ID=

# Multi-site support (up to GA4_PROPERTY_ID_7, or provide JSON array via GA4_SITES)
# GA4_PROPERTY_ID_2=
# GA4_SITES=[{"id":"avgc-hunarho","name":"AVGC Hunarho","url":"https://avgclab.com","propertyId":"123456"}]

# Google OAuth2 credentials (or configure service account per ga4.ts)
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=
GOOGLE_OAUTH_REFRESH_TOKEN=

# AI Providers & Voice Transcription
GROQ_API_KEY=
GEMINI_API_KEY=

# MongoDB persistence (database: hunarho_analytics)
MONGODB_URI=

# Optional Security, Cron & Alerting
DASHBOARD_PASSCODE=
DASHBOARD_PASSCODES=
CRON_SECRET=
ALERT_WEBHOOK_URL=
DAILY_REPORT_EMAIL=
RESEND_API_KEY=
BREVO_API_KEY=
EMAIL_FROM=
```

### 3. Run Development Server & Checks

```bash
# Start Next.js 16 Turbopack dev server
npm run dev

# TypeScript type-check
npx tsc --noEmit

# Production build & prerender check
npm run build
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📁 Project Structure

```text
src/
├── app/
│   ├── api/                 # GA4, AI Q&A, History, Ranges, Chats, Whisper STT, Edge TTS routes
│   ├── analytics/           # Detailed multi-site overview & 30m snapshot history
│   ├── chat/                # Multi-turn analytics chat UI
│   ├── live/                # Hands-free voice assistant UI
│   ├── manager/             # Insights executive summary & Print PDF page
│   ├── {cities,countries,pages,sources,tech,traffic}/  # Drilldown report pages
│   ├── globals.css          # Hunarho theme tokens, glassmorphism, animations & @media print
│   └── page.tsx             # Overview command center dashboard
├── components/              # Charts, heatmaps, selectors, nav tabs, insight cards
├── hooks/                   # useSavedFilters, useValueFlash, useVoiceAssistant
└── lib/                     # ga4, sites, dateRange, groq, gemini, intents, aiContext, mongodb, exportCsv
```

---

## ☁️ Vercel & MongoDB Atlas Notes

- **Next.js 16 `cacheComponents: true`**: Configured in [`next.config.ts`](next.config.ts). Do not add `export const dynamic = "force-dynamic"` in routes; use `"Cache-Control": "no-store"` and `await` all MongoDB writes before returning `NextResponse.json(...)` so serverless invocations persist snapshots and chat sessions reliably.
- **MongoDB Atlas Network Access**: Add `0.0.0.0/0` to Atlas IP Access List so Vercel serverless functions can read/write `analytics_snapshots`, `analytics_date_ranges`, and `chats`.
- **Windows Sandbox Note**: Running `npm run build` inside restricted Windows sandboxes may fail creating Turbopack `.next\node_modules` NTFS junctions (`Access is denied`); run `npm run build` in a normal terminal outside the sandbox.
