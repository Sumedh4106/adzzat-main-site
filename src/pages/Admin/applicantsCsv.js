// Pure (no-JSX) applicant-row formatting and the per-job applicants CSV
// builder. Split out of AdminJobs.jsx — which is a component file and so
// can only export components under React Fast Refresh — so the export
// shape can be pinned by unit tests. Same rationale as exportColumns.js.

import {
    summarizeApplicantTest,
    collectTestQuestions,
    testQuestionHeaders,
    testSummaryCells,
    testQuestionCells,
    TEST_SUMMARY_HEADERS,
} from './applicantTestSummary';

/* ── Helper: decode base64 JSONB from backend ── */
export function decodeJsonField(value) {
    if (!value) return null;
    // Already an object (parsed by axios)
    if (typeof value === 'object' && !Array.isArray(value)) return value;
    const str = typeof value === 'string' ? value : '';
    if (!str) return null;
    // Try direct JSON parse first
    try { return JSON.parse(str); } catch { /* not raw JSON */ }
    // Try base64 decode
    try { return JSON.parse(atob(str)); } catch { /* not base64 JSON */ }
    return str; // return raw string as fallback
}

/**
 * decodeJsonField falls back to the raw string when a field is neither
 * JSON nor base64-JSON. Callers that need a plain object (test snapshot,
 * AI grade) use this so a stray string can never be read as a record.
 */
export function decodeObjectField(value) {
    const decoded = decodeJsonField(value);
    return decoded && typeof decoded === 'object' && !Array.isArray(decoded) ? decoded : null;
}

export function getApplicantWorkAuth(app) {
    const workAuth = decodeJsonField(app?.workAuth);
    return workAuth && typeof workAuth === 'object' ? workAuth : null;
}

export function formatApplicantLocation(app) {
    const workAuth = getApplicantWorkAuth(app);
    const location = [workAuth?.city, workAuth?.state, workAuth?.country]
        .map((part) => String(part || '').trim())
        .filter(Boolean)
        .join(', ');
    if (location) return location;
    return workAuth?.workFromCountry || '—';
}

function formatCsvDate(value) {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

function formatCsvLocation(app) {
    const location = formatApplicantLocation(app);
    return location === '—' ? '' : location;
}

function escapeCsvCell(value) {
    if (value == null) return '';
    let text = String(value);
    if (/^\s*[=+\-@]/.test(text)) {
        text = `'${text}`;
    }
    const escaped = text.replace(/"/g, '""');
    return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
}

export function buildApplicantsCsv(applicants, job) {
    // Assessment columns are appended only when at least one exported
    // applicant actually took a test, so exports for jobs without one
    // are byte-identical to before.
    const testRecords = applicants.map((app) => decodeObjectField(app.testResponses));
    const testGrades = applicants.map((app) => decodeObjectField(app.testAiGrade));
    const testQuestions = collectTestQuestions(testRecords);
    const hasTest = testQuestions.length > 0;

    const header = [
        'Job Title',
        'Company',
        'Applicant Name',
        'Email',
        'Phone',
        'LinkedIn URL',
        'Location',
        'Status',
        'Applied At',
        'User ID',
        'Resume URL',
        'Country',
        'City',
        'State',
        'Work From Country',
        'Start Availability',
        'Timezone',
        'Hours Per Week',
        'Agreement Signed By',
        'Agreement Signed Date',
        ...(hasTest ? [...TEST_SUMMARY_HEADERS, ...testQuestionHeaders(testQuestions)] : []),
    ];
    const rows = applicants.map((app, i) => {
        const workAuth = getApplicantWorkAuth(app);
        const availability = decodeJsonField(app.availability);
        const agreement = decodeJsonField(app.agreementAcceptance);
        return [
            job?.title,
            job?.companyRef?.name || job?.company,
            app.displayName,
            app.email,
            app.phoneNumber,
            app.linkedinUrl,
            formatCsvLocation(app),
            app.status || 'applied',
            formatCsvDate(app.appliedAt),
            app.userId,
            app.resumeUrl,
            workAuth?.country,
            workAuth?.city,
            workAuth?.state,
            workAuth?.workFromCountry,
            availability && typeof availability === 'object' ? availability.startAvailability : '',
            availability && typeof availability === 'object' ? availability.timezone : '',
            availability && typeof availability === 'object' ? availability.hoursPerWeek : '',
            agreement && typeof agreement === 'object' ? agreement.signatureName : '',
            agreement && typeof agreement === 'object' ? agreement.signatureDate : '',
            ...(hasTest
                ? [
                    ...testSummaryCells(summarizeApplicantTest(testRecords[i], testGrades[i]), formatCsvDate),
                    ...testQuestionCells(testRecords[i], testGrades[i], testQuestions),
                ]
                : []),
        ];
    });
    return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
