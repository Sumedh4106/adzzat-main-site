import { describe, it, expect } from 'vitest';
import {
    summarizeApplicantTest,
    collectTestQuestions,
    testQuestionHeaders,
    testSummaryCells,
    testQuestionCells,
    TEST_SUMMARY_HEADERS,
} from './applicantTestSummary';

const mcq = { id: 'q1', type: 'mcq', prompt: 'Pick one', options: ['A', 'B', 'C'], correctIndex: 1 };
const written = { id: 'q2', type: 'text', prompt: 'Explain your approach in detail' };

const record = {
    questions: [mcq, written],
    answers: { q1: { selectedIndex: 1 }, q2: { text: 'Because of X and Y' } },
    score: { correct: 1, graded: 1, total: 2 },
    submittedAt: '2026-09-01T10:00:00Z',
};

const aiGrade = {
    overallPercent: 72,
    writtenScore: { percent: 65, earned: 2.6, points: 4 },
    ungradedCount: 0,
    gradedAt: '2026-09-01T10:01:00Z',
    results: { q2: { status: 'graded', score: { percent: 65 } } },
};

describe('summarizeApplicantTest', () => {
    it('returns null when the applicant took no test', () => {
        expect(summarizeApplicantTest(null, null)).toBeNull();
        expect(summarizeApplicantTest({}, null)).toBeNull();
        expect(summarizeApplicantTest({ questions: [] }, null)).toBeNull();
    });

    it('rolls up MCQ score, AI percentages and answered counts', () => {
        const s = summarizeApplicantTest(record, aiGrade);
        expect(s).toMatchObject({
            questionCount: 2,
            answeredCount: 2,
            mcqCorrect: 1,
            mcqGraded: 1,
            overallPercent: 72,
            writtenPercent: 65,
            ungradedCount: 0,
            hasWritten: true,
            aiPending: false,
        });
    });

    it('reports aiPending when written answers exist but no grade has landed', () => {
        expect(summarizeApplicantTest(record, null).aiPending).toBe(true);
    });

    it('does not report aiPending when every written question was skipped', () => {
        const skipped = { ...record, answers: { q1: { selectedIndex: 0 }, q2: { text: '   ' } } };
        const s = summarizeApplicantTest(skipped, null);
        expect(s.aiPending).toBe(false);
        expect(s.answeredCount).toBe(1);
    });

    it('leaves MCQ fields null for a written-only test rather than reporting 0/0', () => {
        const s = summarizeApplicantTest(
            { questions: [written], answers: { q2: { text: 'hi' } }, score: { correct: 0, graded: 0, total: 1 } },
            null,
        );
        expect(s.mcqCorrect).toBeNull();
        expect(s.mcqGraded).toBeNull();
    });

    it('treats a missing AI grade as no percentages, not zero percentages', () => {
        const s = summarizeApplicantTest(record, {});
        expect(s.overallPercent).toBeNull();
        expect(s.writtenPercent).toBeNull();
    });

    it('keeps a real zero percent distinct from a missing one', () => {
        const s = summarizeApplicantTest(record, { overallPercent: 0, writtenScore: { percent: 0 } });
        expect(s.overallPercent).toBe(0);
        expect(s.writtenPercent).toBe(0);
    });
});

describe('collectTestQuestions', () => {
    it('unions questions across snapshots in first-seen order, deduped by id', () => {
        const extra = { id: 'q3', type: 'mcq', prompt: 'Added later', options: ['X'], correctIndex: 0 };
        const got = collectTestQuestions([record, { questions: [mcq, extra] }, null]);
        expect(got.map((q) => q.id)).toEqual(['q1', 'q2', 'q3']);
    });

    it('ignores records with no questions and questions with no id', () => {
        expect(collectTestQuestions([null, {}, { questions: [{ prompt: 'no id' }] }])).toEqual([]);
    });
});

describe('testQuestionHeaders', () => {
    it('emits an answer + score column per question', () => {
        expect(testQuestionHeaders([mcq, written])).toEqual([
            'Q1 Answer — Pick one',
            'Q1 Score',
            'Q2 Answer — Explain your approach in detail',
            'Q2 Score',
        ]);
    });

    it('truncates long prompts and collapses whitespace', () => {
        const [header] = testQuestionHeaders([{ id: 'q', prompt: `${'a'.repeat(200)}` }]);
        expect(header.length).toBeLessThanOrEqual('Q1 Answer — '.length + 80);
        expect(header.endsWith('…')).toBe(true);
        expect(testQuestionHeaders([{ id: 'q', prompt: 'a\n  b' }])[0]).toBe('Q1 Answer — a b');
    });
});

describe('testSummaryCells', () => {
    it('emits one empty cell per header when there is no test', () => {
        const cells = testSummaryCells(null);
        expect(cells).toHaveLength(TEST_SUMMARY_HEADERS.length);
        expect(cells.every((c) => c === '')).toBe(true);
    });

    it('emits the roll-up in header order and formats the dates', () => {
        const summary = summarizeApplicantTest(record, aiGrade);
        expect(testSummaryCells(summary, (v) => (v ? `D:${v}` : ''))).toEqual([
            72, 65, 1, 1, 2, 2, 0, 'D:2026-09-01T10:00:00Z', 'D:2026-09-01T10:01:00Z',
        ]);
    });

    it('blanks absent percentages instead of writing 0', () => {
        const cells = testSummaryCells(summarizeApplicantTest(record, null));
        expect(cells[0]).toBe('');
        expect(cells[1]).toBe('');
    });
});

describe('testQuestionCells', () => {
    const questions = collectTestQuestions([record]);

    it('writes the picked option and its correctness, then the answer text and AI percent', () => {
        expect(testQuestionCells(record, aiGrade, questions)).toEqual([
            'B', 'correct', 'Because of X and Y', 65,
        ]);
    });

    it('marks a wrong MCQ pick incorrect', () => {
        const wrong = { ...record, answers: { ...record.answers, q1: { selectedIndex: 2 } } };
        expect(testQuestionCells(wrong, aiGrade, questions)[1]).toBe('incorrect');
    });

    it('leaves the score blank for an unanswered or ungraded MCQ', () => {
        const skipped = { ...record, answers: { q2: { text: 'x' } } };
        expect(testQuestionCells(skipped, null, questions).slice(0, 2)).toEqual(['', '']);
        const ungradable = { ...record, questions: [{ ...mcq, correctIndex: undefined }, written] };
        expect(testQuestionCells(ungradable, null, questions)[1]).toBe('');
    });

    it('marks a written answer the grader failed on as ungraded', () => {
        const failed = { ...aiGrade, results: { q2: { status: 'ungraded', error: 'timeout' } } };
        expect(testQuestionCells(record, failed, questions)[3]).toBe('ungraded');
    });

    it('blanks both cells for a question this applicant was never asked', () => {
        const other = { id: 'q9', type: 'text', prompt: 'Only on a newer snapshot' };
        const union = collectTestQuestions([record, { questions: [other] }]);
        expect(testQuestionCells(record, aiGrade, union)).toEqual([
            'B', 'correct', 'Because of X and Y', 65, '', '',
        ]);
    });
});
