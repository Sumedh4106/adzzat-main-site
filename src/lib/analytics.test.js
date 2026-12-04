import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('posthog-js', () => {
    return {
        default: {
            identify: vi.fn(),
            capture: vi.fn(),
            reset: vi.fn(),
            register: vi.fn(),
            opt_out_capturing: vi.fn(),
            opt_in_capturing: vi.fn(),
            __loaded: true,
        },
    };
});

import posthog from 'posthog-js';
import { track, identify, reset, sha256Hex, scrubProperties } from './analytics';
import { initMetaPixel, __resetMetaPixelForTests } from './meta-pixel';
import { EVENTS } from './analytics-events';

describe('sha256Hex', () => {
    it('hashes input deterministically and returns hex string', async () => {
        const a = await sha256Hex('user@example.com');
        const b = await sha256Hex('user@example.com');
        expect(a).toBe(b);
        expect(a).toMatch(/^[a-f0-9]{64}$/);
    });

    // CRITICAL: this hash MUST match the BE's analytics.HashEmail in
    // /Users/eshller/Documents/Code/Adzzat/Aggregator-BE/analytics/posthog.go
    // which lowercases + trims before hashing. If the FE keeps inputs
    // raw and the BE normalises, cohort filters joining on email_hash
    // diverge silently — every PostHog query that correlates a
    // BE-sourced event (email_otp_sent uses anonymous:HashEmail) with
    // an FE identify() call would lose that user.
    it('lowercases input before hashing (matches BE HashEmail)', async () => {
        const a = await sha256Hex('user@example.com');
        const b = await sha256Hex('USER@example.com');
        expect(a).toBe(b);
    });

    it('trims whitespace before hashing (matches BE HashEmail)', async () => {
        const a = await sha256Hex('user@example.com');
        const b = await sha256Hex('  user@example.com  ');
        expect(a).toBe(b);
    });

    it('still produces different hashes for different normalised inputs', async () => {
        const a = await sha256Hex('user@example.com');
        const b = await sha256Hex('other@example.com');
        expect(a).not.toBe(b);
    });

    it('normalises empty string consistently', async () => {
        const a = await sha256Hex('');
        expect(a).toMatch(/^[a-f0-9]{64}$/);
    });
});

describe('scrubProperties — PII guardrail', () => {
    // Keys that must NEVER reach PostHog. The wrapper drops them entirely
    // (returns undefined for the value) rather than partial-redacting,
    // because partial redaction is easy to bypass and the developer
    // probably meant to use a hash anyway.
    const FORBIDDEN = [
        'email', 'name', 'firstName', 'lastName', 'fullName', 'phone',
        'password', 'token', 'authToken', 'apiKey', 'jwt', 'sessionToken',
        'resumeText', 'rawText', 'ssn', 'dob',
    ];

    for (const key of FORBIDDEN) {
        it(`drops ${key}`, () => {
            const out = scrubProperties({ [key]: 'sensitive', safe: 'ok' });
            expect(out).not.toHaveProperty(key);
            expect(out).toHaveProperty('safe', 'ok');
        });

        it(`drops ${key} regardless of casing`, () => {
            const upper = key[0].toUpperCase() + key.slice(1);
            const out = scrubProperties({ [upper]: 'sensitive' });
            expect(out).not.toHaveProperty(upper);
        });
    }

    it('keeps known-safe keys', () => {
        const safe = {
            job_id: 42,
            page_num: 1,
            ms_to_parse: 230,
            provider: 'google',
            is_internal: true,
            position_in_list: 7,
        };
        const out = scrubProperties(safe);
        expect(out).toEqual(safe);
    });

    it('truncates suspiciously long string values to 200 chars', () => {
        const long = 'A'.repeat(5000);
        const out = scrubProperties({ search_query: long });
        expect(out.search_query.length).toBeLessThanOrEqual(200);
    });

    it('drops nested objects entirely (no deep traversal — too risky)', () => {
        const out = scrubProperties({
            job_id: 1,
            user: { email: 'oops@example.com', name: 'oops' },
        });
        expect(out).toHaveProperty('job_id', 1);
        expect(out).not.toHaveProperty('user');
    });
});

describe('track', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('forwards the event name and scrubbed properties to posthog.capture', () => {
        track('apply_submitted', { job_id: 42, email: 'leak@example.com', is_internal: false });
        expect(posthog.capture).toHaveBeenCalledWith('apply_submitted', {
            job_id: 42,
            is_internal: false,
        });
    });

    it('still captures the event when properties are entirely PII (sends event with empty object)', () => {
        // Even if all properties are scrubbed, we want the event itself
        // recorded — it's still a funnel signal.
        track('login_completed', { email: 'oops@example.com' });
        expect(posthog.capture).toHaveBeenCalledWith('login_completed', {});
    });

    it('handles undefined/null properties gracefully', () => {
        track('signup_started');
        expect(posthog.capture).toHaveBeenCalledWith('signup_started', {});
    });
});

describe('identify', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('calls posthog.identify with the supplied distinct id and scrubbed properties', () => {
        identify('google|108abc', { signup_provider: 'google', country: 'IN' });
        expect(posthog.identify).toHaveBeenCalledWith('google|108abc', {
            signup_provider: 'google',
            country: 'IN',
        });
    });

    it('refuses to identify with an email-shaped distinct id (catches PII at boundary)', () => {
        identify('oops@example.com', { provider: 'google' });
        // Distinct ID looks like an email — must not call identify.
        expect(posthog.identify).not.toHaveBeenCalled();
    });

    it('refuses an empty distinct id', () => {
        identify('', { provider: 'google' });
        expect(posthog.identify).not.toHaveBeenCalled();
    });
});

describe('reset', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('calls posthog.reset', () => {
        reset();
        expect(posthog.reset).toHaveBeenCalledTimes(1);
    });
});

describe('track → Meta Pixel forwarding', () => {
    // track() is the single choke point that feeds both PostHog and the
    // pixel. If this wiring regresses, ad conversions stop silently —
    // nothing errors, the numbers just flatten in Events Manager.
    beforeEach(() => {
        vi.clearAllMocks();
        __resetMetaPixelForTests();
        window.fbq = vi.fn();
        window._fbq = window.fbq;
        initMetaPixel({ pixelId: '27884565651170160' });
        window.fbq.mockClear();
    });

    it('forwards a mapped conversion event to the pixel', () => {
        track(EVENTS.APPLY_SUBMITTED, { job_id: 42, is_internal: false });
        expect(window.fbq).toHaveBeenCalledWith('track', 'SubmitApplication', {
            content_ids: ['42'],
            content_type: 'product',
        });
    });

    it('does not forward unmapped events', () => {
        track(EVENTS.DASHBOARD_VIEWED, {});
        expect(window.fbq).not.toHaveBeenCalled();
    });

    it('forwards only scrubbed properties — PII cannot reach Meta', () => {
        // `email` is dropped by scrubProperties before forwarding, so
        // even a mapping that read props.email could not leak it.
        track(EVENTS.SIGNUP_COMPLETED, { provider: 'google', email: 'leak@example.com' });
        const [, , params] = window.fbq.mock.calls[0];
        expect(JSON.stringify(params)).not.toContain('leak@example.com');
    });

    it('still captures to PostHog when the pixel throws', () => {
        window.fbq = vi.fn(() => { throw new Error('blocked'); });
        expect(() => track(EVENTS.APPLY_SUBMITTED, { job_id: 1 })).not.toThrow();
        expect(posthog.capture).toHaveBeenCalledWith('apply_submitted', { job_id: 1 });
    });

    it('still forwards to the pixel when PostHog throws', () => {
        posthog.capture.mockImplementationOnce(() => { throw new Error('posthog down'); });
        track(EVENTS.APPLY_SUBMITTED, { job_id: 7 });
        expect(window.fbq).toHaveBeenCalledWith('track', 'SubmitApplication', {
            content_ids: ['7'],
            content_type: 'product',
        });
    });
});
