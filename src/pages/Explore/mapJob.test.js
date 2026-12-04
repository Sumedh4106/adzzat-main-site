import { describe, it, expect } from 'vitest';
import { mapApiJobToCard, normalizeJobType, parseSkills } from './mapJob';

describe('parseSkills', () => {
    it('returns an array as-is', () => {
        expect(parseSkills(['React', 'Go'])).toEqual(['React', 'Go']);
    });

    it('parses a JSON string array', () => {
        expect(parseSkills('["React","Go"]')).toEqual(['React', 'Go']);
    });

    it('returns [] for null/undefined/empty', () => {
        expect(parseSkills(null)).toEqual([]);
        expect(parseSkills(undefined)).toEqual([]);
        expect(parseSkills('')).toEqual([]);
    });

    it('returns [] for malformed input instead of throwing', () => {
        expect(parseSkills('not json')).toEqual([]);
        // Legacy base64-wrapped JSON that silently started failing — must
        // degrade to empty rather than blow up the card render.
        expect(parseSkills('WyJSZWFjdCJd')).toEqual([]);
    });

    it('returns [] when JSON parses to a non-array (defensive)', () => {
        expect(parseSkills('{"not":"an array"}')).toEqual([]);
    });
});

describe('normalizeJobType', () => {
    // Regression: the Explore filter checkboxes are hardcoded to the
    // canonical "Full-time" / "Part-time" / "Contract" strings, but the
    // BE returns whatever variant the admin form / importer wrote
    // ("full-time", "Full Time", "FULL-TIME", "full_time", ...). When
    // those didn't match exactly, ticking "Full-time" filtered the list
    // down to zero even though the catalogue was full of full-time roles.
    it('canonicalises full-time variants', () => {
        expect(normalizeJobType('full-time')).toBe('Full-time');
        expect(normalizeJobType('Full-time')).toBe('Full-time');
        expect(normalizeJobType('Full Time')).toBe('Full-time');
        expect(normalizeJobType('FULL-TIME')).toBe('Full-time');
        expect(normalizeJobType('full_time')).toBe('Full-time');
        expect(normalizeJobType('fulltime')).toBe('Full-time');
        expect(normalizeJobType('  Full-Time  ')).toBe('Full-time');
    });
    it('canonicalises part-time variants', () => {
        expect(normalizeJobType('part-time')).toBe('Part-time');
        expect(normalizeJobType('Part Time')).toBe('Part-time');
        expect(normalizeJobType('parttime')).toBe('Part-time');
    });
    it('canonicalises contract variants', () => {
        expect(normalizeJobType('contract')).toBe('Contract');
        expect(normalizeJobType('Contractor')).toBe('Contract');
    });
    it('passes through unknown types unchanged', () => {
        expect(normalizeJobType('Apprenticeship')).toBe('Apprenticeship');
    });
    it('returns empty for empty/nullish input', () => {
        expect(normalizeJobType('')).toBe('');
        expect(normalizeJobType(null)).toBe('');
        expect(normalizeJobType(undefined)).toBe('');
    });
});

describe('mapApiJobToCard', () => {
    const base = {
        id: 42,
        title: 'Frontend Engineer',
        company: 'Acme',
        location: 'Remote',
        salaryRange: '$120k',
        jobType: 'Full-time',
        skills: ['React'],
    };

    it('prefers API logoUrl over the hardcoded fallback', () => {
        const card = mapApiJobToCard(
            { ...base, logoUrl: 'https://cdn/acme.png' },
            () => 'should-not-be-used',
        );
        expect(card.companyLogo).toBe('https://cdn/acme.png');
    });

    it('falls back to getCompanyLogo(company) when no API logoUrl', () => {
        const card = mapApiJobToCard(base, (c) => `mock://${c}`);
        expect(card.companyLogo).toBe('mock://Acme');
    });

    it('accepts snake_case logo_url from legacy BE shapes', () => {
        const card = mapApiJobToCard({ ...base, logo_url: 'https://cdn/x.png' });
        expect(card.companyLogo).toBe('https://cdn/x.png');
    });

    it('stringifies numeric ids', () => {
        const card = mapApiJobToCard(base);
        expect(card.id).toBe('42');
    });

    it('reads isInternal from camelCase or snake_case', () => {
        expect(mapApiJobToCard({ ...base, isInternal: true }).isInternal).toBe(true);
        expect(mapApiJobToCard({ ...base, is_internal: true }).isInternal).toBe(true);
        expect(mapApiJobToCard({ ...base }).isInternal).toBe(false);
    });

    it('defaults location and pay when absent', () => {
        const card = mapApiJobToCard({ ...base, location: undefined, salaryRange: undefined });
        expect(card.location).toBe('Remote');
        expect(card.pay).toBe('Competitive');
    });

    it('falls back to J/C placeholders when title/company are empty', () => {
        const card = mapApiJobToCard({ ...base, title: '', company: '' });
        expect(card.logo).toEqual(['J', 'C', 'A']);
    });

    // The detail panel renders straight off the card object (no separate
    // GET-by-id), so the rich fields it consumes must round-trip through
    // the mapping. Without these, the panel falls back to the generic
    // "X is hiring for this role" copy even when the API returned full
    // description / requirements / fitSummary.
    it('carries description/requirements/fitSummary/jobType/salaryRange through to the card', () => {
        const card = mapApiJobToCard({
            ...base,
            description: 'Build cool things.',
            requirements: 'React experience required.',
            jobType: 'full-time',
            salaryRange: '$120k',
            fitSummary: { idealFor: ['a'], notIdealFor: ['b'] },
        });
        expect(card.description).toBe('Build cool things.');
        expect(card.requirements).toBe('React experience required.');
        expect(card.jobType).toBe('full-time');
        expect(card.salaryRange).toBe('$120k');
        expect(card.fitSummary).toEqual({ idealFor: ['a'], notIdealFor: ['b'] });
    });

    it('preserves companyRef so the panel can prefer canonical company name/logo', () => {
        const card = mapApiJobToCard({
            ...base,
            companyRef: { id: 9, slug: 'acme', name: 'Acme Inc', logoUrl: 'https://cdn/acme.png', verified: true },
        });
        expect(card.companyRef).toEqual({ id: 9, slug: 'acme', name: 'Acme Inc', logoUrl: 'https://cdn/acme.png', verified: true });
    });
});
