import { describe, it, expect } from 'vitest';
import { getCompanyLogo } from './companyLogos';

describe('getCompanyLogo', () => {
  it('returns a bundled logo for a mapped company', () => {
    expect(getCompanyLogo('AfterQuery')).toBeTruthy();
    expect(getCompanyLogo('micro1')).toBeTruthy();
  });

  it('normalises case and surrounding whitespace when matching', () => {
    const ref = getCompanyLogo('afterquery');
    expect(getCompanyLogo('AfterQuery')).toBe(ref);
    expect(getCompanyLogo('  AFTERQUERY  ')).toBe(ref);
  });

  it('returns null for unmapped or empty names', () => {
    expect(getCompanyLogo('Some Unknown Co')).toBeNull();
    expect(getCompanyLogo('')).toBeNull();
    expect(getCompanyLogo(null)).toBeNull();
  });
});
