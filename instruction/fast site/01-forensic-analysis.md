# 01 — Forensic Analysis of nsinn.com

Method: page fetched with a web fetch tool and with Firecrawl (markdown, links, and `<link>`/`<script>` tags from the HTML) on 12 Dec 2026. Their blog post on headless commerce was also read for stated engineering philosophy.

**Important limits.** I could not capture HTTP response headers, TTFB, waterfall timings, JS bundle sizes, or Lighthouse scores. Everything below marked "inference" comes from patterns in the HTML, not from a performance trace. The commands in file 04 let you verify the gaps yourself in two minutes.

---

## 1. Confirmed: it is a Next.js App Router site

| Evidence in the HTML | Meaning |
|---|---|
| Image URLs like `/_next/image?url=%2Fimages%2F...&w=3840&q=75` | Next.js built-in image optimizer (`next/image`) |
| Assets under `/_next/static/chunks/` and `/_next/static/media/` | Next.js build output |
| `<link rel="stylesheet" ... data-precedence="next">` | React 19 stylesheet precedence handling, used by the App Router |
| `<meta name="next-size-adjust">` | Emitted with `next/font` fallback-font size adjustment |
| Their own blog: "Next.js 14+/15 App Router", RSC, ISR, `revalidateTag` | Team's stated stack and approach |

## 2. What the `<head>` reveals (the actual speed clues)

Extracted verbatim in structure from the live page:

| # | Observation | What it tells us | Confidence |
|---|---|---|---|
| 1 | `<link rel="preload" href="/_next/static/media/83afe278b6a6bb3c-s.p.db206357.woff2" as="font" crossorigin type="font/woff2">` | Font is **self-hosted** (no Google Fonts request), WOFF2, preloaded with `crossorigin` (required for fonts). The `-s` and `.p` in the filename are Next.js markers for size-adjusted fallback and preloaded font. | High |
| 2 | Only **one** font file is preloaded | One family / one variable font, so very little font data blocks text | High |
| 3 | `<meta name="next-size-adjust">` | Fallback system font is metrically adjusted, so when the web font swaps in, text barely moves (low CLS) | Medium-high |
| 4 | `<link rel="preload" as="image" href="/images/northstarlogo.svg">` | Header logo (above the fold) is fetched immediately. SVG is tiny and sharp. | High |
| 5 | 4 render-blocking `<link rel="stylesheet">` plus 17 `rel="preload" as="style"` for other CSS chunks | CSS is split into many small hashed files. Critical CSS blocks render; the rest is queued so route changes don't wait for CSS. | High (structure). The count of 21 CSS files is a possible weakness, see section 4. |
| 6 | `<link rel="preload" as="script" fetchpriority="low" href="/_next/static/chunks/59d1df61c0375049.js">` | A non-critical JS chunk is deliberately downgraded so it doesn't compete with CSS, font, and the logo | Medium-high |
| 7 | Chunk names are pure 16-char hashes (`38863ba0ad9e4115.css`) with no readable names | Pattern matches a Turbopack production build (the default bundler since Next.js 16). Webpack builds usually include names like `main-app-`, `webpack-`. | Medium (inference) |
| 8 | `<link rel="preconnect" href="https://www.googletagmanager.com/">` is the **only** preconnect | The only third-party origin worth warming is analytics. No font CDN, no chat, no review widget, no A/B tool in the head. | High |
| 9 | Chunks are fingerprinted (`.../chunks/<hash>.css`) | Safe to cache "forever" (immutable). Repeat visits and next pages re-use them. | High |
| 10 | Full page text (hero, FAQ, projects, footer) is present in the fetched HTML | Content is server-rendered / pre-rendered, not built in the browser | High |
| 11 | Raw HTML document ≈ 163 KB uncompressed | Normal for a Next.js page (includes inlined RSC payload). Brotli/gzip shrinks text like this a lot. Whether they compress was not verified. | Medium |

## 3. What the page content tells us

- It's a **text-first marketing page**: headline, a few sections, an FAQ, three case-study links, five partner logos, one team image. Few heavy images, no video, no carousel markup visible, no embedded widgets.
- All internal links are normal paths (`/contact`, `/case-study/...`). If these are `next/link` components (very likely), Next.js prefetches routes when links scroll into view in production. This is the main reason **page-to-page navigation feels instant**. Not directly observable from static HTML.
- `Skip to main content` link and semantic structure: accessibility and clean DOM, which also keeps the DOM small.
- Their case study claims **48% faster mobile page load** for a BigCommerce client. Speed is part of their product, which usually means someone owns performance.

## 4. What nsinn.com could do better (so you don't copy blindly)

These are observations, not criticism, and none are confirmed to hurt real performance:

1. **21 CSS files** on the homepage head. HTTP/2 and HTTP/3 handle many small files fine, but fewer, better-split CSS files usually cost less. Check the Network panel waterfall to see whether any are render-blocking in practice.
2. **`w=3840` in `/_next/image` URLs** for small partner logos appeared in the fetched markup. That is likely just the largest `srcset` candidate selected by the scraper, not what a real browser requests, but verify in DevTools. Logos should use accurate `sizes` (e.g. `sizes="160px"`) or be SVG.
3. Large "above-the-fold" background images (their OG image is a 1720×860 JPG `homebg.jpg`) should be checked for LCP weight if used as a hero background.
4. Google Tag Manager is the main third-party cost. Loading it after interaction or via server-side tagging is better (their own blog recommends sGTM/Zaraz).

## 5. What their own blog says they believe (stated, not proven for their homepage)

From "When Should You Actually Go Headless?" (Aug 2026, updated Nov 2026):

- Keep most UI as **React Server Components** → little client JS.
- **ISR + tagged revalidation** (`revalidateTag`) to update a single page instantly without full rebuilds.
- **`next/image`** with AVIF/WebP, `fetchpriority="high"` on the hero, reserved aspect-ratio boxes → low CLS.
- Keep the main thread lean: **no render-blocking tag-manager sprawl**, server-side GTM or Cloudflare Zaraz.
- Fetch live stock/prices through small edge API routes instead of re-rendering whole pages.
- Their targets: TTFB < 200 ms, LCP < 1.2 s, CLS = 0, INP < 100 ms. (These are stricter than Google's "good" thresholds of LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.)

## 6. Not verified (check these yourself)

| Unknown | How to check (see file 04) |
|---|---|
| Hosting/CDN (Vercel, Cloudflare, AWS, self-hosted) | `curl -I` → look at `server`, `x-vercel-id`, `cf-ray`, `via` |
| Is the HTML cached at the edge? | `cache-control`, `age`, `x-vercel-cache`, `x-nextjs-cache` |
| Brotli/gzip enabled | `content-encoding` header |
| Real TTFB / LCP / INP | Lighthouse + PageSpeed Insights (field data / CrUX) |
| JS size shipped | Network panel or the script in file 04 |
| Is the homepage fully static or cached dynamic | Header `x-nextjs-prerender` / cache status, and `cache-control: s-maxage` |

## 7. Bottom line

The site does the **basics extremely well and avoids the common mistakes**: server-rendered content, one self-hosted font, no third-party clutter, optimized images, split and fingerprinted assets, and low-priority hints for non-critical JS. Its fast feel is mostly **discipline (what they didn't add)**, not exotic tricks. That is good news: you can copy it.
