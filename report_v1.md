# RMDU Mobiles: V1 Status Report

**Date:** 2026-12-16  
**Branch:** `main` @ `9542b80`, plus uncommitted changes (see §2.4)  
**Scope:** the whole repository (database, FastAPI backend, React frontend, admin console, CI) and the live Supabase project, checked against the V1 goal below.

---

## Update log

### 2026-12-16: Phase 1 (data) + Phase 2 (storefront bugs) done

| Item | Status now | What changed |
|---|---|---|
| Live DB: categories + scoring rules | ✅ | 5 categories and 5 rules created **through the admin API** (audited). `/categories` → 5; `POST /recommendations` 500 → **200** |
| Live DB: migrations 08, 09, 11, 12 | ❌ still open | Need the DB password: set the real `DATABASE_URL` in `.env` and run `scripts/apply_sql.py`, or paste the files into the Supabase SQL Editor |
| F-1 / F-1b / S-2 quiz | ✅ | `AiMatchmakerModal.jsx` rewritten: no mock data, no local scoring; sends only filters the engine enforces (5G, NFC, RAM); shows the real `match_score`, `reason`, penalties and 2 alternatives; loading, error and no-match states; the 6 official budget bands |
| F-2 category page ignores admin rank | ✅ | The catalogue uses `GET /site/categories/{slug}` (manual rank) when no other filter is set |
| F-3 admin-added phones missing from tabs | ✅ | Tabs come from `GET /categories`; filters use `GET /devices?category=` (joins `device_categories`), not `extra.category_slugs` |
| F-4 100-phone cap | ✅ | Server-side paging, filtering and sort (`category`, `brand`, `q`, `min_price`, `max_price`, `sort`, `page`) |
| New: pager "Next" was always disabled | ✅ | The pager now gets the server's `meta` (`total_pages`, `has_next`) |
| F-5 icon shown as text | ✅ | `CategoryIcon` renders the DB `icon` name (banknote, gamepad, camera, battery, crown, …) and only guesses as a fallback |
| F-6 nav fallback with fake slugs | ✅ | Removed |
| F-7 / S-1 mock-data fallback | ✅ | Removed from `lib/api.js`; errors show the error state. Production build logs an error if `VITE_API_BASE_URL` is missing |
| S-3 hardcoded category tabs | ✅ | From `GET /categories` (name, colour, icon, `device_count`) |
| S-5 fake spec values | ✅ | `—` instead of `AMOLED` / `5000mAh` / `50MP` |
| S-6 "105 SMARTPHONES" | ✅ | Live count from `meta.total` |
| Brand filter | ✅ | From `GET /brands` (was derived from the first 100 phones) |
| §8.11 error boundary | ✅ | `components/ErrorBoundary.jsx` wraps the page, overlays, advisor and admin |
| F-8 tests tied to a local DB | ✅ | `tests/test_dynamic_smartphones.py` uses a temporary DB per test and builds its data through the admin API (create → list → category filter → ranked page → deactivate → delete) |
| F-9 lint errors | ✅ | Unused imports removed |
| CI gates | ✅ | `pytest` **148 passed**, `ruff` clean, `npm run build` passes |
| `mockData.js`, `FilterBar.jsx`, `scripts/sync_mock_data.py`, `scripts/clean_mock_data.py` | 🟡 | No longer used by anything; still to be deleted |
| **New finding, UI-1:** Tailwind classes without Tailwind | ✅ | `AiMatchmakerModal`, `ComparisonDrawer` and `ComparisonModal` used Tailwind utility classes, but Tailwind was never installed, so these overlays rendered unstyled. Added `tailwindcss@3.4` + `postcss` + `autoprefixer`, `tailwind.config.js` (preflight **off**), `postcss.config.js` and `src/styles/tailwind.css`, imported before `global.css`. Collision check: only `sr-only`, `text-center`, `text-left` overlap with site CSS, with identical meaning. Build passes (CSS 74 → 90 kB). Not yet checked visually in a browser |

Mock files deleted: `mockData.js`, `FilterBar.jsx`, `sync_mock_data.py`, `clean_mock_data.py`.

### 2026-12-16: Phase 3 (no static content) done in code

| Item | Status | What changed |
|---|---|---|
| One source for site content | ✅ | New `backend/services/site_defaults.py` holds every default (12 keys: `site, media, hero, problem, collection, trust, offers, nav, footer, budget_tiers, priorities, advisor`). `/site/settings` merges stored rows over it (objects by field, lists whole, wrong-type rows ignored) |
| S-4 budget tiers defined 3× | ✅ | One `budget_tiers` setting used by the catalogue filter, the quiz and the advisor |
| S-7 / S-12 nav and sidebar links, contact email | ✅ | `nav` setting (`links`, `drawer_note`); "105 Models" link removed |
| S-9 / S-10 / S-11 Problem, Trust, Offers sections | ✅ | `problem`, `trust` (cards with icon names), `offers` (null `cta.href` = disabled button) |
| S-13 hero / SEO fallback strings | ✅ | Removed from `Home.jsx` and `head.js`; `site` + `hero` settings |
| S-14 footer cards, links, fake social links | ✅ | `footer` setting; social profiles render only when a real URL is stored |
| S-18 advisor categories hardcoded | ✅ | Advisor chips and labels from `priorities` + `budget_tiers` (the 5 engine priority keys stay in code: they are logic, enforced by a DB CHECK) |
| S-20 background videos bundled | ✅ | `media` setting (URLs); files stay in `public/media` as the default targets |
| S-16 sort options | ⚪ kept in code | Sort keys are the API contract and labels are interface words (allowed by the rules in `CLAUDE.md`) |
| Seeding | 🟡 | `python scripts/seed_site_settings.py` creates the 12 rows for the admin. **Needs migration 09 first** |
| Tests | ✅ | `tests/test_site_content.py` (defaults, merge rules, advisor chips). `pytest` **156 passed**, `ruff` clean, build passes |
| Build rules for the future | ✅ | `CLAUDE.md` at the repo root: what may be hardcoded, data flow, recipes, backend, frontend and security rules, checks |

### 2026-12-16: Phase 4 (security) done in code

| Item | Status | What changed |
|---|---|---|
| SEC-1 made-up admin user | ✅ | `db.get_auth_user` no longer returns a fake `admin@rmdu.in` user when Supabase is offline, the anon key is missing, or GoTrue errors. It raises, and `core/deps.py` answers **503 `auth_unavailable`** (outage) or 401 (bad token). Duplicate unreachable `return` removed |
| SEC-1 SQLite fallback in production | ✅ | New `LOCAL_FALLBACK` setting: on in development, **off in production**. `db = SupabaseGateway(fallback=settings.local_fallback_enabled)`. Production refuses to start if it is forced on |
| SEC-2 default admin passwords | ✅ | `ADMIN_OPERATORS` default is now empty. `Settings.check_secrets()` rejects secrets under 16 characters or in `KNOWN_WEAK_SECRETS` (every value that was ever published here). **Production refuses to start**; development logs a `SECURITY:` warning per problem (no values printed) |
| SEC-3 key in the API docs | ✅ | Removed from the OpenAPI description. Also removed from `.env.example`, `backend/.env.example`, `PROJECT_REPORT.md`, `instruction/state of agent/tasks.json` and `scripts/verify_system_e2e.py` (now reads credentials from `.env`) |
| SEC-4 scripts that delete live data | ✅ | New `scripts/_danger.py`. `wipe_all_data.py` and `test_supabase_delete.py` now need `--confirm <supabase-project-id>` and never run with `APP_ENV=production` |
| SEC-6 `ALLOWED_HOSTS=*` | 🟡 | Production now logs a `SECURITY:` warning; set the real domains on Vercel (Phase 7) |
| **Key rotation** | ❌ **user action** | The live `.env` uses the published `ADMIN_API_KEY` and the 3 default operator passwords. They are in git history, so they must be **replaced** (see the steps given in chat / `.env.example`). Until then the dev server prints 5 `SECURITY:` warnings and production would refuse to start |
| Tests | ✅ | `tests/test_security_hardening.py` (16 tests). `pytest` **171 passed**, `ruff` clean |

### 2026-12-16: Phase 5 (admin data tools) done in code

| Item | Status | What changed |
|---|---|---|
| Media upload backend + migration | ✅ | `services/media_service.py`, `POST /admin/media/upload-url` (one-time signed Supabase Storage URLs for `device-image`, `brand-logo`, `site-image`, `site-video`), `db.storage()` in `core/db.py`, `database/13_media_storage_bucket.sql` (+ rollback) |
| Bulk import backend | ✅ | `services/device_import.py`, `GET /admin/import/devices/template`, `POST /admin/import/devices` (dry-run default, drafts unless `publish=true`), `routers/admin_tools.py`, schemas in `schemas/admin.py` |
| Admin upload UI | ✅ | `admin/MediaUpload.jsx`, `uploadMedia` in `admin/api.js`; wired into `DeviceEditor.jsx` (`image_url` + `gallery_urls`), `SiteContent.jsx` (`site-video` + `site-image` with copyable URL), and `Brands.jsx` (`logo_url`) |
| Admin bulk import UI | ✅ | `admin/sections/Import.jsx` registered in `AdminApp.jsx` (`downloadAdminFile`, CSV check/dry-run table, "Publish immediately" toggle, import with links to `/admin/products/<id>`, `refreshStats()`) |
| Admin console cleanups | ✅ | Removed password-hint placeholders from `AdminApp.jsx` login gate; switched API Docs link to `API_DOCS_URL` |
| Tests & CI gates | ✅ | `tests/test_admin_tools.py` (16 tests). `pytest` **187 passed**, `ruff` clean, `npm run build` passes |

### 2026-12-16: Phase 6 (CI green) + Phase 7 Vercel prep & code debt

| Item | Status | What changed |
|---|---|---|
| Phase 6 commits & CI | ✅ | 6 logical commits on `main`, obsolete ad-hoc scripts removed, GitHub Actions CI green (`ruff`, `pytest`, `vite build`) |
| Vercel deployment config | ✅ | Added `frontend/vercel.json` (SPA rewrite + `/assets`/`/media` cache headers), `backend/vercel.json`, `backend/api/index.py` (tested against `main.app`), and production `VITE_API_BASE_URL` console guard in `admin/api.js` |
| Serverless proxy IP hardening | ✅ | `core/security.py` `client_ip()` now supports `TRUSTED_PROXIES=*` (including `scope["client"] = None`), `x-vercel-forwarded-for`, and `x-real-ip` fallback |
| `services/device_service.py` | ✅ | Extracted `create_device`, `update_device`, `deactivate_device`, and category-rank helpers from `routers/admin.py`; `routers/admin_tools.py` now calls `device_service.create_device` |
| Category icon & colour pickers | ✅ | `admin/sections/Categories.jsx` now renders a Lucide icon picker (`lib/icons.js`) and `<input type="color">` swatch synced with hex input |
| Storefront accounts, reviews, compare & retail cards | ✅ | Added `lib/useAuth.js` + bearer auth in `lib/api.js`, `/account` (`AccountPage.jsx`), device reviews & price alerts (`DevicePage.jsx`), server compare (`ComparisonModal.jsx` + `/compare/<id>` `ComparePage.jsx`), `/card/<code>` (`CardPage.jsx`), and form editors in `SiteContent.jsx` (`hero`, `trust`, `footer`, `budget_tiers`) |
| Browser E2E + SQLite parity & overlay fixes | ✅ | Verified desktop (1280×800) & mobile (375×812) routes + Tailwind overlays in headless Edge; fixed `AdvisorLauncher` / `ComparisonDrawer` bottom-right overlap, `recommendation_rules` SQLite upsert constraint, `comparison_sessions.device_ids` JSON decoding, and `fn_increment_card_view` SQLite RPC |
| Tests & checks | ✅ | `pytest` **190 passed**, `ruff` clean, `npm run build` passes |

Still open (user/dashboard actions): rotate `.env` secrets (`0.1`); apply live Supabase migrations `08`, `09`, `11`, `12`, `13` (`0.2`) and run `seed_site_settings.py` (`0.3`); live upload/import check (`1.7`); create & configure the two Vercel projects (`3.1`–`3.6`) and run V1 acceptance (`4.1`–`4.8`).

---

## 0. The V1 goal (what "done" means)

> **An operator adds or edits a phone (or a category, brand or any site content) in the admin panel GUI → the FastAPI backend validates it and stores it in Supabase → the public website fetches it from the backend and shows it. Nothing the visitor sees is hardcoded; every piece of content comes from the database. The whole system is deployed on Vercel and works end to end.**

Every item in this report is judged against that sentence.

### Status legend

| Mark | Meaning |
|---|---|
| ✅ **Complete** | Built, wired end to end, and verified |
| 🟡 **Partial** | Built, but broken, static in places, or not wired everywhere |
| ❌ **Not done** | Missing entirely; §8 says how to build it |

---

## 1. Executive summary

| Area | Status | Score | One-line verdict |
|---|---|---|---|
| Database schema (SQL files) | ✅ | 95% | 12 well-built migrations, each with a rollback |
| **Live Supabase database** | ❌ | **35%** | **Every table is empty, and migrations 08, 09, 11 and 12 are not applied** |
| FastAPI backend | ✅ | 90% | About 90 endpoints; the admin write path is solid |
| Admin panel (GUI) | 🟡 | 80% | Every call is wired to the backend. Site Content is blocked by migration 09; no image upload; no bulk import |
| Public website (React) | 🟡 | 65% | Mostly API-driven, but has 6 real bugs, mock-data fallbacks and hardcoded content |
| "Zero static content" rule | 🟡 | 60% | 15+ places still hardcode content (§5) |
| User accounts / reviews / compare saving | ❌ | 10% | Backend exists; no frontend |
| Tests / lint / CI | 🟡 | 85% | Build passes; 2 tests fail; 3 lint errors. **CI is red** |
| Security | 🟡 | 60% | 3 serious issues (§7) |
| **Vercel deployment** | ❌ | **0%** | No `vercel.json`, no backend entry config, serverless blockers (§9) |
| **Overall V1** | 🟡 | **≈ 60%** | The code path for V1 exists. The live data plane and deployment don't. |

**The three things blocking V1 right now:**

1. **Supabase is empty and half-migrated.** There are no categories and no scoring rules, so the admin can't assign a phone to a category, and `/recommendations` returns **HTTP 500**.
2. **The storefront doesn't fully respect what the admin saves.** Category pages ignore admin ranking. Phones added in admin never appear under category tabs. The quiz crashes the page.
3. **Nothing is deployable to Vercel yet.**

---

## 2. How this was verified

Everything below was checked on 2026-12-16, not taken from earlier docs.

### 2.1 Commands that were run

| Check | Result |
|---|---|
| `npm run build` (frontend) | ✅ passes. JS 379 kB (127 kB gzip), CSS 74 kB; admin and advisor are lazy-loaded chunks |
| `python -m pytest` (backend, offline) | 🟡 **2 failures** in `tests/test_dynamic_smartphones.py`; they expect ≥ 60 seeded phones and get 0 |
| `python -m ruff check .` | 🟡 **3 errors** (unused imports in `scripts/wipe_all_data.py` and `scripts/restore_structure_only.py`) |
| Read-only REST probe of live Supabase | ❌ all tables have 0 rows; 4 migrations missing (§2.2) |
| Backend started locally against live Supabase; storefront endpoints called with GET | Results in §2.3 |
| Admin GET endpoints called with the admin key | Results in §2.3 |
| Every frontend API call matched against backend routes | Admin: 48/48 match. Storefront: 9/9 match (§10) |

No write was sent to Supabase during this audit.

### 2.2 Live Supabase: what is actually there

**Row counts:** `brands 0, categories 0, devices 0, device_specs 0, device_scores 0, device_categories 0, recommendation_rules 0, users 0, reviews 0, audit_log 0` … **every table is 0.**

**Migration status** (checked through the REST API's OpenAPI listing):

| Migration | Applied? | What breaks without it |
|---|---|---|
| 01 schema | ✅ (tables exist, but the seed rows were deleted) | — |
| 02 Google OAuth sync | ✅ probably (`users` exists) | — |
| 03 normalization / indexes | ✅ probably | — |
| 04 RLS + FK indexes | ✅ probably (`rls_auto_enable` exists) | — |
| 05 seed phones | data wiped | — (optional) |
| 06 rank trigger fix | ✅ probably | — |
| 07 concurrency / idempotency | ✅ `resource_holds`, `idempotency_requests`, `fn_claim_slot`, `fn_rerank_device` exist | — |
| **08 atomic counters / votes / dense ranks** | ❌ `review_votes`, `fn_vote_review_helpful`, `fn_rerank_category_batch`, `fn_remove_category_member` missing | Category reorder and member removal in admin, review "helpful" votes, card view counter |
| **09 storefront copy + site_settings** | ❌ `site_settings` missing | **Admin → Site Content returns 503 `migration_required`.** Homepage text falls back to strings hardcoded in `backend/services/site_service.py:36-47`. Category tagline, highlights and hero-video columns are missing |
| 10 RLS hardening | unknown (only adds functions and policies; can't be seen over REST) | Run it to be safe |
| **11 aggregate RPCs + vector search** | ❌ `vw_category_device_counts`, `vw_brand_device_counts`, `fn_admin_stats`, `fn_reviews_summary`, `fn_match_device_embeddings` missing | Slower fallback counts, review summary, AI semantic search |
| **12 shared rate-limit store** | ❌ `rate_limit_counters`, `fn_rate_limit_*` missing | **Required on Vercel**: rate limiting is per-instance without it (§9) |

### 2.3 Live endpoint results (backend → live Supabase)

| Request | Result | Meaning |
|---|---|---|
| `GET /health/ready` | 200 `ready`, `database: ok` | Backend ↔ Supabase connection works ✅ |
| `GET /site/home` | 200, but `settings` came from **backend hardcoded defaults** | Migration 09 missing |
| `GET /categories`, `/brands`, `/devices` | 200 `[]` / `total: 0` | Empty database |
| `GET /site/categories/budget-killer` | **404** `category_not_found` | The frontend then shows **mock data** instead (bug F-7) |
| `POST /recommendations` (guest) | **500** `recommendation_rule_missing` | No scoring rules → quiz and advisor are broken |
| `GET /admin/stats`, `/admin/devices`, `/admin/categories`, `/admin/rules`, `/admin/reviews`, `/admin/users`, `/admin/audit-log` | 200, all empty | Admin auth and reads work ✅ |
| `GET /admin/site/settings` | **503** `migration_required` (needs 09) | Admin Site Content is unusable |

### 2.4 Uncommitted work in progress

- `backend/core/sqlite_db.py`: auto-seeding of the local SQLite fallback is disabled.
- `frontend/src/lib/mockData.js`: `DEVICES` emptied (−5,700 lines); category icons changed to names; counts set to 0.
- Untracked scripts: `wipe_all_data.py` (**deletes data in live Supabase**), `test_supabase_delete.py` (**deletes from live Supabase**), `restore_structure_only.py`, `clean_mock_data.py`, `inspect_all_dbs.py`, `inspect_table_cols.py`.
- The local SQLite file now holds 1 brand and 0 categories. A backup with 73 phones is at `backend/data/rmdu_local.db.bak`.

> ⚠️ `restore_structure_only.py` **does not work against Supabase.** It sends non-UUID ids (`samsung-uuid-0001`) into UUID columns, never checks the response status, never restores `recommendation_rules`, and sends category columns that need migration 09. Use the SQL in §11 Phase 1 instead.

---

## 3. Architecture (current)

```
┌───────────────────────────── BROWSER ──────────────────────────────┐
│  React 18 SPA (Vite)                                               │
│   ├─ Storefront: Home, /<category>, /device/<slug>, /search/<q>    │
│   │    lib/api.js  → GET/POST  {VITE_API_BASE_URL}                 │
│   │    ⚠ falls back to lib/mockData.js on any error                │
│   └─ /admin console (lazy chunk)                                   │
│        admin/api.js → X-Admin-Token / X-Admin-Key                  │
└──────────────────────────────┬─────────────────────────────────────┘
                               │ HTTPS JSON
┌──────────────────────────────▼─────────────────────────────────────┐
│  FastAPI  backend/main.py   (prefix /api/v1)                       │
│   middleware: CORS → TrustedHost → SecurityHeaders → OriginGuard   │
│               → BodySize → RequestContext → Idempotency            │
│   routers: site, devices, categories, brands, compare,             │
│            recommendations, retail, ai, me, admin*, admin_site     │
│   services: catalog, site, recommendation_engine, advisor, audit   │
│   core/db.py  SupabaseGateway (httpx → PostgREST, service key)     │
│      ⚠ on 502/503 → core/sqlite_db.py local fallback (+ fake user) │
│   core/ai_client.py → OpenAI (disabled: no key)                    │
└──────────────────────────────┬─────────────────────────────────────┘
                               │ PostgREST + GoTrue
┌──────────────────────────────▼─────────────────────────────────────┐
│  Supabase Postgres  (pgvector, pg_trgm, RLS)                       │
│  ~27 tables · triggers for dense ranks · RPCs · views              │
└────────────────────────────────────────────────────────────────────┘
```

**Hosting today:** local only (`vite` on :5100, `uvicorn` on :8000). The `_redirects` and `_headers` files are Netlify/Cloudflare format; **Vercel ignores them.**

---

## 4. The V1 flow, step by step

### Flow A: Admin adds a phone → it appears on the website

| # | Step | Where | Status | Notes |
|---|---|---|---|---|
| A1 | Operator opens `/admin`, signs in (operator + secret) | `admin/AdminApp.jsx` → `POST /admin/session` | ✅ | HMAC token, 8 h TTL, sessionStorage, brute-force lockout |
| A2 | Create the categories the phone belongs to | Admin → Categories → `POST /admin/categories` | 🟡 | Works, but **the live DB has 0 categories**, and tagline, highlights and hero video need migration 09 |
| A3 | Create or pick a brand | Admin → Brands, or inline `brand_name` on device create | ✅ | Brand is auto-created if missing |
| A4 | Fill in the phone: name, price, specs, scores, pros/cons, features, USSD, categories + rank | Admin → Products → `DeviceEditor.jsx` → `POST /admin/devices` then `PUT …/specs`, `…/scores`, `…/pros-cons`, `…/features`, `…/categories` | ✅ | Backend inserts as an **inactive draft**, fills relations, then publishes; partial failure leaves an invisible draft. Audited |
| A5 | Phone image | `image_url` text field | 🟡 | **URL only, no upload.** The operator has to host the image somewhere else |
| A6 | Scores drive the overall score and ranks | DB trigger / `fn_rerank_device` | ✅ | Dense ranks maintained in the DB |
| A7 | Reorder phones inside a category | Admin → Categories → `PUT /admin/categories/{id}/order` | 🟡 | **Needs migration 08** (`fn_rerank_category_batch`) |
| A8 | Edit homepage / site text | Admin → Site Content → `/admin/site/settings` | ❌ | **503 until migration 09**; even then, most homepage sections are hardcoded (§5) |
| A9 | Scoring weights for the quiz and advisor | Admin → Rules → `PUT /admin/rules` | 🟡 | Works, but the live DB has 0 rules, so every recommendation fails |
| A10 | Data stored in Supabase | `core/db.py` → PostgREST | ✅ | Parameterised, retried, read-only switch, audit trail |
| A11 | Homepage shows it | `GET /site/home` → `Home.jsx` | ✅ | Category tiles, featured phones, stats |
| A12 | Catalogue section shows it | `GET /devices?page_size=100` → `DynamicPhoneSection.jsx` | 🟡 | **Capped at 100 phones** (F-4); **category tabs miss admin-added phones** (F-3) |
| A13 | Category page shows it in admin order | `GET /site/categories/{slug}` → `CategoryPage.jsx` | ❌ | **The ranked list from the API is ignored** (F-2) |
| A14 | Device page shows it | `GET /devices/{slug}` → `DevicePage.jsx` | ✅ | Specs, scores, pros/cons, USSD, similar phones, review summary |
| A15 | Search finds it | `GET /devices?q=` → `SearchPage.jsx` | ✅ | Server-side search, sort and paging |
| A16 | Quiz recommends it | `POST /recommendations` → `AiMatchmakerModal.jsx` | ❌ | **Crashes the page** (F-1), plus a 500 with no rules |
| A17 | Advisor chat recommends it | `POST /ai/advisor/chat` | 🟡 | Rule-based mode works without OpenAI; needs rules in the DB |
| A18 | Edits show up without a rebuild | — | ✅ | No caching layer blocks it; the page re-fetches |

### Flow B: Admin edits or deletes → the website updates

| Action | Status | Notes |
|---|---|---|
| Edit phone fields | ✅ | `PATCH /admin/devices/{id}` with optimistic `version` check |
| Deactivate (soft delete) | ✅ | Disappears from the storefront |
| Permanent delete | ✅ | `DELETE …?permanent=true` |
| Remove a phone from a category | 🟡 | Needs migration 08 |
| Delete a category | ✅ | The page disappears; the nav updates |
| Edit a brand | ✅ | |

---

## 5. Static / hardcoded content inventory (breaks "zero static")

**Rule used:** content a visitor reads as information (names, numbers, prices, copy, lists, links, tiers, counts) must come from the DB. Layout, CSS, icons and labels for DB columns may stay in code.

| ID | File:line | What is hardcoded | Severity | How to make it dynamic |
|---|---|---|---|---|
| S-1 | `frontend/src/lib/api.js:11-50, 79-99` | **Mock-data fallback**: on any network or HTTP error, GET returns `mockData.js` content | 🔴 High | Delete `resolveMockFallback` and `mockData.js`; show `DataState` errors instead. The DB must be the only source |
| S-2 | `frontend/src/components/quiz/AiMatchmakerModal.jsx:13, 100-139` | Local "match" algorithm over mock `DEVICES` | 🔴 High | Remove; render only `POST /recommendations` results (F-1) |
| S-3 | `frontend/src/components/sections/DynamicPhoneSection.jsx:40-47` | Category tabs: names, slugs, colours | 🔴 High | Use `GET /categories` (name, slug, `color_hex`) |
| S-4 | `DynamicPhoneSection.jsx:49-57`, `AiMatchmakerModal.jsx:25-30`, `backend/services/advisor_service.py:68-75` | **Budget tiers**, defined 3 times with **different values** | 🔴 High | One `budget_tiers` source (site setting or table) exposed in `/meta` |
| S-5 | `DynamicPhoneSection.jsx:509, 512, 515` | Fake values shown when specs are missing: `AMOLED`, `5000mAh`, `50MP` | 🔴 High (wrong data) | Show `—` |
| S-6 | `frontend/src/components/SearchPage.jsx:90` | "LIVE SEARCH · **105 SMARTPHONES**" | 🟠 Med | Use `meta.total` or `/site/home` `stats.devices` |
| S-7 | `frontend/src/components/SiteNav.jsx:20-26` | Drawer links + `mailto:contact@rmdumobile.com` | 🟠 Med | `site_settings` key `nav` |
| S-8 | `SiteNav.jsx:35-41` | Fallback categories **with wrong slugs** (`flagship-killer`, `battery-monster`) | 🔴 High | Remove; show nothing while loading |
| S-9 | `frontend/src/components/Home.jsx:644-664` | "The Problem" section copy | 🟠 Med | `site_settings` key `problem` |
| S-10 | `Home.jsx:712-754` | "Why RMDU / 100% Data. 0% Bias." three trust cards | 🟠 Med | `site_settings` key `trust` |
| S-11 | `Home.jsx:756-776` | "Offers & Deals / Coming Soon" | 🟠 Med | `site_settings` key `offers` (or an `offers` table, §8) |
| S-12 | `Home.jsx:~540-561` | Sidebar menu links | 🟠 Med | Same `nav` setting as S-7 |
| S-13 | `Home.jsx:620-625, 65-73` | Hero / SEO fallback strings (used when the setting is absent) | 🟡 Low | Keep only as a last resort once 09 is seeded |
| S-14 | `frontend/src/components/home/HomeFooter.jsx:15-47` | Footer feature cards and social links (no real URLs) | 🟠 Med | `site_settings` keys `footer.features`, `footer.social` |
| S-15 | `frontend/src/components/filters/FilterBar.jsx:2` | Mock `BRANDS` (dead code, never imported) | 🟡 Low | Delete the file |
| S-16 | `frontend/src/components/SearchPage.jsx:26-32`, `FilterBar.jsx:4` | Sort options | 🟡 Low | `GET /meta` already returns `sort_options`; use it |
| S-17 | `backend/services/site_service.py:36-47` | Default site copy in the backend | 🟡 Low | Fine as a fallback once migration 09 seeds the rows |
| S-18 | `backend/services/advisor_service.py:52-83` | Advisor's 5 categories and chips are hardcoded; a **new category made in admin never appears in the advisor** | 🟠 Med | Build the chips from `categories` + `recommendation_rules.category_id` |
| S-19 | `frontend/src/components/common/CategoryIcon.jsx` | Icon is **guessed from keywords** in the slug | 🟡 Low | Map the DB `icon` value (`banknote`, `gamepad`…) to a Lucide icon; offer an icon picker in admin |
| S-20 | `Home.jsx` video imports (`bgv1-5`, `offer.mp4`) | Section background videos are bundled files | 🟡 Low | Store URLs in `site_settings` (category videos already use DB URLs) |

**Acceptable static (no change needed):** spec and score labels in `DevicePage.jsx:22-60`, `PhoneCard.jsx:18`, `ComparisonModal.jsx:6` (labels for DB columns); form-field definitions in `admin/fields.js`; CSS and layout.

---

## 6. Functional bugs (verified in code)

| ID | Severity | Where | Bug | Fix |
|---|---|---|---|---|
| **F-1** | 🔴 Critical | `quiz/AiMatchmakerModal.jsx:101-139` | The local fallback runs on every render. With `DEVICES = []`, `activeDevice` is `undefined` and `activeDevice.verdict` throws. **There is no React error boundary, so the whole page goes blank** when the quiz opens | Remove the local algorithm; show a loading state, an error state, or API results only. Add an `ErrorBoundary` in `App.jsx` |
| F-1b | 🔴 | same file, lines 81, 89-90 | `require_five_g: … \|\| true` is always true. It reads `top.score` and `top.verdict`, but the API returns `match_score` and `reason`, so the match **always shows a fake 92%** | Send real flags; use `match_score` and `reason`; map the "features" step to real request fields (`require_nfc`, `min_ram_gb`, …) or drop it |
| **F-2** | 🔴 | `CategoryPage.jsx:36, 158` | The page gets the **admin-ranked** list from `/site/categories/{slug}` and throws it away; `DynamicPhoneSection` refetches all devices and sorts by score | Render `data.devices` (already ranked); keep the tier and search filters on that list or move them to the server |
| **F-3** | 🔴 | `DynamicPhoneSection.jsx:60-67` | Category tabs filter on `extra.category_slugs`, which **only the seed script writes**. `DeviceCard` from `/devices` has no `categories` field. **Phones created in admin never appear under a category tab** | Add a `category` filter to `GET /devices` (join `device_categories`), or add `categories` to `DeviceCard` |
| **F-4** | 🟠 | `DynamicPhoneSection.jsx:113-115` | Fetches `page_size=100` (the backend max) and paginates in the browser; **phone #101+ is never shown** | Use server-side paging with `page`, `q`, `brand`, `price_min/max`, `category`, `sort` (all supported or easy to add in `routers/devices.py`) |
| F-5 | 🟠 | `CategoryPage.jsx:108` | Renders `data.icon` as text; icons are now names, so the hero shows "banknote RMDU CATEGORY…" | Use `<CategoryIcon icon={data.icon} />` |
| F-6 | 🟠 | `SiteNav.jsx:35-41` | Fallback nav links point at non-existent categories | Remove the fallback (S-8) |
| F-7 | 🟠 | `lib/api.js:94-99` | A real **404** (e.g. a deleted category) is replaced by mock data, so deleted content still shows | Fixed by removing S-1 |
| F-8 | 🟡 | `backend/tests/test_dynamic_smartphones.py:48` | Tests depend on seeded data, so CI fails on an empty DB | Have the test seed its own fixture rows through the mocked transport |
| F-9 | 🟡 | `backend/scripts/*.py` (new) | 3 ruff errors break CI; scripts hardcode `d:/rmdu mobiles/...` paths and delete live data | Fix the imports; move the destructive scripts out of the repo or guard them behind `--yes-really` |
| F-10 | 🟡 | `frontend/src/lib/supabaseClient.js` | Built, but **imported nowhere** (no login on the storefront) | Use it for §8.2, or delete it |

---

## 7. Security issues (fix before any public deploy)

| ID | Severity | Where | Issue | Fix |
|---|---|---|---|---|
| SEC-1 | 🔴 Critical | `backend/core/db.py:412-471` | When the SQLite fallback is active (Supabase blips once) or the publishable key is missing, **any bearer token is accepted as a made-up `admin@rmdu.in` user**. Also contains an unreachable duplicate `return` | Never fabricate a user: raise 503 instead. Add a setting `LOCAL_FALLBACK=false` and build `db = SupabaseGateway(fallback=settings.local_fallback)`, **false in production** |
| SEC-2 | 🔴 | `backend/core/config.py:75` | Default admin operators `rmdu:rmdu,admin:rmdu2026,meet:meet2026` are committed; if `ADMIN_OPERATORS` is unset, these work in production | Default to `""`; refuse to start in production with weak secrets (< 16 chars) |
| SEC-3 | 🔴 | `backend/main.py:421` | The OpenAPI description prints a shared admin key string | Remove the value from the description; rotate `ADMIN_API_KEY` if it was ever that string |
| SEC-4 | 🟠 | `backend/scripts/wipe_all_data.py`, `test_supabase_delete.py` | Scripts that delete live data sit next to normal tooling | Delete them or require an explicit confirmation flag and a non-production check |
| SEC-5 | 🟠 | root folder | Google `client_secret_*.json` and `.env` sit in the repo folder (gitignored ✅) | Keep them out of git (already ignored). Never upload them to Vercel; use env vars |
| SEC-6 | 🟡 | `config.py` `allowed_hosts="*"`, `trusted_proxies=""` | Fine locally | Set `ALLOWED_HOSTS` and the proxy handling for Vercel (§9) |

---

## 8. Not built yet: what's missing and how to build it

### 8.1 Image and video upload in admin ❌ (needed for a real "add phone from GUI")
**Now:** the operator pastes an `image_url`.  
**Build:**
1. Supabase → Storage → create a public bucket `media` (folders `devices/`, `categories/`, `brands/`).
2. Backend: `POST /admin/uploads/sign` (admin-only) calls Supabase Storage `POST /storage/v1/object/upload/sign/media/<path>` with the service key and returns a **signed upload URL** plus the final public URL. Signed URLs let the browser upload directly, which avoids Vercel's ~4.5 MB request-body limit.
3. Frontend `DeviceEditor.jsx` / `Categories.jsx` / `Brands.jsx`: add `<input type="file">` → get the signed URL → `PUT` the file → put the public URL into `image_url`, `gallery_urls`, `hero_video_url` or `logo_url`.
4. Validate type and size server-side when signing (image ≤ 5 MB; video ≤ 50 MB).

### 8.2 Bulk import (105 phones) ❌
**Now:** the source data sits in `best-smartphones-india-105.md` and `rmdu-105-smartphones-full-details.md`; entering 105 phones by hand in the GUI isn't practical.  
**Build:** `POST /admin/devices/import` accepting JSON or CSV (an array of `DeviceCreate`) with a `dry_run` flag. It reuses `create_device` per row and returns per-row results. Add an "Import" button in Admin → Products with a preview table. Optionally ship `scripts/import_105.py` that parses the markdown into that JSON.

### 8.3 All homepage, nav and footer content in the DB ❌
1. Apply migration 09 (creates and seeds `site_settings`).
2. Add rows (JSON values): `nav`, `problem`, `trust`, `offers`, `footer.features`, `footer.social`, `budget_tiers`, `section_videos`.
3. Return them from `GET /site/home` (it already returns `settings`) and `GET /meta`.
4. Replace each hardcoded block from §5 with the setting. Admin → Site Content can edit any key already, once 09 exists.

### 8.4 Single source of budget tiers ❌
Add a `budget_tiers` site setting `[{id,label,min,max}]`, served by `/meta`. Use it in `DynamicPhoneSection`, the quiz, and `advisor_service.py` (replacing `BUDGET_CHIPS`). Optionally add an admin editor.

### 8.5 Server-side catalogue filtering 🟡
Extend `GET /devices` with `category=<slug>` (inner join `device_categories`), `price_min`, `price_max` and `brand`, and return `categories` on `DeviceCard`. Then `DynamicPhoneSection` sends filters to the server and pages properly (fixes F-3 and F-4).

### 8.6 Categories drive the advisor and quiz ❌
`recommendation_rules` has a `category_id` column. Link each category to its rule in Admin → Rules. The quiz and advisor then list categories from `/categories` and pick the linked rule, so a new category works everywhere with no code change.

### 8.7 Storefront user accounts ❌ (backend ✅)
The backend `/me/*` exists (profile, history, price alerts, reviews). Build:
1. Login/Signup UI with Supabase Auth (Google OAuth is configured; migration 02 syncs users) using `lib/supabaseClient.js`.
2. Send `Authorization: Bearer <access_token>` from `lib/api.js` when signed in.
3. Pages: `/account` (profile, budget, priority), price alerts, my reviews.

### 8.8 Reviews on the device page 🟡
The backend has list, create, edit, delete and helpful-vote endpoints. Build a review list (paged) and a write form (signed-in users) on `DevicePage.jsx`. Helpful votes need migration 08.

### 8.9 Server-side compare ❌
The frontend compares in the browser only (pins in `localStorage`). To make it shareable, call `POST /compare`, which returns a scoreboard and a session id, and add a `/compare/<id>` route that uses `GET /compare/{id}`.

### 8.10 Other backend features with no UI ❌
| Feature | Backend | Frontend to build |
|---|---|---|
| Shopkeeper retail cards | `/retail/*` | `/card/<code>` lookup page + admin card generator with QR code |
| Typeahead | `/devices/suggest` | Dropdown in the nav search |
| Brand pages | `/brands/{id}/devices` | `/brand/<slug>` route |
| AI semantic search | `/ai/query` | Needs `OPENAI_API_KEY` + migration 11 + embeddings rebuild |
| Admin: users, price-alert scan, embeddings rebuild | `/admin/users`, `/admin/price-alerts/scan`, `/admin/embeddings/rebuild` | Buttons and sections in the console |
| Offers & deals | nothing | `offers` table (device_id, store, price, url, valid_until) + admin CRUD + Home section |

### 8.11 Error boundary ❌
Add `ErrorBoundary` around `renderPublicView()` and the advisor in `App.jsx` so one broken component can't blank the site.

---

## 9. Vercel deployment: what is needed

**Current status: ❌ not deployable.** There is no `vercel.json`, the SPA fallback is in Netlify format, and the backend has serverless blockers.

### 9.1 Recommended layout: two Vercel projects from the same repo

| Project | Root directory | Framework | URL example |
|---|---|---|---|
| `rmdu-web` | `frontend` | Vite | `https://rmdu.vercel.app` (or a custom domain) |
| `rmdu-api` | `backend` | FastAPI (Python) | `https://rmdu-api.vercel.app` |

### 9.2 Frontend project (`frontend/vercel.json`, new file)
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/media/(.*)",  "headers": [{ "key": "Cache-Control", "value": "public, max-age=86400" }] }
  ]
}
```
Vercel serves real files before rewrites, so `/assets`, `/media`, `robots.txt` and `sitemap.xml` keep working. `_redirects` and `_headers` can stay for other hosts.

**Build settings:** Install `npm ci`, Build `npm run build`, Output `dist`, Node 20.

**Environment variables (Production + Preview):**
| Name | Value |
|---|---|
| `VITE_API_BASE_URL` | `https://rmdu-api.vercel.app/api/v1` **(required; without it the build silently points at `127.0.0.1`)** |
| `VITE_SITE_URL` | `https://<your-domain>` (canonical URLs, sitemap) |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | only when §8.7 login is built |

**Code change:** in `lib/api.js` and `admin/api.js`, fail loudly (or warn in the console) when `VITE_API_BASE_URL` is missing in a production build, instead of defaulting to localhost.

**Media:** about 60 MB of MP4s in `public/media` (largest: `offer.mp4` 16 MB) deploy fine but use a lot of bandwidth. Move them to Supabase Storage (§8.1) when convenient.

### 9.3 Backend project (`backend/`)
1. **Entry point:** Vercel's Python runtime can serve an ASGI `app`. Either rely on FastAPI zero-config detection (`main.py` exporting `app` at the project root), or add `backend/api/index.py`:
   ```python
   from main import app  # noqa: F401
   ```
   and `backend/vercel.json`:
   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/api/index" }] }
   ```
   Check against the current Vercel Python/FastAPI docs at deploy time.
2. **Dependencies:** `backend/requirements.txt` (not `-dev`) is what Vercel installs. Make sure `python-dotenv` is not needed at runtime (env vars come from Vercel).
3. **Serverless blockers to fix:**
   | Blocker | Why | Fix |
   |---|---|---|
   | SQLite fallback (`core/sqlite_db.py`) | Vercel's filesystem is read-only; the fallback would crash and, worse, trigger SEC-1 | Add `LOCAL_FALLBACK` setting, `false` on Vercel |
   | In-memory rate limits, admin lockout, idempotency cache | Every serverless instance has its own memory, so limits don't hold | Apply **migration 12** and set `RATE_LIMIT_STORE=postgres` |
   | Client IP behind Vercel's proxy | Rate limit keys and the admin IP allowlist use the client IP | Read `x-forwarded-for` / `x-real-ip` from Vercel; set `TRUSTED_PROXIES` accordingly and test that the logged `ip=` is the real client |
   | Cold starts | First request after idle is slow | Acceptable for V1; keep imports light |
   | Function timeout | Advisor LLM call (8 s) + DB | Fine on default limits; raise `maxDuration` if AI is enabled |
4. **Environment variables:**
   | Name | Value |
   |---|---|
   | `APP_ENV` | `production` (turns docs off, enforces checks) |
   | `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY` | from Supabase → Settings → API |
   | `CORS_ORIGINS` | `https://rmdu.vercel.app,https://<custom-domain>` (no `*`) |
   | `ALLOWED_HOSTS` | `rmdu-api.vercel.app,<api custom domain>` |
   | `ADMIN_OPERATORS` | `name:<long-random-secret>,…` (**not** the defaults) |
   | `ADMIN_SIGNING_KEY` | 32+ random chars |
   | `ADMIN_API_KEY` | 32+ random chars (break-glass) or empty |
   | `RATE_LIMIT_STORE` | `postgres` |
   | `LOCAL_FALLBACK` | `false` (new setting) |
   | `OPENAI_API_KEY` | optional (AI features) |
   | `ENABLE_DOCS` | `false` (or `true` temporarily) |
5. **Smoke test after deploy:** `GET https://rmdu-api.vercel.app/api/v1/health/ready` → `200 ready`; then run §12.

### 9.4 Release mechanics
- Vercel builds from git: **commit and push** first (the current work is uncommitted).
- CI must be green (fix F-8, F-9), so a broken build never reaches production.
- `npm run sitemap` needs the live API; run it after the API deploy, or as a post-deploy job.

---

## 10. Frontend ↔ backend wiring map

### Storefront (all routes exist ✅)
| Frontend | Call | Backend | Status |
|---|---|---|---|
| `Home.jsx:55` | `GET /site/home` | `routers/site.py` | ✅ |
| `CategoryPage.jsx:36` | `GET /site/categories/{slug}` | `routers/site.py` | 🟡 result ignored (F-2) |
| `DevicePage.jsx:144,153` | `GET /devices/{id}`, `/devices/{id}/similar` | `routers/devices.py` | ✅ |
| `SearchPage.jsx:49` | `GET /devices?q&sort&page` | `routers/devices.py` | ✅ |
| `DynamicPhoneSection.jsx:113` | `GET /devices?page_size=100` | `routers/devices.py` | 🟡 F-3, F-4 |
| `SiteNav.jsx:34`, `HomeFooter.jsx:55` | `GET /categories` | `routers/categories.py` | ✅ (bad fallback) |
| `AiMatchmakerModal.jsx:77` | `POST /recommendations` | `routers/recommendations.py` | ❌ F-1 |
| `useAdvisorChat.js:106` | `POST /ai/advisor/chat` | `routers/ai.py` | ✅ |

### Admin console: 48/48 calls map to real routes ✅
Stats, audit log, brands (CRUD), categories (CRUD, order, members), devices (CRUD, specs, scores, pros-cons, features, categories, permanent delete), USSD codes (CRUD), reviews (moderate, delete), rules (upsert), site settings (CRUD, **503 until migration 09**), session sign-in and verify.

### Backend endpoints with no frontend yet
`/compare*`, `/me/*`, `/retail/*`, `/ai/query`, `/ai/chat/sessions*`, `/devices/suggest`, `/devices/featured`, `/devices/{id}/reviews` (list/write/vote), `/brands/{id}`, `/brands/{id}/devices`, `/categories/{id}/meta`, `/admin/users`, `/admin/price-alerts/scan`, `/admin/embeddings/*`.

---

## 11. Action plan: from today to V1 deployed

Each phase ends in a verifiable state. Do them in order.

### Phase 1: Make the live database usable (≈ 1 hour, no code)
1. Supabase → **SQL Editor**: run in order **`08_atomic_counters_votes_and_dense_ranks.sql`**, **`09_storefront_copy_and_site_settings.sql`**, **`10_rls_hardening.sql`**, **`11_aggregate_rpcs_and_vector_search.sql`**, **`12_shared_rate_limit_store.sql`**. (`DATABASE_URL` in `.env` is a placeholder, so `scripts/apply_sql.py` can't be used until the real connection string is set.)
2. Re-seed the structure that the wipe removed (rules + 5 categories; from `01_mobilemart_schema.sql`, with icon names instead of emojis):
   ```sql
   INSERT INTO recommendation_rules
     (priority, weight_perf, weight_camera, weight_battery, weight_display, weight_value, weight_build, weight_software)
   VALUES
     ('gaming',0.40,0.10,0.20,0.15,0.05,0.05,0.05),
     ('camera',0.15,0.40,0.15,0.15,0.05,0.05,0.05),
     ('battery',0.15,0.10,0.45,0.10,0.10,0.05,0.05),
     ('value',0.20,0.15,0.20,0.15,0.20,0.05,0.05),
     ('all-rounder',0.25,0.20,0.20,0.15,0.10,0.05,0.05)
   ON CONFLICT (priority) DO NOTHING;

   INSERT INTO categories (name, slug, description, icon, color_hex, display_order) VALUES
     ('Budget Killer','budget-killer','Best value picks under tight budgets with balanced real-world performance.','banknote','#22C55E',1),
     ('Gaming Guru','gaming-guru','High FPS, thermal control, and low-latency touch for competitive play.','gamepad','#8B5CF6',2),
     ('Camera Champ','camera-champ','Balanced photography systems with true-to-life color and dynamic range.','camera','#EC4899',3),
     ('Battery Boss','battery-boss','Endurance-focused devices made for heavy users and all-day confidence.','battery','#F59E0B',4),
     ('G.O.A.T','goat','Flagship-grade excellence with no compromise across performance, camera, and build.','crown','#EF4444',5)
   ON CONFLICT (slug) DO NOTHING;
   ```
   (Or create both through the admin GUI: Admin → Categories and Admin → Rules.)
3. **Verify:** `GET /api/v1/categories` returns 5; `POST /api/v1/recommendations` returns 200; Admin → Site Content loads.

### Phase 2: Fix the bugs that break the V1 flow (≈ 1–2 days)
F-1, F-1b, F-2, F-3, F-4, F-5, F-6, F-7 (§6) + the error boundary (§8.11) + server-side filters (§8.5).  
**Verify:** add a phone in admin with category "Gaming Guru" at rank 1 → it appears first on `/gaming-guru`, under the Gaming Guru tab on Home, in search, and as a quiz result.

### Phase 3: Remove every static content block (≈ 1–2 days)
S-1 → S-20 (§5), using §8.3, §8.4 and §8.6. Delete `mockData.js` and `FilterBar.jsx`.  
**Verify:** `grep -r "mockData" frontend/src` returns nothing. Change every text on the homepage from Admin → Site Content and see it change on the site.

### Phase 4: Security (≈ half a day)
SEC-1 → SEC-4 (§7). Add the `LOCAL_FALLBACK` setting. Rotate the admin secrets.

### Phase 5: Make it easy to enter real data (≈ 2–3 days)
Image upload (§8.1) and bulk import (§8.2). Import the 105 phones.

### Phase 6: Green CI and commit (≈ 2 hours)
Fix F-8 and F-9; update the README (stale file list, `asyncpg` contradiction); commit the work; push; CI green.

### Phase 7: Deploy to Vercel (≈ half a day)
§9: the two projects, `vercel.json` files, env vars, migration 12 + `RATE_LIMIT_STORE=postgres`, CORS / hosts, smoke test.

### Phase 8 (after V1): finish features
User accounts (§8.7), reviews UI (§8.8), shareable compare (§8.9), retail cards, typeahead, brand pages, AI search with OpenAI, offers.

---

## 12. V1 acceptance checklist (run on the deployed site)

- [ ] `GET <api>/api/v1/health/ready` → 200 `ready`
- [ ] Admin login works with a named operator; wrong secret → error; 10 wrong tries → lockout
- [ ] Create a category in admin → it appears in the nav, Home tiles, the catalogue tabs and the advisor chips, and `/<slug>` works
- [ ] Create a brand in admin → it appears in the catalogue brand filter
- [ ] Upload an image and add a phone with specs, scores, pros/cons and 2 categories → it appears on Home, in both category pages **in the admin-set rank**, in search, and on `/device/<slug>` with every value matching admin
- [ ] Edit its price → the new price shows everywhere after reload
- [ ] Reorder phones in a category → the category page order changes
- [ ] Deactivate the phone → it disappears from every public page; `/device/<slug>` → not found
- [ ] Edit hero, problem, trust, offers, nav and footer text in Site Content → it changes on the site
- [ ] Change rule weights → quiz and advisor results change
- [ ] Quiz returns a real phone and a real match % from the API
- [ ] Stop the backend → the site shows clear error states, **never mock phones**
- [ ] `grep -rn "mockData\|105 SMARTPHONES\|5000mAh'" frontend/src` → no matches
- [ ] Every admin action appears in Admin → Audit with the operator's name
- [ ] CI green on `main`

---

## 13. Reference

### 13.1 Repository map
```
backend/      FastAPI app: main.py, core/ (config, db gateway, sqlite fallback, auth, security,
              rate limit, middleware), routers/ (13), services/ (catalog, site, recommendation,
              advisor, compare, vector search, audit), schemas/, prompts/, tests/ (offline, mocked),
              scripts/ (migrations runner, seeders, QA and audit tools, + new wipe scripts)
frontend/     React 18 + Vite: src/components (storefront), src/admin (console), src/lib (api,
              router, head/SEO, compare, advisor hook, mockData), src/styles, public/media (videos)
database/     01–12 migrations + rollbacks/, implement.md, API reference, DB engineering rules
instruction/  Agent rules, skills and design/architecture guidelines
old site/     Previous PHP/MySQL site (reference only)
.github/      ci.yml (ruff + pytest + vite build), live-qa.yml
```

### 13.2 Local run
```powershell
# backend
cd backend; python -m venv venv; .\venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000     # reads ../.env
# frontend
cd frontend; npm install; npm run dev                       # http://localhost:5100
# checks
cd backend; python -m pytest; python -m ruff check .
cd frontend; npm run build
```

### 13.3 Environment status (from `.env`, values not shown)
| Key | Status |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` | set ✅ |
| `ADMIN_API_KEY`, `ADMIN_OPERATORS`, `ADMIN_SIGNING_KEY` | set ✅ (rotate before production) |
| `DATABASE_URL`, `DATABASE_POOLED_URL` | **placeholder**, needed only for `scripts/apply_sql.py` |
| `OPENAI_API_KEY`, `GEMINI_API_KEY` | **placeholder**, so AI runs in rule-based mode |
| `backend/.env` | not present (the root `.env` is used) |
| `frontend/.env` | set; `VITE_API_BASE_URL` points at local |

---

**Bottom line:** the admin → backend → Supabase write path is built well and works. To reach V1:
1. Apply 4 migrations and re-seed categories and rules (1 hour).
2. Fix the 7 storefront bugs that stop admin data from showing correctly.
3. Remove 20 hardcoded content blocks.
4. Close 3 security holes.
5. Add image upload and bulk import.
6. Add the Vercel configuration.

With that done, every visible piece of the site comes from the database, and it deploys to Vercel.
