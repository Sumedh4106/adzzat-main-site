import { describe, it, expect } from 'vitest';
import { buildJobPostingSchema, buildJobBreadcrumbSchema } from './jobSchema';

const baseJob = {
    id: 'job_123',
    title: 'Senior ML Engineer',
    company: 'Acme AI',
    description: '<p>Build production ML systems for autonomous vehicles.</p>',
    location: 'Remote',
    jobType: 'full-time',
    salaryRange: '$150k-$200k',
    createdAt: '2026-04-30T12:00:00Z',
    updatedAt: '2026-05-01T08:00:00Z',
    isInternal: false,
    skills: ['Python', 'PyTorch'],
};

describe('buildJobPostingSchema', () => {
    it('returns null when required fields are missing', () => {
        expect(buildJobPostingSchema(null)).toBeNull();
        expect(buildJobPostingSchema({})).toBeNull();
        expect(buildJobPostingSchema({ id: 'x' })).toBeNull(); // no title
        expect(buildJobPostingSchema({ id: 'x', title: 't' })).toBeNull(); // no datePosted
    });

    it('builds a valid JobPosting with minimal required fields', () => {
        const schema = buildJobPostingSchema(baseJob);
        expect(schema['@context']).toBe('https://schema.org');
        expect(schema['@type']).toBe('JobPosting');
        expect(schema.title).toBe('Senior ML Engineer');
        expect(schema.description).toContain('Build production ML systems');
        expect(schema.datePosted).toBe('2026-04-30T12:00:00.000Z');
        expect(schema.hiringOrganization.name).toBe('Acme AI');
        expect(schema.identifier.value).toBe('job_123');
    });

    it('falls back to a 30-day validThrough when expiresAt is missing', () => {
        const schema = buildJobPostingSchema(baseJob);
        const posted = new Date(schema.datePosted).getTime();
        const valid = new Date(schema.validThrough).getTime();
        const days = (valid - posted) / (1000 * 60 * 60 * 24);
        expect(days).toBeCloseTo(30, 0);
    });

    it('maps known jobType strings to schema.org employmentType enum', () => {
        expect(buildJobPostingSchema({ ...baseJob, jobType: 'full-time' }).employmentType).toBe('FULL_TIME');
        expect(buildJobPostingSchema({ ...baseJob, jobType: 'contract' }).employmentType).toBe('CONTRACTOR');
        expect(buildJobPostingSchema({ ...baseJob, jobType: 'internship' }).employmentType).toBe('INTERN');
    });

    it('drops employmentType for unknown jobType (instead of guessing)', () => {
        const schema = buildJobPostingSchema({ ...baseJob, jobType: 'unicorn-role' });
        expect(schema.employmentType).toBeUndefined();
    });

    it('treats remote/anywhere/worldwide locations as TELECOMMUTE', () => {
        const remote = buildJobPostingSchema({ ...baseJob, location: 'Remote' });
        expect(remote.jobLocationType).toBe('TELECOMMUTE');
        expect(remote.applicantLocationRequirements).toBeDefined();
        expect(remote.jobLocation).toBeUndefined();

        const anywhere = buildJobPostingSchema({ ...baseJob, location: 'Anywhere' });
        expect(anywhere.jobLocationType).toBe('TELECOMMUTE');
    });

    it('emits a Place jobLocation for non-remote locations', () => {
        const onsite = buildJobPostingSchema({ ...baseJob, location: 'Bengaluru, India' });
        expect(onsite.jobLocation['@type']).toBe('Place');
        expect(onsite.jobLocation.address.addressLocality).toBe('Bengaluru, India');
        expect(onsite.jobLocationType).toBeUndefined();
    });

    it('only emits baseSalary when structured min/max/currency are all present', () => {
        // Freeform string alone — must not emit baseSalary
        expect(buildJobPostingSchema(baseJob).baseSalary).toBeUndefined();

        const structured = buildJobPostingSchema({
            ...baseJob,
            salaryMin: 150000,
            salaryMax: 200000,
            salaryCurrency: 'USD',
        });
        expect(structured.baseSalary.currency).toBe('USD');
        expect(structured.baseSalary.value.minValue).toBe(150000);
        expect(structured.baseSalary.value.maxValue).toBe(200000);
        expect(structured.baseSalary.value.unitText).toBe('YEAR');
    });

    it('sets directApply=true only for internal Adzzat jobs', () => {
        expect(buildJobPostingSchema(baseJob).directApply).toBe(false);
        expect(buildJobPostingSchema({ ...baseJob, isInternal: true }).directApply).toBe(true);
    });

    it('uses companyRef when available', () => {
        const schema = buildJobPostingSchema({
            ...baseJob,
            companyRef: { name: 'Anthropic', logoUrl: 'https://example.com/logo.png', website: 'https://anthropic.com' },
        });
        expect(schema.hiringOrganization.name).toBe('Anthropic');
        expect(schema.hiringOrganization.logo).toBe('https://example.com/logo.png');
        expect(schema.hiringOrganization.sameAs).toBe('https://anthropic.com');
    });
});

describe('buildJobBreadcrumbSchema', () => {
    it('builds a 3-level breadcrumb: Home → Explore → Job title', () => {
        const schema = buildJobBreadcrumbSchema(baseJob);
        expect(schema['@type']).toBe('BreadcrumbList');
        expect(schema.itemListElement).toHaveLength(3);
        expect(schema.itemListElement[0].name).toBe('Home');
        expect(schema.itemListElement[1].name).toBe('Explore');
        expect(schema.itemListElement[2].name).toBe('Senior ML Engineer');
        expect(schema.itemListElement[2].item.endsWith('/jobs/job_123')).toBe(true);
    });
});
