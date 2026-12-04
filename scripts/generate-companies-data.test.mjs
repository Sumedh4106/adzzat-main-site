import { describe, it, expect } from 'vitest';
import {
    slug,
    normName,
    hostOf,
    registrable,
    normDomain,
    sortOfferings,
    pavlovSite,
    buildPavlov,
    mergeWithRegister,
    readSheet,
    pickListed,
    checkList,
} from './generate-companies-data.mjs';

/** A Pavlov's List row: [name, site, tags, city, other cities, background, benchmarks, links]. */
const row = (name, site, { tags = 'Code', loc = 'SF', more = '', bench = '', links = '' } = {}) => [name, site, tags, loc, more, 'Team', bench, links];

/** A Who Sells Data vendor with just the fields the merge reads. */
const vendor = (name, website, { domains = [], offerings = ['RL environments'], headcount = null, status = 'active', acquiredBy = null } = {}) => ({
    id: `id-${slug(name)}`,
    slug: slug(name),
    name,
    website,
    status,
    acquired_by: acquiredBy,
    facts: {
        domains: { value: domains },
        offering_types: { value: offerings },
        headcount_band: { value: headcount },
    },
});

const merge = (pavlov, vendors, opts = {}) => mergeWithRegister(pavlov, vendors, { curated: {}, acquiredLabels: {}, hostAliases: {}, ...opts });

describe('helpers', () => {
    it('slugs and name keys', () => {
        expect(slug('Turing Labs, Inc.')).toBe('turing-labs-inc');
        expect(slug('  Mercor ')).toBe('mercor');
        expect(normName('Uber AI')).toBe(normName('uber-ai'));
    });

    it('reads hosts and registrable domains', () => {
        expect(hostOf('https://www.mercor.com/blog')).toBe('mercor.com');
        expect(hostOf('not a url')).toBe('');
        expect(registrable('labs.huzzle.com')).toBe('huzzle.com');
    });

    it('maps both domain vocabularies onto one set of labels', () => {
        expect(normDomain('Coding')).toBe('Code');
        expect(normDomain('Code')).toBe('Code');
        expect(normDomain('Law')).toBe('Legal');
        expect(normDomain('Robotics and physical')).toBe('Robotics');
        expect(normDomain('Other')).toBeNull();
        expect(() => normDomain('Underwater basket weaving')).toThrow(/Unknown domain label/);
    });

    it('orders and de-duplicates offerings', () => {
        expect(sortOfferings(['Human data', 'Evals and benchmarks', 'RL environments', 'Evals & benchmarks'])).toEqual([
            'RL environments',
            'Evals & benchmarks',
            'Human data',
        ]);
    });
});

describe("Pavlov's List", () => {
    it('takes the site from the logo name, or else the first benchmark link', () => {
        expect(pavlovSite(row('Mercor', 'mercor.com'))).toBe('mercor.com');
        expect(pavlovSite(row('Emulated', 'emulated-v2', { links: 'https://www.emulated.so/bench https://x.org' }))).toBe('emulated.so');
        expect(() => pavlovSite(row('Nameless', 'logo-v3'))).toThrow(/No website/);
    });

    it('splits benchmarks and cities, reusing the first link when a benchmark has none', () => {
        const [c] = buildPavlov(
            { rl: [row('Acme', 'acme.ai', { tags: 'Code|Law', more: 'NYC, London', bench: 'A-Bench, B-Bench', links: 'https://acme.ai/a' })], robo: [] },
            [],
            { Acme: 'Builds coding environments for labs.' }
        );
        expect(c).toMatchObject({
            id: 'acme',
            site: 'acme.ai',
            domains: ['Code', 'Law'],
            location: 'SF',
            otherLocations: ['NYC', 'London'],
            tracks: ['rl'],
            description: 'Builds coding environments for labs.',
        });
        expect(c.benchmarks).toEqual([
            { name: 'A-Bench', url: 'https://acme.ai/a' },
            { name: 'B-Bench', url: 'https://acme.ai/a' },
        ]);
    });

    it('merges a company listed in both tables', () => {
        const list = buildPavlov(
            {
                rl: [row('Acme', 'acme.ai', { tags: 'Code', bench: 'A-Bench', links: 'https://acme.ai/a' })],
                robo: [row('Acme', 'acme.ai', { tags: 'Robotics|Code', bench: 'A-Bench, R-Bench', links: 'https://acme.ai/a https://acme.ai/r' })],
            },
            [],
            {}
        );
        expect(list).toHaveLength(1);
        expect(list[0].tracks).toEqual(['rl', 'robotics']);
        expect(list[0].domains).toEqual(['Code', 'Robotics']);
        expect(list[0].benchmarks.map((b) => b.name)).toEqual(['A-Bench', 'R-Bench']);
    });

    it("prefers Adzzat's own description, matched by website or name", () => {
        const orgs = [
            { name: 'Something Else', website: 'https://www.acme.ai', description: 'From the research list.' },
            { name: 'Beta Labs', website: '', description: 'Matched by name.' },
        ];
        const list = buildPavlov({ rl: [row('Acme', 'acme.ai'), row('Beta Labs', 'beta.dev')], robo: [] }, orgs, { Acme: 'Fallback.', 'Beta Labs': 'Fallback.' });
        expect(list.map((c) => c.description)).toEqual(['From the research list.', 'Matched by name.']);
    });
});

describe('merge with Who Sells Data', () => {
    const pavlov = buildPavlov({ rl: [row('Acme', 'acme.ai', { tags: 'Law' })], robo: [row('Gripper', 'gripper.io', { tags: 'Robotics' })] }, [], {
        Acme: 'Acme description.',
        Gripper: 'Gripper description.',
    });

    it('enriches a shared company and keeps Pavlov-only ones on their track', () => {
        const { companies, report } = merge(pavlov, [vendor('ACME Inc', 'https://www.acme.ai/', { domains: ['Coding', 'Legal', 'Other'], offerings: ['Human data', 'Evals and benchmarks'] })]);
        expect(companies[0]).toMatchObject({
            name: 'Acme',
            domains: ['Legal', 'Code'],
            offerings: ['Evals & benchmarks', 'Human data'],
            wsd: 'acme-inc',
            sources: ['pavlov', 'wsd'],
            acquiredBy: null,
        });
        expect(companies[1]).toMatchObject({ name: 'Gripper', offerings: ['Training data'], wsd: null, sources: ['pavlov'] });
        expect(report).toMatchObject({ onBoth: 1, pavlovOnly: 1, registerOnly: 0 });
    });

    it('matches through host aliases and, as a last resort, the registrable domain', () => {
        const aliased = merge(pavlov, [vendor('Acme', 'https://acme.co')], { hostAliases: { 'acme.co': 'acme.ai' } });
        expect(aliased.companies[0].wsd).toBe('acme');
        expect(aliased.report.matchedByDomain).toEqual([]);

        const byDomain = merge(pavlov, [vendor('Acme', 'https://data.acme.ai')]);
        expect(byDomain.companies[0].wsd).toBe('acme');
        expect(byDomain.report.matchedByDomain).toHaveLength(1);
    });

    it('adds curated register-only vendors, biggest first, and reports the rest', () => {
        const vendors = [
            vendor('Small Co', 'https://small.co', { headcount: '1-10' }),
            vendor('big co', 'https://big.co', { headcount: '1000+', domains: ['Medical'] }),
            vendor('Also Big', 'https://alsobig.co', { headcount: '1000+' }),
            vendor('Mystery', 'https://mystery.co'),
            vendor('Unsized', 'https://unsized.co'),
        ];
        const curated = {
            'small-co': { loc: ['London', 'Paris'], desc: 'Small.' },
            'big-co': { loc: null, desc: 'Big.', bench: [{ name: 'Big-Bench', url: 'https://big.co/b' }] },
            'also-big': { loc: ['Remote'], desc: 'Also big.' },
            unsized: { loc: ['Austin'], desc: 'No band.' },
            gone: { loc: null, desc: 'No longer listed.' },
        };
        const { companies, report } = merge(pavlov, vendors, { curated });
        const fresh = companies.slice(2);
        expect(fresh.map((c) => c.name)).toEqual(['Also Big', 'big co', 'Small Co', 'Unsized']);
        expect(fresh[1]).toMatchObject({ location: null, otherLocations: [], domains: ['Medical'], benchmarks: [{ name: 'Big-Bench', url: 'https://big.co/b' }], sources: ['wsd'] });
        expect(fresh[2]).toMatchObject({ location: 'London', otherLocations: ['Paris'], site: 'small.co' });
        expect(report.uncurated).toEqual(['mystery (Mystery)']);
        expect(report.staleCurated).toEqual(['gone']);
    });

    it('labels acquired vendors, preferring the curated name for the buyer', () => {
        const vendors = [
            vendor('Bought', 'https://bought.ai', { status: 'acquired', acquiredBy: 'parent-co' }),
            vendor('Taken', 'https://taken.ai', { status: 'acquired', acquiredBy: 'Big Parent' }),
        ];
        const curated = { bought: { loc: null, desc: 'Bought.' }, taken: { loc: null, desc: 'Taken.' } };
        const { companies } = merge([], vendors, { curated, acquiredLabels: { bought: 'Parent Co' } });
        expect(companies.map((c) => c.acquiredBy)).toEqual(['Parent Co', 'Big Parent']);
    });

    it('flags missing descriptions and duplicate ids', () => {
        const curated = { twin: { loc: null, desc: '' }, 'twin-2': { loc: null, desc: 'Second.' } };
        const vendors = [vendor('Twin', 'https://twin.ai'), { ...vendor('Twin', 'https://twin.io'), slug: 'twin-2', id: 'id-twin-2' }];
        const checks = checkList(merge([], vendors, { curated }).companies);
        expect(checks.missingDescriptions).toEqual(['Twin']);
        expect(checks.duplicateIds).toEqual(['twin']);
        expect(checks.missingOfferings).toEqual([]);
    });
});

describe('companies sheet', () => {
    const csv = (body) => `Company,Website,Source\n${body}\n`;

    it('reads one row per company, with or without a scheme on the website', () => {
        const rows = readSheet(csv('Acme,https://www.Acme.ai/,Both\n"Beta, Inc",beta.dev,whosellsdata.com\n,,\nGamma,http://gamma.io/path,Pavlov\'s List'));
        expect(rows.map((r) => [r.name, r.host])).toEqual([
            ['Acme', 'acme.ai'],
            ['Beta, Inc', 'beta.dev'],
            ['Gamma', 'gamma.io'],
        ]);
    });

    it('refuses a sign-in page, missing columns, incomplete rows and repeated websites', () => {
        expect(() => readSheet('<!DOCTYPE html><html>Sign in</html>')).toThrow(/web page/);
        expect(() => readSheet('Name,Site\nAcme,acme.ai\n')).toThrow(/"Company" column/);
        expect(() => readSheet(csv('Acme,,Both'))).toThrow(/need a company name and a website: Acme/);
        expect(() => readSheet(csv('Acme,acme.ai,Both\nAcme Labs,https://www.acme.ai,Both'))).toThrow(/more than once: acme.ai/);
    });

    const candidates = [
        { id: 'zeta', name: 'Zeta', site: 'zeta.ai' },
        { id: 'uber-ai', name: 'Uber AI', site: 'uber.com' },
        { id: 'prolific', name: 'Prolific', site: 'prolific.com' },
        { id: 'labs', name: 'Labs', site: 'labs.huzzle.com' },
        { id: 'dropped', name: 'Dropped', site: 'dropped.io' },
        { id: 'one', name: 'One', site: 'one.shared.app' },
        { id: 'two', name: 'Two', site: 'two.shared.app' },
    ];
    const sheet = (rows) => rows.map(([name, host]) => ({ name, website: `https://${host}`, host }));

    it("keeps the sheet's companies in page order, under the sheet's names", () => {
        const { companies, report } = pickListed(
            candidates,
            sheet([
                ['Uber AI Solutions', 'uber.com'],
                ['Prolific', 'prolific.co'],
                ['Zeta', 'zeta.ai'],
                ['Huzzle Labs', 'huzzle.com'],
                ['Two', 'two-labs.com'],
                ['Brand New', 'brandnew.ai'],
            ]),
            { hostAliases: { 'prolific.co': 'prolific.com' } }
        );
        expect(companies.map((c) => [c.id, c.name])).toEqual([
            ['zeta', 'Zeta'],
            ['uber-ai-solutions', 'Uber AI Solutions'],
            ['prolific', 'Prolific'],
            ['huzzle-labs', 'Huzzle Labs'],
            ['two', 'Two'],
        ]);
        expect(companies[1].site).toBe('uber.com');
        expect(report.renamed).toEqual(['Uber AI → Uber AI Solutions', 'Labs → Huzzle Labs']);
        expect(report.loose).toEqual(['Huzzle Labs (huzzle.com) ↔ Labs (labs.huzzle.com)', 'Two (two-labs.com) ↔ Two (two.shared.app)']);
        expect(report.missing).toEqual(['Brand New (brandnew.ai)']);
        expect(report.notListed).toEqual(['Dropped', 'One']);
    });

    it('does not guess between two companies on the same domain, or match one company twice', () => {
        expect(pickListed(candidates, sheet([['Shared', 'shared.app']]), { hostAliases: {} }).report.missing).toEqual(['Shared (shared.app)']);
        expect(() => pickListed(candidates, sheet([['Zeta', 'zeta.ai'], ['Zeta AI', 'app.zeta.ai']]), { hostAliases: {} })).toThrow(/both match Zeta/);
    });
});
