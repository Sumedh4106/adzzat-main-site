import { describe, it, expect } from 'vitest';
import {
    extractRoleOverview,
    extractResponsibilities,
    extractWhyApply,
    extractRequiredQualifications,
    extractPreferredQualifications,
    parseListItems,
    stripContamination,
    deriveFitBullets,
} from './jobContent';

// Real fixture from the AfterQuery JSON the user imported earlier.
// Picked to cover the common shape: header line "Why Apply", then bullet-ish
// labelled lines, then "Responsibilities" heading.
const CIVIL_ENG_DESCRIPTION = `AfterQuery is seeking Civil Engineering Experts to create and refine engineering challenges for our AI training modules. In this remote, flexible role, you will design and evaluate civil engineering scenarios that test the AI's ability to interpret and apply complex infrastructure and structural design principles, ensuring that our models can navigate real-world planning, analysis, and construction challenges with precision and technical accuracy. Your expertise will help bridge the gap between rigorous civil engineering practice and innovative AI solutions, making a tangible impact on the future of engineering technology.
Why Apply
Competitive Compensation: Benefit from attractive hourly rates that reward your specialized civil engineering expertise.
Innovative Impact: Work with a YC-backed startup revolutionizing AI with high-caliber engineering content and insights.
Flexible Engagement: Enjoy the freedom of a remote, asynchronous role that allows you to integrate your engineering expertise into pioneering projects on your own schedule.
Responsibilities
Develop high-quality civil engineering questions and case studies that challenge AI models on topics such as structural analysis, foundation design, transportation planning, hydraulics, soil mechanics, construction management, building codes, environmental engineering, and more.
Evaluate and validate model responses, offering detailed feedback to ensure technical accuracy and adherence to civil engineering standards and best practices.
Collaborate with a team of engineering and technical experts to fine-tune question difficulty and ensure content is both challenging and educational.`;

const CIVIL_ENG_REQUIREMENTS = `Required Qualifications
Bachelor's degree in Civil Engineering or related engineering discipline from an accredited program.
Proven experience in civil engineering practice, design, or project management with a robust understanding of civil engineering principles and methodologies.
Exceptional analytical, written, and verbal communication skills, with a keen eye for detail.
Preferred Qualifications
Multiple years of civil engineering experience, ideally across diverse projects and specialties (structural, transportation, geotechnical, water resources, environmental, etc.).
Prior involvement in engineering publications, standards development, or engineering technology initiatives.
Professional Engineer (PE) license, advanced degree (MS, PhD), or relevant certifications is a plus.`;

const MARKDOWN_DESCRIPTION = `# About the Role

We're hiring a senior backend engineer.

## Key duties
- Build the API
- Review code
- Mentor juniors

## Why join
* Competitive pay
* Remote-first
* Equity`;

const NO_HEADERS_DESCRIPTION = `Looking for a contractor to help us build out our internal tooling. The work is async and project-based. You'll be paired with a tech lead who will scope out tickets each week.`;

// Real posting from the user's bug report: opens with "What this is:" as a
// colon-terminated sub-heading followed by prose, then unstructured sub-sections
// ("What you'll actually do", "Who this is for", ...) that don't match any of
// our ALIASES headings. The old parser took only the line "What this is:" and
// stopped at the next blank line — the user saw a Role brief with literally
// just "What this is:" rendered. The new parser must skip the leading label
// and capture the full multi-paragraph body.
const CODING_CHALLENGE_DESCRIPTION = `What this is:

You'll build coding challenges that are used to evaluate frontier AI coding agents. Each challenge is a self-contained task grounded in a real open-source repository: a problem description, deterministic tests, a reference solution, and a reproducible Docker environment. The work is contract-based and token-compensated. Your earnings are tied directly to challenge quality and approval rate.

What you'll actually do
• Identify meaningful, unsolved gaps in production open-source codebases (TypeScript, JavaScript, Python, Go, or Rust)
• Write precise, behavior-focused problem descriptions  no hand-holding, no leaking the solution
• Author deterministic tests that fail without the fix and pass with it.
• Implement complete reference solutions spanning multiple files and at least 400 lines of substantive code
• Package everything in a reproducible Docker environment that runs offline

What makes a challenge good
State-of-the-art models should rarely pass your challenges on the first attempt. If GPT-4 or Claude solves it easily, it's not hard enough. You're building adversarial benchmarks, not tutorials.

Who this is for
• Comfortable navigating unfamiliar open-source codebases quickly
• Able to write clean, idiomatic code that fits an existing project's conventions
• Familiar with git patches, Docker, and CI-style test scripting
• You think about problems from a 'how would I break this?' angle naturally

This is not for you if
• You write code but haven't worked in a real production or open-source codebase
• You need the solution to be obvious before you can write the tests
• You'd describe yourself primarily as an 'AI/ML researcher' with limited systems/backend experience`;

const HTML_CONTAMINATED = `<p>We are a <strong>fast-growing</strong> startup.</p>
<h3>Responsibilities</h3>
<ul>
  <li>Write clean Go code</li>
  <li>Ship features weekly</li>
</ul>`;

describe('stripContamination', () => {
    it('removes HTML tags', () => {
        expect(stripContamination('<p>hello <strong>world</strong></p>')).toBe('hello world');
    });
    it('collapses internal whitespace and 3+ newlines to a paragraph break', () => {
        // Newlines are intentionally preserved so section parsers can
        // anchor on them; only inline whitespace collapses.
        expect(stripContamination('a  b\n\n\nc')).toBe('a b\n\nc');
        expect(stripContamination('a   b   c')).toBe('a b c');
    });
    it('normalises smart quotes', () => {
        expect(stripContamination('it’s a “test”')).toBe(`it's a "test"`);
    });
    it('handles empty / null', () => {
        expect(stripContamination('')).toBe('');
        expect(stripContamination(null)).toBe('');
        expect(stripContamination(undefined)).toBe('');
    });
});

describe('parseListItems', () => {
    it('splits on newlines and strips bullet markers', () => {
        const out = parseListItems('- one\n* two\n• three\n1. four\n2) five');
        expect(out).toEqual(['one', 'two', 'three', 'four', 'five']);
    });
    it('drops empty lines and dedupes', () => {
        const out = parseListItems('a\n\nb\na');
        expect(out).toEqual(['a', 'b']);
    });
    it('caps at 8', () => {
        const lines = Array.from({ length: 12 }, (_, i) => `item ${i}`).join('\n');
        expect(parseListItems(lines).length).toBe(8);
    });
});

describe('extractRoleOverview', () => {
    it('returns the first paragraph (before the first heading) for fixture description', () => {
        const out = extractRoleOverview(CIVIL_ENG_DESCRIPTION);
        expect(out).toContain('AfterQuery is seeking Civil Engineering Experts');
        expect(out).not.toContain('Why Apply');
        expect(out).not.toContain('Responsibilities');
    });
    it('returns the first 280 chars when there are no headings', () => {
        const out = extractRoleOverview(NO_HEADERS_DESCRIPTION);
        expect(out).toContain('Looking for a contractor');
        expect(out.length).toBeLessThanOrEqual(280);
    });
    it('returns empty string for empty / null input', () => {
        expect(extractRoleOverview('')).toBe('');
        expect(extractRoleOverview(null)).toBe('');
    });
    it('skips a leading markdown H1 heading', () => {
        const out = extractRoleOverview(MARKDOWN_DESCRIPTION);
        expect(out).toContain('senior backend engineer');
        expect(out).not.toContain('About the Role');
    });
    it('skips a leading "What this is:" sub-heading and captures the multi-paragraph body that follows', () => {
        // Regression: the old parser stopped after taking just the line
        // "What this is:" because it was treated as the first paragraph
        // and the next blank line broke the loop. User saw an empty
        // Role brief with only that label.
        const out = extractRoleOverview(CODING_CHALLENGE_DESCRIPTION);
        expect(out.startsWith('What this is')).toBe(false);
        expect(out).toContain("You'll build coding challenges");
        // No ALIASES heading appears in this posting, so the unstructured
        // sub-sections that follow should remain in the overview too.
        expect(out).toContain("What you'll actually do");
        expect(out).toContain('Identify meaningful, unsolved gaps');
        expect(out).toContain('What makes a challenge good');
        expect(out).toContain('State-of-the-art models');
        expect(out).toContain('Who this is for');
        expect(out).toContain('This is not for you if');
        // Paragraph breaks must survive so the renderer can split them.
        expect(out.includes('\n\n')).toBe(true);
    });
    it('stops at a recognised ALIASES heading even after a sub-heading skip', () => {
        const input = `About this role:

We are hiring a backend engineer to ship our API.

Responsibilities
- Build endpoints
- Review PRs`;
        const out = extractRoleOverview(input);
        expect(out).toContain('backend engineer');
        expect(out).not.toContain('About this role');
        expect(out).not.toContain('Responsibilities');
        expect(out).not.toContain('Build endpoints');
    });
});

describe('extractResponsibilities', () => {
    it('finds a Responsibilities section in the fixture', () => {
        const out = extractResponsibilities(CIVIL_ENG_DESCRIPTION);
        expect(out.length).toBeGreaterThanOrEqual(2);
        expect(out[0]).toContain('Develop high-quality civil engineering questions');
    });
    it('finds a "Key duties" markdown section as an alias', () => {
        const out = extractResponsibilities(MARKDOWN_DESCRIPTION);
        expect(out).toEqual(['Build the API', 'Review code', 'Mentor juniors']);
    });
    it('handles HTML-contaminated input', () => {
        const out = extractResponsibilities(HTML_CONTAMINATED);
        expect(out).toContain('Write clean Go code');
        expect(out).toContain('Ship features weekly');
    });
    it('returns [] when no Responsibilities section is present', () => {
        expect(extractResponsibilities(NO_HEADERS_DESCRIPTION)).toEqual([]);
    });
    it('returns [] for empty input', () => {
        expect(extractResponsibilities('')).toEqual([]);
        expect(extractResponsibilities(null)).toEqual([]);
    });
});

describe('extractWhyApply', () => {
    it('finds a Why Apply section in the fixture', () => {
        const out = extractWhyApply(CIVIL_ENG_DESCRIPTION);
        expect(out.length).toBeGreaterThanOrEqual(2);
        expect(out[0]).toContain('Competitive Compensation');
    });
    it('finds "Why join" alias', () => {
        const out = extractWhyApply(MARKDOWN_DESCRIPTION);
        expect(out).toEqual(['Competitive pay', 'Remote-first', 'Equity']);
    });
    it('returns [] when no section', () => {
        expect(extractWhyApply(NO_HEADERS_DESCRIPTION)).toEqual([]);
    });
});

describe('extractRequiredQualifications / extractPreferredQualifications', () => {
    it('separates the two sections in the fixture', () => {
        const required = extractRequiredQualifications(CIVIL_ENG_REQUIREMENTS);
        const preferred = extractPreferredQualifications(CIVIL_ENG_REQUIREMENTS);

        expect(required.length).toBeGreaterThanOrEqual(2);
        expect(required[0].toLowerCase()).toContain('bachelor');
        expect(required[0].toLowerCase()).toContain('degree');

        expect(preferred.length).toBeGreaterThanOrEqual(2);
        expect(preferred[0]).toContain('Multiple years');
        // required must not bleed into preferred
        expect(required.some((r) => r.includes('Multiple years'))).toBe(false);
    });
    it('returns [] when section absent', () => {
        expect(extractRequiredQualifications('Just a freeform paragraph.')).toEqual([]);
        expect(extractPreferredQualifications('Just a freeform paragraph.')).toEqual([]);
    });
});

describe('deriveFitBullets', () => {
    it('returns "Strong skill alignment" when overlap >= 60%', () => {
        const out = deriveFitBullets({
            jobSkills: ['go', 'postgres', 'redis'],
            userSkills: ['Go', 'Postgres', 'Redis', 'TypeScript'],
        });
        expect(out.idealFor.some((b) => /skill alignment/i.test(b))).toBe(true);
    });
    it('flags low overlap as a mismatch', () => {
        const out = deriveFitBullets({
            jobSkills: ['rust', 'wasm', 'systems', 'embedded'],
            userSkills: ['Java'],
        });
        expect(out.notIdealFor.some((b) => /overlap/i.test(b))).toBe(true);
    });
    it('flags location mismatch when on-site signal in description but user remote', () => {
        const out = deriveFitBullets({
            jobSkills: [],
            userSkills: [],
            location: 'New York, NY (on-site)',
            requirementsText: 'must work from our office',
            userLocation: 'Bangalore, India',
        });
        expect(out.notIdealFor.some((b) => /relocate|on-site|office/i.test(b))).toBe(true);
    });
    it('flags years-of-experience mismatch when user has fewer years', () => {
        const out = deriveFitBullets({
            jobSkills: [],
            userSkills: [],
            requirementsText: 'Requires 7+ years of senior backend experience.',
            userYearsExperience: 2,
        });
        expect(out.notIdealFor.some((b) => /7\+? years|less than/i.test(b))).toBe(true);
    });
    it('flags part-time as ideal for flexible-work seekers', () => {
        const out = deriveFitBullets({ jobSkills: [], userSkills: [], jobType: 'part-time' });
        expect(out.idealFor.some((b) => /part-time|flexible/i.test(b))).toBe(true);
    });
    it('always returns at least one bullet on each side (never empty)', () => {
        const out = deriveFitBullets({});
        expect(out.idealFor.length).toBeGreaterThan(0);
        expect(out.notIdealFor.length).toBeGreaterThan(0);
    });
    it('caps at 4 bullets per side', () => {
        const out = deriveFitBullets({
            jobSkills: ['a', 'b', 'c', 'd', 'e'],
            userSkills: ['a', 'b', 'c', 'd', 'e'],
            jobType: 'part-time',
            location: 'Remote',
            requirementsText: '5+ years experience required and degree',
            salaryRange: '$200/hr',
            userLocation: 'Remote',
            userYearsExperience: 8,
        });
        expect(out.idealFor.length).toBeLessThanOrEqual(4);
        expect(out.notIdealFor.length).toBeLessThanOrEqual(4);
    });
});
