# RMDU Mobiles: build rules

Read this before changing anything. It explains how the project works, which
rules every change must follow, and how to add new things. Status, open bugs
and the plan to V1 are in `report_v1.md`.

---

## 1. What the project is

A phone recommendation website for India.

- **Admin** adds and edits phones, categories, rankings, scoring rules and site
  text in the admin panel (`/admin`).
- **Backend** (FastAPI) checks and saves it in **Supabase** (Postgres).
- **Website** (React) reads everything from the backend and shows it.

```
Admin panel (React /admin) ──► FastAPI /api/v1/admin/* ──► Supabase Postgres
Website     (React)        ◄── FastAPI /api/v1/*        ◄──┘
```

The goal: **the database is the only source of content.** A change in the admin
panel must show on the website at the next page load, with no code change and
no deploy.

### Folders

| Folder | What it holds |
|---|---|
| `frontend/src/components/` | Website pages and sections |
| `frontend/src/admin/` | Admin panel (`sections/` = one file per admin page, `ui.jsx` = shared admin widgets, `api.js` = admin fetch) |
| `frontend/src/lib/` | Shared frontend logic: `api.js` (fetch), `useApi.js`, `useSiteSettings.js`, `icons.js`, `router.js`, `head.js` |
| `frontend/src/styles/` | Plain CSS (`global.css`, `pages/*.css`) and `tailwind.css` |
| `frontend/public/media/` | Logo and background videos (served as `/media/...`) |
| `backend/routers/` | HTTP routes only (params, auth, response model) |
| `backend/controllers/` | Optional thin layer that composes services for a route |
| `backend/services/` | All business logic and DB reads/writes |
| `backend/schemas/` | Pydantic request/response models |
| `backend/core/` | Config, DB gateway (`db.py`), errors, auth, rate limit |
| `backend/tests/` | pytest suite (runs offline) |
| `backend/scripts/` | One-off tools (migrations, seeding, QA) |
| `database/` | Numbered SQL migrations `01_…` to `13_…` |

---

## 2. The golden rule: what may be hardcoded

Ask: **"Would the business owner ever want to change this without a developer?"**
If yes, it goes in the database.

| Kind of thing | Where it lives | Examples |
|---|---|---|
| Catalogue data | DB tables, edited in admin | phones, specs, scores, prices, brands, categories, rankings, pros/cons, images |
| Business rules | DB tables, edited in admin | scoring weights (`recommendation_rules`), category membership and rank |
| Site text, links, media | `site_settings` rows (Admin → Site content) | hero text, section titles, trust cards, footer links, contact emails, social URLs, background videos |
| Shared option lists | `site_settings` rows | `budget_tiers`, `priorities` (labels, descriptions, icons) |
| Counts and stats | Computed by the backend from the DB | "24 devices", category counts, search totals |
| Default site text | **Only** `backend/services/site_defaults.py` | the first version of every `site_settings` key |
| Interface words | Code is OK | "Next", "Back", "Close", "Retry", "Search", "Loading…", form labels, error panels |
| Domain vocabulary | Code is OK (it is logic, not content) | engine priority keys `gaming, camera, battery, value, all-rounder`; sort keys `price_asc`…; spec field names |
| Design | Code is OK | colours, spacing, animation, layout, icon artwork, SVG paths |
| Brand assets | `frontend/public/media/` | logo files |

### Never do this

- **No mock or sample data in the frontend.** No arrays of phones, brands or
  categories. No "fallback" data when the API fails. Show the error state.
- **No fallback text in components** like `{hero.title || 'Upgrade Your Statement'}`.
  Write `{hero.title}`. The default lives in `site_defaults.py`.
- **No made-up values for missing data.** A missing spec shows `—`, never a
  guess like `5000mAh`.
- **No filtering, sorting or paging of catalogue lists in the browser.** Send
  the filter to the API (`/devices?category=&brand=&q=&min_price=&max_price=&sort=&page=`).
- **No numbers typed into text** ("105 phones"). Use `meta.total` or `stats`.
- **No list defined twice.** Budget bands, priorities and categories each have
  one source. Read them from settings or the API.
- **No business logic in the frontend.** Scoring, matching and ranking happen in
  the backend (`services/recommendation_engine.py`, the ranking RPCs).

---

## 3. How data flows

### Adding a phone (the V1 flow)

1. Admin → Products → New. `DeviceEditor.jsx` sends `POST /api/v1/admin/devices`.
2. `routers/admin.py` delegates to `services/device_service.py`, which saves a
   draft, then specs, scores, categories, pros/cons, features and USSD codes,
   then publishes. Every write lands in `audit_log`.
3. The website reads it on the next request:
   - lists: `GET /devices` (filters + paging on the server)
   - category page: `GET /site/categories/{slug}` (the admin's rank order)
   - home: `GET /site/home` (tiles, featured, stats, settings in one call)
   - device page: `GET /devices/{slug}`
   - quiz: `POST /recommendations`; advisor: `POST /ai/advisor/chat`

### Site text (`site_settings`)

- `GET /site/settings` returns `{settings: {key: value}}`.
- Each key is the default from `site_defaults.py` with the stored row merged on
  top: **objects merge field by field, lists are replaced whole**, and a stored
  value of the wrong type is ignored.
- Frontend: `const { settings } = useSiteSettings();` (one shared request per
  page). The home page gets the same object inside `/site/home`.
- Seed the rows so the admin can edit them:
  `python scripts/seed_site_settings.py` (needs migration 09; never overwrites).

| Key | Used by | Shape |
|---|---|---|
| `site` | head tags, preloader, footer | `{name, tagline, description, preloader_tagline, footer_tagline, copyright}` |
| `media` | section background videos | `{hero, problem, trust, offers, search}` (URLs) |
| `hero` | home hero | `{eyebrow, title, subtitle, primary_cta:{label,href}, quiz_cta_label}` |
| `problem` | home "The Problem" | `{label, title, highlight, paragraphs:[...]}` |
| `collection` | home categories block | `{label, title, featured_eyebrow, featured_title, featured_action:{label,href}}` |
| `trust` | home "Why RMDU" | `{label, title, features:[{icon,title,body}], cta:{label,href}}` |
| `offers` | home offers | `{label, title, description, cta:{label, href or null}}` |
| `nav` | menus (after live categories) | `{links:[{label,tag,href}], drawer_note}` |
| `footer` | footer | `{features:[{title,body}], links:[{label,href}], social:[{network,href}], note}` |
| `budget_tiers` | catalogue filter, quiz, advisor | `[{id, label, min, max or null}]` |
| `priorities` | quiz, advisor | `[{id (engine key), label, title, description, icon}]` |
| `advisor` | chat assistant | `{welcome, offline}` |
| `search` | search page | `{title, subtitle, placeholder}` |

**Icon names** an admin can store (`categories.icon`, `trust.features[].icon`,
`priorities[].icon`): `banknote, money, gamepad, camera, battery, crown,
sparkles, layers, microscope, scale, target, shield, star, zap`. The map is
`frontend/src/lib/icons.js`; add new ones there and here.

**Social networks** for `footer.social`: `youtube, instagram, linkedin, x`.

### Speed and caching

Each layer has one job. Do not add another cache on top of these.

| Layer | What it keeps | How long | Code |
|---|---|---|---|
| Browser, page data | public API answers | shown up to 5 min, refreshed after 25 s | `lib/useApi.js` |
| Browser, media | videos, posters, logos, fonts | until replaced, re-checked daily | `public/sw.js` |
| Vercel CDN | public API answers | fresh 15 s, then served at once while it refreshes | `CDN_EDGE_CACHE` in `core/middleware.py` |
| Backend memory + Redis | database reads | 3 to 5 min, cleared by every admin write | `core/cache.py` |

- **Admin edits stay visible quickly:** when the CDN answers with an old copy
  (`x-vercel-cache: STALE`), `useApi` asks again after 2 s and updates the open
  page. So public reads must go through `useApi`, never through `apiGet` directly.
- **A new public read** goes into both lists: `_PUBLIC_CACHE_PREFIXES`
  (`core/middleware.py`) and `PUBLIC_READ_RE` (`lib/api.js`). It must be the same
  for every visitor, because it is sent without the visitor's login.
- **A new admin write** calls `invalidate_tags(...)` for the data it changes.
- **Database down:** the last good copy is served for up to 5 more minutes, never
  one that an admin has already changed.
- **Videos:** only the clip at the top of a page gets `priority`. The others wait
  for it (`LazyVideo.jsx`).
- **Region:** the backend must run next to the database (Mumbai, `bom1` in
  `vercel.json`), and the Redis store must be created there too.

### Media uploads (Supabase Storage)

- `POST /api/v1/admin/media/upload-url` checks `kind`, `content_type` and `size_bytes`, picks a unique path (`<folder>/<yyyy>/<mm>/<uuid>-<name>.<ext>`), and returns a one-time signed URL plus the public URL (`services/media_service.py`).
- The browser `PUT`s the file directly to Supabase Storage via `uploadMedia(file, kind)` in `frontend/src/admin/api.js` and `<MediaUpload kind="..." />` in `frontend/src/admin/MediaUpload.jsx`. Files never pass through FastAPI.
- Requires migration `13_media_storage_bucket.sql` (`media` public bucket).

| Upload kind | Folder | Allowed types | Max size | Used in |
|---|---|---|---|---|
| `device-image` | `devices/` | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | 8 MB | `DeviceEditor.jsx` (`image_url`, `gallery_urls`) |
| `brand-logo` | `brands/` | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | 2 MB | `Brands.jsx` (`logo_url`) |
| `site-image` | `site/` | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | 8 MB | `SiteContent.jsx` (copy URL into JSON) |
| `site-video` | `site/` | `video/mp4`, `video/webm` | 50 MB | `SiteContent.jsx` (copy URL into `media`) |

### Bulk device import (CSV / JSON)

- `GET /api/v1/admin/import/devices/template` generates the CSV header row directly from the Pydantic schemas (`SpecsOut`, `ScoresIn`, device root fields).
- `POST /api/v1/admin/import/devices` accepts `{csv | rows, dry_run=true, publish=false}` (max 500 rows). Dry run validates every row without writing; `dry_run=false` calls `create_device` per valid row (saved as drafts unless `publish=true`) and logs `device.import` in `audit_log`.
- Admin UI: `frontend/src/admin/sections/Import.jsx` (Download template → Choose CSV → Check → Publish immediately toggle → Import).

| CSV columns | Format / notes |
|---|---|
| `name, brand, slug, model_number, launch_date, price, currency, image_url, gallery_urls, color_options, is_featured` | Device root columns (`brand` maps to `brand_name`, auto-creating missing brands) |
| `spec.<field>` | One per `SpecsOut` field; list fields (e.g. `spec.camera_features`) are `\|`-separated |
| `score.<field>` | One per `ScoresIn` `*_score` field; if any score is sent, all 7 scores are validated |
| `categories` | `\|`-separated `slug[:rank]`, e.g. `gaming-guru:1\|camera-champ` (omitted rank appends at end) |
| `pros`, `cons` | `\|`-separated text items |
| `extra.<key>` | Optional JSON metadata keys (`services/device_import.py`) |

List cells use `\|` as the separator; empty cells mean "not provided".

---

## 4. Recipes: how to add things

### A new piece of site text, or a new home section

1. Add the key and its default to `backend/services/site_defaults.py`.
2. Add a line to `DESCRIPTIONS` in `backend/scripts/seed_site_settings.py`.
3. Render it from `settings.<key>` in the component. No fallback strings.
4. Add the key to the table in §3 of this file.
5. Run `python scripts/seed_site_settings.py` so the row exists for the admin.

### A new phone field (spec, score, etc.)

1. Migration: new file `database/NN_short_name.sql` (next number). Use
   `ADD COLUMN IF NOT EXISTS`, wrap in `BEGIN; … COMMIT;`, end with
   `NOTIFY pgrst, 'reload schema';`. Add a rollback in `database/rollbacks/`.
2. Backend schema: `schemas/catalog.py` (output) and `schemas/admin.py` (input).
3. Admin form: add it to `frontend/src/admin/fields.js` (`SPEC_GROUPS`, etc.).
4. Website: show it where needed. Missing value shows `—`.
5. Test: extend `tests/test_dynamic_smartphones.py` (create through the admin
   API, read through the public API).
6. Bulk import: `services/device_import.py` derives `spec.<field>` columns from
   `SpecsOut` automatically, so the CSV template stays in sync.

### A new media upload kind

1. Add a `MediaKind(folder, frozenset(types), max_bytes)` entry to `KINDS` in
   `backend/services/media_service.py`.
2. Add the matching `accept` MIME string in `ACCEPT` in
   `frontend/src/admin/MediaUpload.jsx`.
3. Add a migration expanding the `media` bucket allowlist/size limit in
   `database/13_media_storage_bucket.sql` if needed.
4. Cover validation in `backend/tests/test_admin_tools.py`.

### A new category

No code. Admin → Categories → New (name, slug, icon name, colour, order), then
assign phones and ranks. Tabs, menus, footer and pages pick it up from the API.

### A new public API endpoint

1. Route in `backend/routers/<area>.py`. It only parses input, checks auth and
   sets `response_model`. Put logic in `backend/services/<area>_service.py`.
2. Response model in `backend/schemas/`. Lists return `{items, meta}` where
   `meta = {page, page_size, total, total_pages, has_next}`.
3. Errors: `raise APIError(status, "snake_code", "Human message.", details)`.
   Clients read `error.code`; never change an existing code.
4. Register the router in `main.py` under `settings.api_prefix` (`/api/v1`).
5. Frontend: `useApi('/path', { params })` for reads, `apiPost` for writes.
   Render all three states (loading, error with retry, empty) with `DataState`.
6. Tests in `backend/tests/`.

### A new admin feature

1. Route under `/admin/...` guarded by the admin dependency (same as
   `routers/admin.py`). Writes must:
   - respect the kill switch and the admin rate limit,
   - write an `audit_log` row (`services/audit.log_action`),
   - use optimistic concurrency where two admins could collide: the client
     sends the `version` it read; the server answers **409** on a mismatch.
2. UI: a file in `frontend/src/admin/sections/`, added to `NAV` in
   `AdminApp.jsx`, built from the widgets in `admin/ui.jsx`.

### A database change

- Never edit an applied migration. Add the next number.
- Make it re-runnable (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`, `CREATE OR REPLACE`).
- Enable RLS on new tables. Public read policies only for public data. Writes
  go through the backend (service role), never from the browser.
- Apply with `python backend/scripts/apply_sql.py database/NN_file.sql`
  (needs a real `DATABASE_URL`) or paste it into the Supabase SQL Editor.
- If the backend must work before the migration is applied, follow the pattern
  in `services/site_service.py`: detect the missing table and degrade, or
  answer `503 migration_required`.

---

## 5. Backend rules

- **Layers:** router → (controller) → service → `core.db.db` gateway. Routers
  never query the DB directly; services never know about HTTP.
- **DB access** goes through `core/db.py` (`db.select/insert/update/delete/rpc`).
  Multi-row changes that must be atomic (ranking, counters) are Postgres
  functions (RPCs) in a migration, called with `db.rpc`.
- **Validation** in Pydantic schemas (`Field(ge=…, max_length=…)`), not by hand.
- **Settings** only from `core/config.py` (env vars). No secret has a default.
- **Async everywhere**; no blocking calls in request handlers.
- **Logging** with `logging.getLogger("rmdu.<area>")`. Never log secrets, tokens
  or full request bodies.
- **Style:** ruff clean. Type hints on public functions. Docstrings say *why*.

## 6. Frontend rules

- Read data only with `useApi` / `useSiteSettings` / `apiGet` / `apiPost`
  from `src/lib/`. No `fetch` in components.
- Every data view handles loading, error (with retry) and empty.
- Wrap new pages and overlays in `ErrorBoundary` (see `App.jsx`).
- **Styling:** the site uses plain CSS in `src/styles/`. Tailwind is installed
  only for the overlay components (quiz, compare); `preflight` is off so it
  never restyles the site. New pages: use the existing CSS classes.
- Icons: `lucide-react`. An icon chosen by the admin is a *name* resolved with
  `iconFor(name)` from `lib/icons.js`.
- Links inside the app use the paths in `lib/router.js` and helpers in
  `lib/api.js` (`categoryHref`, `deviceHref`, `searchHref`).
- Prices: `formatPrice()` from `lib/api.js`. Missing price: "Price on request".

## 7. Security rules

- Never commit `.env`, `client_secret_*.json` or keys. Never print secret values
  (scripts read them without echoing).
- The service-role key lives only in the backend. The browser never talks to
  Supabase with it.
- Every admin route needs the admin token (`X-Admin-Token`) or `X-Admin-Key`.
- **No default passwords or keys in code, docs, examples or tests.** Examples
  leave the value empty; scripts read credentials from the environment.
  `Settings.check_secrets()` rejects admin secrets shorter than 16 characters
  or listed in `KNOWN_WEAK_SECRETS`: production refuses to start, development
  prints a `SECURITY:` warning on every start. A secret that was ever written
  in the repo goes into `KNOWN_WEAK_SECRETS` and must be rotated.
- **Never invent an identity.** Auth (`db.get_auth_user`) only accepts a token
  that Supabase confirms; if Supabase cannot be asked the answer is 503
  `auth_unavailable`, never a stand-in user.
- The local SQLite fallback (`LOCAL_FALLBACK`) is on in development and off in
  production; production refuses to start if it is forced on.
- Scripts that delete data in a real database call
  `scripts/_danger.confirm_destructive()`: they need `--confirm <project-ref>`
  and never run with `APP_ENV=production`.
- Error messages and logs name the problem, never the secret value.

## 8. Checks before every commit

```powershell
# backend (from backend/)
python -m pytest -q          # must pass; tests run offline on a temp DB
python -m ruff check .       # must be clean

# frontend (from frontend/)
npm run build                # must succeed
```

- Tests never depend on what is in a real database. Create the data in the
  test (through the admin API) and use the `isolated_store` pattern from
  `tests/test_dynamic_smartphones.py`.
- After a UI change, open the page in a browser and check it.
- CI (`.github/workflows/ci.yml`) runs the same checks.

## 9. Running locally

```powershell
# backend: http://127.0.0.1:8000  (docs at /docs)
cd backend; python -m uvicorn main:app --reload

# frontend: http://localhost:5173  (VITE_API_BASE_URL points to the backend)
cd frontend; npm run dev
```

Environment variables are in the root `.env` (see `.env.example`). Needed:
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`,
`ADMIN_API_KEY` / `ADMIN_OPERATORS` / `ADMIN_SIGNING_KEY`, and `DATABASE_URL`
(the real Postgres password) to apply migrations.

## 10. Deployment (Vercel)

Two Vercel projects from this repo: `frontend/` (static Vite build with an SPA
rewrite to `index.html`) and `backend/` (FastAPI as a Python function). Set the
env vars in Vercel, never in files. Production must set `APP_ENV=production`
(this turns the SQLite fallback off and enforces strong admin secrets), list
the real domains in `ALLOWED_HOSTS`, and use `RATE_LIMIT_STORE=postgres`
(migration 12).
Full steps: `report_v1.md` §9.
