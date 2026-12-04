import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReparseUserTab from './ReparseUserTab';

const { mockSearch, mockReparse } = vi.hoisted(() => ({
    mockSearch: vi.fn(),
    mockReparse: vi.fn(),
}));

vi.mock('../../../api/adminJobs', () => ({
    adminSearchUsers: mockSearch,
    adminReparseUserResume: mockReparse,
    adminDownloadResume: vi.fn(),
}));

describe('ReparseUserTab autocomplete', () => {
    beforeEach(() => {
        mockSearch.mockReset();
        mockReparse.mockReset();
    });

    it('queries adminSearchUsers as the admin types and renders matching users', async () => {
        mockSearch.mockResolvedValue([
            { userId: 'user_42', displayName: 'Amlan Acharya', email: 'amlan@x.com', hasResume: true },
            { userId: 'user_43', displayName: 'Amrit', email: 'amrit@x.com', hasResume: false },
        ]);
        const user = userEvent.setup();
        render(<ReparseUserTab adminKey="k" />);

        const input = screen.getByPlaceholderText(/search/i);
        await user.type(input, 'aml');

        // Debounced — wait for the dropdown.
        await waitFor(() => {
            expect(screen.getByText('Amlan Acharya')).toBeInTheDocument();
            expect(screen.getByText('Amrit')).toBeInTheDocument();
        });
        expect(mockSearch).toHaveBeenLastCalledWith('k', 'aml', { limit: 20 });
    });

    it('clicking a result selects the user and the Reparse button reparses by their userId', async () => {
        mockSearch.mockResolvedValue([
            { userId: 'user_42', displayName: 'Amlan Acharya', email: 'amlan@x.com', hasResume: true },
        ]);
        mockReparse.mockResolvedValue({ written: 5, skipped: 0, errors: 0 });
        const user = userEvent.setup();
        render(<ReparseUserTab adminKey="k" />);

        await user.type(screen.getByPlaceholderText(/search/i), 'amlan');
        const option = await screen.findByText('Amlan Acharya');
        await user.click(option);

        // The reparse button should be enabled now that a user is selected.
        const reparseBtn = await screen.findByRole('button', { name: /^reparse$/i });
        expect(reparseBtn).not.toBeDisabled();
        await user.click(reparseBtn);

        await waitFor(() => {
            expect(mockReparse).toHaveBeenCalledWith('k', 'user_42', { force: false });
        });
    });

    it('does not call search for queries shorter than 2 chars', async () => {
        mockSearch.mockResolvedValue([]);
        const user = userEvent.setup();
        render(<ReparseUserTab adminKey="k" />);

        await user.type(screen.getByPlaceholderText(/search/i), 'a');
        // Wait past the debounce window.
        await new Promise((r) => setTimeout(r, 350));
        expect(mockSearch).not.toHaveBeenCalled();
    });

    it('keeps the dropdown closed after a user is picked, even past the debounce window', async () => {
        mockSearch.mockResolvedValue([
            { userId: 'user_42', displayName: 'Mark Smith', email: 'mark@x.com', hasResume: false },
        ]);
        const user = userEvent.setup();
        render(<ReparseUserTab adminKey="k" />);

        await user.type(screen.getByPlaceholderText(/search/i), 'Ma');
        const option = await screen.findByText('Mark Smith');
        await user.click(option);

        // Wait long enough for any pending debounced search to fire AND for
        // its setShowDropdown(true) call to render. If the dropdown re-opens,
        // a second occurrence of "Mark Smith" appears (the option element).
        await new Promise((r) => setTimeout(r, 400));

        // The selected-user chip renders the name once. The dropdown row
        // would render it a second time. Assert exactly one occurrence.
        expect(screen.getAllByText('Mark Smith')).toHaveLength(1);
    });

    it('renders per-field detail rows with status from result.fields', async () => {
        mockSearch.mockResolvedValue([
            { userId: 'user_42', displayName: 'Mark', email: 'mark@x.com', hasResume: true },
        ]);
        mockReparse.mockResolvedValue({
            written: 2,
            skipped: 1,
            errors: 1,
            fields: [
                { field: 'experience', status: 'written' },
                { field: 'education',  status: 'written' },
                { field: 'skills',     status: 'skipped' },
                { field: 'languages',  status: 'error', error: 'db unavailable' },
            ],
        });

        const user = userEvent.setup();
        render(<ReparseUserTab adminKey="k" />);

        await user.type(screen.getByPlaceholderText(/search/i), 'mark');
        await user.click(await screen.findByText('Mark'));
        await user.click(await screen.findByRole('button', { name: /^reparse$/i }));

        // Each field shows its name and a status pill.
        await waitFor(() => {
            expect(screen.getByText('experience')).toBeInTheDocument();
        });
        expect(screen.getByText('education')).toBeInTheDocument();
        expect(screen.getByText('skills')).toBeInTheDocument();
        expect(screen.getByText('languages')).toBeInTheDocument();

        // The error row surfaces the error message.
        expect(screen.getByText(/db unavailable/i)).toBeInTheDocument();

        // At least one of each status appears. Counts use getAllByText
        // because the totals card also has "Written"/"Skipped"/"Errors"
        // headers that match case-insensitively.
        expect(screen.getAllByText(/^written$/i).length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText(/^skipped$/i).length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText(/^error$/i).length).toBeGreaterThanOrEqual(1);
    });

    it('renders the actual parsed values for each field row', async () => {
        mockSearch.mockResolvedValue([
            { userId: 'user_42', displayName: 'Mark', email: 'mark@x.com', hasResume: true },
        ]);
        mockReparse.mockResolvedValue({
            written: 2,
            skipped: 1,
            errors: 0,
            fields: [
                {
                    field: 'skills',
                    status: 'written',
                    value: ['Python', 'Docker', 'AWS'],
                },
                {
                    field: 'education',
                    status: 'written',
                    value: [{ college: 'NIT Rourkela', degree: 'M.Tech', major: 'Control & Automation' }],
                },
                {
                    field: 'experience',
                    status: 'skipped',
                    value: [{ role: 'Engineer', name: 'Acme' }],
                    previous: [{ role: 'Manager', name: 'Old Co' }],
                },
            ],
        });

        const user = userEvent.setup();
        render(<ReparseUserTab adminKey="k" />);

        await user.type(screen.getByPlaceholderText(/search/i), 'mark');
        await user.click(await screen.findByText('Mark'));
        await user.click(await screen.findByRole('button', { name: /^reparse$/i }));

        // Written rows surface the actual data (concrete strings, not just status).
        await waitFor(() => {
            expect(screen.getByText(/Python/i)).toBeInTheDocument();
        });
        expect(screen.getByText(/Docker/i)).toBeInTheDocument();
        expect(screen.getByText(/AWS/i)).toBeInTheDocument();
        expect(screen.getByText(/NIT Rourkela/i)).toBeInTheDocument();
        expect(screen.getByText(/M\.Tech/i)).toBeInTheDocument();

        // Skipped row shows BOTH what the parser proposed and what user already had.
        expect(screen.getByText(/Acme/i)).toBeInTheDocument();      // attempted
        expect(screen.getByText(/Old Co/i)).toBeInTheDocument();    // existing
    });

    it('shows "no results" when the search returns []', async () => {
        mockSearch.mockResolvedValue([]);
        const user = userEvent.setup();
        render(<ReparseUserTab adminKey="k" />);

        await user.type(screen.getByPlaceholderText(/search/i), 'zzz');
        await waitFor(() => {
            expect(screen.getByText(/no users match/i)).toBeInTheDocument();
        });
    });
});
