import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { yearsOld, isAtLeast18 } from './age';

// Test "today" pinned to a non-leap-year mid-month date so all the
// add/subtract arithmetic stays inside the same month and avoids both
// month-boundary edge cases (e.g. Feb 29 → Feb 28) and year-boundary
// edge cases. Pinned via vi.setSystemTime so tests behave the same
// regardless of when they actually run.
const FIXED_NOW = new Date(2026, 4, 15, 12, 0, 0); // 2026-05-15 12:00 LOCAL

beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(FIXED_NOW);
});

afterAll(() => {
    vi.useRealTimers();
});

/**
 * Format a Date as YYYY-MM-DD using LOCAL components. The previous
 * version of these tests used toISOString().split('T')[0], which
 * converts to UTC and drifts by one day near midnight in non-UTC
 * timezones (e.g. IST). yearsOld() parses YYYY-MM-DD as a local date,
 * so the test inputs need to be local-formatted to match.
 */
function localYMD(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

/**
 * dobNYearsAgo(years, dayOffset = 0) returns a YYYY-MM-DD string for a
 * date that's exactly `years` years before FIXED_NOW, optionally
 * shifted by `dayOffset` days. dayOffset=0 means "exact birthday today",
 * dayOffset=+1 means "one day after birthday → still age years - 1
 * because birthday hasn't arrived yet this year".
 */
function dobNYearsAgo(years, dayOffset = 0) {
    const d = new Date(FIXED_NOW);
    d.setFullYear(d.getFullYear() - years);
    d.setDate(d.getDate() + dayOffset);
    return localYMD(d);
}

describe('yearsOld', () => {
    it('returns null for empty / invalid input', () => {
        expect(yearsOld('')).toBeNull();
        expect(yearsOld(null)).toBeNull();
        expect(yearsOld(undefined)).toBeNull();
        expect(yearsOld('not-a-date')).toBeNull();
        expect(yearsOld('2024-13-40')).toBeNull();
    });

    it('computes whole years between a past date and today', () => {
        expect(yearsOld(dobNYearsAgo(0))).toBe(0);
        expect(yearsOld(dobNYearsAgo(5))).toBe(5);
        expect(yearsOld(dobNYearsAgo(25))).toBe(25);
    });

    it('does not round up before the birthday has passed this year', () => {
        // DOB is 18 years ago + 1 day → birthday is tomorrow → age 17
        expect(yearsOld(dobNYearsAgo(18, 1))).toBe(17);
    });

    it('counts the year on the birthday itself', () => {
        // DOB is exactly 18 years before pinned today → age 18
        expect(yearsOld(dobNYearsAgo(18, 0))).toBe(18);
    });

    it('returns null for future dates', () => {
        const d = new Date(FIXED_NOW);
        d.setFullYear(d.getFullYear() + 1);
        expect(yearsOld(localYMD(d))).toBeNull();
    });
});

describe('isAtLeast18', () => {
    it('accepts exactly-18-today', () => {
        expect(isAtLeast18(dobNYearsAgo(18))).toBe(true);
    });

    it('accepts 25-year-old', () => {
        expect(isAtLeast18(dobNYearsAgo(25))).toBe(true);
    });

    it('rejects 17-year-old (18 minus one day)', () => {
        expect(isAtLeast18(dobNYearsAgo(18, 1))).toBe(false);
    });

    it('rejects empty / invalid input', () => {
        expect(isAtLeast18('')).toBe(false);
        expect(isAtLeast18(null)).toBe(false);
        expect(isAtLeast18('bogus')).toBe(false);
    });

    it('rejects future birthdate', () => {
        // Same TZ-safe formatter; -1 years from FIXED_NOW means ~next year.
        expect(isAtLeast18(dobNYearsAgo(-1))).toBe(false);
    });
});
