#!/usr/bin/env node
/**
 * Build-time sitemap generator.
 *
 * Why this exists:
 *   The FE deploys to Azure Static Web Apps; the BE is on a different
 *   origin, and Google requires sitemap.xml to live on the same host as
 *   the URLs inside it. We solve that by fetching active jobs from the
 *   BE at deploy time and writing dist/sitemap.xml as a static file.
 *
 * How it runs:
 *   - Called from the `build` npm script after Vite produces dist/.
 *   - Reads VITE_API_BASE_URL (the BE) and VITE_APP_URL (the canonical
 *     FE host) from env. Falls back to safe defaults.
 *   - On any failure, writes a minimal sitemap with just the static
 *     pages so we never deploy with no sitemap at all.
 *
 * Refresh cadence:
 *   The sitemap is only as fresh as the most recent deploy. For an
 *   hourly refresh cadence, configure a scheduled GitHub Action to
 *   trigger a re-deploy daily — see docs/SEO.md (TODO).
 */

import { writeFile, mkdir, access, constants } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const outputPath = join(repoRoot, 'dist', 'sitemap.xml');

const SITE_URL = (process.env.VITE_APP_URL || 'https://www.adzzat.com').replace(/\/$/, '');
const API_BASE = (process.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const PAGE_SIZE = 100; // BE caps at 100 per request
const MAX_URLS = 50_000; // Google ceiling per sitemap file
const FETCH_TIMEOUT_MS = 30_000;

const STATIC_URLS = [
    { loc: `${SITE_URL}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${SITE_URL}/explore`, changefreq: 'hourly', priority: '0.9' },
    // /community changefreq bumped to hourly now that the forum is
    // live — new threads appear continuously and Google should
    // prioritize re-crawling for the long-tail keyword surface.
    { loc: `${SITE_URL}/community`, changefreq: 'hourly', priority: '0.8' },
    { loc: `${SITE_URL}/blogs`, changefreq: 'daily', priority: '0.8' },
    // Datasets is static copy today (no catalogue to re-crawl), so a
    // weekly cadence is honest — bump it when the index goes live.
    // Datasets page temporarily hidden (route commented out in App.jsx).
    // { loc: `${SITE_URL}/datasets`, changefreq: 'weekly', priority: '0.7' },
    // The Adzzat List — refreshed whenever the committed snapshot is
    // regenerated (npm run list:sync), so weekly matches reality.
    { loc: `${SITE_URL}/list`, changefreq: 'weekly', priority: '0.8' },
    // Companies directory — a static snapshot (src/data/companies.json).
    { loc: `${SITE_URL}/companies`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${SITE_URL}/privacy`, changefreq: 'monthly', priority: '0.3' },
    { loc: `${SITE_URL}/terms`, changefreq: 'monthly', priority: '0.3' },
];

function xmlEscape(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function isPublicSourceUrl(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return false;
    try {
        const u = new URL(raw.trim());
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
        return false;
    }
}

function isoDate(value) {
    if (!value) return '';
    const t = Date.parse(value);
    if (Number.isNaN(t)) return '';
    return new Date(t).toISOString().slice(0, 10);
}

async function fetchForumCategories() {
    if (!API_BASE) return [];
    try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
        const res = await fetch(`${API_BASE}/api/v1/forum/categories`, {
            signal: ctrl.signal,
            headers: { Accept: 'application/json' },
        });
        clearTimeout(timer);
        if (!res.ok) return [];
        const payload = await res.json();
        return Array.isArray(payload?.categories) ? payload.categories : [];
    } catch (err) {
        console.warn('[sitemap] forum categories fetch failed:', err.message);
        return [];
    }
}

async function fetchForumThreads() {
    if (!API_BASE) return [];
    const collected = [];
    let offset = 0;
    while (collected.length < MAX_URLS) {
        const url = `${API_BASE}/api/v1/forum/threads?limit=${PAGE_SIZE}&offset=${offset}&sort=new`;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
        let response;
        try {
            response = await fetch(url, {
                signal: ctrl.signal,
                headers: { Accept: 'application/json' },
            });
        } catch (err) {
            console.warn(`[sitemap] forum thread fetch failed at offset ${offset}: ${err.message}`);
            break;
        } finally {
            clearTimeout(timer);
        }
        if (!response.ok) break;
        const payload = await response.json();
        const threads = Array.isArray(payload?.threads) ? payload.threads : [];
        if (threads.length === 0) break;
        for (const t of threads) {
            if (collected.length >= MAX_URLS) break;
            if (!t?.id) continue;
            collected.push(t);
        }
        if (threads.length < PAGE_SIZE) break;
        offset += PAGE_SIZE;
    }
    return collected;
}

async function fetchActiveJobs() {
    if (!API_BASE) {
        console.warn('[sitemap] VITE_API_BASE_URL not set; emitting static-only sitemap');
        return [];
    }
    const collected = [];
    let offset = 0;
    while (collected.length < MAX_URLS) {
        const url = `${API_BASE}/api/v1/public/jobs?limit=${PAGE_SIZE}&offset=${offset}`;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
        let response;
        try {
            response = await fetch(url, {
                signal: ctrl.signal,
                headers: { Accept: 'application/json' },
            });
        } catch (err) {
            console.warn(`[sitemap] fetch failed at offset ${offset}: ${err.message}`);
            break;
        } finally {
            clearTimeout(timer);
        }
        if (!response.ok) {
            console.warn(`[sitemap] BE returned ${response.status} at offset ${offset}; stopping`);
            break;
        }
        const payload = await response.json();
        const jobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
        if (jobs.length === 0) break;
        for (const job of jobs) {
            if (collected.length >= MAX_URLS) break;
            // Mirror the BE's public-listing filter: external jobs without
            // a public sourceUrl 404 for unauthenticated visitors and
            // shouldn't be indexed.
            if (!job?.id) continue;
            if (!job.isInternal && !isPublicSourceUrl(job.sourceUrl)) continue;
            collected.push(job);
        }
        if (jobs.length < PAGE_SIZE) break;
        offset += PAGE_SIZE;
    }
    return collected;
}

async function fetchPublishedBlogs() {
    if (!API_BASE) return [];
    const collected = [];
    let offset = 0;
    while (collected.length < MAX_URLS) {
        const url = `${API_BASE}/api/v1/blogs?limit=${PAGE_SIZE}&offset=${offset}`;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
        let response;
        try {
            response = await fetch(url, {
                signal: ctrl.signal,
                headers: { Accept: 'application/json' },
            });
        } catch (err) {
            console.warn(`[sitemap] blog fetch failed at offset ${offset}: ${err.message}`);
            break;
        } finally {
            clearTimeout(timer);
        }
        if (!response.ok) break;
        const payload = await response.json();
        const blogs = Array.isArray(payload?.blogs) ? payload.blogs : [];
        if (blogs.length === 0) break;
        for (const b of blogs) {
            if (collected.length >= MAX_URLS) break;
            if (!b?.slug) continue;
            collected.push(b);
        }
        if (blogs.length < PAGE_SIZE) break;
        offset += PAGE_SIZE;
    }
    return collected;
}

function urlEntryXml({ loc, lastmod, changefreq, priority }) {
    const parts = [`  <url>\n    <loc>${xmlEscape(loc)}</loc>`];
    if (lastmod) parts.push(`    <lastmod>${xmlEscape(lastmod)}</lastmod>`);
    if (changefreq) parts.push(`    <changefreq>${xmlEscape(changefreq)}</changefreq>`);
    if (priority) parts.push(`    <priority>${xmlEscape(priority)}</priority>`);
    parts.push('  </url>');
    return parts.join('\n');
}

async function ensureDistExists() {
    const distDir = join(repoRoot, 'dist');
    try {
        await access(distDir, constants.F_OK);
    } catch {
        await mkdir(distDir, { recursive: true });
    }
}

async function main() {
    await ensureDistExists();

    // Fetch jobs, forum categories, and forum threads in parallel so
    // the build doesn't pay three sequential round-trips.
    const [jobs, forumCategories, forumThreads, blogs] = await Promise.all([
        fetchActiveJobs(),
        fetchForumCategories(),
        fetchForumThreads(),
        fetchPublishedBlogs(),
    ]);

    const entries = [
        ...STATIC_URLS.map(urlEntryXml),
        ...forumCategories.map((c) =>
            urlEntryXml({
                loc: `${SITE_URL}/community/c/${encodeURIComponent(c.slug)}`,
                changefreq: 'hourly',
                priority: '0.7',
            })
        ),
        ...forumThreads.map((t) =>
            urlEntryXml({
                loc: `${SITE_URL}/community/t/${encodeURIComponent(t.id)}-${encodeURIComponent(t.slug || 'thread')}`,
                lastmod: isoDate(t.lastActivityAt) || isoDate(t.updatedAt) || isoDate(t.createdAt),
                changefreq: 'daily',
                priority: '0.7',
            })
        ),
        ...jobs.map((job) =>
            urlEntryXml({
                loc: `${SITE_URL}/jobs/${encodeURIComponent(job.id)}`,
                lastmod: isoDate(job.updatedAt) || isoDate(job.createdAt),
                changefreq: 'daily',
                priority: '0.8',
            })
        ),
        ...blogs.map((b) =>
            urlEntryXml({
                loc: `${SITE_URL}/blogs/${encodeURIComponent(b.slug)}`,
                lastmod: isoDate(b.publishedAt) || isoDate(b.updatedAt) || isoDate(b.createdAt),
                changefreq: 'weekly',
                priority: '0.7',
            })
        ),
    ];

    // Google rejects sitemaps over 50,000 URLs. MAX_URLS is applied per-source
    // above, but the COMBINED total can still exceed the ceiling — cap it here
    // and log loudly rather than ship a file Google silently truncates.
    const total = entries.length;
    const capped = entries.slice(0, MAX_URLS);
    if (total > MAX_URLS) {
        console.warn(`[sitemap] ${total} URLs exceeds the ${MAX_URLS} ceiling — truncated. Consider a sitemap index.`);
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${capped.join('\n')}
</urlset>
`;

    await writeFile(outputPath, xml, 'utf8');
    console.log(
        `[sitemap] wrote ${outputPath} (${STATIC_URLS.length} static + ${forumCategories.length} forum cats + ${forumThreads.length} threads + ${jobs.length} jobs + ${blogs.length} blogs = ${capped.length} URLs)`
    );
}

main().catch((err) => {
    console.error('[sitemap] generation failed:', err);
    // Fail soft: still write a static-only sitemap so deploys don't ship
    // with a missing /sitemap.xml. CI can monitor exit codes if it cares.
    const fallbackXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${STATIC_URLS.map(urlEntryXml).join('\n')}
</urlset>
`;
    writeFile(outputPath, fallbackXml, 'utf8')
        .then(() => console.warn('[sitemap] wrote fallback (static-only)'))
        .catch((werr) => {
            console.error('[sitemap] fallback write also failed:', werr);
            process.exitCode = 1;
        });
});
