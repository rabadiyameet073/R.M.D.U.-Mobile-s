import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/*
 * Static-media caching.
 *
 * The storefront's heaviest requests are the background clips under /media
 * (1.1 MB to 24 MB each) and a browser only re-uses them when the response
 * carries a cache directive. Two rules, because the two trees differ:
 *
 * - /assets is content-hashed by the build, so it can be cached forever.
 * - /media keeps stable filenames — the admin console stores those URLs in
 *   `categories.hero_video_url` and `site_settings` — so it gets a long but
 *   replaceable window instead of `immutable`.
 *
 * In dev a replaced clip must still show up on the next reload, so /media
 * revalidates there and the long window only applies to preview/production.
 * Hosts that ignore middleware (Netlify, Cloudflare Pages) get the same policy
 * from `public/_headers`.
 */
const PRODUCTION_CACHE = [
  { test: /^\/sw\.js$/, header: 'public, max-age=0, must-revalidate' },
  { test: /^\/assets\//, header: 'public, max-age=31536000, immutable' },
  { test: /^\/media\//, header: 'public, max-age=2592000, stale-while-revalidate=86400' },
]

const DEV_CACHE = [
  { test: /^\/media\//, header: 'public, max-age=0, must-revalidate' },
]

function cacheHeaders(rules) {
  return (server) => {
    server.middlewares.use((req, res, next) => {
      const path = (req.url || '').split('?')[0]
      const rule = rules.find((entry) => entry.test.test(path))
      if (rule) res.setHeader('Cache-Control', rule.header)
      next()
    })
  }
}

/*
 * Phone photos come from Supabase Storage. Opening that connection while the
 * page is still loading saves a DNS + TLS round trip on the first photo. No
 * `crossorigin`: <img> requests use the credentialed pool, not the CORS one.
 */
function photoServerPreconnect(mode) {
  const raw = (loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL || '').trim()
  let origin = ''
  if (raw) {
    try {
      origin = new URL(raw).origin
    } catch {
      origin = ''
    }
  }
  return {
    name: 'rmdu-photo-server-preconnect',
    transformIndexHtml: () =>
      origin
        ? [{ tag: 'link', attrs: { rel: 'preconnect', href: origin }, injectTo: 'head-prepend' }]
        : [],
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    photoServerPreconnect(mode),
    {
      name: 'rmdu-static-cache-headers',
      configureServer: cacheHeaders(DEV_CACHE),
      configurePreviewServer: cacheHeaders(PRODUCTION_CACHE),
    },
  ],
  build: {
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-gsap': ['gsap'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
  server: {
    port: 5100,
    strictPort: true, // Forces Vite to always use 5100 (fails if 5100 is unavailable instead of changing port)
    host: true,
    proxy: {
      '/docs': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/redoc': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/openapi.json': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 5100,
    strictPort: true,
    proxy: {
      '/docs': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/redoc': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/openapi.json': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  }
}))
