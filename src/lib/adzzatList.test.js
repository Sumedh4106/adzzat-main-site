import { describe, it, expect } from 'vitest';
import {
    CATEGORIES,
    categoryConfig,
    safeExternalUrl,
    displayHost,
    filterAssets,
    groupByOrganisation,
    assetCta,
    assetRequestMailto,
    customRequestMailto,
    claimMailto,
    toggleValue,
    hasActiveFilters,
    filtersToParams,
    paramsToFilters,
    EMPTY_FILTERS,
} from './adzzatList';

const orgs = [
    { id: 'org-aa', name: 'Artificial Analysis', tags: ['Agents'], website: 'https://aa.example', people: [], assetCounts: { benchmark: 3 } },
    { id: 'org-vals', name: 'Vals AI', tags: ['Finance'], website: null, people: [], assetCounts: { benchmark: 1 } },
];

const assets = [
    { id: 'b1', orgId: 'org-aa', org: 'Artificial Analysis', category: 'benchmark', name: 'AA-Briefcase', description: 'agent tasks', domains: ['Agents'], modalities: ['Text'], types: ['Benchmark'], access: ['Public'], regions: ['US'], featured: ['agents'], sample: 'public', viewUrl: 'https://aa.example/briefcase' },
    { id: 'b2', orgId: 'org-aa', org: 'Artificial Analysis', category: 'benchmark', name: 'AA-AnalystAgent', description: 'finance analyst', domains: ['Finance', 'Agents'], modalities: ['Text'], types: ['Benchmark'], access: ['Commercial'], regions: ['US'], featured: ['agents', 'enterprise'], sample: 'none', viewUrl: null, requestUrl: 'https://aa.example/contact' },
    { id: 'b3', orgId: 'org-aa', org: 'Artificial Analysis', category: 'benchmark', name: 'Intelligence Index', description: '', domains: ['Multi-Domain'], modalities: ['Text'], types: ['Composite Index'], access: ['Public'], regions: ['US'], featured: [], sample: 'unknown', viewUrl: null },
    { id: 'b4', orgId: 'org-vals', org: 'Vals AI', category: 'benchmark', name: 'Finance Agent', description: '', domains: ['Finance'], modalities: ['Text'], types: ['Benchmark'], access: ['Commercial'], regions: ['US'], featured: ['enterprise'], sample: 'request', viewUrl: null },
    { id: 'd1', orgId: 'org-vals', org: 'Vals AI', category: 'dataset', name: 'TaxEval data', description: '', domains: ['Finance'], modalities: ['Text'], types: ['Annotated'], access: ['Commercial'], regions: ['US'], featured: ['enterprise'], sample: 'public', viewUrl: 'https://vals.example/tax', viewKind: 'dataset' },
];

describe('categoryConfig', () => {
    it('resolves keys and falls back to datasets', () => {
        expect(categoryConfig('benchmark').label).toBe('Benchmarks');
        expect(categoryConfig('nope').key).toBe(CATEGORIES[0].key);
    });
});

describe('safeExternalUrl / displayHost', () => {
    it('accepts http(s) only', () => {
        expect(safeExternalUrl('https://x.com/a')).toBe('https://x.com/a');
        expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
        expect(displayHost('https://www.mercor.com/blog')).toBe('mercor.com');
    });
});

describe('filterAssets', () => {
    it('restricts to the category', () => {
        expect(filterAssets(assets, 'benchmark', EMPTY_FILTERS)).toHaveLength(4);
        expect(filterAssets(assets, 'dataset', EMPTY_FILTERS)).toHaveLength(1);
    });

    it('applies the featured quick filter', () => {
        const out = filterAssets(assets, 'benchmark', { ...EMPTY_FILTERS, featured: 'enterprise' });
        expect(out.map((a) => a.id)).toEqual(['b2', 'b4']);
    });

    it('ORs within a dropdown and ANDs across dropdowns', () => {
        const out = filterAssets(assets, 'benchmark', { ...EMPTY_FILTERS, domain: ['Finance'], access: ['Commercial'] });
        expect(out.map((a) => a.id)).toEqual(['b2', 'b4']);
        const orred = filterAssets(assets, 'benchmark', { ...EMPTY_FILTERS, type: ['Composite Index', 'Benchmark'] });
        expect(orred).toHaveLength(4);
    });

    it('searches name, org and description', () => {
        expect(filterAssets(assets, 'benchmark', { ...EMPTY_FILTERS, query: 'analyst' }).map((a) => a.id)).toEqual(['b2']);
        expect(filterAssets(assets, 'benchmark', { ...EMPTY_FILTERS, query: 'vals' }).map((a) => a.id)).toEqual(['b4']);
    });
});

describe('groupByOrganisation', () => {
    it('shows each organisation once with only its matching assets', () => {
        const matching = filterAssets(assets, 'benchmark', { ...EMPTY_FILTERS, domain: ['Finance'] });
        const groups = groupByOrganisation(matching, orgs);
        expect(groups.map((g) => g.org.name)).toEqual(['Artificial Analysis', 'Vals AI']);
        expect(groups[0].assets.map((a) => a.name)).toEqual(['AA-AnalystAgent']);
    });

    it('sorts by match count then name', () => {
        const groups = groupByOrganisation(filterAssets(assets, 'benchmark', EMPTY_FILTERS), orgs);
        expect(groups[0].org.name).toBe('Artificial Analysis');
        expect(groups[0].assets).toHaveLength(3);
    });

    it('tolerates an asset whose org is missing from the list', () => {
        const groups = groupByOrganisation([{ ...assets[0], orgId: 'org-ghost', org: 'Ghost' }], orgs);
        expect(groups[0].org.name).toBe('Ghost');
    });
});

describe('assetCta', () => {
    it('View CTA links straight to the provider for public assets', () => {
        expect(assetCta(assets[0])).toEqual({ kind: 'view', label: 'View benchmark', href: 'https://aa.example/briefcase', external: true });
        expect(assetCta(assets[4]).label).toBe('View dataset');
    });

    it('Request CTAs route through Adzzat with asset-specific wording', () => {
        const none = assetCta(assets[1]);
        expect(none.kind).toBe('request');
        expect(none.label).toBe('Request access');
        expect(none.href).toMatch(/^mailto:contact@adzzat\.com\?subject=Request%20benchmark/);
        expect(decodeURIComponent(none.href)).toContain('Provider request path: https://aa.example/contact');
        expect(assetCta(assets[3]).label).toBe('Request sample');
        expect(assetCta({ ...assets[1], category: 'dataset' }).label).toBe('Request dataset');
        expect(assetCta({ ...assets[1], category: 'environment' }).label).toBe('Request environment');
    });

    it('returns no CTA for unknown sample status or unsafe view URL', () => {
        expect(assetCta(assets[2])).toBeNull();
        expect(assetCta({ ...assets[0], viewUrl: 'javascript:x' })).toBeNull();
    });
});

describe('mailto builders', () => {
    it('never put user data in the address and always encode', () => {
        for (const href of [assetRequestMailto(assets[1]), customRequestMailto('environment'), claimMailto(orgs[0]), claimMailto(null)]) {
            expect(href.startsWith('mailto:contact@adzzat.com?subject=')).toBe(true);
            expect(href).not.toMatch(/[\s\n]/);
        }
        expect(decodeURIComponent(customRequestMailto('environment'))).toContain('Custom RL environment request');
        expect(decodeURIComponent(claimMailto(orgs[0]))).toContain('Claim listing: Artificial Analysis');
    });
});

describe('filter state + URL round-trip', () => {
    it('toggleValue is immutable', () => {
        const start = ['A'];
        expect(toggleValue(start, 'B')).toEqual(['A', 'B']);
        expect(start).toEqual(['A']);
    });

    it('hasActiveFilters sees featured, query and dropdowns', () => {
        expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
        expect(hasActiveFilters({ ...EMPTY_FILTERS, featured: 'coding' })).toBe(true);
        expect(hasActiveFilters({ ...EMPTY_FILTERS, region: ['US'] })).toBe(true);
    });

    it('serialises and reads back category + filters', () => {
        const filters = { query: 'swe', featured: 'coding', domain: ['Code'], modality: [], type: ['OTS'], access: ['Public', 'Has Sample'], region: ['US'] };
        const back = paramsToFilters(filtersToParams('environment', filters));
        expect(back.category).toBe('environment');
        expect(back.filters).toEqual(filters);
        expect(filtersToParams('dataset', EMPTY_FILTERS).toString()).toBe('');
        expect(paramsToFilters(new URLSearchParams('tab=bogus&f=bogus')).category).toBe('dataset');
        expect(paramsToFilters(new URLSearchParams('tab=bogus&f=bogus')).filters.featured).toBeNull();
    });
});
