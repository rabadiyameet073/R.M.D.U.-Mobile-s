# 03 — Implementation Playbook: Make Your Next.js Site as Fast & Reliable as nsinn.com

Target stack: **Next.js 16.x, App Router, React 19**. (Latest at time of writing: 16.4, Nov 2026. Always check the official docs for your exact version: https://nextjs.org/docs.)

Work top to bottom. Each step says **what nsinn.com does** → **what you do**.

---

## Step 0 — Measure before changing anything

Save a baseline so you can prove each change helped.

```bash
# Lab test (mobile, throttled)
npx lighthouse https://YOUR-SITE.com --preset=perf --form-factor=mobile --view

# Real-user data (field): https://pagespeed.web.dev  → "Discover what your real users are experiencing"
```

Record: TTFB, FCP, LCP, CLS, TBT/INP, total JS (KB), total image bytes, number of requests. Use **mobile** numbers; they expose problems first.

---

## Step 1 — Upgrade and use the fast toolchain

- Upgrade to the latest Next.js 16.x patch (Turbopack is the default bundler; builds and bundles improve; security fixes land in patches).
- Run the official codemods/upgrade notes for 16: async `params`/`cookies()`/`headers()`, `middleware.ts` → `proxy.ts`, `images.domains` → `remotePatterns`.

```bash
npm i next@latest react@latest react-dom@latest
npx @next/codemod@latest upgrade latest
```

---

## Step 2 — `next.config.ts` baseline

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,        // 16.x: opt-in caching model ('use cache'); check docs for extra flags in your version
  reactCompiler: true,          // stable in 16; also: npm i -D babel-plugin-react-compiler
  poweredByHeader: false,

  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 75],                       // 16: allow-list; other values are coerced
    minimumCacheTTL: 60 * 60 * 24 * 30,        // default is 4h; raise if image URLs are versioned/unique
    remotePatterns: [{ protocol: 'https', hostname: 'cdn.your-cms.com' }],
  },

  experimental: {
    optimizePackageImports: ['lucide-react', 'date-fns'], // tree-shake barrel-file libraries
  },
};

export default nextConfig;
```

---

## Step 3 — Fonts: copy nsinn's "one self-hosted font" approach

**nsinn:** one WOFF2 file, preloaded, size-adjusted fallback (`-s.p.` in the filename + `next-size-adjust` meta).
**You:**

```tsx
// app/layout.tsx
import { Inter } from 'next/font/google';   // or next/font/local for your own files

const inter = Inter({
  subsets: ['latin'],     // only the glyphs you need
  display: 'swap',
  variable: '--font-inter',
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
```

Rules:
- One family, ideally a **variable font**, 1–2 weights max in use.
- Never use `<link href="https://fonts.googleapis.com/...">` or CSS `@import` for fonts.
- Check DevTools → Network → Font: you should see 1–2 files from **your own domain**.

---

## Step 4 — Images: the biggest bytes, the biggest win

```tsx
import Image from 'next/image';

// The ONE above-the-fold (LCP) image on a page
<Image
  src="/hero.jpg"
  alt="Describe the image"
  width={1600}
  height={900}
  sizes="100vw"
  preload            // Next 16: replaces deprecated `priority`
/>

// Everything else: lazy by default. ALWAYS give correct sizes.
<Image
  src={product.image}
  alt={product.name}
  width={600}
  height={600}
  sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw"
/>
```

Checklist:
- **Exactly one** `preload` image per page (the LCP element). Preloading many images hurts LCP.
- Real `width`/`height` (or `fill` inside an aspect-ratio box) → no layout shift.
- Accurate `sizes`. A missing or wrong `sizes` is the most common cause of oversized downloads. Small logos: `sizes="160px"` or use SVG.
- Icons/logos → **SVG**. Photos → let Next serve AVIF/WebP.
- Make `@next/next/no-img-element` an ESLint **error** so nobody pastes `<img>`.
- Hero background in CSS (`background-image`) can't be optimized by Next. Use `<Image fill>` instead.
- Keep source images sane (≤ 2000 px wide, compressed) before they hit the optimizer.

---

## Step 5 — Rendering strategy: serve cached HTML, stream the dynamic bits

Decide per page/section:

| Content type | Strategy |
|---|---|
| Marketing pages, docs, blog | Fully static/cached; revalidate on a schedule or on publish |
| Product/catalog pages | Cached with **tags**; revalidate on webhook |
| Personalized (cart, account) | Dynamic, inside `<Suspense>`, never blocking the shell |
| Live data (stock, price) | Small client fetch or dynamic island, not a full-page re-render |

### 5.1 Cache data with `'use cache'` (Cache Components)

```tsx
// lib/data.ts
import { cacheLife, cacheTag } from 'next/cache';

export async function getProduct(id: string) {
  'use cache';
  cacheLife('hours');
  cacheTag(`product-${id}`);

  const res = await fetch(`https://api.example.com/products/${id}`, {
    signal: AbortSignal.timeout(3000),     // never let an upstream stall your page
  });
  if (!res.ok) throw new Error(`Upstream ${res.status}`);
  return res.json();
}
```

### 5.2 Instant updates without rebuilds (webhook → tag)

```ts
// app/api/revalidate/route.ts
import { revalidateTag } from 'next/cache';

export async function POST(req: Request) {
  // 1) VERIFY the webhook signature/secret first. Never expose this unauthenticated.
  const { id } = await req.json();
  revalidateTag(`product-${id}`, 'max');   // 16: second argument (cache profile) is expected
  return Response.json({ revalidated: true });
}
```

### 5.3 Static shell + streamed dynamic holes

```tsx
import { Suspense } from 'react';

export default function ProductPage() {
  return (
    <>
      <ProductHero />                           {/* static/cached: arrives with first HTML */}
      <Suspense fallback={<ReviewsSkeleton />}>
        <Reviews />                             {/* streams in when ready */}
      </Suspense>
      <Suspense fallback={<PriceSkeleton />}>
        <LivePrice />
      </Suspense>
    </>
  );
}
```

### 5.4 Avoid data waterfalls

```tsx
// BAD: sequential
const user = await getUser();
const posts = await getPosts(user.id);

// GOOD: independent requests in parallel
const [user, posts] = await Promise.all([getUser(), getPosts()]);
```

### 5.5 Co-locate your data with your server
Deploy the app in the **same region as your database/API**. A cached page in Mumbai doesn't help if every cache-miss crosses to a US database. Pick the CDN region and DB region deliberately.

---

## Step 6 — JavaScript diet (protects LCP, INP and mobile CPUs)

1. **Default to Server Components.** Add `'use client'` only on the smallest interactive leaf (a button, a menu), not on whole pages or layouts.
2. **Lazy-load below-the-fold or rarely-used UI** (modals, charts, maps, editors):

```tsx
// components/ChatLoader.tsx
'use client';
import dynamic from 'next/dynamic';

const Chat = dynamic(() => import('./Chat'), { ssr: false, loading: () => null });
export default function ChatLoader() { return <Chat />; }
```
   (`ssr: false` must live in a Client Component.)
3. **Audit the bundle.** Find big dependencies and replace them (moment → date-fns/dayjs, lodash → native/`lodash-es`, full icon sets → per-icon imports).

```bash
# Turbopack builds (16.x): built-in analyzer (check `npx next --help` for your version)
npx next experimental-analyze
# Webpack builds: npm i -D @next/bundle-analyzer
```
4. Never import server-only packages in client components. Mark server modules with `import 'server-only'`.
5. Keep the hydrated DOM small (hundreds, not thousands of nodes). Virtualize long lists.

---

## Step 7 — Third parties: the budget rule

**nsinn:** one hinted third party (GTM), no widgets in the head.
**You:** list every third-party script and put it in this table:

| Script | Business owner | Why needed | Load strategy | Cost (KB / ms) |
|---|---|---|---|---|
| GTM | Marketing | Analytics | after interaction | measure |

Then:

```tsx
// app/layout.tsx
import { GoogleTagManager } from '@next/third-parties/google';
// <GoogleTagManager gtmId="GTM-XXXXXXX" />  inside <html> in the root layout
```

```tsx
import Script from 'next/script';
<Script src="https://example.com/widget.js" strategy="lazyOnload" />
```

- Remove anything nobody can justify. Replace "install an app/script" with API-driven components where possible.
- For tag managers: audit containers regularly; consider **server-side GTM** or edge tag solutions (e.g. Cloudflare Zaraz), which move work off the user's device. Their blog recommends this.
- Chat, reviews, heatmaps → load on user intent (click, scroll, or idle), not on page load.
- Embeds (YouTube, maps): use a click-to-load facade.

---

## Step 8 — CSS

- Use Tailwind or CSS Modules (scoped, tree-shaken). Avoid giant global stylesheets and whole UI-kit CSS imports.
- Don't `@import` CSS inside CSS (creates chains).
- Watch the number and size of render-blocking stylesheets in the head. nsinn ships ~21 CSS files; fine for them with HTTP/2+, but you should still check your waterfall.
- Remove dead CSS (Tailwind purges automatically; check custom CSS).

---

## Step 9 — Navigation: make page 2, 3, 4 instant

```tsx
import Link from 'next/link';

<Link href="/pricing">Pricing</Link>          // prefetches in production when visible
<Link href="/archive" prefetch={false}>…</Link> // for huge lists of links to avoid wasted prefetch
```

- Use `next/link` for **every** internal link. Plain `<a href>` forces a full page load (enable `@next/next/no-html-link-for-pages`).
- Keep header/footer in `layout.tsx` so they persist across navigations.
- Add `loading.tsx` (or Suspense fallbacks) so navigations show a skeleton instantly.
- Test with `next build && next start`. Prefetching does **not** run in `next dev`, so dev feels slower than production.

---

## Step 10 — Network, CDN and headers

- Put the site behind a CDN (Vercel, Cloudflare, CloudFront, Fastly). Cache HTML for cacheable pages at the edge.
- Fingerprinted `/_next/static/*` are already `immutable` (Next sets this). Don't override.
- Non-fingerprinted assets (`/public/*`) should NOT use `immutable` unless you rename on change:

```ts
// next.config.ts (inside nextConfig)
async headers() {
  return [
    {
      source: '/images/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
    },
  ];
},
```
- Enable **Brotli** (CDN/proxy). Confirm `content-encoding: br`.
- HTTP/2 or HTTP/3 enabled. Keep to few origins; `preconnect` only the 1–2 you truly need.
- If self-hosting: run `next start` behind a reverse proxy, use `output: 'standalone'` for small Docker images, run multiple instances, and use a shared cache handler so instances don't each re-render.

---

## Step 11 — Reliability

```tsx
// app/error.tsx
'use client';
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert">
      <h2>Something went wrong.</h2>
      <button onClick={() => reset()}>Try again</button>
    </div>
  );
}
```

- Add `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`, and per-segment `error.tsx` around risky widgets.
- **Timeouts + fallbacks** on every upstream call (`AbortSignal.timeout`). Prefer showing stale data to showing an error.
- Retry idempotent GETs with backoff. Don't retry POSTs blindly.
- Error tracking (Sentry or similar) with release tags; alert on error-rate and p95 latency, not just uptime.
- Preview deployments per PR, instant rollback, and canary/gradual rollout for risky changes.
- Pin versions (lockfile), upgrade Next.js regularly, and read security advisories (Next.js published several in Nov 2026).
- Health check endpoint, and a status page.

---

## Step 12 — Monitor real users and block regressions

```tsx
// app/_components/WebVitals.tsx
'use client';
import { useReportWebVitals } from 'next/web-vitals';

export function WebVitals() {
  useReportWebVitals((metric) => {
    navigator.sendBeacon('/api/vitals', JSON.stringify(metric)); // or send to your analytics
  });
  return null;
}
```

- Lighthouse CI in your pipeline with **budgets** (fail the build if LCP, JS size, or image bytes cross the limit).
- Watch field data (CrUX/PageSpeed, Vercel Speed Insights, or your own beacon). Lab ≠ real users.
- Review weekly. Performance decays silently as people add scripts and images.

Suggested budgets (tighten over time):

| Item | Budget |
|---|---|
| Initial JS (compressed, marketing page) | ≤ 150 KB |
| LCP (mobile, field p75) | ≤ 2.5 s (aim ≤ 1.5 s) |
| CLS | ≤ 0.1 (aim 0) |
| INP | ≤ 200 ms (aim ≤ 100 ms) |
| TTFB cached HTML | ≤ 200 ms |
| Third-party scripts | ≤ 3, each justified |
| Fonts | ≤ 2 files, self-hosted |

---

## Anti-patterns that make Next.js slow (avoid)

| Anti-pattern | Why it hurts | Fix |
|---|---|---|
| `'use client'` at the top of every page | Ships all code as JS, slows hydration | Push it down to leaf components |
| Fetching in `useEffect` for first-paint data | Page paints empty, then loads | Fetch in Server Components |
| Everything dynamic (reads `cookies()` in the root layout) | Disables static/cached shell | Isolate dynamic reads in `<Suspense>` |
| `<img>` tags / CSS background heroes | No optimization | `next/image` |
| Several Google Fonts links | Extra connections, CLS | `next/font`, one family |
| Many tag-manager tags + chat + heatmap | Main-thread blocking | Budget, defer, server-side |
| Huge client libs (moment, full lodash, chart libs on every page) | JS weight | Replace, `dynamic()` import |
| API in another continent | High TTFB on cache miss | Co-locate region, cache |
| No `sizes` on responsive images | Oversized downloads | Provide accurate `sizes` |
| No timeouts on fetch | One slow API stalls the whole page | `AbortSignal.timeout` + fallback |
