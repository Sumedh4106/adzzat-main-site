import { describe, it, expect } from 'vitest';
import { profileChecklist } from './profileStrength';

describe('profileChecklist', () => {
  it('returns 0% with all items incomplete for an empty profile', () => {
    const { items, strength } = profileChecklist(null);
    expect(strength).toBe(0);
    expect(items.every((i) => i.done === false)).toBe(true);
    expect(items).toHaveLength(8);
  });

  it('returns 100% when every check passes', () => {
    const full = {
      displayName: 'Ada',
      designation: 'Engineer',
      phoneNumber: '+910000000000',
      linkedinUrl: 'https://linkedin.com/in/ada',
      educationList: [{}],
      experienceList: [{}],
      skills: ['a', 'b', 'c'],
      resumeUrl: 'https://x/r.pdf',
    };
    expect(profileChecklist(full).strength).toBe(100);
  });

  it('counts "Connect LinkedIn" as done when noLinkedin is set', () => {
    const { items } = profileChecklist({ noLinkedin: true });
    expect(items.find((i) => i.label === 'Connect LinkedIn').done).toBe(true);
  });

  it('requires at least 3 skills for the skills check', () => {
    expect(profileChecklist({ skills: ['a', 'b'] }).items.find((i) => i.label === 'Add 3+ skills').done).toBe(false);
    expect(profileChecklist({ skills: ['a', 'b', 'c'] }).items.find((i) => i.label === 'Add 3+ skills').done).toBe(true);
  });

  it('rounds partial completion', () => {
    // 2 of 8 done → 25%
    expect(profileChecklist({ displayName: 'A', designation: 'B' }).strength).toBe(25);
  });
});
