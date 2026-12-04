import { describe, it, expect } from 'vitest';
import { buildApplicantsCsv, decodeJsonField, decodeObjectField, formatApplicantLocation } from './applicantsCsv';

const job = { title: 'Data Analyst', companyRef: { name: 'Adzzat' } };

const testRecord = {
    questions: [
        { id: 'q1', type: 'mcq', prompt: 'Pick one', options: ['A', 'B'], correctIndex: 1 },
        { id: 'q2', type: 'text', prompt: 'Explain' },
    ],
    answers: { q1: { selectedIndex: 1 }, q2: { text: 'Because X' } },
    score: { correct: 1, graded: 1, total: 2 },
    submittedAt: '2026-09-01T10:00:00Z',
};

const aiGrade = {
    overallPercent: 72,
    writtenScore: { percent: 65 },
    ungradedCount: 0,
    gradedAt: '2026-09-01T10:01:00Z',
    results: { q2: { status: 'graded', score: { percent: 65 } } },
};

const baseApp = {
    displayName: 'Ada L',
    email: 'ada@example.com',
    phoneNumber: '+1 555',
    linkedinUrl: 'https://linkedin.com/in/ada',
    status: 'applied',
    appliedAt: '2026-09-01T09:00:00Z',
    userId: 'u1',
    resumeUrl: 'https://r/1',
    workAuth: { country: 'IN', city: 'Pune', state: 'MH' },
};

function parseCsv(csv) {
    return csv.split('\r\n').map((line) => {
        const cells = [];
        let cur = '';
        let quoted = false;
        for (let i = 0; i < line.length; i += 1) {
            const ch = line[i];
            if (quoted) {
                if (ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
                else if (ch === '"') quoted = false;
                else cur += ch;
            } else if (ch === '"') quoted = true;
            else if (ch === ',') { cells.push(cur); cur = ''; }
            else cur += ch;
        }
        cells.push(cur);
        return cells;
    });
}

function cell(csv, rowIndex, header) {
    const rows = parseCsv(csv);
    return rows[rowIndex][rows[0].indexOf(header)];
}

describe('buildApplicantsCsv — assessment columns', () => {
    it('omits every assessment column when no applicant took a test', () => {
        const csv = buildApplicantsCsv([baseApp], job);
        const [header] = parseCsv(csv);
        expect(header.some((h) => h.startsWith('Test ') || h.startsWith('Q1'))).toBe(false);
        expect(header).toContain('Agreement Signed Date');
    });

    it('exports the roll-up and the per-question answers when a test was taken', () => {
        const app = { ...baseApp, testResponses: testRecord, testAiGrade: aiGrade };
        const csv = buildApplicantsCsv([app], job);

        expect(cell(csv, 1, 'Test Overall %')).toBe('72');
        expect(cell(csv, 1, 'Test Written %')).toBe('65');
        expect(cell(csv, 1, 'Test MCQ Correct')).toBe('1');
        expect(cell(csv, 1, 'Test MCQ Graded')).toBe('1');
        expect(cell(csv, 1, 'Test Questions')).toBe('2');
        expect(cell(csv, 1, 'Test Questions Answered')).toBe('2');
        expect(cell(csv, 1, 'Test Ungraded Answers')).toBe('0');
        expect(cell(csv, 1, 'Test Submitted At')).toBe('2026-09-01T10:00:00.000Z');
        expect(cell(csv, 1, 'Test Graded At')).toBe('2026-09-01T10:01:00.000Z');

        expect(cell(csv, 1, 'Q1 Answer — Pick one')).toBe('B');
        expect(cell(csv, 1, 'Q1 Score')).toBe('correct');
        expect(cell(csv, 1, 'Q2 Answer — Explain')).toBe('Because X');
        expect(cell(csv, 1, 'Q2 Score')).toBe('65');
    });

    it('decodes a base64-encoded JSONB snapshot the same as a plain object', () => {
        const encoded = {
            ...baseApp,
            testResponses: btoa(JSON.stringify(testRecord)),
            testAiGrade: btoa(JSON.stringify(aiGrade)),
        };
        expect(cell(buildApplicantsCsv([encoded], job), 1, 'Test Overall %')).toBe('72');
    });

    it('leaves assessment cells blank for an applicant who took no test, while others have one', () => {
        const withTest = { ...baseApp, userId: 'u1', testResponses: testRecord, testAiGrade: aiGrade };
        const without = { ...baseApp, userId: 'u2', displayName: 'Grace H' };
        const csv = buildApplicantsCsv([withTest, without], job);

        expect(cell(csv, 2, 'Test Overall %')).toBe('');
        expect(cell(csv, 2, 'Test Questions')).toBe('');
        expect(cell(csv, 2, 'Q1 Answer — Pick one')).toBe('');
        // Every row must still have the same cell count as the header.
        const rows = parseCsv(csv);
        expect(rows[1]).toHaveLength(rows[0].length);
        expect(rows[2]).toHaveLength(rows[0].length);
    });

    it('keeps the identity columns intact alongside the new ones', () => {
        const app = { ...baseApp, testResponses: testRecord, testAiGrade: aiGrade };
        const csv = buildApplicantsCsv([app], job);
        expect(cell(csv, 1, 'Applicant Name')).toBe('Ada L');
        expect(cell(csv, 1, 'Email')).toBe('ada@example.com');
        expect(cell(csv, 1, 'Location')).toBe('Pune, MH, IN');
        expect(cell(csv, 1, 'Company')).toBe('Adzzat');
    });

    it('neutralises a formula-injection answer instead of exporting it live', () => {
        const evil = {
            ...baseApp,
            testResponses: { ...testRecord, answers: { ...testRecord.answers, q2: { text: '=cmd|calc' } } },
            testAiGrade: aiGrade,
        };
        expect(cell(buildApplicantsCsv([evil], job), 1, 'Q2 Answer — Explain')).toBe("'=cmd|calc");
    });

    it('quotes an answer containing commas, quotes and newlines', () => {
        const messy = {
            ...baseApp,
            testResponses: { ...testRecord, answers: { ...testRecord.answers, q2: { text: 'a, "b"\nc' } } },
            testAiGrade: aiGrade,
        };
        expect(cell(buildApplicantsCsv([messy], job), 1, 'Q2 Answer — Explain')).toBe('a, "b"\nc');
    });
});

describe('decode helpers', () => {
    it('decodeObjectField rejects a non-object fallback that decodeJsonField passes through', () => {
        expect(decodeJsonField('not json')).toBe('not json');
        expect(decodeObjectField('not json')).toBeNull();
        expect(decodeObjectField(null)).toBeNull();
        expect(decodeObjectField({ a: 1 })).toEqual({ a: 1 });
    });

    it('formatApplicantLocation falls back to the work-from country then a dash', () => {
        expect(formatApplicantLocation({ workAuth: { workFromCountry: 'DE' } })).toBe('DE');
        expect(formatApplicantLocation({})).toBe('—');
    });
});
