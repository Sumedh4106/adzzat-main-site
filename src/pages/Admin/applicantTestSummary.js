// Pure (no-JSX) helpers that turn a job application's assessment
// snapshot into the roll-up an admin can read at a glance, and into
// CSV columns. Kept out of AdminJobs.jsx so the logic is unit-testable
// without mounting the page (same split rationale as exportColumns.js).
//
// IMPORTANT (see store/job_test_config.go ScoreTestSubmission): the
// assessment score is an UNPROCTORED, INFORMATIONAL-ONLY signal. These
// helpers exist to DISPLAY and EXPORT it. Nothing here may be wired
// into sorting, filtering, or auto-rejection of applicants — doing so
// requires re-reviewing the schema first (versioning, adverse-impact
// analysis, applicant disclosure).

/** Max characters of a question prompt kept in a CSV header cell. */
const PROMPT_HEADER_MAX = 80;

/**
 * @typedef {{ id?: string, type?: string, prompt?: string, options?: string[], correctIndex?: number }} TestQuestion
 * @typedef {{ questions?: TestQuestion[], answers?: Record<string, any>, score?: { correct?: number, graded?: number, total?: number }, submittedAt?: string }} TestRecord
 * @typedef {{ overallPercent?: number, writtenScore?: { percent?: number }, ungradedCount?: number, gradedAt?: string, results?: Record<string, any> }} TestAiGrade
 */

/** True when the applicant supplied a non-empty answer to `q`. */
function isAnswered(q, answer) {
    if (!answer) return false;
    if (q?.type === 'mcq') return Number.isInteger(answer.selectedIndex);
    return String(answer.text || '').trim().length > 0;
}

/**
 * Roll a test snapshot + its latest AI grade into the small set of
 * numbers the applicants table and CSV both need. Returns null when the
 * applicant took no test, so callers can render a plain dash.
 *
 * @param {TestRecord|null|undefined} record
 * @param {TestAiGrade|null|undefined} aiGrade
 * @returns {null | {
 *   questionCount: number, answeredCount: number,
 *   mcqCorrect: number|null, mcqGraded: number|null,
 *   overallPercent: number|null, writtenPercent: number|null,
 *   ungradedCount: number, hasWritten: boolean, aiPending: boolean,
 *   submittedAt: string, gradedAt: string,
 * }}
 */
export function summarizeApplicantTest(record, aiGrade) {
    const questions = Array.isArray(record?.questions) ? record.questions : [];
    if (questions.length === 0) return null;

    const answers = record?.answers && typeof record.answers === 'object' ? record.answers : {};
    const grade = aiGrade && typeof aiGrade === 'object' ? aiGrade : null;

    const answeredCount = questions.filter((q) => isAnswered(q, answers[q?.id])).length;
    const hasWritten = questions.some((q) => q?.type === 'text');
    // "Written answered" drives aiPending: a test whose written questions
    // were all skipped will never be graded, so it must not sit on
    // "Pending" forever.
    const writtenAnswered = questions.some((q) => q?.type === 'text' && isAnswered(q, answers[q?.id]));

    // graded === 0 means "this test had no auto-gradable MCQs" — report
    // that as null so a written-only test never renders as "0/0 correct".
    const score = record?.score && typeof record.score === 'object' ? record.score : null;
    const mcqGraded = Number.isFinite(score?.graded) && score.graded > 0 ? score.graded : null;
    const mcqCorrect = mcqGraded === null ? null : (Number.isFinite(score?.correct) ? score.correct : 0);

    return {
        questionCount: questions.length,
        answeredCount,
        mcqCorrect,
        mcqGraded,
        overallPercent: Number.isFinite(grade?.overallPercent) ? grade.overallPercent : null,
        writtenPercent: Number.isFinite(grade?.writtenScore?.percent) ? grade.writtenScore.percent : null,
        ungradedCount: Number.isFinite(grade?.ungradedCount) ? grade.ungradedCount : 0,
        hasWritten,
        aiPending: !grade && writtenAnswered,
        submittedAt: record?.submittedAt || '',
        gradedAt: grade?.gradedAt || '',
    };
}

/**
 * The union of questions across every exported applicant's snapshot, in
 * first-seen order. Snapshots are per-application (an admin editing the
 * job mid-flight does not rewrite history), so different applicants can
 * legitimately carry different question sets — the CSV needs one stable
 * column per distinct question rather than positional guesswork.
 *
 * @param {Array<TestRecord|null|undefined>} records
 * @returns {TestQuestion[]}
 */
export function collectTestQuestions(records) {
    const seen = new Set();
    const out = [];
    for (const record of records || []) {
        const questions = Array.isArray(record?.questions) ? record.questions : [];
        for (const q of questions) {
            const id = q?.id;
            if (!id || seen.has(id)) continue;
            seen.add(id);
            out.push(q);
        }
    }
    return out;
}

/** Roll-up CSV headers, always emitted when any applicant took a test. */
export const TEST_SUMMARY_HEADERS = [
    'Test Overall %',
    'Test Written %',
    'Test MCQ Correct',
    'Test MCQ Graded',
    'Test Questions',
    'Test Questions Answered',
    'Test Ungraded Answers',
    'Test Submitted At',
    'Test Graded At',
];

function truncatePrompt(prompt) {
    const text = String(prompt || '').replace(/\s+/g, ' ').trim();
    if (text.length <= PROMPT_HEADER_MAX) return text;
    return `${text.slice(0, PROMPT_HEADER_MAX - 1)}…`;
}

/**
 * Two columns per question — the answer, then how it scored — so a
 * recruiter can read the actual submission in the export, not just the
 * roll-up.
 *
 * @param {TestQuestion[]} questions
 * @returns {string[]}
 */
export function testQuestionHeaders(questions) {
    const headers = [];
    (questions || []).forEach((q, i) => {
        const label = truncatePrompt(q?.prompt) || `Question ${i + 1}`;
        headers.push(`Q${i + 1} Answer — ${label}`);
        headers.push(`Q${i + 1} Score`);
    });
    return headers;
}

/**
 * The roll-up cells for one applicant. Empty strings (not zeros) when
 * the applicant took no test, so a blank cell never reads as "scored 0".
 *
 * @param {ReturnType<typeof summarizeApplicantTest>} summary
 * @param {(value: string) => string} formatDate
 * @returns {Array<string|number>}
 */
export function testSummaryCells(summary, formatDate = (v) => v || '') {
    if (!summary) return TEST_SUMMARY_HEADERS.map(() => '');
    return [
        summary.overallPercent ?? '',
        summary.writtenPercent ?? '',
        summary.mcqCorrect ?? '',
        summary.mcqGraded ?? '',
        summary.questionCount,
        summary.answeredCount,
        summary.ungradedCount,
        formatDate(summary.submittedAt),
        formatDate(summary.gradedAt),
    ];
}

/**
 * The per-question cells for one applicant, aligned to `questions`.
 * A question the applicant was never asked (a different snapshot) and
 * one they skipped both yield empty answer cells — the roll-up's
 * "Questions Answered" column is what distinguishes them.
 *
 * @param {TestRecord|null|undefined} record
 * @param {TestAiGrade|null|undefined} aiGrade
 * @param {TestQuestion[]} questions
 * @returns {Array<string|number>}
 */
export function testQuestionCells(record, aiGrade, questions) {
    const answers = record?.answers && typeof record.answers === 'object' ? record.answers : {};
    const results = aiGrade?.results && typeof aiGrade.results === 'object' ? aiGrade.results : {};
    // Options and the answer key are read from the applicant's OWN
    // snapshot, never from the union question — the snapshot is what
    // they were graded against, and a later admin edit must not
    // retroactively change how an old submission reads.
    const asked = new Map((Array.isArray(record?.questions) ? record.questions : [])
        .filter((q) => q?.id)
        .map((q) => [q.id, q]));

    const cells = [];
    for (const column of questions || []) {
        const id = column?.id;
        const q = asked.get(id);
        if (!q) {
            cells.push('', '');
            continue;
        }
        const answer = answers[id];
        if (q.type === 'mcq') {
            const idx = answer?.selectedIndex;
            const picked = Number.isInteger(idx) ? q.options?.[idx] : undefined;
            cells.push(picked ?? '');
            if (!Number.isInteger(q.correctIndex) || !Number.isInteger(idx)) {
                cells.push('');
            } else {
                cells.push(idx === q.correctIndex ? 'correct' : 'incorrect');
            }
            continue;
        }
        cells.push(String(answer?.text || ''));
        const entry = results[id];
        if (!entry) cells.push('');
        else if (entry.status === 'ungraded') cells.push('ungraded');
        else cells.push(Number.isFinite(entry?.score?.percent) ? entry.score.percent : '');
    }
    return cells;
}
