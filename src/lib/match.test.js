import { describe, it, expect } from 'vitest';
import { jobSkills, matchScore, recommendJobs } from './match';

describe('jobSkills', () => {
  it('normalises a requiredSkills array to lowercase', () => {
    expect(jobSkills({ requiredSkills: ['Python', 'PyTorch'] })).toEqual(['python', 'pytorch']);
  });

  it('parses a JSON-encoded skills string (saved-job shape)', () => {
    expect(jobSkills({ skills: '["React","Node"]' })).toEqual(['react', 'node']);
  });

  it('falls back to comma-splitting a plain string', () => {
    expect(jobSkills({ skills: 'go, rust' })).toEqual(['go', 'rust']);
  });

  it('returns [] for missing / non-array input', () => {
    expect(jobSkills(null)).toEqual([]);
    expect(jobSkills({})).toEqual([]);
    expect(jobSkills({ requiredSkills: 42 })).toEqual([]);
  });

  it('trims blanks', () => {
    expect(jobSkills({ requiredSkills: [' Python ', '', 'ml'] })).toEqual(['python', 'ml']);
  });
});

describe('matchScore', () => {
  it('returns 0 / [] when the job has no skills', () => {
    expect(matchScore([], ['python'])).toEqual({ score: 0, matched: [] });
  });

  it('computes the overlap percentage and matched set (case-insensitive)', () => {
    const r = matchScore(['python', 'ml', 'sql'], ['Python', 'ML', 'go']);
    expect(r.score).toBe(67); // 2 of 3 rounded
    expect(r.matched).toEqual(['python', 'ml']);
  });

  it('is 100 when the user has every required skill', () => {
    expect(matchScore(['a', 'b'], ['a', 'b', 'c']).score).toBe(100);
  });

  it('handles an empty/undefined user skill list', () => {
    expect(matchScore(['a'], undefined)).toEqual({ score: 0, matched: [] });
  });
});

describe('recommendJobs', () => {
  const jobs = [
    { id: 1, requiredSkills: ['python'] },               // 100%
    { id: 2, requiredSkills: ['python', 'go', 'rust'] }, // 33%
    { id: 3, requiredSkills: [] },                        // 0%
  ];

  it('ranks by descending match score and limits results', () => {
    const out = recommendJobs(jobs, ['python'], 2);
    expect(out).toHaveLength(2);
    expect(out[0].job.id).toBe(1);
    expect(out[0].score).toBe(100);
    expect(out[1].job.id).toBe(2);
  });

  it('returns [] for no jobs', () => {
    expect(recommendJobs([], ['python'])).toEqual([]);
    expect(recommendJobs(undefined, ['python'])).toEqual([]);
  });
});
