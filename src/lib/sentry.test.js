import { describe, it, expect, beforeEach, vi } from 'vitest';

// Sentry has heavy global side effects on init (registers handlers on
// window etc.). We mock the SDK so each test is hermetic.
vi.mock('@sentry/react', () => {
    return {
        init: vi.fn(),
        captureException: vi.fn(),
    };
});

import * as Sentry from '@sentry/react';
import { initSentry, captureExceptionWithContext } from './sentry';

describe('initSentry', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // Critical contract: when DSN is absent, NOTHING happens. This is
    // what lets dev / preview / forks build cleanly without leaking
    // events to a Sentry project.
    it('is a no-op when DSN is missing', () => {
        const ok = initSentry({ dsn: '' });
        expect(ok).toBe(false);
        expect(Sentry.init).not.toHaveBeenCalled();
    });

    it('is a no-op when DSN is undefined', () => {
        const ok = initSentry({});
        expect(ok).toBe(false);
        expect(Sentry.init).not.toHaveBeenCalled();
    });

    it('initialises with the supplied DSN, environment, release', () => {
        const ok = initSentry({
            dsn: 'https://abc@xxx.ingest.sentry.io/123',
            environment: 'staging',
            release: 'aggregator-fe@1.2.3',
        });
        expect(ok).toBe(true);
        expect(Sentry.init).toHaveBeenCalledTimes(1);
        const cfg = Sentry.init.mock.calls[0][0];
        expect(cfg.dsn).toBe('https://abc@xxx.ingest.sentry.io/123');
        expect(cfg.environment).toBe('staging');
        expect(cfg.release).toBe('aggregator-fe@1.2.3');
    });

    // Privacy: session replay must stay OFF until we have a masking
    // policy for resume content. The test locks the value so a future
    // "let's enable replays" edit is forced through code review.
    it('disables session replay by default', () => {
        initSentry({ dsn: 'https://abc@xxx.ingest.sentry.io/123' });
        const cfg = Sentry.init.mock.calls[0][0];
        expect(cfg.replaysSessionSampleRate).toBe(0);
        expect(cfg.replaysOnErrorSampleRate).toBe(0);
    });

    // PII scrubbing: Authorization and Cookie headers must be redacted
    // before send. Sentry's auto-instrumentation will attach them
    // otherwise.
    it('scrubs Authorization and Cookie headers in beforeSend', () => {
        initSentry({ dsn: 'https://abc@xxx.ingest.sentry.io/123' });
        const cfg = Sentry.init.mock.calls[0][0];
        const event = {
            request: {
                headers: {
                    Authorization: 'Bearer eyJhbGciOi...',
                    Cookie: 'session=secret',
                    'Content-Type': 'application/json',
                },
            },
        };
        const out = cfg.beforeSend(event);
        expect(out.request.headers.Authorization).toBe('[redacted]');
        expect(out.request.headers.Cookie).toBe('[redacted]');
        // Non-sensitive headers are preserved.
        expect(out.request.headers['Content-Type']).toBe('application/json');
    });

    // URL query strings can carry tokens or referral codes — strip them
    // from breadcrumb URLs before they're stored.
    it('strips query strings from URL breadcrumbs', () => {
        initSentry({ dsn: 'https://abc@xxx.ingest.sentry.io/123' });
        const cfg = Sentry.init.mock.calls[0][0];
        const breadcrumb = {
            category: 'fetch',
            data: { url: 'https://api.adzzat.com/api/v1/jobs?token=secret&page=1' },
        };
        const out = cfg.beforeBreadcrumb(breadcrumb);
        expect(out.data.url).not.toContain('token=secret');
        expect(out.data.url).not.toContain('page=1');
    });
});

describe('captureExceptionWithContext', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('forwards to Sentry.captureException with extra context', () => {
        const err = new Error('boom');
        captureExceptionWithContext(err, { componentStack: 'in <Foo>' });
        expect(Sentry.captureException).toHaveBeenCalledWith(err, {
            extra: { componentStack: 'in <Foo>' },
        });
    });
});
