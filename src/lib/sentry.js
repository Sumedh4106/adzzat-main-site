import * as Sentry from '@sentry/react';

/**
 * initSentry wires browser-side Sentry once at app boot. Returns true if
 * Sentry was initialised, false if it was a no-op (DSN missing). Callers
 * can use the return value to skip Sentry-aware integrations.
 *
 * Why this lives in its own module:
 * - main.jsx stays small and readable.
 * - We can swap or extend the integration list (e.g. session replay,
 *   distributed tracing) in one place.
 * - Tests can call this with a fake DSN and assert behaviour without
 *   pulling Sentry into every other test file.
 *
 * SECURITY: do NOT log PII (resume content, JWTs, Clerk tokens). Sentry's
 * default beforeSend strips most of it but URL query strings can carry
 * stuff — we sanitize those explicitly below.
 */
export function initSentry({ dsn, environment, release } = {}) {
    if (!dsn) {
        return false;
    }

    Sentry.init({
        dsn,
        environment: environment || (import.meta.env.MODE === 'production' ? 'production' : 'development'),
        release,
        // Browser-side performance tracing samples expensive — keep it
        // low for now. Bump after we have a feel for traffic volume.
        tracesSampleRate: 0.1,
        // Session-replay is intentionally off pending a privacy review:
        // resume PII would land in replays without explicit masking.
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 0,
        // Strip query strings from breadcrumb URLs to avoid leaking
        // tokens passed via ?token=… or referral codes that look
        // sensitive in aggregate.
        beforeBreadcrumb(breadcrumb) {
            if (breadcrumb.category === 'navigation' || breadcrumb.category === 'fetch' || breadcrumb.category === 'xhr') {
                if (typeof breadcrumb.data?.url === 'string') {
                    try {
                        const u = new URL(breadcrumb.data.url, window.location.origin);
                        u.search = '';
                        breadcrumb.data.url = u.toString();
                    } catch {
                        // best-effort — non-URL values pass through
                    }
                }
            }
            return breadcrumb;
        },
        // Final scrub before send — drop anything that looks like an
        // Authorization header value the SDK auto-attached.
        beforeSend(event) {
            if (event.request?.headers) {
                const headers = { ...event.request.headers };
                for (const k of Object.keys(headers)) {
                    if (k.toLowerCase() === 'authorization' || k.toLowerCase() === 'cookie') {
                        headers[k] = '[redacted]';
                    }
                }
                event.request.headers = headers;
            }
            return event;
        },
    });
    return true;
}

/**
 * captureExceptionWithContext — thin wrapper used by ErrorBoundary so the
 * call site doesn't need to import Sentry directly. Kept compatible with
 * Sentry's own API so future swaps (e.g. to a different reporter) only
 * touch this file.
 */
export function captureExceptionWithContext(error, context) {
    Sentry.captureException(error, { extra: context });
}
