# RMDU Mobiles: remaining tasks to finish the project

Last updated: 2026-12-16. Work through this file from top to bottom and tick each box (`[x]`) when it's done.
Rules for every task: `CLAUDE.md`. History and details: `report_v1.md` (see its "Update log").

**Current state:**
- Phases 1–6 are done and green in CI (`main`).
- Phase 7 repo configs (`frontend/vercel.json`, `backend/vercel.json`, `backend/api/index.py`, proxy IP hardening), `services/device_service.py` extraction, and category icon/colour pickers are done in code.
- The live database has 0 phones and 0 brands, only 5 categories and 5 scoring rules. Keep it that way until you add real, verified models yourself.

---

## 0. Your actions (only you can do these)

- [ ] **0.1 Replace the admin secrets in `.env`.** This is urgent: the current `ADMIN_API_KEY` was published in the API docs and git history, and the operator passwords are the old code defaults.
  - Generate each value with `python -c "import secrets; print(secrets.token_urlsafe(32))"`.
  - Set `ADMIN_API_KEY` and `ADMIN_SIGNING_KEY` to two different generated values.
  - Set `ADMIN_OPERATORS=rmdu:<new>,admin:<new>,meet:<new>`.
  - Restart the backend and check that the `SECURITY:` warnings are gone.
- [ ] **0.2 Apply the database migrations.** In the Supabase SQL Editor, run these files from `database/` in order: `08`, `09`, `11`, `12`, `13`. Or put the real database password in `DATABASE_URL` in `.env` and run `python backend/scripts/apply_sql.py database/<file>.sql` for each one.
- [ ] **0.3 Seed the site text.** After migration 09, from `backend/`, run `python scripts/seed_site_settings.py`. It creates the 12 editable sections under Admin → Site content and never overwrites edits.
- [ ] **0.4 Collect verified phone data**: specs, prices and photos. You'll enter it later with the import tool (Phase 5).

---

## 1. Phase 5: tools for entering real data (done in code)

### Done and tested
- Backend media upload:
  - `services/media_service.py` and `POST /admin/media/upload-url` (signed URL; the file goes straight to Supabase Storage)
  - `db.storage()` in `core/db.py`
  - migration `13_media_storage_bucket.sql` (bucket `media`) and its rollback
- Backend bulk import:
  - `services/device_import.py`
  - `GET /admin/import/devices/template` (CSV header built from the schemas)
  - `POST /admin/import/devices`: a dry run by default; imported phones are drafts unless `publish=true`
  - router `routers/admin_tools.py`, registered in `main.py`
  - schemas at the end of `schemas/admin.py`
- Tests: `tests/test_admin_tools.py` (16 passing).
- Frontend:
  - `admin/MediaUpload.jsx`
  - `uploadMedia`, `downloadAdminFile` and `API_DOCS_URL` in `admin/api.js`
  - upload buttons for the device's main image and gallery (`fields.js` kinds `image` and `images`, `DeviceEditor.jsx`)
  - CSS added at the end of `admin/admin.css`

### Still to do
- [x] **1.1 Create `frontend/src/admin/sections/Import.jsx`:**
  - a "Download template" button (`downloadAdminFile('/admin/import/devices/template', 'rmdu-device-import-template.csv')`)
  - choose a CSV file and read its text in the browser
  - **Check** button: `POST /admin/import/devices {csv, dry_run: true}`; show a table of row, name, slug, status and errors
  - a "Publish immediately" toggle (default off)
  - **Import N valid rows** button: `{csv, dry_run: false, publish}`, then show what was created or failed, with links to `/admin/products/<id>`
  - call `refreshStats()` afterwards
  - use the classes `adm-import-actions`, `adm-import-errors`, `adm-table`
- [x] **1.2 Register the section in `admin/AdminApp.jsx`:**
  - add `{ id: 'import', label: 'Import', hint: 'Bulk add from CSV' }` to `NAV`
  - render `<ImportSection notify={notify} refreshStats={refreshStats} navigate={go} />`
- [x] **1.3 Fix the `AdminApp.jsx` cleanups:**
  - the login placeholders "(e.g. rmdu)" hint at old passwords; remove them
  - the "API Docs" link is hardcoded to `http://127.0.0.1:8000/docs`; use `API_DOCS_URL`
- [x] **1.4 Add uploads in Admin → Site content (`SiteContent.jsx`):**
  - add `<MediaUpload kind="site-video">` and `kind="site-image"` inside the edit modal
  - show the returned URL with a "copy" button so it can go into the `media` section
- [x] **1.5 Add a brand logo upload** in `Brands.jsx` (`kind="brand-logo"` → `logo_url`).
- [x] **1.6 Run the checks:**
  - `cd backend; python -m pytest -q; python -m ruff check .`
  - `cd frontend; npm run build`
  - these haven't been run since the last Phase 5 frontend edits
- [ ] **1.7 Test live, but only after 0.2 (migration 13):**
  - upload a test photo in the admin panel, check it shows, then delete it in Supabase Storage
  - run the import as a dry run only (it writes nothing)
- [x] **1.8 Update the docs:** add a Phase 5 row to the "Update log" in `report_v1.md`, and add the import CSV format and upload kinds to `CLAUDE.md` §3/§4.

Resolved debt: device create/update/deactivate and category ranking helpers have been extracted into `services/device_service.py` (used by both `routers/admin.py` and `routers/admin_tools.py`).

---

## 2. Phase 6: commit with CI green

- [x] **2.1** Review `git status`. Decide what to do with the untracked scripts: `inspect_all_dbs.py`, `inspect_table_cols.py`, `restore_structure_only.py` (this one is broken for Supabase: it uses non-UUID IDs, so fix it or delete it), `wipe_all_data.py` and `test_supabase_delete.py` (both now guarded).
- [x] **2.2** Make sure `.env`, `client_secret_*.json`, `backend/data/*.db` and `frontend/dist/` are **not** staged.
- [x] **2.3** Commit in logical steps:
  1. storefront fixes
  2. site settings
  3. security
  4. admin tools
  5. Tailwind
  6. docs (`CLAUDE.md`, `report_v1.md`, `task.md`)
- [x] **2.4** Push, and check that `.github/workflows/ci.yml` passes (ruff, pytest, build).

---

## 3. Phase 7: deploy to Vercel (details: `report_v1.md` §9)

- [ ] **3.1 Set up the frontend project.** (`frontend/vercel.json` is added in the repo)
  - Root `frontend/`, framework Vite, build `npm run build`, output `dist`.
  - `frontend/vercel.json` provides the SPA rewrite `/(.*)` → `/index.html` plus `/assets` and `/media` cache headers.
  - Set the env var `VITE_API_BASE_URL=https://<backend-domain>/api/v1` in Vercel.
- [ ] **3.2 Set up the backend project.** (`backend/vercel.json` and `backend/api/index.py` are added in the repo)
  - Root `backend/`, running FastAPI as a Python function.
  - `backend/vercel.json` and `backend/api/index.py` export `main:app`.
  - Check that the dependencies in `requirements.txt` install on Vercel.
- [ ] **3.3 Set the backend env vars in Vercel**, never in files:
  - `APP_ENV=production`
  - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`
  - the new admin secrets from 0.1
  - `CORS_ORIGINS=https://<frontend-domain>`
  - `ALLOWED_HOSTS=<backend-domain>`
  - `RATE_LIMIT_STORE=postgres` (needs migration 12)
  - `TRUSTED_PROXIES` (see report §9)
  - optional: `OPENAI_API_KEY` for the AI advisor; without it, the advisor uses its template answers
- [ ] **3.4 Check the production rules hold.** The backend must refuse to start with weak secrets. Confirm there are no `SECURITY:` lines in the Vercel logs, and that `/docs` is off unless `ENABLE_DOCS=true`.
- [ ] **3.5 Point the domain** (optional) and update `CORS_ORIGINS` and `ALLOWED_HOSTS` to match.
- [ ] **3.6 Check that large videos load** from `/media`. They're 16 MB+, so consider moving them to Supabase Storage (`media` bucket) and putting the URLs in the `media` site setting.

---

## 4. V1 acceptance (run on the deployed site; full list in `report_v1.md` §12)

- [ ] **4.1** Admin login works with the new secrets, and wrong secrets are rejected and rate-limited.
- [ ] **4.2** Add 1 real phone in the admin panel, with a photo uploaded. It should appear on home, search, its category tab and its device page without a deploy.
- [ ] **4.3** Change its rank in a category. The category page order should change.
- [ ] **4.4** Edit the hero text in Admin → Site content. The home page should change on reload.
- [ ] **4.5** Deactivate the phone. It should disappear from the storefront and its page should return 404.
- [ ] **4.6** The quiz and advisor recommend only real phones, using your budget bands.
- [ ] **4.7** Stop the backend. The site should show error states, never fake data.
- [ ] **4.8** Check the site on mobile at 375 px wide: home, category, device, search, quiz and compare.

---

## 5. After V1 (product features; see `report_v1.md` §8)

- [ ] **5.1 Fill the real catalogue** with the import tool (dry run → fix → import as drafts → review → publish).
- [x] **5.2 Visual check** of the Tailwind overlays (`AiMatchmakerModal`, `ComparisonDrawer`, `ComparisonModal`) — verified in headless Edge at 1280×800 and 375×812 (0 page errors, 0px horizontal overflow; fixed `AdvisorLauncher` bottom-right overlap).
- [x] **5.3 Storefront user accounts** (Supabase Auth; `useAuth.js`, bearer token wiring in `lib/api.js`, `/account` page for profile, price alerts, phone history, saved comparisons, reviews, and cards).
- [x] **5.4 Reviews on the device page** (`DevicePage.jsx`: sorted/paged review list, helpful votes, and review submission; helpful votes still need migration 08 on live DB).
- [x] **5.5 Server-side compare** (`ComparisonModal.jsx` priority scoring & share link via `POST /compare`, plus `/compare/<id>` `ComparePage.jsx`).
- [x] **5.6 Retail and shopkeeper cards UI** (`CardPage.jsx` at `/card/<code>` + card creation/management in `AccountPage.jsx`).
- [x] **5.7 Admin icon picker and colour picker** for categories (names from `frontend/src/lib/icons.js`).
- [x] **5.8 Admin form editors for site settings**, alongside Raw JSON, for the common sections (`hero`, `trust`, `footer`, `budget_tiers` in `SiteContent.jsx`).
- [x] **5.9 Code debt:**
  - moved device create/update/deactivate from `routers/admin.py` into `services/device_service.py`
  - unused `FilterBar.jsx` sort labels removed (remaining sort lists in `SearchPage.jsx`, `DynamicPhoneSection.jsx`, and `admin/fields.js` are all active)
- [ ] **5.10 Monitoring:** error tracking (for example Sentry) on both projects, plus uptime checks on `/health/ready`.
- [ ] **5.11 Backups:** enable Supabase point-in-time recovery, or schedule exports, before real data goes in.
- [ ] **5.12 SEO:** a sitemap from the live categories and devices, and Open Graph images per device.
