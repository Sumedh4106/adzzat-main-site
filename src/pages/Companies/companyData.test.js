import { describe, expect, it } from 'vitest';
import {
  COMPANIES,
  domainCounts,
  EMPTY_FILTERS,
  hasActiveFilters,
  HUBS,
  hubCounts,
  hubOf,
  matchesFilters,
  OFFERINGS,
  offeringCounts,
  sortCompanies,
  STATS,
  wsdProfileUrl,
} from './companyData';

const only = (patch) => COMPANIES.filter((c) => matchesFilters(c, { ...EMPTY_FILTERS, ...patch }));

describe('companies data', () => {
  it('has one entry per company, each with the fields the page shows', () => {
    const ids = new Set(COMPANIES.map((c) => c.id));
    const sites = new Set(COMPANIES.map((c) => c.site));
    expect(ids.size).toBe(COMPANIES.length);
    expect(sites.size).toBe(COMPANIES.length);
    for (const c of COMPANIES) {
      expect(c.name, c.id).toBeTruthy();
      expect(c.site, c.id).toMatch(/^[a-z0-9.-]+\.[a-z]{2,}$/);
      expect(c.description.length, c.id).toBeGreaterThan(20);
      expect(c.offerings.length, c.id).toBeGreaterThan(0);
      expect(c.sources.length, c.id).toBeGreaterThan(0);
    }
  });

  it('merges both sources without duplicating the companies they share', () => {
    const both = COMPANIES.filter((c) => c.sources.includes('pavlov') && c.sources.includes('wsd'));
    expect(both.length).toBeGreaterThan(50);
    expect(COMPANIES.filter((c) => /^prolific$/i.test(c.name))).toHaveLength(1);
    for (const c of COMPANIES) expect(Boolean(c.wsd), c.id).toBe(c.sources.includes('wsd'));
  });

  it('maps every primary city to a known hub', () => {
    for (const c of COMPANIES) {
      expect(c.hub, `${c.id}: ${c.location}`).not.toBe('other');
      expect(HUBS[c.hub], c.id).toBeDefined();
    }
    expect(hubOf(null)).toBe('unlisted');
    expect(hubOf('Mountain View')).toBe('sf');
    expect(hubOf('Atlantis')).toBe('other');
  });

  it('only uses offerings and domains from the shared vocabulary', () => {
    for (const c of COMPANIES) for (const o of c.offerings) expect(OFFERINGS, c.id).toContain(o);
    const domains = domainCounts(COMPANIES).map((d) => d.name);
    expect(domains).not.toContain('Other');
    expect(domains).not.toContain('Coding');
    expect(domains).toContain('Code');
  });

  it('keeps outbound benchmark links on https', () => {
    for (const c of COMPANIES) for (const b of c.benchmarks) expect(b.url === '' || b.url.startsWith('https://'), `${c.id}: ${b.url}`).toBe(true);
  });
});

describe('filters', () => {
  it('passes everything when no filter is set', () => {
    expect(only({})).toHaveLength(COMPANIES.length);
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });

  it('filters by offering, domain, hub and benchmark', () => {
    const rl = only({ offering: 'RL environments' });
    expect(rl.length).toBeGreaterThan(0);
    expect(rl.every((c) => c.offerings.includes('RL environments'))).toBe(true);

    const legal = only({ domain: 'Legal' });
    expect(legal.length).toBeGreaterThan(0);
    expect(legal.every((c) => c.domains.includes('Legal'))).toBe(true);

    expect(only({ hub: 'london' }).every((c) => c.hub === 'london')).toBe(true);
    expect(only({ benchmarkOnly: true }).every((c) => c.benchmarks.length > 0)).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, offering: 'Simulation' })).toBe(true);
  });

  it('requires every word of the query to match', () => {
    const hits = only({ query: 'vending bench' });
    expect(hits.map((c) => c.name)).toContain('Andon Labs');
    expect(only({ query: 'vending zzzunlikely' })).toHaveLength(0);
    expect(only({ query: 'MERCOR' }).map((c) => c.name)).toContain('Mercor');
  });

  it('combines filters', () => {
    const hits = only({ hub: 'sf', domain: 'Robotics', offering: 'Training data' });
    expect(hits.length).toBeGreaterThan(0);
    for (const c of hits) {
      expect(c.hub).toBe('sf');
      expect(c.domains).toContain('Robotics');
      expect(c.offerings).toContain('Training data');
    }
  });
});

describe('facets and sorting', () => {
  it('counts offerings in a fixed order, keeping zeroes', () => {
    const counts = offeringCounts(only({ hub: 'lagos' }));
    expect(counts.map((o) => o.name)).toEqual(OFFERINGS);
    expect(counts.some((o) => o.count === 0)).toBe(true);
  });

  it('ranks hubs by company count', () => {
    const hubs = hubCounts(COMPANIES);
    expect(hubs[0].id).toBe('sf');
    for (let i = 1; i < hubs.length; i += 1) expect(hubs[i - 1].count).toBeGreaterThanOrEqual(hubs[i].count);
    expect(hubs.reduce((n, h) => n + h.count, 0)).toBe(COMPANIES.length);
  });

  it('sorts A–Z or keeps featured order', () => {
    const az = sortCompanies(COMPANIES, 'az').map((c) => c.name);
    expect(az).toEqual([...az].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
    expect(sortCompanies(COMPANIES, 'featured').map((c) => c.order)).toEqual(COMPANIES.map((_, i) => i));
  });

  it('reports headline stats from the data', () => {
    expect(STATS.companies).toBe(COMPANIES.length);
    expect(STATS.benchmarks).toBe(COMPANIES.reduce((n, c) => n + c.benchmarks.length, 0));
    expect(STATS.hubs).toBe(hubCounts(COMPANIES).filter((h) => h.lat !== null).length);
  });

  it('links to a vendor profile on Who Sells Data', () => {
    expect(wsdProfileUrl('andon-labs')).toBe('https://whosellsdata.com/vendors/andon-labs');
  });
});
