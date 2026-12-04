import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useBulkFilters, summariseItem, scoreForDomain, countSkillMatches, parseSkillList } from './useBulkFilters';

function file(name) {
    return { name };
}

function buildItem({ name, status = 'done', email = '', skills = [], tools = [], scores = [], topDomain = '', topScore = 0, cgpa = null, college = '', degree = '', experience = [] }) {
    return {
        file: file(name),
        status,
        result: status === 'done' ? {
            rich: {
                name: name.replace('.pdf', ''),
                email,
                skills,
                tools,
                experience,
                education: cgpa != null || college || degree ? [{ college, degree, cgpa: cgpa != null ? String(cgpa) : '' }] : [],
            },
            topDomain,
            topScore,
            scores,
        } : null,
    };
}

describe('summariseItem', () => {
    it('falls back to regex fields when rich is absent', () => {
        const it = { file: file('a.pdf'), status: 'done', result: { regex: { Name: 'A', Email: 'a@b.c', Skills: ['Python'] } } };
        const s = summariseItem(it);
        expect(s.name).toBe('A');
        expect(s.email).toBe('a@b.c');
        expect(s.skills).toEqual(['Python']);
    });

    it('combines rich.skills + rich.tools into a lowercase set for matching', () => {
        const it = buildItem({ name: 'a.pdf', skills: ['Python'], tools: ['FastAPI', 'python'] });
        const s = summariseItem(it);
        expect(s.allSkillsLc.has('python')).toBe(true);
        expect(s.allSkillsLc.has('fastapi')).toBe(true);
        // Set dedupes case-insensitively.
        expect(s.allSkillsLc.size).toBe(2);
    });

    it('parses CGPA from a "8.5/10" string when regex did not find it', () => {
        const it = buildItem({ name: 'a.pdf', cgpa: '8.5/10', college: 'X', degree: 'B.Tech' });
        const s = summariseItem(it);
        expect(s.cgpa).toBeCloseTo(8.5, 1);
    });

    it('sums experience years across roles', () => {
        const it = buildItem({
            name: 'a.pdf',
            experience: [
                { startDate: '2020-01', endDate: '2022-01' }, // 24 months
                { startDate: '2022-06', endDate: '2024-06' }, // 24 months
            ],
        });
        const s = summariseItem(it);
        expect(s.yearsExperience).toBeCloseTo(4.0, 1);
    });
});

describe('scoreForDomain', () => {
    it('returns the resume top score when no domain is selected', () => {
        const summary = { topScore: 72, scores: [{ domain: 'coding', total_score: 72 }] };
        expect(scoreForDomain(summary, '')).toBe(72);
    });
    it('returns the per-domain score when domain is selected', () => {
        const summary = { topScore: 80, scores: [{ domain: 'coding', total_score: 80 }, { domain: 'finance', total_score: 30 }] };
        expect(scoreForDomain(summary, 'finance')).toBe(30);
    });
    it('returns 0 when the active domain has no score', () => {
        const summary = { topScore: 80, scores: [{ domain: 'coding', total_score: 80 }] };
        expect(scoreForDomain(summary, 'legal')).toBe(0);
    });
});

describe('countSkillMatches', () => {
    it('counts case-insensitive substring matches', () => {
        const summary = { allSkillsLc: new Set(['python', 'react.js', 'postgres']) };
        expect(countSkillMatches(summary, ['python', 'React', 'mongo'])).toBe(2);
    });
    it('returns 0 when no requested skills', () => {
        expect(countSkillMatches({ allSkillsLc: new Set(['x']) }, [])).toBe(0);
    });
});

describe('parseSkillList', () => {
    it('splits and trims', () => {
        expect(parseSkillList('Python, FastAPI ,  Postgres')).toEqual(['Python', 'FastAPI', 'Postgres']);
    });
    it('drops empties', () => {
        expect(parseSkillList(',, ,a, ,b')).toEqual(['a', 'b']);
    });
});

describe('useBulkFilters', () => {
    const items = [
        buildItem({ name: 'alice.pdf', email: 'alice@x.com', skills: ['Python', 'Django'], topDomain: 'coding', topScore: 80, scores: [{ domain: 'coding', total_score: 80, is_top_10_pct: true }, { domain: 'finance', total_score: 20 }] }),
        buildItem({ name: 'bob.pdf', email: 'bob@x.com', skills: ['Excel'], topDomain: 'finance', topScore: 65, scores: [{ domain: 'finance', total_score: 65 }, { domain: 'coding', total_score: 25 }] }),
        buildItem({ name: 'carol.pdf', email: 'carol@x.com', skills: ['Photoshop'], topDomain: 'media', topScore: 40, scores: [{ domain: 'media', total_score: 40 }] }),
        buildItem({ name: 'in-progress.pdf', status: 'running' }),
    ];

    function run(filters) {
        const { result } = renderHook(() => useBulkFilters(items, filters));
        return result.current;
    }

    it('sorts done rows by score-desc by default and keeps in-flight rows last', () => {
        const out = run({ domain: '', minScore: '', topN: '', top10Pct: false, search: '', skillMatch: '', sort: 'score-desc' });
        const order = out.map((r) => r.file.name);
        expect(order.slice(0, 3)).toEqual(['alice.pdf', 'bob.pdf', 'carol.pdf']);
        expect(order[3]).toBe('in-progress.pdf');
    });

    it('filters by domain — only candidates with that domain in scores', () => {
        const out = run({ domain: 'finance', minScore: '', topN: '', top10Pct: false, search: '', skillMatch: '', sort: 'score-desc' });
        const doneOnly = out.filter((r) => r.status === 'done');
        // Carol has no finance score → filtered out. Alice + Bob remain.
        expect(doneOnly.map((r) => r.file.name)).toEqual(['bob.pdf', 'alice.pdf']);
        // displayScore reflects the finance score, not topScore.
        expect(doneOnly[0].displayScore).toBe(65);
        expect(doneOnly[1].displayScore).toBe(20);
    });

    it('honours minScore against the active domain', () => {
        const out = run({ domain: 'coding', minScore: '50', topN: '', top10Pct: false, search: '', skillMatch: '', sort: 'score-desc' });
        const doneOnly = out.filter((r) => r.status === 'done');
        expect(doneOnly.map((r) => r.file.name)).toEqual(['alice.pdf']);
    });

    it('top-10% filter keeps only is_top_10_pct rows in the active domain', () => {
        const out = run({ domain: 'coding', minScore: '', topN: '', top10Pct: true, search: '', skillMatch: '', sort: 'score-desc' });
        const doneOnly = out.filter((r) => r.status === 'done');
        expect(doneOnly.map((r) => r.file.name)).toEqual(['alice.pdf']);
    });

    it('search matches against filename / name / email / college (case-insensitive)', () => {
        const out = run({ domain: '', minScore: '', topN: '', top10Pct: false, search: 'BOB', skillMatch: '', sort: 'score-desc' });
        const doneOnly = out.filter((r) => r.status === 'done');
        expect(doneOnly.map((r) => r.file.name)).toEqual(['bob.pdf']);
    });

    it('skillMatch drops rows with zero matches and adds skillMatchCount', () => {
        const out = run({ domain: '', minScore: '', topN: '', top10Pct: false, search: '', skillMatch: 'Python, Django', sort: 'skill-match-desc' });
        const doneOnly = out.filter((r) => r.status === 'done');
        expect(doneOnly.map((r) => r.file.name)).toEqual(['alice.pdf']);
        expect(doneOnly[0].skillMatchCount).toBe(2);
    });

    it('topN trims the done rows but keeps in-flight rows visible', () => {
        const out = run({ domain: '', minScore: '', topN: '1', top10Pct: false, search: '', skillMatch: '', sort: 'score-desc' });
        // 1 done row + 1 in-flight row.
        expect(out.map((r) => r.file.name)).toEqual(['alice.pdf', 'in-progress.pdf']);
    });
});
