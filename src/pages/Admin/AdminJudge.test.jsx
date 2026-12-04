import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AdminAuthProvider, AdminConfirmProvider } from '../../components/admin';
import AdminJudge from './AdminJudge';

// Mock the api modules so the page mounts without real network.
vi.mock('../../api/adminJobs', () => ({
    adminListJobs: vi.fn(),
    adminSearchUsers: vi.fn(),
}));
vi.mock('../../api/judge', () => ({
    judgeCandidate: vi.fn(),
    judgeLeaderboard: vi.fn(),
    judgeTalentPool: vi.fn(),
    judgeTalentPoolByJdHash: vi.fn().mockResolvedValue({ entries: [], judgedCount: 0, pendingCount: 0 }),
    judgeCandidatesWithResumes: vi.fn(),
    judgeBulkStart: vi.fn(),
    judgeBulkGet: vi.fn(),
    judgeBulkCancel: vi.fn(),
    judgeBulkActive: vi.fn().mockResolvedValue(null),
    judgeBulkRuns: vi.fn().mockResolvedValue({ runs: [], total: 0 }),
    judgeCandidateDetail: vi.fn().mockResolvedValue({
        userId: 'u_1', displayName: 'Alice', phone: '', linkedinUrl: '', githubUrl: '',
        headline: '', resumeMarkdown: '', resumeAvailable: false,
        skills: [], experience: [], education: [], certifications: [], projects: [], languages: [], location: {},
    }),
    judgeJudgmentDetail: vi.fn().mockResolvedValue(null),
    hashJDText: vi.fn().mockResolvedValue('abcdef0123456789'),
}));

const { adminListJobs, adminSearchUsers } = await import('../../api/adminJobs');
const {
    judgeCandidate,
    judgeTalentPool,
    judgeCandidatesWithResumes,
} = await import('../../api/judge');

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
});

function renderPage() {
    return render(
        <MemoryRouter>
            <AdminAuthProvider>
                <AdminConfirmProvider />
                <AdminJudge />
            </AdminAuthProvider>
        </MemoryRouter>,
    );
}

describe('AdminJudge — auth gate', () => {
    it('renders the gate when no admin key is set', () => {
        renderPage();
        // Title rendered by AdminAuthGate
        expect(screen.getByRole('heading', { name: /judge/i })).toBeInTheDocument();
    });
});

describe('AdminJudge — Single Judge tab', () => {
    beforeEach(() => {
        sessionStorage.setItem('adminKey', 'test-key');
        adminListJobs.mockResolvedValue({
            jobs: [
                { id: 1, title: 'Senior Backend', company: 'Acme', location: 'Mumbai', skills: ['Go'] },
                { id: 2, title: 'Frontend', company: 'Beta', location: 'Remote', skills: ['React'] },
            ],
        });
    });

    it('renders Job picker with combobox role', async () => {
        renderPage();
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());
        const comboboxes = screen.getAllByRole('combobox');
        // Two: Job picker + Candidate picker
        expect(comboboxes.length).toBeGreaterThanOrEqual(2);
    });

    it('Candidate picker triggers server search via adminSearchUsers', async () => {
        adminSearchUsers.mockResolvedValue([
            { userId: 'u_1', displayName: 'Alice', email: 'alice@ex.com', hasResume: true },
        ]);

        renderPage();
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        const candInput = screen.getAllByRole('combobox')[1];
        fireEvent.focus(candInput);
        fireEvent.change(candInput, { target: { value: 'ali' } });

        await waitFor(() => {
            expect(adminSearchUsers).toHaveBeenCalledWith('test-key', 'ali', expect.objectContaining({ limit: 12 }));
        }, { timeout: 1000 });
    });

    it('Run Judge button is disabled until both job + candidate selected', async () => {
        renderPage();
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());
        const btn = screen.getByRole('button', { name: /^run judge/i });
        expect(btn).toBeDisabled();
    });
});

describe('AdminJudge — Talent Pool tab', () => {
    beforeEach(() => {
        sessionStorage.setItem('adminKey', 'test-key');
        adminListJobs.mockResolvedValue({
            jobs: [{ id: 42, title: 'Backend', company: 'Adzzat', location: 'Mumbai', skills: [] }],
        });
    });

    it('clicking Judge on a pending row fires judgeCandidate', async () => {
        judgeTalentPool.mockResolvedValue({
            jobId: 42,
            entries: [
                { userId: 'u_pending', displayName: 'Bob', email: 'b@x.com', hasResume: true, status: 'pending' },
            ],
            judgedCount: 0,
            pendingCount: 1,
        });
        judgeCandidate.mockResolvedValue({
            score: 72, verdict: 'Hire', reasoning: ['Solid match'], strengths: [], gaps: [],
            axisResults: [], weightsUsed: { Skills: 0.4, Experience: 0.3, Education: 0.15, Trajectory: 0.15 },
            totalLlmCalls: 7, totalLatency: 0, signals: {},
        });

        renderPage();
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        const jobInput = screen.getByRole('combobox');
        fireEvent.focus(jobInput);
        fireEvent.mouseDown(await screen.findByRole('option'));
        await waitFor(() => expect(judgeTalentPool).toHaveBeenCalled());

        fireEvent.click(screen.getByRole('button', { name: /^judge$/i }));

        await waitFor(() => {
            expect(judgeCandidate).toHaveBeenCalledWith('test-key', expect.objectContaining({
                userId: 'u_pending',
                jobId: 42,
            }));
        });
    });
});

describe('AdminJudge — Talent Pool paste-JD mode', () => {
    beforeEach(() => {
        sessionStorage.setItem('adminKey', 'test-key');
        adminListJobs.mockResolvedValue({
            jobs: [{ id: 42, title: 'Backend', company: 'Adzzat', location: 'Mumbai', skills: [] }],
        });
    });

    it('toggling Paste JD on Talent Pool tab swaps job picker for JD textarea', async () => {
        renderPage();
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        // Find the Paste JD toggle on the pool tab and check it.
        const pasteToggles = screen.getAllByLabelText(/paste jd instead/i);
        // Two toggles exist (Single + Pool). The pool-tab one is the
        // visible one when activeTab='pool'; click the last in DOM
        // order to be safe.
        fireEvent.click(pasteToggles[pasteToggles.length - 1]);

        // Textarea should now be present with our placeholder copy.
        const textarea = await screen.findByPlaceholderText(/paste the full job description here/i);
        expect(textarea).toBeInTheDocument();
    });

    it('Load candidate pool button calls judgeCandidatesWithResumes only when JD is non-empty', async () => {
        judgeCandidatesWithResumes.mockResolvedValue({
            entries: [
                { userId: 'u_a', displayName: 'Alice', email: 'a@x.com' },
                { userId: 'u_b', displayName: 'Bob', email: 'b@x.com' },
            ],
            total: 2,
        });

        renderPage();
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        const pasteToggles = screen.getAllByLabelText(/paste jd instead/i);
        fireEvent.click(pasteToggles[pasteToggles.length - 1]);

        const loadBtn = screen.getByRole('button', { name: /load candidate pool/i });
        // Disabled until JD typed.
        expect(loadBtn).toBeDisabled();

        const textarea = screen.getByPlaceholderText(/paste the full job description here/i);
        fireEvent.change(textarea, { target: { value: 'We need a senior backend engineer.' } });

        await waitFor(() => expect(loadBtn).not.toBeDisabled());
        fireEvent.click(loadBtn);

        await waitFor(() => expect(judgeCandidatesWithResumes).toHaveBeenCalled());
    });

    it('per-row Judge in paste-JD mode fires judgeCandidate with jdText (no jobId)', async () => {
        judgeCandidatesWithResumes.mockResolvedValue({
            entries: [{ userId: 'u_a', displayName: 'Alice', email: 'a@x.com' }],
            total: 1,
        });
        judgeCandidate.mockResolvedValue({
            score: 80, verdict: 'Hire', reasoning: [], strengths: [], gaps: [],
            axisResults: [], weightsUsed: {}, totalLlmCalls: 1, totalLatency: 0, signals: {},
        });

        renderPage();
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        const pasteToggles = screen.getAllByLabelText(/paste jd instead/i);
        fireEvent.click(pasteToggles[pasteToggles.length - 1]);

        const textarea = screen.getByPlaceholderText(/paste the full job description here/i);
        fireEvent.change(textarea, { target: { value: 'Senior Go engineer.' } });
        fireEvent.click(screen.getByRole('button', { name: /load candidate pool/i }));
        await waitFor(() => expect(judgeCandidatesWithResumes).toHaveBeenCalled());

        fireEvent.click(await screen.findByRole('button', { name: /^judge$/i }));

        await waitFor(() => {
            expect(judgeCandidate).toHaveBeenCalled();
        });
        const call = judgeCandidate.mock.calls[0][1];
        expect(call.userId).toBe('u_a');
        expect(call.jdText).toBe('Senior Go engineer.');
        expect(call.jobId).toBeUndefined();
    });

    it('bulk Judge-all in paste-JD mode is enabled and fires judgeBulkStart with jdText', async () => {
        const { judgeBulkStart } = await import('../../api/judge');
        judgeBulkStart.mockResolvedValue({ runId: 99, total: 2 });
        judgeCandidatesWithResumes.mockResolvedValue({
            entries: [
                { userId: 'u_a', displayName: 'Alice', email: 'a@x.com' },
                { userId: 'u_b', displayName: 'Bob', email: 'b@x.com' },
            ],
            total: 2,
        });
        renderPage();
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        const pasteToggles = screen.getAllByLabelText(/paste jd instead/i);
        fireEvent.click(pasteToggles[pasteToggles.length - 1]);

        const textarea = screen.getByPlaceholderText(/paste the full job description here/i);
        fireEvent.change(textarea, { target: { value: 'Senior Go engineer.' } });
        fireEvent.click(screen.getByRole('button', { name: /load candidate pool/i }));
        await waitFor(() => expect(judgeCandidatesWithResumes).toHaveBeenCalled());

        const bulkBtn = await screen.findByRole('button', { name: /judge all 2 candidates/i });
        expect(bulkBtn).not.toBeDisabled();
        fireEvent.click(bulkBtn);

        // Confirm modal appears — click the inner "Run bulk judge" button.
        const confirmBtn = await screen.findByRole('button', { name: /run bulk judge/i });
        fireEvent.click(confirmBtn);

        await waitFor(() => expect(judgeBulkStart).toHaveBeenCalled());
        const callArg = judgeBulkStart.mock.calls[0][1];
        expect(callArg.jdText).toBe('Senior Go engineer.');
        expect(callArg.jobId).toBeUndefined();
    });
});

describe('AdminJudge — bookmarkable run URL (?bulkRunId=N)', () => {
    beforeEach(() => {
        sessionStorage.setItem('adminKey', 'test-key');
        adminListJobs.mockResolvedValue({
            jobs: [{ id: 42, title: 'Backend', company: 'Adzzat', location: 'Mumbai', skills: [] }],
        });
    });

    function renderWithURL(url) {
        return render(
            <MemoryRouter initialEntries={[url]}>
                <AdminAuthProvider>
                    <AdminConfirmProvider />
                    <AdminJudge />
                </AdminAuthProvider>
            </MemoryRouter>,
        );
    }

    it('hydrates a paste-JD run from ?bulkRunId — pool tab + JD textarea + banner', async () => {
        const { judgeBulkGet } = await import('../../api/judge');
        judgeBulkGet.mockResolvedValue({
            id: 99,
            jobId: 0,
            jdText: 'Senior backend engineer wanted.',
            status: 'running',
            total: 100,
            processed: 25,
            cacheHits: 0,
            writes: 25,
            errors: 0,
            estCostUsd: 1.5,
            actualCostUsd: 0.3,
            cancelRequested: false,
            startedAt: '2026-05-12T15:00:00Z',
        });

        renderWithURL('/superadmin/judge?bulkRunId=99');

        // BE is asked for the run by id.
        await waitFor(() => expect(judgeBulkGet).toHaveBeenCalledWith('test-key', 99));

        // JD textarea on the Pool tab is hydrated from run.jdText.
        const textarea = await screen.findByDisplayValue('Senior backend engineer wanted.');
        expect(textarea).toBeInTheDocument();

        // Running banner shows progress from the run row.
        await waitFor(() => expect(screen.getByText(/25 \/ 100/)).toBeInTheDocument());
    });

    it('hydrates a job-mode run from ?bulkRunId — pool tab + selected job + banner', async () => {
        const { judgeBulkGet } = await import('../../api/judge');
        judgeBulkGet.mockResolvedValue({
            id: 42,
            jobId: 42,
            jdText: '',
            status: 'running',
            total: 50,
            processed: 10,
            cacheHits: 0,
            writes: 10,
            errors: 0,
            estCostUsd: 0.75,
            actualCostUsd: 0.15,
            cancelRequested: false,
            startedAt: '2026-05-12T15:00:00Z',
        });

        renderWithURL('/superadmin/judge?bulkRunId=42');

        await waitFor(() => expect(judgeBulkGet).toHaveBeenCalledWith('test-key', 42));

        // Running banner shows.
        await waitFor(() => expect(screen.getByText(/10 \/ 50/)).toBeInTheDocument());
    });

    it('renders the page normally when ?bulkRunId points to a non-existent run', async () => {
        const { judgeBulkGet } = await import('../../api/judge');
        const notFoundErr = new Error('not found');
        notFoundErr.response = { status: 404 };
        judgeBulkGet.mockRejectedValue(notFoundErr);

        renderWithURL('/superadmin/judge?bulkRunId=999');

        await waitFor(() => expect(judgeBulkGet).toHaveBeenCalledWith('test-key', 999));

        // Tabs render, no banner.
        expect(screen.getByRole('button', { name: /single judge/i })).toBeInTheDocument();
        expect(screen.queryByText(/bulk judge in progress/i)).not.toBeInTheDocument();
    });

    it('ignores a malformed ?bulkRunId without fetching', async () => {
        const { judgeBulkGet } = await import('../../api/judge');
        judgeBulkGet.mockClear();

        renderWithURL('/superadmin/judge?bulkRunId=abc');

        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());
        // Malformed id → no GET /bulk/{id} call.
        expect(judgeBulkGet).not.toHaveBeenCalled();
    });
});

describe('AdminJudge — Recent runs panel', () => {
    beforeEach(() => {
        sessionStorage.setItem('adminKey', 'test-key');
        adminListJobs.mockResolvedValue({
            jobs: [{ id: 42, title: 'Backend', company: 'Adzzat', location: 'Mumbai', skills: [] }],
        });
    });

    it('Talent Pool tab renders the Recent runs section with rows from judgeBulkRuns', async () => {
        const { judgeBulkRuns } = await import('../../api/judge');
        judgeBulkRuns.mockResolvedValue({
            runs: [
                {
                    id: 99, jobId: 0, jdText: 'I need finance guy!',
                    status: 'running', total: 200, processed: 25, cacheHits: 0, writes: 25, errors: 0,
                    estCostUsd: 3, actualCostUsd: 0.4, cancelRequested: false,
                    startedAt: '2026-05-12T15:00:00Z',
                },
                {
                    id: 42, jobId: 42, jdText: '',
                    status: 'completed', total: 50, processed: 50, cacheHits: 5, writes: 45, errors: 0,
                    estCostUsd: 0.75, actualCostUsd: 0.68, cancelRequested: false,
                    startedAt: '2026-05-11T10:00:00Z', finishedAt: '2026-05-11T10:12:00Z',
                },
            ],
            total: 2,
        });

        render(
            <MemoryRouter>
                <AdminAuthProvider>
                    <AdminConfirmProvider />
                    <AdminJudge />
                </AdminAuthProvider>
            </MemoryRouter>,
        );
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        // Open Pool tab — the Recent runs panel lives there.
        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        await waitFor(() => expect(judgeBulkRuns).toHaveBeenCalled());

        // Both runs render — the paste-JD one shows its JD preview,
        // the job-mode one shows the job id.
        expect(await screen.findByText(/I need finance guy/i)).toBeInTheDocument();
        expect(screen.getByText(/run #99/i)).toBeInTheDocument();
        expect(screen.getByText(/run #42/i)).toBeInTheDocument();
    });

    it('Open on a job-mode run switches paste-JD toggle OFF (full mode transition)', async () => {
        const { judgeBulkRuns, judgeBulkGet } = await import('../../api/judge');
        judgeBulkRuns.mockResolvedValue({
            runs: [{
                id: 408, jobId: 408, jdText: '',
                status: 'completed', total: 50, processed: 50, cacheHits: 0, writes: 50, errors: 0,
                estCostUsd: 0.75, actualCostUsd: 5.33, cancelRequested: false,
                startedAt: '2026-05-12T10:00:00Z', finishedAt: '2026-05-12T10:30:00Z',
            }],
            total: 1,
        });
        judgeBulkGet.mockResolvedValue({
            id: 408, jobId: 408, jdText: '',
            status: 'completed', total: 50, processed: 50, cacheHits: 0, writes: 50, errors: 0,
            estCostUsd: 0.75, actualCostUsd: 5.33, cancelRequested: false,
            startedAt: '2026-05-12T10:00:00Z', finishedAt: '2026-05-12T10:30:00Z',
        });

        render(
            <MemoryRouter>
                <AdminAuthProvider>
                    <AdminConfirmProvider />
                    <AdminJudge />
                </AdminAuthProvider>
            </MemoryRouter>,
        );
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        // Set up: switch to Pool tab and enable paste-JD with some text.
        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        const pasteToggles = screen.getAllByLabelText(/paste jd instead/i);
        const poolToggle = pasteToggles[pasteToggles.length - 1];
        fireEvent.click(poolToggle);
        const textarea = screen.getByPlaceholderText(/paste the full job description here/i);
        fireEvent.change(textarea, { target: { value: 'My custom JD' } });

        // Now click Open on the job-mode run.
        await waitFor(() => expect(judgeBulkRuns).toHaveBeenCalled());
        const openBtn = await screen.findByRole('button', { name: /open run #408/i });
        fireEvent.click(openBtn);
        await waitFor(() => expect(judgeBulkGet).toHaveBeenCalledWith('test-key', 408));

        // Paste-JD toggle should have flipped OFF, and the JD textarea
        // is no longer visible (job picker is shown instead).
        await waitFor(() => {
            expect(screen.queryByPlaceholderText(/paste the full job description here/i)).not.toBeInTheDocument();
        });
    });

    it('Open on a paste-JD run overwrites textarea with that run\'s JD', async () => {
        const { judgeBulkRuns, judgeBulkGet } = await import('../../api/judge');
        judgeBulkRuns.mockResolvedValue({
            runs: [{
                id: 2, jobId: 0, jdText: 'We are currently onboarding 50 Data Annotators',
                status: 'completed', total: 100, processed: 100, cacheHits: 0, writes: 100, errors: 0,
                estCostUsd: 1.5, actualCostUsd: 1.4, cancelRequested: false,
                startedAt: '2026-05-12T15:00:00Z', finishedAt: '2026-05-12T15:30:00Z',
            }],
            total: 1,
        });
        judgeBulkGet.mockResolvedValue({
            id: 2, jobId: 0, jdText: 'We are currently onboarding 50 Data Annotators',
            status: 'completed', total: 100, processed: 100, cacheHits: 0, writes: 100, errors: 0,
            estCostUsd: 1.5, actualCostUsd: 1.4, cancelRequested: false,
            startedAt: '2026-05-12T15:00:00Z', finishedAt: '2026-05-12T15:30:00Z',
        });

        render(
            <MemoryRouter>
                <AdminAuthProvider>
                    <AdminConfirmProvider />
                    <AdminJudge />
                </AdminAuthProvider>
            </MemoryRouter>,
        );
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());
        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        const pasteToggles = screen.getAllByLabelText(/paste jd instead/i);
        fireEvent.click(pasteToggles[pasteToggles.length - 1]);
        const textarea = screen.getByPlaceholderText(/paste the full job description here/i);
        fireEvent.change(textarea, { target: { value: 'My stale JD' } });

        await waitFor(() => expect(judgeBulkRuns).toHaveBeenCalled());
        const openBtn = await screen.findByRole('button', { name: /open run #2/i });
        fireEvent.click(openBtn);
        await waitFor(() => expect(judgeBulkGet).toHaveBeenCalledWith('test-key', 2));

        // Textarea now shows the run's JD, not the user's stale text.
        await waitFor(() => {
            expect(screen.getByDisplayValue(/onboarding 50 Data Annotators/)).toBeInTheDocument();
        });
        expect(screen.queryByDisplayValue('My stale JD')).not.toBeInTheDocument();
    });

    it('clicking a recent-run row navigates to ?bulkRunId=N', async () => {
        const { judgeBulkRuns, judgeBulkGet } = await import('../../api/judge');
        judgeBulkRuns.mockResolvedValue({
            runs: [{
                id: 77, jobId: 0, jdText: 'pasted jd here',
                status: 'completed', total: 10, processed: 10, cacheHits: 0, writes: 10, errors: 0,
                estCostUsd: 0.15, actualCostUsd: 0.12, cancelRequested: false,
                startedAt: '2026-05-12T10:00:00Z', finishedAt: '2026-05-12T10:05:00Z',
            }],
            total: 1,
        });
        judgeBulkGet.mockResolvedValue({
            id: 77, jobId: 0, jdText: 'pasted jd here',
            status: 'completed', total: 10, processed: 10, cacheHits: 0, writes: 10, errors: 0,
            estCostUsd: 0.15, actualCostUsd: 0.12, cancelRequested: false,
            startedAt: '2026-05-12T10:00:00Z', finishedAt: '2026-05-12T10:05:00Z',
        });

        render(
            <MemoryRouter>
                <AdminAuthProvider>
                    <AdminConfirmProvider />
                    <AdminJudge />
                </AdminAuthProvider>
            </MemoryRouter>,
        );
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());
        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        await waitFor(() => expect(judgeBulkRuns).toHaveBeenCalled());

        // Click the "Open" / "Resume" button on the row.
        const openBtn = await screen.findByRole('button', { name: /open run #77/i });
        fireEvent.click(openBtn);

        // Hydration fetch fires for this runId.
        await waitFor(() => expect(judgeBulkGet).toHaveBeenCalledWith('test-key', 77));
    });
});

describe('AdminJudge — candidate detail drawer wiring', () => {
    beforeEach(() => {
        sessionStorage.setItem('adminKey', 'test-key');
        adminListJobs.mockResolvedValue({
            jobs: [{ id: 42, title: 'Backend', company: 'Adzzat', location: 'Mumbai', skills: [] }],
        });
    });

    it('clicking a Talent Pool row triggers judgeCandidateDetail with that userId', async () => {
        const { judgeCandidateDetail, judgeTalentPool } = await import('../../api/judge');
        judgeCandidateDetail.mockClear();
        judgeTalentPool.mockResolvedValue({
            jobId: 42,
            entries: [
                { userId: 'u_alice', displayName: 'Alice', email: 'alice@ex.com', hasResume: true, status: 'pending' },
            ],
            judgedCount: 0,
            pendingCount: 1,
        });

        render(
            <MemoryRouter>
                <AdminAuthProvider>
                    <AdminConfirmProvider />
                    <AdminJudge />
                </AdminAuthProvider>
            </MemoryRouter>,
        );
        await waitFor(() => expect(adminListJobs).toHaveBeenCalled());

        fireEvent.click(screen.getByRole('button', { name: /talent pool/i }));
        const jobInput = screen.getByRole('combobox');
        fireEvent.focus(jobInput);
        fireEvent.mouseDown(await screen.findByRole('option'));
        await waitFor(() => expect(judgeTalentPool).toHaveBeenCalled());

        // Click the Alice row body (not the Judge button — the row
        // itself opens the drawer).
        fireEvent.click(await screen.findByText('Alice'));

        await waitFor(() => {
            expect(judgeCandidateDetail).toHaveBeenCalledWith('test-key', 'u_alice');
        });
    });
});
