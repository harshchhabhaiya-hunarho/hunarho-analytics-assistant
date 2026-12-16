<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

## Project Overview: Hunarho Analytics AI

Voice- and chat-controlled Google Analytics 4 (GA4) command center built with **Next.js 16.5.1 (App Router + Turbopack)**, **React 19**, **Tailwind CSS v4 (`@tailwindcss/turbopack`)**, **MongoDB (`hunarho_analytics`)**, and multi-provider AI (**Groq -> Gemini -> Rule-based fallback**).

## Tech Stack & Next.js 16 Rules

- **Config**: `next.config.ts` sets `cacheComponents: true` and `partialPrefetching: true`.
  - **Do NOT** use `export const dynamic = "force-dynamic"` in Route Handlers or pages — it errors with `cacheComponents: true`. Instead, pass `{ headers: { "Cache-Control": "no-store" } }` on live JSON responses and `{ cache: "no-store" }` on client `fetch` calls.
  - **Do NOT** call `new Date()` (no-arg current time) synchronously during Client Component render (`blocking-prerender-current-time-client`). Compute display timestamps inside `useEffect`, callbacks, or event handlers.
  - Always `await` MongoDB/network writes before `return NextResponse.json(...)` in Route Handlers — un-awaited `void` promises get suspended/killed on Vercel serverless.

## App Routes (`src/app/`)

- `/` ([page.tsx](src/app/page.tsx)): Main dashboard (`Overview`), anomaly alert banner (`AnomalyAlertBanner`), voice hero, quick-question marquee, 1-row site tabs + date filter (`last_7_days` default), Bento KPI cards with live flash & sparklines, `DevicePieCard`, `AnalyticsTrendChart` (with `Compare prev` previous-period overlay), and GA4 summary cards (`WorldHeatMap`, Top Pages, City, Primary Channel, Source/Medium).
- `/manager` ([manager/page.tsx](src/app/manager/page.tsx)): `Insights` executive summary page — anomaly alerts, AI Executive Brief (`ExecutiveBriefCard`), `AudienceQualityCard`, `KeyEventsFunnelCard` (with real GA4 `keyEvents`), `PeakHoursHeatmap`, `SiteComparisonCard`, `DateRangesLiveTable`, and Print PDF export (`Print PDF` with A4 portrait `@media print` styling).
- `/analytics` ([analytics/page.tsx](src/app/analytics/page.tsx)): `Detailed` multi-site comparison (`SiteComparisonCard`), live `/api/health` diagnostic pill, and MongoDB 30-minute snapshot history.
- `/login` ([login/page.tsx](src/app/login/page.tsx)) & `src/proxy.ts`: Optional per-user HMAC-SHA256 passcode gate (`DASHBOARD_PASSCODES` or `DASHBOARD_PASSCODE`); scopes MongoDB `chats` by logged-in `userId`.
- `src/app/manifest.ts` & [layout.tsx](src/app/layout.tsx): Installable PWA web app manifest & theme metadata.
- `/chat` ([chat/page.tsx](src/app/chat/page.tsx)): Multi-turn analytics chat UI (`POST /api/analytics` with `channel: "chat"`), session persistence, single-session delete, transcript export, and TTS button.
- `/live` ([live/page.tsx](src/app/live/page.tsx)): Dedicated hands-free voice session page (`channel: "live"`, continuous hold/resume + cleanup on exit).
- Drilldown report pages: `/countries`, `/cities`, `/pages`, `/traffic`, `/sources`, `/tech`.

## API Routes (`src/app/api/`)

- `GET /api/analytics` & `POST /api/analytics` (`src/app/api/analytics/route.ts`): Live GA4 snapshot (`fetchAnalyticsSnapshot`), awaits `saveSnapshotIfDue`, and handles AI chat/voice Q&A (`groq.ts` -> `gemini.ts` -> `intents.ts`) with conversation date-range carryover (`detectDateRangeFromQuery`).
- `GET/POST/DELETE /api/analytics/history`: 30-minute snapshot history (`analytics_snapshots` collection), filtered by `site` in MongoDB.
- `GET /api/analytics/ranges`: All preset date ranges + real-time upsert/sync in MongoDB (`analytics_date_ranges` collection, unique index `{ siteId: 1, preset: 1 }`).
- `POST /api/analytics/executive-brief`: AI brief generation (`ExecutiveBriefCard`).
- Drilldown APIs: `/api/analytics/countries`, `/cities`, `/pages`, `/traffic`, `/sources`, `/tech`.
- `GET/DELETE /api/chats`: Session-grouped chat history (`chats` collection, indexed `{ sessionId: 1, createdAt: -1 }` and `{ userId: 1, createdAt: -1 }`, scoped to logged-in user when auth is active).
- `POST /api/transcribe` (Groq Whisper) & `POST /api/tts` (`msedge-tts`).
- `GET/POST/DELETE /api/auth`: Passcode login/session status & logout (`src/lib/auth.ts`, `src/proxy.ts`).
- `GET /api/health`: Live GA4 + MongoDB + AI/security diagnostics check.
- `GET /api/cron/snapshot` (`vercel.json`): Scheduled 30-minute snapshot persistence + webhook alerts (`ALERT_WEBHOOK_URL`, `src/lib/alerts.ts`).
- `GET/POST /api/cron/daily-report` (`vercel.json` `30 4 * * *` = 10:00 AM IST): Sends yesterday's full-day GA4 report email (`src/lib/dailyEmail.ts`) via Resend or Brevo.

## Core Libraries & Data Conventions (`src/lib/`, `src/hooks/`)

- **Multi-site GA4 (`src/lib/sites.ts`, `src/lib/ga4.ts`)**: Configured via `GA4_SITES` JSON or `GA4_PROPERTY_ID`, `GA4_PROPERTY_ID_2`..`7`. Supports OAuth2 (`GOOGLE_OAUTH_*`) or service account credentials. All MongoDB collections (`analytics_snapshots`, `analytics_date_ranges`) scope records by `siteId`.
- **Sparkline & Percentage Math**: `calcPctChange` compares the current period against its matching `getPreviousDateRange` window. Page metrics group by `${pageTitle}::${pagePath}` so distinct routes with identical titles don't merge.
- **State Persistence (`src/hooks/useSavedFilters.ts`)**: Persists `selectedSite`, `datePreset` (default `last_7_days`), and custom date bounds in `localStorage`.
- **Live Feedback (`src/hooks/useValueFlash.ts`)**: Flashes green/red on KPI value changes.

## UI, Branding & Print Rules (`src/app/globals.css`)

- **Hunarho Brand Palette Only**: Deep Indigo `#36348E` (`--brand-primary` / dark `#5b59c7`), Soft Periwinkle `#CDD4FB` (`--bg-accent-soft`), Warm Gold `#ffc53a` (`--brand-highlight`), Live Emerald `#297757` (`--status-live` / dark `#38a176`), Charcoal Ink `#414042` (`--text-primary`).
- **Theme Isolation**: Light Mode uses periwinkle-tinted canvas (`#eef1fc`), subtle frosted `.glass-panel` gradients, and brand top accents on cards. Keep Dark Mode clean with `.dark` overrides untouched by extra gradients/overlays unless requested; headers do not use top `border-t-2` lines.
- **Print / PDF (`@media print` in `src/app/globals.css`)**: Resets `.dark` variables to light printable palette, strips `.glass-panel` blur/gradients, enables `print-color-adjust: exact`, hides `.no-print` elements and `AuroraBackground`, and removes horizontal `min-w-*` overflow on `/manager` tables/heatmaps.

## Environment & Verification

- Required/optional env keys (`env.example`): `GA4_PROPERTY_ID` (and `_2`..`_7` or `GA4_SITES`), `GROQ_API_KEY`, `GEMINI_API_KEY`, `MONGODB_URI`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN`, `DASHBOARD_PASSCODE`, `DASHBOARD_PASSCODES`, `CRON_SECRET`, `ALERT_WEBHOOK_URL`, `DAILY_REPORT_EMAIL`, `RESEND_API_KEY`, `BREVO_API_KEY`, `EMAIL_FROM`. For Vercel + MongoDB Atlas, ensure Atlas allows Vercel dynamic IPs (`0.0.0.0/0`).
- Verification: Run `npx tsc --noEmit` inside the workspace. Note: inside restricted Windows sandboxes, `npm run build` (Turbopack) may fail creating `.next\node_modules` NTFS junctions (`Access is denied`); run `npm run build` outside the sandbox for full production build & prerender checks.
