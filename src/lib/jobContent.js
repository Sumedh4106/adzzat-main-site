/**
 * jobContent — pure parsers + heuristics that turn the free-text
 * `description` and `requirements` fields returned by the BE into the
 * structured pieces the Job Detail panel renders. Every function is:
 *
 *   - Pure (no side effects, no I/O)
 *   - Returns a sane fallback ('' or [] or generic bullet) when the
 *     input doesn't follow the expected shape — never throws
 *   - Cheap enough to call on every render (memoise per job.id at the
 *     consumer for safety; parsers are O(n) over short strings)
 *
 * The parsers find soft-structured sections by matching common headings
 * (case-insensitive, with/without trailing colon, on their own line).
 * When a heading is absent or the body is mangled, callers must check
 * the result length and fall back to templated copy.
 */

const MAX_BULLETS = 8;
const MAX_BULLET_CHARS = 280;
const MAX_OVERVIEW_CHARS = 4000;
const SECTION_BREAK = /\n\s*\n/;

// Aliases per logical section. Lowercased and matched anchored to a line
// (with optional markdown ## / ** wrappers and an optional trailing colon).
const ALIASES = {
    responsibilities: [
        'responsibilities',
        'key responsibilities',
        'key duties',
        'duties',
        "what you'll do",
        'what you will do',
        'day-to-day',
        'role',
        'the role',
    ],
    whyApply: [
        'why apply',
        'why join',
        'why join us',
        'what you get',
        'perks',
        'perks & benefits',
        'benefits',
        'what we offer',
    ],
    required: [
        'required qualifications',
        'requirements',
        'must have',
        'must-have',
        'qualifications',
        'minimum qualifications',
    ],
    preferred: [
        'preferred qualifications',
        'preferred',
        'nice to have',
        'nice-to-have',
        'bonus',
        'plus',
        'preferred skills',
        'good to have',
    ],
};

const ALL_HEADINGS = Object.values(ALIASES).flat();

// Regex pattern for matching a heading line. The heading is on its own
// line, optionally wrapped in markdown bold/italic, optionally with
// trailing punctuation. Used both for finding a section and for finding
// the next-heading boundary that ends it.
function headingRegex(aliases) {
    const escaped = aliases.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    return new RegExp(`^\\s*(?:#{1,6}\\s*)?(?:\\*\\*)?\\s*(?:${escaped})\\s*[:：]?\\s*(?:\\*\\*)?\\s*$`, 'im');
}

const ANY_HEADING_LINE = new RegExp(
    `^\\s*(?:#{1,6}\\s*)?(?:\\*\\*)?\\s*(?:${ALL_HEADINGS
        .map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('|')})\\s*[:：]?\\s*(?:\\*\\*)?\\s*$`,
    'im',
);

/**
 * stripContamination — normalise messy upstream text. Strips HTML tags,
 * collapses whitespace, normalises smart quotes. Idempotent.
 */
export function stripContamination(input) {
    if (input == null) return '';
    return String(input)
        .replace(/<[^>]+>/g, ' ') // tags
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/[‘’`´]/g, "'") // smart single quotes
        .replace(/[“”]/g, '"') // smart double quotes
        .replace(/\u00a0/g, ' ') // nbsp
        .replace(/[ \t]+/g, ' ')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n[ \t]+/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

/**
 * parseListItems — split a block of free text into bullet items.
 * Strips bullet markers (-, *, •, ·), numbered prefixes (1., 2)),
 * trims whitespace, drops empties, dedupes, caps at MAX_BULLETS, and
 * truncates over-long items.
 */
export function parseListItems(block) {
    if (!block) return [];
    const cleaned = stripContamination(block);
    const lines = cleaned
        .split(/\n+/)
        .map((l) => l.replace(/^\s*[-*•·–—]\s+/, '')) // bullet markers
        .map((l) => l.replace(/^\s*\d+[.)]\s+/, '')) // numbered prefixes
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

    const seen = new Set();
    const out = [];
    for (const line of lines) {
        const truncated = line.length > MAX_BULLET_CHARS ? line.slice(0, MAX_BULLET_CHARS - 1).trimEnd() + '…' : line;
        const key = truncated.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(truncated);
        if (out.length >= MAX_BULLETS) break;
    }
    return out;
}

/**
 * extractSection — find the body of a section whose heading matches any
 * of the provided aliases. The body runs from the line after the
 * heading until the next recognised heading or a blank-line gap.
 */
function extractSection(text, aliases) {
    if (!text) return '';
    const cleaned = stripContamination(text);
    const headingRe = headingRegex(aliases);
    const headingMatch = headingRe.exec(cleaned);
    if (!headingMatch) return '';

    const headingEnd = headingMatch.index + headingMatch[0].length;
    const after = cleaned.slice(headingEnd).replace(/^\n+/, '');

    // The body ends at the next recognised heading or a blank-line gap.
    const nextHeadingMatch = ANY_HEADING_LINE.exec(after);
    let body = after;
    if (nextHeadingMatch) {
        body = after.slice(0, nextHeadingMatch.index);
    }
    // Stop at the first blank-line gap inside the body — most descriptions
    // separate sections that way even without explicit headings.
    const blankBreak = body.match(SECTION_BREAK);
    if (blankBreak && blankBreak.index !== undefined) {
        body = body.slice(0, blankBreak.index);
    }
    return body.trim();
}

export function extractResponsibilities(text) {
    return parseListItems(extractSection(text, ALIASES.responsibilities));
}

export function extractWhyApply(text) {
    return parseListItems(extractSection(text, ALIASES.whyApply));
}

export function extractRequiredQualifications(text) {
    return parseListItems(extractSection(text, ALIASES.required));
}

export function extractPreferredQualifications(text) {
    return parseListItems(extractSection(text, ALIASES.preferred));
}

// A short capitalised colon-terminated line that acts as a sub-heading
// (e.g. "What this is:", "About:", "Overview:"). Used by extractRoleOverview
// to skip past introductory labels and capture the prose that follows.
function isLeadingSubHeading(line) {
    const trimmed = line.trim();
    if (!trimmed) return false;
    if (trimmed.length > 80) return false;
    // Bullets are content, not a sub-heading.
    if (/^[-*•·–—]\s+/.test(trimmed)) return false;
    if (/^\d+[.)]\s+/.test(trimmed)) return false;
    // Must end with a colon (Latin or fullwidth) and have no sentence-ending punctuation.
    if (/[.!?]\s*$/.test(trimmed)) return false;
    return /[:：]\s*$/.test(trimmed);
}

/**
 * extractRoleOverview — the descriptive prose at the top of a description,
 * skipping leading markdown headings and "What this is:" / "About:" style
 * sub-heading labels. Accumulates across paragraph breaks so multi-paragraph
 * intros render in full, stopping only when a recognised section heading
 * from ALIASES (Responsibilities, Why Apply, etc.) is reached — those have
 * their own dedicated rendering elsewhere. Capped at MAX_OVERVIEW_CHARS.
 */
export function extractRoleOverview(text) {
    if (!text) return '';
    const cleaned = stripContamination(text);
    const lines = cleaned.split('\n');

    let i = 0;
    // Skip leading blanks, markdown headings, and "What X is:" style sub-headings
    // so we land on the actual prose.
    while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) { i++; continue; }
        if (/^#{1,6}\s+/.test(line)) { i++; continue; }
        if (isLeadingSubHeading(line)) { i++; continue; }
        break;
    }

    // Accumulate lines (preserving blank-line paragraph breaks) until we hit
    // a recognised ALIASES section heading.
    const out = [];
    let lastWasBlank = false;
    for (; i < lines.length; i++) {
        const line = lines[i];
        if (ANY_HEADING_LINE.test(line)) break;
        if (!line.trim()) {
            if (out.length > 0 && !lastWasBlank) {
                out.push('');
                lastWasBlank = true;
            }
            continue;
        }
        out.push(line.trim());
        lastWasBlank = false;
    }

    let overview = out.join('\n').replace(/[ \t]+/g, ' ').trim();
    if (overview.length > MAX_OVERVIEW_CHARS) {
        overview = overview.slice(0, MAX_OVERVIEW_CHARS - 1).trimEnd() + '…';
    }
    return overview;
}

// ---------------------------------------------------------------
// Fit-bullet heuristic
// ---------------------------------------------------------------

const GENERIC_IDEAL = [
    'Comfortable working remotely with structured async cadence',
    'Bring measurable expertise to the role',
];
const GENERIC_NOT_IDEAL = [
    'Need heavy hand-holding or daily standups',
    'Looking for a strict 9-to-5 schedule',
];

/**
 * deriveFitBullets — runs cheap heuristics over a job + (optional) user
 * profile to produce { idealFor: string[], notIdealFor: string[] }.
 * Always returns at least one bullet on each side.
 */
export function deriveFitBullets({
    jobSkills = [],
    userSkills = [],
    location = '',
    jobType = '',
    salaryRange = '',
    requirementsText = '',
    userLocation = '',
    userYearsExperience = 0,
} = {}) {
    const idealFor = [];
    const notIdealFor = [];

    const norm = (s) => String(s || '').trim().toLowerCase();
    const userSkillSet = new Set(userSkills.map(norm).filter(Boolean));
    const jobSkillNorm = jobSkills.map(norm).filter(Boolean);

    // --- Skills overlap ---
    if (jobSkillNorm.length > 0 && userSkillSet.size > 0) {
        const matched = jobSkillNorm.filter((s) => userSkillSet.has(s));
        const overlapPct = matched.length / jobSkillNorm.length;
        if (overlapPct >= 0.6) {
            const top = matched.slice(0, 2).map(titleCase).join(' & ');
            idealFor.push(`Strong skill alignment with ${top}`);
        } else if (overlapPct <= 0.2 && jobSkillNorm.length >= 3) {
            notIdealFor.push('Limited overlap with the listed skills');
        }
    }

    // --- Location ---
    const reqLower = norm(requirementsText);
    const locLower = norm(location);
    const userLocLower = norm(userLocation);
    const onSiteSignal = /(on[\s-]?site|in[\s-]?office|hybrid|must work from|relocate)/i;
    const onSite = onSiteSignal.test(reqLower) || onSiteSignal.test(locLower);

    if (locLower.includes('remote') || locLower === 'worldwide' || jobType?.toLowerCase().includes('remote')) {
        idealFor.push('Open to remote work');
    } else if (onSite && userLocLower && !sameRegion(locLower, userLocLower)) {
        notIdealFor.push('Would need to relocate or commute on-site');
    }

    // --- Job type ---
    const jt = norm(jobType);
    if (jt === 'part-time' || jt === 'contract' || jt === 'freelance') {
        idealFor.push('Looking for part-time / flexible / contract work');
    }
    if (jt === 'contract' || jt === 'freelance') {
        notIdealFor.push('Prefer permanent / salaried roles');
    }

    // --- Years of experience requirement ---
    const yoeMatch = /(\d+)\s*\+?\s*(?:years?|yrs?)/i.exec(reqLower);
    if (yoeMatch) {
        const required = parseInt(yoeMatch[1], 10);
        if (required >= 5 && userYearsExperience > 0 && userYearsExperience < required) {
            notIdealFor.push(`Have less than ${required}+ years in this domain`);
        } else if (required >= 5) {
            idealFor.push(`${required}+ years of senior-level work matters here`);
        }
    }

    // --- Salary signal ---
    const senior = /\$1[5-9]\d|\$2\d\d|\$3\d\d|\$\d{3}/i.test(salaryRange);
    if (senior) {
        idealFor.push('Comfortable with senior / specialist expectations');
    }
    if (/\$1\d\b|\$2[0-5]\b/i.test(salaryRange)) {
        notIdealFor.push('Pay range is on the entry-level side');
    }

    // --- Cap + fall back to generic ---
    while (idealFor.length === 0) {
        idealFor.push(GENERIC_IDEAL[idealFor.length] || GENERIC_IDEAL[0]);
        if (idealFor.length >= 1) break;
    }
    while (notIdealFor.length === 0) {
        notIdealFor.push(GENERIC_NOT_IDEAL[notIdealFor.length] || GENERIC_NOT_IDEAL[0]);
        if (notIdealFor.length >= 1) break;
    }

    return {
        idealFor: idealFor.slice(0, 4),
        notIdealFor: notIdealFor.slice(0, 4),
    };
}

function titleCase(s) {
    if (!s) return s;
    // Acronyms (≤ 4 chars all-letters) → uppercase. Others → first-letter caps.
    if (s.length <= 4 && /^[a-z]+$/i.test(s)) return s.toUpperCase();
    return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function sameRegion(a, b) {
    if (!a || !b) return false;
    // Cheap region-token overlap: split on common separators and compare.
    const tokens = (s) => new Set(String(s).split(/[\s,;/()-]+/).filter((t) => t.length > 2));
    const A = tokens(a), B = tokens(b);
    for (const t of A) {
        if (B.has(t)) return true;
    }
    return false;
}
