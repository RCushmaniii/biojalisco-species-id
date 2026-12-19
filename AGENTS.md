# BioJalisco Species Identifier — agent instructions

## Project Overview

AI-powered species identification web app for Jalisco biodiversity research. Built for Dr. Veronica Rosas and her conservation biology team. Uses a four-API pipeline: iNaturalist (regional species context) + GPT-4o Vision (visual identification) + GBIF (verified taxonomy and conservation data) + EncicloVida/CONABIO (Mexico-specific endemic status, NOM-059 protection, indigenous names). Deployed and working on Vercel.

## Tech Stack

- **Framework**: Next.js 16 (App Router) + TypeScript
- **Auth**: Clerk (invite-only, sign-up disabled) -- optional, app works without it
- **Database**: Neon Postgres + Drizzle ORM 0.45 -- optional, observations persist only when configured
- **Rate limiting**: counters in the same Neon database (`rate_limits` table), no separate store
- **Storage**: Vercel Blob (image uploads, compressed with sharp)
- **AI**: OpenAI GPT-4o Vision (identification + bilingual descriptions)
- **Data APIs**: iNaturalist public API (regional species context), GBIF (verified taxonomy/IUCN/distributions), EncicloVida/CONABIO (Mexico endemic status, NOM-059, indigenous names)
- **Deploy**: Vercel (GitHub integration) -- biojalisco-species-id.vercel.app
- **Package Manager**: pnpm
- **Styling**: CSS variables + DM Sans/Playfair Display/Cormorant Garamond (NO Tailwind)

## Project Structure

- `app/page.tsx` -- Public home page (onboarding, mission, pipeline, testimonials, academic foundation)
- `app/faq/page.tsx` -- Public FAQ page (10 bilingual Q&A items)
- `app/terms/page.tsx` -- Terms of Use (10 sections)
- `app/privacy/page.tsx` -- Privacy Policy (11 sections)
- `app/species-guide/page.tsx` -- Protected species guide (20 Jalisco vertebrates, filterable)
- `app/observations/page.tsx` -- Public community observation gallery (masonry grid + lightbox)
- `app/observations/[id]/page.tsx` -- Single observation detail. Public when approved; a pending or rejected one opens only for its submitter and for reviewers, and is a 404 for everyone else
- `app/not-found.tsx` -- Custom 404 page
- `app/(protected)/page.tsx` -- Redirects to /dashboard
- `app/(protected)/dashboard/page.tsx` -- Dashboard (stats, observation history, contribution banner)
- `app/(protected)/identify/page.tsx` -- Camera/upload + AI identification
- `app/(protected)/review/page.tsx` -- Observation approval queue (reviewers and admins)
- `app/(protected)/admin/workflow/page.tsx` -- Admin-only workflow diagram: every pipeline stage, its settings, and a live check of each service
- `app/sign-in/[[...sign-in]]/page.tsx` -- Clerk sign-in page
- `app/api/identify/route.ts` -- Main identification pipeline (iNat + GPT-4o + GBIF + EncicloVida)
- `app/api/observations/route.ts` -- Observation list API
- `app/api/observations/[id]/route.ts` -- Single observation API (GET, PATCH, DELETE)
- `app/api/review/route.ts` -- Review queue API (GET pending list, GET count)
- `app/api/review/[id]/route.ts` -- Review action API (PATCH: approve/reject/correct)
- `app/api/image/route.ts` -- Public image proxy for private Blob URLs (host allowlist + per-IP rate limit; deliberately not behind Clerk)
- `app/api/geocode/route.ts` -- Reverse geocoding for observation coordinates (protected)
- `app/api/health/route.ts` -- Liveness check, returns `{status, timestamp}` only
- `app/api/admin/status/route.ts` -- Admin-only, rate-limited live checks of every service (probes in `lib/admin-status.ts`)
- `lib/pipeline-config.ts` -- Every limit, timeout and model setting in the pipeline. The pipeline and the workflow diagram both read it. Add new limits here, not inline
- `lib/workflow.ts` -- The workflow described as data for the diagram. Change a step's behaviour, change its entry here in the same commit
- `lib/rate-limit.ts` -- Sliding-window limiter whose counters live in the app's own Neon database (`rate_limits` table), with a logged and Sentry-reported per-instance in-memory fallback
- `lib/csp.ts` -- The Content-Security-Policy, built per request around a nonce. The only place the policy is defined
- `middleware.ts` -- Clerk route protection, and where the Content-Security-Policy is set on every response. Stays `middleware.ts`, not `proxy.ts`; read the comment in the file before renaming
- `components/` -- React components (onboarding-section, testimonial-carousel, dashboard-stats, contribution-banner, public-nav, site-footer, nav-brand, nav-links, capture-area, result-tabs, gallery-lightbox, observation-list, observation-card, observation-detail, review-queue, theme-toggle, language-toggle, icons, pwa-register, etc.)
- `components/tab-panels/` -- 6 result panels (overview, taxonomy, ecology, geography, conservation, similar)
- `lib/openai.ts` -- GPT-4o Vision integration with system prompt (includes image_orientation)
- `lib/inaturalist.ts` -- iNaturalist regional species context
- `lib/gbif.ts` -- GBIF enrichment (verified taxonomy, IUCN, distributions)
- `lib/enciclovida.ts` -- EncicloVida/CONABIO enrichment (endemic status, NOM-059, indigenous names, Wikipedia)
- `lib/db/schema.ts` -- Single `observations` table with JSONB columns + featured + imageOrientation + stored enrichment (`gbif`, `enciclovida`, null on rows saved before 2026-12-18) + approval workflow fields (status, reviewerNotes, reviewedBy, reviewedAt, originalAiIdentification)
- `lib/types.ts` -- All TypeScript interfaces including GBIFData, EncicloVidaData
- `lib/species-data.ts` -- Bilingual species data for 20 protected Jalisco vertebrates
- `docs/` -- Project documentation (API.md, ARCHITECTURE.md, FEATURES.md, FUNDING.md, ROADMAP.md, APPROVAL-WORKFLOW.md)
- `contexts/` -- React contexts (language EN/ES, theme dark/light)
- `hooks/` -- Custom hooks (useLanguage, useTheme, useGeolocation)
- `public/images/` -- Frog silhouette logo (logo.png)

## Development Commands

```powershell
pnpm install      # Install dependencies
pnpm dev          # Start dev server
pnpm build        # Production build
pnpm lint         # ESLint (blocking in CI)
pnpm typecheck    # tsc --noEmit (blocking in CI)
pnpm smoke        # Start the production build and check the public surface (run pnpm build first)
pnpm db:generate  # After editing lib/db/schema.ts: write a new migration into drizzle/
pnpm db:migrate   # Apply pending migrations (requires DATABASE_URL). Local .env points at PRODUCTION.
pnpm db:studio    # Open Drizzle Studio
```

## Feature Team (trial, larger work only)

For a larger feature or update, Robert asks for the team in plain words ("run this through the team", "use the feature team") or types `/feature-team` followed by the objective. It starts only when he asks. It is never used for everyday prompts, and never started on the session's own judgment. He can also ask for one or two specialists by name.

- The command is `.claude/skills/feature-team/SKILL.md`. The main session is the orchestrator and the developer.
- Eight specialists live in `.claude/agents/`: `project-manager`, `solution-architect`, `database-specialist`, `security-specialist`, `ux-designer`, `accessibility-specialist`, `qa-engineer`, `code-auditor`. They review and test; they have no edit tools.
- The flow: scope, acceptance criteria, specialist review of the plan, implementation, independent verification, corrections (three rounds at most), one delivery report. Robert makes the final call; nothing is merged before that.
- The rule the whole thing rests on: a verifier is given the objective, the criteria and the branch, and never the developer's account of the work.
- Only the relevant specialists run, and the count is stated before any are started. Every agent run costs money.
- A new or renamed specialist takes a few minutes to become available to a session that is already running (observed 2026-12-18). If one is not found, wait or start a new session.

Started 2026-12-18 as a test case in this repository. If a specialist keeps missing something, fix its file; that is where the lessons go.

## Identification Pipeline

The `/api/identify` route runs this sequence:

1. **iNaturalist** -- queries `/v1/observations/species_counts` near GPS coords for vertebrate species list (15 km radius, research-grade, top 50 species, 30 passed to the model). Feeds this as "regional field guide" context to GPT-4o.
2. **GPT-4o Vision** -- identifies the species from the photo + location + species context. Returns structured JSON with taxonomy, ecology, geography, conservation, similar species, bilingual descriptions.
3. **GBIF + EncicloVida** (parallel via `Promise.allSettled()`) -- GBIF matches the scientific name via `/v1/species/match`, fetches verified IUCN status, distributions, and vernacular names. EncicloVida (`api.enciclovida.mx`) provides Mexico-specific data: endemic/native/exotic classification, NOM-059-SEMARNAT protection status, Spanish common names, indigenous language names, Wikipedia summaries, and CONABIO-verified photos.

Before step 1 runs, the route also reverse-geocodes the coordinates (OpenStreetMap Nominatim) and looks up elevation (Open-Meteo), in parallel with iNaturalist.

Every external call is best-effort with its own timeout. If a service is slow or down, identification still works with less data. A failure is never silent: `lib/report.ts` logs it and sends it to Sentry. "Not found" (a 404) is a normal answer and is not reported.

**EncicloVida search terms use `+` for spaces, not `%20`.** Their gateway answers 502 to any path with an encoded space, and every scientific name has one. See `encodeSearchTerm` in `lib/enciclovida.ts`. Until 2026-12-18 this stage returned nothing for every species.

## Key Patterns & Conventions

- **No Tailwind** -- all styling via CSS variables in `globals.css`. Dark/light themes via `[data-theme="light"]` CSS variable swap.
- **System prompt** -- `lib/openai.ts` contains the GPT-4o system prompt. Tuned for geographic context awareness (prioritizes Neotropical fauna when GPS indicates Mexico). Also returns `image_orientation` based on subject composition.
- **Graceful degradation** -- App works with just OPENAI_API_KEY. Auth (Clerk), persistence (Neon + Blob), and enrichment (iNat + GBIF + EncicloVida) are all optional layers.
- **Lazy service init** -- `lib/db/index.ts` and `lib/openai.ts` use lazy initialization so builds succeed without env vars.
- **Server components for data** -- Dashboard, observation detail, and gallery are server components. Identify page is a client component (camera access).
- **Bilingual** -- `LanguageContext` provides `lang`, `setLang`, and `t(en, es)` helper throughout the app. The choice is saved in the browser (`biojalisco-lang`), a first visit follows the browser's language, and `<html lang>` follows the choice. In a server component use `<T en="..." es="..." />` from `components/t.tsx`. Dates take the locale from `lang` (`es-MX` or `en-US`), never a fixed one.
- **Theme** -- `ThemeContext` provides dark/light toggle. Persists in localStorage, respects prefers-color-scheme.
- **Grid-stacked panels** -- Tab panels AND testimonial carousel use same CSS grid stacking technique (grid-row: 1, grid-column: 1). Container height = tallest item. Switching toggles opacity/visibility, never changes layout height.
- **Sticky tab bar** -- Tab navigation sticks to top of viewport when scrolling long panel content.
- **Two content widths** -- 1200px for home/dashboard/FAQ/gallery, 780px for identify/observation detail.
- **Navigation** -- Public pages use `PublicNav` component; protected pages use shared layout. Mobile hamburger drawer at < 768px. Logo always links to home.
- **Gallery layout** -- AI-driven orientation metadata determines grid cell sizing. Featured observations sort first. Click-outside-to-close lightbox.
- **Approval workflow** -- New observations save as `status: 'pending'`. Public gallery only shows `status: 'approved'`. Roles are set in Clerk `publicMetadata.role`: `'reviewer'` opens the review queue, `'admin'` opens the review queue and the admin area at `/admin` (an admin is always a reviewer; see `lib/auth.ts`). Review queue at `/review` with approve/reject/correct actions; approve asks for confirmation, and a reviewer can take a published observation down from its page (`unpublish`, back to pending). The review endpoint changes a row only if it is still in the status the action expects, so two reviewers cannot both act (the second gets a 409). A correction changes names only: when the species changes, the detail page withholds the AI's description and ecology (`speciesCorrected` in `components/observation-detail.tsx`). The submitter sees their own pending and rejected observations, with the reviewer's reason; `reviewerNotes` is never sent to anyone else. Corrections snapshot original AI data to `originalAiIdentification` JSONB before overwriting. See `docs/APPROVAL-WORKFLOW.md` for full documentation.
- **Upload validation** -- JPEG/PNG/WebP/HEIC only, 20MB client + server limit, bilingual error feedback.
- **SiteFooter** -- Data sources (GBIF, iNaturalist, EncicloVida), partners (UdeG, CONABIO), legal links.
- **Script policy** -- Scripts run only with the per-request nonce; `'unsafe-inline'` and `'unsafe-eval'` are gone from `script-src` (2026-12-18). Three consequences. Every page renders on demand, so never mark a page `force-static`: it would carry no nonce and never hydrate. A new inline `<script>` needs `nonce={nonce}` the way `app/layout.tsx` does it. A new outside host (script, API call, image, frame) must be added in `lib/csp.ts`, and `next.config.ts` must never set a second policy. `pnpm smoke` fails if any of this slips.
- **Blob storage** -- Private access. Served through `/api/image`, which only proxies `*.private.blob.vercel-storage.com` hosts and raster image types. Do not widen either check; the reason is in the file.

## Current Focus

Phase 1 complete + PWA conversion + approval workflow. Four-API pipeline, Clerk auth, Neon database, Vercel Blob storage, community gallery, theme system, mobile nav, SEO, PWA all deployed. Current priorities:

- Clerk has 2 users: one `reviewer`, one `admin` (the owner account). Checked 2026-12-18
- Phase 2 planning (species dashboards, geographic heatmaps)
- Production testing with research team

## Known Issues

Audited 2026-12-18. Each line below was checked against the code or live production on that date.

- **Production runs on a Clerk development instance, on purpose while the app is in testing** (Robert, 2026-12-18). The live sign-in page ships a `pk_test_` key and redirects through `*.clerk.accounts.dev`. Before real users arrive it needs a production instance on `biojalisco.cushlabs.ai`.
- **`middleware.ts` is a deprecated file name in Next 16 and cannot be renamed yet.** Re-tested 2026-12-18: under `proxy.ts`, signed-out API calls get a 307 to the sign-in page. The measurements and the way out are in the comment in `middleware.ts`.
- **No Spanish privacy notice.** `app/privacy/page.tsx` is English only. For users in Mexico the operative document is an aviso de privacidad that names the ARCO rights and gives the controller's address (LFPDPPP). Writing it needs the controller's legal address, which is not in this repo.
- **Approved observations publish exact coordinates.** The public gallery and detail pages show latitude and longitude to four decimals, including for NOM-059 protected species. iNaturalist obscures locations of threatened taxa for this reason. A product decision for Dr. Rosas, not a bug.
- **Image addresses contain the submitter's Clerk user id.** Photos are stored at `observations/<clerk user id>-<uuid>.jpg`, and that path is part of every public image URL. The id is opaque (no name or email), but it lets anyone group public observations by submitter. Removing it means changing the path in `app/api/identify/route.ts` and moving the existing blobs. The public pages no longer serialize `userId`, `reviewedBy` or `imageBlobPathname` (2026-12-18).
- **Spanish copy is written without accents across the app** ("identificacion", "Terminos", "Politica"): about 130 strings, most in `app/faq/page.tsx` and `components/onboarding-section.tsx`. Found 2026-12-18, not yet fixed. New Spanish must be accented es-MX; `lib/workflow.ts` is.
- **Rate-limit counters live in Neon, not Upstash, on purpose** (Robert, 2026-12-18). Upstash hibernates a database after 60 days without a request; this app is quiet enough that it happened (2026-12-07), and production ran on the per-instance fallback for eleven days. The choice was a scheduled keep-alive ping or one less vendor, and Robert chose one less vendor. Do not reintroduce Upstash or a keep-alive job. Keys are stored as `<scope>:<keyed hash>` (HMAC-SHA-256, keyed with the connection string, which is never written to the table), never a raw member id or IP address. Expired counters are deleted only when a later request is counted; there is no scheduled clean-up. The privacy page says both things: keep the two in step. The admin page shows the store as "Neon · N active counters".
- **On Vercel, a non-GET request to a path that does not exist answers 200 with the not-found page** (`POST /does-not-exist`). The not-found page is rendered on demand since the nonce policy, and Vercel gives it status 200 for write methods. Harmless on its own, but it is why `middleware.ts` answers signed-out requests to protected API routes itself instead of leaving the status to the not-found page. `next start` does not reproduce it: check against production. Measured 2026-12-18.
- **Sentry is live** (2026-12-18): project `biojalisco-species-id`, org `cushlabsai`. `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_AUTH_TOKEN` are set on Vercel for Production and Preview, and every build uploads source maps. Checked with a real server error from a preview build: it arrived with a readable frame and source line, and with no user id or IP address attached. No Session Replay, on purpose: the reason is in `instrumentation-client.ts`. The Sentry setup wizard must not be run here; it would overwrite the hand-written, privacy-tuned config.
- **Local `.env` points at the production database.** `pnpm db:migrate` and `pnpm db:studio` run against live data.
- Function timeout is `maxDuration = 60` in `app/api/identify/route.ts`. The full pipeline takes about 9 seconds (measured 2026-12-18: context 0.6 s, GPT-4o 6.6 s, enrichment 1.4 s).
- **Uploads are capped client-side.** `lib/exif.ts` downscales to 1920px and keeps the request under 4,000,000 characters, because Vercel rejects bodies over 4.5 MB with a 413 before the function runs. Do not raise `MAX_UPLOAD_CHARS` past that.
- iNaturalist CV API is NOT publicly available (fee-based access only). We use their public observations API for species context instead.
- No offline support -- requires network for identification.
- No image cropping/rotation UI -- relies on device camera orientation.
- Blob storage is private (`access: 'private'` in `lib/blob.ts`). Images reach the browser through the public `/api/image` proxy, so anyone holding a blob URL can still view that image, including pending and rejected observations.
- **A first visit to any page is redirected through Clerk's development host, crawlers included.** A request with `Accept: text/html` and no cookies gets a 307 to `*.clerk.accounts.dev` and back (measured on production 2026-12-18, also with a Googlebot user agent). That is how a Clerk development instance establishes a session. It means search engines and link previews do not see the pages, and every public page depends on that host being up. The fix is the production Clerk instance, not a change to `middleware.ts`.
- **The four testimonials on the home page are placeholders** (Robert, 2026-12-18: leave them for now). They carry real-looking names and affiliations, including "CONABIO Collaborator". Replace or remove them before the app is shown outside the team.
- **`/terms` and `/privacy` are English only**, and the language switch does nothing on them.
- **Some model-written fields have no Spanish**: fun fact, size, diet, population trend, threats and the taxonomy rank labels stay English in Spanish mode. The model returns `description` and `descripcion` only; the rest needs a prompt and schema change in `lib/openai.ts`.
- **Clerk's sign-in form is English only.** Localising it needs `@clerk/localizations`. The text around it is bilingual.
- **The English and Spanish descriptions are generated separately and can disagree.** Live example 2026-12-18: an observation titled "Achoque michoacano" whose Spanish description is about the Pátzcuaro axolotl. A correction changes names only, so a reviewer cannot fix a description; the queue now shows both so the reviewer at least reads what will be published.
- **Signed-in screens have no automated check.** `pnpm smoke` and CI cover the public surface. The identify flow, the dashboard and the review queue were last checked on 2026-12-18 by rendering their components with sample data, not with a real session.

## Environment Setup

Copy `.env.local.example` to `.env.local`. Only `OPENAI_API_KEY` is required for basic operation.

| Variable                                | Required | Source                                                                                |
| --------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| `OPENAI_API_KEY`                        | Yes      | OpenAI platform                                                                       |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`     | No       | Clerk dashboard                                                                       |
| `CLERK_SECRET_KEY`                      | No       | Clerk dashboard                                                                       |
| `DATABASE_URL`                          | No       | Neon dashboard. Also holds the rate-limit counters; without it limits are per instance |
| `BLOB_READ_WRITE_TOKEN`                 | No       | Vercel project settings > Storage                                                     |
| `NEXT_PUBLIC_SENTRY_DSN`                | No       | Sentry project `biojalisco-species-id`, org `cushlabsai`. Sentry stays off without it |
| `SENTRY_AUTH_TOKEN`                     | No       | Sentry org auth token. Build-time only, uploads source maps                           |
