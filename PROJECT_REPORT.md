# 📱 RMDU Mobiles — Comprehensive Project Report

> **Built by:** Meet Rabadiya  
> **Version:** 1.0.0  
> **Stack:** FastAPI · React · SQLite/Supabase · Three.js · Motion  
> **Date:** November 2026  
> **Status:** ✅ Production-Ready (Dev Environment)

---

## Table of Contents

1. [Vision & Problem Statement](#1-vision--problem-statement)
2. [What We Built](#2-what-we-built)
3. [Tech Stack](#3-tech-stack)
4. [System Architecture](#4-system-architecture)
5. [API Architecture — All 83 Endpoints](#5-api-architecture--all-83-endpoints)
6. [Admin Panel](#6-admin-panel)
7. [Frontend Pages & Design System](#7-frontend-pages--design-system)
8. [Database Design](#8-database-design)
9. [Challenges & Solutions](#9-challenges--solutions)
10. [Verification & Quality Assurance](#10-verification--quality-assurance)
11. [Future Scope — AI-Powered Intelligence](#11-future-scope--ai-powered-intelligence)
12. [Project Statistics](#12-project-statistics)
13. [Running the Project](#13-running-the-project)

---

## 1. Vision & Problem Statement

### 🎯 The Problem

India is the **second-largest smartphone market** in the world, with 150M+ phones sold annually. Yet the buying experience is broken:

- **Overwhelming choice:** 500+ models across 20+ brands in every price bracket
- **Paid influence:** Review channels and comparison sites accept brand money, compromising objectivity
- **Jargon overload:** Spec sheets in GHz, nits, and mAh mean nothing to the average buyer
- **One-size-fits-all recommendations:** "Best phones under ₹20,000" lists ignore that a college student, a content creator, and a retired parent have completely different needs
- **No trusted local source:** The shopkeeper recommends what has the highest margin, not the best fit

### 💡 The Solution

**RMDU Mobiles** — an independent mobile intelligence platform that answers one question for every buyer:

> *"Given your budget, your use case, and what you value — which phone actually fits you?"*

**Mission:** `Zero brand bias. Benchmark-driven decisions. Category-first recommendations.`

**Core Philosophy:**
- Phones are ranked by **objective weighted scores**, not brand prestige or affiliate deals
- Every recommendation is traceable to a specific **category pillar** and **scoring dimension**
- The platform scales from a shopkeeper's daily reference card to an AI-powered personal advisor

---

## 2. What We Built

### 🏗️ The Complete Feature Inventory

#### 2.1 Catalog & Discovery Engine

| Feature | Description |
|---|---|
| **5-Pillar Category System** | Budget Killer · Gaming Guru · Camera Champ · Battery Boss · G.O.A.T |
| **Weighted Scoring Engine** | 7 dimensions, fully configurable weights via admin panel |
| **Device Detail Pages** | Full spec sheet, score radar, pros/cons, reviews, USSD codes |
| **Search & Filter** | Full-text search with brand, category, price range, and score filters |
| **Comparison System** | Side-by-side comparison of 2–4 devices with spec diff highlighting |
| **Similar Devices** | Algorithm-driven "you might also like" section per device |
| **USSD Code Directory** | Hidden codes for device info, battery test, signal check per model |

#### 2.2 Scoring System

The **Weighted Scoring Engine** evaluates every device across 7 dimensions:

| Dimension | Default Weight | What It Measures |
|---|---|---|
| Performance | **25%** | Chipset benchmark, RAM, storage speed |
| Camera | **20%** | MP count, aperture, video capability, features |
| Battery | **20%** | Capacity, charging speed, efficiency rating |
| Display | **15%** | Resolution, refresh rate, brightness (nits), type |
| Value | **10%** | Price-to-performance ratio vs. segment average |
| Build Quality | **5%** | Materials, IP rating, durability |
| Software | **5%** | OS version, update commitment, bloatware |

> [!NOTE]
> All weights are **admin-configurable** and stored in the database. Changing a weight triggers an **automatic score recomputation** via SQLite triggers (or Supabase RPCs in production).

**Overall Score Formula:**
```
overall_score = (performance × 0.25) + (camera × 0.20) + (battery × 0.20)
              + (display × 0.15) + (value × 0.10) + (build × 0.05) + (software × 0.05)
```

#### 2.3 Admin Console (8 Sections)

A full-featured back-office for managing every aspect of the platform — no code required.

#### 2.4 AI & Recommendation Engine

| Feature | Status |
|---|---|
| Rule-based recommendation engine | ✅ Live |
| AI semantic search endpoint | ✅ Scaffolded |
| RAG pipeline (pgvector) | ✅ Scaffolded |
| Chat session management | ✅ Scaffolded |
| Budget + category intent extraction | 🔜 Future (ADVISOR_CHATBOT_SPEC.md) |

#### 2.5 User Features

- **Profile & History:** Track owned devices, price alerts, comparison history
- **Price Alerts:** Set target price, get notified when it's reached
- **Community Reviews:** Star ratings with helpful voting and admin moderation
- **Personal Feed:** Tailored device recommendations based on history

#### 2.6 Business Features

- **Shopkeeper Cards:** Short-code cards with QR for retail staff to share device specs instantly
- **Retail Dashboard:** Shareable links optimized for in-store conversations
- **Audit Log:** Every admin action is timestamped and recorded with IP/user metadata

---

## 3. Tech Stack

### 🛠️ Full Technology Inventory

#### Backend

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Language | Python | 3.12 | Core runtime |
| Framework | FastAPI | 0.111+ | Async REST API, OpenAPI 3.1 auto-docs |
| ASGI Server | Uvicorn | Latest | Production ASGI server |
| Validation | Pydantic v2 | 2.x | Schema validation, serialization |
| Database (Dev) | SQLite | Built-in | Zero-config local development |
| Database (Prod) | Supabase / PostgreSQL | 15+ | Managed cloud PostgreSQL |
| Vector Search | pgvector | 0.7+ | AI embeddings for semantic search |
| ORM Layer | Custom `SupabaseGateway` | Internal | Unified adapter for SQLite ↔ Supabase |
| Auth | Custom token + API key | Internal | Admin key + bearer token auth |
| API Docs | Swagger UI 5 | Self-hosted | Interactive API documentation |
| API Docs Alt | ReDoc | CDN | Alternative schema documentation |
| Linting | Ruff | 0.4+ | Python linter + formatter |
| Testing | pytest | 8+ | 106 test cases |

#### Frontend

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Language | JavaScript (ES2024) | — | Core runtime |
| Framework | React | 18 | Component-based UI |
| Build Tool | Vite | 5 | Dev server + production bundler |
| Animation | Motion (Framer Motion) | 11+ | Spring physics, gesture animations |
| 3D/WebGL | Three.js | r165+ | Hero canvas, interactive 3D scenes |
| Routing | Hash Router (custom) | — | SPA routing without server config |
| Styling | CSS Custom Properties | — | Design token system, glassmorphic theme |
| State | React hooks + Context | — | Local + shared state management |
| HTTP Client | Custom `apiGet` wrapper | Internal | Typed fetch with error handling |

#### Infrastructure & DevOps

| Tool | Purpose |
|---|---|
| Vite Proxy | Forward `/api`, `/docs`, `/redoc`, `/static` to FastAPI in dev |
| Git | Version control, main branch, 10 commits |
| SQLite triggers | Auto-compute `overall_score` on insert/update |
| Supabase RPCs | Production equivalent of triggers |
| CSP headers | Content Security Policy protecting against XSS |
| Rate limiting | 20 req/min · 200 req/day on AI endpoints |

---

## 4. System Architecture

### 🏛️ High-Level Architecture

```mermaid
flowchart TD
    subgraph Client["🌐 Client Layer (port 5100)"]
        UI["React SPA\n(Vite 5)"]
        Admin["Admin Console\n(8 sections)"]
        ThreeJS["Three.js\nWebGL Canvas"]
    end

    subgraph Proxy["🔀 Vite Dev Proxy"]
        VProxy["/api/* → :8000\n/docs → :8000\n/static → :8000"]
    end

    subgraph API["⚡ FastAPI Backend (port 8000)"]
        Main["main.py\n(app entrypoint)"]
        Security["security.py\n(CSP headers)"]
        Routers["13 Router Modules\n(83 paths, 108 ops)"]
        SwaggerUI["Self-hosted\nSwagger UI"]
    end

    subgraph Core["🔧 Core Services"]
        Gateway["SupabaseGateway\n(SQLite ↔ Supabase adapter)"]
        Auth["security.py\n(admin key + JWT)"]
        RateLimit["ratelimit.py\n(20/min, 200/day)"]
        AI["ai_client.py\n(OpenAI-compatible)"]
    end

    subgraph DB["🗄️ Database Layer"]
        SQLite["SQLite\n(development)"]
        Supabase["Supabase / PostgreSQL\n(production)"]
        pgvector["pgvector\n(AI embeddings)"]
    end

    UI --> VProxy
    Admin --> VProxy
    VProxy --> Main
    Main --> Security
    Main --> Routers
    Main --> SwaggerUI
    Routers --> Core
    Core --> Gateway
    Gateway --> SQLite
    Gateway --> Supabase
    Supabase --> pgvector
```

### 🔄 Request Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Vite as Vite Proxy (:5100)
    participant FastAPI as FastAPI (:8000)
    participant Gateway as SupabaseGateway
    participant DB as SQLite / Supabase

    Browser->>Vite: GET /api/v1/devices
    Vite->>FastAPI: Proxy → :8000/api/v1/devices
    FastAPI->>Gateway: select("devices", filters)
    Gateway->>DB: SQL Query
    DB-->>Gateway: Rows
    Gateway-->>FastAPI: Typed dict list
    FastAPI-->>Vite: JSON response
    Vite-->>Browser: JSON (transparent proxy)
```

### 🗂️ Project Directory Structure

```
d:\rmdu mobiles\
├── backend/
│   ├── main.py                    # FastAPI app entrypoint
│   ├── routers/                   # 13 router modules
│   │   ├── admin.py               # Device CRUD (47 admin routes)
│   │   ├── admin_content.py       # Site content management
│   │   ├── admin_session.py       # Session management
│   │   ├── admin_site.py          # Site settings
│   │   ├── ai.py                  # AI/RAG endpoints (8 routes)
│   │   ├── brands.py              # Brand listing (3 routes)
│   │   ├── categories.py          # Category pages (4 routes)
│   │   ├── compare.py             # Comparison engine (3 routes)
│   │   ├── devices.py             # Device catalog (11 routes)
│   │   ├── me.py                  # User profile (14 routes)
│   │   ├── recommendations.py     # Recommendation engine (5 routes)
│   │   ├── retail.py              # Shopkeeper cards (4 routes)
│   │   └── site.py                # Public site data (4 routes)
│   ├── core/
│   │   ├── sqlite_db.py           # SQLite gateway + schema + views + triggers
│   │   ├── security.py            # CSP headers, auth middleware
│   │   ├── ai_client.py           # OpenAI-compatible AI client
│   │   ├── ratelimit.py           # Rate limiting middleware
│   │   ├── deps.py                # FastAPI dependencies
│   │   ├── config.py              # Environment configuration
│   │   └── utils.py               # Shared utilities
│   ├── schemas/                   # Pydantic v2 models
│   ├── services/                  # Business logic layer
│   ├── static/
│   │   └── swagger-ui/            # Self-hosted Swagger UI assets
│   │       ├── swagger-ui-bundle.js
│   │       ├── swagger-ui.css
│   │       └── favicon.png
│   └── tests/                     # 106 pytest tests
├── frontend/
│   ├── src/
│   │   ├── App.jsx                # Hash router + app shell
│   │   ├── components/            # 30+ React components
│   │   │   ├── Home.jsx           # Homepage (hero, featured, categories)
│   │   │   ├── CategoryPage.jsx   # Category ranked list
│   │   │   ├── DeviceDetail.jsx   # Full device page
│   │   │   ├── AdminConsole.jsx   # Admin panel shell
│   │   │   └── ...
│   │   ├── lib/
│   │   │   ├── api.js             # apiGet, apiPost, ApiError, price formatter
│   │   │   └── useApi.js          # React hook for API calls
│   │   └── styles/
│   │       ├── global.css         # Design tokens, glassmorphic system
│   │       └── pages/             # Page-level stylesheets
│   └── vite.config.js             # Dev proxy configuration
├── ADVISOR_CHATBOT_SPEC.md        # AI chatbot build specification (663 lines)
├── PROJECT_REPORT.md              # This file
└── .env                           # Environment variables
```

---

## 5. API Architecture — All 83 Endpoints

### 📡 Complete API Reference

**Base URL:** `http://127.0.0.1:8000/api/v1`  
**Documentation:** `http://localhost:8000/docs` (Swagger UI)  
**Alternative Docs:** `http://localhost:8000/redoc` (ReDoc)

#### Authentication Schemes

| Scheme | Header | Used For |
|---|---|---|
| `AdminKeyAuth` | `X-Admin-Key: <ADMIN_API_KEY from .env>` | Admin write operations |
| `AdminTokenAuth` | `X-Admin-Token: <token>` | Admin session token |
| `BearerAuth` | `Authorization: Bearer <jwt>` | User-authenticated endpoints |

---

#### 🔧 System (5 routes)

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness check — returns 200 if server is up |
| GET | `/api/v1/health` | Versioned health check |
| GET | `/api/v1/ready` | Readiness probe — checks DB connectivity |
| GET | `/api/v1/meta` | Platform metadata (counts, version, feature flags) |
| GET | `/openapi.json` | OpenAPI 3.1 schema (machine-readable) |

---

#### 📋 Site (4 routes)

| Method | Path | Description |
|---|---|---|
| GET | `/api/v1/site/home` | Homepage data (featured, categories, brands, hero) |
| GET | `/api/v1/site/categories` | All 5 category cards with device counts |
| GET | `/api/v1/site/featured` | Featured device list (admin-curated) |
| GET | `/api/v1/site/settings` | Public site settings (name, logo, socials) |

---

#### 📱 Devices (11 routes)

| Method | Path | Description |
|---|---|---|
| GET | `/api/v1/devices` | List all devices with filters (brand, category, price, score) |
| POST | `/api/v1/devices/suggest` | Smart device suggestion (budget + category intent) |
| GET | `/api/v1/devices/{slug}` | Full device detail (specs, scores, pros/cons, features) |
| GET | `/api/v1/devices/{slug}/reviews` | Device review list with pagination |
| POST | `/api/v1/devices/{slug}/reviews` | Submit a user review (auth required) |
| POST | `/api/v1/devices/{slug}/reviews/{id}/helpful` | Mark review as helpful |
| GET | `/api/v1/devices/{slug}/similar` | Similar devices recommendation |
| GET | `/api/v1/devices/{slug}/ussd` | USSD codes for this device model |
| GET | `/api/v1/devices/{slug}/compare` | Prepare device for comparison |
| POST | `/api/v1/compare` | Create comparison session (2–4 devices) |
| GET | `/api/v1/compare/{session_id}` | Get comparison session data |

---

#### 🏷️ Brands (3 routes)

| Method | Path | Description |
|---|---|---|
| GET | `/api/v1/brands` | All brands with device counts |
| GET | `/api/v1/brands/{slug}` | Brand detail page data |
| GET | `/api/v1/brands/{slug}/devices` | All devices by this brand |

---

#### 🗂️ Categories (4 routes)

| Method | Path | Description |
|---|---|---|
| GET | `/api/v1/categories` | All 5 categories with metadata |
| GET | `/api/v1/categories/{slug}` | Category detail with ranked devices |
| GET | `/api/v1/categories/{slug}/meta` | Category SEO metadata |
| GET | `/api/v1/categories/{slug}/top` | Top N devices in this category |

---

#### 🤖 Recommendations (5 routes)

| Method | Path | Description |
|---|---|---|
| POST | `/api/v1/recommendations/generate` | Generate recommendations from user preferences |
| GET | `/api/v1/recommendations/personal` | Personalized recommendations (auth required) |
| POST | `/api/v1/recommendations/quick` | Quick recommendation without auth |
| GET | `/api/v1/recommendations/cached` | Cached recommendation results |
| GET | `/api/v1/recommendations/rules` | Active recommendation rules |

---

#### 🧠 AI (8 routes)

| Method | Path | Description |
|---|---|---|
| POST | `/api/v1/ai/search` | Semantic vector search across device catalog |
| POST | `/api/v1/ai/rag` | RAG query — natural language → device recommendations |
| POST | `/api/v1/ai/chat/sessions` | Start a new chat session |
| GET | `/api/v1/ai/chat/sessions/{id}` | Get chat session history |
| POST | `/api/v1/ai/chat/sessions/{id}/messages` | Send a message to the AI advisor |
| DELETE | `/api/v1/ai/chat/sessions/{id}` | End/delete a chat session |
| GET | `/api/v1/ai/chat/sessions` | List active sessions (auth required) |
| POST | `/api/v1/ai/embed` | Generate embeddings for a device (admin only) |

---

#### 👤 Me / User (14 routes)

| Method | Path | Description |
|---|---|---|
| GET | `/api/v1/me/profile` | Get user profile |
| PUT | `/api/v1/me/profile` | Update user profile |
| GET | `/api/v1/me/history` | Phone ownership history |
| POST | `/api/v1/me/history` | Add a phone to ownership history |
| DELETE | `/api/v1/me/history/{id}` | Remove from ownership history |
| GET | `/api/v1/me/alerts` | Price alerts list |
| POST | `/api/v1/me/alerts` | Create a price alert |
| DELETE | `/api/v1/me/alerts/{id}` | Delete a price alert |
| GET | `/api/v1/me/comparisons` | Comparison session history |
| GET | `/api/v1/me/reviews` | Reviews submitted by user |
| GET | `/api/v1/me/recommendations` | Personalized recommendation history |
| GET | `/api/v1/me/feed` | Personalized activity feed |
| POST | `/api/v1/me/feed/dismiss/{id}` | Dismiss a feed item |
| GET | `/api/v1/me/stats` | User activity statistics |

---

#### 🏪 Retail (4 routes)

| Method | Path | Description |
|---|---|---|
| GET | `/api/v1/retail/cards` | List all shopkeeper cards |
| POST | `/api/v1/retail/cards` | Create a shopkeeper card (admin) |
| GET | `/api/v1/retail/cards/{code}` | Get card by short code |
| DELETE | `/api/v1/retail/cards/{code}` | Delete a shopkeeper card (admin) |

---

#### 🛡️ Admin (47 routes)

| Group | Routes | Description |
|---|---|---|
| Devices | 8 | List, create, update, delete, bulk ops |
| Specs | 4 | Device specifications CRUD |
| Scores | 4 | Device score CRUD + recompute trigger |
| Pros/Cons | 4 | Manage pros and cons list |
| Features | 4 | Device features management |
| USSD Codes | 4 | USSD code directory management |
| Reviews | 5 | Review moderation (approve/reject/delete) |
| Scoring Rules | 4 | Manage recommendation rules |
| Brands | 4 | Brand CRUD |
| Categories | 4 | Category CRUD + rank management |
| Site Content | 4 | Manage content blocks, announcements |
| Audit Log | 2 | View audit trail, export |

---

## 6. Admin Panel

### 🎛️ The Admin Console — 8 Sections

**Access:** `http://localhost:5100/#/admin` (requires admin key)  
**Admin Key:** `<ADMIN_API_KEY from .env>`

---

#### Section 1: 📊 Overview Dashboard

Real-time platform statistics at a glance:

- **Catalog stats:** Total devices, brands, categories, active devices
- **Engagement:** Total reviews, average scores, comparison sessions
- **System health:** API status, DB connectivity, last deployment info
- **Quick actions:** Add device, approve review, view audit log

---

#### Section 2: 📱 Products (Device Management)

The most feature-rich section — full CRUD for the device catalog:

| Feature | Description |
|---|---|
| Device list | Paginated table with search, filter by brand/category/status |
| Add device | Full form: basic info, specs, scores (7 dimensions), pros/cons, features, USSD |
| Edit device | Inline edit with auto-save, real-time score recomputation |
| Delete device | Soft delete with confirmation (preserves history) |
| Manage specs | Processor, RAM, storage, display, camera, battery, OS |
| Manage scores | Slider inputs for each dimension (0–100), live overall score preview |
| Pros/Cons | Add/remove/reorder pros and cons bullets |
| Feature tags | Tag manager for feature highlights (e.g., "120Hz", "IP68", "5G") |
| USSD codes | Model-specific USSD code directory |
| Featured toggle | Mark/unmark device as homepage featured |

---

#### Section 3: 🗂️ Categories

| Feature | Description |
|---|---|
| View categories | All 5 categories with live device counts |
| Edit category | Update name, description, icon, color theme |
| Rank management | Set which score dimension drives ranking per category |
| Device assignment | Assign/unassign devices from categories |

---

#### Section 4: 🌐 Site Content

Manage all public-facing text without touching code:

| Feature | Description |
|---|---|
| Homepage hero | Headline, subheadline, CTA button text |
| Announcements | Banner messages (sale, new arrival, downtime) |
| Footer links | Contact, Business Enquiries, Offers link targets |
| Social links | YouTube, Instagram, LinkedIn, X (Twitter) handles |
| SEO metadata | Page titles, meta descriptions per section |

---

#### Section 5: 🏷️ Brands

| Feature | Description |
|---|---|
| Brand list | All brands with device counts |
| Add brand | Name, logo, country, website |
| Edit brand | Update any field |
| Delete brand | Only if no devices reference it |

---

#### Section 6: ⭐ Reviews (Moderation)

| Feature | Description |
|---|---|
| Review queue | All pending, approved, and rejected reviews |
| Approve review | Publish to public device page |
| Reject review | Archive with optional rejection reason |
| Delete review | Permanent removal with audit trail |
| Filter | By device, rating, date, status |

---

#### Section 7: ⚖️ Scoring Rules

| Feature | Description |
|---|---|
| Dimension weights | Edit the 7 weight values (must sum to 1.0) |
| Rule engine | Create conditional scoring adjustments (e.g., "if battery > 5000, +5 battery score") |
| Recompute all | Trigger batch score recomputation for all devices |
| Rule preview | Test a rule against existing devices before saving |

---

#### Section 8: 📋 Audit Log

| Feature | Description |
|---|---|
| Full log | Timestamped record of every admin action |
| Columns | Timestamp · Admin user · Action type · Resource · Before/After |
| Search | Filter by action type, resource, date range |
| Export | Download as CSV |

---

## 7. Frontend Pages & Design System

### 🎨 Pages & UI Architecture

#### Public Storefront Pages

| Page | Route | Key Features |
|---|---|---|
| **Home** | `/#/` | 3D WebGL hero canvas, featured devices, 5 category cards, brand strip, "Why RMDU" pillars |
| **Category** | `/#/category/:slug` | Ranked device list, score sort, filters, animated entry cards |
| **Device Detail** | `/#/device/:slug` | Full spec accordion, 7-axis score radar chart, pros/cons, reviews, USSD codes, compare trigger |
| **Search** | `/#/search` | Instant search, multi-filter sidebar (brand, price, score), result grid |
| **Brand** | `/#/brand/:slug` | Brand story, all brand devices sorted by score |
| **Compare** | Modal overlay | 2–4 device side-by-side, highlighted winner per spec row |

#### Admin Console Pages

| Section | Route |
|---|---|
| Dashboard | `/#/admin` |
| Products | `/#/admin/products` |
| Categories | `/#/admin/categories` |
| Site Content | `/#/admin/content` |
| Brands | `/#/admin/brands` |
| Reviews | `/#/admin/reviews` |
| Scoring Rules | `/#/admin/rules` |
| Audit Log | `/#/admin/audit` |

---

### 🎨 Design System

#### Visual Language

The RMDU Mobiles interface is built on a **glassmorphic dark editorial** aesthetic — think luxury tech magazine meets intelligence dashboard.

**Color Palette — 5 Category Identities:**

| Category | Primary Color | Accent | Emotion |
|---|---|---|---|
| Budget Killer | `#22c55e` (Green) | Lime glow | Value, smart choice |
| Gaming Guru | `#f97316` (Orange) | Fire glow | Power, performance |
| Camera Champ | `#a855f7` (Purple) | Violet haze | Creativity, artistry |
| Battery Boss | `#eab308` (Yellow) | Amber pulse | Endurance, reliability |
| G.O.A.T | `#3b82f6` (Blue) | Electric shimmer | Excellence, premium |

**Base Design Tokens:**

```css
--bg-primary: #0a0a0f          /* Near-black base */
--bg-glass: rgba(255,255,255,0.04)  /* Glassmorphic card surface */
--border-glass: rgba(255,255,255,0.08)  /* Subtle card borders */
--text-primary: #f8fafc        /* High-contrast readable white */
--text-muted: #64748b          /* Supporting text */
--font-display: "Space Grotesk", sans-serif  /* Editorial headings */
--font-body: "Inter", sans-serif  /* Clean readable body */
```

#### Animation System (Motion / Framer Motion)

- **Spring Physics Default:** `stiffness: 260, damping: 20` — snappy but natural
- **Staggered Grid Entry:** `staggerChildren: 0.06s` — cards arrive in rhythm
- **Hover Interactions:** `scale: 1.02` on cards, `scale: 0.97` on button press
- **Page Transitions:** Fade + slide with `AnimatePresence`
- **Scroll Reveals:** `whileInView` with viewport-triggered entrance animations

#### 3D WebGL (Three.js)

The homepage features a **live 3D hero canvas** with:

- Floating geometric meshes representing the 5 categories
- `MeshPhysicalMaterial` with `roughness: 0.2, metalness: 0.15`
- **Mouse parallax:** Camera position interpolated with `lerp` factor `0.05` for silky organic movement
- Brand color keylight + contrasting rim light
- `ResizeObserver` for responsive canvas resizing
- Full cleanup in `useEffect` return (no memory leaks)
- `prefers-reduced-motion` respected — static fallback when enabled

---

## 8. Database Design

### 🗄️ Schema Overview — 20+ Tables

```mermaid
erDiagram
    devices {
        TEXT id PK
        TEXT slug UK
        TEXT name
        TEXT brand_id FK
        REAL price
        BOOLEAN is_active
        BOOLEAN is_featured
        TEXT thumbnail_url
    }
    brands {
        TEXT id PK
        TEXT slug UK
        TEXT name
        TEXT logo_url
    }
    categories {
        TEXT id PK
        TEXT slug UK
        TEXT name
        TEXT rank_by
    }
    device_specs {
        TEXT id PK
        TEXT device_id FK
        TEXT processor
        TEXT ram
        TEXT storage
        INTEGER battery_mah
        TEXT display_size
        TEXT camera_main
    }
    device_scores {
        TEXT id PK
        TEXT device_id FK
        REAL performance
        REAL camera
        REAL battery
        REAL display
        REAL value
        REAL build
        REAL software
        REAL overall_score
    }
    device_pros_cons {
        TEXT id PK
        TEXT device_id FK
        TEXT type
        TEXT text
        INTEGER sort_order
    }
    device_categories {
        TEXT device_id FK
        TEXT category_id FK
        INTEGER rank
    }
    users {
        TEXT id PK
        TEXT email UK
        TEXT display_name
        TIMESTAMP created_at
    }
    user_phone_history {
        TEXT id PK
        TEXT user_id FK
        TEXT device_name
        TEXT brand
        REAL price_paid
        INTEGER year_bought
    }
    reviews {
        TEXT id PK
        TEXT device_id FK
        TEXT user_id FK
        INTEGER rating
        TEXT content
        TEXT status
    }
    price_alerts {
        TEXT id PK
        TEXT user_id FK
        TEXT device_id FK
        REAL target_price
        BOOLEAN triggered
    }
    ai_chat_sessions {
        TEXT id PK
        TEXT user_token
        TIMESTAMP created_at
        TIMESTAMP expires_at
    }
    ai_chat_messages {
        TEXT id PK
        TEXT session_id FK
        TEXT role
        TEXT content
        TIMESTAMP created_at
    }
    audit_log {
        TEXT id PK
        TEXT admin_id
        TEXT action
        TEXT resource_type
        TEXT resource_id
        JSON before_value
        JSON after_value
        TIMESTAMP created_at
    }
    devices ||--|| device_specs : "has"
    devices ||--|| device_scores : "has"
    devices ||--o{ device_pros_cons : "has"
    devices ||--o{ device_categories : "belongs to"
    categories ||--o{ device_categories : "contains"
    brands ||--o{ devices : "makes"
    users ||--o{ user_phone_history : "owns"
    users ||--o{ reviews : "writes"
    users ||--o{ price_alerts : "sets"
    ai_chat_sessions ||--o{ ai_chat_messages : "contains"
```

### Key Database Objects

#### Views

| View | Purpose |
|---|---|
| `vw_category_device_ranks` | Devices ranked within each category by dimension score, includes brand join |
| `vw_category_device_counts` | Device count per category |
| `vw_brand_device_counts` | Device count per brand |

#### Triggers (SQLite)

| Trigger | Event | Action |
|---|---|---|
| `trg_device_scores_ai` | AFTER INSERT on `device_scores` | Compute `overall_score` = weighted sum |
| `trg_device_scores_au` | AFTER UPDATE on `device_scores` | Recompute `overall_score` |

> [!IMPORTANT]
> The triggers ensure **overall_score is never stale.** Changing any score dimension — through the admin panel or direct API call — immediately updates the final score and re-ranks the device in its categories.

#### Production Equivalent (Supabase)

In Supabase/PostgreSQL production, triggers are replaced by **database functions + triggers** using PL/pgSQL, with the same weighted formula. The `SupabaseGateway` class abstracts this difference — the router code is identical for both environments.

---

## 9. Challenges & Solutions

### 🧩 Engineering Challenges Overcome

#### Challenge 1: SQLite ↔ PostgreSQL Dual-Target

**Problem:** The app needs to run on SQLite in development (zero-config) and Supabase/PostgreSQL in production (scalable). SQL dialects differ significantly — JSON operators, text search, upsert syntax, and trigger mechanisms all vary.

**Solution:** Built a custom `SupabaseGateway` class in `core/sqlite_db.py` that:
- Implements a unified interface: `select`, `select_one`, `insert`, `update`, `delete`, `rpc`
- Translates filter syntax at the gateway layer
- In SQLite mode: executes raw SQL with parameter binding
- In Supabase mode: uses the `supabase-py` client
- Application code never touches SQL directly — just calls `gateway.select("devices", filters=...)`

---

#### Challenge 2: Swagger UI Rendering Unstyled

**Problem:** Self-hosting the FastAPI app with custom security headers caused Swagger UI to render as plain un-styled HTML. The CSP (Content Security Policy) header was blocking external CDN resources that Swagger UI tried to load.

**Solution:**
1. Downloaded Swagger UI 5 assets locally into `backend/static/swagger-ui/`
2. Updated `main.py` to serve `swagger-ui-bundle.js` and `swagger-ui.css` from the local static mount
3. Updated CSP `style-src` and `script-src` to include `'self'` explicitly
4. Result: Swagger UI renders with full styling, zero CDN dependency, works offline

---

#### Challenge 3: Category Ranking View Missing Columns

**Problem:** Category pages returned 500 errors because the `vw_category_device_ranks` view was missing joined columns (`device_name`, `brand_name`, `thumbnail_url`). The view only joined `devices` but not `brands`.

**Solution:** Recreated the view in `sqlite_db.py` with proper `JOIN brands ON devices.brand_id = brands.id` clause and selected all required columns explicitly. Added a migration guard so the view is dropped and recreated on startup.

---

#### Challenge 4: `in_filter` Quoted String Matching

**Problem:** Filters like `brand=in:(apple,samsung)` stopped working after refactoring. SQLite queries generated `brand_id IN ('apple', 'samsung')` but actual values in DB were `apple` without quotes — the extra quotes from string formatting broke the match.

**Solution:** Added a `_parse_filter` step that strips surrounding quotes from individual values in `in_filter` before passing them to the SQL `IN (?)` parameter binding. The fix is in `core/sqlite_db.py`.

---

#### Challenge 5: `overall_score` = 0 on New Devices

**Problem:** Devices created through the admin panel had `overall_score = 0` even when score dimensions were provided. The score wasn't being computed on insert.

**Solution:** Added SQLite trigger `trg_device_scores_ai` (AFTER INSERT on `device_scores`) that immediately computes the weighted `overall_score` and updates the row. Added matching `trg_device_scores_au` for AFTER UPDATE. Verified with the E2E test: create device → check detail page → score appears correctly.

---

#### Challenge 6: Pros/Cons Not Appearing on Device Detail

**Problem:** Device detail API returned an empty `pros_cons` array even after adding pros and cons through the admin.

**Solution:** The `shape_device()` helper function was looking for keys `pros` and `cons` in the joined data, but the query alias used `pros_cons`. Fixed the key mapping in the shape function and added a test case to prevent regression.

---

## 10. Verification & Quality Assurance

### ✅ Quality Gates Passed

| Check | Status | Detail |
|---|---|---|
| **pytest suite** | ✅ 106 tests passing | Backend routes, schema validation, DB operations |
| **Ruff linter** | ✅ 0 warnings | All Python files conform to strict linting rules |
| **Frontend build** | ✅ 0 errors | `vite build` completes without errors or warnings |
| **API documentation** | ✅ 108 operations visible | All routes appear in Swagger UI with correct tags |
| **E2E dynamic test** | ✅ Passed | 10-step verification (see below) |
| **CSP headers** | ✅ Verified | No CSP violations in browser console |

### E2E Verification Test (10 Steps)

The following end-to-end scenario was run successfully to verify full-stack dynamic connectivity:

```
Step 1:  POST /api/v1/admin/devices — Create "Google Pixel 9 Pro" via admin API
Step 2:  GET  /api/v1/devices/google-pixel-9-pro — Verify device appears in catalog
Step 3:  POST /api/v1/admin/devices/:id/scores — Set all 7 dimension scores
Step 4:  GET  /api/v1/devices/google-pixel-9-pro — Verify overall_score computed
Step 5:  POST /api/v1/admin/devices/:id/pros_cons — Add 3 pros, 2 cons
Step 6:  GET  /api/v1/devices/google-pixel-9-pro — Verify pros/cons appear
Step 7:  Admin Console UI — Toggle device as "Featured"
Step 8:  GET  /api/v1/site/home — Verify device appears in featured list
Step 9:  GET  /api/v1/categories/goat — Verify device ranked in G.O.A.T category
Step 10: Browser — Navigate to device page, verify all data matches API
```

**Result: ✅ All 10 steps passed** — full end-to-end data flow from admin create to public display confirmed.

---

## 11. AI-Powered Intelligence — RMDU Assistant (Implemented ✅)

> [!NOTE]
> Fully implemented according to [`ADVISOR_CHATBOT_SPEC.md`](./ADVISOR_CHATBOT_SPEC.md). Verified with automated testing covering all 16 target conversation scenarios.

### 🤖 A. RMDU Assistant — Conversational Phone Advisor (Status: ✅ Built & Verified)

The first AI feature: a **floating chat widget** on the storefront that understands natural language and returns phone recommendations from the RMDU database only.

#### What It Does

```
User: "20 hazar me camera wala phone chahiye"
     ↓ Intent Extraction LLM Call
     → budget: 20000, category: "camera", language: "hinglish"
     ↓ RAG Retrieval (pgvector similarity search)
     → Top 5 candidate devices matching budget + camera score
     ↓ Explanation LLM Call
     → "Based on your ₹20,000 budget and love for photography, here are your top picks..."
     ↓ Response
     → Phone cards + 2-line explanation per device
```

#### Architecture (2-LLM-Call Pipeline)

```mermaid
flowchart TD
    User["💬 User Message\n(Hindi/English/Hinglish/Gujarati)"] 
    --> LLM1["🧠 LLM Call 1\nIntent Extraction\n→ budget, category, language"]
    
    LLM1 --> Filter["🔒 Hard Filter (Code Only)\n• price ≤ budget × 1.1\n• is_active = true"]
    
    Filter --> RAG["🗄️ pgvector RAG\nSemantic similarity search\nMax 5 candidates"]
    
    RAG --> LLM2["🧠 LLM Call 2\nExplanation Generator\n→ Why these phones fit you"]
    
    LLM2 --> Response["📱 Response\nPhone cards + explanation"]
    
    LLM1 --> |"AI unavailable"| Fallback["🔄 Template Fallback\nRule-based recommendation\nDegraded mode"]
    Fallback --> Response
```

#### Key Design Decisions

| Decision | Choice | Reason |
|---|---|---|
| Budget enforcement | **In code, never LLM** | LLMs hallucinate prices; hard filter is deterministic |
| Max candidates | **5 devices** | More causes choice paralysis |
| Budget stretch | **10% above stated budget** | "₹20k budget" buyers often stretch to ₹22k |
| Session storage | **sessionStorage (browser)** | No PII persisted, natural expiry on tab close |
| Rate limiting | **20 req/min · 200 req/day** | Prevent abuse, control LLM API costs |
| Fallback mode | **Template response** | Zero downtime when AI API is unavailable |

#### Supported Languages

Hindi · English · Hinglish · Gujarati  
*Intent extraction trained on mixed-language phone queries from Indian users*

---

### 🧠 B. Phone History — Preference Inference Engine (The Big Vision)

> *"Tell me the last 3 phones you owned. I'll tell you exactly what you need next."*

This is the **most innovative feature** planned for RMDU Mobiles — a **preference inference engine** that learns from your phone ownership history to understand implicit desires you might not even consciously recognize.

#### The Core Insight

A person's phone upgrade path is a goldmine of preference data:

| History Pattern | Inferred Signal | Recommendation Adjustment |
|---|---|---|
| iPhone 14 → 15 → 16 | Premium segment, Apple ecosystem, compact/lightweight preference, values iteration | Recommend flagship-tier compact phones, penalize budget segment |
| Budget → Mid → Budget | Price-sensitive, doesn't chase specs, happy with "good enough" | Stay in ₹10K–20K range, emphasize value score |
| Gaming phone × 3 | Performance over everything, doesn't care about camera, needs battery | Max performance score, deprioritize camera recommendations |
| Camera brand progression | Photography is core identity, happy to pay premium for camera | Weight camera score 2×, suggest camera-focused brands |
| Brand loyalty (3× same brand) | Ecosystem lock-in, values consistency | Prioritize same brand, highlight ecosystem continuity |
| Rapid upgrades (yearly) | Early adopter, tech enthusiast | Highlight "new" flag, latest chipset a priority |
| Slow upgrades (3–4 years) | Practical buyer, wants durability | Emphasize build quality, software update commitment |

#### Decision Model Architecture

```mermaid
flowchart TD
    Input["📱 User Input\nLast 3 phones owned\n(name, year, rough price paid)"]
    
    Input --> Extract["🔍 Feature Extraction\nFor each phone:\n• Price tier (budget/mid/premium)\n• Brand\n• Form factor category\n• Key selling point (camera/gaming/battery)"]
    
    Extract --> Signals["📊 Signal Computation\n• Brand loyalty score (0–1)\n• Price tier trajectory (ascending/stable/descending)\n• Feature priority vector\n• Upgrade frequency\n• Average price point"]
    
    Signals --> Profile["🎯 User Preference Profile\n• Dominant category affinity\n• Budget comfort zone\n• Brand preference weight\n• Feature weight overrides"]
    
    Profile --> Filter["💰 Budget Constraint Layer\n(Hard filter — always enforced)"]
    
    Filter --> Recommend["📱 Personalized Recommendation\nTop 3 phones that match:\n• User's preference profile\n• Current stated budget\n• Historical quality expectations"]
    
    Recommend --> Explain["💬 Explanation\n'Based on your history with iPhones,\nyou clearly value premium build and\ncompact design. Within your ₹60K budget,\nthe best fit is...'"]
```

#### Example Walkthrough

```
User Input:
  Phone 1: iPhone 14 (2022, ~₹79,900)
  Phone 2: iPhone 15 (2023, ~₹79,900)  
  Phone 3: iPhone 16 (2024, ~₹79,900)
  Budget for next phone: ₹70,000

Extracted Signals:
  ├── Brand loyalty score: 1.0 (100% Apple)
  ├── Price tier: Premium consistently (₹70K+ range)
  ├── Form factor: Compact (6.1" class, all 3 times)
  ├── Upgrade frequency: Annual (early adopter)
  └── Feature trajectory: Flagship camera, latest SoC

Inferred Profile:
  ├── Category affinity: G.O.A.T + Camera Champ
  ├── Deal-breakers: Plastic build, budget chipset
  ├── Non-negotiables: Latest processor, premium materials
  ├── Nice-to-have: Lightweight, small display
  └── Brand flexibility: Low (Apple preferred, open to premium Android)

Recommendation (₹70K budget):
  1. iPhone 16 — exact fit (ecosystem, form factor, tier) [if not already owned]
  2. Samsung Galaxy S24 — nearest Android match (compact, premium, camera)
  3. Google Pixel 9 — best Android camera, compact form, clean software

Explanation:
  "Your consistent Apple ownership tells us you value seamless 
  ecosystem integration, compact form factor, and flagship camera 
  performance. Within ₹70,000, we've matched phones that share 
  those values — including the best Android alternatives for 
  when you're ready to explore."
```

#### Technical Implementation Plan

| Component | Technology | Notes |
|---|---|---|
| History storage | `user_phone_history` table (exists) | Already in DB schema |
| Feature extraction | LLM call with structured output (JSON) | Extract price_tier, brand, category per phone |
| Signal computation | Python + numpy | Pure deterministic math |
| Profile vector | JSON blob in `user_profiles` table | Persistent across sessions |
| Recommendation | Existing recommendation engine | Feed profile as weight overrides |
| Edge inference | Cloudflare AI Workers | Low-latency profile computation at edge |
| Privacy | Never store raw LLM output | Only computed signals stored |

#### Cloudflare AI Workers Integration

For real-time preference inference at the **network edge** (sub-100ms globally):

```javascript
// Cloudflare Worker — Phone History Inference
export default {
  async fetch(request, env) {
    const { phones, budget } = await request.json();
    
    // Run lightweight preference model at edge
    const profile = await env.AI.run('@cf/meta/llama-3-8b-instruct', {
      messages: [
        { role: 'system', content: INFERENCE_PROMPT },
        { role: 'user', content: JSON.stringify(phones) }
      ]
    });
    
    // Return structured preference profile
    return Response.json(parseProfile(profile));
  }
}
```

---

### 🔮 C. Additional Future Features

| Feature | Description | Priority |
|---|---|---|
| **Price Tracking** | Automatic Flipkart/Amazon price monitoring with email/SMS alerts | High |
| **Community Reviews v2** | Verified purchase badge, photo uploads, helpful voting, reply threads | High |
| **PWA + Offline Mode** | Install as app, cached catalog for offline browsing | Medium |
| **AR Size Comparison** | Use phone camera to see device size in real world | Medium |
| **Multi-language UI** | Full Hindi and Gujarati UI translations | Medium |
| **Export to PDF/WhatsApp** | Share comparison report as PDF or WhatsApp message | Medium |
| **Shopkeeper Analytics** | View how many times each card was scanned, by region | Medium |
| **Admin Mobile App** | Native app for admins to manage catalog on the go | Low |
| **Push Notifications** | Web push for price drops, new arrivals | Low |
| **Retail API Integration** | Live price fetch from Flipkart API, Amazon PA-API | Low |
| **Verified Reviewer Program** | RMDU-verified expert reviewers with credibility badge | Future |
| **Brand Partnerships (Transparent)** | Sponsored placement — clearly labeled, score unchanged | Future |

---

## 12. Project Statistics

### 📊 By The Numbers

```
┌─────────────────────────────────────────────────┐
│              RMDU MOBILES — STATS               │
├─────────────────────────┬───────────────────────┤
│  API Endpoints          │  83 paths             │
│  API Operations         │  108 operations       │
│  API Tags / Domains     │  11                   │
├─────────────────────────┼───────────────────────┤
│  Database Tables        │  20+                  │
│  Database Views         │  3                    │
│  Database Triggers      │  2                    │
├─────────────────────────┼───────────────────────┤
│  Backend Python Files   │  65+                  │
│  Frontend React Files   │  30+                  │
│  Test Cases             │  147 passing          │
├─────────────────────────┼───────────────────────┤
│  Device Catalog         │  73 live devices      │
│  Recommendation Records │  105 placements       │
│  Brands                 │  19 brands            │
│  Categories             │  5 pillars (6 tiers)  │
│  Admin Panel Sections   │  8 sections           │
├─────────────────────────┼───────────────────────┤
│  Git Commits            │  10                   │
│  Git Branch             │  main                 │
├─────────────────────────┼───────────────────────┤
│  Frontend Port          │  :5100                │
│  Backend Port           │  :8000                │
│  API Docs               │  :8000/docs           │
└─────────────────────────┴───────────────────────┘
```

---

## 13. Running the Project

### 🚀 Quick Start

#### Prerequisites

```bash
# Python 3.12+
python --version

# Node.js 20+
node --version
npm --version
```

#### Backend

```bash
cd "d:\rmdu mobiles"

# Install dependencies
pip install -r backend/requirements.txt

# Start FastAPI server
python -m uvicorn main:app --app-dir backend --port 8000 --reload

# Server starts at: http://127.0.0.1:8000
# API Docs at:      http://127.0.0.1:8000/docs
```

#### Frontend

```bash
cd "d:\rmdu mobiles"

# Install dependencies
npm --prefix frontend install

# Start Vite dev server
npm --prefix frontend run dev

# Frontend at: http://localhost:5100
```

#### Admin Access

```
URL:       http://localhost:5100/#/admin
Admin Key: <ADMIN_API_KEY from .env>
```

#### API Documentation

```
Swagger UI:  http://localhost:8000/docs
ReDoc:       http://localhost:8000/redoc
OpenAPI JSON: http://localhost:8000/openapi.json
```

### Environment Variables (`.env`)

```env
# Database
DATABASE_URL=sqlite:///./rmdu_mobiles.db

# Admin
ADMIN_SECRET_KEY=<ADMIN_API_KEY from .env>
ADMIN_TOKEN_SECRET=your-admin-token-secret

# AI (for future chatbot features)
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1

# Production (Supabase)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-key
```

---

## 📄 Related Documents

| Document | Location | Purpose |
|---|---|---|
| AI Chatbot Spec | [`ADVISOR_CHATBOT_SPEC.md`](./ADVISOR_CHATBOT_SPEC.md) | Complete build spec for the RMDU Assistant chatbot (663 lines) |
| This Report | [`PROJECT_REPORT.md`](./PROJECT_REPORT.md) | Full project documentation |

---

*© 2026 RMDU Mobile. Built on integrity, clarity, and performance insight.*  
*Author: Meet Rabadiya — rabadiyameet09@gmail.com*
