#!/usr/bin/env node
/**
 * Companies directory data generator → src/data/companies.json
 *
 * Which companies the /companies page lists, and the names it uses, come
 * from the Adzzat companies sheet: a Google Sheet with Company and Website
 * columns (its Source column is for people; COMPANIES_SHEET_ID points at a
 * different sheet). What the page shows about each company comes from two
 * public registers:
 *   - Pavlov's List (pavlovslist.com): RL-environment and robotics-data
 *     startups. It has no export, so its two tables are copied out of the
 *     site with scripts/companies/extract-pavlov.js and saved as
 *     scripts/companies/pavlov-list.json.
 *   - Who Sells Data (whosellsdata.com): a sourced register of AI training
 *     data vendors, read from its published JSON export.
 *
 * Merge rules:
 *   - Each sheet row is matched to those details by website (then by
 *     domain, then by name). Companies with details that are not in the
 *     sheet are left out; sheet rows with no details are reported.
 *   - A company on both lists (matched by website) keeps Pavlov's name,
 *     location and benchmarks and gains the register's offerings and domains.
 *   - A company only on Pavlov's List gets its offering from the table it is
 *     in (RL environments, or training data for the robotics table).
 *   - A company only on Who Sells Data takes the location, description and
 *     first-party benchmarks curated in scripts/companies/wsd-curated.mjs.
 *     The register's own descriptions are not copied: its reuse terms are not
 *     yet approved, so we write our own and the page links each profile.
 *   - Pavlov companies take their description from Eshller's List
 *     (public/data/adzzat-list.json) when they are on it, otherwise from
 *     scripts/companies/pavlov-descriptions.json.
 *   - Domains from both vocabularies map onto one set of labels (DOMAINS).
 *
 * Refreshing the list:
 *   1. Adding or dropping companies: edit the sheet. A new company needs
 *      details from Pavlov's List or Who Sells Data; a register-only vendor
 *      also needs an entry in wsd-curated.mjs.
 *   2. Pavlov's List: run scripts/companies/extract-pavlov.js in the browser
 *      console on https://pavlovslist.com/ and save what it prints over
 *      scripts/companies/pavlov-list.json.
 *   3. npm run companies:sync
 *      (fetches the sheet and the Who Sells Data export; `-- --sheet <file>`
 *      and `-- --wsd <file>` read downloaded copies instead, `-- --out <file>`
 *      writes somewhere else).
 *   4. Read the report. Sheet rows with no details are left out until they
 *      have some; Pavlov companies with no description need one in
 *      pavlov-descriptions.json; an unknown domain label stops the run until
 *      it is added to DOMAINS.
 *   5. npx vitest --run src/pages/Companies (catches cities with no map hub:
 *      add them to HUB_CITIES in src/pages/Companies/companyData.js), review
 *      the JSON diff, and update SOURCES there with the new snapshot dates.
 *
 * Like list:sync, this runs on demand and writes a committed file.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACQUIRED_LABEL, CURATED, HOST_ALIASES } from './companies/wsd-curated.mjs';
import { toRecords } from './generate-list-data.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const INPUTS = join(__dirname, 'companies');
const OUT_PATH = join(repoRoot, 'src', 'data', 'companies.json');
const ORGS_PATH = join(repoRoot, 'public', 'data', 'adzzat-list.json');
const SHEET_ID = process.env.COMPANIES_SHEET_ID || '1ZOer4642ofH4goyGnsYzN8yezs0BA_brEDLtP8pyeCQ';
const SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv`;
const WSD_EXPORT_URL = process.env.WSD_EXPORT_URL || 'https://whosellsdata.com/data/directory.json';
const FETCH_TIMEOUT_MS = 30_000;

/* ── Small helpers ─────────────────────────────────────────────────────── */

export const slug = (s) =>
    String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Name key for matching across lists: "Uber AI" ≡ "uber-ai" ≡ "UBER AI". */
export const normName = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export function hostOf(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
}

/** Last two labels of a host: "labs.huzzle.com" → "huzzle.com". */
export const registrable = (host) => host.split('.').slice(-2).join('.');

const uniq = (list) => [...new Set(list.filter(Boolean))];

/* ── Vocabularies ─────────────────────────────────────────────────────── */

/** Every domain label either source uses → the label the page shows (null drops it). */
export const DOMAINS = {
    // Who Sells Data
    Coding: 'Code',
    'Computer use': 'Computer use',
    Browser: 'Browser',
    Creative: 'Creative',
    'Enterprise workflows': 'Enterprise',
    Finance: 'Finance',
    Games: 'Games',
    Legal: 'Legal',
    Math: 'Math',
    Medical: 'Medical',
    'Multi-domain': 'Multi-domain',
    'Robotics and physical': 'Robotics',
    Science: 'Science',
    Security: 'Security',
    Other: null,
    // Pavlov's List
    'Multi-Domain': 'Multi-domain',
    Code: 'Code',
    Enterprise: 'Enterprise',
    'Tool Use': 'Tool use',
    ML: 'ML',
    'Computer Use': 'Computer use',
    'Long Horizon': 'Long horizon',
    Alignment: 'Alignment',
    'Hardware Engineering': 'Hardware',
    Audio: 'Audio',
    Robotics: 'Robotics',
    Law: 'Legal',
    'Chip Design': 'Chip design',
    Multimodal: 'Multimodal',
};

export function normDomain(label) {
    if (!(label in DOMAINS)) throw new Error(`Unknown domain label "${label}": add it to DOMAINS in ${fileURLToPath(import.meta.url)}`);
    return DOMAINS[label];
}

/** Display order; must match OFFERINGS in src/pages/Companies/companyData.js. */
export const OFFERING_ORDER = ['RL environments', 'Evals & benchmarks', 'Human data', 'Training data', 'Data annotation', 'Simulation', 'RL infrastructure'];

export function sortOfferings(list) {
    const named = list.map((o) => (o === 'Evals and benchmarks' ? 'Evals & benchmarks' : o));
    return [...new Set(named)].sort((a, b) => OFFERING_ORDER.indexOf(a) - OFFERING_ORDER.indexOf(b));
}

/** Who Sells Data headcount bands, biggest first, for ordering its vendors. */
const HEADCOUNT_RANK = { '1000+': 5, '201-1000': 4, '51-200': 3, '11-50': 2, '1-10': 1 };

/* ── Pavlov's List ────────────────────────────────────────────────────── */

/**
 * pavlov-list.json holds { rl: Row[], robo: Row[] }, one Row per table row:
 * [name, site, tags ("A|B"), city, other cities ("X, Y"), team background,
 *  benchmark names ("A, B"), benchmark links (space-separated)].
 */
const isDomain = (s) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(s || '');

/** The list's site comes from its logo file name; when that isn't a domain
    (Emulated's is "emulated-v2"), fall back to the first benchmark link. */
export function pavlovSite([name, site, , , , , , benchLinks]) {
    if (isDomain(site)) return site;
    const fromLink = hostOf(String(benchLinks || '').split(' ')[0]);
    if (fromLink) return fromLink;
    throw new Error(`No website for Pavlov's List row "${name}" (site "${site}")`);
}

/** Pavlov rows → companies, merging a company that is in both tables. */
export function buildPavlov({ rl, robo }, organisations, descriptions) {
    const byName = new Map();
    const byHost = new Map();
    for (const o of organisations) {
        byName.set(normName(o.name), o);
        const h = hostOf(o.website);
        if (h) byHost.set(h, o);
    }

    const companies = new Map();
    const add = (row, track) => {
        const [name, , tags, loc, locMore, , bench, benchLinks] = row;
        const site = pavlovSite(row);
        const key = site || normName(name);
        const names = bench ? bench.split(/,\s*/) : [];
        const links = benchLinks ? benchLinks.split(' ') : [];
        const benchmarks = names.map((n, i) => ({ name: n, url: links[i] || links[0] || '' }));
        const prev = companies.get(key);
        if (prev) {
            prev.tracks.push(track);
            for (const t of tags.split('|')) if (t && !prev.domains.includes(t)) prev.domains.push(t);
            for (const b of benchmarks) if (!prev.benchmarks.some((x) => x.name === b.name)) prev.benchmarks.push(b);
            return;
        }
        const org = byHost.get(site) || byName.get(normName(name));
        companies.set(key, {
            id: slug(name),
            name,
            site,
            domains: tags.split('|').filter(Boolean),
            location: loc,
            otherLocations: locMore ? locMore.split(/,\s*/) : [],
            benchmarks,
            tracks: [track],
            description: org?.description || descriptions[name] || '',
        });
    };
    rl.forEach((r) => add(r, 'rl'));
    robo.forEach((r) => add(r, 'robotics'));
    return [...companies.values()];
}

/* ── Merge with Who Sells Data ────────────────────────────────────────── */

/**
 * @returns {{ companies: object[], report: object }} companies in page order:
 *   Pavlov's ranking first, then register-only vendors by team size and name.
 */
export function mergeWithRegister(pavlov, vendors, { curated = CURATED, acquiredLabels = ACQUIRED_LABEL, hostAliases = HOST_ALIASES } = {}) {
    const indexed = vendors.map((v) => {
        const h = hostOf(v.website);
        return { v, host: hostAliases[h] || h };
    });
    const byHost = new Map(indexed.map((x) => [x.host, x.v]));
    const byRegistrable = new Map(indexed.map((x) => [registrable(x.host), x.v]));

    const used = new Set();
    const matchedByDomain = [];
    const companies = pavlov.map((c) => {
        let v = byHost.get(c.site);
        if (!v) {
            v = byRegistrable.get(registrable(c.site));
            if (v) matchedByDomain.push(`${c.name} (${c.site}) ↔ ${v.name} (${hostOf(v.website)})`);
        }
        if (v) used.add(v.id);
        return {
            id: c.id,
            name: c.name,
            site: c.site,
            domains: uniq([...c.domains.map(normDomain), ...(v?.facts.domains?.value || []).map(normDomain)]),
            location: c.location,
            otherLocations: c.otherLocations,
            benchmarks: c.benchmarks,
            offerings: v
                ? sortOfferings(v.facts.offering_types?.value || [])
                : sortOfferings(c.tracks.map((t) => (t === 'rl' ? 'RL environments' : 'Training data'))),
            description: c.description,
            acquiredBy: null,
            wsd: v ? v.slug : null,
            sources: v ? ['pavlov', 'wsd'] : ['pavlov'],
        };
    });

    const uncurated = [];
    const fresh = [];
    for (const { v, host } of indexed) {
        if (used.has(v.id)) continue;
        const cur = curated[v.slug];
        if (!cur) {
            uncurated.push(`${v.slug} (${v.name})`);
            continue;
        }
        const [location = null, ...otherLocations] = cur.loc || [];
        fresh.push({
            rank: HEADCOUNT_RANK[v.facts.headcount_band?.value] || 0,
            company: {
                id: slug(v.name),
                name: v.name,
                site: host,
                domains: uniq((v.facts.domains?.value || []).map(normDomain)),
                location,
                otherLocations,
                benchmarks: cur.bench || [],
                offerings: sortOfferings(v.facts.offering_types?.value || []),
                description: cur.desc,
                acquiredBy: v.status === 'acquired' ? acquiredLabels[v.slug] || v.acquired_by : null,
                wsd: v.slug,
                sources: ['wsd'],
            },
        });
    }
    fresh.sort((a, b) => b.rank - a.rank || a.company.name.localeCompare(b.company.name, 'en', { sensitivity: 'base' }));
    companies.push(...fresh.map((x) => x.company));

    const freshSlugs = new Set(indexed.filter(({ v }) => !used.has(v.id)).map(({ v }) => v.slug));
    return {
        companies,
        report: {
            onBoth: used.size,
            pavlovOnly: pavlov.length - used.size,
            registerOnly: fresh.length,
            uncurated,
            staleCurated: Object.keys(curated).filter((s) => !freshSlugs.has(s)),
            matchedByDomain,
        },
    };
}

/* ── The companies sheet ──────────────────────────────────────────────── */

/** Sheet CSV → [{ name, website, host }], one per company row. */
export function readSheet(csv) {
    if (/^\s*</.test(csv)) throw new Error('The companies sheet came back as a web page, not CSV: is it shared as "anyone with the link"?');
    const records = toRecords(csv);
    for (const column of ['Company', 'Website']) {
        if (!records.length || !(column in records[0])) throw new Error(`The companies sheet needs a "${column}" column`);
    }
    const rows = records
        .filter((r) => r.Company || r.Website)
        .map((r) => ({ name: r.Company, website: r.Website, host: hostOf(/^https?:\/\//i.test(r.Website) ? r.Website : `https://${r.Website}`) }));
    const incomplete = rows.filter((r) => !r.name || !r.host);
    if (incomplete.length) throw new Error(`Sheet rows need a company name and a website: ${incomplete.map((r) => r.name || r.website).join(', ')}`);
    const hosts = rows.map((r) => r.host);
    const repeated = hosts.filter((h, i) => hosts.indexOf(h) !== i);
    if (repeated.length) throw new Error(`The sheet lists these websites more than once: ${uniq(repeated).join(', ')}`);
    return rows;
}

/**
 * Keep the companies the sheet lists, in `candidates` order, under the
 * sheet's names. A row is matched by website (after HOST_ALIASES), then by
 * registrable domain, then by name.
 */
export function pickListed(candidates, sheet, { hostAliases = HOST_ALIASES } = {}) {
    const bySite = new Map(candidates.map((c) => [c.site, c]));
    const byName = new Map(candidates.map((c) => [normName(c.name), c]));
    const domainCounts = new Map();
    for (const c of candidates) domainCounts.set(registrable(c.site), (domainCounts.get(registrable(c.site)) || 0) + 1);
    const byDomain = new Map(candidates.filter((c) => domainCounts.get(registrable(c.site)) === 1).map((c) => [registrable(c.site), c]));

    const rowOf = new Map();
    const loose = [];
    const missing = [];
    for (const row of sheet) {
        const host = hostAliases[row.host] || row.host;
        let c = bySite.get(host);
        if (!c) {
            c = byDomain.get(registrable(host)) || byName.get(normName(row.name));
            if (c) loose.push(`${row.name} (${row.host}) ↔ ${c.name} (${c.site})`);
        }
        if (!c) {
            missing.push(`${row.name} (${row.host})`);
            continue;
        }
        if (rowOf.has(c)) throw new Error(`Sheet rows "${rowOf.get(c).name}" and "${row.name}" both match ${c.name} (${c.site})`);
        rowOf.set(c, row);
    }

    const kept = candidates.filter((c) => rowOf.has(c));
    return {
        companies: kept.map((c) => ({ ...c, id: slug(rowOf.get(c).name), name: rowOf.get(c).name })),
        report: {
            missing,
            loose,
            renamed: kept.filter((c) => c.name !== rowOf.get(c).name).map((c) => `${c.name} → ${rowOf.get(c).name}`),
            notListed: candidates.filter((c) => !rowOf.has(c)).map((c) => c.name),
        },
    };
}

/** Problems in the final list: repeated ids, and fields the page needs. */
export function checkList(companies) {
    const ids = companies.map((c) => c.id);
    return {
        duplicateIds: uniq(ids.filter((id, i) => ids.indexOf(id) !== i)),
        missingDescriptions: companies.filter((c) => !c.description).map((c) => c.name),
        missingOfferings: companies.filter((c) => !c.offerings.length).map((c) => c.name),
    };
}

/* ── CLI ──────────────────────────────────────────────────────────────── */

const ARGS = { '--sheet': 'sheet', '--wsd': 'wsd', '--out': 'out' };

function parseArgs(argv) {
    const args = {};
    for (let i = 0; i < argv.length; i += 1) {
        const key = ARGS[argv[i]];
        if (!key || !argv[i + 1]) throw new Error(`Unexpected argument "${argv[i]}" (expected --sheet <file|url>, --wsd <file|url> or --out <file>)`);
        args[key] = argv[++i];
    }
    return args;
}

async function readJson(path) {
    return JSON.parse(await readFile(path, 'utf8'));
}

/** A local file, or a URL fetched with a timeout. */
async function readSource(source, what) {
    if (!/^https?:\/\//i.test(source)) return readFile(resolve(source), 'utf8');
    const res = await fetch(source, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`${what}: HTTP ${res.status} from ${source}`);
    return res.text();
}

const listLine = (label, items) => `${label}: ${items.length ? items.join(', ') : 'none'}`;

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const outPath = args.out ? resolve(args.out) : OUT_PATH;
    const [pavlovRows, descriptions, orgList, sheetCsv, registerJson] = await Promise.all([
        readJson(join(INPUTS, 'pavlov-list.json')),
        readJson(join(INPUTS, 'pavlov-descriptions.json')),
        readJson(ORGS_PATH),
        readSource(args.sheet || SHEET_CSV_URL, 'Companies sheet'),
        readSource(args.wsd || WSD_EXPORT_URL, 'Who Sells Data export'),
    ]);
    const register = JSON.parse(registerJson);
    const sheet = readSheet(sheetCsv);

    const pavlov = buildPavlov(pavlovRows, orgList.organisations, descriptions);
    const merged = mergeWithRegister(pavlov, register.vendors);
    const { companies, report } = pickListed(merged.companies, sheet);
    const checks = checkList(companies);
    const from = (...sources) => companies.filter((c) => c.sources.join() === sources.join()).length;

    console.log(
        [
            `companies sheet: ${sheet.length} rows; Who Sells Data export: ${register.vendors.length} vendors, generated ${register.generated_at || 'unknown'}`,
            `listed: ${companies.length} (both lists: ${from('pavlov', 'wsd')}, Pavlov only: ${from('pavlov')}, register only: ${from('wsd')})`,
            listLine('in the sheet but no details yet, left out', report.missing),
            listLine('register vendors with no curated entry in wsd-curated.mjs', merged.report.uncurated),
            listLine('matched by domain or name, not website (check these)', [...report.loose, ...merged.report.matchedByDomain]),
            listLine('named as in the sheet', report.renamed),
            listLine('not in the sheet, left out', report.notListed),
            listLine('curated entries no longer on the register', merged.report.staleCurated),
            listLine('missing descriptions', checks.missingDescriptions),
            listLine('missing offerings', checks.missingOfferings),
        ].join('\n')
    );
    if (checks.duplicateIds.length) throw new Error(`Duplicate company ids: ${checks.duplicateIds.join(', ')}`);

    await writeFile(outPath, JSON.stringify(companies, null, 1) + '\n');
    console.log(`wrote ${outPath}`);
}

if (process.argv[1] && process.argv[1].endsWith('generate-companies-data.mjs')) {
    main().catch((err) => {
        console.error(err.message || err);
        process.exit(1);
    });
}
