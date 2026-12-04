// parseSkills handles both the current API shape (JSON array) and the legacy
// shape (base64-wrapped string that was base64-encoded JSON, or a plain
// JSON string). This shields the card mapping from a rolling BE/FE deploy
// where the server swap from []byte to json.RawMessage is mid-flight.
export function parseSkills(raw) {
    if (Array.isArray(raw)) return raw;
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

const DEFAULT_LOGO_COLORS = [
    "bg-violet-200 text-violet-700",
    "bg-cyan-200 text-cyan-700",
    "bg-amber-200 text-amber-700",
];

/**
 * normalizeJobType — coerce the BE's job-type string (which arrives in any
 * casing/spacing because the admin form, bulk importer, and afterquery feed
 * each use their own conventions) into the canonical "Full-time" /
 * "Part-time" / "Contract" / etc. forms that the Explore filter checkboxes
 * use. Anything we don't recognise is passed through unmodified so the card
 * still renders, just without filter-matchability for that variant.
 */
export function normalizeJobType(raw) {
    if (!raw) return "";
    const lower = String(raw).trim().toLowerCase().replace(/[\s_]+/g, "-");
    if (lower === "full-time" || lower === "fulltime") return "Full-time";
    if (lower === "part-time" || lower === "parttime") return "Part-time";
    if (lower === "contract" || lower === "contractor") return "Contract";
    if (lower === "freelance") return "Freelance";
    if (lower === "internship" || lower === "intern") return "Internship";
    if (lower === "temporary" || lower === "temp") return "Temporary";
    return String(raw);
}

/**
 * Transforms a public-API job into the shape JobCard expects. Pure function —
 * extracted from Explore.jsx so it can be unit-tested and so the useEffect
 * body stays focused on fetch orchestration.
 *
 * @param {object} j API job row from /api/v1/jobs
 * @param {(company: string) => string | null} [getCompanyLogo] Fallback logo
 *   lookup (hardcoded brand map). Pass undefined to skip the fallback.
 * @returns {object} JobCard-shaped object
 */
export function mapApiJobToCard(j, getCompanyLogo) {
    // Prefer the nested companyRef (single source of truth on the
    // Company entity) over the snapshot columns. Snapshots stay as a
    // fallback so the card keeps rendering for pre-backfill rows.
    const companyName = j.companyRef?.name || j.company || "";
    const companyLogoFromRef = j.companyRef?.logoUrl;
    const fallbackLogo = typeof getCompanyLogo === "function"
        ? getCompanyLogo(companyName)
        : null;
    return {
        id: String(j.id),
        title: j.title,
        company: companyName,
        companySlug: j.companyRef?.slug || "",
        companyVerified: !!j.companyRef?.verified,
        // Canonical Company entity — JobDetailBody prefers .name / .logoUrl
        // here over the snapshot columns when available.
        companyRef: j.companyRef,
        sourceUrl: j.sourceUrl || "",
        isInternal: Boolean(j.isInternal ?? j.is_internal),
        companyLogo: companyLogoFromRef || j.logoUrl || j.logo_url || fallbackLogo,
        // Snapshot logoUrl — kept so detail surfaces that read it directly
        // don't need to walk back to the raw API job.
        logoUrl: j.logoUrl || j.logo_url || "",
        location: j.location || "Remote",
        pay: j.salaryRange || "Competitive",
        hired: "",
        badge: "New",
        logo: [j.title?.[0] || "J", companyName?.[0] || "C", "A"],
        logoColors: DEFAULT_LOGO_COLORS,
        requiredSkills: parseSkills(j.skills),
        type: normalizeJobType(j.jobType) || "Full-time",
        experienceLevel: "Mid",
        // ── Rich fields the detail panel reads. The /explore list endpoint
        // returns these on every row, so carrying them through saves a
        // redundant GET-by-id when a card opens. Without them the panel
        // falls back to the generic "X is hiring for this role" copy.
        description: j.description || "",
        requirements: j.requirements || "",
        skills: j.skills,
        jobType: j.jobType || j.job_type || "",
        salaryRange: j.salaryRange || j.salary_range || "",
        // LLM-precomputed suitability snapshot. Empty {} when unprocessed.
        fitSummary: j.fitSummary ?? j.fit_summary,
    };
}
