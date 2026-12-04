import { describe, it, expect } from 'vitest';
import { mapProfileLocationToWorkAuth } from './profileLocationPrefill';

describe('mapProfileLocationToWorkAuth', () => {
    it('returns null for null/undefined input', () => {
        expect(mapProfileLocationToWorkAuth(null)).toBeNull();
        expect(mapProfileLocationToWorkAuth(undefined)).toBeNull();
    });

    it('returns null when location object has no meaningful fields', () => {
        expect(mapProfileLocationToWorkAuth({})).toBeNull();
        expect(mapProfileLocationToWorkAuth({ country: '', city: '' })).toBeNull();
    });

    it('returns a WorkAuth-shaped subset with only the fields present', () => {
        const got = mapProfileLocationToWorkAuth({
            country: 'India',
            state: 'Maharashtra',
            city: 'Mumbai',
            postalCode: '400001',
            timezone: 'Asia/Kolkata',
        });
        expect(got).toEqual({
            country: 'India',
            state: 'Maharashtra',
            city: 'Mumbai',
            postalCode: '400001',
        });
        // timezone is NOT a WorkAuth field — must not leak through.
        expect(got.timezone).toBeUndefined();
    });

    it('returns partial fields when some are missing', () => {
        const got = mapProfileLocationToWorkAuth({ country: 'USA', city: 'SF' });
        expect(got).toEqual({ country: 'USA', city: 'SF' });
    });

    it('trims whitespace on incoming values', () => {
        const got = mapProfileLocationToWorkAuth({ country: '  India  ', city: '  Mumbai ' });
        expect(got.country).toBe('India');
        expect(got.city).toBe('Mumbai');
    });

    it('rejects non-string field types defensively', () => {
        const got = mapProfileLocationToWorkAuth({ country: 123, city: { hack: 1 } });
        expect(got).toBeNull();
    });
});
