/**
 * Per-route document head.
 *
 * With hash routing the server always served one `<head>`, so every page shared
 * the home page's title and description: a category link unfurled as "RMDU
 * Mobile — Inspiring Excellence" and search engines saw exactly one document.
 * This hook writes the tags a page owns (title, description, canonical, Open
 * Graph, Twitter card) and a JSON-LD block, and removes only what it added.
 *
 * The canonical URL is absolute and ignores query strings, so `/search?page=2`
 * does not compete with `/search` for the same content.
 */

import { useEffect } from 'react';

const JSON_LD_ID = 'rmdu-jsonld';

/** Absolute origin used for canonical/OG URLs. */
export function siteOrigin() {
  const configured = import.meta.env.VITE_SITE_URL;
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined') return window.location.origin;
  return 'https://rmdumobiles.com';
}

export function absoluteUrl(path) {
  if (!path) return siteOrigin();
  if (/^https?:\/\//i.test(path)) return path;
  return `${siteOrigin()}${path.startsWith('/') ? '' : '/'}${path}`;
}

function upsertMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([name, value]) => {
    if (value === undefined || value === null || value === '') element.removeAttribute(name);
    else element.setAttribute(name, value);
  });
  return element;
}

function upsertLink(rel, href) {
  let element = document.head.querySelector(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  if (href) element.setAttribute('href', href);
  else element.removeAttribute('href');
  return element;
}

function writeJsonLd(payload) {
  const existing = document.getElementById(JSON_LD_ID);
  if (existing) existing.remove();
  if (!payload) return;
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.id = JSON_LD_ID;
  // `<` is escaped because a JSON-LD block sits inside an HTML document: a
  // review title containing `</script>` would otherwise close the tag early.
  // `\u003c` is the same character after JSON parsing, so the data is unchanged.
  script.textContent = JSON.stringify(payload).replace(/</g, '\\u003c');
  document.head.appendChild(script);
}

/** Longest title worth writing: past this a search result truncates it anyway. */
export const TITLE_MAX = 60;

/** Cut at a word boundary so a truncated title does not end mid-word. */
function trimToWord(text, budget) {
  if (text.length <= budget) return text;
  const clipped = text.slice(0, budget);
  const lastSpace = clipped.lastIndexOf(' ');
  return (lastSpace > budget * 0.5 ? clipped.slice(0, lastSpace) : clipped).trim();
}

/**
 * Fit a title into the 50–60 character budget from Module 02 §1.
 *
 * The suffix goes first, because "… | RMDU Mobiles" is the least informative
 * part of a title, and only then is the page's own title trimmed. Nothing is
 * cut when it already fits.
 */
export function fitTitle(title, { brandSuffix = true, max = TITLE_MAX } = {}) {
  if (!title) return 'RMDU Mobiles | Honest phone recommendations';
  const suffixed = brandSuffix ? `${title} | RMDU Mobiles` : title;
  if (suffixed.length <= max) return suffixed;
  if (title.length <= max) return title;
  return `${trimToWord(title, max - 1)}…`;
}

/**
 * Set the tags one page owns.
 *
 * @param {object} options
 * @param {string} options.title           Page title (the brand suffix is added).
 * @param {boolean} [options.brandSuffix]  Set false when `title` already carries the brand.
 * @param {string} [options.description]   Meta description.
 * @param {string} [options.path]          Route path used for canonical/og:url.
 * @param {string} [options.image]         Absolute or root-relative image URL.
 * @param {string} [options.type]          Open Graph type (`website`, `product`, ...).
 * @param {boolean} [options.noindex]      Keep the page out of the index.
 * @param {object} [options.jsonLd]        Structured data for this page.
 */
export function useDocumentHead({
  title,
  brandSuffix = true,
  description,
  path,
  image,
  type = 'website',
  noindex = false,
  jsonLd,
} = {}) {
  useEffect(() => {
    const fullTitle = fitTitle(title, { brandSuffix });
    const canonical = absoluteUrl(path || window.location.pathname);
    const socialImage = image ? absoluteUrl(image) : absoluteUrl('/media/logo.png');

    document.title = fullTitle;
    upsertMeta('meta[name="description"]', { name: 'description', content: description });
    upsertMeta('meta[name="robots"]', {
      name: 'robots',
      content: noindex ? 'noindex, follow' : 'index, follow',
    });
    upsertLink('canonical', canonical);

    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
    upsertMeta('meta[property="og:description"]', {
      property: 'og:description',
      content: description,
    });
    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: type });
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonical });
    upsertMeta('meta[property="og:image"]', { property: 'og:image', content: socialImage });
    upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: 'RMDU Mobiles' });

    upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' });
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: fullTitle });
    upsertMeta('meta[name="twitter:description"]', {
      name: 'twitter:description',
      content: description,
    });
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: socialImage });

    writeJsonLd(jsonLd);

    return () => {
      // The next page writes its own block; drop this one so a stale Product
      // schema cannot be read on the category page that follows it.
      writeJsonLd(null);
    };
    // The route identity is the serialized payload: pages pass a fresh object
    // every render, and comparing by reference would rewrite tags constantly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitTitle(title, { brandSuffix }), brandSuffix, description, path, image, type, noindex, JSON.stringify(jsonLd || null)]);
}

/** JSON-LD for the site itself, used by the home page. */
export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'RMDU Mobiles',
    url: siteOrigin(),
    description:
      "RMDU Mobiles — don't just upgrade your phone, upgrade your statement. Honest, score-driven phone recommendations for the Indian market.",
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteOrigin()}/search/{search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

/** JSON-LD breadcrumb trail for a category or device page. */
export function breadcrumbJsonLd(trail) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
