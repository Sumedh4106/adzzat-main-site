import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from "react-router";
import { AuthProvider } from './context/AuthContext';
import { TourProvider } from './context/TourContext';
import { ToastProvider } from './components/ui/toast-provider';
import { initSentry } from './lib/sentry';
import posthog from 'posthog-js';
import { PostHogErrorBoundary, PostHogProvider } from '@posthog/react';
import { initMetaPixel } from './lib/meta-pixel';

// Init Sentry FIRST so any error during AuthProvider boot is captured.
// No-ops when VITE_SENTRY_DSN is unset (dev / preview / forks).
initSentry({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT,
    release: import.meta.env.VITE_SENTRY_RELEASE,
});

// PostHog init — production-only.
//
// In dev, the api_host points at /api/ingest which is served by an
// Azure Static Web Apps Function in production but doesn't exist on
// the local Vite dev server. Initializing in dev produced a stream
// of 404s on /api/ingest/array, /api/ingest/flags, /api/ingest/e,
// plus polluted real production analytics with developer events.
// We now skip init entirely outside production and outside CI E2E,
// guarded by an explicit env opt-in for the rare case a developer
// actually wants to test PostHog locally.
//
// `disable_compression: true` works around a server-side rejection
// observed in posthog-js v1.372 with `defaults: '2026-01-30'`: the
// SDK gzips request bodies via CompressionStream, but in some
// environments those bytes fail PostHog's server-side gzip decoder
// with "failed to decode request: invalid GZIP data". Sending raw
// JSON adds ~3-5 KB per batch — acceptable cost for reliability.
//
// `ui_host` keeps the toolbar's "open in PostHog" deep links
// pointing at the real dashboard regardless of api_host.
const POSTHOG_TOKEN = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN;
const POSTHOG_HOST = import.meta.env.VITE_PUBLIC_POSTHOG_HOST;
const FORCE_DEV_POSTHOG = import.meta.env.VITE_ENABLE_POSTHOG_DEV === 'true';
const POSTHOG_ENABLED = Boolean(POSTHOG_TOKEN) && (import.meta.env.PROD || FORCE_DEV_POSTHOG);
if (POSTHOG_ENABLED) {
  posthog.init(POSTHOG_TOKEN, {
    api_host: POSTHOG_HOST,
    ui_host: 'https://eu.posthog.com',
    defaults: '2026-01-30',
    disable_compression: true,
  });
}

// Meta Pixel init — production-only, for the same reason as PostHog:
// developer page loads and E2E runs would otherwise land in the ad
// account as real traffic, skewing the conversion counts Meta optimises
// delivery against. VITE_ENABLE_META_PIXEL_DEV=true is the escape hatch
// for verifying the install locally with Meta's Pixel Helper.
//
// Fired before render so the entry PageView is recorded even if the
// user bounces before hydration finishes; useMetaPixelPageViews() takes
// over for every route change after that.
const META_PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID;
const FORCE_DEV_META_PIXEL = import.meta.env.VITE_ENABLE_META_PIXEL_DEV === 'true';
initMetaPixel({
  pixelId: META_PIXEL_ID,
  enabled: import.meta.env.PROD || FORCE_DEV_META_PIXEL,
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PostHogProvider client={posthog}>
      <PostHogErrorBoundary>
        <BrowserRouter>
          <AuthProvider>
            <TourProvider>
              <ToastProvider>
                <App />
              </ToastProvider>
            </TourProvider>
          </AuthProvider>
        </BrowserRouter>
      </PostHogErrorBoundary>
    </PostHogProvider>
  </StrictMode>,
)
