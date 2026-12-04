import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import AdminResumeParser from './AdminResumeParser';

vi.mock('../../api/adminJobs', () => ({
    adminParseTestResume: vi.fn(),
    adminReparseUserResume: vi.fn(),
    adminSearchUsers: vi.fn(),
    adminDownloadResume: vi.fn(),
}));

describe('AdminResumeParser — admin-friendly copy', () => {
    it('does not show developer-only jargon like env var names or "sandbox"', () => {
        render(<AdminResumeParser />);
        const body = document.body.textContent || '';
        // These should never bleed into the admin UI.
        for (const banned of ['ADMIN_PARSE_TEST_ENABLED', 'feature flag', 'sandbox', 'Sandbox']) {
            expect(body).not.toContain(banned);
        }
    });

    it('shows clear admin-facing title and call-to-action on the login screen', () => {
        render(<AdminResumeParser />);
        // Title that an admin understands at a glance.
        expect(screen.getByRole('heading', { name: /resume parser/i })).toBeInTheDocument();
        // The login button uses friendly language.
        expect(screen.getByRole('button', { name: /unlock|continue|sign in/i })).toBeInTheDocument();
    });
});
