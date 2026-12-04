import { useMemo } from 'react';

// Pull the most useful "candidate signal" fields out of a parse-test
// result, regardless of which mode produced it. Returns a flat object the
// table and filters can sort/filter on without re-walking the result tree.
export function summariseItem(item) {
    const r = item.result || {};
    const rx = r.regex || {};
    const rich = r.rich || {};
    const edu0 = rich.education?.[0];

    const name = rich.name || rx.Name || rx.name || '';
    const email = rich.email || rx.Email || rx.email || '';
    const phone = rich.phone || rx.Phone || rx.phone || '';
    const college = edu0?.college || rx.College || rx.college || '';
    const degree = edu0?.degree || rx.Degree || rx.degree || '';

    // CGPA: rich stores it as a string ("8.5/10"), regex as *float64.
    let cgpa = rx.CGPA ?? rx.cgpa ?? null;
    if (cgpa == null && edu0?.cgpa) {
        const parsed = parseFloat(edu0.cgpa);
        if (!Number.isNaN(parsed)) cgpa = parsed;
    }

    const skills = rich.skills?.length ? rich.skills : (rx.Skills || rx.skills || []);
    const tools = rich.tools || [];
    // Skill universe for matching: tools cover the resume body, skills
    // cover the headline section. Combining + lowercasing once here
    // keeps the per-item filter calls below cheap.
    const allSkillsLc = new Set();
    for (const s of skills) allSkillsLc.add(String(s).toLowerCase());
    for (const s of tools) allSkillsLc.add(String(s).toLowerCase());

    const yearsExperience = sumExperienceYears(rich.experience);

    return {
        name,
        email,
        phone,
        college,
        degree,
        cgpa,
        skills,
        tools,
        allSkillsLc,
        yearsExperience,
        topDomain: r.topDomain || '',
        topScore: r.topScore ?? 0,
        scores: r.scores || [],
        domainHits: r.domainHits || [],
    };
}

function sumExperienceYears(experience) {
    if (!Array.isArray(experience) || experience.length === 0) return 0;
    let months = 0;
    for (const e of experience) {
        const start = parseYM(e.startDate);
        if (!start) continue;
        const end = e.currentlyWorking ? new Date() : parseYM(e.endDate);
        if (!end) continue;
        const m = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
        if (m > 0) months += m;
    }
    return Math.round((months / 12) * 10) / 10;
}

function parseYM(s) {
    if (!s) return null;
    const [y, m] = String(s).split('-').map(Number);
    if (!y || !m || m < 1 || m > 12) return null;
    return new Date(y, m - 1, 1);
}

// Returns the score for the active domain when one is selected, else the
// resume's top score across all domains.
export function scoreForDomain(summary, domain) {
    if (!domain) return summary.topScore || 0;
    const match = summary.scores?.find((s) => s.domain === domain);
    return match?.total_score ?? 0;
}

// Counts how many of the requested skills the resume covers. Comparison
// is case-insensitive substring on the user's normalised skill set, so
// "react" matches "react.js" and "ReactJS".
export function countSkillMatches(summary, requested) {
    if (!requested?.length || !summary.allSkillsLc?.size) return 0;
    let n = 0;
    for (const want of requested) {
        const w = want.toLowerCase();
        for (const have of summary.allSkillsLc) {
            if (have.includes(w) || w.includes(have)) {
                n++;
                break;
            }
        }
    }
    return n;
}

// Parses the "Python, FastAPI, Postgres" admin input into a clean array.
export function parseSkillList(raw) {
    if (!raw) return [];
    return raw
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
}

// useBulkFilters takes the raw item list + filter state and returns
// derived rows ready for the table. Memoised so re-renders during a
// large batch don't thrash. Each row is the original item plus the
// `summary` block plus a `displayScore` and `skillMatchCount` so the
// table doesn't recompute on every render.
export function useBulkFilters(items, filters) {
    const requestedSkills = useMemo(() => parseSkillList(filters.skillMatch), [filters.skillMatch]);

    return useMemo(() => {
        const rows = items.map((it, originalIndex) => {
            const summary = summariseItem(it);
            return {
                ...it,
                originalIndex,
                summary,
                displayScore: scoreForDomain(summary, filters.domain),
                skillMatchCount: countSkillMatches(summary, requestedSkills),
            };
        });

        // Filter
        let out = rows.filter((row) => {
            if (row.status !== 'done') return true; // keep queued/running/error visible
            const s = row.summary;
            if (filters.domain) {
                if (!s.scores?.some((x) => x.domain === filters.domain)) return false;
            }
            if (filters.minScore && row.displayScore < Number(filters.minScore)) return false;
            if (filters.top10Pct) {
                const inDomain = filters.domain
                    ? s.scores?.find((x) => x.domain === filters.domain)
                    : s.scores?.find((x) => x.domain === s.topDomain);
                if (!inDomain?.is_top_10_pct) return false;
            }
            if (filters.search) {
                const q = filters.search.toLowerCase();
                const haystack = [row.file?.name, s.name, s.email, s.college].join(' ').toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            if (requestedSkills.length > 0 && row.skillMatchCount === 0) {
                return false;
            }
            return true;
        });

        // Sort. Done rows first (sorted), then in-flight rows (queued/running/error)
        // by their original index so the user keeps a stable view of progress.
        const doneRows = [];
        const otherRows = [];
        for (const row of out) {
            if (row.status === 'done') doneRows.push(row);
            else otherRows.push(row);
        }

        const sorter = sortFns[filters.sort] || sortFns['score-desc'];
        doneRows.sort(sorter);
        otherRows.sort((a, b) => a.originalIndex - b.originalIndex);

        out = [...doneRows, ...otherRows];

        // Top-N: post-filter trim of the *done* portion only. Queued/running
        // rows always stay visible so the admin can watch progress.
        if (filters.topN && Number(filters.topN) > 0) {
            const n = Number(filters.topN);
            const trimmedDone = doneRows.slice(0, n);
            out = [...trimmedDone, ...otherRows];
        }
        return out;
    }, [items, filters, requestedSkills]);
}

const sortFns = {
    'score-desc': (a, b) => (b.displayScore || 0) - (a.displayScore || 0),
    'score-asc': (a, b) => (a.displayScore || 0) - (b.displayScore || 0),
    'skill-match-desc': (a, b) => b.skillMatchCount - a.skillMatchCount || (b.displayScore - a.displayScore),
    'cgpa-desc': (a, b) => (b.summary.cgpa ?? -1) - (a.summary.cgpa ?? -1),
    'years-desc': (a, b) => (b.summary.yearsExperience ?? 0) - (a.summary.yearsExperience ?? 0),
    'name-asc': (a, b) => (a.summary.name || '').localeCompare(b.summary.name || ''),
    'file-asc': (a, b) => (a.file?.name || '').localeCompare(b.file?.name || ''),
};
