import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import JobDetails from './JobDetails';

// Mocks for dependencies that aren't the focus of these tests.
const {
    mockGetPublicJob,
    mockSignup,
    mockUser,
    mockGetToken,
    mockGetApplication,
} = vi.hoisted(() => ({
    mockGetPublicJob: vi.fn(),
    mockSignup: vi.fn(),
    mockUser: { current: null },
    mockGetToken: vi.fn(() => Promise.resolve('test-token')),
    mockGetApplication: vi.fn(),
}));

vi.mock('../../api/jobs', () => ({
    getPublicJob: mockGetPublicJob,
}));

vi.mock('../../api/applications', () => ({
    getApplication: mockGetApplication,
}));

vi.mock('../../context/AuthContext', () => ({
    useAppAuth: () => ({
        user: mockUser.current,
        signup: mockSignup,
        isLoaded: true,
        getToken: mockGetToken,
    }),
}));

vi.mock('@/components/ui/toast', () => ({
    useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

function JobNavigationProbe() {
    const navigate = useNavigate();
    return (
        <button type="button" onClick={() => navigate('/jobs/43?from=careers&page=2')}>
            Go to another job
        </button>
    );
}

const renderAtPath = (path = '/jobs/42') => render(
    <MemoryRouter initialEntries={[path]}>
        <Routes>
            <Route path="/jobs/:jobId" element={<><JobDetails /><JobNavigationProbe /></>} />
            <Route path="/explore" element={<div data-testid="explore">Explore</div>} />
            <Route path="/careers" element={<div data-testid="careers">Careers</div>} />
        </Routes>
    </MemoryRouter>
);

describe('JobDetails', () => {
    beforeEach(() => {
        mockGetPublicJob.mockReset();
        mockSignup.mockReset();
        mockGetApplication.mockReset();
        mockGetToken.mockClear();
        mockUser.current = null;
        sessionStorage.clear();
    });

    it('shows a loading state while fetching', () => {
        mockGetPublicJob.mockImplementation(() => new Promise(() => {}));
        renderAtPath();
        expect(screen.getByTestId('job-details-loading')).toBeInTheDocument();
    });

    it('renders job details on success', async () => {
        mockGetPublicJob.mockResolvedValueOnce({
            id: 42,
            title: 'Frontend Engineer',
            company: 'Acme',
            location: 'Remote',
            salaryRange: '$120k',
            description: 'Build cool things.',
            requirements: 'React, testing.',
            skills: ['React', 'TypeScript'],
            logoUrl: 'https://cdn/acme.png',
            isInternal: false,
            sourceUrl: 'https://acme.test/apply',
        });
        renderAtPath();
        expect(await screen.findByText('Frontend Engineer')).toBeInTheDocument();
        // "Acme" now appears in both the header and the JobDetailBody (external
        // role hand-off message references the company name) — assert presence
        // rather than uniqueness.
        expect(screen.getAllByText(/Acme/i).length).toBeGreaterThan(0);
        expect(screen.getByText(/Build cool things/i)).toBeInTheDocument();
        expect(screen.getByText('React')).toBeInTheDocument();
    });

    it.each([
        ['/jobs/42?from=careers', '/careers'],
        ['/jobs/42?from=careers&page=2', '/careers?page=2'],
    ])('links back to the originating Careers page from %s', async (path, expectedReturnPath) => {
        mockGetPublicJob.mockResolvedValueOnce({
            id: 42,
            title: 'Operations Executive',
            company: 'Adzzat',
            isInternal: true,
        });

        renderAtPath(path);

        expect(await screen.findByText('Operations Executive')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /back to careers/i })).toHaveAttribute('href', expectedReturnPath);
    });

    it('shows a "job not found" empty state on 404', async () => {
        mockGetPublicJob.mockRejectedValueOnce({ response: { status: 404 } });
        renderAtPath();
        expect(await screen.findByTestId('job-details-notfound')).toBeInTheDocument();
    });

    it('returns a missing internal role to Careers', async () => {
        mockGetPublicJob.mockRejectedValueOnce({ response: { status: 404 } });
        renderAtPath('/jobs/42?from=careers&page=2');

        expect(await screen.findByTestId('job-details-notfound')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /browse careers/i }))
            .toHaveAttribute('href', '/careers?page=2');
    });

    it('shows a generic error state on other failures', async () => {
        mockGetPublicJob.mockRejectedValueOnce(new Error('network'));
        renderAtPath();
        expect(await screen.findByTestId('job-details-error')).toBeInTheDocument();
    });

    it('Apply button calls signup() and stashes pending_apply_job when unauthenticated', async () => {
        mockGetPublicJob.mockResolvedValueOnce({
            id: 42,
            title: 'Frontend Engineer',
            company: 'Acme',
            isInternal: false,
            sourceUrl: 'https://acme.test/apply',
        });
        renderAtPath();
        const applyBtn = await screen.findByRole('button', { name: /apply/i });
        applyBtn.click();
        expect(mockSignup).toHaveBeenCalled();
        expect(sessionStorage.getItem('pending_apply_job')).toBe('42');
    });

    it('Apply button shows "Already applied" (disabled) when the session seed contains the id', async () => {
        // Unauthed: skip the API verify path and rely purely on the sessionStorage
        // seed Explore writes after fetching getMyApplications.
        mockGetPublicJob.mockResolvedValueOnce({
            id: 42,
            title: 'Frontend Engineer',
            company: 'Acme',
            isInternal: true,
        });
        sessionStorage.setItem('adzzat_applied_ids', JSON.stringify([42]));
        renderAtPath();
        const btn = await screen.findByRole('button', { name: /already applied/i });
        expect(btn).toBeDisabled();
    });

    it('navigates to /explore when the job is inactive (404) and user clicks Browse', async () => {
        mockGetPublicJob.mockRejectedValueOnce({ response: { status: 404 } });
        renderAtPath();
        await waitFor(() => expect(screen.getByTestId('job-details-notfound')).toBeInTheDocument());
        const browseBtn = screen.getByRole('link', { name: /browse open roles|browse jobs/i });
        expect(browseBtn).toHaveAttribute('href', '/explore');
    });

    it('shows "Already applied" for a logged-in user when getApplication resolves', async () => {
        mockUser.current = { email: 'u@test' };
        mockGetPublicJob.mockResolvedValueOnce({
            id: 42,
            title: 'Frontend Engineer',
            company: 'Acme',
            isInternal: true,
        });
        mockGetApplication.mockResolvedValueOnce({ id: 7, jobId: '42', status: 'submitted' });
        renderAtPath();
        const btn = await screen.findByRole('button', { name: /already applied/i });
        expect(btn).toBeDisabled();
        expect(mockGetApplication).toHaveBeenCalledWith('test-token', '42');
    });

    it('shows "Apply now" for a logged-in user when getApplication rejects with 404', async () => {
        mockUser.current = { email: 'u@test' };
        mockGetPublicJob.mockResolvedValueOnce({
            id: 42,
            title: 'Frontend Engineer',
            company: 'Acme',
            isInternal: true,
        });
        mockGetApplication.mockRejectedValueOnce({ response: { status: 404 } });
        renderAtPath();
        const btn = await screen.findByRole('button', { name: /apply now/i });
        expect(btn).not.toBeDisabled();
    });

    it('does not call getApplication when the user is unauthenticated', async () => {
        mockGetPublicJob.mockResolvedValueOnce({
            id: 42,
            title: 'Frontend Engineer',
            company: 'Acme',
            isInternal: false,
        });
        renderAtPath();
        await screen.findByRole('button', { name: /sign up to apply/i });
        expect(mockGetApplication).not.toHaveBeenCalled();
    });

    it('ignores a stale response after navigating to another job', async () => {
        let resolveFirstJob;
        const firstJob = new Promise((resolve) => {
            resolveFirstJob = resolve;
        });
        mockGetPublicJob
            .mockReturnValueOnce(firstJob)
            .mockResolvedValueOnce({
                id: 43,
                title: 'Customer Success Lead',
                company: 'Adzzat',
                isInternal: true,
            });

        renderAtPath('/jobs/42?from=careers');
        await waitFor(() => expect(mockGetPublicJob).toHaveBeenCalledWith('42'));
        fireEvent.click(screen.getByRole('button', { name: /go to another job/i }));

        expect(await screen.findByText('Customer Success Lead')).toBeInTheDocument();
        await act(async () => {
            resolveFirstJob({
                id: 42,
                title: 'Operations Executive',
                company: 'Adzzat',
                isInternal: true,
            });
        });

        expect(screen.queryByText('Operations Executive')).not.toBeInTheDocument();
        expect(screen.getByText('Customer Success Lead')).toBeInTheDocument();
    });
});
