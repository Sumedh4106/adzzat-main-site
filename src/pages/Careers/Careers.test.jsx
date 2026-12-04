import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate, useNavigationType } from 'react-router';
import Careers from './Careers';
import { listPublicJobs } from '../../api/jobs';

vi.mock('../../api/jobs', () => ({
    listPublicJobs: vi.fn(),
}));

function LocationProbe() {
    const location = useLocation();
    const navigationType = useNavigationType();
    return (
        <div data-testid="location">
            {navigationType}:{location.pathname}{location.search}
        </div>
    );
}

function PageNavigationProbe() {
    const navigate = useNavigate();
    return (
        <button type="button" onClick={() => navigate('/careers?page=2')}>
            Go to careers page 2
        </button>
    );
}

function renderCareers(path = '/careers') {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Careers />
            <LocationProbe />
            <PageNavigationProbe />
        </MemoryRouter>,
    );
}

describe('Careers', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('loads only internal roles and links to the shared job detail flow', async () => {
        listPublicJobs.mockResolvedValue({
            jobs: [{
                id: 42,
                title: 'Operations Executive',
                company: 'Adzzat',
                location: 'Bengaluru, India',
                job_type: 'Full-time',
                salary_range: 'Competitive',
            }],
            total: 1,
        });

        renderCareers();

        expect(await screen.findByRole('heading', { name: 'Operations Executive' })).toBeInTheDocument();
        expect(listPublicJobs).toHaveBeenCalledWith({
            audience: 'internal',
            limit: 12,
            offset: 0,
        });
        expect(screen.getByRole('link', { name: /view operations executive/i }))
            .toHaveAttribute('href', '/jobs/42?from=careers');
        expect(screen.getByText('Bengaluru, India')).toBeInTheDocument();
        expect(screen.getByText('Full-time')).toBeInTheDocument();
        expect(screen.getByText('Competitive')).toBeInTheDocument();
    });

    it('uses the page query parameter for internal pagination', async () => {
        listPublicJobs.mockResolvedValue({
            jobs: [{ id: 43, title: 'Customer Success Lead', location: 'Remote' }],
            total: 24,
        });

        renderCareers('/careers?page=2');

        await waitFor(() => {
            expect(listPublicJobs).toHaveBeenCalledWith({
                audience: 'internal',
                limit: 12,
                offset: 12,
            });
        });
        expect(await screen.findByRole('link', { name: /view customer success lead/i }))
            .toHaveAttribute('href', '/jobs/43?from=careers&page=2');
    });

    it('replaces an out-of-range page with the last available page', async () => {
        listPublicJobs
            .mockResolvedValueOnce({ jobs: [], total: 13 })
            .mockResolvedValueOnce({
                jobs: [{
                    id: 43,
                    title: 'Customer Success Lead',
                    location: 'Remote',
                }],
                total: 13,
            });

        renderCareers('/careers?page=99');

        await waitFor(() => {
            expect(listPublicJobs).toHaveBeenNthCalledWith(2, {
                audience: 'internal',
                limit: 12,
                offset: 12,
            });
        });
        expect(screen.getByTestId('location')).toHaveTextContent('REPLACE:/careers?page=2');
        expect(await screen.findByRole('heading', { name: 'Customer Success Lead' })).toBeInTheDocument();
        expect(screen.queryByText(/no open roles right now/i)).not.toBeInTheDocument();
    });

    it.each([
        '/careers?page=abc',
        '/careers?page=0',
    ])('replaces an invalid page parameter with the canonical first page', async (path) => {
        listPublicJobs.mockResolvedValue({ jobs: [], total: 0 });

        renderCareers(path);

        await waitFor(() => {
            expect(screen.getByTestId('location')).toHaveTextContent('REPLACE:/careers');
        });
        expect(listPublicJobs).toHaveBeenCalledWith({
            audience: 'internal',
            limit: 12,
            offset: 0,
        });
    });

    it('hides the previous page while the next page is loading', async () => {
        let resolveNextPage;
        const nextPage = new Promise((resolve) => {
            resolveNextPage = resolve;
        });
        listPublicJobs
            .mockResolvedValueOnce({
                jobs: [{ id: 42, title: 'Operations Executive', location: 'Remote' }],
                total: 13,
            })
            .mockReturnValueOnce(nextPage);

        renderCareers();

        expect(await screen.findByRole('heading', { name: 'Operations Executive' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('link', { name: /next/i }));

        await waitFor(() => {
            expect(listPublicJobs).toHaveBeenNthCalledWith(2, {
                audience: 'internal',
                limit: 12,
                offset: 12,
            });
        });
        expect(screen.getByRole('status')).toHaveTextContent('Loading open roles');
        expect(screen.queryByRole('heading', { name: 'Operations Executive' })).not.toBeInTheDocument();

        await act(async () => {
            resolveNextPage({
                jobs: [{ id: 43, title: 'Customer Success Lead', location: 'Remote' }],
                total: 13,
            });
        });
        expect(await screen.findByRole('heading', { name: 'Customer Success Lead' })).toBeInTheDocument();
    });

    it('ignores a stale response after navigating to another page', async () => {
        let resolveFirstPage;
        const firstPage = new Promise((resolve) => {
            resolveFirstPage = resolve;
        });
        listPublicJobs
            .mockReturnValueOnce(firstPage)
            .mockResolvedValueOnce({
                jobs: [{ id: 43, title: 'Customer Success Lead', location: 'Remote' }],
                total: 13,
            });

        renderCareers();
        await waitFor(() => expect(listPublicJobs).toHaveBeenCalledTimes(1));
        fireEvent.click(screen.getByRole('button', { name: /go to careers page 2/i }));

        expect(await screen.findByRole('heading', { name: 'Customer Success Lead' })).toBeInTheDocument();
        await act(async () => {
            resolveFirstPage({
                jobs: [{ id: 42, title: 'Operations Executive', location: 'Remote' }],
                total: 13,
            });
        });

        expect(screen.queryByRole('heading', { name: 'Operations Executive' })).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Customer Success Lead' })).toBeInTheDocument();
    });

    it('shows a genuine empty state instead of marketplace mock jobs', async () => {
        listPublicJobs.mockResolvedValue({ jobs: [], total: 0 });

        renderCareers();

        expect(await screen.findByText(/no open roles right now/i)).toBeInTheDocument();
    });

    it('lets applicants retry a failed careers request', async () => {
        listPublicJobs
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce({ jobs: [], total: 0 });

        renderCareers();

        fireEvent.click(await screen.findByRole('button', { name: /try again/i }));

        await waitFor(() => expect(listPublicJobs).toHaveBeenCalledTimes(2));
        expect(await screen.findByText(/no open roles right now/i)).toBeInTheDocument();
    });
});
