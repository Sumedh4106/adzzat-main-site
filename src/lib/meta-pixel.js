import { EVENTS } from './analytics-events';

/**
 * Meta (Facebook) Pixel wrapper.
 *
 * Mirrors the shape of analytics.js: call sites never touch `fbq`
 * directly, so the ad-tech vendor can be swapped without a codemod.
 *
 * Two deliberate differences from the copy-paste snippet Meta emails you:
 *
 *  1. The loader lives here rather than inline in index.html. The snippet
 *     hardcodes the pixel ID and fires on every environment — including
 *     localhost and preview deploys — which pollutes the ad account's
 *     conversion data with developer traffic. Gating on env + PROD is
 *     only possible from the bundle.
 *  2. PageView is re-fired on client-side navigation. Adzzat is a SPA:
 *     the snippet's one-shot `fbq('track','PageView')` would report a
 *     single page per session and every route after the entry point
 *     would be invisible to Meta's retargeting audiences.
 *
 * Advanced Matching is intentionally NOT enabled — `fbq('init', id)` is
 * called without a user-data object, so no email/phone/name ever reaches
 * Meta from this module. Turning it on is a privacy decision, not a
 * technical one; do not add it here without updating /privacy.
 */

const PIXEL_SRC = 'https://connect.facebook.net/en_US/fbevents.js';

/**
 * Standard events Meta recognises for optimisation and conversion
 * reporting. Anything outside this list must go through
 * trackMetaCustom() — `fbq('track', 'NotAStandardEvent')` is silently
 * dropped by Meta, which looks identical to "the pixel is broken".
 *
 * Source: developers.facebook.com/docs/meta-pixel/reference
 */
export const META_STANDARD_EVENTS = Object.freeze([
    'AddPaymentInfo', 'AddToCart', 'AddToWishlist', 'CompleteRegistration',
    'Contact', 'CustomizeProduct', 'Donate', 'FindLocation',
    'InitiateCheckout', 'Lead', 'PageView', 'Purchase', 'Schedule',
    'Search', 'StartTrial', 'SubmitApplication', 'Subscribe', 'ViewContent',
]);

const STANDARD_EVENT_SET = new Set(META_STANDARD_EVENTS);

/**
 * Maps Adzzat's internal analytics events onto Meta standard events, so
 * a single track() call feeds both PostHog and the pixel and no call
 * site has to know Meta exists.
 *
 * Only conversion-shaped events belong here. Forwarding the full
 * taxonomy would bury the four events Meta actually optimises against
 * in noise, and every extra event is another payload leaving the
 * browser for an ad network.
 *
 * `params` translates our snake_case properties into Meta's schema. It
 * receives properties that analytics.js has ALREADY scrubbed of PII, so
 * it can only narrow what is sent, never widen it.
 */
export const EVENT_TO_META = Object.freeze({
    [EVENTS.SIGNUP_COMPLETED]: {
        name: 'CompleteRegistration',
        params: (props) => ({ status: 'completed', method: props.provider }),
    },
    [EVENTS.APPLY_STARTED]: {
        name: 'InitiateCheckout',
        params: (props) => ({ content_ids: contentIds(props.job_id), content_type: 'product' }),
    },
    [EVENTS.APPLY_SUBMITTED]: {
        name: 'SubmitApplication',
        params: (props) => ({ content_ids: contentIds(props.job_id), content_type: 'product' }),
    },
    [EVENTS.JOB_SEARCH_SUBMITTED]: {
        // No search_string: Explore only tracks query_length, never the
        // raw query. Keep it that way — the search box is where users
        // type company names and, occasionally, their own.
        name: 'Search',
        params: () => ({}),
    },
});

/** Meta expects content_ids as an array of strings. */
function contentIds(id) {
    return id === null || id === undefined || id === '' ? undefined : [String(id)];
}

/** Drops undefined values so we never send `"content_ids": undefined`. */
function compact(obj) {
    return Object.fromEntries(Object.entries(obj ?? {}).filter(([, v]) => v !== undefined));
}

let initialized = false;

/**
 * Installs the `fbq` shim and injects fbevents.js. This is Meta's
 * official snippet, rewritten for readability — the behaviour it must
 * preserve is: calls made before the remote script loads are queued on
 * `fbq.queue` and replayed by fbevents.js once it defines callMethod.
 */
function installFbq(win, doc) {
    if (win.fbq) return win.fbq;

    const fbq = function fbq(...args) {
        // .apply, not spread: fbevents.js reads `this` inside callMethod.
        if (fbq.callMethod) fbq.callMethod.apply(fbq, args);
        else fbq.queue.push(args);
    };
    win.fbq = fbq;
    if (!win._fbq) win._fbq = fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];

    const script = doc.createElement('script');
    script.async = true;
    script.src = PIXEL_SRC;
    const firstScript = doc.getElementsByTagName('script')[0];
    if (firstScript?.parentNode) firstScript.parentNode.insertBefore(script, firstScript);
    else doc.head.appendChild(script);

    return fbq;
}

/**
 * Boots the pixel. Safe to call more than once — subsequent calls are
 * ignored, so a hot reload or a double-mounted StrictMode effect cannot
 * double-count PageView.
 *
 * @param {object} options
 * @param {string} options.pixelId  Meta pixel ID (from Events Manager)
 * @param {boolean} [options.enabled=true]  false → no script, no events
 * @returns {boolean} whether the pixel is now live
 */
export function initMetaPixel({ pixelId, enabled = true } = {}) {
    if (initialized) return true;
    if (!enabled || !pixelId || typeof window === 'undefined') return false;

    try {
        const fbq = installFbq(window, document);
        fbq('init', String(pixelId));
        fbq('track', 'PageView');
        initialized = true;
    } catch {
        // A blocked script or a hostile extension must never break boot.
        initialized = false;
    }
    return initialized;
}

/** True once initMetaPixel() has successfully run. */
export function isMetaPixelReady() {
    return initialized && typeof window !== 'undefined' && typeof window.fbq === 'function';
}

function send(kind, eventName, params) {
    if (!isMetaPixelReady()) return;
    try {
        const payload = compact(params);
        if (Object.keys(payload).length > 0) window.fbq(kind, eventName, payload);
        else window.fbq(kind, eventName);
    } catch {
        // Analytics must never surface to the user.
    }
}

/** Re-fires PageView after a client-side route change. */
export function trackMetaPageView() {
    send('track', 'PageView');
}

/**
 * Fires a Meta standard event. Non-standard names are refused loudly in
 * dev rather than silently dropped by Meta at ingest.
 */
export function trackMetaEvent(eventName, params) {
    if (!STANDARD_EVENT_SET.has(eventName)) {
        if (import.meta.env.DEV) {
            console.warn(`[meta-pixel] "${eventName}" is not a standard event — use trackMetaCustom()`);
        }
        return;
    }
    send('track', eventName, params);
}

/** Fires a custom (non-standard) Meta event. */
export function trackMetaCustom(eventName, params) {
    if (!eventName || typeof eventName !== 'string') return;
    send('trackCustom', eventName, params);
}

/**
 * Forwards an internal analytics event to the pixel if it maps to a
 * Meta standard event. Called by analytics.js#track — not intended for
 * direct use from components.
 *
 * @param {string} eventName  an EVENTS.* value
 * @param {object} scrubbedProps  properties already run through scrubProperties()
 */
export function forwardToMetaPixel(eventName, scrubbedProps) {
    const mapping = EVENT_TO_META[eventName];
    if (!mapping) return;
    trackMetaEvent(mapping.name, mapping.params(scrubbedProps ?? {}));
}

/** Test-only: clears module state between cases. */
export function __resetMetaPixelForTests() {
    initialized = false;
}
