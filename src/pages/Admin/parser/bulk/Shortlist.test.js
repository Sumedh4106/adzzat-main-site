import { describe, it, expect } from 'vitest';
import { buildStatusRows, buildShortlistRows, rowsToCsv } from './Shortlist';

describe('buildStatusRows', () => {
    it('emits a header + one row per item with QA fields', () => {
        const items = [
            {
                file: { name: 'a.pdf' },
                status: 'done',
                result: { regex: { Email: 'a@b.c', Phone: '+1', Skills: ['x'] }, durationMs: 10, textLength: 100 },
            },
            { file: { name: 'b.pdf' }, status: 'error', error: 'boom' },
        ];
        const rows = buildStatusRows(items);
        expect(rows[0]).toEqual(['filename', 'status', 'durationMs', 'textLength', 'email', 'phone', 'skillsCount', 'error']);
        expect(rows[1]).toEqual(['a.pdf', 'done', 10, 100, 'a@b.c', '+1', 1, '']);
        // No result → skillsCount derives from `[]`, so it serialises as 0.
        expect(rows[2]).toEqual(['b.pdf', 'error', '', '', '', '', 0, 'boom']);
    });
});

describe('buildShortlistRows', () => {
    it('uses the rich + scoring fields and ranks rows in their input order', () => {
        const rows = [
            {
                file: { name: 'alice.pdf' },
                summary: {
                    name: 'Alice',
                    email: 'alice@x.com',
                    phone: '+1',
                    topDomain: 'coding',
                    topScore: 78.4,
                    scores: [
                        { domain: 'coding', total_score: 78.4 },
                        { domain: 'finance', total_score: 21.0 },
                    ],
                    cgpa: 8.5,
                    college: 'IIT Bombay',
                    degree: 'B.Tech',
                    yearsExperience: 3.2,
                    tools: ['Python', 'FastAPI', 'Postgres', 'Docker'],
                    skills: ['Python'],
                },
                result: { rich: { linkedinUrl: 'https://lk', githubUrl: 'https://gh', portfolioUrl: '' } },
            },
        ];
        const out = buildShortlistRows(rows);
        const header = out[0];
        const row = out[1];
        // Header includes rank + key candidate fields.
        expect(header).toContain('rank');
        expect(header).toContain('topDomain');
        expect(header).toContain('codingScore');
        expect(header).toContain('topSkills');
        // First (and only) row is rank 1 with the right values mapped through.
        expect(row[header.indexOf('rank')]).toBe(1);
        expect(row[header.indexOf('name')]).toBe('Alice');
        expect(row[header.indexOf('topDomain')]).toBe('coding');
        expect(row[header.indexOf('topScore')]).toBe('78.4');
        expect(row[header.indexOf('codingScore')]).toBe('78.4');
        expect(row[header.indexOf('financeScore')]).toBe('21.0');
        expect(row[header.indexOf('cgpa')]).toBe(8.5);
        expect(row[header.indexOf('topSkills')]).toBe('Python; FastAPI; Postgres; Docker');
        expect(row[header.indexOf('linkedinUrl')]).toBe('https://lk');
    });

    it('quotes values that start with a CSV-formula prefix (=, +, -, @, TAB, CR)', () => {
        const evil = [
            ['name'],
            ['=CMD|"/C calc"!A0'],
            ['+evil'],
            ['-evil'],
            ['@evil'],
            ['\tevil'],
            ['safe'],
        ];
        const csv = rowsToCsv(evil);
        const lines = csv.split('\n');
        // Header is unaffected.
        expect(lines[0]).toBe('name');
        // Each formula-prefixed value gets a leading single quote so the
        // spreadsheet renders it as text instead of executing it.
        expect(lines[1]).toContain("'=CMD");
        expect(lines[2]).toBe("'+evil");
        expect(lines[3]).toBe("'-evil");
        expect(lines[4]).toBe("'@evil");
        expect(lines[5]).toBe("'\tevil");
        expect(lines[6]).toBe('safe');
    });

    it('emits empty strings for missing scoring fields when score=true was not used', () => {
        const rows = [
            {
                file: { name: 'b.pdf' },
                summary: {
                    name: 'Bob', email: 'b@x.com', phone: '', topDomain: '', topScore: 0, scores: [],
                    cgpa: null, college: '', degree: '', yearsExperience: 0, tools: [], skills: [],
                },
                result: { rich: {} },
            },
        ];
        const out = buildShortlistRows(rows);
        const header = out[0];
        const row = out[1];
        expect(row[header.indexOf('topDomain')]).toBe('');
        expect(row[header.indexOf('topScore')]).toBe('');
        expect(row[header.indexOf('codingScore')]).toBe('');
    });
});
