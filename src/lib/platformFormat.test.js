import { describe, it, expect } from 'vitest';
import { companyTint, initials, stageBadgeClasses, formatJobPay } from './platformFormat';

describe('companyTint', () => {
  it('is deterministic for the same name', () => {
    expect(companyTint('AfterQuery')).toEqual(companyTint('AfterQuery'));
  });
  it('returns a [bg, fg] pair', () => {
    const t = companyTint('Acme');
    expect(t).toHaveLength(2);
    expect(t[0]).toMatch(/^#/);
  });
  it('handles empty input without throwing', () => {
    expect(companyTint('')).toHaveLength(2);
  });
});

describe('initials', () => {
  it('takes up to two uppercase initials', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('cher')).toBe('C');
    expect(initials('a b c')).toBe('AB');
  });
  it('falls back to the "Co" placeholder for empty input', () => {
    // 'Co' is a single word, so only its first letter is taken.
    expect(initials('')).toBe('C');
  });
});

describe('stageBadgeClasses', () => {
  it('returns tone-specific classes', () => {
    expect(stageBadgeClasses('match')).toContain('match');
    expect(stageBadgeClasses('warn')).toContain('warn');
    expect(stageBadgeClasses('muted')).toContain('text-text-2');
  });
  it('defaults to navy for unknown tones', () => {
    expect(stageBadgeClasses('whatever')).toContain('navy');
  });
});

describe('formatJobPay', () => {
  it('returns null when nothing is set', () => {
    expect(formatJobPay({})).toBeNull();
    expect(formatJobPay(null)).toBeNull();
  });
  it('prefers a freeform salaryRange', () => {
    expect(formatJobPay({ salaryRange: '$100k-$150k' })).toBe('$100k-$150k');
  });
  it('formats a min–max range with $ and unit', () => {
    expect(formatJobPay({ salaryMin: 80, salaryMax: 120, salaryUnit: 'HOUR' })).toBe('$80–120/hr');
    expect(formatJobPay({ salaryMin: 120000, salaryMax: 160000, salaryUnit: 'YEAR' })).toBe('$120k–160k/yr');
  });
  it('handles a single bound and non-USD currency', () => {
    expect(formatJobPay({ salaryMin: 50 })).toBe('$50');
    expect(formatJobPay({ salaryMin: 1000, salaryCurrency: 'INR' })).toBe('INR 1k');
  });
});
