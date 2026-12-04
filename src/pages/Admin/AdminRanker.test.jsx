import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import AdminRanker from './AdminRanker';
import { AdminAuthProvider, AdminConfirmProvider } from '../../components/admin';

vi.mock('../../api/ranker', () => ({
    getRankings: vi.fn(),
    getScore: vi.fn(),
    reprocessUser: vi.fn(),
    reprocessAll: vi.fn(),
    getJobs: vi.fn(),
    getRankerStats: vi.fn(),
    exportCSV: vi.fn(),
}));

const { getRankerStats, getRankings } = await import('../../api/ranker');

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
});

function renderAdminRanker() {
    return render(
        <MemoryRouter>
            <AdminAuthProvider>
                <AdminConfirmProvider />
                <AdminRanker />
            </AdminAuthProvider>
        </MemoryRouter>
    );
}

describe('AdminRanker', () => {
    it('renders login screen initially', () => {
        renderAdminRanker();
        // AdminAuthGate shows the page-specific subtitle and a placeholder "Admin key".
        expect(screen.getByText('Admin · Resume Ranker')).toBeTruthy();
        expect(screen.getByPlaceholderText('Admin key')).toBeTruthy();
        expect(screen.getByText('Continue')).toBeTruthy();
    });

    it('shows error on failed login', async () => {
        getRankerStats.mockRejectedValue(new Error('unauthorized'));
        renderAdminRanker();

        const input = screen.getByPlaceholderText('Admin key');
        fireEvent.change(input, { target: { value: 'wrong-key' } });
        fireEvent.click(screen.getByText('Continue'));

        await waitFor(() => {
            // AdminAuthGate surfaces the underlying error message.
            expect(screen.getByText(/unauthorized/i)).toBeTruthy();
        });
    });

    it('shows dashboard after successful login', async () => {
        const mockStats = {
            total_candidates: 100,
            scored_candidates: 50,
            jobs: { queued: 5, processing: 2, completed: 40, failed: 3, total: 50 },
            domain_counts: { coding: 30, finance: 20 },
            avg_scores: { coding: 72.5, finance: 65.0 },
            top_10_pct_counts: { coding: 3, finance: 2 },
        };
        getRankerStats.mockResolvedValue(mockStats);
        getRankings.mockResolvedValue({ candidates: [], total: 0, page: 1, limit: 25 });

        renderAdminRanker();

        const input = screen.getByPlaceholderText('Admin key');
        fireEvent.change(input, { target: { value: 'correct-key' } });
        fireEvent.click(screen.getByText('Continue'));

        await waitFor(() => {
            expect(screen.getByText('Rankings')).toBeTruthy();
            expect(screen.getByText('Stats')).toBeTruthy();
            expect(screen.getByText('Jobs')).toBeTruthy();
        });
    });

    it('disables login button when passcode is empty', () => {
        renderAdminRanker();
        const button = screen.getByText('Continue');
        expect(button.disabled).toBe(true);
    });

    it('enables login button when passcode is entered', () => {
        renderAdminRanker();
        const input = screen.getByPlaceholderText('Admin key');
        fireEvent.change(input, { target: { value: 'some-key' } });
        const button = screen.getByText('Continue');
        expect(button.disabled).toBe(false);
    });
});
