import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import path from 'node:path'
import devMockApi from './scripts/dev-mock-api.mjs'

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/linkedin-oauth': {
        target: 'https://www.linkedin.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/linkedin-oauth/, ''),
      },
      '/linkedin-api': {
        target: 'https://api.linkedin.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/linkedin-api/, ''),
      }
    },
  },
  plugins: [
    // Dev-only sample jobs; active only with `npm run dev:mock`.
    devMockApi(),
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler'],
        ],
      },
    }),
    tailwindcss(),
    // Sentry source-map upload — runs only when SENTRY_AUTH_TOKEN is set
    // at build time (Azure SWA build env). Without the token, the plugin
    // is a no-op so local dev / CI without Sentry credentials still
    // builds. With it, production deploys upload the hidden maps so
    // Sentry can deminify stack traces but users never see them.
    sentryVitePlugin({
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      // Only upload when all three are set; otherwise the plugin
      // short-circuits silently (which is what we want in dev).
      disable: !process.env.SENTRY_AUTH_TOKEN || !process.env.SENTRY_ORG || !process.env.SENTRY_PROJECT,
      sourcemaps: {
        // Vite emits source maps next to bundles when build.sourcemap
        // is set below; the plugin uploads them and then deletes them
        // from the dist so the prod bundle ships without `.map`
        // references.
        filesToDeleteAfterUpload: ['./dist/**/*.map'],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
    css: true,
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/**'],
  },
  build: {
    chunkSizeWarningLimit: 600,
    // 'hidden' generates source maps next to the bundle but does NOT
    // emit a `//# sourceMappingURL=` comment in the JS, so:
    // - prod users with DevTools cannot auto-load our source
    // - the Sentry plugin above can still ingest the maps
    //
    // Azure Static Web Apps deploys EVERY file in dist/, including .map
    // files — and they would still be accessible at predictable URLs
    // (/assets/index-<hash>.js.map) even without sourceMappingURL. So
    // the build script wraps `vite build` with a final `find ... -delete`
    // pass on .map files; the Sentry plugin's filesToDeleteAfterUpload
    // is a parallel safeguard for the upload-enabled path.
    sourcemap: 'hidden',
    rollupOptions: {
      output: {
        // Split heavy deps into named chunks so the landing-page entry
        // stays small. Each chunk loads only on routes that actually
        // import it (Vite's tree-shaker + dynamic-import detection
        // does the wiring; we just hint at the boundaries here).
        //
        // Why these splits:
        //   - vendor: framework. Always needed; cached aggressively.
        //   - animation: framer-motion is ~50KB gzipped, used heavily
        //     on the landing/explore animated steps but not the dashboard.
        //   - charts: recharts is admin-only; pulling it out means
        //     /home users never download chart code.
        //   - analytics: posthog + sentry can defer-load in the
        //     background after first paint without blocking LCP.
        //   - icons: heroicons + phosphor are tree-shakeable but their
        //     ESM split files balloon the entry; chunking them keeps
        //     hot reloads fast.
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router'],
          animation: ['framer-motion'],
          charts: ['recharts'],
          analytics: ['posthog-js', '@posthog/react', '@sentry/react'],
          icons: ['@heroicons/react', '@phosphor-icons/react'],
        },
      },
    },
  },
})
