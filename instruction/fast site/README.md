# nsinn.com Speed Study → Make Your Next.js Site Fast & Reliable

Study date: 12 Dec 2026. Subject: https://nsinn.com/ (Northstar Innovations).

## Read in this order

| File | What it gives you |
|---|---|
| `01-forensic-analysis.md` | What I actually found in nsinn.com's HTML, with confidence levels, plus what I could NOT verify |
| `02-why-it-feels-instant.md` | The web-dev theory (TTFB, SSG/ISR, RSC, streaming, LCP, CLS, INP, prefetch) mapped to that site |
| `03-implementation-playbook.md` | Copy-paste Next.js 16 code and config to copy the same techniques |
| `04-audit-checklist-and-roadmap.md` | Checklist, commands to measure, targets, and a 4-week plan |

## The 60-second answer

nsinn.com is a **Next.js App Router site** (confirmed: `/_next/image`, `/_next/static/...`, `data-precedence="next"` stylesheets, `next-size-adjust` meta). I could not measure real timings from here, so "why it feels fast" is based on what the HTML reveals plus how Next.js behaves. The evidence points to these causes:

1. **Full content is in the first HTML response** (server-rendered / pre-rendered), so the browser paints without waiting for JavaScript to build the page.
2. **Tiny critical path**: ONE font file preloaded (self-hosted via `next/font`, with size-adjusted fallback so text doesn't jump), the logo SVG preloaded, CSS split into small hashed chunks, and a non-critical script preloaded at `fetchpriority="low"`.
3. **Almost no third-party weight**: the only `preconnect` is Google Tag Manager. No chat widgets, review widgets, or extra font CDNs in the head.
4. **Images go through `next/image`** (resized, modern formats, cached), and the page is mostly text plus a few images.
5. **Fingerprinted, cacheable assets**: every file is `/_next/static/...` with a content hash, so repeat visits and page-to-page navigation reuse cached files.
6. **After the first load, `<Link>` prefetching + client-side navigation** make page 2, 3, 4 feel instant (default Next.js behavior; I could not directly observe it).
7. **Likely CDN/edge caching** (unverified: needs a header check, commands in file 04).

## What to do, in one list

1. Measure first (Lighthouse + real-user data). Don't guess.
2. Render as much as possible statically or from cache; keep dynamic parts inside `<Suspense>`.
3. Server Components by default; tiny client islands only where needed.
4. `next/font` with one variable font. `next/image` with correct `sizes`, and `preload` on exactly ONE LCP image.
5. Delete or defer third-party scripts. Budget them.
6. Cache data explicitly (`'use cache'`, `cacheLife`, `cacheTag`, `revalidateTag`).
7. Put it behind a CDN with correct cache headers; keep the server near your database.
8. Add performance budgets to CI and monitor real users.
9. Add reliability: error boundaries, timeouts, rollbacks, patched Next.js version.

Honest caveat: speed advice from one site's HTML can show *what* they do, not *how much each thing contributed*. Use file 04 to measure your own site and confirm each change helps.
