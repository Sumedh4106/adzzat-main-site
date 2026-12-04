import { describe, it, expect } from 'vitest';
import { extractLatestWorkAuth, mergeReusedWorkAuth } from './workAuthReuse';

describe('extractLatestWorkAuth', () => {
    it('returns null for empty/undefined input', () => {
        expect(extractLatestWorkAuth(null)).toBeNull();
        expect(extractLatestWorkAuth(undefined)).toBeNull();
        expect(extractLatestWorkAuth([])).toBeNull();
    });

    it('returns null when no application has workAuth', () => {
        const apps = [
            { id: 1, created_at: '2026-01-01T00:00:00Z' },
            { id: 2, created_at: '2026-02-01T00:00:00Z', work_auth: null },
        ];
        expect(extractLatestWorkAuth(apps)).toBeNull();
    });

    it('returns the workAuth of the most recent application', () => {
        const apps = [
            {
                id: 1,
                created_at: '2026-01-01T00:00:00Z',
                work_auth: { country: 'India', city: 'Mumbai' },
            },
            {
                id: 2,
                created_at: '2026-03-01T00:00:00Z',
                work_auth: { country: 'United States', city: 'New York' },
            },
        ];
        const result = extractLatestWorkAuth(apps);
        expect(result.country).toBe('United States');
        expect(result.city).toBe('New York');
    });

    it('strips signature fields (legal: always fresh per application)', () => {
        const apps = [{
            id: 1,
            created_at: '2026-03-01T00:00:00Z',
            work_auth: {
                country: 'India',
                signatureName: 'John Doe',
                signatureDate: '2026-03-01',
                legalAuthConfirmed: true,
                agreeToRemain: true,
            },
        }];
        const result = extractLatestWorkAuth(apps);
        expect(result).not.toHaveProperty('signatureName');
        expect(result).not.toHaveProperty('signatureDate');
        expect(result.legalAuthConfirmed).toBe(false);
        expect(result.agreeToRemain).toBe(false);
        expect(result.country).toBe('India');
    });

    it('accepts work_auth as a JSON string', () => {
        const apps = [{
            created_at: '2026-03-01T00:00:00Z',
            work_auth: JSON.stringify({ country: 'Canada', city: 'Toronto' }),
        }];
        const result = extractLatestWorkAuth(apps);
        expect(result.country).toBe('Canada');
    });

    it('handles malformed JSON string gracefully', () => {
        const apps = [{ created_at: '2026-03-01T00:00:00Z', work_auth: '{not valid' }];
        expect(extractLatestWorkAuth(apps)).toBeNull();
    });

    it('falls back to createdAt (camelCase) when created_at absent', () => {
        const apps = [
            { createdAt: '2026-01-01T00:00:00Z', work_auth: { country: 'India' } },
            { createdAt: '2026-03-01T00:00:00Z', work_auth: { country: 'Canada' } },
        ];
        expect(extractLatestWorkAuth(apps).country).toBe('Canada');
    });
});

describe('mergeReusedWorkAuth', () => {
    const INITIAL = {
        dob: '',
        country: 'India',
        state: '',
        city: '',
        postalCode: '',
        workFromDifferentCountry: false,
        legalAuthConfirmed: false,
        agreeToRemain: false,
        signatureName: '',
        signatureDate: '2026-03-01',
    };

    it('returns initial unchanged when reused is null', () => {
        expect(mergeReusedWorkAuth(INITIAL, null)).toEqual(INITIAL);
    });

    it('merges reused fields over initial, preserving signature fields from initial', () => {
        const reused = { country: 'United States', city: 'NYC', state: 'NY' };
        const merged = mergeReusedWorkAuth(INITIAL, reused);
        expect(merged.country).toBe('United States');
        expect(merged.city).toBe('NYC');
        expect(merged.signatureDate).toBe('2026-03-01');
        expect(merged.signatureName).toBe('');
    });

    it('does not mutate the initial or reused objects', () => {
        const reused = { country: 'Canada' };
        const initialCopy = { ...INITIAL };
        const reusedCopy = { ...reused };
        mergeReusedWorkAuth(INITIAL, reused);
        expect(INITIAL).toEqual(initialCopy);
        expect(reused).toEqual(reusedCopy);
    });

    it('force-resets legalAuthConfirmed and agreeToRemain even if reused had them true', () => {
        const reused = { country: 'India', legalAuthConfirmed: true, agreeToRemain: true };
        const merged = mergeReusedWorkAuth(INITIAL, reused);
        expect(merged.legalAuthConfirmed).toBe(false);
        expect(merged.agreeToRemain).toBe(false);
    });
});
