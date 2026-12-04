import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import JobDetailBody from './JobDetailBody';

// Adzzat owns 4 application steps that complete on our platform BEFORE
// the redirect to the company's site (Resume → Role-fit → Availability
// → Work authorization). The flow must render for every job — internal
// AND external — because the redirect happens after step 4, not before
// step 1. Hiding the flow on external jobs was wrong.

const APPLICATION_STEPS = ['Resume', 'Role-fit questions', 'Availability', 'Work authorization'];

const baseJob = {
    id: 1,
    title: 'Frontend Engineer',
    company: 'AfterQuery',
    description: 'We are hiring a senior frontend engineer.',
    requirements: 'React experience required.',
    skills: ['React'],
    location: 'Remote',
    jobType: 'full-time',
    salaryRange: '$120k',
};

describe('JobDetailBody — application flow visibility', () => {
    it('shows all four application steps for an EXTERNAL job', () => {
        render(<JobDetailBody job={{ ...baseJob, isInternal: false, sourceUrl: 'https://acme.test/apply' }} />);
        for (const step of APPLICATION_STEPS) {
            expect(screen.getByText(step)).toBeInTheDocument();
        }
        // Regression check — the misleading "external role" hand-off
        // copy must not appear. Both wordings used while iterating.
        expect(screen.queryByText(/External role/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/own application page/i)).not.toBeInTheDocument();
    });

    it('shows all four application steps for an INTERNAL job', () => {
        render(<JobDetailBody job={{ ...baseJob, isInternal: true }} />);
        for (const step of APPLICATION_STEPS) {
            expect(screen.getByText(step)).toBeInTheDocument();
        }
    });

    it('shows the "Application flow" section heading regardless of internal/external', () => {
        const { rerender } = render(<JobDetailBody job={{ ...baseJob, isInternal: false }} />);
        expect(screen.getByText('Application flow')).toBeInTheDocument();
        rerender(<JobDetailBody job={{ ...baseJob, isInternal: true }} />);
        expect(screen.getByText('Application flow')).toBeInTheDocument();
    });

    it('renders progress bar with explicit aria-label so screen readers announce it', () => {
        render(<JobDetailBody job={{ ...baseJob, isInternal: false }} progressCompleted={2} />);
        const bar = screen.getByRole('progressbar');
        expect(bar).toHaveAttribute('aria-label');
        expect(bar.getAttribute('aria-label')).toMatch(/application|progress/i);
        expect(bar).toHaveAttribute('aria-valuenow', '2');
        expect(bar).toHaveAttribute('aria-valuemax', '4');
    });
});

describe('JobDetailBody — uses real description, not generic fallback', () => {
    // Real fixture: leading "The role" anchor (Prolific posting style)
    // followed by a real first paragraph. The parser should pick up the
    // first paragraph, OR the slice fallback should kick in — what must
    // NOT happen is the embarrassing "X is hiring for this role" copy.
    const realProlificJob = {
        id: 220,
        title: 'Enterprise Customer Success Manager',
        company: 'Prolific',
        description: `The role

As an Enterprise Customer Success Manager, you will partner with a diverse book of enterprise customers — from large organizations building their own ML pipelines and AI agents to smaller AI labs scaling their research programs — ensuring they achieve meaningful, lasting value through our human data offerings.`,
        requirements: '5+ years of enterprise SaaS Customer Success experience.',
        skills: ['Customer Success', 'Enterprise SaaS'],
        location: 'Remote',
        jobType: 'full-time',
        salaryRange: '$120k - $180k',
        isInternal: false,
    };

    it('renders the real first paragraph in Role brief, not the generic fallback', () => {
        render(<JobDetailBody job={realProlificJob} />);
        expect(screen.queryByText(/Open the original posting for full details/i)).not.toBeInTheDocument();
        // The real description content must appear. The overview slice is
        // capped at 280 chars, so anchor on text near the start. "diverse
        // book of enterprise customers" lands well before that boundary
        // and is unique to the description (not in the header).
        expect(screen.getAllByText(/diverse book of enterprise customers/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Enterprise Customer Success Manager/i).length).toBeGreaterThan(0);
    });

    it('falls back to the generic copy ONLY when description is truly empty', () => {
        render(<JobDetailBody job={{ ...realProlificJob, description: '', requirements: '' }} />);
        expect(screen.getByText(/Open the original posting for full details/i)).toBeInTheDocument();
    });
});
