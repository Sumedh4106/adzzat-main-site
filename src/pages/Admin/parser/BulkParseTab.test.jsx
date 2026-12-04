import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BulkParseTab from './BulkParseTab';

const { mockParse } = vi.hoisted(() => ({ mockParse: vi.fn() }));

vi.mock('../../../api/adminJobs', () => ({
    adminParseTestResume: mockParse,
}));

describe('BulkParseTab', () => {
    beforeEach(() => {
        mockParse.mockReset();
    });

    it('shows a per-row View button after a successful parse, and clicking it reveals the result panel', async () => {
        mockParse.mockResolvedValue({
            regex: { Email: 'a@b.c' },
            rich: { name: 'Amlan', email: 'a@b.c' },
            textLength: 1234,
            durationMs: 7,
        });

        const { container } = render(<BulkParseTab adminKey="k" />);

        // Programmatically attach a fake PDF — same path the file picker uses.
        const file = new File(['%PDF-1.4 fake'], 'amlan.pdf', { type: 'application/pdf' });
        const input = container.querySelector('input[type="file"]');
        const user = userEvent.setup();
        await user.upload(input, file);

        // Run on 1 file (no cost modal because mode=regex, totalCost=0)
        const runBtn = await screen.findByRole('button', { name: /run on 1 file/i });
        await user.click(runBtn);

        // The View button only renders when status===DONE. Skip the
        // explicit "done" text wait and rely on findByRole's default
        // retry — fewer race-prone polls, same semantic guarantee.
        const viewBtn = await screen.findByRole('button', { name: /^view$/i }, { timeout: 4000 });
        await user.click(viewBtn);

        // Clicking View must surface the result panel — the email field is a
        // load-bearing identifier rendered by ParseResultPanel. In diff mode
        // it appears in both the regex column and the rich column, so we
        // expect ≥1 occurrence.
        await waitFor(() => {
            expect(screen.getAllByText('a@b.c').length).toBeGreaterThanOrEqual(1);
        });
        // Close button proves the result panel mounted (only renders inside it)
        expect(screen.getByRole('button', { name: /close result/i })).toBeInTheDocument();
    });

    it('error rows show the error, not a View button', async () => {
        mockParse.mockRejectedValue(new Error('boom'));
        const { container } = render(<BulkParseTab adminKey="k" />);

        const file = new File(['%PDF'], 'broken.pdf', { type: 'application/pdf' });
        const input = container.querySelector('input[type="file"]');
        const user = userEvent.setup();
        await user.upload(input, file);

        const runBtn = await screen.findByRole('button', { name: /run on 1 file/i });
        await user.click(runBtn);

        await waitFor(() => {
            expect(screen.getByText(/^error$/i)).toBeInTheDocument();
        });
        expect(screen.getByText(/boom/i)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^view$/i })).not.toBeInTheDocument();
    });
});
