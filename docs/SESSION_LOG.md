# Session Log — biojalisco-species-id

Entries are newest-first. Each entry documents one Claude Code working session.

---

## Open Items

> Standing register. Not a dated entry: it is the CURRENT state of what is unfinished.
> An item leaves this list only when it has been verified end to end.

### Spanish copy is written without accents across the app

**Medium** · opened 2026-12-18 · blocks: credibility with the Mexican research audience

About 130 strings ("identificacion", "Terminos", "Politica"), most in `app/faq/page.tsx` and `components/onboarding-section.tsx`.

**Next:** one dedicated copy PR, es-MX with the `spanish-es-mx` skill.

### The signed-in flows have not been exercised with a real session

**High** · opened 2026-06-22, widened 2026-12-18 · blocks: confidence that the core feature works for testers

Reads are verified. The write (identify a photo, row lands as `pending`) has not been exercised since the Drizzle 0.45 upgrade. PR 60 then changed every signed-in screen (identify, the member's own observation page, the review queue, take-down). Those were checked by rendering the components with sample data, in both themes and languages, not with a session. All 5 observations in the database are approved, so no pending row has ever met the new access rule in production.

**Next:** Robert, signed in at https://biojalisco.cushlabs.ai/identify, identifies one real photo, then: (1) opens it from https://biojalisco.cushlabs.ai/dashboard and sees "Awaiting expert review"; (2) opens the same address in a private window and gets "Page Not Found"; (3) approves it at https://biojalisco.cushlabs.ai/review after the confirmation step; (4) takes it down again from its page.

### The English and Spanish descriptions can disagree, and a reviewer cannot edit them

**Medium** · opened 2026-12-18 · blocks: trust in what the gallery publishes

The model writes the two separately. Live example: the observation titled "Achoque michoacano" has a Spanish description about the Pátzcuaro axolotl. A correction changes names only. The queue now shows both texts before publishing, which catches it but cannot fix it.

**Next:** let a reviewer edit `description` and `descripcion` in the correction form (`components/review-queue.tsx`, `app/api/review/[id]/route.ts`). For the live record, Dr. Rosas decides which species it is.

### Home page testimonials are placeholders with real-looking names

**Medium** · opened 2026-12-18 · blocks: showing the app outside the team

Four named people and affiliations, one "CONABIO Collaborator". Robert, 2026-12-18: leave them for now.

**Next:** replace with real quotes, or remove `components/testimonial-carousel.tsx` from the home page, before anyone outside the team sees it.

### Spanish gaps that need more than copy

**Low** · opened 2026-12-18 · blocks: a fully Spanish experience

`/terms` and `/privacy` are English only. Fun fact, size, diet, trend, threats and taxonomy ranks stay English (the model returns only two Spanish fields). Clerk's sign-in form is English.

**Next:** extend the model's schema in `lib/openai.ts` for the Spanish fields; add `@clerk/localizations`; legal pages wait for the aviso de privacidad.

### Protected species are published with exact coordinates

**Medium** · opened 2026-12-18 · blocks: nothing technical; a conservation risk for NOM-059 species

Gallery and detail pages show latitude and longitude to four decimals. iNaturalist obscures threatened taxa for this reason.

**Next:** ask Dr. Rosas whether to obscure coordinates for protected species.

### No Spanish privacy notice (aviso de privacidad)

**Medium** · opened 2026-12-18 · blocks: LFPDPPP compliance before real users in Mexico

**Next:** needs the controller's legal address, which is not in this repo. Then the `legal-pages` skill.

### Production uses a Clerk development instance

**Medium, raised 2026-12-18 evening** · opened 2026-12-18 · blocks: onboarding real users, search indexing, link previews

Deliberate for now (Robert, 2026-12-18). Measured the same evening: a first visit with no cookies, a crawler included, gets a 307 through `*.clerk.accounts.dev` before any public page. Search engines and link previews do not see the site, and every public page depends on that host. **Next:** create a production instance on `biojalisco.cushlabs.ai` before the research team is invited. `lib/csp.ts` follows the key, so no policy change is needed.

### `next dev` appends a Next.js agent-rules block to `AGENTS.md`

**Low** · opened 2026-12-18 · blocks: nothing; it dirties the working tree on every dev run

Written by Next 16.5.3 itself (`node_modules/next/dist/server/lib/generate-agent-files.js`). Left uncommitted on purpose.

**Next:** Robert decides: commit the block, or turn the feature off.

### Small standing debt

**Low** · opened 2026-12-18

On Vercel a non-GET request to a path that does not exist answers 200 with the not-found page. `/api/geocode` has no rate limit. Dependabot alerts 109, 111 (minimatch, dev only), 112, 113 (semver) and PRs 47, 48 wait for the monthly pass. Image URLs contain the submitter's Clerk user id.

**Next:** fold into the next maintenance PR; none is urgent.

---

## Session: 2026-12-18 (evening)

### Accomplished

- Ran the UX designer and QA engineer specialists against frozen commit `2a511d1`. Both returned REVISE. Reproduced each finding before fixing it.
- PR 60 (`412d8d7`), one batch: a member's own pending or rejected observation opens with its status and the reviewer's reason (was a 404); Delete shown to the owner only (was on every public page); approve confirms first and shows both languages; reviewers can take an observation down; the review endpoint is atomic on status (409 for the second reviewer); corrected species no longer show the AI's text about another animal.
- GBIF and EncicloVida results are now stored with each observation (migration `0002`, two nullable columns, applied before the merge). Confidence is labelled and a missing value is a dash, not 75.
- Language choice persists, follows the browser, sets `<html lang>`; dashboard, review, gallery, badges and dates are bilingual. Identify page explains failures, reports a failed save, shows progress.
- Phone fixes: gallery names on touch, lightbox link and arrow keys, no sideways scroll on `/privacy` and `/sign-in`, closed menu takes no Tab stops, call to action at the top of the home page.
- Checks: typecheck, lint, build, smoke 25/25, 59 of 60 local browser checks, 21 of 21 against production, runtime log empty.

### Decisions Made

- `middleware.ts` not touched for the Clerk first-visit redirect: the real fix is the production Clerk instance, and the auth flow is a shared path.
- Testimonials left in place: Robert's call, recorded as a known issue.
- No test row was written to production to exercise the pending-observation rule; it is on Robert's check list instead.

### Handoff (closed Sunday 2026-12-20, 17:45 Guadalajara)

Read this first. It is written for a session, or a person, that remembers nothing.

**Where things stand**

- `main` is at the session-log commit on top of `412d8d7` (PR 60). Working tree clean, nothing unpushed, no open pull requests from this work, CI green on the last two pushes.
- **One branch from a different session is unfinished: `fix/real-screenshots-honest-claims`.** One commit (`adcbe0f`, 2026-12-19 19:13, "real product screenshots and honest claims"), local only: never pushed, no pull request. It is checked out in a worktree under another session's scratchpad folder, but the commit and the branch are stored in this repository's own `.git` (checked 2026-12-22: `git cat-file -t adcbe0f` answers `commit`, and the worktree has no uncommitted changes). A reboot that clears the scratchpad loses only that checkout; afterwards run `git worktree prune` and the branch is still here. This session did not create it and did not touch it. It was cut from `main` before the handoff commit, so it needs a rebase. Decide: push it and open a pull request, or drop it.
- Production (https://biojalisco.cushlabs.ai) runs `412d8d7`. Checked after the deploy: 21 of 21 browser checks, signed-out writes answer 404 JSON, runtime log empty for 20 minutes.
- Database: Neon project `divine-dust-31037992`, migrations `0000` to `0002` applied. `observations` has 37 columns and 5 rows, all `approved`. The two new columns (`gbif`, `enciclovida`) are null on those 5 rows.
- No local server, watcher or background job was left running.

**What is verified and what is not**

- Verified in a real browser against production: every public page, both languages, 360 px and desktop, language persistence, gallery, lightbox, the public observation page, sign-in page layout.
- Verified with sample data only, never with a signed-in session: the identify page, the member's own pending and rejected observation pages, the review queue (confirm, correct, reject), take-down, and the saved GBIF and EncicloVida data on a new row.
- Verified by reading the code only: that a pending observation is a 404 for a signed-out visitor. No pending row has ever existed in production to test it against.

**Start here next session, in this order**

1. Robert runs the four signed-in checks under "The signed-in flows have not been exercised with a real session" in Open Items. Rule applied: do not break what pays. This is the core feature and it is the one thing no tool here could observe. If a step fails, that is the next task, ahead of everything below.
2. Let a reviewer edit the two descriptions (`components/review-queue.tsx`, `app/api/review/[id]/route.ts`). About 15 minutes of agent time. Rule: do not create irreversible loss; a wrong description is published under the project's name today and cannot be fixed in the app.
3. Clerk production instance on `biojalisco.cushlabs.ai`. Needs Robert in the Clerk dashboard. Until then search engines and link previews cannot see the site.
4. Testimonials: replace or remove before anyone outside the team is shown the app.
5. The Spanish accent pass (about 130 strings), then the Spanish fields the model does not return.

**Traps the next session will meet**

- Local `.env` points at the production database. `pnpm db:migrate`, `pnpm db:studio` and any script run with it touch live data.
- The formatter hook rewrites a whole file after an Edit or Write. Files still in the old single-quote style (`components/capture-area.tsx`, `components/result-tabs.tsx`, `components/gallery-lightbox.tsx`, `lib/db/schema.ts`, `app/privacy/page.tsx`) should be changed with an exact-match replacement script, or the diff becomes the whole file.
- The secrets guard blocks any shell command whose text pairs an inspection verb with a secret-looking word, even inside a heredoc. Write scripts and commit messages with the Write tool and run them bare.
- `pnpm start` must be stopped before `pnpm build`.
- A page added for testing under `app/` is public the moment it is deployed. The one used this session (`app/zz-preview`) was deleted before the commit.
- The feature team (`.claude/agents/`, `.claude/skills/feature-team/`) starts only when Robert asks. A fresh UX and QA pass on `412d8d7` has not been run; the fixes were checked by the developer, not by an independent verifier.

**Where the evidence is** (scratchpad, cleared on reboot; nothing in it is needed to continue): reviewer reports and screenshots from the two reviews, and the browser check scripts. The findings themselves are summarised under Accomplished and in pull request https://github.com/RCushmaniii/biojalisco-species-id/pull/60

### Immediate Next Steps

- [ ] Robert runs the four signed-in checks listed under Open Items (don't break what pays comes first: this is the core feature, unverified).
- [ ] Reviewer can edit the two descriptions.
- [ ] Clerk production instance.
- [ ] Replace or remove the placeholder testimonials.

### Technical Debt

- No automated check covers a signed-in screen. Nine lint warnings, one new (`contexts/language-context.tsx`, same pattern as the theme context).

### Open Questions / Blockers

- None that block. Which species the "Achoque michoacano" record is: Dr. Rosas.

---

## Session: 2026-12-18 (afternoon)

### Accomplished

- Found why the limiter had no store: Upstash hibernates a paid database after 60 days without a request, and did so on 2026-12-07. Vercel's record of the store carried the notice; reactivated it in the Upstash console.
- Sentry is live. Robert created the project; the DSN and a build-time auth token are on Vercel (Production and Preview). A real server error from a preview build arrived with no user id or IP address, and after the token, with a readable frame and source line. Production sends server, edge and browser events with no policy violations.
- #58: rate-limit counters moved from Upstash into Neon (`rate_limits` table, migration `0001`). One SQL statement per check, sliding window, hashed keys, expired rows swept in the same statement, 2-second timeout with the same reported in-memory fallback. Both Upstash packages removed; privacy page and diagram updated.
- Verified in production: 320 requests in 12 seconds across instances were counted to exactly 300 and then refused with `Retry-After`; `/admin/workflow` shows 11 of 11 with "Neon · 3 active counters".
- Feature team added (PR 59): eight review-only specialists in `.claude/agents/` and the flow in `.claude/skills/feature-team/SKILL.md`. Robert starts it in plain words or with `/feature-team`. A verifier gets the objective, the criteria and a frozen commit, never the developer's account.
- First use, an independent audit of the Neon limiter (PR 58): accepted, with four findings, each reproduced and fixed in PR 59. A malformed `DATABASE_URL` would have reached the log and Sentry in full; the stored key was a bare SHA-256 that all IPv4 addresses can be matched against; the privacy page promised deletion sooner than the code delivers; `@upstash/redis` was still in the lockfile. Also fixed the in-memory fallback's clean-up, which trimmed every caller against one caller's window.
- Checked in production after PR 59 (`7771e21`): public routes 200, signed-out writes 404 JSON, four counted image requests stored as one row keyed `image:` plus 40 hex characters, privacy page shows the new wording, no errors in the runtime log.

### Decisions Made

- No keep-alive ping for an idle vendor: one less vendor instead (Robert). Counters live in the database the app already cannot run without.
- The Sentry wizard was not run: the SDK was already wired by hand with privacy settings the wizard would overwrite.
- Feature team is a trial here, started only on Robert's word, never by the session: every agent run costs money, and the value is unproven beyond one audit.
- The limiter's stored key is an HMAC keyed with the connection string, with no new variable to keep. The cost: changing the database password restarts the counters, one window at most.

### Immediate Next Steps

- [ ] Identify one real photo signed in and confirm it lands in the review queue (Open Items).
- [x] Delete the unused Upstash store. Done 2026-12-18 on Robert's word: `vercel integration resource remove biojalisco-ratelimit --disconnect-all --yes`. The five `KV_*` / `REDIS_URL` variables went with it.
- [ ] Spanish accents copy PR.
- [ ] First real use of the feature team: ask for it in plain words on the next larger change ("run this through the team"), and judge whether what it finds is worth the agent runs.

### Technical Debt

- A Drizzle query runs every time it is awaited. A wrapper that touched one twice double-counted every request; the limiter check against the real database caught it before merge. The reason is recorded in `lib/rate-limit.ts`.
- The limiter has no automated test in CI; the check script that proved it lives outside the repo.

### Open Questions / Blockers

- None.

---

## Session: 2026-12-18

### Accomplished

- Six PRs merged and verified in production: #52 dependency security bumps and image proxy hardening; #53 audit batch (upload cap that ends the 413s, EncicloVida restored, Sentry SDK, blocking lint, type check and smoke test in CI, legacy-host redirect, Drizzle migration baseline, privacy processors); #54 private admin workflow diagram at `/admin/workflow` with an admin role and live service checks; #55 nonce-based Content-Security-Policy; #56 and #57 below.
- EncicloVida had returned nothing for every species: their gateway answers 502 to `%20` in a path. Fixed with `+` (`encodeSearchTerm`). Full pipeline check 11/11.
- #55 caused a regression that only shows on Vercel: the not-found page became dynamic and answers 200 to non-GET requests, so signed-out writes to protected routes answered 200 (no handler ran). Caught in the post-deploy check, fixed in #56 with an explicit JSON 404 from `middleware.ts`. `next start` cannot reproduce it.
- The admin page found, on its first production run, that Upstash is refusing the rate-limit database. The client masked the reason as `c.map is not a function`. #57 turns auto-pipelining off so the real reason is logged, reports it to Sentry once per instance, and shows it on the admin page.
- Signed-in pages verified in production with a throwaway Clerk member (created and deleted in each run; member count back to 2).

### Decisions Made

- Script policy is nonce-only, so every page renders on demand. Never mark a page `force-static`.
- Signed-out requests to protected API routes are answered by the middleware itself (404 JSON), not left to Clerk's rewrite to the not-found page.
- `middleware.ts` keeps its name: under `proxy.ts` signed-out API calls get a 307.
- The limiter key is cut from failure messages before logging (it is a member id or an IP address).

### Immediate Next Steps

Ordered by the operating ladder; cost exposure on a paid API puts the first item on top.

- [x] Clear the Upstash throttle on `biojalisco-ratelimit`. Done the same afternoon; then replaced by Neon in #58.
- [x] Create the Sentry project, then set the DSN on Vercel. Done the same afternoon.
- [ ] Identify one real photo signed in and confirm it lands in the review queue.
- [ ] Spanish accents copy PR.

### Technical Debt

- See Open Items. About 15 Vercel deployments were used this session.

### Open Questions / Blockers

- Why Upstash throttled a low-traffic database. Only the Upstash console can say.

---

## Session: 2026-06-22

### Accomplished

- Fixed public gallery images broken for signed-out visitors — removed both the handler auth gate (#18) and the Clerk middleware protection (#24) on `/api/image`; `auth.protect()` was returning 404 to anonymous requests.
- Added profile/sign-out `UserButton` to the public nav (#19).
- Custom domain **biojalisco.cushlabs.ai** live: Vercel domain + Cloudflare CNAME (DNS-only) + SSL. Repointed SEO/canonical/OG/sitemap/JSON-LD + README badge + portfolio `live_url` (#20, #21) and the CushLabs portfolio "live demo" button (cushlabs #126).
- Migrated rate limiting to **Upstash Redis** distributed sliding window with in-memory fallback (#22), with `KV_*` env-name support (#23); provisioned `biojalisco-ratelimit`; verified global 300/min cap enforced across parallel requests.
- Resolved **all 48 Dependabot vulnerabilities → 0** (#25): in-major bumps of clerk/next/@vercel/blob/drizzle + scoped `pnpm.overrides`.
- Context-aware bilingual back link on observation detail (dashboard vs observations) (#26).
- Fixed flash of dark theme on refresh via blocking inline `<head>` script (#27).
- cushlabs: added `.prettierignore` for generator-owned JSON (#127).
- Cut **release v1.1.0** (bumped `package.json` 1.0.0 → 1.1.0; first release since the 1.0.0 launch on 2026-03-07) — https://github.com/RCushmaniii/biojalisco-species-id/releases/tag/v1.1.0

### Decisions Made

- Domain = `biojalisco.cushlabs.ai` (portfolio/demo positioning); standalone domain deferred.
- Stayed in-major on dep bumps (Clerk 6, Next 15) to avoid breaking changes.
- Upstash limiter fails open to in-memory on Redis error — never hard-blocks traffic.
- Edited committed `projects.generated.json` surgically rather than full regen (Vercel uses the committed file; regen re-fetches ~40 repos).

### Immediate Next Steps

- [ ] Verify Drizzle **write** path (create observation via `/api/identify` while signed in) — only the read/query path was verified after the 0.38→0.45 bump.
- [ ] Sanity-check the gallery in an incognito window (anonymous images should now load).

### Technical Debt

- Local `.env.local` was rewritten by `vercel link`; run `vercel env pull .env.local` if local dev breaks (Vercel is source of truth).

### Open Questions / Blockers

- None. (Hit the Vercel Hobby 100-deploy/day cap on 2026-06-21; reset next day. Watch deploy batching going forward.)

---

<!-- New entries go above this line -->
