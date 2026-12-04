import posthog from 'posthog-js';
import { forwardToMetaPixel } from './meta-pixel';

/**
 * Thin wrapper around posthog-js that enforces:
 *  1. PII scrubbing — keys that look like PII are dropped before send
 *  2. Distinct-ID validation — refuses to identify with raw email
 *  3. String length cap — long strings (search queries etc.) clipped
 *  4. Tool-agnostic surface — call sites import { track, identify, … }
 *     so swapping tools later doesn't touch every component
 *
 * The bare `posthog` import in main.jsx + AuthCallback is fine for boot
 * setup; everywhere else in the app should go through this module.
 */

// Keys that must never reach PostHog. Matching is case-insensitive.
// Add aggressively — the cost of a false-drop is a missing analytics
// property; the cost of a false-keep is a privacy incident.
const FORBIDDEN_KEYS = new Set([
    'email', 'name', 'firstname', 'lastname', 'fullname',
    'phone', 'phonenumber', 'mobilenumber',
    'password', 'token', 'authtoken', 'apikey', 'apitoken',
    'jwt', 'sessiontoken', 'accesstoken', 'refreshtoken',
    'resumetext', 'rawtext', 'description',
    'ssn', 'dob', 'dateofbirth', 'address',
    'creditcard', 'cardnumber', 'cvv',
]);

const MAX_STRING_LEN = 200;

/**
 * scrubProperties returns a new object with PII keys removed and long
 * strings truncated. Called automatically by track() and identify().
 *
 * Nested objects are dropped entirely — deep traversal is hard to make
 * safe (an attacker-controlled property name can shadow our checks),
 * and analytics events should be flat anyway.
 */
export function scrubProperties(props) {
    if (!props || typeof props !== 'object') return {};
    const out = {};
    for (const [key, value] of Object.entries(props)) {
        const lower = key.toLowerCase();
        if (FORBIDDEN_KEYS.has(lower)) continue;
        if (value === null || value === undefined) {
            out[key] = value;
            continue;
        }
        const t = typeof value;
        if (t === 'object') {
            // Drop arrays + objects to prevent nested PII slipping through.
            // If you need to track an array (e.g. selected filter values),
            // serialize a count + a hash of the values rather than the
            // raw array.
            continue;
        }
        if (t === 'string' && value.length > MAX_STRING_LEN) {
            out[key] = value.slice(0, MAX_STRING_LEN);
            continue;
        }
        out[key] = value;
    }
    return out;
}

/**
 * SHA-256 hash of a string, returned as hex. Used for hashed identifiers
 * (e.g. emailHash, refCodeHash) so we can correlate without storing PII.
 *
 * @param {string} input
 * @returns {Promise<string>} 64-char hex
 */
export async function sha256Hex(input) {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
        // Node test fallback would normally use 'crypto' module; vitest's
        // jsdom env provides crypto.subtle so this branch is rare in
        // practice — only triggers in HTTP contexts or very old
        // Android WebViews.
        return '';
    }
    // Normalise BEFORE hashing. The BE's analytics.HashEmail in
    // Aggregator-BE/analytics/posthog.go lowercases + trims, so this
    // must match exactly or cohort filters that JOIN on email_hash
    // across FE identify events and BE-recorded events (e.g.
    // email_otp_sent) silently diverge — every PostHog query
    // correlating the two would drop these users.
    const normalized = String(input ?? '').trim().toLowerCase();
    const data = new TextEncoder().encode(normalized);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

/**
 * Records an analytics event. Properties are scrubbed before send.
 *
 * Conversion-shaped events are additionally forwarded to the Meta Pixel
 * (see EVENT_TO_META in meta-pixel.js). Forwarding happens here, at the
 * one tool-agnostic choke point, so no call site has to fire the same
 * conversion twice — and so the pixel can only ever receive properties
 * that already passed scrubProperties().
 *
 * @param {string} eventName  prefer EVENTS.* constants from analytics-events.js
 * @param {object} [properties]
 */
export function track(eventName, properties) {
    if (!eventName || typeof eventName !== 'string') return;
    const safe = scrubProperties(properties);
    try {
        posthog.capture(eventName, safe);
    } catch {
        // Never let analytics failures break the user flow.
    }
    // Separate try: a PostHog outage must not suppress ad conversions,
    // and vice versa.
    try {
        forwardToMetaPixel(eventName, safe);
    } catch {
        // Never let analytics failures break the user flow.
    }
}

/**
 * Identifies the current user with PostHog. Distinct ID must be a
 * provider-prefixed clerk_user_id ("google|123…", "linkedin|abc",
 * "email|hashed-email"). Plain email is REFUSED at this boundary —
 * the wizard's auto-generated code did this; we shouldn't.
 *
 * @param {string} distinctId
 * @param {object} [properties]  user-level properties (no PII)
 */
export function identify(distinctId, properties) {
    if (!distinctId || typeof distinctId !== 'string') return;
    // Reject anything that looks like an email — must not become a
    // distinct ID. Use clerk_user_id (which already has the provider
    // prefix) instead.
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(distinctId)) {
        console.warn('[analytics] refused identify(email-shaped id) — use clerk_user_id');
        return;
    }
    const safe = scrubProperties(properties);
    try {
        posthog.identify(distinctId, safe);
    } catch {
        // Never let analytics failures break the user flow.
    }
}

/**
 * Resets the PostHog distinct-id + cleared user props on logout, so the
 * next anonymous session is treated as a fresh user.
 */
export function reset() {
    try {
        posthog.reset();
    } catch {
        // ignore
    }
}

/**
 * Sets persistent user properties (called after identify, or to update
 * an existing user's profile on PostHog).
 */
export function setUserProperties(properties) {
    const safe = scrubProperties(properties);
    try {
        posthog.register(safe);
    } catch {
        // ignore
    }
}
