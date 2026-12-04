import { describe, it, expect } from 'vitest';
import { splitPay } from './splitPay';

// Locks the bug fix where the detail panel hardcoded "per hour"
// beneath any salary, even when the job was monthly. Helper now
// extracts the cadence from the string when present, and surfaces
// no subtext when it can't confidently extract one (rather than
// guessing and lying).

describe('splitPay', () => {
    it('extracts " / hour" cadence from the mock-data format', () => {
        expect(splitPay('$23 - $30 / hour')).toEqual({
            amount: '$23 - $30',
            unit: 'per hour',
        });
    });

    it('extracts "per month" cadence from admin-typed strings', () => {
        // The exact case from the bug screenshot — was rendering
        // "30,000 Rs – 50,000 Rs per month" with a redundant
        // hardcoded "per hour" line beneath it.
        expect(splitPay('30,000 Rs – 50,000 Rs per month')).toEqual({
            amount: '30,000 Rs – 50,000 Rs',
            unit: 'per month',
        });
    });

    it('handles the various cadence keywords case-insensitively', () => {
        expect(splitPay('$100 PER YEAR').unit).toBe('per year');
        expect(splitPay('$50 / Hour').unit).toBe('per hour');
        expect(splitPay('₹15L per annum').unit).toBe('per annum');
        expect(splitPay('$1000 per week').unit).toBe('per week');
    });

    it('returns full string as amount with no unit when no cadence is detectable', () => {
        // Better to show "Competitive" big and no subtext than to
        // invent "per hour" and lie.
        expect(splitPay('Competitive')).toEqual({ amount: 'Competitive', unit: '' });
        expect(splitPay('$80,000 - $110,000')).toEqual({
            amount: '$80,000 - $110,000',
            unit: '',
        });
    });

    it('returns empty values for empty / nullish input', () => {
        expect(splitPay('')).toEqual({ amount: '', unit: '' });
        expect(splitPay(null)).toEqual({ amount: '', unit: '' });
        expect(splitPay(undefined)).toEqual({ amount: '', unit: '' });
    });

    it('does not match cadence words mid-string ("per page" is not a salary cadence)', () => {
        // The /per X/ regex is end-anchored — "per page" shouldn't
        // be misread as "per X". Falls back to full-string.
        expect(splitPay('$20 per page')).toEqual({
            amount: '$20 per page',
            unit: '',
        });
    });
});
