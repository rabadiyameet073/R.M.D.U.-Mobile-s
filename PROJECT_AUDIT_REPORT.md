# RMDU Mobiles — Full Project Audit

**Scope:** every tracked file in `D:\rmdu mobiles` (325 files, ~62,000 lines of source + 243 MB of media).
**Method:** full read of the backend core + service layer, complete read of the primary routers, targeted reads of the admin routers and the frontend entry points, structural analysis of all 10 database migrations, and mechanical scans (route inventory, filter interpolation, GRANT/RLS, dead-code detection, asset duplication).
**Repository:** `github.com/rabadiyameet073/R.M.D.U.-Mobile-s`, branch `main`, HEAD `2fa3794`, 25 commits, working tree clean apart from two untracked PNGs.

---

## 1. Verdict

This is not a student CRUD app. It is a deliberately engineered system with an unusually honest data contract, real concurrency work at the database layer, and a consistent "the storefront has no hardcoded content" rule that is actually held to across every page. The migration set is the strongest part of the project: versioned optimistic concurrency, advisory-locked ranking RPCs, column-level grants, and a migration that exists purely to close privilege-escalation paths.

The weaknesses are equally consistent, and they cluster in four places:

1. **Nothing is tested automatically.** There are zero unit, integration or component tests. "Testing" is ten Python scripts that require a live Supabase project, a running server and an admin key. Nothing runs in CI, because there is no CI.
2. **The public site cannot be indexed.** Routing is `#/…`, and no page ever sets `document.title`, a meta description, a canonical or JSON-LD. The project ships a 224-line SEO rulebook and a 162-line `seo-helpers.js` implementation of it — and the app imports neither.
3. **Per-request costs are paid repeatedly.** Every authenticated call re-validates the token against GoTrue with a fresh `httpx.AsyncClient`; every device page reads up to 1,000 review rows to compute an average; every home page issues one count query per category. There is no connection pool anywhere.
4. **A meaningful amount of the codebase is unreachable.** `src/app.js` (246 lines), four React components (152 lines), the entire resource-hold reservation subsystem in migration 07, the `/devices/suggest` endpoint and `useDebounced` all exist, are maintained, and are never called.

None of these is a rewrite. Each is a bounded, well-understood piece of work — which is the good news, because the hard parts (the ranking engine, the publish contract, the RLS model) are already done and done well.

**Health score by area**

| Area | Grade | One-line reason |
|---|---|---|
| Database design & integrity | **A−** | Versioned, locked, granted, rollback-able; only gap is no test data isolation strategy |
| Backend API design | **A−** | 101 endpoints, one error envelope, one device shape, explicit degradation contracts |
| Backend runtime/perf | **C+** | No pooling, no auth cache, N+1 counts, Python-side aggregation on hot paths |
| Security posture | **B** | Strong by design (RLS, column grants, admin gates), weakened by ad-hoc filter escaping and a shared static admin key |
| Frontend code quality | **B** | Disciplined data layer, zero stray fetches, no dead runtime paths — but 400+ lines of genuinely dead code |
| Frontend SEO | **D** | Hash routing, no per-page metadata, no prerender, no sitemap, no robots.txt |
| Test & delivery engineering | **D−** | No tests, no CI, no linter, build output committed |
| Documentation & governance | **A−** | 4,153 lines of standards, 1,443 lines of project docs, tracker at 24/28 done |

---

## 2. What was examined

| Area | Files | Lines | Notes |
|---|---:|---:|---|
| `backend/` | 59 | 12,896 | FastAPI + Supabase PostgREST/GoTrue, no ORM |
| `frontend/src/` | 45 | 10,915 | React 18 + Vite 5, hash router, GSAP/Lenis |
| `database/` | 25 | 6,673 | 10 forward migrations + 10 rollbacks + 2 reference docs |
| `instruction/` | 45 | 4,153 | Standards, rules, skills, tracker |
| `old site/` | 89 | 27,686 | Legacy PHP/MySQL app, superseded, still in the repo |
| Root | 6 | 1,500+ | `README.md` (711), `RMDU_Mobiles_Project_Documentation.md` (732) |
| **Tracked total** | **325** | **~62,000** | plus 243 MB of video across three directories |

Largest single files, which is also where review effort should concentrate:

| File | Lines | What it is |
|---|---:|---|
| `backend/routers/admin.py` | 994 | Catalog writes: devices, brands, reviews, rules, embeddings |
| `backend/routers/admin_content.py` | 710 | Categories, ranks, spec sheets, pros/cons, features, USSD, users |
| `frontend/src/styles/global.css` | 1,524 | Whole design system |
| `frontend/src/components/Home.jsx` | 808 | Storefront home + GSAP choreography |
| `database/07_concurrency_holds_and_versions.sql` | 774 | Versions, ranking RPC, holds, idempotency |
| `frontend/src/admin/admin.css` | 1,104 | Console styling |
| `backend/routers/devices.py` | 519 | Catalog reads + the review lifecycle |
| `database/08_atomic_counters_votes_and_dense_ranks.sql` | 501 | Counters, votes, dense ranks |

---

## 3. Repository shape

```
rmdu mobiles/
├── backend/            FastAPI service (no ORM; PostgREST is the data layer)
│   ├── core/           config, db gateway, security, deps, errors, middleware, ratelimit, utils, ai_client
│   ├── routers/        12 routers, 101 endpoints
│   ├── controllers/    thin request→service adapters (site, admin_site)
│   ├── services/       catalog, compare, recommendation, site, site_settings, vector_search, concurrency, user, audit
│   ├── schemas/        Pydantic contracts (catalog, admin, ai, compare, recommendation, site, user, common)
│   └── scripts/        12 operational/QA scripts
├── database/           01 … 10 forward migrations + rollbacks/01 … 10 + engineering standards
├── frontend/           Vite SPA: storefront (src/components) + admin console (src/admin)
├── instruction/        engineering standards, agent rules/skills, task tracker
└── old site/           legacy PHP/MySQL application (not deployed)
```

Layer discipline in the backend is real, not aspirational: routers handle transport and guards, services own the queries, `core/db.py` is the only module that speaks PostgREST, `core/ai_client.py` is the only other module allowed to open a socket. `scripts/audit_contracts.py` enforces that last rule mechanically.

---

## 4. Architecture as built

### 4.1 Request lifecycle

```
CORS → TrustedHost → SecurityHeaders → OriginGuard → BodySizeLimit
     → Idempotency → RequestContext → router guards → route → service → core/db → PostgREST
```

Writes are additionally gated by `Depends(require_admin)` at router level, `require_admin_write()` (feature kill switch) and a named rate-limit budget per mutation class.

### 4.2 Data access contract

All reads and writes funnel through `SupabaseGateway` (`core/db.py`), which:

- refuses any non-`GET` when `DB_READ_ONLY` is set, so a read replica or a maintenance lock cannot be written through;
- classifies SQLSTATE `25006`/`42501` as a *write rejection* and surfaces it as `503 database_locked` with `Retry-After: 120` rather than a generic 500;
- exposes `select / select_one / insert / update / delete / rpc` and nothing else — no raw SQL, no query builder escape hatch.

That single choke point is why the "degrade, never fail" pattern could be applied consistently: comparison sessions, recommendation caches, card view counters, audit rows and user provisioning all catch `DataAccessError` and continue, because they are *derived* data and the answer is already computed.

### 4.3 The publish contract

`is_active` is treated as the storefront's existence bit:

- public reads pass `active_only=True` (`get_device_row`, `get_device`, `/devices/*`, `/site/*`);
- deactivation is the delete (`DELETE /admin/devices/{id}` flips `is_active`), so referential history survives;
- `vw_category_device_ranks` filters `d.is_active = TRUE` at the view level (`01_mobilemart_schema.sql:449`), which means category listings are protected even though `cards_by_ids()` itself is not filtered;
- creating a device inserts it **inactive**, fills six related tables, and only then flips it active (`admin.py:526-601`), so a mid-way failure produces an invisible draft rather than a broken product page.

This is a genuinely well-thought-through invariant. It is broken in exactly one place (§6.2, defect **C1**).

### 4.4 The ranking contract

Three writers, one source of truth. `device_categories.rank` is only ever written by `fn_rerank_device`, `fn_rerank_category_batch` or `fn_remove_category_member`. Each takes a namespaced advisory lock, row-locks the category, checks the caller's `expected_version`, keeps ranks dense, and writes the audit row in the same transaction. `services/concurrency.py` translates the three business outcomes (`version_conflict`, `busy`, `unknown_members`) into HTTP once, so no route reinvents the mapping.

`GET /site/categories/{slug}?ranking=manual|auto` then exposes both orders computed live: `manual_rank` from the admin, `auto_rank` from a `DENSE_RANK()` over the category's relevant score (`budget-killer → value`, `gaming-guru → performance`, `camera-champ → camera`, `battery-boss → battery`, else `overall`).

---

## 5. Database review (`database/`)

### 5.1 Migration set

| # | File | Adds | Rollback |
|---|---|---|---|
| 01 | `mobilemart_schema.sql` | 21+ tables, ranking view/trigger, RAG schema, audit log | ✓ |
| 02 | `google_oauth_customer_sync.sql` | OAuth columns, `auth.users → public.users` trigger, first RLS pass | ✓ |
| 03 | `normalization_and_indexes.sql` | Domain CHECKs + filter indexes + GIN trigram + partial indexes | ✓ |
| 04 | `complete_rls_and_fk_indexes.sql` | 11 FK indexes, 4 domain CHECKs, RLS on the remaining 17 tables | ✓ |
| 05 | `seed_catalog_phones.sql` | Seed catalog | ✓ |
| 06 | `fix_category_rank_trigger.sql` | Replaces the recursive shift trigger | ✓ |
| 07 | `concurrency_holds_and_versions.sql` | `version` columns + bump trigger, `fn_rerank_device`, `resource_holds` + 5 RPCs, `idempotency_requests` + 2 RPCs | ✓ |
| 08 | `atomic_counters_votes_and_dense_ranks.sql` | `fn_increment_card_view`, `review_votes` + `fn_vote_review_helpful`, `fn_remove_category_member`, `fn_rerank_category_batch`, DELETE-compacting trigger | ✓ |
| 09 | `storefront_copy_and_site_settings.sql` | Category copy columns, `site_settings`, touch triggers, partial index, RLS, seed | ✓ |
| 10 | `rls_hardening.sql` | Closes role self-promotion, review self-approval, anonymous-session sharing, card table enumeration, AI asset exposure | ✓ |

Every forward migration is preceded by a **preflight** block that refuses to run if the precondition is missing, and followed by an **inline QA block** asserting the post-condition (`expect version_columns=4, new_tables=2, new_functions=9`, "one slot, two holders — exactly one `held`", "batch reorder is dense and versioned", …). This is better practice than most production projects reach.

### 5.2 Security model

The API connects as `service_role`, so RLS is bypassed **for the API**; RLS exists to constrain direct PostgREST access from the browser with the publishable key. That makes migration 10 the important one, and it does the right things:

- `REVOKE ALL … FROM anon` on audit and internal tables; then **column-level** grants so a signed-in user can update `name, avatar_url` but not `role, is_active, is_verified` (`10_rls_hardening.sql:229-234` and the `GRANT UPDATE (name, avatar_url)` line). Before this, `PATCH /rest/v1/users?id=eq.<own id> {"role":"admin"}` with nothing but a session made the caller an admin — the migration documents exactly that.
- Reviews: `GRANT INSERT (user_id, device_id, rating, title, review_text)` and `GRANT UPDATE (rating, title, review_text)`; `is_approved` and `verified_owner` are outside the grant, so a customer cannot self-approve or forge the "verified owner" badge.
- Anonymous chat sessions: the `user_id IS NULL` branch was removed from both policy and grant, so "no owner" no longer means "everyone's".
- `shopkeeper_cards`: `USING (true)` was replaced, so a share code no longer reads as a table dump.

Residual, low-severity: `GRANT SELECT ON public.audit_log TO authenticated` survives, but the policy is `auth.uid() = user_id`, and admin actions are logged with `user_id = NULL` (see `services/audit.py`), so admin activity is not exposed to customers. Correct as written, but fragile — it depends on admins never acquiring an `actor_id`.

### 5.3 Indexing

`03` and `04` cover the filter surface actually used: composite `(brand_id, price)` for catalog browsing, partial index for featured active phones, `(category_id, rank)` for the ranking view, partial index on untriggered price alerts, GIN trigram for `ilike` search, plus one index per FK. Missing: nothing critical for the current query set; `reviews (device_id, is_approved, created_at)` is present, which is what `list_reviews` needs.

### 5.4 Gaps

- **No test-data strategy.** QA scripts create real rows in the real project and clean up in a `finally`. There is no separate QA schema, no transactional sandbox, no seeded fixture set. One killed script leaves debris.
- **No migration runner state.** `scripts/apply_sql.py` is repeatable and `--check`-able, but nothing records *which* migration version the database is at; the API infers it at runtime by probing for columns (`category_copy_available()`, `_settings_state`).
- **`resource_holds` is dead surface.** Migration 07 spends ~300 lines on claim/confirm/release/status/sweep RPCs and a partial unique index, and no router ever calls them. Only `scripts/qa_concurrency.py` does.

---

## 6. Backend review (`backend/`)

### 6.1 What is genuinely strong

- **One error envelope, one place.** `{"error": {code, message, details}}`, produced by four handlers in `core/errors.py`. Validation errors are scrubbed of the submitted value (`input` dropped, field/message/type kept, capped at 20) so a rejected payload is never echoed into logs or responses.
- **Explicit degradation contracts.** Three distinct "the database is not what this code expects" answers, each with the file to apply: `migration_required` (503 + `{"migration": …}`), `database_locked` (503 + `Retry-After`), `rank_busy` (409 + `Retry-After`). A missing migration is never reported as "the row does not exist".
- **Idempotency is real.** `IdempotencyMiddleware` keys on `(actor_scope, operation, key)`, hashes the body, replays the stored response, and only applies to a declared set of rules. `_operation` normalises UUIDs to `{id}` so `/compare/<uuid>` and `/compare/<other-uuid>` share a bucket.
- **Trusted-proxy-aware client IP.** `client_ip()` walks `X-Forwarded-For` right-to-left against a configured proxy list rather than trusting the leftmost value, which is the correct implementation and the one people usually get wrong.
- **Admin gate ordering.** `require_admin()` checks enabled → IP allowlist → lockout → constant-time key comparison → clear the failure counter. Comparing with `secrets.compare_digest` and clearing on success (rather than decrementing) is right.
- **Frontend/backend shape agreement.** `shape_device()` in `services/catalog_service.py` is the single place a PostgREST row becomes the API's device JSON, so every endpoint returns an identical payload. That is why the frontend can render a card from `/devices`, `/site/home`, `/compare` and `/me/history` with one component.

### 6.2 Correctness defects

| ID | Severity | Location | Issue | Impact |
|---|---|---|---|---|
| **C1** | **High** | `routers/devices.py:339` | `create_review` resolves the device with `identifier_filters(identifier)` only — no `is_active`. Its four siblings (`list_reviews`, `update_review`, `delete_review`, `vote_review_helpful`) all add `"is_active": "is.true"`. | A review can be created against an unpublished device; it then never appears (reads are filtered), so the user sees a success that does nothing, and the row comes back if the device is republished. Contradicts the invariant in §4.3. |
| **C2** | **High** | `services/catalog_service.py:25-49`, `services/site_service.py:49` | Migration probes are cached for the process lifetime in both directions. `_category_copy_state = False` and `_settings_state = False` are never re-probed. | Applying migration 09 to a running deployment requires a restart no error message mentions. Worse: a *single transient* PostgREST error during the probe permanently downgrades the process — category copy and site settings vanish until restart, with no signal. |
| **C3** | Medium | `core/utils.py:50-53` | `slugify("")` returns `device-<8 hex>` instead of raising. | `POST /admin/devices` with a name that slugifies to empty creates a device whose public URL nobody can guess. Silent data corruption at the one place that should fail loudly. |
| **C4** | Medium | `routers/me.py:411-433` | `activity_feed` awaits three `db.select` calls inside a tuple literal, i.e. sequentially, while the rest of the codebase uses `asyncio.gather` for exactly this. | Three serial round-trips instead of one. |
| **C5** | Medium | `routers/admin.py:745-765` | `upsert_scores` has no `version` precondition, while `update_device` and `update_profile` both enforce one. | Two admins editing scores = silent last-write-wins, in the subsystem where the numbers actually matter. |
| **C6** | Low | `scripts/qa_concurrency.py`, `scripts/qa_storefront_sync.py` | Docstrings contain mojibake (`Â§10`, `â€”`). | Cosmetic, but it is evidence of a UTF-8 → latin-1 round trip somewhere in the file's history. |
| **C7** | Low | `routers/admin.py:568-592` | `create_device` publishes with a second, unguarded `db.update`. | A crash between the two leaves a complete but inactive device — recoverable, and the 502 path already tells the operator to finish with PATCH. Acceptable, but worth an audit row. |

### 6.3 Security findings

| ID | Severity | Location | Issue | Impact |
|---|---|---|---|---|
| **S1** | **High** | `core/utils.py:23` (`identifier_filters`), `core/utils.py:56-59` (`in_filter`), `services/recommendation_engine.py:188-203`, `routers/admin.py:122` | PostgREST filter expressions are built by f-string. `identifier_filters` interpolates a raw path segment into `eq.{identifier}`; `in_filter` wraps values in quotes but does not escape an embedded `"`; `_candidate_filters` interpolates `preferred_brands` from the request body. `clean_search_term()` exists and *is* used on `q`, but not here. | PostgREST operator injection on read paths: a crafted slug can close/append filter expressions (bounded by the table and the service-role permissions), and a `"` in a brand name silently breaks the query. Central fix, one helper, all call sites. |
| **S2** | **High** | `frontend/src/admin/api.js:24-30` | The entire admin write surface is gated by one static shared secret, stored in `sessionStorage` and sent as `X-Admin-Key`. | Any XSS, any shared browser profile, any screenshot of devtools = full catalog write access. `audit_log` records `user_id = NULL` for admin actions, so writes cannot be attributed to a person. This is the single largest architectural security weakness. |
| **S3** | Medium | `frontend/src/lib/supabaseClient.js:3-4`, `backend/core/config.py` | The production Supabase URL and publishable key are hardcoded as fallbacks; the backend's default `supabase_url` points at the live project. | A deploy that forgets an env var silently targets production instead of failing. The publishable key is designed to be public, so the *key* is not the risk — the *silent* part is. |
| **S4** | Medium | `core/ratelimit.py`, `core/deps.py` | Admin IP allowlist, failure lockout and all rate-limit counters are per-process in-memory dictionaries. | Restarting the process clears a lockout. Behind N uvicorn workers the effective budget is N× and the lockout is per-worker. Single-process deployments are fine; horizontal scaling silently weakens every limit. |
| **S5** | Low | `main.py:126-129` | `openapi_url` is always exposed at `/api/v1/openapi.json`; only `/docs` and `/redoc` are gated by `docs_enabled`. | Full internal API surface, including admin schemas, is publicly enumerable in production. Arguably intentional (the admin console generates its forms from it — see `admin/api.js:131-139`), but it should be a documented decision, not an accident. |
| **S6** | Low | `core/middleware.py` | `MAX_RECORDED_RESPONSE = 2 MB` — every idempotent response body up to 2 MB is persisted in `idempotency_requests`. | Response storage grows with traffic; retention is handled by `fn_sweep_concurrency_state`, but nothing forces the sweep to run. |

### 6.4 Performance findings

| ID | Severity | Location | Issue | Impact |
|---|---|---|---|---|
| **P1** | **High** | `services/catalog_service.py:360-372` | `reviews_summary()` selects up to 1,000 `rating` rows and computes count/average/distribution in Python — on every `GET /devices/{id}`. | The hottest page in the product does an unbounded-per-growth scan and transfers ~1,000 rows to produce 3 numbers. Should be an RPC with `AVG`/`COUNT`/`GROUP BY rating`. |
| **P2** | **High** | `services/catalog_service.py:386-396`, `services/site_service.py:226-229`, `routers/admin.py:213` and `:298` | N+1 count queries: one `count=true` request per category (`categories_with_counts`, `home_payload`), per brand (`list_brands`), and per category again in `admin_stats`. | The storefront home issues roughly 8–12 round-trips before it can render, most of them counts. A single `GROUP BY category_id` view or RPC removes the entire class. |
| **P3** | **High** | `core/db.py` (`get_auth_user`), `core/ai_client.py:43,74` | A new `httpx.AsyncClient` is constructed per call; there is no shared pool and no token cache. | Every authenticated request pays an extra TLS handshake + GoTrue round trip *before* the actual query. This is the single largest latency contributor on `/me/*` and any review write. |
| **P4** | Medium | `core/db.py` | No retry/backoff on transient `httpx` errors, and `httpx.HTTPError` is not mapped in `core/errors.py`. | A GoTrue or PostgREST blip surfaces as a generic 500 instead of a 502/503 with `Retry-After`. |
| **P5** | Medium | `services/vector_search.py:82-104`, `:113-137` | Similarity is computed in Python: up to 1,000 embedding rows per semantic query, and 500 knowledge chunks per RAG query, parsed and scored per request. | `pgvector` is installed and the data is shaped for it, but the ordering happens in the app. At a few thousand devices this becomes the slowest endpoint in the system. |
| **P6** | Low | `services/compare_service.py:265-270` | `asyncio.gather` over per-device `get_device_row` calls. | Correct and parallel — noted as the pattern the rest of the codebase should use (contrast C4). |
| **P7** | Low | `routers/admin.py:870`, `admin_content.py` | `GET /admin/stats` runs 24 count queries plus per-category counts on every console load and after every write (`refreshStats`). | The console's own dashboard is its most expensive endpoint. |

### 6.5 Middleware ordering bug

`main.py:133-136` documents the inbound order as `… → body cap → request context → idempotency → application`. Starlette wraps in reverse registration order, and the code registers `RequestContextMiddleware` **before** `IdempotencyMiddleware` (lines 137-138) — so idempotency is the *outer* layer and the real order is `… → body cap → idempotency → request context → application`.

Consequence: an idempotency short-circuit (428 missing key, 409 key reuse with a different body, 422 stored error) is returned **before** `RequestContextMiddleware` runs, so those responses carry no `x-request-id` and no cache policy. The comment and the code disagree; one of them should change. Moving `app.add_middleware(RequestContextMiddleware)` below the idempotency registration makes the code match the comment and fixes the missing request id.

### 6.6 Degradation design, and its cost

The "degrade, never fail" pattern is implemented in at least six places and is one of the best things in this codebase:

| Feature | Degraded behaviour |
|---|---|
| AI provider down | keyword search + template answer (`core/ai_client.py` returns `None`) |
| DB read-only | comparison returns without `session_id`; recommendation cache not written; card view served uncounted; audit row skipped; `/me` built from token claims |
| Migration 08 missing | card lookup falls back to a plain `SELECT` |
| Migration 09 missing | site copy = built-in defaults; category copy fields absent; writes refused with `503 migration_required` |
| Ranking lock held | `409 rank_busy` + `Retry-After` |
| Review already voted | `duplicate` status, unchanged count, no error |

The cost is that every one of these paths is untested (§9), and three of them fail *closed and permanently* (C2).

---

## 7. Frontend review (`frontend/`)

### 7.1 Shape and strengths

45 modules, 10,915 lines, React 18 + Vite 5. The storefront and the admin console are two applications sharing one build:

```
src/
├── App.jsx            hash router: /admin* → AdminApp, /search/* → SearchPage,
│                      /device/* → DevicePage, everything else → CategoryPage(slug)
├── lib/               api.js (apiGet, hrefs, formatPrice), useApi.js, supabaseClient.js
├── components/        Home + 4 sections, CategoryPage, DevicePage, SearchPage, PhoneCard,
│                      DataState, and 4 unreferenced components (see F2)
├── admin/             AdminApp.jsx + 8 section components + api.js + admin.css (1,104 lines)
└── styles/            global.css (1,524) split into pages/*.css
```

**The data layer discipline is the best thing here.** Every network read in the product goes through one of exactly two modules:

| Layer | Contract |
|---|---|
| `lib/api.js` | `API_BASE` from `VITE_API_BASE_URL`, trailing slash stripped; `apiGet(path, {params, signal})`; `ApiError` carries `status` + the backend's `{error:{code,message}}`; memoised `Intl.NumberFormat` for prices |
| `lib/useApi.js` | `stableKey` memoises the query string, `AbortController` cancels on unmount/dep change, returns `{data, error, loading, refetch}` |
| `admin/api.js` | same shape, plus `X-Admin-Key`, `describeError()` mapping `migration_required` → "apply migration X", `version_conflict` → "reload and retry", `admin_disabled` → "API key missing" |

A repository-wide scan for `fetch(` outside `lib/` and `admin/api.js` returns nothing. That is rare, and it is why the backend's "one device shape" work pays off — `PhoneCard` renders the same object whether it came from `/devices`, `/site/home`, `/compare` or `/me/history`.

Second strength: **no hardcoded catalog content.** Every page is derived from a response. `CategoryPage` gets theme colours, hero copy, ranking mode and members from `/site/categories/{slug}`; `DevicePage` iterates a 36-entry `SPEC_FIELDS` list and renders only rows that exist; `Home` renders hero copy and tiles from `/site/home`. Adding a device or a category in SQL changes the live site with no rebuild, and that claim actually holds.

### 7.2 Defect register

| ID | Severity | Location | Issue | Impact |
|---|---|---|---|---|
| **F1** | **High** | `index.html`, `App.jsx`, all pages | Hash routing (`#/category`, `#/device/…`) with a single static `<title>`/description in `index.html`. A scan for `document.title`, `useDocumentHead`, canonical, Open Graph or JSON-LD across `src/` returns **zero** matches. No `robots.txt`, no `sitemap.xml`, no prerender step. | Every URL a customer or crawler can reach is `index.html?…`; the crawler assigns one page and one title to the entire catalog. The project ships a 224-line SEO rulebook (`instruction/technical-architecture/02_REACT_AND_SEO_RULES.md`) mandating `fitTitle()` + `useDocumentHead({title, description, canonicalPath})`, plus a 162-line `instruction/helpers/seo-helpers.js` that implements it — and nothing imports either. This is the single largest gap between intent and implementation in the project. |
| **F2** | **High** | `src/app.js` (246), `Header.jsx`+`NavOverlay.jsx`+`Preloader.jsx`+`CustomCursor.jsx` (152), `useDebounced` (in `lib/useApi.js`) | Dead code, verified by import scan: each of these has **0 importers**. `app.js` is a vanilla-JS duplicate of `Home.jsx` that manipulates the DOM with global `gsap`/`Lenis`; `Home.jsx` reimplements the preloader, cursor and menu inline. | ~400 lines that must be read, reviewed and maintained by anyone touching the homepage, on top of the live implementation of the same features. It also makes the "no dead runtime paths" claim in §7.1 conditional on knowing which file wins. |
| **F3** | Medium | `lib/supabaseClient.js:3-4` | Production Supabase URL and a publishable key are hardcoded as `||` fallbacks (cross-ref **S3**). | A build without `VITE_SUPABASE_URL` silently targets the live project rather than failing. |
| **F4** | Medium | `src/admin/api.js:24-30` | Admin key persisted in `sessionStorage`, sent as `X-Admin-Key` (cross-ref **S2**). | The whole write surface is one shared secret with no per-person identity. |
| **F5** | Medium | `components/Home.jsx` (900) | One component owns the preloader, custom cursor, menu overlay, search panel, scroll dots and section animation, all as inline `useEffect` blocks with direct GSAP timelines. | The homepage cannot be tested, prefetched or reasoned about in isolation, and its animation code is duplicated by `app.js` (F2). Four extracted components for this already exist and are unused. |
| **F6** | Low | `App.jsx`, `vite.config.js` | No `React.lazy`, no dynamic `import()`, no manual chunking; the admin console ships in the storefront bundle. | A storefront visitor downloads the console's 1,104 lines of CSS and 8 admin modules. Cheap to fix, real bytes on mobile. |
| **F7** | Low | `src/styles/pages/dynamic.css:776` | Only **one** `prefers-reduced-motion` block exists, in a single stylesheet, while the storefront runs GSAP timelines, Lenis smooth scroll and video backgrounds. | Motion-sensitive visitors get the full choreography. |
| **F8** | Low | `components/CategoryPage.jsx`, `SearchPage.jsx` | Both duplicate header/search markup and paging logic (`category-pager` markup is written twice), and `SearchPage` re-implements the query state that `useDebounced` (dead, F2) was presumably meant to serve. | Small, self-inflicted duplication; the two pages will drift. |

### 7.3 Asset weight

| Directory | Size | Notes |
|---|---:|---|
| `frontend/public/media/` | 77.6 MB | 14 files, imported by `/media/...` URLs; includes `budget killer.mp4` **and** `budgetkiller.mp4` |
| `frontend/assets/` | 83.7 MB | 16 files; only `logo_2_bg_fornav.png` is imported anywhere in `src/` |
| `frontend/dist/` | 82.1 MB | Committed build output |
| **Total** | **~243 MB** | in a repository whose source is ~62,000 lines |

Five autoplaying MP4s load on the homepage, plus `soon.mp3`. None of them has a poster frame, a `<source>` fallback or a size/quality budget, and there is no `loading="lazy"` path because `<video autoplay>` bypasses it. On a mobile connection this is the dominant cost of the site — larger than every line of code combined.

---

## 8. Operations, tooling, documentation and legacy

### 8.1 Scripts — 12 files, and what each one actually proves

| Script | Purpose | Runs in CI? |
|---|---|---|
| `smoke_test.py` | End-to-end happy path over the live API | No |
| `apply_sql.py` | Ordered, repeatable migration runner with `--check` and a `DB_READ_ONLY` refusal | No |
| `audit_contracts.py` | Enforces "only `core/db.py` and `core/ai_client.py` open sockets" — a real architectural rule encoded as code | No |
| `audit_routes.py` | Route inventory vs. an expected list | No |
| `audit_schema_parity.py` | Response shape vs. Pydantic schema | No |
| `probe_rest_schema.py` | PostgREST schema discovery | No |
| `gen_db_reference.py` | Regenerates `DYNAMIC_DATABASE_API_REFERENCE.md` | No |
| `qa_admin_flow.py` | Console write path, create→fill→publish | No |
| `qa_concurrency.py` | Rank locking, version conflicts, holds | No |
| `qa_read_only_mode.py` | `DB_READ_ONLY` degradation | No |
| `qa_storefront_sync.py` | Admin write → storefront read propagation | No |
| `qa_*` cleanup | all use `try/finally` against the **real** project | — |

This is a genuinely good instinct — the scripts encode the exact contracts the code claims to honour, and `audit_contracts.py` is architectural enforcement rather than a lint rule. But all twelve require a live Supabase project, a running server, and `ADMIN_API_KEY`. None of them runs on push, on PR, or on a schedule.

### 8.2 Test and delivery engineering — the weakest area

| Missing | Consequence |
|---|---|
| Zero unit tests | `shape_device`, `build_scoreboard`, the recommendation scorer, `clean_search_term` and `slugify` are pure functions with no test anywhere |
| Zero integration tests | The migration-required, database-locked, rank-busy and duplicate-vote contracts (§6.6) are the codebase's most delicate logic and are entirely unverified |
| Zero frontend tests | No component test, no render test |
| No CI | No workflow file of any kind; the only gate before `main` is a developer's memory |
| No linter/formatter config | No `ruff`/`black`/`eslint`/`prettier`; `requirements.txt` has 5 runtime packages and no dev tooling, `package.json` has no `scripts.lint`/`test` |
| Committed build output | `frontend/dist/` (82.1 MB) is tracked, so build artifacts appear in diffs and in history |

`requirements.txt` pins exactly: `fastapi==0.115.6`, `uvicorn[standard]==0.34.0`, `httpx==0.28.1`, `pydantic==2.10.4`, `pydantic-settings==2.7.0`. Adding `pytest`, `pytest-asyncio`, `ruff` and `respx` is a one-line change that would unlock everything in §10.

### 8.3 Documentation and governance — the second-strongest area

4,153 lines across `instruction/` (platform specs, architecture rules, UI/motion system, preflight audit checklist, agent directives, 18 skill directories) plus 1,443 lines of project docs. `state of agent/tasks.json` tracks 28 items: **24 done, 3 in progress, 1 backlog**.

The gap is that governance is *documented* but not *enforced*: the SEO rulebook (§7.2 F1), the README's testing section, and the preflight audit checklist all describe work the repository does not contain. Documentation that describes an aspiration with the same voice as documentation that describes reality is worse than no documentation, because it reads as done.

### 8.4 Legacy `old site/` — 89 files, 27,686 lines

A complete PHP/MySQL implementation of the same product, superseded and not deployed. To its credit it is not a security disaster: passwords use `password_hash`/`password_verify` (no MD5), and `config.php` ships no real credentials (`root` / empty password, which is a local-dev placeholder). It is 45% of all lines in the repository and no longer part of any runnable path.

### 8.5 Repository hygiene

| Item | State |
|---|---|
| Tracked files | 325 |
| `.env` tracked | No — verified; only `.env.example` files are tracked |
| Service-role key in git | No |
| Publishable key hardcoded in source | Yes (`supabaseClient.js:4`) — designed to be public, but still a literal |
| Build output tracked | Yes (`frontend/dist/`, 82.1 MB) |
| Duplicate large binaries | Yes (`budget killer.mp4` / `budgetkiller.mp4`; unused `assets/*.mp4`) |
| Untracked | `goat.png`, `home.png` |
| Branch state | `main` = `origin/main` = `2fa3794`, clean |

---

## 9. Consolidated defect register

Everything from §6 and §7 in one place, ordered by what it costs if left alone.

| ID | Sev | Area | Defect | Fix | Effort |
|---|---|---|---|---|---|
| **T1** | High | Delivery | No tests, no CI, no linter | `pytest` + `respx` for the pure functions and the error contracts; one GitHub Actions job on `pytest -q` and `vite build`; add `ruff` | 2–3 days |
| **F1** | High | SEO | Hash routing, no per-page metadata, no sitemap | Migrate to history routing + `useDocumentHead` from the existing helper; prerender category/device routes; generate `sitemap.xml` + `robots.txt` | 3–5 days |
| **C1** | High | Correctness | Review creatable on an unpublished device (`devices.py:339`) | Add `"is_active": "is.true"` to the filters — one line | 5 min |
| **C2** | High | Correctness | Migration probes cached for process lifetime, in both directions | Re-probe on a TTL (or on the first `migration_required`); never cache a *failure* permanently | 2 h |
| **P1** | High | Perf | `reviews_summary` reads ≤1,000 rows per device page | RPC with `COUNT`/`AVG`/`GROUP BY rating` | 3 h |
| **P3** | High | Perf | New `httpx.AsyncClient` + GoTrue round trip per authenticated request | Module-level client + short-TTL token cache keyed by token hash | 4 h |
| **S1** | High | Security | f-string PostgREST filters on 4 paths | One `pg_literal()` helper (escape `"`, `,`, `(`, `)`, `\`) applied at every call site; reject control chars | 3 h |
| **S2** | High | Security | One static admin key for the whole write surface | Per-operator tokens (signed, short-lived) with `actor_id` written to `audit_log` | 2–3 days |
| **F2** | High | Maintenance | ~400 lines of unreachable frontend code | Delete `app.js` and the 4 unused components; keep `useDebounced` or delete it | 30 min |
| **P2** | High | Perf | N+1 count queries on home, categories, brands, admin stats | One `GROUP BY` view + a single stats RPC | 4 h |
| **C3** | Med | Correctness | `slugify("")` invents `device-<hex>` | Raise `422` | 10 min |
| **C4** | Med | Perf | Three sequential awaits in `activity_feed` | `asyncio.gather` | 10 min |
| **C5** | Med | Correctness | `upsert_scores` has no version precondition | Add `expected_version`, reuse `version_conflict` | 1 h |
| **S3** | Med | Security | Hardcoded production Supabase URL/key fallbacks | Delete the fallbacks; fail the build when the var is absent | 20 min |
| **S4** | Med | Security | Per-process rate limits and lockouts | Redis/Upstash counters, or document "single worker only" as a hard constraint | 1 day |
| **P4** | Med | Reliability | No retry; `httpx.HTTPError` unmapped | Retry transient errors twice; map to `502 upstream_unavailable` + `Retry-After` | 3 h |
| **P5** | Med | Perf | Cosine similarity in Python | `ORDER BY embedding <=> $1` through an RPC; `pgvector` is already installed | 1 day |
| **F5** | Med | Maintainability | 900-line `Home.jsx` with inline animation orchestration | Adopt the 4 existing extracted components; move timelines into one hook | 1 day |
| **F6** | Low | Perf | Admin console in the storefront bundle | `React.lazy` on `AdminApp` | 20 min |
| **F7** | Low | A11y | One `prefers-reduced-motion` block in one stylesheet | Disable GSAP/Lenis/video under the media query | 3 h |
| **C6** | Low | Cosmetic | Mojibake in two QA docstrings | Re-save as UTF-8 | 5 min |
| **C7** | Low | Correctness | Unguarded publish step in `create_device` | Audit row on the 502 path | 30 min |
| **S5** | Low | Security | `openapi.json` always public | Document it as intentional, or gate it and ship a static schema to the console | decision |
| **S6** | Low | Ops | 2 MB idempotent response storage, sweep not scheduled | Schedule `fn_sweep_concurrency_state` (pg_cron) | 1 h |
| **P7** | Low | Perf | 24-count `/admin/stats` | Single stats RPC | part of P2 |
| **D1** | Low | Hygiene | 243 MB media in git, incl. duplicates and the 82 MB `dist/` | `git rm -r --cached frontend/dist`; move media to external storage or LFS; delete the duplicate video | 1 h + rewrite decision |
| **D2** | Low | Docs | Standards describe work that was never done | Mark each rulebook item done/todo with evidence, or delete it | 2 h |

---

## 10. Prioritised roadmap

### P0 — do first (≈3 days, no architecture change)

1. **Add a test harness and one CI job.** `pytest`, `pytest-asyncio`, `respx`. Cover exactly: `shape_device`, `build_scoreboard`, the recommendation score blend, `clean_search_term`, `slugify`, and the four degradation contracts via a mocked gateway. Add `.github/workflows/ci.yml` running `pytest -q` and `npm run build`.
2. **Field-level fixes** (each independently shippable in minutes): C1 `is_active` on review creation, C3 `slugify` raising, C4 `asyncio.gather`, F2 deleting dead code, S3 deleting the hardcoded fallbacks, C6 re-saving the two scripts.
3. **`pg_literal()` helper for S1**, applied to `identifier_filters`, `in_filter`, `_candidate_filters` and the admin brand `ilike`. Add a unit test that a `"` and a `)` cannot escape.
4. **Fix the middleware order** in `main.py` (§6.5) so idempotency short-circuits carry `x-request-id`.

### P1 — the performance and indexability quarter (≈2 weeks)

5. `reviews_summary` → RPC (P1); category/brand count → one `GROUP BY` view (P2); `/admin/stats` → one RPC (P7).
6. Shared `httpx.AsyncClient` + token cache (P3), retry/backoff and `httpx` error mapping (P4).
7. **History routing + document head** using the existing `instruction/helpers/seo-helpers.js`: `useDocumentHead` on `Home`, `CategoryPage`, `DevicePage`, `SearchPage`; canonical per route; JSON-LD `Product` on device pages; generated `sitemap.xml`; `robots.txt`. Then prerender the category and device routes at build time.
8. Migration-probe TTL (C2) and `upsert_scores` version precondition (C5).

### P2 — hardening and hygiene (≈1 month, incremental)

9. Per-operator admin sessions with `actor_id` attribution in `audit_log` (S2) — the one change that turns the audit trail into an actual audit trail.
10. `pgvector` ordering through an RPC for semantic search (P5); schedule the idempotency sweep (S6).
11. Split `Home.jsx` onto the existing extracted components (F5); `React.lazy` the admin console (F6); honour `prefers-reduced-motion` (F7).
12. Remove `frontend/dist` from git, deduplicate media, decide the storage story (D1); reconcile the standards with reality (D2).

### What not to change

The ranking RPCs, the publish contract, the error envelope, the idempotency design, the column-level grants and `shape_device()` are the load-bearing parts of this system and they are correct. Every item above wraps around them; none replaces them.

---

## 11. Appendix

### A. Endpoint inventory — 101 routes across 12 routers

| Router | Routes | Surface |
|---|---:|---|
| `admin.py` | 21 | devices (create/update/publish/delete), brands, categories, scores, moderation, rules, price alerts, embeddings, stats |
| `admin_content.py` | 20 | categories + copy, manual ranks, spec sheets, pros/cons, features, USSD codes, users |
| `admin_site.py` | 4 | `GET/PUT/DELETE /admin/site/settings/{key}`, list |
| `ai.py` | 8 | semantic search, chat session start/turn, RAG query, sessions |
| `me.py` | 14 | profile, history, alerts, comparisons, cards, reviews, recommendations, activity feed |
| `devices.py` | 11 | list, featured, suggest, detail, similar, USSD, reviews (list/create/update/delete/vote) |
| `recommendations.py` | 5 | recommend, feed, feedback, cache |
| `categories.py` | 4 | list, detail, ranked members, stats |
| `site.py` | 4 | home, settings, category page, featured |
| `retail.py` | 4 | public card by code, view counter, owner list, revoke |
| `compare.py` | 3 | compare, history, replay |
| `brands.py` | 3 | list, detail, models |

Prefix `/api/v1`. Every write route additionally carries `require_admin_write()` and a named rate-limit budget.

### B. Environment matrix

**`backend/.env`** (46-line template, complete and accurate)

| Group | Keys |
|---|---|
| Application | `APP_ENV`, `APP_HOST`, `APP_PORT`, `CORS_ORIGINS`, `MAX_PAGE_SIZE` |
| Transport hardening | `ALLOWED_HOSTS`, `TRUSTED_PROXIES`, `MAX_REQUEST_BYTES`, `SECURITY_HEADERS`, `HSTS_MAX_AGE`, `ENABLE_DOCS` |
| Supabase (server-side only) | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` |
| Write lock | `DB_READ_ONLY` |
| Admin surface | `ADMIN_API_KEY`, `ADMIN_IP_ALLOWLIST`, `ADMIN_MAX_FAILED_ATTEMPTS`, `ADMIN_LOCKOUT_SECONDS` |
| AI (optional) | `OPENAI_API_KEY`, `OPENAI_CHAT_MODEL`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS` |

**`frontend/.env`** — `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`, `VITE_APP_ENV`. All four are read in exactly the places expected (`lib/api.js:13`, `admin/api.js:14`, `AdminApp.jsx:213`, `lib/supabaseClient.js:3-4`). No `.env` file is tracked in git.

Two notes: `ALLOWED_HOSTS=*` ships as the default, i.e. the `TrustedHostMiddleware` check is **off** until someone sets real domains — the template's own comment says so, but the default is the unsafe one. And `ENABLE_DOCS` being blank means docs follow `APP_ENV`, which is correct.

### C. How each claim in this report was verified

| Claim | Method |
|---|---|
| 101 endpoints, per-router distribution | `Select-String` over `backend/routers/*.py` for `@router.(get\|post\|put\|patch\|delete)` |
| Route ordering (`/devices/suggest` before `/{identifier}`) | Full read of `devices.py` |
| `is_active` missing at `devices.py:339` | Full read of `devices.py`; compared all 5 review handlers |
| Migration probes never re-probed | Full read of `catalog_service.py:25-49`, `site_service.py:49` |
| View filters `is_active` | `01_mobilemart_schema.sql:449` |
| Middleware order vs. comment | Read `main.py:126-156`; Starlette wraps in reverse registration order |
| `openapi_url` always exposed | `main.py:126-129` — only `/docs`, `/redoc` gated |
| Column-level grants, RLS hardening | Full text of `10_rls_hardening.sql` GRANT/REVOKE/policy statements |
| Frontend dead code | Import scan across `src/` — 0 importers for `app.js`, `Header`, `NavOverlay`, `Preloader`, `CustomCursor`; `main.jsx` imports only `App.jsx` + CSS |
| No SEO handling | Scan for `document.title`, `useDocumentHead`, `canonical`, `og:`, `application/ld+json` → 0 matches |
| No code splitting | Scan for `React.lazy`, `import(` → 0 matches |
| No tests, no CI, no linter | File scan (`test_*.py`, `*.test.*`, `.github/`, `ruff.toml`, `.eslintrc*`) → none; `requirements.txt` and `package.json` inspected |
| Media weight | Recursive size per directory (`public/media` 77.6 MB, `assets` 83.7 MB, `dist` 82.1 MB) |
| `.env` not tracked | `git ls-files` → only `.env.example` variants |
| Tracker status | `instruction/state of agent/tasks.json` — 24 done / 3 in progress / 1 backlog |

### D. Verification commands (run from repository root)

```powershell
# backend, from backend/
python -m compileall -q .                 # syntax only
python scripts/audit_contracts.py         # layer-boundary rule
python scripts/audit_routes.py            # 101-route contract
python scripts/apply_sql.py --check       # migrations pending? (needs SUPABASE_*)

# frontend, from frontend/
npm run build                             # the only gate that exists today

# repository hygiene
git ls-files | Measure-Object -Line         # 325
git ls-files -z | ForEach-Object { ... }    # files >5 MB
```

---

## Closing assessment

The engineering that is hardest to get right — concurrency-safe ranking, a versioned write contract, an honest publish bit, RLS that closes real escalations, and degradation paths that degrade instead of lying — has been done, and done deliberately. What is missing is the engineering that is *tedious*: a test suite, a pipeline, a document head, a connection pool. Those are the items on the roadmap above, and none of them requires reconsidering a single architectural decision this project made.

The one thing worth saying plainly: with zero tests and zero CI, and with ~40% of the repository being superseded code, the next significant change to this system is being made without a safety net — and the migration-required and concurrency contracts are precisely the kind of logic that fails silently rather than loudly. Fixing that is P0, and it costs three days.

---

## Remediation status

Every finding above, as one list. **Done** = the fix is in the tree and a command below proves it. **Partial** = the material risk is closed but a named piece of the finding remains. **Open** = not addressed, with the reason.

The body of this report is the original assessment and is left as written; this section is the live status.

Last updated: 2026-10-29 (third pass).

### Correctness (C)

| ID | Status | What changed | Where |
|---|---|---|---|
| C1 | **Done** | `create_review` now resolves the device with `is_active=is.true`, so a review cannot be accepted for an unpublished device. | `routers/devices.py` |
| C2 | **Done** | Permanent booleans replaced by TTL capability probes that heal themselves after a transient error and pick up a late migration without a restart. | `core/probes.py`, `catalog_service.py`, `site_service.py`, `services/audit.py`, `vector_search.py` |
| C3 | **Done** | `slugify()` raises `SlugError`; every caller answers 422 `slug_required` instead of inventing `device-<hex>`. | `core/utils.py`, `routers/admin.py`, `routers/admin_content.py` |
| C4 | **Done** | `activity_feed` awaits its three reads in one `asyncio.gather`. | `routers/me.py` |
| C5 | **Done** | `ScoresIn` carries an optional `version` precondition; a stale one answers 409 `version_conflict`. | `schemas/admin.py`, `routers/admin.py` |
| C6 | **Done** | No mojibake remains: `qa_concurrency.py` carries a real `§` and `_headers` a real `—`. Verified by grep for the byte sequences. | `scripts/`, `frontend/public/_headers` |
| C7 | **Done** | The publish step is wrapped: a failure writes a `device.publish.failed` audit row naming the untouched revision and answers 502 `device_unpublished`. | `routers/admin.py` |

### Security (S)

| ID | Status | What changed | Where |
|---|---|---|---|
| S1 | **Done** | Scalars are no longer quoted: `identifier_filters` whitelists a slug against `^[A-Za-z0-9._~-]{1,128}$` and sends an unmatchable `eq.` otherwise; the free-text paths (`q`, brand name) go through `clean_search_term`; `pg_literal` is now in-list only and *refuses* `"` and `\` instead of escaping them. | `core/utils.py`, `routers/admin.py`, `services/recommendation_engine.py` |
| S1a | **Done** | Regression found by the browser pass and fixed: the first S1 attempt quoted scalar filters (`eq."budget-killer"`), and PostgREST compares scalars *including* the quote characters — every category and device slug 404'd while UUIDs worked. Verified against the live API with a probe before and after (`eq."x"` → no rows, `eq.x` → match, `in.("a","b")` → strips quotes). Covered by `tests/test_utils.py`. | `core/utils.py`, `tests/test_utils.py` |
| S2 | **Done** | `POST /admin/session` exchanges an operator secret for an HMAC-signed token (`X-Admin-Token`); `audit_log.actor_label` records the operator. The shared `ADMIN_API_KEY` survives as break-glass and is audited as `shared-key`. | `core/admin_auth.py`, `routers/admin_session.py`, `services/audit.py`, `frontend/src/admin/api.js`, `AdminApp.jsx` |
| S3 | **Done** | Backend `supabase_url` defaults to empty and the app refuses to start without a data plane; the frontend client has no literal URL or key and is built lazily. | `core/config.py`, `frontend/src/lib/supabaseClient.js` |
| S4 | **Open** | Rate limits, the admin allowlist and the failure lockout are still per-process. Moving them to a shared store is an infrastructure decision (Redis / Postgres counters), not a code tidy-up, and is out of scope for this pass. Single-process deployments are unaffected; horizontal scaling multiplies every budget. | `core/ratelimit.py`, `core/deps.py` |
| S5 | **Done** | `openapi_url` stays public **by written decision**: the console generates its forms from it, it exposes field names and types but no data, and every write behind it still needs a credential. `/docs` and `/redoc` remain gated. | `main.py` |
| S6 | **Done** | Migration 11 schedules the sweep that retains `idempotency_requests` (`rmdu-sweep-concurrency`, every 5 minutes) so retention no longer depends on someone remembering. Pending the migration being applied. | `database/11_aggregate_rpcs_and_vector_search.sql` |

### Performance (P)

| ID | Status | What changed | Where |
|---|---|---|---|
| P1 | **Done** | `fn_reviews_summary(uuid)` returns count, average and the 1–5 distribution in one aggregate; the in-process 1,000-row scan is the fallback. | migration 11, `catalog_service.py` |
| P2 | **Done** | Three grouped reads replace three fan-outs: `vw_category_device_counts` (home tiles), `vw_brand_device_counts` (new in migration 11, `list_brands`), `fn_admin_stats` (`/admin/stats`). `category_device_counts_complete()` re-fans out only for the ids the view did not answer, because "0 phones" above three member cards is a lie, not a degradation. | migration 11, `catalog_service.py`, `site_service.py`, `routers/admin.py` |
| P3 | **Done** | Pooled `httpx.AsyncClient`s and a JWT-`exp`-clamped token cache; `/me/*` no longer pays a GoTrue round trip per request. | `core/db.py`, `core/ai_client.py` |
| P4 | **Done** | Conservative retry (reads always, writes only on connect errors) plus mapping of upstream failures to 502/503 with `Retry-After`. | `core/db.py`, `core/errors.py` |
| P5 | **Done** | `fn_match_device_embeddings` / `fn_match_knowledge_chunks` order in pgvector; the Python scan survives as a probe-gated fallback. | migration 11, `services/vector_search.py` |
| P6 | **N/A** | Already correct — the pattern the rest of the code follows. | `services/compare_service.py` |
| P7 | **Done** | `fn_admin_stats()` collapses the 24 counts plus per-category counts into one call; the fan-out remains behind a probe. | migration 11, `routers/admin.py` |

### Middleware ordering

| Status | What changed |
|---|---|
| **Done** | `RequestContextMiddleware` is now registered after `IdempotencyMiddleware`, so it is the outer layer and an idempotency short-circuit (428/409/422) carries `x-request-id` and the cache policy. `tests/test_app_contract.py` asserts the order. |

### Frontend (F) and hygiene (D)

| ID | Status | What changed | Where |
|---|---|---|---|
| F1 | **Done** | History routing replaces the hash: `parseRoute` reads `location.pathname`, links are intercepted, old `#/…` URLs are rewritten once on boot. `useDocumentHead` owns title/description/canonical/OG/Twitter and a JSON-LD block per route (WebSite, BreadcrumbList, Product; `noindex` for search and unknown paths). `robots.txt`, `_redirects` and `npm run sitemap` (generated from the live catalog) ship with it. | `lib/router.js`, `lib/head.js`, `App.jsx`, all pages, `index.html`, `public/`, `scripts/generate-sitemap.mjs` |
| F2 | **Done** | Deleted `src/app.js`, `Header`, `NavOverlay`, `Preloader`, `CustomCursor`, the five unused `sections/*`, `useDebounced` and an unused `Lenis` import — ~400 lines with zero importers. | `frontend/src` |
| F3 | **Done** | See S3. |
| F4 | **Done** | See S2. |
| F5 | **Done** | `Home.jsx` is 672 lines (from 922) and composes five chrome pieces plus the footer from `components/home/`: `Preloader`, `CustomCursor`, `SectionDots`, `HomeNavbar`, `HomeSidebar`, `HomeFooter`. Data (feature cards, social links) moved into the modules; the GSAP timeline still receives the same refs. | `components/Home.jsx`, `components/home/` |
| F6 | **Done** | The console is a `React.lazy` route behind `Suspense`. The build now emits a separate `AdminApp-*.js` / `AdminApp-*.css` chunk, so a storefront visitor no longer downloads the console. | `App.jsx`, build output |
| F7 | **Done** | `prefers-reduced-motion` is honoured in both places it has to be: `Home.jsx` returns before building a single GSAP timeline, and a global CSS block restores the `opacity: 0` initial states those timelines would have cleared (otherwise the hero would be blank). | `Home.jsx`, `styles/global.css` |
| F8 | **Done** | The page header is one `SiteNav` (category, device, search) and the pager is one `Pager` component used by `CategoryPage` and `SearchPage`; neither markup is written twice any more. | `components/SiteNav.jsx`, `components/Pager.jsx` |
| D1 | **Done** | `frontend/dist` untracked and ignored; `frontend/assets/` gone (13 byte-identical duplicates of `public/media/`, `logo_2_bg_fornav.png` moved, `logo_2.png` unreferenced); `budget killer.mp4` (24 MB) deleted after proving nothing references it — the SQL seed, the old site and the live `categories` rows all use `budgetkiller.mp4`. `public/media` went 77.6 MB → 55.6 MB, plus the 84 MB of `dist`/`assets`. | `.gitignore`, `public/media/` |

### Database (seed and migration state)

| Item | Status | What changed |
|---|---|---|
| Seed 05 targeted columns the schema does not have | **Fixed** | `05_seed_catalog_phones.sql` inserted `brands (name, slug, …)` with `ON CONFLICT (slug)`, resolved brand ids `WHERE slug = …`, wrote `devices.release_date` and `device_pros_cons.text`. Schema 01 has none of those — `brands.name` is the unique key, the column is `launch_date`, the copy column is `description` — so the seed aborted on its first statement and the storefront stayed at `brands=0, devices=0`. Now keyed on `name`, `launch_date`, `description` + `importance`, with a preflight that names migration 01 when the categories are missing, and a pros/cons block that clears its own rows first (the table has no natural key). |
| Seeding without a `psql` connection | **Done** | `backend/scripts/seed_demo_catalog.py` writes the same seven devices through PostgREST with the service-role key, upserting on each table's natural key, `--dry-run` supported. This is how the live project was populated in this pass: `stats {devices: 7, brands: 8, categories: 5}`, every tile counting its ranked members. |
| Demo seed left rank holes and one dead image | **Fixed** | `fn_shift_category_ranks()` (migration 06) makes room by sliding every sibling with `rank >= NEW.rank` down one slot, so it assumes a dense list and in-order inserts. The first seeder posted rank 2 before rank 1, which pushed Gaming Guru and Camera Champ to `#1, #3` with a hole at 2; re-running it over an existing `{1,2,3}` inflated the list instead. Both seeders now clear their own `device_categories` rows and insert ascending by `(category, rank)`, and section 7 of 05 does the same. One Unsplash id (`1511707171634-…`) now 404s, so the Redmi card fell back to "RN" initials; it is replaced by `1592899677977-…` in the seed SQL and the REST seeder. Verified live: dense `1,2` and `1,2,3` in all five categories, every card photo returning 200. |
| `apply_sql.py --check` stopped at migration 10 | **Done** | The checklist now includes migration 11 (`audit_log.actor_label`, both count views, both indexes, all four RPCs) plus a `view` probe kind, so "fully migrated" finally means "11 applied". |
| Live project migration state | **Known** | 01–04, 06 and 07 are applied; 08 (`review_votes` and the atomic RPCs), 09, 10 and 11 are absent. The API degrades rather than fails, so the storefront renders with default copy and fallback queries — but the P1/P2/P5/P7 win and the per-operator audit label are not live yet. `DATABASE_URL` still carries `[YOUR-PASSWORD]`, so `apply_sql.py` cannot run from this machine; `database/implement.md` now carries the full 01→11 order. |

### Test and delivery engineering (§8.2)

| Item | Status | Evidence |
|---|---|---|
| Unit + integration tests | **Done** | 91 tests in `backend/tests/`, offline against `httpx.MockTransport` — no live project, no credentials. |
| Linter config | **Done** | `backend/pyproject.toml` (`ruff` F + E9); `ruff check .` is clean. |
| Dev dependencies | **Done** | `backend/requirements-dev.txt`. |
| CI | **Done** | `.github/workflows/ci.yml` runs `ruff check` + `pytest` and a production `npm run build` on every push and pull request. |
| Committed build output | **Done** | `frontend/dist` untracked and gitignored. |
| Live QA scripts in CI | **Partial** | Deliberate. `smoke_test.py` and the `qa_*` suites need a real Supabase project and an admin key; a CI that needs production credentials is a CI nobody runs on a fork. They stay a manual pre-release gate, which is what they already were. |
| Live storefront walked in a browser | **Done** | After seeding: home tiles count their members (3/2/2/2/2) with the right names, `/budget-killer` and `/gaming-guru` rank `#1…#n` with prices and scores, `/device/redmi-note-13-pro-plus-5g` renders the full sheet, verdict and pros/cons, `/search` returns 7 rows and `/search/redmi` one, empty states read correctly, zero console errors and no failed requests. Result pages now carry a visually hidden `h1` so the outline is navigable. |

### Gates that prove the above

```powershell
# backend, from backend/
python -m pytest                            # 91 passed
python -m ruff check .                      # All checks passed!
python -c "import main; main.app.openapi()"  # 113 routes, no import errors

# frontend, from frontend/
npm run build                               # exit 0; separate AdminApp chunk
```

### What still needs a human or a live environment

1. **Apply `database/08_atomic_counters_votes_and_dense_ranks.sql`, `09_storefront_copy_and_site_settings.sql`, `10_rls_hardening.sql` and `11_aggregate_rpcs_and_vector_search.sql`** (in that order, from the Supabase SQL editor or any `psql` with the real password). Until then every P1/P2/P5/P7 path and the new `audit_log.actor_label` run on their fallback — the code is written to degrade, not to fail, which is why the win is invisible until the SQL lands. The `rmdu-sweep-concurrency` cron job also only exists after this. `python scripts/apply_sql.py --check` names exactly what is missing.
2. **Move the rate limiter to a shared store** before running more than one uvicorn worker (S4).
3. **Re-run `smoke_test.py` and `qa_*.py` against the live project**, which is the only proof that the RPC-first paths behave on real rows. It is also the gate that would have caught the S1 quoting regression before a browser did.
4. **Push.** Nothing in this pass is committed: the working tree is the change.
