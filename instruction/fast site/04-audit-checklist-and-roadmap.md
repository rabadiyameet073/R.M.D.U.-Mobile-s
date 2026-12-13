# 04 — Audit Checklist, Measurement Commands & 4-Week Roadmap

---

## A. Verify what I couldn't: run these on nsinn.com (and then on your own site)

### A1. Response headers (hosting, CDN, caching, compression)

```bash
curl -sI -H "Accept-Encoding: br,gzip" https://nsinn.com/ \
  | grep -iE '^(HTTP|server|via|age|cache-control|content-encoding|x-vercel|x-nextjs|cf-ray|cf-cache-status|x-cache|alt-svc|strict-transport|server-timing)'
```

How to read it:

| Header | Good sign |
|---|---|
| `HTTP/2 200` or `alt-svc: h3=...` | HTTP/2 or HTTP/3 |
| `content-encoding: br` | Brotli compression |
| `cache-control: public, s-maxage=..., stale-while-revalidate=...` | HTML cached at CDN |
| `age: >0`, `x-vercel-cache: HIT`, `cf-cache-status: HIT`, `x-nextjs-cache: HIT` | Served from cache |
| `x-vercel-id`, `cf-ray`, `via` | Tells you the hosting/CDN provider |
| `cache-control: private, no-cache, no-store` on HTML | Dynamic, uncached: slower TTFB |

### A2. TTFB and total time (run several times, from your region)

```bash
curl -s -o /dev/null -w "DNS:%{time_namelookup}s  Connect:%{time_connect}s  TLS:%{time_appconnect}s  TTFB:%{time_starttransfer}s  Total:%{time_total}s  Size:%{size_download}B\n" https://nsinn.com/
```

Compare **TTFB** to your own site. Cached CDN HTML is typically a small fraction of a dynamic origin render.

### A3. What's in the head (preloads, preconnects, CSS, fonts)

```bash
curl -s https://nsinn.com/ | grep -oE '<link[^>]+(preload|preconnect|stylesheet)[^>]*>' | sed 's/></>\n</g'
```

Count CSS files and look for font preloads:

```bash
curl -s https://nsinn.com/ | grep -oE '/_next/static/[^"]+\.css' | sort -u | wc -l
curl -s https://nsinn.com/ | grep -oE '/_next/static/media/[^"]+\.woff2' | sort -u
```

### A4. How much JavaScript is shipped (compressed)

```bash
URL=https://nsinn.com
curl -s $URL | grep -oE '/_next/static/chunks/[A-Za-z0-9_.~%-]+\.js' | sort -u > js.txt
wc -l js.txt
total=0
while read p; do
  s=$(curl -s -H "Accept-Encoding: br,gzip" -o /dev/null -w "%{size_download}" "$URL$p")
  total=$((total+s))
done < js.txt
echo "Approx transferred JS: $((total/1024)) KB"
```

(Counts script tags in the HTML only; dynamically loaded chunks aren't included.)

### A5. Full lab report

```bash
npx lighthouse https://nsinn.com --preset=perf --form-factor=mobile --output=json --output-path=./nsinn.json
npx lighthouse https://nsinn.com --preset=perf --form-factor=mobile --view
```

Also open https://pagespeed.web.dev, paste the URL, and read the **field data** section (real Chrome users).

### A6. DevTools check on a real browser
1. Chrome → DevTools → **Network** → Disable cache OFF, throttle to "Fast 4G", CPU 4× slowdown.
2. Reload. Look at: first request waterfall, which files are render-blocking, font request, image sizes actually downloaded (`/_next/image?...w=`).
3. **Performance** tab → record load → check LCP element, long tasks (> 50 ms), layout shifts.
4. Click internal links with the Network tab open: do you see `?_rsc=` prefetch requests? That's route prefetching in action, and page-to-page navigation with no full document reload.

---

## B. Audit checklist for YOUR Next.js site

Mark each line ✅ / ❌ / n/a.

### Rendering & data
- [ ] Marketing/content pages are static or cached (not rendered per request)
- [ ] Dynamic parts are wrapped in `<Suspense>` with skeletons
- [ ] No data waterfalls (independent requests use `Promise.all`)
- [ ] Every upstream fetch has a timeout and a fallback
- [ ] Cache tags + webhook revalidation for content that changes
- [ ] App server and database are in the same region
- [ ] `cookies()` / `headers()` / `searchParams` are not read in the root layout (that makes every page dynamic)

### JavaScript
- [ ] Pages are Server Components; `'use client'` only on small leaves
- [ ] Bundle analyzer run; top 5 largest dependencies reviewed
- [ ] Heavy widgets (chat, maps, charts, editors) loaded with `dynamic()` or on interaction
- [ ] Initial JS ≤ 150 KB compressed on marketing pages
- [ ] No long tasks > 200 ms during load (Performance tab)
- [ ] React Compiler enabled and verified

### Images
- [ ] All images use `next/image` (ESLint `no-img-element` = error)
- [ ] Exactly one `preload` image per page (the LCP element)
- [ ] Every image has width/height or an aspect-ratio container
- [ ] Every responsive image has an accurate `sizes`
- [ ] Logos and icons are SVG
- [ ] `formats: ['image/avif','image/webp']`; sensible `qualities`; long `minimumCacheTTL` for versioned URLs
- [ ] No giant hero videos/GIFs autoplaying on mobile

### Fonts & CSS
- [ ] `next/font` only; no external font links
- [ ] ≤ 2 font files; subsets set; `display: swap`
- [ ] No `@import` chains in CSS
- [ ] CSS total reasonable (check Coverage tab for unused CSS)

### Third parties
- [ ] Inventory of every third-party script with an owner and justification
- [ ] Each loaded with `lazyOnload`/on interaction where possible
- [ ] Tag manager container audited; unused tags removed
- [ ] Consider server-side tagging
- [ ] Only necessary `preconnect` hints (≤ 2)

### Navigation
- [ ] All internal links use `next/link`
- [ ] `loading.tsx` or Suspense fallbacks exist for slow routes
- [ ] Tested in production mode (`next build && next start`)
- [ ] Layouts persist (header/footer not remounted)

### Network & hosting
- [ ] CDN in front; HTML cached where safe
- [ ] Brotli enabled; HTTP/2 or HTTP/3
- [ ] Correct cache headers on static assets and public files
- [ ] Redirect chains removed (one hop max); `www`/non-`www` canonicalized

### Reliability
- [ ] `error.tsx`, `global-error.tsx`, `not-found.tsx` present
- [ ] Error tracking + alerts on error rate and p95 latency
- [ ] Preview deploys per PR; one-click rollback
- [ ] Dependencies pinned; Next.js on latest patch; advisories reviewed
- [ ] Health check + uptime monitoring

### Monitoring & process
- [ ] Lighthouse CI budgets block regressions in PRs
- [ ] Real-user monitoring for LCP/INP/CLS (field data)
- [ ] Performance review in each sprint; one owner for performance

---

## C. 4-Week Roadmap

### Week 1 — Measure + quick wins (usually the biggest gains)
1. Baseline: Lighthouse mobile ×3, PageSpeed field data, header + TTFB checks (section A).
2. Fix images: `next/image` everywhere, correct `sizes`, one `preload`, SVG logos.
3. Fonts: move to `next/font`, one family.
4. Remove or defer unneeded third-party scripts.
5. Upgrade to the latest Next.js 16.x patch.

**Expected result:** LCP and CLS improve noticeably; page weight drops.

### Week 2 — Rendering and JavaScript
1. Classify each route: static / cached / dynamic.
2. Convert eligible routes to static or cached (`'use cache'`, `cacheLife`, `cacheTag`).
3. Wrap dynamic sections in `<Suspense>`; add skeletons and `loading.tsx`.
4. Run the bundle analyzer; replace heavy libraries; push `'use client'` down; `dynamic()` import widgets.
5. Parallelize data fetches; add timeouts.

**Expected result:** lower TTFB and less JS; faster interaction.

### Week 3 — Infrastructure and caching
1. Put a CDN in front; verify cache headers; enable Brotli and HTTP/2+/3.
2. Co-locate the app with the database/API.
3. Add webhook → `revalidateTag` flows for content that changes.
4. Set long-lived cache for versioned assets and sensible SWR for public files.

**Expected result:** stable, low TTFB worldwide; repeat visits near-instant.

### Week 4 — Reliability and guardrails
1. Error boundaries, not-found pages, error tracking, alerts.
2. Lighthouse CI budgets in the pipeline.
3. Web-vitals RUM dashboard.
4. Rollback and preview-deploy process documented.
5. Written third-party policy: "no script ships without an owner and a measured cost."

**Expected result:** speed that stays fast and an app that degrades gracefully.

---

## D. Compare your site to nsinn.com (scorecard)

| Area | nsinn.com (observed) | Your site | Action |
|---|---|---|---|
| Framework | Next.js App Router | | |
| Content in first HTML | Yes | | |
| Fonts | 1 self-hosted WOFF2, preloaded, size-adjusted | | |
| Preloaded critical assets | Font + logo SVG | | |
| Low-priority JS hint | Yes (`fetchpriority="low"`) | | |
| Third-party origins hinted | 1 (GTM) | | |
| CSS files in head | ~21 (4 blocking + 17 preloaded) | | |
| Image pipeline | `next/image` (`/_next/image`) | | |
| Asset fingerprinting | Hashed `/_next/static/chunks/` | | |
| HTML size | ≈ 163 KB uncompressed | | |
| CDN / cache headers | Unverified: run A1 | | |
| TTFB | Unverified: run A2 | | |
| Lighthouse mobile | Unverified: run A5 | | |

---

## E. Final advice

1. **Subtract before you optimize.** Most of nsinn's speed is things it did *not* ship: no widgets, no extra fonts, little JS.
2. **One owner, one budget.** Performance without an owner decays.
3. **Measure real users.** Lab scores are for debugging; field data is the truth.
4. **Don't go headless/complex just for speed.** A well-built Next.js (or even a theme) site with the habits above beats a slow headless build. Their own blog says the same.
5. Re-check this guide against the official docs for your Next.js version: https://nextjs.org/docs/app/guides (production checklist, caching, images, fonts, third-party scripts).
