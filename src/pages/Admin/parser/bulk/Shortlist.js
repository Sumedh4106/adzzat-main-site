// Shortlist + status CSV builders for the bulk parser triage view.
// Two distinct CSVs:
//   - status: parser QA — filename / status / duration / chars / errors
//   - shortlist: triage — name / email / domain / score / experience / skills
//
// Both share the same escaping helpers below to keep behavior consistent.

// Adversarial PDFs can land arbitrary strings in the parsed name/email/etc
// fields — including ones that start with `=`, `+`, `-`, `@`, or a TAB/CR.
// Excel/Sheets evaluate those as formulas, which an admin pasting the CSV
// into a spreadsheet would unwittingly execute. Prefix a single quote so
// the cell renders as text. OWASP recommends this on every untrusted CSV
// path; we want it specifically because resumes are attacker-controllable.
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function csvEscape(v) {
    if (v == null) return '';
    let s = String(v);
    if (FORMULA_PREFIX.test(s)) s = "'" + s;
    s = s.replace(/"/g, '""');
    return /[",\n\r]/.test(s) ? `"${s}"` : s;
}

// Exported for tests so we can verify formula-injection defence end-to-end
// without mocking out URL.createObjectURL / DOM download plumbing.
export function rowsToCsv(rows) {
    return rows.map((r) => r.map(csvEscape).join(',')).join('\n');
}

export function buildStatusRows(items) {
    const header = ['filename', 'status', 'durationMs', 'textLength', 'email', 'phone', 'skillsCount', 'error'];
    const data = items.map((it) => {
        const r = it.result || {};
        const rx = r.regex || {};
        const rich = r.rich || {};
        const skills = rx.Skills || rx.skills || rich.skills || [];
        return [
            it.file?.name,
            it.status,
            r.durationMs ?? '',
            r.textLength ?? '',
            rx.Email || rx.email || rich.email || '',
            rx.Phone || rx.phone || rich.phone || '',
            Array.isArray(skills) ? skills.length : '',
            it.error || '',
        ];
    });
    return [header, ...data];
}

// Build a triage-oriented CSV from the (already filtered + sorted) rows.
// Picks the rich + scoring fields admins actually want when handing off
// to a hiring manager. Soft-skills/scoring columns will be empty when
// the run was made without `score=true` — that's fine, the columns stay
// so a single CSV schema flows end to end.
export function buildShortlistRows(rows) {
    const header = [
        'rank', 'fileName', 'name', 'email', 'phone',
        'topDomain', 'topScore',
        'codingScore', 'financeScore', 'healthcareScore', 'legalScore', 'mediaScore',
        'cgpa', 'college', 'degree',
        'yearsExperience', 'topSkills',
        'linkedinUrl', 'githubUrl', 'portfolioUrl',
    ];
    const data = rows.map((row, idx) => {
        const s = row.summary || {};
        const r = row.result || {};
        const rich = r.rich || {};
        const byDomain = (d) => s.scores?.find((x) => x.domain === d)?.total_score?.toFixed(1) ?? '';
        const skillsList = (s.tools?.length ? s.tools : s.skills) || [];
        return [
            idx + 1,
            row.file?.name || '',
            s.name,
            s.email,
            s.phone,
            s.topDomain,
            s.topScore ? s.topScore.toFixed(1) : '',
            byDomain('coding'),
            byDomain('finance'),
            byDomain('healthcare'),
            byDomain('legal'),
            byDomain('media'),
            s.cgpa != null ? s.cgpa : '',
            s.college,
            s.degree,
            s.yearsExperience ?? '',
            skillsList.slice(0, 12).join('; '),
            rich.linkedinUrl || '',
            rich.githubUrl || '',
            rich.portfolioUrl || '',
        ];
    });
    return [header, ...data];
}

export function downloadCsv(filename, csvRows) {
    const csv = rowsToCsv(csvRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function timestampSlug() {
    return new Date().toISOString().slice(0, 19).replace(/:/g, '-');
}
