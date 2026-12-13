# 02 — Why a Next.js Site Feels "Instant" (Web-Dev Theory)

A page feels instant when **pixels appear early, don't move, and respond to taps immediately**. Google measures that with Core Web Vitals. Below, every concept is explained simply, then tied to what nsinn.com shows.

---

## 1. The timeline of a page load

```
Click link
  │  DNS + TCP + TLS ........ connection setup (preconnect / CDN / HTTP/2-3 help here)
  │  TTFB ................... server/CDN sends the first byte of HTML
  │  HTML parse ............. browser finds CSS, fonts, images, scripts
  │  FCP .................... first text/pixels appear
  │  LCP .................... biggest visible element (hero image/headline) appears
  │  JS download + hydrate .. page becomes interactive
  │  INP .................... how fast it reacts to taps/clicks afterwards
```

Fast sites attack each stage. Slow sites usually lose time at **TTFB** (slow server), **LCP** (big image/late CSS), or **JS hydration** (too much JavaScript).

## 2. The metrics and "good" targets (Google, measured at the 75th percentile of real users)

| Metric | Meaning | Good | Their stated target |
|---|---|---|---|
| **TTFB** | Time until first byte arrives | ≤ 800 ms (aim ≤ 200 ms for cached pages) | < 200 ms |
| **LCP** | When the main content is visible | ≤ 2.5 s | < 1.2 s |
| **CLS** | Layout jumping | ≤ 0.1 | 0 |
| **INP** | Responsiveness to interaction | ≤ 200 ms | < 100 ms |

## 3. The causes, one by one

### 3.1 Pre-rendered HTML (SSG / ISR / cached SSR) → low TTFB
- **Problem it solves:** If the server must run code and hit a database on every request, TTFB is slow and unpredictable.
- **Fix:** Build the HTML ahead of time (static generation), or cache it (ISR / `'use cache'`), and serve it from a CDN near the user. TTFB becomes "read a file", often tens of milliseconds.
- **On nsinn.com:** The full content is in the first HTML. A marketing homepage like this is an ideal static/cached page. (Whether it's served from CDN cache is unverified.)

### 3.2 React Server Components (RSC) → less JavaScript
- **Problem:** Classic React ships all component code to the browser, then runs it ("hydration"). More JS = slower load and worse INP.
- **Fix:** In the App Router, components are server components by default. They render on the server and send HTML plus a small data payload, **with zero component JS**. Only components marked `'use client'` ship JS.
- **On nsinn.com:** A page of text, links, and images needs almost no interactivity, so very little client JS is needed. Their own blog stresses "zero client-side JavaScript bundle overhead" for catalog and marketing pages.

### 3.3 Streaming + Suspense → show the shell now, details later
- Next.js can send the page in pieces. The fast part (layout, headline) goes first; slow data (reviews, recommendations) streams in when ready, in `<Suspense>` boundaries. The user sees something immediately.

### 3.4 Critical rendering path discipline
The browser can't paint until it has the **render-blocking** CSS, and it discovers other resources only as it parses. Fast sites:
- Keep render-blocking CSS small.
- **Preload** only the 1–2 things needed immediately (nsinn: one font + the logo).
- Mark everything else low priority (nsinn: `fetchpriority="low"` on a script preload).
- Avoid chains (CSS that `@import`s CSS that loads a font that loads...).

### 3.5 Fonts (a hidden source of delay and jumping)
- **Slow way:** `<link href="fonts.googleapis.com/...">`: two extra connections, render waits or text flashes, layout shifts.
- **Fast way (`next/font`):** Next downloads the font at build time and self-hosts it from your own domain, preloads it, and generates a **fallback font with matching metrics** (`size-adjust`), so when the real font arrives, text doesn't jump. That is what the `-s.p.` file name and `next-size-adjust` meta indicate on nsinn.com.
- **Rule of thumb:** one family, one variable font file, WOFF2, `display: swap`.

### 3.6 Images (usually 50–80% of page bytes)
- `next/image` resizes to the screen, converts to AVIF/WebP, caches the result, lazy-loads below-the-fold images, and reserves space (width/height) so nothing shifts.
- The **LCP image** must NOT be lazy-loaded; mark it for early loading (`preload` in Next.js 16, formerly `priority`). Do this for exactly one image per page.
- `sizes` tells the browser which width to pick. A wrong `sizes` makes it download a huge image for a small slot.
- Logos/icons: use **SVG** (nsinn's logo is SVG and preloaded).

### 3.6b CSS strategy
- Next.js splits CSS per route/component and de-duplicates it. Tailwind or CSS Modules produce small, scoped CSS. Large unused global CSS (e.g., entire UI-kit stylesheets) is the common mistake.

### 3.7 Third-party scripts (the #1 reason otherwise-good sites are slow)
Every chat widget, heatmap, A/B tool, review widget, and tag-manager container adds download, parse, and main-thread time. nsinn's head shows **one** third-party hint (GTM). Rule: *each third-party script must justify its cost*. Defer them (`next/script` with `lazyOnload`), or move them server-side (sGTM / Cloudflare Zaraz).

### 3.8 Caching layers (why repeat views are fast)
1. **Browser cache:** `/_next/static/*` files are content-hashed, so they get `Cache-Control: public, max-age=31536000, immutable`. Changing a file changes its name, so stale-cache bugs don't happen.
2. **CDN/edge cache:** HTML and images cached near the user.
3. **Server data cache:** `'use cache'`/`fetch` results reused between requests.
4. **Router cache (client):** Visited and prefetched pages are kept in memory in the browser.

### 3.9 Prefetching + client-side navigation (the "milliseconds" feeling)
- In production, `<Link href="/about">` **prefetches** the route's data as the link enters the viewport. Clicking swaps the content in the browser without a full reload. Layouts (header/footer) persist; only the changed part updates.
- Result: moving between pages feels like an app, not a website. This is a main reason a Next.js site can feel "instant" even if the first load is only good.
- Next.js 16 improved this with layout deduplication and incremental prefetching (it fetches only what isn't already cached).

### 3.10 Build tooling
- Next.js 16 uses **Turbopack** by default: smaller, better-split bundles and faster builds. The hashed-only chunk names on nsinn.com match Turbopack output (inference).
- Next.js 16 also stabilized the **React Compiler** (automatic memoization), which reduces wasted re-renders and helps INP.

## 4. The 2026 caching model (Next.js 16.x)

- Next.js 16 made rendering **dynamic by default**, with caching **opt-in** via **Cache Components** (`'use cache'`, `cacheLife`, `cacheTag`) plus **Partial Prerendering**: a static shell served instantly from the CDN, with dynamic holes streamed in.
- With 16.4 (Nov 2026), the Next.js team recommends Cache Components for every app, new `create-next-app` projects enable it by default, and it is planned to become the default in Next.js 17.
- Mental model: `'use cache'` is a component-level `Cache-Control` header.

## 5. Reliability = speed that doesn't break

Fast is useless if it's down or erratic. The pieces:
- **Error boundaries** (`error.tsx`) so a failed widget doesn't blank the page.
- **Timeouts and fallbacks** for every upstream API (a slow API must not stall your HTML).
- **Stale-while-revalidate:** serve slightly old content instantly while refreshing in the background; keep serving it if the origin fails.
- **Safe deploys:** preview environments, instant rollback, and keeping Next.js patched (security advisories for Next.js 15/16 were published in Nov 2026, so check the release notes for your version).
- **Monitoring real users** (RUM), because lab scores can hide field problems.

## 6. Why nsinn.com's approach works: a summary

| Principle | What nsinn visibly does |
|---|---|
| Ship less | Server-rendered text page, few images, minimal third parties |
| Prioritize | 1 font + logo preloaded, other JS low priority |
| Don't shift | `next/font` size-adjust, SVG logo, images through `next/image` |
| Cache aggressively | Fingerprinted assets under `/_next/static/` |
| Navigate instantly | Standard `Link`-style internal routes |
| Tell the truth with data | Case study with a measured "48% faster mobile load" |

Next: **03-implementation-playbook.md** turns these into code.
