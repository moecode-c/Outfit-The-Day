# Testing & CI

Every push to `main`, every pull request and a nightly schedule run `.github/workflows/ci.yml` on GitHub Actions (MongoDB runs as a service container; no Docker needed locally). The app is built **once** in the `build` job and every job that runs it downloads that build, so all suites test the same artifact.

| CI job | What it checks | Where the tests live |
|---|---|---|
| **Lint workflows** | `actionlint` on every workflow file | `.github/workflows` |
| **Lint & type-check** | ESLint + `tsc --noEmit` for API, web and mobile; fails on a stray `.only()` in tests | `apps/*/eslint.config.mjs` |
| **Unit tests (Node 22, 24)** | Pricing, seller discounts, coupon splitting, Arabic search normalisation, slugs, pagination, Egyptian phone validation, env guard, mail, storage · money/date formatting, EN↔AR translation parity, middleware (languages, shopper address), error messages, SEO. Coverage is reported in the job summary and uploaded (not enforced) | `apps/api/src/**/*.spec.ts` (Jest) · `apps/web/test/unit` (Vitest) |
| **Production build** | `pnpm build` (shared + API + Next.js) with the Next cache; build sizes in the job summary | — |
| **API integration (MongoDB 7, 8)** | Built API + real MongoDB over HTTP: health, helmet headers, CORS, validation errors, auth lifecycle, forged tokens, role/permission matrix, catalog filters/sort/search, cart totals, coupons, stock guards, order privacy, exports, file-upload sniffing and private-file access, and one check per bug found in the pre-launch review (`hardening.test.mjs`: double checkout, stock edits during sales, returns, invoices, coupons, moderation) | `apps/api/test/integration/*.test.mjs` (node:test) |
| | Full money flow: multi-brand COD + InstaPay checkout, fulfilment, commission & coupon credits, reviews, returns/refunds, billing, seller payments, onboarding, moderation | `apps/api/scripts/e2e.mjs` |
| | Backup → wipe → restore round trip: every collection backed up, dry run changes nothing, restore gives identical documents | `apps/api/test/backup-roundtrip.mjs` |
| | Production mode: weak config refuses to boot; valid config boots with HSTS/CSP, CORS only for `WEB_ORIGIN`, Secure + HttpOnly cookies, rate limits counted per shopper, rate limiting on even with `THROTTLE_DISABLED=true` | `apps/api/test/prod-smoke.mjs` |
| **E2E (Chromium desktop + mobile)** | Real browser on the production build: storefront, Arabic RTL, language switch, dark mode, search, register/sign-in, guards, bag → checkout → seller fulfilment → delivered, admin approval, image bandwidth (small copies, hover-only and below-the-fold images wait) | `apps/web/e2e/*.spec.ts` |
| | Pre-launch review fixes: own 404 page, search overlay, language switch, phone layout of the panels, session renewal across tabs, bag shared between tabs, low stock at checkout, script injection through product text | `regressions.spec.ts` |
| | Long journeys through the real forms: register at checkout → InstaPay proof → delivery → return → refund, brand setup (size guide, product with photos, look), admin forms, and saving a form unchanged loses nothing | `journeys.spec.ts` |
| | Side tests: every public page in EN + AR without crashes/console errors/5xx, every admin/seller/account section, axe accessibility audit (WCAG 2.1 AA), httpOnly cookies, private uploads, XSS in search | `smoke`, `admin`, `a11y`, `security` specs |
| **E2E (Firefox, WebKit, iPhone Safari)** | Same suite in the other engines. Nightly, or on a manual run with *all browsers* ticked | `PW_ALL_BROWSERS=1` projects in `playwright.config.ts` |
| **Mobile / Tests, Expo Doctor, bundles** | Session renewal (once for requests that expire together, never signed out by a lost connection), CSRF retry, links from emails, Arabic digits, money, the product form · the app has every page the website has, every link and text exists · dependency versions · the bundle of both platforms · a production build with a plain `http` API address is refused | `apps/mobile/test` (Jest) |
| **Mobile / Android build** | The release app, built from the generated native project | — |
| **Mobile / Android E2E (API 30, 35)** | The installed release app against the real API: first start, find a piece → sign in at checkout → order placed, session kept after closing, Arabic and back, no internet, sign-out, every shop/account/seller/admin page opens without an error, confirming an order, deleting an account, content with animations removed and large text, coupon → InstaPay proof → seller confirms → packing slip prints | `apps/mobile/e2e` (adb) |
| **Mobile / iPhone build** | The iPhone app compiles. On `main`, nightly, or on a manual run with *ios* ticked | — |
| **Lighthouse** | Home (EN/AR), category, brands, search. Accessibility ≥ 90 is enforced; performance, best practices and SEO are reported in the job summary | `.github/lighthouse/lighthouserc.json` |
| **Secret scan** | `gitleaks` over the whole git history | — |
| **Dependency review** (PRs) | Blocks new dependencies with high-severity advisories | — |
| **Dependency audit** | `pnpm audit --prod` for high-severity advisories (report only) | — |
| **CI passed** | One check that is green only when every job above passed or was skipped on purpose. Use it as the required check in branch protection | — |

Also in `.github/`: **CodeQL** (`codeql.yml`, security-extended queries for TypeScript and the workflows, on every push/PR and weekly) and **Dependabot** (`dependabot.yml`, weekly grouped npm and Actions updates).

Reports: Playwright HTML reports, Lighthouse reports and unit coverage are uploaded as build artifacts on every run; traces, screenshots, videos and server logs are uploaded when a job fails.

## Run it locally

Needs MongoDB on `localhost:27017`. Uses a separate `otd_test` database, API on `:4100` and web on `:3100` (set `TEST_WEB_PORT` if something else uses 3100), so your dev data and dev servers are untouched.

```bash
pnpm test:all
```

Single stages: `pnpm test:all -- --only=lint|unit|api|e2e` (add `--skip-build` to reuse builds). Quick unit run: `pnpm test`.

The mobile end-to-end tests need an emulator or phone with a release build that points at a local, freshly seeded API (PowerShell; `10.0.2.2` is the computer, seen from the emulator):

```powershell
$env:EXPO_PUBLIC_API_URL = 'http://10.0.2.2:4000'; pnpm --filter mobile prebuild
cd apps/mobile/android; ./gradlew installRelease
cd ../../..; pnpm --filter mobile test:e2e
```

Test-only switch: `THROTTLE_DISABLED=true` turns off rate limiting so suites can log in many times; it is ignored when `NODE_ENV=production`.

Extra API checks (need a seeded database and `pnpm --filter api build`):

```bash
MONGODB_URI=mongodb://localhost:27017/otd_test pnpm --filter api test:backup
PROD_MONGODB_URI=mongodb://localtest.me:27017/otd_test pnpm --filter api test:prod-smoke   # any host name except localhost/127.0.0.1
```

Cross-browser locally: `PW_ALL_BROWSERS=1 pnpm --filter web exec playwright test --project=firefox --project=webkit --project=mobile-safari` (after `playwright install firefox webkit`).

## Deploying

`.github/workflows/deploy.yml` runs after CI has passed on `main`: API first, then the website, then `scripts/ci/smoke.mjs` against the live site (database up, catalogue, both languages, sitemap, private pages refused). It does nothing until these are set in the repository's *Settings → Secrets and variables → Actions*:

| Name | Kind | Value |
|---|---|---|
| `DEPLOY_ENABLED` | variable | `true` |
| `PROD_API_URL`, `PROD_WEB_URL` | variable | The live addresses, without a slash at the end |
| `API_DEPLOY_HOOK_URL` | secret | Deploy hook of the API's host (Render). Leave it out if the host deploys `main` by itself (Railway) |
| `WEB_DEPLOY_HOOK_URL` | secret | Deploy hook of the Vercel project. Turn off Vercel's own automatic deployments then, or the site is built twice |

## Releasing the mobile app

`.github/workflows/release-mobile.yml` builds a signed Android app (an `.aab` for the Play Store, an `.apk` to install directly). Run it by hand under *Actions*, or push a tag such as `mobile-v1.0.0`. The version is in `apps/mobile/app.config.ts`; the build number counts up by itself.

| Name | Kind | Value |
|---|---|---|
| `MOBILE_API_URL`, `MOBILE_WEB_URL` | variable | The live https addresses, built into the app |
| `MOBILE_UPLOADS_URL` | variable | Only if the website uses `NEXT_PUBLIC_UPLOADS_URL`: the same value |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | secret | The signing key |
| `EXPO_TOKEN` (secret), `EAS_PROJECT_ID` (variable) | | iPhone only: an Expo account linked to an Apple developer account |

Create the signing key once and keep a copy somewhere safe, never in the repository:

```bash
keytool -genkeypair -v -keystore otd.keystore -alias otd -keyalg RSA -keysize 2048 -validity 10000
```
