import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
    initMetaPixel,
    isMetaPixelReady,
    trackMetaEvent,
    trackMetaCustom,
    trackMetaPageView,
    forwardToMetaPixel,
    META_STANDARD_EVENTS,
    EVENT_TO_META,
    __resetMetaPixelForTests,
} from './meta-pixel';
import { EVENTS } from './analytics-events';

const PIXEL_ID = '27884565651170160';

/**
 * The real loader injects a <script> and lets fbevents.js replace the
 * shim. In jsdom nothing loads it, so we install a spy under
 * window.fbq BEFORE init — installFbq() returns early when window.fbq
 * already exists, which is exactly the branch that keeps a
 * double-loaded pixel from clobbering a live queue.
 */
function installFakeFbq() {
    const fbq = vi.fn();
    window.fbq = fbq;
    window._fbq = fbq;
    return fbq;
}

beforeEach(() => {
    __resetMetaPixelForTests();
    delete window.fbq;
    delete window._fbq;
    document.querySelectorAll('script[src*="fbevents"]').forEach((s) => s.remove());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('initMetaPixel', () => {
    it('initialises the pixel and fires the entry PageView', () => {
        const fbq = installFakeFbq();
        expect(initMetaPixel({ pixelId: PIXEL_ID })).toBe(true);
        expect(fbq).toHaveBeenCalledWith('init', PIXEL_ID);
        expect(fbq).toHaveBeenCalledWith('track', 'PageView');
    });

    it('coerces a numeric pixel ID to a string', () => {
        const fbq = installFakeFbq();
        initMetaPixel({ pixelId: 27884565651170160 });
        expect(fbq).toHaveBeenCalledWith('init', '27884565651170160');
    });

    it('is a no-op when disabled — dev builds must not touch the ad account', () => {
        const fbq = installFakeFbq();
        expect(initMetaPixel({ pixelId: PIXEL_ID, enabled: false })).toBe(false);
        expect(fbq).not.toHaveBeenCalled();
        expect(isMetaPixelReady()).toBe(false);
    });

    it('is a no-op when the pixel ID is unset', () => {
        const fbq = installFakeFbq();
        expect(initMetaPixel({ pixelId: undefined })).toBe(false);
        expect(fbq).not.toHaveBeenCalled();
    });

    it('ignores repeat calls so PageView is never double-counted', () => {
        const fbq = installFakeFbq();
        initMetaPixel({ pixelId: PIXEL_ID });
        initMetaPixel({ pixelId: PIXEL_ID });
        const pageViews = fbq.mock.calls.filter((c) => c[0] === 'track' && c[1] === 'PageView');
        expect(pageViews).toHaveLength(1);
    });

    it('injects fbevents.js when no shim exists yet', () => {
        initMetaPixel({ pixelId: PIXEL_ID });
        const script = document.querySelector('script[src*="fbevents.js"]');
        expect(script).not.toBeNull();
        expect(script.async).toBe(true);
        expect(typeof window.fbq).toBe('function');
    });

    it('queues calls made before fbevents.js defines callMethod', () => {
        initMetaPixel({ pixelId: PIXEL_ID });
        // installFbq's shim buffers into fbq.queue until the remote
        // script swaps in callMethod. Losing this would drop every
        // conversion fired in the first few hundred ms of a session.
        expect(window.fbq.queue).toEqual([
            ['init', PIXEL_ID],
            ['track', 'PageView'],
        ]);
    });

    it('survives a throwing fbq (blocked script / hostile extension)', () => {
        window.fbq = vi.fn(() => { throw new Error('blocked'); });
        window._fbq = window.fbq;
        expect(() => initMetaPixel({ pixelId: PIXEL_ID })).not.toThrow();
        expect(isMetaPixelReady()).toBe(false);
    });
});

describe('trackMetaEvent', () => {
    it('sends standard events with compacted params', () => {
        const fbq = installFakeFbq();
        initMetaPixel({ pixelId: PIXEL_ID });
        fbq.mockClear();

        trackMetaEvent('SubmitApplication', { content_ids: ['42'], content_type: undefined });
        expect(fbq).toHaveBeenCalledWith('track', 'SubmitApplication', { content_ids: ['42'] });
    });

    it('omits the params object entirely when nothing survives compaction', () => {
        const fbq = installFakeFbq();
        initMetaPixel({ pixelId: PIXEL_ID });
        fbq.mockClear();

        trackMetaEvent('Search', { search_string: undefined });
        expect(fbq).toHaveBeenCalledWith('track', 'Search');
    });

    it('refuses non-standard names — Meta drops them silently at ingest', () => {
        const fbq = installFakeFbq();
        initMetaPixel({ pixelId: PIXEL_ID });
        fbq.mockClear();

        trackMetaEvent('ApplicationSubmitted', { job_id: '42' });
        expect(fbq).not.toHaveBeenCalled();
    });

    it('does nothing before init', () => {
        const fbq = installFakeFbq();
        trackMetaEvent('Lead');
        expect(fbq).not.toHaveBeenCalled();
    });

    it('does not throw when fbq itself throws', () => {
        window.fbq = vi.fn();
        window._fbq = window.fbq;
        initMetaPixel({ pixelId: PIXEL_ID });
        window.fbq = vi.fn(() => { throw new Error('boom'); });
        expect(() => trackMetaEvent('Lead')).not.toThrow();
    });
});

describe('trackMetaCustom', () => {
    it('uses trackCustom so non-standard names are accepted', () => {
        const fbq = installFakeFbq();
        initMetaPixel({ pixelId: PIXEL_ID });
        fbq.mockClear();

        trackMetaCustom('ResumeUploaded', { source: 'dashboard' });
        expect(fbq).toHaveBeenCalledWith('trackCustom', 'ResumeUploaded', { source: 'dashboard' });
    });

    it('ignores a missing event name', () => {
        const fbq = installFakeFbq();
        initMetaPixel({ pixelId: PIXEL_ID });
        fbq.mockClear();

        trackMetaCustom('');
        trackMetaCustom(undefined);
        expect(fbq).not.toHaveBeenCalled();
    });
});

describe('trackMetaPageView', () => {
    it('re-fires PageView for SPA navigation', () => {
        const fbq = installFakeFbq();
        initMetaPixel({ pixelId: PIXEL_ID });
        fbq.mockClear();

        trackMetaPageView();
        expect(fbq).toHaveBeenCalledWith('track', 'PageView');
    });
});

describe('EVENT_TO_META', () => {
    it('only maps onto real Meta standard events', () => {
        for (const mapping of Object.values(EVENT_TO_META)) {
            expect(META_STANDARD_EVENTS).toContain(mapping.name);
        }
    });

    it('only keys off events that exist in the frozen EVENTS catalogue', () => {
        const known = new Set(Object.values(EVENTS));
        for (const key of Object.keys(EVENT_TO_META)) {
            expect(known).toContain(key);
        }
    });
});

describe('forwardToMetaPixel', () => {
    beforeEach(() => {
        installFakeFbq();
        initMetaPixel({ pixelId: PIXEL_ID });
        window.fbq.mockClear();
    });

    it('maps apply_submitted → SubmitApplication with the job as content_ids', () => {
        forwardToMetaPixel(EVENTS.APPLY_SUBMITTED, { job_id: 42, is_internal: true });
        expect(window.fbq).toHaveBeenCalledWith('track', 'SubmitApplication', {
            content_ids: ['42'],
            content_type: 'product',
        });
    });

    it('maps apply_started → InitiateCheckout', () => {
        forwardToMetaPixel(EVENTS.APPLY_STARTED, { job_id: 'abc' });
        expect(window.fbq).toHaveBeenCalledWith('track', 'InitiateCheckout', {
            content_ids: ['abc'],
            content_type: 'product',
        });
    });

    it('maps signup_completed → CompleteRegistration', () => {
        forwardToMetaPixel(EVENTS.SIGNUP_COMPLETED, { provider: 'google' });
        expect(window.fbq).toHaveBeenCalledWith('track', 'CompleteRegistration', {
            status: 'completed',
            method: 'google',
        });
    });

    it('maps job_search_submitted → Search without leaking the query', () => {
        forwardToMetaPixel(EVENTS.JOB_SEARCH_SUBMITTED, { query_length: 12, total_results: 4 });
        expect(window.fbq).toHaveBeenCalledWith('track', 'Search');
    });

    it('drops a missing job_id rather than sending content_ids: [""]', () => {
        forwardToMetaPixel(EVENTS.APPLY_SUBMITTED, {});
        expect(window.fbq).toHaveBeenCalledWith('track', 'SubmitApplication', {
            content_type: 'product',
        });
    });

    it('ignores unmapped events — the pixel only gets conversions', () => {
        forwardToMetaPixel(EVENTS.JOB_CARD_CLICKED, { job_id: 1 });
        forwardToMetaPixel(EVENTS.DASHBOARD_VIEWED, {});
        expect(window.fbq).not.toHaveBeenCalled();
    });

    it('tolerates missing properties', () => {
        expect(() => forwardToMetaPixel(EVENTS.APPLY_SUBMITTED, undefined)).not.toThrow();
    });
});
