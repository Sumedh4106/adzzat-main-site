import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
    useAdminAuth,
    AdminAuthGate,
    AdminShell,
    AdminPageHeader,
    AdminToolbarButton,
    AdminEmptyState,
    AdminCommandPalette,
    AdminIcon,
    SearchablePicker,
} from '../../components/admin';
import { adminListJobs, adminSearchUsers } from '../../api/adminJobs';
import { judgeCandidate, judgeLeaderboard, judgeTalentPool, judgeTalentPoolByJdHash, judgeCandidatesWithResumes, judgeBulkStart, judgeBulkGet, judgeBulkCancel, judgeBulkActive, judgeBulkRuns, hashJDText } from '../../api/judge';
import { api } from '../../api/client';
import CandidateDetailDrawer from './CandidateDetailDrawer';
import ExportColumnsModal from './ExportColumnsModal';
import { formatAdminError, isUnauthorized } from '../../lib/admin';

// ─────────────────────────────────────────────────────────────────────────────
// Verdict styling
// ─────────────────────────────────────────────────────────────────────────────
const VERDICT_STYLES = {
    StrongHire: { label: 'Strong Hire', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    Hire: { label: 'Hire', cls: 'bg-green-100 text-green-800 border-green-200' },
    LeanNo: { label: 'Lean No', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
    NoHire: { label: 'No Hire', cls: 'bg-red-100 text-red-800 border-red-200' },
    Unknown: { label: 'Needs Review', cls: 'bg-gray-100 text-gray-800 border-gray-200' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components — kept inline because they're only used here.
// ─────────────────────────────────────────────────────────────────────────────

function ScoreGauge({ score, halfWidth }) {
    const display = Math.round(score ?? 0);
    let tint = 'text-red-600';
    if (display >= 85) tint = 'text-emerald-600';
    else if (display >= 70) tint = 'text-green-600';
    else if (display >= 50) tint = 'text-amber-600';
    return (
        <div className="flex flex-col items-center justify-center px-6 py-4">
            <div className={`text-6xl font-bold ${tint}`}>{display}</div>
            <div className="text-xs text-gray-500 mt-1">/ 100</div>
            {halfWidth > 0 && (
                <div className="text-xs text-gray-400 mt-2">±{Math.round(halfWidth)} confidence</div>
            )}
        </div>
    );
}

function VerdictBadge({ verdict }) {
    const v = VERDICT_STYLES[verdict] || VERDICT_STYLES.Unknown;
    return (
        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${v.cls}`}>
            {v.label}
        </span>
    );
}

function BulletList({ title, items, tone = 'neutral' }) {
    if (!items || items.length === 0) return null;
    const toneCls = tone === 'positive'
        ? 'border-emerald-200 bg-emerald-50/50'
        : tone === 'negative'
            ? 'border-red-200 bg-red-50/50'
            : 'border-gray-200 bg-white';
    return (
        <div className={`border rounded-lg p-4 ${toneCls}`}>
            <h4 className="text-xs font-bold uppercase text-gray-700 mb-2 tracking-wide">{title}</h4>
            <ul className="space-y-1.5 text-sm text-gray-800">
                {items.map((it, i) => <li key={`${i}-${it.slice(0, 16)}`}>• {it}</li>)}
            </ul>
        </div>
    );
}

function AxisCard({ axis }) {
    const verdict = VERDICT_STYLES[axis.verdict] || VERDICT_STYLES.Unknown;
    return (
        <div className="border border-gray-200 rounded-lg p-4 bg-white">
            <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-gray-900 capitalize">{axis.axis}</h4>
                <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${verdict.cls}`}>{verdict.label}</span>
                    <span className="text-lg font-bold text-gray-900">{Math.round(axis.score ?? 0)}</span>
                </div>
            </div>
            {axis.reasoning?.length > 0 && (
                <ul className="text-xs text-gray-700 space-y-1 mt-2">
                    {axis.reasoning.map((r, i) => <li key={`${i}-${r.slice(0, 16)}`}>• {r}</li>)}
                </ul>
            )}
        </div>
    );
}

function SignalsPanel({ signals }) {
    if (!signals) return null;
    return (
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50/50">
            <h4 className="text-xs font-bold uppercase text-gray-700 mb-3 tracking-wide">Deterministic Signals</h4>
            <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                    <div className="text-xs text-gray-500">Skill match</div>
                    <div className="font-semibold">{Math.round((signals.skillMatchRatio ?? 0) * 100)}%</div>
                    {signals.skillsMissing?.length > 0 && (
                        <div className="text-xs text-red-600 mt-1">Missing: {signals.skillsMissing.join(', ')}</div>
                    )}
                </div>
                <div>
                    <div className="text-xs text-gray-500">Years</div>
                    <div className="font-semibold">
                        {signals.yearsActual != null ? `${signals.yearsActual} yrs` : '—'}
                        {signals.yearsRequired != null ? ` / ${signals.yearsRequired} req` : ''}
                    </div>
                </div>
                <div>
                    <div className="text-xs text-gray-500">Degree</div>
                    <div className="font-semibold">
                        {signals.degreeRequirement
                            ? `${signals.degreeRequirement} — ${signals.degreeMatched ? 'match' : 'no match'}`
                            : 'not required'}
                    </div>
                </div>
                <div>
                    <div className="text-xs text-gray-500">Location</div>
                    <div className="font-semibold">{signals.locationFit || '—'}</div>
                </div>
            </div>
        </div>
    );
}

function ResultSkeleton() {
    return (
        <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border border-gray-200 rounded-xl p-5 bg-white">
                <div className="h-32 bg-gray-100 rounded-lg" />
                <div className="md:col-span-2 space-y-2">
                    <div className="h-6 bg-gray-100 rounded w-1/2" />
                    <div className="h-4 bg-gray-100 rounded w-full" />
                    <div className="h-4 bg-gray-100 rounded w-5/6" />
                    <div className="h-4 bg-gray-100 rounded w-4/6" />
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="h-32 bg-gray-100 rounded-lg" />
                <div className="h-32 bg-gray-100 rounded-lg" />
            </div>
        </div>
    );
}

// Polished result panel — splits the score from the reasoning column on
// large screens so a hiring manager scanning the result doesn't need to
// scroll. Critic flags pop to the top as a yellow callout because they're
// the most action-relevant signal.
function ResultPanel({ result }) {
    return (
        <div className="space-y-6">
            {/* Critic-flagged callout — top of the panel so it's the
                first thing a reviewer sees when the LLM ensemble found
                a problem with its own draft. */}
            {result.critiques?.length > 0 && (
                <div className="border border-amber-300 bg-amber-50 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                        <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4a2 2 0 00-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                        </svg>
                        <div>
                            <h4 className="text-xs font-bold uppercase text-amber-800 tracking-wide">Critic flagged</h4>
                            <ul className="space-y-1 text-sm text-amber-900 mt-1">
                                {result.critiques.map((c, i) => <li key={`${i}-${c.slice(0, 16)}`}>• {c}</li>)}
                            </ul>
                        </div>
                    </div>
                </div>
            )}

            {result.uncertaintyFlag && !result.critiques?.length && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm">
                    <strong>Needs human review:</strong> {result.uncertaintyReason || 'Confidence is low.'}
                </div>
            )}

            {/* Header card — score gauge + verdict + reasoning, 2-col on lg+. */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border border-gray-200 rounded-xl p-5 bg-white">
                <ScoreGauge score={result.score} halfWidth={result.confidenceHalfWidth} />
                <div className="md:col-span-2 space-y-3">
                    <div className="flex items-center gap-3">
                        <VerdictBadge verdict={result.verdict} />
                        <span className="text-xs text-gray-500">
                            {result.totalLlmCalls} LLM calls · {Math.round((result.totalLatency ?? 0) / 1_000_000)}ms
                        </span>
                    </div>
                    {result.reasoning?.length > 0 && (
                        <ul className="space-y-1.5 text-sm text-gray-800">
                            {result.reasoning.map((r, i) => <li key={`${i}-${r.slice(0, 16)}`}>• {r}</li>)}
                        </ul>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <BulletList title="Strengths" items={result.strengths} tone="positive" />
                <BulletList title="Gaps" items={result.gaps} tone="negative" />
            </div>

            <SignalsPanel signals={result.signals} />

            <div>
                <h4 className="text-sm font-bold text-gray-900 mb-3">Specialist Verdicts</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(result.axisResults || []).map((a, i) => <AxisCard key={`${i}-${a.axis}`} axis={a} />)}
                </div>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Server-side debounced user search hook.
// ─────────────────────────────────────────────────────────────────────────────
function useDebouncedUserSearch(adminKey, query) {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(false);
    useEffect(() => {
        const q = (query || '').trim();
        if (q.length < 2) {
            setUsers([]);
            return;
        }
        let cancelled = false;
        const handle = setTimeout(async () => {
            setLoading(true);
            try {
                const out = await adminSearchUsers(adminKey, q, { limit: 12 });
                if (!cancelled) setUsers(out);
            } catch {
                if (!cancelled) setUsers([]);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, 250);
        return () => { cancelled = true; clearTimeout(handle); };
    }, [adminKey, query]);
    return { users, loading };
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

export default function AdminJudge() {
    // ── Auth ──
    const { adminKey, setKey, signOut } = useAdminAuth();
    const isAuthenticated = !!adminKey;
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const urlBulkRunId = searchParams.get('bulkRunId');

    // ── Tab ──
    const [activeTab, setActiveTab] = useState('single'); // 'single' | 'pool'

    // ── Job picker (shared across tabs) ──
    const [jobs, setJobs] = useState([]);
    const [jobLoadError, setJobLoadError] = useState(null);
    const [selectedJob, setSelectedJob] = useState(null);

    // ── Pasted-JD mode (single-judge tab only) ──
    const [jdText, setJdText] = useState('');
    const [usePastedJD, setUsePastedJD] = useState(false);

    // ── Candidate picker (single-judge tab only) ──
    const [userQuery, setUserQuery] = useState('');
    const [selectedUser, setSelectedUser] = useState(null);
    const { users: userResults, loading: userSearchLoading } = useDebouncedUserSearch(adminKey, userQuery);

    // ── Run state ──
    const [running, setRunning] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [enableCritic, setEnableCritic] = useState(true);

    // ── Overrides ──
    const [showOverrides, setShowOverrides] = useState(false);
    const [weights, setWeights] = useState({ skills: 40, experience: 30, education: 15, trajectory: 15 });
    const [jdOverride, setJdOverride] = useState('');
    const weightsTotal = weights.skills + weights.experience + weights.education + weights.trajectory;

    // ── Leaderboard (single-judge tab) ──
    const [leaderboard, setLeaderboard] = useState([]);
    const [leaderboardLoading, setLeaderboardLoading] = useState(false);
    const [leaderboardError, setLeaderboardError] = useState(null);

    // ── Talent pool (talent-pool tab) ──
    const [talentPool, setTalentPool] = useState({ entries: [], judgedCount: 0, pendingCount: 0 });
    const [talentPoolLoading, setTalentPoolLoading] = useState(false);
    const [talentPoolError, setTalentPoolError] = useState(null);
    const [verdictFilter, setVerdictFilter] = useState('all'); // 'all' | StrongHire | Hire | LeanNo | NoHire

    // ── Talent pool — Paste-JD mode (separate from single-judge tab) ──
    // Kept independent so toggling Paste JD on one tab doesn't reset
    // the other. When poolUsePastedJD is true we fetch the global
    // candidates-with-resumes list (no job scope); per-row Judge fires
    // an ephemeral judgment against poolJdText (no DB persistence).
    const [poolUsePastedJD, setPoolUsePastedJD] = useState(false);
    const [poolJdText, setPoolJdText] = useState('');

    // ── Per-row run state for talent-pool "Run" buttons ──
    const [runningUserId, setRunningUserId] = useState(null);

    // ── Bulk-judge run state ──
    // bulkRun is the polled JudgeRun row, or null when no run is in
    // flight. bulkConfirm holds the cost-confirm modal payload while
    // open. bulkError surfaces network / 409 errors near the button.
    const [bulkRun, setBulkRun] = useState(null);
    const [bulkConfirm, setBulkConfirm] = useState(null);
    const [bulkError, setBulkError] = useState(null);
    const [bulkReprocess, setBulkReprocess] = useState(false);

    // ── Recent runs panel (Pool tab) ──
    // Lets the admin rediscover a run they didn't bookmark. Clicking a
    // row sets ?bulkRunId=<id> and the URL-hydrate effect resumes the
    // banner / JD / job state for that run.
    const [recentRuns, setRecentRuns] = useState([]);
    const [recentRunsLoading, setRecentRunsLoading] = useState(false);

    // ── Candidate detail drawer ──
    // Opens when an admin clicks a candidate row (Talent Pool or
    // Leaderboard). Drawer fetches full profile + resume + judgment
    // detail in one shot. `target` tells the drawer how to look up
    // the judgment side — jobId vs jdHash mirrors the current view.
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailUserId, setDetailUserId] = useState(null);
    const [detailNameHint, setDetailNameHint] = useState('');
    // Cached jd_hash for the currently-pasted JD. Recomputed when
    // poolJdText changes; used by the drawer to look up paste-JD
    // judgments via /api/v1/admin/judge/judgment?jdHash=...
    const [poolJdHashCached, setPoolJdHashCached] = useState('');

    // ── Effects ──

    // Load jobs once authed.
    useEffect(() => {
        if (!isAuthenticated) return;
        let cancelled = false;
        (async () => {
            try {
                const out = await adminListJobs(adminKey, { status: 'active', limit: 200 });
                if (!cancelled) setJobs(out?.jobs ?? []);
            } catch (err) {
                if (!cancelled) setJobLoadError(formatAdminError(err));
                if (isUnauthorized(err)) signOut();
            }
        })();
        return () => { cancelled = true; };
    }, [adminKey, isAuthenticated, signOut]);

    // ── Callbacks ──

    const loadLeaderboard = useCallback(async () => {
        if (usePastedJD || !selectedJob?.id) {
            setLeaderboard([]);
            return;
        }
        setLeaderboardLoading(true);
        setLeaderboardError(null);
        try {
            const out = await judgeLeaderboard(adminKey, Number(selectedJob.id), { limit: 50 });
            setLeaderboard(out?.entries ?? []);
        } catch (err) {
            setLeaderboardError(formatAdminError(err));
            if (isUnauthorized(err)) signOut();
        } finally {
            setLeaderboardLoading(false);
        }
    }, [adminKey, selectedJob, signOut, usePastedJD]);

    const loadTalentPool = useCallback(async () => {
        // Paste-JD mode: only auto-load verdicts when a paste-JD bulk
        // run is in context (i.e., user opened a past run via URL).
        // Without that context, the user is fresh-typing a JD against
        // which no run has happened — auto-fetching would flash the
        // loading state on the "Load candidate pool" button (which is
        // for enumerating users, a separate concern).
        if (poolUsePastedJD) {
            const jdTrimmed = (poolJdText || '').trim();
            const havePasteJDRunContext = !!bulkRun && (!bulkRun.jobId || bulkRun.jobId === 0);
            if (!jdTrimmed || !havePasteJDRunContext) {
                return;
            }
            setTalentPoolLoading(true);
            setTalentPoolError(null);
            try {
                const jdHash = await hashJDText(jdTrimmed);
                const out = await judgeTalentPoolByJdHash(adminKey, jdHash, { limit: 500 });
                setTalentPool({
                    entries: out?.entries ?? [],
                    judgedCount: out?.judgedCount ?? 0,
                    pendingCount: out?.pendingCount ?? 0,
                });
            } catch (err) {
                setTalentPoolError(formatAdminError(err));
                if (isUnauthorized(err)) signOut();
            } finally {
                setTalentPoolLoading(false);
            }
            return;
        }
        if (!selectedJob?.id) {
            setTalentPool({ entries: [], judgedCount: 0, pendingCount: 0 });
            return;
        }
        setTalentPoolLoading(true);
        setTalentPoolError(null);
        try {
            const out = await judgeTalentPool(adminKey, Number(selectedJob.id), { limit: 100 });
            setTalentPool({
                entries: out?.entries ?? [],
                judgedCount: out?.judgedCount ?? 0,
                pendingCount: out?.pendingCount ?? 0,
            });
        } catch (err) {
            setTalentPoolError(formatAdminError(err));
            if (isUnauthorized(err)) signOut();
        } finally {
            setTalentPoolLoading(false);
        }
    }, [adminKey, bulkRun, poolJdText, poolUsePastedJD, selectedJob, signOut]);

    // Paste-JD-mode loader: enumerates every user with a resume (no
    // job scope). All rows are "pending" because no judgments exist
    // without a jobId to key them on. Triggered explicitly via the
    // "Load candidate pool" button so a stray keystroke in the JD
    // textarea doesn't burn an API call.
    const loadPoolCandidates = useCallback(async () => {
        setTalentPoolLoading(true);
        setTalentPoolError(null);
        try {
            // Ask for the whole pool — BE caps at 10k which is far
            // beyond any realistic candidate count. Asking for a small
            // limit silently hid 500+ pool members in earlier builds.
            const out = await judgeCandidatesWithResumes(adminKey, { limit: 5000 });
            const entries = (out?.entries ?? []).map((c) => ({
                userId: c.userId,
                displayName: c.displayName,
                email: c.email,
                hasResume: true,
                status: 'pending',
            }));
            setTalentPool({
                entries,
                judgedCount: 0,
                pendingCount: entries.length,
            });
        } catch (err) {
            setTalentPoolError(formatAdminError(err));
            if (isUnauthorized(err)) signOut();
        } finally {
            setTalentPoolLoading(false);
        }
    }, [adminKey, signOut]);

    // When the user toggles Paste JD on/off, clear stale entries from
    // the prior mode so the UI doesn't misleadingly show pool rows
    // from the previously-selected job (or the global pool in paste
    // mode) after switching.
    useEffect(() => {
        setTalentPool({ entries: [], judgedCount: 0, pendingCount: 0 });
    }, [poolUsePastedJD]);

    // Recompute jd_hash when poolJdText changes. We cache the hash so
    // the drawer can pass it to /judge/judgment without doing the
    // crypto.subtle.digest call on every render.
    useEffect(() => {
        const trimmed = (poolJdText || '').trim();
        if (!trimmed) {
            setPoolJdHashCached('');
            return;
        }
        let cancelled = false;
        (async () => {
            const h = await hashJDText(trimmed);
            if (!cancelled) setPoolJdHashCached(h);
        })();
        return () => { cancelled = true; };
    }, [poolJdText]);

    // Recent runs loader — fetches the latest N runs (any status) so
    // the user can rediscover a run they didn't bookmark.
    const loadRecentRuns = useCallback(async () => {
        setRecentRunsLoading(true);
        try {
            const out = await judgeBulkRuns(adminKey, { limit: 25 });
            setRecentRuns(out?.runs ?? []);
        } catch (err) {
            if (isUnauthorized(err)) signOut();
            // Quiet failure: the panel is a discoverability aid, not a
            // critical path. Surfacing an error would crowd the UI for
            // a temporary network blip.
        } finally {
            setRecentRunsLoading(false);
        }
    }, [adminKey, signOut]);

    // Auto-load recent runs when the Pool tab is active, and refresh
    // whenever a bulk run finishes (so a newly-completed run appears
    // without a manual refresh click).
    useEffect(() => {
        if (activeTab !== 'pool') return;
        loadRecentRuns();
    }, [activeTab, loadRecentRuns]);
    useEffect(() => {
        if (bulkRun && bulkRun.status !== 'running') loadRecentRuns();
    }, [bulkRun, loadRecentRuns]);

    // Auto-load leaderboard / pool when job changes or tab switches.
    useEffect(() => {
        if (activeTab === 'single') loadLeaderboard();
    }, [activeTab, loadLeaderboard]);
    useEffect(() => {
        if (activeTab === 'pool') loadTalentPool();
    }, [activeTab, loadTalentPool]);

    // Hydrate a bulk run from ?bulkRunId=N. When the URL carries an
    // explicit run id, fetch it once and seed activeTab + JD/job
    // context + bulkRun. Bookmarking the URL mid-run lets any admin
    // (sharing the same admin key) reopen the running banner with a
    // single click — no need to re-select a job or re-paste a JD.
    //
    // After hydration, the existing polling effect (the one that
    // polls /bulk/{id} every 2s while running) picks up via the
    // newly-set bulkRun state. The auto-discover effect below is
    // gated on `!urlBulkRunId` so it doesn't race-clobber.
    useEffect(() => {
        if (!isAuthenticated || !urlBulkRunId) return;
        const runID = parseInt(urlBulkRunId, 10);
        if (Number.isNaN(runID) || runID <= 0) return;

        let cancelled = false;
        (async () => {
            try {
                const run = await judgeBulkGet(adminKey, runID);
                if (cancelled || !run) return;
                setActiveTab('pool');
                setBulkRun(run);
                // Always transition the Pool tab fully into the run's
                // mode — don't conditionally preserve the user's prior
                // toggle / textarea / job. Opening Run X means "show
                // me everything about X", which requires switching the
                // page UI into X's mode.
                if (run.jdText) {
                    setPoolUsePastedJD(true);
                    setPoolJdText(run.jdText);
                } else if (run.jobId > 0) {
                    setPoolUsePastedJD(false);
                    // Stub selectedJob with just the id; the upgrade
                    // effect below replaces it with the full job
                    // record once the jobs list loads.
                    setSelectedJob({ id: run.jobId });
                }
            } catch (err) {
                if (cancelled) return;
                if (err?.response?.status === 404) {
                    // Stale URL — drop the param so the next render
                    // shows the empty page rather than a stuck spinner.
                    setSearchParams((prev) => {
                        const next = new URLSearchParams(prev);
                        next.delete('bulkRunId');
                        return next;
                    }, { replace: true });
                } else if (isUnauthorized(err)) {
                    signOut();
                } else {
                    // 5xx / network blip — surface so the user knows
                    // why the URL-restored banner isn't appearing,
                    // rather than silently leaving them with a stuck
                    // ?bulkRunId param.
                    setBulkError(formatAdminError(err));
                }
            }
        })();
        return () => { cancelled = true; };
    }, [adminKey, isAuthenticated, urlBulkRunId, setSearchParams, signOut]);

    // When the jobs list loads after URL hydration seeded only an id,
    // upgrade selectedJob to the full record so the picker label /
    // skills tooltip / leaderboard URL etc render correctly.
    useEffect(() => {
        if (!selectedJob || selectedJob.title || !jobs.length) return;
        const full = jobs.find((j) => j.id === selectedJob.id);
        if (full) setSelectedJob(full);
    }, [jobs, selectedJob]);

    // Resume bulk-run polling on mount / when selectedJob (or paste-JD)
    // changes. The /bulk/active endpoint returns null on no-active-run;
    // we store either the run or null in bulkRun state.
    //
    // In paste-JD mode we look up by the JD's hash (matches BE's
    // HashJD). Empty jdText: no run to resume.
    //
    // Gated on `!urlBulkRunId`: when the URL drives hydration the
    // effect above is authoritative; /bulk/active here would race and
    // can return null for a just-finished run, clobbering the banner.
    useEffect(() => {
        if (urlBulkRunId) return;
        if (activeTab !== 'pool') {
            setBulkRun(null);
            return;
        }
        if (poolUsePastedJD && !poolJdText.trim()) {
            setBulkRun(null);
            return;
        }
        if (!poolUsePastedJD && !selectedJob?.id) {
            setBulkRun(null);
            return;
        }
        let cancelled = false;
        (async () => {
            try {
                let active;
                if (poolUsePastedJD) {
                    const jdHash = await hashJDText(poolJdText);
                    active = await judgeBulkActive(adminKey, { jdHash });
                } else {
                    active = await judgeBulkActive(adminKey, { jobId: Number(selectedJob.id) });
                }
                if (!cancelled) setBulkRun(active);
            } catch (err) {
                if (!cancelled) setBulkError(formatAdminError(err));
                if (isUnauthorized(err)) signOut();
            }
        })();
        return () => { cancelled = true; };
    }, [activeTab, adminKey, poolJdText, poolUsePastedJD, selectedJob, signOut]);

    // Poll /bulk/:id every 2s while a run is in flight. Stops when the
    // run reaches a terminal state, then refreshes the talent pool so
    // the freshly-judged rows appear.
    useEffect(() => {
        if (!bulkRun || bulkRun.status !== 'running') return;
        let cancelled = false;
        const tick = async () => {
            try {
                const got = await judgeBulkGet(adminKey, bulkRun.id);
                if (cancelled) return;
                setBulkRun(got);
                // Run finished — refresh pool + leaderboard.
                if (got.status !== 'running') {
                    loadTalentPool();
                    if (activeTab === 'single') loadLeaderboard();
                }
            } catch (err) {
                if (!cancelled) setBulkError(formatAdminError(err));
            }
        };
        const handle = setInterval(tick, 2000);
        return () => { cancelled = true; clearInterval(handle); };
    }, [bulkRun, adminKey, loadTalentPool, loadLeaderboard, activeTab]);

    const judgeOnce = useCallback(async ({ bypassCache, overrideUserId, overrideJdText } = {}) => {
        const userId = overrideUserId || selectedUser?.userId;
        if (!userId) {
            setError('Pick a candidate first.');
            return null;
        }
        setRunning(true);
        setResult(null);
        setError(null);
        try {
            const payload = { userId, enableCritic, bypassCache: !!bypassCache };
            // overrideJdText wins — used when invoking from the
            // Talent Pool tab in paste-JD mode (ephemeral judgment,
            // no jobId).
            if (overrideJdText && overrideJdText.trim()) {
                payload.jdText = overrideJdText.trim();
            } else if (usePastedJD) {
                payload.jdText = jdText.trim();
            } else if (selectedJob?.id) {
                payload.jobId = Number(selectedJob.id);
                if (jdOverride.trim()) payload.jdText = jdOverride.trim();
            }
            if (showOverrides && weightsTotal > 0) {
                payload.weights = {
                    skills: weights.skills / 100,
                    experience: weights.experience / 100,
                    education: weights.education / 100,
                    trajectory: weights.trajectory / 100,
                };
            }
            const out = await judgeCandidate(adminKey, payload);
            setResult(out);
            // Refresh both lists since either may have new data.
            if (selectedJob?.id) {
                if (activeTab === 'single') loadLeaderboard();
                if (activeTab === 'pool') loadTalentPool();
            }
            return out;
        } catch (err) {
            setError(formatAdminError(err));
            if (isUnauthorized(err)) signOut();
            return null;
        } finally {
            setRunning(false);
        }
    }, [activeTab, adminKey, enableCritic, jdOverride, jdText, loadLeaderboard, loadTalentPool, selectedJob, selectedUser, showOverrides, signOut, usePastedJD, weights, weightsTotal]);

    const canJudge = useMemo(() => {
        if (!selectedUser?.userId) return false;
        if (usePastedJD) return jdText.trim().length > 0;
        return !!selectedJob?.id;
    }, [selectedUser, usePastedJD, jdText, selectedJob]);

    const handleJudge = useCallback(() => {
        if (!canJudge) return;
        return judgeOnce({ bypassCache: false });
    }, [canJudge, judgeOnce]);

    const handleRejudge = useCallback(() => {
        if (!canJudge) return;
        return judgeOnce({ bypassCache: true });
    }, [canJudge, judgeOnce]);

    // From the talent-pool table — fire a single-candidate judgment.
    // Sets per-row spinner via runningUserId, switches active tab to
    // single so the result panel becomes visible after.
    //
    // Two modes:
    //   - Job mode: judges entry vs selectedJob (cached + persisted).
    //   - Paste-JD mode: judges entry vs poolJdText (ephemeral — no
    //     jobId means the BE skips persistence per makeJudgeRunner).
    const handleRunForUser = useCallback(async (entry, { bypassCache = false } = {}) => {
        if (poolUsePastedJD && !poolJdText.trim()) {
            setTalentPoolError('Paste a JD above before judging.');
            return;
        }
        const inPasteMode = poolUsePastedJD && poolJdText.trim().length > 0;
        if (!inPasteMode && !selectedJob?.id) return;
        setRunningUserId(entry.userId);
        // Hydrate selectedUser so the single-judge tab shows the right
        // candidate after we switch over.
        setSelectedUser({ userId: entry.userId, displayName: entry.displayName, email: entry.email });
        // When transitioning to single tab from paste-JD mode, sync the
        // JD state so the user sees what they're judging against.
        if (inPasteMode) {
            setUsePastedJD(true);
            setJdText(poolJdText);
        }
        setActiveTab('single');
        await judgeOnce({
            bypassCache,
            overrideUserId: entry.userId,
            overrideJdText: inPasteMode ? poolJdText : undefined,
        });
        setRunningUserId(null);
    }, [judgeOnce, poolJdText, poolUsePastedJD, selectedJob]);

    // Open the cost-confirm modal. We use a constant per-user estimate
    // (~$0.015 nano) because the BE estimate is also constant-fallback
    // when no history exists; matching it client-side avoids a round-
    // trip just to fetch a number. When BE history-aware estimate
    // lands, swap this for a server-pulled value.
    const openBulkConfirm = useCallback(() => {
        const inPaste = poolUsePastedJD && poolJdText.trim().length > 0;
        if (!inPaste && !selectedJob?.id) return;
        const pool = talentPool.entries || [];
        // In paste-JD mode all rows are "pending" (no persistence) so
        // target = pool.length regardless of reprocess.
        const target = inPaste
            ? pool.length
            : (bulkReprocess ? pool.length : (talentPool.pendingCount || 0));
        if (target === 0) {
            setBulkError(inPaste
                ? 'Load the candidate pool first.'
                : 'Nothing to judge — pool is fully covered at this prompt version.');
            return;
        }
        setBulkConfirm({ count: target, estCostUsd: target * 0.015 });
        setBulkError(null);
    }, [poolJdText, poolUsePastedJD, selectedJob, talentPool, bulkReprocess]);

    const handleBulkStart = useCallback(async () => {
        const inPaste = poolUsePastedJD && poolJdText.trim().length > 0;
        if (!inPaste && !selectedJob?.id) return;
        setBulkError(null);
        try {
            const out = inPaste
                ? await judgeBulkStart(adminKey, { jdText: poolJdText.trim() })
                : await judgeBulkStart(adminKey, { jobId: Number(selectedJob.id), reprocess: bulkReprocess });
            // Seed bulkRun so the polling effect kicks in. The first
            // poll tick (~2s) will replace this stub with the real row.
            setBulkRun({
                id: out.runId,
                jobId: inPaste ? 0 : Number(selectedJob.id),
                jdText: inPaste ? poolJdText.trim() : undefined,
                status: 'running',
                total: out.total,
                processed: 0,
                cacheHits: 0,
                writes: 0,
                errors: 0,
                estCostUsd: out.total * 0.015,
                actualCostUsd: 0,
                cancelRequested: false,
                startedAt: new Date().toISOString(),
            });
            // Stamp the runId into the URL so this tab is now a
            // bookmarkable handle on the live run. replace:true keeps
            // the browser-history footprint small (the user didn't
            // intentionally navigate; the URL is just resuming-state).
            setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set('bulkRunId', String(out.runId));
                return next;
            }, { replace: true });
            setBulkConfirm(null);
        } catch (err) {
            const msg = err?.response?.status === 409
                ? 'A bulk run is already active for this target. Refresh to see its progress.'
                : formatAdminError(err);
            setBulkError(msg);
            setBulkConfirm(null);
            if (isUnauthorized(err)) signOut();
        }
    }, [adminKey, bulkReprocess, poolJdText, poolUsePastedJD, selectedJob, signOut]);

    // Click a row in the Recent runs panel — stamps ?bulkRunId=N into
    // the URL; the existing hydrate effect picks up and resumes the
    // banner / JD / job state for that run.
    const handleOpenRecentRun = useCallback((runID) => {
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set('bulkRunId', String(runID));
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    // Open the candidate detail drawer for a clicked row. Display
    // name is a hint shown while the BE fetch is in flight.
    const handleShowDetail = useCallback((userId, displayName) => {
        if (!userId) return;
        setDetailUserId(userId);
        setDetailNameHint(displayName || '');
        setDetailOpen(true);
    }, []);

    // Memoise the drawer's target so the drawer's load effect doesn't
    // see a fresh object identity on every parent render — that would
    // cause it to refetch on any unrelated parent state change
    // (poll tick, filter typing, etc) while the drawer is open.
    const detailTarget = useMemo(() => {
        if (poolUsePastedJD) {
            return poolJdHashCached ? { jdHash: poolJdHashCached } : undefined;
        }
        return selectedJob?.id ? { jobId: Number(selectedJob.id) } : undefined;
    }, [poolUsePastedJD, poolJdHashCached, selectedJob?.id]);

    const [exportingCSV, setExportingCSV] = useState(false);
    const [showExportModal, setShowExportModal] = useState(false);

    // Download judged-talent-pool rows as CSV. Server streams the
    // file with a Content-Disposition: attachment header; we use the
    // axios blob path so the X-Admin-Key header is carried. `columns`
    // is the recruiter's column selection from ExportColumnsModal —
    // forwarded as the ?columns= filter so the file holds only the
    // fields they ticked.
    const handleExportCSV = useCallback(async (columns) => {
        // Decide which target shape to export. Mirrors detailTarget
        // but inline so we can also handle the "no target" case
        // (button stays disabled in that case anyway).
        const params = poolUsePastedJD
            ? (poolJdHashCached ? { jdHash: poolJdHashCached } : null)
            : (selectedJob?.id ? { jobId: Number(selectedJob.id) } : null);
        if (!params) return;
        // Apply the current verdict filter so the CSV matches what the
        // recruiter sees on screen. 'all' means no server-side filter.
        if (verdictFilter && verdictFilter !== 'all') {
            params.verdict = verdictFilter;
        }
        // Forward the chosen columns; omitting the param lets the BE
        // fall back to its full default set.
        if (Array.isArray(columns) && columns.length > 0) {
            params.columns = columns.join(',');
        }
        setExportingCSV(true);
        try {
            const response = await api.get('/api/v1/admin/judge/talent-pool.csv', {
                headers: { 'X-Admin-Key': adminKey },
                params,
                responseType: 'blob',
            });
            const url = URL.createObjectURL(response.data);
            const a = document.createElement('a');
            a.href = url;
            const targetSuffix = poolUsePastedJD
                ? `paste-jd-${poolJdHashCached}`
                : `job-${selectedJob.id}`;
            // Mirror the BE filename — include the verdict bucket when
            // filtering so the user can keep all 4 buckets in their
            // Downloads without collisions.
            const verdictSuffix = params.verdict ? `-${params.verdict}` : '';
            a.download = `judge-results-${targetSuffix}${verdictSuffix}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            setShowExportModal(false);
        } catch (err) {
            if (isUnauthorized(err)) {
                signOut();
            } else {
                setTalentPoolError(formatAdminError(err));
            }
        } finally {
            setExportingCSV(false);
        }
    }, [adminKey, poolJdHashCached, poolUsePastedJD, selectedJob, signOut, verdictFilter]);

    const handleBulkDismiss = useCallback(() => {
        setBulkRun(null);
        // Drop the runId so the URL stops pointing at a finished run.
        // Without this, a refresh would re-hydrate the just-dismissed
        // banner from /bulk/{id}.
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.delete('bulkRunId');
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    const handleBulkCancel = useCallback(async () => {
        if (!bulkRun?.id) return;
        try {
            await judgeBulkCancel(adminKey, bulkRun.id);
            // Optimistically mark the local copy. The next poll tick
            // will pick up the actual cancelled status from the BE.
            setBulkRun((cur) => cur ? { ...cur, cancelRequested: true } : cur);
        } catch (err) {
            setBulkError(formatAdminError(err));
            if (isUnauthorized(err)) signOut();
        }
    }, [adminKey, bulkRun, signOut]);

    const handleReset = useCallback(() => {
        setSelectedJob(null);
        setJdText('');
        setUsePastedJD(false);
        setPoolJdText('');
        setPoolUsePastedJD(false);
        setUserQuery('');
        setSelectedUser(null);
        setResult(null);
        setError(null);
    }, []);

    // Memo'd BEFORE the auth gate's early-return so the hook order is
    // identical on every render — react-hooks/rules-of-hooks.
    const filteredPool = useMemo(() => {
        if (verdictFilter === 'all') return talentPool.entries;
        return talentPool.entries.filter((e) => e.status === 'judged' && e.verdict === verdictFilter);
    }, [talentPool.entries, verdictFilter]);

    // ── Auth gate ──

    if (!isAuthenticated) {
        return (
            <AdminAuthGate
                title="Judge"
                subtitle="Enter your admin key to score candidates against job descriptions."
                onAuthenticate={async (key) => {
                    const res = await adminListJobs(key, { limit: 1 });
                    if (!res || typeof res !== 'object') {
                        throw new Error('Invalid response from server.');
                    }
                    setKey(key);
                }}
            />
        );
    }

    // ── Render ──

    return (
        <AdminShell>
            <AdminPageHeader
                title="Candidate ↔ Job Judge"
                description="Score how well a candidate fits a job description using the multi-pass LLM ensemble."
                right={
                    <div className="flex items-center gap-2">
                        <AdminToolbarButton variant="ghost" size="sm" onClick={() => triggerCmdK()} title="Command palette (⌘K)">⌘K</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/blogs')}>Blog</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/ranker')}>Ranker</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/jobs')}>Jobs</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/admin/companies')}>Companies</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/resume-parser')}>Resume parser</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/verifications')}>Verifications</AdminToolbarButton>
                        <AdminToolbarButton onClick={handleReset}>Reset</AdminToolbarButton>
                    </div>
                }
            />

            {jobLoadError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                    Failed to load jobs: {jobLoadError}
                </div>
            )}

            {/* Tabs */}
            <div className="border-b border-gray-200 mb-6">
                <nav className="flex gap-6" aria-label="Tabs">
                    {[
                        { id: 'single', label: 'Single Judge', desc: 'Score one candidate against one JD' },
                        { id: 'pool', label: 'Talent Pool', desc: 'Top candidates from your pool for a JD' },
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={`pb-3 px-1 text-sm font-semibold border-b-2 transition ${activeTab === t.id ? 'border-brand-navy text-brand-navy' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                            aria-current={activeTab === t.id ? 'page' : undefined}
                        >
                            {t.label}
                        </button>
                    ))}
                </nav>
            </div>

            {/* ── SINGLE JUDGE TAB ── */}
            {activeTab === 'single' && (
                <div>
                    {/* Pickers */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                        <div className="border border-gray-200 rounded-xl p-5 bg-white">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-bold text-gray-900">Job</h3>
                                <label className="flex items-center gap-1.5 text-xs text-gray-600">
                                    <input
                                        type="checkbox"
                                        checked={usePastedJD}
                                        onChange={(e) => setUsePastedJD(e.target.checked)}
                                        className="rounded"
                                    />
                                    Paste JD instead
                                </label>
                            </div>
                            {!usePastedJD ? (
                                <SearchablePicker
                                    items={jobs}
                                    value={selectedJob}
                                    onChange={setSelectedJob}
                                    getKey={(j) => j.id}
                                    getLabel={(j) => j.title || '(untitled)'}
                                    getSecondary={(j) => [j.company, j.location].filter(Boolean).join(' · ')}
                                    getSearchableText={(j) => `${j.title || ''} ${j.company || ''} ${j.location || ''} ${(j.skills || []).join(' ')}`}
                                    placeholder="Search jobs by title, company, location…"
                                    emptyText={jobs.length === 0 ? 'No active jobs loaded' : 'No matches'}
                                    ariaLabel="Job picker"
                                />
                            ) : (
                                <textarea
                                    value={jdText}
                                    onChange={(e) => setJdText(e.target.value)}
                                    placeholder="Paste the full job description here…"
                                    rows={8}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-1 focus:ring-brand-navy font-mono"
                                />
                            )}
                            {selectedJob && !usePastedJD && (
                                <div className="mt-3 text-xs text-gray-500 space-y-1">
                                    <div><strong>Skills:</strong> {selectedJob.skills?.length ? selectedJob.skills.join(', ') : '—'}</div>
                                    {selectedJob.location && <div><strong>Location:</strong> {selectedJob.location}</div>}
                                </div>
                            )}
                        </div>

                        <div className="border border-gray-200 rounded-xl p-5 bg-white">
                            <h3 className="text-sm font-bold text-gray-900 mb-3">Candidate</h3>
                            <SearchablePicker
                                items={userResults}
                                value={selectedUser}
                                onChange={setSelectedUser}
                                getKey={(u) => u.userId}
                                getLabel={(u) => u.displayName || u.email || u.userId}
                                getSecondary={(u) => u.email}
                                onQueryChange={setUserQuery}
                                placeholder="Search by name or email (min 2 chars)…"
                                emptyText={userQuery.trim().length < 2 ? 'Type to search…' : 'No matches'}
                                loading={userSearchLoading}
                                ariaLabel="Candidate picker"
                            />
                            {selectedUser && (
                                <div className="mt-2 text-xs text-gray-500">
                                    <strong>{selectedUser.displayName || '(no name)'}</strong> — {selectedUser.email} — <code className="text-[10px]">{selectedUser.userId}</code>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Run controls */}
                    <div className="flex flex-wrap items-center gap-4 mb-3">
                        <button
                            type="button"
                            onClick={handleJudge}
                            disabled={!canJudge || running}
                            className="px-5 py-2.5 bg-brand-navy text-white text-sm font-bold rounded-lg shadow-sm hover:bg-brand-navy-light transition disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {running ? 'Judging… (15-30s)' : 'Run Judge'}
                        </button>
                        <label className="flex items-center gap-2 text-xs text-gray-600">
                            <input
                                type="checkbox"
                                checked={enableCritic}
                                onChange={(e) => setEnableCritic(e.target.checked)}
                                className="rounded"
                            />
                            Enable critic + refine pass (recommended)
                        </label>
                        <button
                            type="button"
                            onClick={() => setShowOverrides((s) => !s)}
                            className="ml-auto text-xs text-gray-600 hover:text-gray-900 underline"
                        >
                            {showOverrides ? 'Hide advanced overrides' : 'Show advanced overrides'}
                        </button>
                    </div>

                    {showOverrides && (
                        <div className="mb-6 border border-gray-200 rounded-xl p-5 bg-gray-50/50">
                            <h3 className="text-sm font-bold text-gray-900 mb-3">Advanced Overrides</h3>
                            <p className="text-xs text-gray-500 mb-4">
                                Tweak axis weights or extend the JD text. Engine normalises weights so absolute numbers don't matter — only the ratios. Re-judge runs with bypassCache=true.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                {[
                                    { key: 'skills', label: 'Skills' },
                                    { key: 'experience', label: 'Experience' },
                                    { key: 'education', label: 'Education' },
                                    { key: 'trajectory', label: 'Trajectory' },
                                ].map(({ key, label }) => {
                                    const inputId = `weight-slider-${key}`;
                                    return (
                                        <div key={key}>
                                            <div className="flex items-center justify-between mb-1">
                                                <label htmlFor={inputId} className="text-xs font-medium text-gray-700">{label}</label>
                                                <span className="text-xs text-gray-500">
                                                    {weights[key]} {weightsTotal > 0 ? `(${Math.round((weights[key] / weightsTotal) * 100)}%)` : ''}
                                                </span>
                                            </div>
                                            <input
                                                id={inputId}
                                                type="range"
                                                min={0}
                                                max={100}
                                                step={5}
                                                value={weights[key]}
                                                onChange={(e) => setWeights((w) => ({ ...w, [key]: Number(e.target.value) }))}
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                aria-valuenow={weights[key]}
                                                className="w-full"
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">
                                    JD override / extra context (appended to the selected job's description)
                                </label>
                                <textarea
                                    value={jdOverride}
                                    onChange={(e) => setJdOverride(e.target.value)}
                                    placeholder="Optional. e.g. 'Specifically looking for someone who has worked on payments infra at scale.'"
                                    rows={3}
                                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-1 focus:ring-brand-navy font-mono"
                                />
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                            {error}
                        </div>
                    )}

                    {running ? (
                        <ResultSkeleton />
                    ) : result ? (
                        <>
                            <ResultPanel result={result} />
                            {/* Re-judge bar */}
                            <div className="flex items-center gap-3 pt-4 mt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={handleRejudge}
                                    disabled={!canJudge || running}
                                    className="px-4 py-2 bg-white border border-brand-navy text-brand-navy text-xs font-bold rounded-lg hover:bg-brand-navy hover:text-white transition disabled:opacity-60"
                                >
                                    Re-judge (bypass cache)
                                </button>
                                {!showOverrides && (
                                    <button
                                        type="button"
                                        onClick={() => setShowOverrides(true)}
                                        className="text-xs text-gray-600 hover:text-gray-900 underline"
                                    >
                                        Open weights + JD overrides
                                    </button>
                                )}
                                {result.weightsUsed && (
                                    <span className="ml-auto text-xs text-gray-500">
                                        Weights — Skills {Math.round((result.weightsUsed.Skills ?? 0) * 100)}% · Exp {Math.round((result.weightsUsed.Experience ?? 0) * 100)}% · Edu {Math.round((result.weightsUsed.Education ?? 0) * 100)}% · Traj {Math.round((result.weightsUsed.Trajectory ?? 0) * 100)}%
                                    </span>
                                )}
                            </div>
                        </>
                    ) : (
                        <AdminEmptyState
                            title="No judgment yet"
                            description="Pick a job and a candidate, then click Run Judge."
                        />
                    )}

                    {/* Leaderboard for the selected job */}
                    {selectedJob?.id && !usePastedJD && (
                        <div className="mt-8">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-bold text-gray-900">
                                    Leaderboard — <span className="text-gray-500 font-normal">{selectedJob.title} @ {selectedJob.company}</span>
                                </h3>
                                <button
                                    type="button"
                                    onClick={loadLeaderboard}
                                    disabled={leaderboardLoading}
                                    className="text-xs text-gray-600 hover:text-gray-900 underline disabled:opacity-50"
                                >
                                    {leaderboardLoading ? 'Refreshing…' : 'Refresh'}
                                </button>
                            </div>
                            {leaderboardError && (
                                <div className="p-2 mb-2 rounded bg-red-50 border border-red-200 text-red-700 text-xs">{leaderboardError}</div>
                            )}
                            {leaderboard.length === 0 ? (
                                <div className="text-xs text-gray-500 italic">No judgments persisted for this job yet — run one above to populate, or open the Talent Pool tab.</div>
                            ) : (
                                <LeaderboardTable
                                    rows={leaderboard}
                                    selectedUserId={selectedUser?.userId}
                                    jobTitle={selectedJob?.title}
                                    onShowDetail={handleShowDetail}
                                />
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ── TALENT POOL TAB ── */}
            {activeTab === 'pool' && (
                <div>
                    <div className="border border-gray-200 rounded-xl p-5 bg-white mb-6">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-gray-900">
                                {poolUsePastedJD ? 'Paste a job description' : 'Pick a job'}
                            </h3>
                            <label className="flex items-center gap-1.5 text-xs text-gray-600">
                                <input
                                    type="checkbox"
                                    checked={poolUsePastedJD}
                                    onChange={(e) => setPoolUsePastedJD(e.target.checked)}
                                    className="rounded"
                                />
                                Paste JD instead
                            </label>
                        </div>
                        {!poolUsePastedJD ? (
                            <SearchablePicker
                                items={jobs}
                                value={selectedJob}
                                onChange={setSelectedJob}
                                getKey={(j) => j.id}
                                getLabel={(j) => j.title || '(untitled)'}
                                getSecondary={(j) => [j.company, j.location].filter(Boolean).join(' · ')}
                                getSearchableText={(j) => `${j.title || ''} ${j.company || ''} ${j.location || ''} ${(j.skills || []).join(' ')}`}
                                placeholder="Search jobs by title, company, location…"
                                emptyText={jobs.length === 0 ? 'No active jobs loaded' : 'No matches'}
                                ariaLabel="Job picker"
                            />
                        ) : (
                            <>
                                <textarea
                                    value={poolJdText}
                                    onChange={(e) => setPoolJdText(e.target.value)}
                                    placeholder="Paste the full job description here — we'll score every candidate in your pool against it…"
                                    rows={6}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-1 focus:ring-brand-navy font-mono"
                                />
                                <div className="mt-2 text-xs text-gray-500">
                                    Per-candidate Judge runs against this JD on demand. Bulk-judge scores the whole pool — judgments are ephemeral in paste-JD mode (not persisted to the leaderboard).
                                </div>
                                <div className="mt-2">
                                    <button
                                        type="button"
                                        onClick={loadPoolCandidates}
                                        disabled={talentPoolLoading || !poolJdText.trim()}
                                        className="text-xs px-3 py-1 border border-gray-200 rounded-md hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        {talentPoolLoading ? 'Loading…' : 'Load candidate pool'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Recent bulk runs — discoverability for runs that
                        weren't bookmarked. Always visible on the Pool
                        tab so the user can navigate to a past run
                        without having to pick a job or paste a JD. */}
                    <RecentRunsPanel
                        runs={recentRuns}
                        loading={recentRunsLoading}
                        onOpen={handleOpenRecentRun}
                        onRefresh={loadRecentRuns}
                    />

                    {(!poolUsePastedJD && !selectedJob) ? (
                        <AdminEmptyState
                            title="Pick a job to see your talent pool"
                            description="Choose a job above and we'll show every candidate with a resume, judged or not."
                        />
                    ) : (poolUsePastedJD && !poolJdText.trim()) ? (
                        <AdminEmptyState
                            title="Paste a JD to load your candidate pool"
                            description="Drop a job description above and click Load candidate pool — we'll list everyone you can judge against it."
                        />
                    ) : (
                        <div>
                            {/* Bulk-judge banner — appears above the
                                counters when a run is in flight or just
                                completed/failed. */}
                            {bulkRun && <BulkRunBanner run={bulkRun} onCancel={handleBulkCancel} onDismiss={handleBulkDismiss} />}
                            {bulkError && (
                                <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                                    {bulkError}
                                </div>
                            )}

                            {/* Counters + filters */}
                            <div className="flex flex-wrap items-center gap-3 mb-4">
                                <div className="text-sm text-gray-700">
                                    {poolUsePastedJD ? (
                                        <><strong>{talentPool.pendingCount}</strong> candidates with resumes</>
                                    ) : (
                                        <><strong>{talentPool.judgedCount}</strong> judged · <strong>{talentPool.pendingCount}</strong> pending</>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={openBulkConfirm}
                                    disabled={(!!bulkRun && bulkRun.status === 'running') || talentPool.pendingCount === 0}
                                    className="px-4 py-2 bg-brand-navy text-white text-xs font-bold rounded-lg shadow-sm hover:bg-brand-navy-light transition disabled:opacity-50 disabled:cursor-not-allowed"
                                    title={talentPool.pendingCount === 0
                                        ? (poolUsePastedJD ? 'Load the candidate pool first' : 'No pending candidates to judge')
                                        : undefined}
                                >
                                    {poolUsePastedJD
                                        ? `Judge all ${talentPool.pendingCount} candidates (~$${(talentPool.pendingCount * 0.015).toFixed(2)})`
                                        : `Judge all ${talentPool.pendingCount} pending (~$${(talentPool.pendingCount * 0.015).toFixed(2)})`}
                                </button>
                                {!poolUsePastedJD && (
                                    <label className="flex items-center gap-1.5 text-xs text-gray-600">
                                        <input
                                            type="checkbox"
                                            checked={bulkReprocess}
                                            onChange={(e) => setBulkReprocess(e.target.checked)}
                                            className="rounded"
                                        />
                                        Reprocess (re-judge already-judged too)
                                    </label>
                                )}
                                <ExportCSVButton
                                    onClick={() => setShowExportModal(true)}
                                    exporting={exportingCSV}
                                    judgedTotal={talentPool.judgedCount}
                                    filteredRows={filteredPool}
                                    verdictFilter={verdictFilter}
                                />
                                <div className="ml-auto flex items-center gap-2 text-xs">
                                    <span className="text-gray-500">Filter:</span>
                                    {[
                                        { id: 'all', label: 'All' },
                                        { id: 'StrongHire', label: 'Strong Hire' },
                                        { id: 'Hire', label: 'Hire' },
                                        { id: 'LeanNo', label: 'Lean No' },
                                        { id: 'NoHire', label: 'No Hire' },
                                    ].map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => setVerdictFilter(f.id)}
                                            className={`px-2 py-1 rounded-full border ${verdictFilter === f.id ? 'bg-brand-navy text-white border-brand-navy' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={poolUsePastedJD ? loadPoolCandidates : loadTalentPool}
                                        disabled={talentPoolLoading || (poolUsePastedJD && !poolJdText.trim())}
                                        className="ml-2 text-gray-600 hover:text-gray-900 underline disabled:opacity-50"
                                    >
                                        {talentPoolLoading ? 'Loading…' : 'Refresh'}
                                    </button>
                                </div>
                            </div>

                            {talentPoolError && (
                                <div className="p-2 mb-2 rounded bg-red-50 border border-red-200 text-red-700 text-xs">{talentPoolError}</div>
                            )}

                            <TalentPoolTable
                                rows={filteredPool}
                                onRunJudgment={handleRunForUser}
                                runningUserId={runningUserId}
                                jobTitle={selectedJob?.title}
                                onShowDetail={handleShowDetail}
                            />
                        </div>
                    )}
                </div>
            )}

            {bulkConfirm && (
                <BulkConfirmModal
                    count={bulkConfirm.count}
                    estCostUsd={bulkConfirm.estCostUsd}
                    reprocess={bulkReprocess}
                    onCancel={() => setBulkConfirm(null)}
                    onConfirm={handleBulkStart}
                />
            )}

            <CandidateDetailDrawer
                open={detailOpen}
                onClose={() => setDetailOpen(false)}
                userId={detailUserId}
                displayNameHint={detailNameHint}
                adminKey={adminKey}
                onSignOut={signOut}
                target={detailTarget}
            />

            {showExportModal && (
                <ExportColumnsModal
                    open
                    onClose={() => setShowExportModal(false)}
                    onExport={handleExportCSV}
                    exporting={exportingCSV}
                    count={verdictFilter && verdictFilter !== 'all'
                        ? filteredPool.length
                        : talentPool.judgedCount}
                    verdictFilter={verdictFilter}
                />
            )}

            <AdminCommandPalette
                actions={[
                    { id: 'tab-single', group: 'Tabs', label: 'Switch to Single Judge', icon: <AdminIcon name="users" />, onSelect: () => setActiveTab('single') },
                    { id: 'tab-pool', group: 'Tabs', label: 'Switch to Talent Pool', icon: <AdminIcon name="sparkles" />, onSelect: () => setActiveTab('pool') },
                    { id: 'reset', group: 'Actions', label: 'Reset selections', icon: <AdminIcon name="refresh" />, onSelect: handleReset },
                    { id: 'go-blog', group: 'Navigate', label: 'Go to Blog', hint: '/superadmin/blogs', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/blogs') },
                    { id: 'go-ranker', group: 'Navigate', label: 'Go to Ranker', hint: '/superadmin/ranker', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/ranker') },
                    { id: 'go-jobs', group: 'Navigate', label: 'Go to Jobs', hint: '/superadmin/jobs', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/jobs') },
                    { id: 'go-companies', group: 'Navigate', label: 'Go to Companies', hint: '/admin/companies', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/admin/companies') },
                    { id: 'go-parser', group: 'Navigate', label: 'Go to Resume parser', hint: '/superadmin/resume-parser', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/resume-parser') },
                    { id: 'go-analytics', group: 'Navigate', label: 'Go to Analytics', hint: '/superadmin/analytics', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/analytics') },
                    { id: 'go-verifications', group: 'Navigate', label: 'Go to Verifications', hint: '/superadmin/verifications', icon: <AdminIcon name="check" />, onSelect: () => navigate('/superadmin/verifications') },
                    { id: 'logout', group: 'Account', label: 'Sign out', icon: <AdminIcon name="logout" />, onSelect: signOut },
                ]}
            />
        </AdminShell>
    );
}

// Dispatch a synthetic Cmd+K so the toolbar ⌘K button can open the
// palette without needing a ref into AdminCommandPalette.
function triggerCmdK() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true, bubbles: true }));
}

// ─────────────────────────────────────────────────────────────────────────────
// Bulk-run UI sub-components
// ─────────────────────────────────────────────────────────────────────────────

/**
 * BulkRunBanner — surfaces an in-flight or just-finished bulk run as a
 * sticky banner above the talent-pool table. Shows progress, errors,
 * cost, and a Cancel / Dismiss button depending on status.
 */
/**
 * ExportCSVButton — pure presentation. The label adapts to whether
 * a verdict filter is active so the recruiter knows they're
 * exporting a filtered subset, not the full pool. The judged count
 * shown reflects what the BE will actually return (filteredRows
 * length when a bucket is selected, judgedTotal otherwise).
 *
 * filteredRows is the FE-side filtered slice (judged-only when a
 * non-'all' filter is active); the count is approximate — the BE
 * is the source of truth — but it's good enough for the button
 * label and avoids an extra round-trip just to count rows.
 */
function ExportCSVButton({ onClick, exporting, judgedTotal, filteredRows, verdictFilter }) {
    const isFiltered = verdictFilter && verdictFilter !== 'all';
    // When filtered, count only judged rows of that verdict; the
    // 'all' filter shows pending too in the table, but pending
    // never exports — so still surface judgedTotal there.
    const exportableCount = isFiltered
        ? filteredRows.filter((r) => r.status === 'judged').length
        : judgedTotal;
    const disabled = exporting || exportableCount === 0;
    const label = exporting
        ? 'Exporting…'
        : isFiltered
            ? `Export CSV (${exportableCount} ${verdictFilter})`
            : `Export CSV (${exportableCount})`;
    const title = exportableCount === 0
        ? (isFiltered
            ? `No ${verdictFilter} candidates to export`
            : 'No judged candidates to export')
        : (isFiltered
            ? `Download CSV of ${exportableCount} candidates with ${verdictFilter} verdict`
            : 'Download CSV of judged candidates with contact info');
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="px-3 py-2 text-xs font-semibold border border-gray-200 rounded-lg bg-white text-gray-700 hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
            title={title}
        >
            <AdminIcon name="download" className="w-3.5 h-3.5" />
            {label}
        </button>
    );
}

function BulkRunBanner({ run, onCancel, onDismiss }) {
    const pct = run.total > 0 ? Math.round((run.processed / run.total) * 100) : 0;
    const isRunning = run.status === 'running';
    const isDone = run.status === 'completed';
    const isCancelled = run.status === 'cancelled';
    const isFailed = run.status === 'failed';
    const cancelInFlight = run.cancelRequested && isRunning;

    let toneCls = 'bg-blue-50 border-blue-200 text-blue-900';
    let label = isRunning ? 'Bulk judge in progress' : isDone ? 'Bulk judge completed' : isCancelled ? 'Bulk judge cancelled' : 'Bulk judge failed';
    if (isDone) toneCls = 'bg-emerald-50 border-emerald-200 text-emerald-900';
    if (isCancelled) toneCls = 'bg-amber-50 border-amber-200 text-amber-900';
    if (isFailed) toneCls = 'bg-red-50 border-red-200 text-red-900';

    return (
        <div className={`mb-3 border rounded-lg p-4 ${toneCls}`}>
            <div className="flex items-center justify-between gap-3 mb-2">
                <div className="font-semibold text-sm">{label}</div>
                <div className="flex items-center gap-3">
                    <span className="text-xs">
                        {run.processed} / {run.total}
                        {run.cacheHits > 0 ? ` (${run.cacheHits} cached)` : ''}
                        {run.errors > 0 ? ` · ${run.errors} errors` : ''}
                    </span>
                    {isRunning && (
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={cancelInFlight}
                            className="px-3 py-1 text-xs font-bold border border-current rounded-md hover:bg-white/40 disabled:opacity-60"
                        >
                            {cancelInFlight ? 'Cancelling…' : 'Cancel'}
                        </button>
                    )}
                    {!isRunning && (
                        <button type="button" onClick={onDismiss} className="text-xs underline hover:opacity-70">Dismiss</button>
                    )}
                </div>
            </div>
            <div className="w-full h-2 bg-white/60 rounded-full overflow-hidden">
                <div className="h-full bg-current opacity-70 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-2 text-xs flex items-center justify-between">
                <span>~${(run.estCostUsd ?? 0).toFixed(2)} estimated · ${(run.actualCostUsd ?? 0).toFixed(2)} spent</span>
                {run.errorMsg && <span className="text-xs italic">{run.errorMsg}</span>}
            </div>
        </div>
    );
}

/**
 * BulkConfirmModal — pre-flight cost confirmation. Renders as a fixed
 * overlay; closes on ESC and click-outside.
 */
function BulkConfirmModal({ count, estCostUsd, reprocess, onCancel, onConfirm }) {
    return (
        <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={onCancel}
        >
            <div
                className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-100"
                onClick={(e) => e.stopPropagation()}
            >
                <h3 className="text-lg font-bold text-gray-900 mb-2">Confirm bulk judge</h3>
                <p className="text-sm text-gray-700 mb-4">
                    This will judge <strong>{count}</strong> {reprocess ? 'candidates (reprocessing all)' : 'pending candidates'} against the selected job.
                </p>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4 text-sm">
                    <div className="flex justify-between">
                        <span className="text-gray-600">Estimated cost</span>
                        <strong>${estCostUsd.toFixed(2)}</strong>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span>Estimate is approximate (~$0.015 per candidate). Actual cost depends on cache hit rate + LLM token usage.</span>
                    </div>
                </div>
                <p className="text-xs text-gray-500 mb-4">
                    LLM_COST_LIMIT_USD on the server is the hard backstop. Cancelling mid-run aborts in-flight LLM calls within ~30s.
                </p>
                <div className="flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="px-4 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className="px-4 py-2 text-sm bg-brand-navy text-white font-semibold rounded-lg hover:bg-brand-navy-light"
                    >
                        Run bulk judge
                    </button>
                </div>
            </div>
        </div>
    );
}

/**
 * RecentRunsPanel — collapsible list of the most recent bulk runs.
 * Renders nothing when there are no runs to show (avoids visual
 * clutter on a fresh install). Each row has an "Open run #N" button
 * that stamps ?bulkRunId=N into the URL; the parent's URL-hydrate
 * effect then resumes the banner / JD / job state for that run.
 */
function RecentRunsPanel({ runs, loading, onOpen, onRefresh }) {
    const [open, setOpen] = useState(false);
    if (!runs || runs.length === 0) {
        // Still show a thin "no runs yet" line + Refresh, but only when
        // explicitly expanded — keeps empty state silent on first open.
        if (!open) {
            return (
                <div className="mb-4 text-xs text-gray-500">
                    <button
                        type="button"
                        onClick={() => { setOpen(true); onRefresh?.(); }}
                        className="underline hover:text-gray-800"
                    >
                        Show recent runs
                    </button>
                </div>
            );
        }
    }
    return (
        <details
            open={open || runs.length > 0}
            onToggle={(e) => setOpen(e.currentTarget.open)}
            className="mb-4 border border-gray-200 rounded-xl bg-white"
        >
            <summary className="px-4 py-2 cursor-pointer text-sm font-semibold text-gray-900 flex items-center justify-between">
                <span>Recent bulk runs <span className="text-xs font-normal text-gray-500">({runs.length})</span></span>
                <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); onRefresh?.(); }}
                    disabled={loading}
                    className="text-xs text-gray-600 hover:text-gray-900 underline disabled:opacity-50"
                >
                    {loading ? 'Loading…' : 'Refresh'}
                </button>
            </summary>
            {runs.length === 0 ? (
                <div className="px-4 py-3 text-xs text-gray-500 italic">No runs yet.</div>
            ) : (
                <ul className="divide-y divide-gray-100">
                    {runs.map((r) => {
                        const isPaste = !r.jobId || r.jobId === 0;
                        const label = isPaste
                            ? (r.jdText ? `Paste-JD: ${r.jdText.slice(0, 80)}${r.jdText.length > 80 ? '…' : ''}` : 'Paste-JD run')
                            : `Job #${r.jobId}`;
                        const statusCls = r.status === 'completed' ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'running' ? 'bg-blue-100 text-blue-800'
                            : r.status === 'cancelled' ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800';
                        return (
                            <li key={r.id} className="px-4 py-2.5 flex items-center gap-3">
                                <span className="text-xs text-gray-400 font-mono shrink-0">Run #{r.id}</span>
                                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${statusCls}`}>{r.status}</span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-sm text-gray-900 truncate">{label}</span>
                                    <span className="block text-xs text-gray-500">
                                        {r.processed ?? 0}/{r.total ?? 0} judged
                                        {r.errors > 0 ? ` · ${r.errors} errors` : ''}
                                        {' · '}${(r.actualCostUsd ?? 0).toFixed(2)} spent
                                        {' · '}{r.startedAt ? new Date(r.startedAt).toLocaleString() : '—'}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onOpen(r.id)}
                                    aria-label={`Open run #${r.id}`}
                                    className="px-3 py-1 text-xs font-bold bg-white border border-gray-200 rounded-md hover:bg-gray-50"
                                >
                                    Open
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </details>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Tables — extracted so the main render stays readable.
// ─────────────────────────────────────────────────────────────────────────────

function LeaderboardTable({ rows, selectedUserId, jobTitle, onShowDetail }) {
    return (
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
            <table className="w-full text-sm">
                <caption className="sr-only">
                    Candidates judged for {jobTitle || 'this job'}, sorted by score descending. Click a row to open candidate details.
                </caption>
                <thead className="bg-gray-50 text-gray-700">
                    <tr>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Rank</th>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">User</th>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Score</th>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Verdict</th>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Judged</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, i) => (
                        <tr
                            key={row.userId}
                            tabIndex={0}
                            className={`border-t border-gray-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-navy/40 ${row.userId === selectedUserId ? 'bg-blue-50/40' : 'hover:bg-gray-50/50'}`}
                            onClick={() => onShowDetail && onShowDetail(row.userId, row.userId)}
                            onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === ' ') && onShowDetail) {
                                    e.preventDefault();
                                    onShowDetail(row.userId, row.userId);
                                }
                            }}
                            title="Click or press Enter to view candidate details"
                        >
                            <td className="px-4 py-2 text-xs text-gray-500">{i + 1}</td>
                            <td className="px-4 py-2 font-mono text-xs text-gray-700">{row.userId}</td>
                            <td className="px-4 py-2 font-semibold">{Math.round(row.score)}</td>
                            <td className="px-4 py-2"><VerdictBadge verdict={row.verdict} /></td>
                            <td className="px-4 py-2 text-xs text-gray-500">
                                {row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function TalentPoolTable({ rows, onRunJudgment, runningUserId, jobTitle, onShowDetail }) {
    if (rows.length === 0) {
        return <div className="text-xs text-gray-500 italic py-4">No candidates match the current filter.</div>;
    }
    return (
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
            <table className="w-full text-sm">
                <caption className="sr-only">
                    Talent pool for {jobTitle || 'the selected job'} — judged candidates first by score, pending alphabetically. Click a row to open candidate details.
                </caption>
                <thead className="bg-gray-50 text-gray-700">
                    <tr>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Rank</th>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Candidate</th>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Score</th>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Verdict</th>
                        <th scope="col" className="text-left px-4 py-2 text-xs font-semibold">Judged</th>
                        <th scope="col" className="text-right px-4 py-2 text-xs font-semibold">Action</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, i) => {
                        const isRunning = runningUserId === row.userId;
                        const isPending = row.status === 'pending';
                        return (
                            <tr
                                key={row.userId}
                                tabIndex={0}
                                className={`border-t border-gray-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-navy/40 ${isPending ? 'bg-gray-50/40 hover:bg-gray-100/60' : 'hover:bg-gray-50/50'}`}
                                onClick={() => onShowDetail && onShowDetail(row.userId, row.displayName)}
                                onKeyDown={(e) => {
                                    if ((e.key === 'Enter' || e.key === ' ') && onShowDetail) {
                                        e.preventDefault();
                                        onShowDetail(row.userId, row.displayName);
                                    }
                                }}
                                title="Click or press Enter to view candidate details"
                            >
                                <td className="px-4 py-2 text-xs text-gray-500">{i + 1}</td>
                                <td className="px-4 py-2">
                                    <div className="font-medium text-gray-900">{row.displayName || '(no name)'}</div>
                                    <div className="text-xs text-gray-500">{row.email}</div>
                                </td>
                                <td className="px-4 py-2 font-semibold">
                                    {isPending ? <span className="text-gray-400">—</span> : Math.round(row.score)}
                                </td>
                                <td className="px-4 py-2">
                                    {isPending ? (
                                        <span className="text-xs text-gray-400 italic">not yet judged</span>
                                    ) : (
                                        <VerdictBadge verdict={row.verdict} />
                                    )}
                                </td>
                                <td className="px-4 py-2 text-xs text-gray-500">
                                    {row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}
                                </td>
                                <td className="px-4 py-2 text-right">
                                    <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); onRunJudgment(row, { bypassCache: !isPending }); }}
                                        disabled={isRunning}
                                        className={`px-3 py-1 text-xs font-bold rounded-md transition disabled:opacity-60 ${isPending
                                            ? 'bg-brand-navy text-white hover:bg-brand-navy-light'
                                            : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}
                                    >
                                        {isRunning ? 'Judging…' : isPending ? 'Judge' : 'Re-judge'}
                                    </button>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
