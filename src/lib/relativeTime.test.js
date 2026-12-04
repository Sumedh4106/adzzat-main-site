import { describe, it, expect } from 'vitest';
import { relativeTime } from './relativeTime';

const ago = (ms) => new Date(Date.now() - ms).toISOString();
const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;

describe('relativeTime', () => {
  it('returns "" for empty / invalid input', () => {
    expect(relativeTime('')).toBe('');
    expect(relativeTime('not-a-date')).toBe('');
  });

  it('formats recent timestamps', () => {
    expect(relativeTime(ago(10 * SEC))).toBe('just now');
    expect(relativeTime(ago(5 * MIN))).toBe('5m ago');
    expect(relativeTime(ago(3 * HOUR))).toBe('3h ago');
    expect(relativeTime(ago(2 * DAY))).toBe('2d ago');
  });

  it('falls back to a locale date past 30 days', () => {
    const out = relativeTime(ago(40 * DAY));
    expect(out).not.toMatch(/ago|just now/);
    expect(out.length).toBeGreaterThan(0);
  });
});
