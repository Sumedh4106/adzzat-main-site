#!/usr/bin/env node
/**
 * Eshller's List data generator — Google Sheet → public/data/adzzat-list.json
 *
 * Model (per the product brief): one canonical ORGANISATION, and under it
 * one record per ASSET in exactly three categories — dataset, environment,
 * benchmark. The public UI groups by organisation; the backend (this JSON)
 * keeps one record per asset with its org id.
 *
 * Source of truth: the public-only "Adzzat Public Training Infrastructure
 * Catalogue" workbook. Only the columns read by the mappers below reach the
 * site, so a new sheet column is invisible until someone adds it here.
 *
 * Why this is a manual script and not a build step:
 *   The list is a research snapshot, not live inventory. This runs on
 *   demand (`npm run list:sync`), writes a committed JSON file, and the
 *   diff is reviewed like any other change.
 *
 * Architecture rule: Adzzat stores metadata and public links only. Full
 * datasets stay with the provider.
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const OUT_PATH = join(repoRoot, 'public', 'data', 'adzzat-list.json');

const SHEET_ID = process.env.LIST_SHEET_ID || '10Tbt__uJWr5dPo6k-5jn7QhayNdLzO48fi_uqyDBPBE';
const FETCH_TIMEOUT_MS = 30_000;

/**
 * Tabs we read, matched by NAME against the workbook's tab list (the sheet
 * has been restructured three times in a week; gids are not stable). The
 * gid is a fallback for when the tab list cannot be fetched.
 */
const TABS = {
    rlCompanies: { match: /^rl (environments|providers|companies)/i, gid: '393748063' },
    datasets: { match: /^(ots )?datasets?( catalog)?$/i, gid: '329572326' },
    datasetProviders: { match: /^(dataset|ots|data) providers/i, gid: '1069304688' },
};

/** Cell values the sheet uses to mean "nothing public was found". */
const NULL_MARKERS = [/^no verified/i, /^none found/i, /^not found/i, /^no public sample/i, /^unknown$/i, /^n\/a$/i, /^-$/];

const LOCATION_ALIASES = {
    'san francisco': 'SF',
    'new york': 'NYC',
    'new york city': 'NYC',
    'washington dc': 'DC',
    'washington, dc': 'DC',
};

/** Region buckets for the Region dropdown, matched against place names. */
const REGION_RULES = [
    ['Global', /\bglobal\b|multiple|89\+|20 languages|worldwide|multilingual/i],
    ['Remote', /\bremote\b/i],
    ['US', /\b(sf|nyc|dc|usa|us|united states|palo alto|seattle|berkeley|brooklyn|mountain view|san mateo|santa clara|redwood city|menlo park|sunnyvale|delaware|boston|austin|los angeles|san diego|chicago|denver|miami|america)\b/i],
    ['Canada', /\b(toronto|vancouver|montreal|canada)\b/i],
    ['Europe', /\b(london|uk|united kingdom|berlin|germany|paris|france|warsaw|poland|lausanne|zurich|switzerland|amsterdam|netherlands|italy|spain|albania|europe|eu|sweden|denmark|norway|finland|ireland|portugal|czech|austria|belgium)\b/i],
    ['India', /\b(bangalore|bengaluru|gurugram|gurgaon|mumbai|delhi|hyderabad|pune|chennai|india)\b/i],
    ['Southeast Asia', /\b(singapore|vietnam|thailand|indonesia|philippines|malaysia)\b/i],
    ['East Asia', /\b(japan|tokyo|korea|seoul|taiwan)\b/i],
    ['China', /\b(china|beijing|shanghai|shenzhen|hong kong|mandarin)\b/i],
    ['Middle East', /\b(saudi|uae|united arab emirates|dubai|iraq|egypt|israel|qatar|jordan|lebanon)\b/i],
    ['Africa', /\b(algeria|libya|sudan|ethiopia|nigeria|kenya|south africa|morocco|ghana|africa)\b/i],
    ['Latin America', /\b(brazil|s[ãa]o paulo|mexico|argentina|chile|colombia|latin america)\b/i],
];

/** Featured quick filters (section 17 of the brief), keyword-matched. */
const FEATURED_RULES = [
    ['coding', /\b(code|coding|software|swe|terminal|devops|debug|repositor|github|compil|program)/i],
    ['agents', /\b(agent|browser|computer[- ]use|tool[- ]use|mcp|long[- ]horizon|workflow|web[- ]agent|gui|autonomous task|multi-step)/i],
    ['physical', /\b(robot|humanoid|embodied|world model|simulat|egocentric|teleoperat|autonomous driving|driving|lidar|manipulation|physical ai|motion capture|vla|navigation)/i],
    ['enterprise', /\b(enterprise|financ|bank|legal|law|tax|healthcare|medical|clinic|customer support|spreadsheet|business|analytics|crm|procurement|professional|knowledge work|accounting|insurance|corporate)/i],
    ['safety', /\b(safety|alignment|harmful|red[- ]team|jailbreak|oversight|privacy|cyber|security|escalation|adversarial|guardrail|permission)/i],
];

/** Modality vocabulary (section 4 of the brief), keyword-matched. */
const MODALITY_RULES = [
    ['Egocentric Video', /egocentric/i],
    ['Robot Trajectory', /robot traject|trajector.*robot|teleoperat/i],
    ['Motion Capture', /motion capture|mocap/i],
    ['Sensor / LiDAR', /lidar|sensor/i],
    ['3D', /\b3d\b|point cloud|digital twin/i],
    ['Robotics', /robot|humanoid|manipulation|embodied/i],
    ['Computer Use', /browser|gui|desktop|computer[- ]use|screen|web app|website|vm\b|os-level|operating system/i],
    ['Code', /\bcode|coding|repo|terminal|swe|software|program|compil|shell|unix/i],
    ['Speech', /speech|voice|spoken|asr|transcri/i],
    ['Audio', /audio|sound/i],
    ['Video', /video/i],
    ['Image', /image|vision|visual|photo|ocr|scene/i],
    ['Multimodal', /multimodal|multi-modal|vlm/i],
];

/** Normalise the free-text dataset Modality column onto the vocabulary. */
const DATASET_MODALITY_MAP = {
    'audio / speech': ['Audio', 'Speech'],
    audio: ['Audio'],
    speech: ['Speech'],
    text: ['Text'],
    'text / documents': ['Text'],
    'tabular / text': ['Text'],
    'structured web data': ['Text'],
    'text / code': ['Text', 'Code'],
    code: ['Code'],
    'code / stem': ['Code'],
    'code / environment': ['Code', 'Computer Use'],
    image: ['Image'],
    'image / text': ['Image', 'Text'],
    'image / video': ['Image', 'Video'],
    video: ['Video'],
    multimodal: ['Multimodal'],
    'multimodal / text + image': ['Multimodal', 'Text', 'Image'],
    'multimodal / trajectories': ['Multimodal', 'Robot Trajectory'],
    'egocentric video': ['Egocentric Video'],
    robotics: ['Robotics'],
    '3d': ['3D'],
};

// ── Text helpers ─────────────────────────────────────────────────────

/**
 * The research sheet references its external baseline directory in a few
 * cells. The public list is Adzzat-curated work, so any such attribution
 * phrasing is rewritten to neutral wording before export.
 *
 * @param {string} value
 * @returns {string}
 */
export function scrubSourceMentions(value) {
    return value
        .replace(/\s*(?:listed|linked|tracked|noted)\s+by\s+pavlov(?:'s list)?/gi, '')
        .replace(/\s*\(?outside current pavlov\)?/gi, '')
        .replace(/pavlov(?:'s list)?(?:\.com)?/gi, 'our research')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

/**
 * Minimal RFC-4180 CSV parser (cells contain commas, quotes and newlines).
 *
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    let i = 0;
    const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    while (i < src.length) {
        const ch = src[i];
        if (quoted) {
            if (ch === '"') {
                if (src[i + 1] === '"') { field += '"'; i += 2; continue; }
                quoted = false; i += 1; continue;
            }
            field += ch; i += 1; continue;
        }
        if (ch === '"') { quoted = true; i += 1; continue; }
        if (ch === ',') { row.push(field); field = ''; i += 1; continue; }
        if (ch === '\r') { i += 1; continue; }
        if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; i += 1; continue; }
        field += ch; i += 1;
    }
    if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
    return rows;
}

/**
 * @param {string} text
 * @returns {Record<string, string>[]}
 */
export function toRecords(text) {
    const rows = parseCsv(text).filter((r) => r.some((cell) => cell.trim() !== ''));
    if (rows.length === 0) return [];
    const header = rows[0].map((h) => h.trim());
    return rows.slice(1).map((cells) =>
        Object.fromEntries(header.map((key, idx) => [key, (cells[idx] ?? '').trim()]))
    );
}

/** @param {string} value @returns {string|null} */
export function clean(value) {
    const v = (value ?? '').trim();
    if (!v) return null;
    if (NULL_MARKERS.some((re) => re.test(v))) return null;
    const scrubbed = scrubSourceMentions(v);
    return scrubbed || null;
}

/** @param {string} value @returns {string[]} */
export function list(value) {
    const v = clean(value);
    if (!v) return [];
    const out = [];
    for (const part of v.split(';')) {
        const t = part.trim();
        if (t && !out.includes(t)) out.push(t);
    }
    return out;
}

/** @param {string} value @returns {string[]} */
export function locations(value) {
    const out = [];
    for (const loc of list(value)) {
        const canonical = LOCATION_ALIASES[loc.toLowerCase()] || loc;
        if (!out.includes(canonical)) out.push(canonical);
    }
    return out;
}

/** @param {string} value @returns {string|null} */
export function safeUrl(value) {
    const v = clean(value);
    if (!v) return null;
    try {
        const u = new URL(v);
        return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
    } catch {
        return null;
    }
}

/** @param {string} value @returns {string[]} */
export function urlList(value) {
    return list(value).map(safeUrl).filter(Boolean);
}

/** @param {string} value @returns {'yes'|'limited'|'no'|null} */
export function tristate(value) {
    const v = clean(value);
    if (!v) return null;
    const lower = v.toLowerCase();
    if (lower.startsWith('limited')) return 'limited';
    if (lower.startsWith('yes')) return 'yes';
    if (lower.startsWith('no')) return 'no';
    if (/samples? ready|public representative|direct/.test(lower)) return 'yes';
    if (/examples|docs|demo|preview|request|varies|listing|contact/.test(lower)) return 'limited';
    return null;
}

/** @param {string} value @returns {'Active'|'Acquired'|null} */
export function providerStatus(value) {
    const v = (value ?? '').trim();
    if (!v) return null;
    return /acquired|historical|inactive|shut/i.test(v) ? 'Acquired' : 'Active';
}

/** @param {string} value @returns {string} */
export function slug(value) {
    return String(value)
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^\w]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
}

// ── Classification ───────────────────────────────────────────────────

/**
 * Split an RL offering into benchmark vs environment. Name wins; an
 * explicit `Asset Category` column overrides the heuristic if present.
 *
 * @param {string} name
 * @param {string} description
 * @param {string} [explicit]
 * @returns {'environment'|'benchmark'}
 */
export function classifyOffering(name, description, explicit) {
    const e = (explicit || '').toLowerCase();
    if (e.startsWith('bench')) return 'benchmark';
    if (e.startsWith('env')) return 'environment';
    const n = name || '';
    const strongBench = /bench|leaderboard|\barena\b|\bindex\b|\bexam\b/i.test(n);
    if (strongBench) return 'benchmark';
    const evalName = /\bevals?\b|evaluations?\b/i.test(n) && !/environment|data\b|training/i.test(n);
    if (evalName) return 'benchmark';
    if (/environment|gym|simulat|world|platform|sandbox|harness|data/i.test(n)) return 'environment';
    if (/benchmark/i.test(description || '') && !/environment/i.test(description || '')) return 'benchmark';
    return 'environment';
}

/**
 * Which featured quick filters an asset belongs to.
 *
 * @param {string} haystack - domains + name + description, any case
 * @returns {string[]}
 */
export function featuredFor(haystack) {
    return FEATURED_RULES.filter(([, re]) => re.test(haystack || '')).map(([key]) => key);
}

/**
 * Region buckets for a set of place strings.
 *
 * @param {string[]} places
 * @returns {string[]}
 */
export function regionsFor(places) {
    const out = [];
    for (const place of places || []) {
        for (const [region, re] of REGION_RULES) {
            if (re.test(place) && !out.includes(region)) out.push(region);
        }
    }
    return out;
}

/**
 * Modalities for an RL asset, inferred from interface/description text.
 *
 * @param {string} haystack
 * @returns {string[]}
 */
export function modalitiesFor(haystack) {
    const found = MODALITY_RULES.filter(([, re]) => re.test(haystack || '')).map(([m]) => m);
    return found.length ? found : ['Text'];
}

/**
 * Dataset modalities normalised onto the shared vocabulary.
 *
 * @param {string[]} raw
 * @returns {string[]}
 */
export function datasetModalities(raw) {
    const out = [];
    for (const item of raw) {
        const mapped = DATASET_MODALITY_MAP[item.toLowerCase().trim()] || modalitiesFor(item);
        for (const m of mapped) if (!out.includes(m)) out.push(m);
    }
    return out;
}

/**
 * Standardised four-state sample status (section 22 of the brief).
 *
 * @param {{viewUrl: string|null, sampleTristate: string|null, requestSampleUrl?: string|null, requestUrl?: string|null}} a
 * @returns {'public'|'request'|'none'|'unknown'}
 */
export function sampleState({ viewUrl, sampleTristate, requestSampleUrl, requestUrl }) {
    if (viewUrl) return 'public';
    if (sampleTristate === 'limited' || requestSampleUrl) return 'request';
    if (sampleTristate === 'no' || requestUrl) return 'none';
    return 'unknown';
}

/** @param {string[]} values @param {string|null} v */
function push(values, v) {
    if (v && !values.includes(v)) values.push(v);
}

/**
 * Dataset Type tags (section 4: Raw, Annotated, Human-generated, Synthetic,
 * Licensed / Commercial, Public).
 */
export function datasetTypes({ rawAnnotated, description, commercial, modalities }) {
    const t = [];
    const ra = (rawAnnotated || '').toLowerCase();
    if (/raw/.test(ra)) push(t, 'Raw');
    if (/annot|transcri|structured|label|dictionary|cleaned|rights-cleared/.test(ra)) push(t, 'Annotated');
    const hay = `${description || ''} ${(modalities || []).join(' ')} ${ra}`.toLowerCase();
    if (/synthetic/.test(hay)) push(t, 'Synthetic');
    if (/human|in-studio|native speaker|crowd|expert/.test(hay)) push(t, 'Human-generated');
    const c = (commercial || '').toLowerCase();
    if (/commercial|licens/.test(c)) push(t, 'Licensed / Commercial');
    if (/public research/.test(c)) push(t, 'Public');
    return t;
}

/** Environment Type tags (OTS, Custom, OTS + Custom, Open Source, Commercial, Research, Agentic). */
export function environmentTypes({ customOts, openSource, commercial, lifecycle, haystack }) {
    const t = [];
    const co = (customOts || '').toLowerCase();
    // "OTS + Custom" needs an explicit pairing; "Custom ...; OTS unclear" is Custom.
    if (/both|\+\s*custom|custom\s*\+|ots and custom|custom and ots/.test(co)) push(t, 'OTS + Custom');
    else if (/^ots|licensed gym|^catalog|future ots/.test(co)) push(t, 'OTS');
    else if (/custom/.test(co)) push(t, 'Custom');
    const os = (openSource || '').toLowerCase();
    if (/^yes|^public|open/.test(os) && !/^public results/.test(os)) push(t, 'Open Source');
    if (/commercial/.test((commercial || '').toLowerCase())) push(t, 'Commercial');
    if (/research/.test((lifecycle || '').toLowerCase())) push(t, 'Research');
    if (/agent/i.test(haystack || '')) push(t, 'Agentic');
    return t;
}

/** Benchmark Type tags (Benchmark, Benchmark Suite, Composite Index, Arena, Leaderboard, Evaluation Program). */
export function benchmarkTypes(name) {
    const n = (name || '').toLowerCase();
    if (/suite|family|benchmarks\b/.test(n)) return ['Benchmark Suite'];
    if (/\bindex\b/.test(n)) return ['Composite Index'];
    if (/\barena\b/.test(n)) return ['Arena'];
    if (/leaderboard/.test(n)) return ['Leaderboard'];
    if (/program|evaluations?\b|evals?\b/.test(n)) return ['Evaluation Program'];
    return ['Benchmark'];
}

/** Access tags shared by every category. */
export function accessFor({ sample, viewUrl, types, commercial, openSource }) {
    const a = [];
    if (viewUrl) push(a, 'Public');
    if ((types || []).includes('Open Source') || /^yes|^public|open/i.test(openSource || '')) push(a, 'Open Source');
    if (/commercial|licens/i.test(commercial || '') || (types || []).includes('Licensed / Commercial') || (types || []).includes('Commercial')) push(a, 'Commercial');
    if ((types || []).some((x) => /OTS/.test(x))) push(a, 'OTS');
    if ((types || []).some((x) => /Custom/.test(x))) push(a, 'Custom');
    if (!viewUrl) push(a, 'Request Access');
    if (sample === 'public') push(a, 'Has Sample');
    return a;
}

// ── Row mappers ──────────────────────────────────────────────────────

/** "https://x.com/BrendanFoody" → "@BrendanFoody" */
export function xHandle(url) {
    const m = /x\.com\/([A-Za-z0-9_]+)/i.exec(url || '');
    return m ? `@${m[1]}` : null;
}

/**
 * RL company row → organisation + one environment asset (+ one benchmark
 * asset when the row names a public benchmark/sample).
 *
 * @param {Record<string,string>} r
 */
function fromRlCompany(r) {
    const name = clean(r['Company']);
    if (!name) return null;
    const domains = list(r['Domain']);
    const locs = locations(r['Location']);
    const regions = regionsFor(locs);
    const description = clean(r['What They Build']);
    const website = safeUrl(r['Website']);
    const people = urlList(r['Founders / RL Leads (X)']).map((x) => ({ name: xHandle(x) || x, x }));
    const benchmarkUrl = safeUrl(r['Benchmark / Sample Link']);
    const org = {
        id: `org-${slug(name)}`,
        name,
        website,
        locations: locs,
        regions,
        teamSize: clean(r['Team Size']),
        status: 'Active',
        description,
        people,
    };
    const hay = [name, description, domains.join(' ')].join(' ');
    const envTypes = environmentTypes({ haystack: hay });
    const environment = {
        id: `environment-${slug(name)}`,
        orgId: org.id,
        org: name,
        category: 'environment',
        name: `${name} RL environments`,
        description,
        domains,
        modalities: modalitiesFor(hay),
        types: envTypes,
        access: accessFor({ sample: 'none', viewUrl: null, types: envTypes }),
        regions,
        featured: featuredFor(hay),
        sample: 'none',
        viewUrl: null,
        requestUrl: website,
        sourceUrl: website,
        lastVerified: null,
        detail: { teamSize: org.teamSize },
    };
    const assets = [environment];
    // "FinanceBench; TRAIL" is two public artifacts sharing one link.
    for (const bench of list(r['Benchmark / Sample'])) {
        const bTypes = benchmarkTypes(bench);
        const sample = benchmarkUrl ? 'public' : 'unknown';
        assets.push({
            id: `benchmark-${slug(name)}-${slug(bench)}`,
            orgId: org.id,
            org: name,
            category: 'benchmark',
            name: bench,
            description,
            domains,
            modalities: modalitiesFor(`${bench} ${hay}`),
            types: bTypes,
            access: accessFor({ sample, viewUrl: benchmarkUrl, types: bTypes }),
            regions,
            featured: featuredFor(`${bench} ${hay}`),
            sample,
            viewUrl: benchmarkUrl,
            requestUrl: website,
            sourceUrl: benchmarkUrl || website,
            lastVerified: null,
            detail: {},
        });
    }
    return { org, assets };
}

/**
 * Dataset provider row → organisation (+ a catalogue asset if it has no
 * named datasets, added later once all datasets are known).
 *
 * @param {Record<string,string>} r
 */
function fromDatasetProvider(r) {
    const name = clean(r['Provider']);
    if (!name) return null;
    const sampleUrl = safeUrl(r['Browse / Sample']);
    const requestUrl = safeUrl(r['Request / Access']);
    return {
        org: {
            id: `org-${slug(name)}`,
            name,
            website: requestUrl || sampleUrl,
            locations: [],
            regions: [],
            teamSize: null,
            status: 'Active',
            description: null,
            people: [],
        },
        catalogue: {
            modalities: list(r['Modalities']),
            domains: list(r['Domains']),
            scale: clean(r['Published Scale']),
            sampleUrl,
            requestUrl,
        },
    };
}

/** @param {object} org @param {object} c */
function catalogueAsset(org, c) {
    const viewUrl = c.sampleUrl;
    const sample = viewUrl ? 'public' : (c.requestUrl ? 'none' : 'unknown');
    const types = ['Licensed / Commercial'];
    const hay = [org.name, c.domains.join(' '), c.modalities.join(' ')].join(' ');
    return {
        id: `dataset-${slug(org.name)}-catalogue`,
        orgId: org.id,
        org: org.name,
        category: 'dataset',
        name: c.scale ? `Dataset catalogue (${c.scale})` : `${org.name} dataset catalogue`,
        description: null,
        domains: c.domains,
        modalities: datasetModalities(c.modalities),
        types,
        access: accessFor({ sample, viewUrl, types, commercial: 'Commercial' }),
        regions: [],
        featured: featuredFor(hay),
        sample,
        viewUrl,
        viewKind: viewUrl ? 'catalogue' : null,
        requestUrl: c.requestUrl,
        sourceUrl: c.requestUrl || c.sampleUrl,
        lastVerified: null,
        detail: { scale: c.scale },
    };
}

/**
 * Dataset row → dataset asset. "Geography / Language" arrives as
 * "India · English"; both halves feed the Region facet.
 *
 * @param {Record<string,string>} r
 * @param {object} org
 */
function fromDataset(r, org) {
    const name = clean(r['Dataset']);
    if (!name || !org) return null;
    const rawModalities = list(r['Modality']);
    const domains = list(r['Domain']);
    const geoParts = (clean(r['Geography / Language']) || '').split('·').map((x) => x.trim()).filter(Boolean);
    const geography = geoParts[0] || null;
    const languages = geoParts.slice(1).flatMap((x) => x.split(/[;,]/)).map((x) => x.trim()).filter(Boolean);
    const availability = clean(r['Availability']);
    const viewUrl = safeUrl(r['Public Sample / Dataset']);
    const requestUrl = safeUrl(r['Request / Access']);
    const sample = viewUrl ? 'public' : (requestUrl ? 'none' : 'unknown');
    const types = datasetTypes({ rawAnnotated: null, description: name, commercial: availability, modalities: rawModalities });
    const hay = [name, domains.join(' '), rawModalities.join(' ')].join(' ');
    return {
        id: `dataset-${slug(org.name)}-${slug(name)}`,
        orgId: org.id,
        org: org.name,
        category: 'dataset',
        name,
        description: null,
        domains,
        modalities: datasetModalities(rawModalities),
        types,
        access: accessFor({ sample, viewUrl, types, commercial: availability }),
        regions: regionsFor([geography || '', ...languages]),
        featured: featuredFor(hay),
        sample,
        viewUrl,
        viewKind: viewUrl ? 'dataset' : null,
        requestUrl,
        sourceUrl: requestUrl || viewUrl,
        lastVerified: null,
        detail: {
            geography,
            languages,
            size: clean(r['Size']),
            commercial: availability,
        },
    };
}

// ── Fetch ────────────────────────────────────────────────────────────

/** Read the workbook's tab list (name → gid) from its HTML view. */
async function discoverTabs() {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/htmlview`;
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status} reading tab list`);
    const html = await res.text();
    const tabs = [];
    for (const m of html.matchAll(/items\.push\(\{name: "([^"]+)".*?gid: "(\d+)"/g)) {
        tabs.push({ name: m[1].replace(/\\x26/g, '&'), gid: m[2] });
    }
    return tabs;
}

/** @param {string} gid @returns {Promise<Record<string,string>[]>} */
async function fetchTab(gid) {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    try {
        const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow' });
        if (!res.ok) throw new Error(`HTTP ${res.status} for gid=${gid}`);
        const text = await res.text();
        if (text.trimStart().startsWith('<')) throw new Error(`gid=${gid} returned HTML — is the sheet still link-shared?`);
        return toRecords(text);
    } finally {
        clearTimeout(timer);
    }
}

/** Sorted union of a list-valued field, most frequent first. */
function facet(rows, pick) {
    const counts = new Map();
    for (const row of rows) for (const value of pick(row)) counts.set(value, (counts.get(value) || 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value]) => value);
}

async function main() {
    let tabs = [];
    try {
        tabs = await discoverTabs();
        console.log(`[list] workbook tabs: ${tabs.map((t) => t.name).join(' | ')}`);
    } catch (err) {
        console.warn(`[list] tab discovery failed (${err.message}); using fallback gids`);
    }
    const gidFor = (key) => {
        const hit = tabs.find((t) => TABS[key].match.test(t.name));
        if (!hit) console.warn(`[list] no tab matched ${TABS[key].match}; using fallback gid ${TABS[key].gid}`);
        return hit ? hit.gid : TABS[key].gid;
    };

    const [rlRows, datasetRows, providerRows] = await Promise.all([
        fetchTab(gidFor('rlCompanies')),
        fetchTab(gidFor('datasets')),
        fetchTab(gidFor('datasetProviders')),
    ]);

    const orgs = new Map();
    const assets = [];
    const catalogues = new Map();

    for (const r of rlRows) {
        const out = fromRlCompany(r);
        if (!out) continue;
        orgs.set(out.org.name, out.org);
        assets.push(...out.assets);
    }
    for (const r of providerRows) {
        const out = fromDatasetProvider(r);
        if (!out) continue;
        const existing = orgs.get(out.org.name);
        if (existing) existing.website = existing.website || out.org.website;
        else orgs.set(out.org.name, out.org);
        catalogues.set(out.org.name, out.catalogue);
    }
    const orgFor = (providerName) => {
        const name = clean(providerName);
        if (!name) return null;
        if (!orgs.has(name)) {
            orgs.set(name, { id: `org-${slug(name)}`, name, website: null, locations: [], regions: [], teamSize: null, status: 'Active', description: null, people: [] });
        }
        return orgs.get(name);
    };
    for (const r of datasetRows) {
        const a = fromDataset(r, orgFor(r['Provider']));
        if (a) assets.push(a);
    }
    // A data vendor with a catalogue but no named rows still gets one
    // discoverable dataset asset, so it is not silently dropped.
    for (const [name, c] of catalogues) {
        const org = orgs.get(name);
        if (org && !assets.some((a) => a.orgId === org.id && a.category === 'dataset')) {
            assets.push(catalogueAsset(org, c));
        }
    }
    // Dataset-only orgs inherit a website from their first asset's request path.
    for (const org of orgs.values()) {
        if (!org.website) {
            const first = assets.find((a) => a.orgId === org.id && (a.requestUrl || a.viewUrl));
            if (first) org.website = first.requestUrl || first.viewUrl;
        }
    }

    const organisations = [...orgs.values()].map((org) => {
        const own = assets.filter((a) => a.orgId === org.id);
        return {
            ...org,
            tags: facet(own, (a) => a.domains).slice(0, 3),
            assetCounts: {
                dataset: own.filter((a) => a.category === 'dataset').length,
                environment: own.filter((a) => a.category === 'environment').length,
                benchmark: own.filter((a) => a.category === 'benchmark').length,
            },
        };
    }).sort((a, b) => a.name.localeCompare(b.name));

    if (organisations.length < 50 || assets.length < 150) {
        throw new Error('refusing to write a suspiciously small list — check the sheet tabs');
    }

    const byCat = (c) => assets.filter((a) => a.category === c);
    const facetsFor = (rows) => ({
        domain: facet(rows, (a) => a.domains),
        modality: facet(rows, (a) => a.modalities),
        type: facet(rows, (a) => a.types),
        access: facet(rows, (a) => a.access),
        region: facet(rows, (a) => a.regions),
    });

    const payload = {
        snapshotDate: process.env.LIST_SNAPSHOT_DATE || new Date().toISOString().slice(0, 10),
        counts: {
            organisations: organisations.length,
            datasets: byCat('dataset').length,
            environments: byCat('environment').length,
            benchmarks: byCat('benchmark').length,
            publicSamples: assets.filter((a) => a.sample === 'public').length,
            people: organisations.reduce((n, o) => n + o.people.length, 0),
            verified: 0,
        },
        facets: {
            dataset: facetsFor(byCat('dataset')),
            environment: facetsFor(byCat('environment')),
            benchmark: facetsFor(byCat('benchmark')),
        },
        organisations,
        assets,
    };

    const serialized = JSON.stringify(payload);
    if (/pavlov/i.test(serialized)) throw new Error('refusing to write: source-attribution text leaked into the payload');
    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(serialized.replace(/"@[A-Za-z0-9_]+"/g, ''))) {
        throw new Error('refusing to write: an email address leaked into the payload');
    }

    await mkdir(dirname(OUT_PATH), { recursive: true });
    await writeFile(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    const c = payload.counts;
    console.log(
        `[list] wrote ${OUT_PATH} — ${c.organisations} organisations, ${c.datasets} datasets, ` +
        `${c.environments} environments, ${c.benchmarks} benchmarks, ${c.publicSamples} public samples (snapshot ${payload.snapshotDate})`
    );
}

if (process.argv[1] && process.argv[1].endsWith('generate-list-data.mjs')) {
    main().catch((err) => {
        console.error('[list] generation failed:', err.message);
        process.exitCode = 1;
    });
}
