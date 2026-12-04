import { describe, it, expect } from 'vitest';
import { parseAuthError } from './authErrors';

// Helper: construct an axios-shaped error so the test reads like
// real failures from the API client.
function axiosError(status, data, code) {
    const err = new Error(`Request failed with status code ${status}`);
    err.response = { status, data };
    if (code) err.code = code;
    return err;
}

describe('parseAuthError', () => {
    it('classifies HTTP 409 as provider_conflict and surfaces the BE message', () => {
        const err = axiosError(409, {
            error: 'An account exists with this email but uses a different sign-in method. Please sign in with the original method.',
        });
        const out = parseAuthError(err);
        expect(out.kind).toBe('provider_conflict');
        expect(out.status).toBe(409);
        expect(out.message).toMatch(/different sign-in method/);
        expect(out.recoverable).toBe(true);
    });

    it('falls back to a default message on 409 when BE body is empty', () => {
        const out = parseAuthError(axiosError(409, null));
        expect(out.kind).toBe('provider_conflict');
        expect(out.message).toMatch(/different sign-in method/i);
    });

    it('classifies 429 as rate_limited', () => {
        const out = parseAuthError(axiosError(429, { error: 'Slow down' }));
        expect(out.kind).toBe('rate_limited');
        expect(out.message).toBe('Slow down');
    });

    it('classifies 5xx as recoverable generic with friendly fallback', () => {
        const out = parseAuthError(axiosError(503, null));
        expect(out.kind).toBe('generic');
        expect(out.recoverable).toBe(true);
        expect(out.message).toMatch(/servers are having trouble/);
    });

    it('classifies 4xx (other) as generic non-recoverable', () => {
        const out = parseAuthError(axiosError(401, { error: 'Bad token' }));
        expect(out.kind).toBe('generic');
        expect(out.message).toBe('Bad token');
        expect(out.recoverable).toBe(false);
    });

    it('classifies ECONNABORTED as network with timeout copy', () => {
        const err = new Error('timeout');
        err.code = 'ECONNABORTED';
        const out = parseAuthError(err);
        expect(out.kind).toBe('network');
        expect(out.message).toMatch(/timed out/i);
    });

    it('classifies ERR_NETWORK as cors (transport blocked)', () => {
        const err = new Error('Network Error');
        err.code = 'ERR_NETWORK';
        const out = parseAuthError(err);
        expect(out.kind).toBe('cors');
        expect(out.message).toMatch(/sign-in service/i);
    });

    it('handles "Network Error" message even when code is missing', () => {
        // Real axios sometimes drops err.code in jsdom test envs.
        const err = new Error('Network Error');
        const out = parseAuthError(err);
        expect(out.kind).toBe('cors');
    });

    it('reads BE error from {error}, {message}, {errors[0].message} shapes', () => {
        expect(parseAuthError(axiosError(400, { error: 'A' })).message).toBe('A');
        expect(parseAuthError(axiosError(400, { message: 'B' })).message).toBe('B');
        expect(parseAuthError(axiosError(400, { errors: [{ message: 'C' }] })).message).toBe('C');
        expect(parseAuthError(axiosError(400, { errors: ['D'] })).message).toBe('D');
    });

    it('treats text/plain BE response as the message', () => {
        expect(parseAuthError(axiosError(400, '   stringy error   ')).message).toBe('stringy error');
    });

    it('truncates very long BE errors to ≤500 chars to keep dialog UX coherent', () => {
        const big = 'x'.repeat(2000);
        const out = parseAuthError(axiosError(400, { error: big }));
        expect(out.message.length).toBeLessThanOrEqual(500);
        expect(out.message.endsWith('…')).toBe(true);
    });

    it('returns generic fallback when err is null/undefined', () => {
        expect(parseAuthError(null).kind).toBe('generic');
        expect(parseAuthError(undefined).kind).toBe('generic');
    });

    it('returns generic with err.message when no response/code present', () => {
        const out = parseAuthError(new Error('Something exploded'));
        expect(out.kind).toBe('generic');
        expect(out.message).toBe('Something exploded');
    });
});
