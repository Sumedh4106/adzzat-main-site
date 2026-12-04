import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { getRankings, getScore, reprocessUser, reprocessAll, getJobs, getRankerStats, exportCSV } from '../../api/ranker';
import {
    useAdminAuth,
    AdminAuthGate,
    adminConfirm,
    AdminShell,
    AdminPageHeader,
    AdminToolbarButton,
    AdminStatsBar,
    AdminSearchBar,
    AdminTable,
    AdminTH,
    AdminTR,
    AdminTD,
    AdminEmptyState,
    AdminCommandPalette,
    AdminDrawer,
    AdminStatusBadge,
    AdminIcon,
} from '../../components/admin';
import { formatAdminError, isUnauthorized } from '../../lib/admin';

let rechartsPromise = null;
function loadRecharts() {
    if (!rechartsPromise) rechartsPromise = import('recharts');
    return rechartsPromise;
}

const DOMAINS = [
    { value: '', label: 'All Domains' },
    { value: 'coding', label: 'Coding & Technical' },
    { value: 'finance', label: 'Finance & Economics' },
    { value: 'healthcare', label: 'Healthcare & Medicine' },
    { value: 'legal', label: 'Legal' },
    { value: 'media', label: 'Audio/Video & Media' },
];

const DOMAIN_COLORS = {
    coding: '#3B82F6',
    finance: '#10B981',
    healthcare: '#EF4444',
    legal: '#8B5CF6',
    media: '#F59E0B',
};

const TABS = [
    { id: 'rankings', label: 'Rankings' },
    { id: 'stats', label: 'Stats' },
    { id: 'jobs', label: 'Jobs' },
    { id: 'rubric', label: 'Rubric' },
];

function ScoreBadge({ score }) {
    const color = score >= 80 ? 'text-green-700 bg-green-50 border-green-200'
        : score >= 60 ? 'text-blue-700 bg-blue-50 border-blue-200'
        : score >= 40 ? 'text-yellow-700 bg-yellow-50 border-yellow-200'
        : 'text-red-700 bg-red-50 border-red-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${color}`}>
            {score.toFixed(1)}
        </span>
    );
}

function DomainBadge({ domain }) {
    const color = DOMAIN_COLORS[domain] || '#6B7280';
    return (
        <span
            className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium text-white"
            style={{ backgroundColor: color }}
        >
            {domain}
        </span>
    );
}

function InfoTip({ text }) {
    return (
        <span className="relative inline-flex group">
            <span
                tabIndex={0}
                aria-label={text}
                className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-gray-300 text-[10px] font-bold text-gray-500 bg-white cursor-help normal-case"
            >
                i
            </span>
            <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 left-1/2 -translate-x-1/2 bottom-[calc(100%+8px)] whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-100"
            >
                {text}
            </span>
        </span>
    );
}

function ScoreBar({ label, score, max, color = '#3b4f80' }) {
    const pct = max > 0 ? (score / max) * 100 : 0;
    return (
        <div className="flex items-center gap-3">
            <span className="text-xs text-gray-500 w-20 shrink-0">{label}</span>
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
            </div>
            <span className="text-xs font-semibold text-gray-700 w-12 text-right">{score.toFixed(1)}/{max}</span>
        </div>
    );
}

function ReasoningList({ reasons }) {
    if (!reasons?.length) return null;
    return (
        <ul className="mt-1.5 space-y-0.5">
            {reasons.map((r, i) => (
                <li key={i} className="text-xs text-gray-600 flex items-start gap-1.5">
                    <span className="text-gray-400 mt-0.5 shrink-0">→</span>
                    <span>{r}</span>
                </li>
            ))}
        </ul>
    );
}

function SkillPills({ skills, color = 'gray' }) {
    if (!skills?.length) return null;
    const colorMap = {
        blue: 'bg-blue-50 text-blue-700 border-blue-200',
        green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        purple: 'bg-purple-50 text-purple-700 border-purple-200',
        gray: 'bg-gray-100 text-gray-700 border-gray-200',
    };
    const cls = colorMap[color] || colorMap.gray;
    return (
        <div className="flex flex-wrap gap-1 mt-1">
            {skills.map((s, i) => (
                <span key={i} className={`text-xs px-2 py-0.5 rounded-full border ${cls}`}>{s}</span>
            ))}
        </div>
    );
}

function ScoreSection({ label, score, max, color, breakdown }) {
    const pct = max > 0 ? (score / max) * 100 : 0;
    const reasons = breakdown?.reasoning;
    const matched = breakdown?.matched_skills;

    return (
        <div className="py-2.5">
            <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-gray-700 w-20 shrink-0">{label}</span>
                <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
                </div>
                <span className="text-sm font-bold w-14 text-right" style={{ color }}>{score.toFixed(1)}<span className="text-gray-400 font-normal text-xs">/{max}</span></span>
            </div>
            {reasons?.length > 0 && <ReasoningList reasons={reasons} />}
            {matched?.length > 0 && (
                <div className="mt-1.5">
                    <span className="text-xs text-gray-500">Matched skills:</span>
                    <SkillPills skills={matched} color={label === 'Academic' ? 'blue' : label === 'Practical' ? 'green' : 'purple'} />
                </div>
            )}
        </div>
    );
}

function ScoreDrilldown({ data, onClose, hideClose = false }) {
    if (!data) return null;
    const { extraction, scores } = data;

    return (
        <div className={hideClose ? '' : 'bg-white border border-gray-200 rounded-xl p-6 shadow-lg animate-fade-in-up'}>
            {hideClose ? null : (
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-gray-900">Score Breakdown</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1" aria-label="Close">
                        <AdminIcon name="x" className="w-5 h-5" />
                    </button>
                </div>
            )}

            {extraction && (
                <div className="mb-6 grid grid-cols-2 gap-3 text-sm">
                    {extraction.extracted_name && <div><span className="text-gray-500">Name:</span> <span className="font-medium">{extraction.extracted_name}</span></div>}
                    {extraction.extracted_email && <div><span className="text-gray-500">Email:</span> <span className="font-medium">{extraction.extracted_email}</span></div>}
                    <div><span className="text-gray-500">Phone:</span> <span className="font-medium select-all break-words">{extraction.extracted_phone?.trim() || 'Not provided'}</span></div>
                    {extraction.extracted_college && <div><span className="text-gray-500">College:</span> <span className="font-medium">{extraction.extracted_college}</span></div>}
                    {extraction.extracted_degree && <div><span className="text-gray-500">Degree:</span> <span className="font-medium">{extraction.extracted_degree}</span></div>}
                    {extraction.extracted_cgpa != null && <div><span className="text-gray-500">CGPA:</span> <span className="font-medium">{extraction.extracted_cgpa}</span></div>}
                    {extraction.extraction_method && (
                        <div>
                            <span className="text-gray-500">Method:</span>{' '}
                            <span className={`font-medium capitalize ${extraction.extraction_method === 'hybrid' ? 'text-emerald-600' : 'text-amber-600'}`}>
                                {extraction.extraction_method}
                                {extraction.extraction_method === 'hybrid' && ' (LLM + Regex)'}
                                {extraction.extraction_method === 'regex' && ' (Regex only)'}
                            </span>
                        </div>
                    )}
                    {extraction.extracted_skills?.length > 0 && (
                        <div className="col-span-2">
                            <span className="text-gray-500">Extracted Skills ({extraction.extracted_skills.length}):</span>
                            <SkillPills skills={extraction.extracted_skills} />
                        </div>
                    )}
                    {extraction.extracted_llm_skills?.length > 0 && (
                        <div className="col-span-2">
                            <span className="text-gray-500">LLM-Identified Skills ({extraction.extracted_llm_skills.length}):</span>
                            <div className="flex flex-wrap gap-1 mt-1">
                                {extraction.extracted_llm_skills.map((s, i) => (
                                    <span key={i} className="text-xs px-2 py-0.5 rounded-full border bg-indigo-50 text-indigo-700 border-indigo-200">
                                        {s.name} <span className="text-indigo-400">({s.domain})</span>
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {scores?.length > 0 && scores.map((s, i) => {
                const bd = s.score_breakdown || {};
                return (
                    <div key={i} className="mb-4 p-4 bg-gray-50 rounded-lg">
                        <div className="flex items-center justify-between mb-1">
                            <DomainBadge domain={s.domain} />
                            <ScoreBadge score={s.total_score} />
                        </div>
                        <div className="divide-y divide-gray-100">
                            <ScoreSection label="Academic" score={s.academic_score} max={30} color="#3B82F6" breakdown={bd.academic} />
                            <ScoreSection label="Practical" score={s.practical_score} max={30} color="#10B981" breakdown={bd.practical} />
                            <ScoreSection label="Relevance" score={s.relevance_score} max={20} color="#8B5CF6" breakdown={bd.relevance} />
                            <ScoreSection label="Soft Skills" score={s.soft_skills_score || 0} max={20} color="#F59E0B" breakdown={bd.soft_skills} />
                        </div>
                        {s.percentile_rank != null && (
                            <div className="mt-2 pt-2 border-t border-gray-100 text-xs text-gray-500">
                                Percentile: {s.percentile_rank.toFixed(1)}%
                                {s.is_top_10_pct && <span className="ml-2 text-amber-600 font-semibold">Top 10%</span>}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export default function AdminRanker() {
    const navigate = useNavigate();
    const { adminKey, setKey, signOut, handleApiError } = useAdminAuth();
    const isAuthenticated = !!adminKey;
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState('rankings');

    // Rankings state. since/until are unix seconds (numbers) when present;
    // empty string when not. The parser → ranker handoff seeds `since` from
    // `?since=<unix>` so admins can isolate the batch they just promoted.
    const [rankings, setRankings] = useState(null);
    const [filters, setFilters] = useState(() => {
        const sp = new URLSearchParams(window.location.search);
        const sinceRaw = parseInt(sp.get('since') || '', 10);
        const untilRaw = parseInt(sp.get('until') || '', 10);
        return {
            domain: '', min_score: '', min_cgpa: '', search: '', top_10_pct: false,
            since: Number.isFinite(sinceRaw) && sinceRaw > 0 ? sinceRaw : '',
            until: Number.isFinite(untilRaw) && untilRaw > 0 ? untilRaw : '',
            page: 1, limit: 25,
        };
    });
    const [selectedUserId, setSelectedUserId] = useState(null);
    const [drilldownData, setDrilldownData] = useState(null);
    const [drilldownLoading, setDrilldownLoading] = useState(false);

    // Stats state
    const [stats, setStats] = useState(null);
    const [rechartsModule, setRechartsModule] = useState(null);

    // Jobs state
    const [jobs, setJobs] = useState(null);
    const [jobStatusFilter, setJobStatusFilter] = useState('');

    // Reprocess state
    const [reprocessing, setReprocessing] = useState(false);

    // Login is now handled by AdminAuthGate via the unified auth context.
    // Keeping this stub so refs in disabled forms don't break refactors.

    const fetchRankings = useCallback(async () => {
        if (!adminKey) return;
        setLoading(true);
        try {
            const params = {};
            if (filters.domain) params.domain = filters.domain;
            if (filters.min_score) params.min_score = parseFloat(filters.min_score);
            if (filters.min_cgpa) params.min_cgpa = parseFloat(filters.min_cgpa);
            if (filters.search) params.search = filters.search;
            if (filters.top_10_pct) params.top_10_pct = 'true';
            if (filters.since) params.since = filters.since;
            if (filters.until) params.until = filters.until;
            params.page = filters.page;
            params.limit = filters.limit;

            const data = await getRankings(adminKey, params);
            setRankings(data);
        } catch (err) {
            if (isUnauthorized(err)) {
                handleApiError(err);
                setError('Session expired. Please log in again.');
                return;
            }
            setError(formatAdminError(err, 'Failed to fetch rankings.'));
        } finally {
            setLoading(false);
        }
    }, [adminKey, filters, handleApiError]);

    const fetchStats = useCallback(async () => {
        if (!adminKey) return;
        try {
            const data = await getRankerStats(adminKey);
            setStats(data);
        } catch {
            setError('Failed to fetch stats.');
        }
    }, [adminKey]);

    const fetchJobs = useCallback(async () => {
        if (!adminKey) return;
        try {
            const params = { page: 1, limit: 50 };
            if (jobStatusFilter) params.status = jobStatusFilter;
            const data = await getJobs(adminKey, params);
            setJobs(data);
        } catch {
            setError('Failed to fetch jobs.');
        }
    }, [adminKey, jobStatusFilter]);

    useEffect(() => {
        if (!isAuthenticated) return;
        if (activeTab === 'rankings') fetchRankings();
        if (activeTab === 'stats') fetchStats();
        if (activeTab === 'jobs') fetchJobs();
    }, [isAuthenticated, activeTab, fetchRankings, fetchStats, fetchJobs]);

    useEffect(() => {
        if (isAuthenticated && stats) loadRecharts().then(setRechartsModule);
    }, [isAuthenticated, stats]);

    const handleDrilldown = async (userId) => {
        if (selectedUserId === userId) {
            setSelectedUserId(null);
            setDrilldownData(null);
            return;
        }
        setSelectedUserId(userId);
        setDrilldownLoading(true);
        try {
            const data = await getScore(adminKey, userId);
            setDrilldownData(data);
        } catch {
            setError('Failed to fetch score details.');
        } finally {
            setDrilldownLoading(false);
        }
    };

    const handleReprocessAll = async () => {
        const proceed = await adminConfirm({
            title: 'Re-process every resume?',
            message: 'This kicks off the LLM extraction pipeline for every uploaded resume. It can take several minutes and uses LLM credits.',
            tone: 'warning',
            confirmLabel: 'Re-process all',
        });
        if (!proceed) return;
        setReprocessing(true);
        try {
            const result = await reprocessAll(adminKey);
            alert(`Enqueued ${result.enqueued} resumes for reprocessing.`);
            fetchJobs();
        } catch {
            setError('Failed to start reprocessing.');
        } finally {
            setReprocessing(false);
        }
    };

    const handleReprocessUser = async (userId) => {
        try {
            await reprocessUser(adminKey, userId);
            alert('Reprocessing enqueued.');
        } catch {
            setError('Failed to enqueue reprocessing.');
        }
    };

    const handleExport = async () => {
        try {
            const params = {};
            if (filters.domain) params.domain = filters.domain;
            if (filters.min_score) params.min_score = parseFloat(filters.min_score);
            if (filters.min_cgpa) params.min_cgpa = parseFloat(filters.min_cgpa);
            if (filters.search) params.search = filters.search;
            if (filters.top_10_pct) params.top_10_pct = 'true';

            const blob = await exportCSV(adminKey, params);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ranker_export_${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            setError('Failed to export CSV.');
        }
    };

    const updateFilter = (key, value) => {
        setFilters(prev => ({ ...prev, [key]: value, page: key === 'page' ? value : 1 }));
    };

    const totalPages = rankings ? Math.ceil(rankings.total / filters.limit) : 0;

    // ---------- Auth screen ----------
    if (!isAuthenticated) {
        return (
            <AdminAuthGate
                title="Admin · Resume Ranker"
                subtitle="Enter your admin key to view candidate rankings."
                onAuthenticate={async (key) => {
                    const res = await getRankerStats(key);
                    if (!res || typeof res !== 'object') throw new Error('Invalid response from server.');
                    setStats(res);
                    setKey(key);
                }}
            />
        );
    }

    // ---------- Dashboard ----------
    return (
        <AdminShell>
            <AdminPageHeader
                title="Resume Ranker"
                subtitle={`LLM-scored candidate rankings · ${stats?.total_candidates ?? 0} total · ⌘K for actions`}
                icon={<AdminIcon name="shield-check" />}
                breadcrumbs={[{ label: 'Admin' }, { label: 'Ranker' }]}
                actions={
                    <>
                        <AdminToolbarButton variant="ghost" size="sm" onClick={() => triggerCmdK()} title="Command palette (⌘K)">⌘K</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/admin/jobs')}>Job postings</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/admin/companies')}>Companies</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/resume-parser')}>Resume parser</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/judge')}>Judge</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/verifications')}>Verifications</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/blogs')}>Blog</AdminToolbarButton>
                        <AdminToolbarButton variant="ghost" size="sm" onClick={signOut}>Sign out</AdminToolbarButton>
                    </>
                }
            />

            {/* Tab strip — uniform with the rest of the admin surface */}
            <div className="flex items-center gap-1 mb-6 bg-white rounded-xl border border-gray-100 p-1 w-fit shadow-sm">
                {TABS.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${activeTab === tab.id
                            ? 'bg-brand-navy text-white'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'}`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg text-sm font-medium flex items-center justify-between">
                    <span>{error}</span>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 ml-2"><AdminIcon name="x" className="w-4 h-4" /></button>
                </div>
            )}

            {activeTab === 'rankings' && <RankingsTab
                rankings={rankings}
                filters={filters}
                updateFilter={updateFilter}
                loading={loading}
                totalPages={totalPages}
                selectedUserId={selectedUserId}
                drilldownData={drilldownData}
                drilldownLoading={drilldownLoading}
                onDrilldown={handleDrilldown}
                onReprocessUser={handleReprocessUser}
                onReprocessAll={handleReprocessAll}
                onExport={handleExport}
                reprocessing={reprocessing}
                onCloseDrilldown={() => { setSelectedUserId(null); setDrilldownData(null); }}
            />}

            {activeTab === 'stats' && <StatsTab stats={stats} rechartsModule={rechartsModule} />}

            {activeTab === 'jobs' && <JobsTab
                jobs={jobs}
                statusFilter={jobStatusFilter}
                onStatusChange={setJobStatusFilter}
                onRefresh={fetchJobs}
            />}

            {activeTab === 'rubric' && <RubricTab />}

            <AdminCommandPalette
                actions={[
                    { id: 'tab-rankings', group: 'Tabs', label: 'Switch to Rankings', icon: <AdminIcon name="users" />, onSelect: () => setActiveTab('rankings') },
                    { id: 'tab-stats', group: 'Tabs', label: 'Switch to Stats', icon: <AdminIcon name="sparkles" />, onSelect: () => setActiveTab('stats') },
                    { id: 'tab-jobs', group: 'Tabs', label: 'Switch to Jobs queue', icon: <AdminIcon name="refresh" />, onSelect: () => setActiveTab('jobs') },
                    { id: 'tab-rubric', group: 'Tabs', label: 'Switch to Rubric', icon: <AdminIcon name="document" />, onSelect: () => setActiveTab('rubric') },
                    { id: 'export', group: 'Actions', label: 'Export rankings CSV', icon: <AdminIcon name="download" />, onSelect: () => handleExport() },
                    { id: 'reprocess-all', group: 'Actions', label: 'Re-process all resumes', hint: 'Uses LLM credits', icon: <AdminIcon name="refresh" />, onSelect: () => handleReprocessAll() },
                    { id: 'top10', group: 'Filter', label: 'Show only top 10%', icon: <AdminIcon name="star" />, onSelect: () => updateFilter('top_10_pct', true) },
                    { id: 'clear-filters', group: 'Filter', label: 'Clear filters', icon: <AdminIcon name="refresh" />, onSelect: () => { ['domain','min_score','min_cgpa','search','since','until'].forEach(k => updateFilter(k, '')); updateFilter('top_10_pct', false); } },
                    { id: 'go-jobs', group: 'Navigate', label: 'Go to Jobs', hint: '/admin/jobs', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/admin/jobs') },
                    { id: 'go-companies', group: 'Navigate', label: 'Go to Companies', hint: '/admin/companies', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/admin/companies') },
                    { id: 'go-parser', group: 'Navigate', label: 'Go to Resume parser', hint: '/superadmin/resume-parser', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/resume-parser') },
                    { id: 'go-judge', group: 'Navigate', label: 'Go to Judge', hint: '/superadmin/judge', icon: <AdminIcon name="sparkles" />, onSelect: () => navigate('/superadmin/judge') },
                    { id: 'go-verifications', group: 'Navigate', label: 'Go to Verifications', hint: '/superadmin/verifications', icon: <AdminIcon name="check" />, onSelect: () => navigate('/superadmin/verifications') },
                    { id: 'go-analytics', group: 'Navigate', label: 'Go to Analytics', hint: '/superadmin/analytics', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/analytics') },
                    { id: 'go-blog', group: 'Navigate', label: 'Go to Blog', hint: '/superadmin/blogs', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/blogs') },
                    { id: 'logout', group: 'Account', label: 'Sign out', icon: <AdminIcon name="logout" />, onSelect: () => signOut() },
                ]}
            />
        </AdminShell>
    );
}

function triggerCmdK() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true, bubbles: true }));
}

// ---------- Rankings Tab ----------
// Convert a unix-seconds value to a YYYY-MM-DDTHH:MM string suitable for an
// <input type="datetime-local">. Empty string when the input is falsy so the
// control reads as cleared.
function unixToLocalInput(unix) {
    if (!unix) return '';
    const d = new Date(unix * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToUnix(value) {
    if (!value) return '';
    const t = new Date(value).getTime();
    return Number.isFinite(t) ? Math.floor(t / 1000) : '';
}

function formatBatchTimestamp(unix) {
    if (!unix) return '';
    return new Date(unix * 1000).toLocaleString();
}

function RankingsTab({ rankings, filters, updateFilter, loading, totalPages, selectedUserId, drilldownData, drilldownLoading, onDrilldown, onReprocessUser, onReprocessAll, onExport, reprocessing, onCloseDrilldown }) {
    const dateFilterActive = !!(filters.since || filters.until);
    return (
        <>
            {dateFilterActive && (
                <div className="mb-3 flex items-center justify-between gap-3 px-4 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-900">
                    <span>
                        Filtering to users created
                        {filters.since && <> after <b>{formatBatchTimestamp(filters.since)}</b></>}
                        {filters.since && filters.until && ' and'}
                        {filters.until && <> before <b>{formatBatchTimestamp(filters.until)}</b></>}.
                    </span>
                    <button
                        type="button"
                        onClick={() => { updateFilter('since', ''); updateFilter('until', ''); }}
                        className="text-xs px-2 py-1 border border-blue-300 bg-white rounded hover:bg-blue-100"
                    >
                        Clear date filter
                    </button>
                </div>
            )}

            {/* Date range — separate row so it doesn't compete with the main filter grid */}
            <div className="bg-white rounded-xl border border-gray-200 p-3 mb-3 shadow-sm flex flex-wrap items-end gap-3">
                <label className="block">
                    <span className="block text-xs font-semibold text-gray-600 mb-1">Created since</span>
                    <input
                        type="datetime-local"
                        value={unixToLocalInput(filters.since)}
                        onChange={(e) => updateFilter('since', localInputToUnix(e.target.value))}
                        className="px-3 py-2 rounded-lg border border-gray-200 text-sm"
                    />
                </label>
                <label className="block">
                    <span className="block text-xs font-semibold text-gray-600 mb-1">Created until</span>
                    <input
                        type="datetime-local"
                        value={unixToLocalInput(filters.until)}
                        onChange={(e) => updateFilter('until', localInputToUnix(e.target.value))}
                        className="px-3 py-2 rounded-lg border border-gray-200 text-sm"
                    />
                </label>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-semibold text-gray-800">Candidate filters</h3>
                    <button
                        type="button"
                        onClick={() => {
                            ['domain', 'min_score', 'min_cgpa', 'search', 'since', 'until'].forEach((k) => updateFilter(k, ''));
                            updateFilter('top_10_pct', false);
                        }}
                        className="text-xs font-medium px-2.5 py-1.5 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
                    >
                        Reset filters
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
                    <label className="block xl:col-span-2">
                        <span className="block text-xs font-semibold text-gray-600 mb-1">Domain</span>
                        <select
                            value={filters.domain}
                            onChange={(e) => updateFilter('domain', e.target.value)}
                            className="h-10 w-full px-3 rounded-lg border border-gray-200 text-sm bg-white focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/15 outline-none transition"
                        >
                            {DOMAINS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                        </select>
                    </label>

                    <label className="block xl:col-span-2">
                        <span className="block text-xs font-semibold text-gray-600 mb-1">Min score</span>
                        <input
                            type="number"
                            value={filters.min_score}
                            onChange={(e) => updateFilter('min_score', e.target.value)}
                            placeholder="e.g. 70"
                            min="0"
                            max="100"
                            step="1"
                            className="h-10 w-full px-3 rounded-lg border border-gray-200 text-sm focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/15 outline-none transition"
                        />
                    </label>

                    <label className="block xl:col-span-2">
                        <span className="block text-xs font-semibold text-gray-600 mb-1">Min CGPA</span>
                        <input
                            type="number"
                            value={filters.min_cgpa}
                            onChange={(e) => updateFilter('min_cgpa', e.target.value)}
                            placeholder="e.g. 8.0"
                            min="0"
                            max="10"
                            step="0.1"
                            className="h-10 w-full px-3 rounded-lg border border-gray-200 text-sm focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/15 outline-none transition"
                        />
                    </label>

                    <label className="block xl:col-span-3">
                        <span className="block text-xs font-semibold text-gray-600 mb-1">Search candidate</span>
                        <div className="relative">
                            <input
                                type="text"
                                value={filters.search}
                                onChange={(e) => updateFilter('search', e.target.value)}
                                placeholder="Name, email, college"
                                className="h-10 w-full px-3 rounded-lg border border-gray-200 text-sm focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/15 outline-none transition pr-8"
                            />
                            {filters.search && (
                                <button
                                    type="button"
                                    onClick={() => updateFilter('search', '')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                    aria-label="Clear search"
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                    </label>

                    <div className="xl:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <label className="h-10 px-3 rounded-lg border border-gray-200 flex items-center gap-2 bg-gray-50/70 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={filters.top_10_pct}
                                onChange={(e) => updateFilter('top_10_pct', e.target.checked)}
                                className="rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
                            />
                            <span className="text-sm text-gray-700">Top 10% only</span>
                        </label>

                        <button
                            type="button"
                            onClick={onExport}
                            className="h-10 px-3 text-sm font-medium text-brand-navy bg-brand-navy/5 border border-brand-navy/20 rounded-lg hover:bg-brand-navy/10 transition"
                        >
                            Export CSV
                        </button>
                    </div>
                </div>

                <div className="mt-3 pt-3 border-t border-gray-100 flex justify-end">
                    <button
                        type="button"
                        onClick={onReprocessAll}
                        disabled={reprocessing}
                        className="h-10 px-4 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition disabled:opacity-50"
                    >
                        {reprocessing ? 'Processing...' : 'Reprocess All'}
                    </button>
                </div>
            </div>

            {/* Table */}
            {loading && !rankings ? (
                <AdminEmptyState kind="loading" title="Loading rankings…" />
            ) : !rankings?.candidates?.length ? (
                <AdminEmptyState
                    title="No candidates found"
                    message="Adjust your filters or process some resumes first."
                />
            ) : (
                <AdminTable>
                    <thead className="bg-gray-50">
                        <tr>
                            <AdminTH>#</AdminTH>
                            <AdminTH>Name</AdminTH>
                            <AdminTH>College</AdminTH>
                            <AdminTH>Domain</AdminTH>
                            <AdminTH className="text-right">CGPA</AdminTH>
                            <AdminTH className="text-right">Academic</AdminTH>
                            <AdminTH className="text-right">Practical</AdminTH>
                            <AdminTH className="text-right">Relevance</AdminTH>
                            <AdminTH className="text-right">Total</AdminTH>
                            <AdminTH className="text-center">Top 10%</AdminTH>
                            <AdminTH className="text-center">Actions</AdminTH>
                        </tr>
                    </thead>
                    <tbody>
                        {rankings.candidates.map((c) => (
                            <AdminTR
                                key={`${c.user_id}-${c.domain}`}
                                onClick={() => onDrilldown(c.user_id)}
                                className={selectedUserId === c.user_id ? 'bg-brand-navy/5' : ''}
                            >
                                <AdminTD className="text-gray-500 font-medium tabular-nums">{c.rank}</AdminTD>
                                <AdminTD>
                                    <div className="font-medium text-gray-900">{c.display_name || '—'}</div>
                                    <div className="text-xs text-gray-400">{c.email || c.user_id}</div>
                                </AdminTD>
                                <AdminTD className="text-gray-600">{c.college || '—'}</AdminTD>
                                <AdminTD><DomainBadge domain={c.domain} /></AdminTD>
                                <AdminTD align="right" className="text-gray-700 font-medium tabular-nums">{c.cgpa?.toFixed(1) ?? '—'}</AdminTD>
                                <AdminTD align="right" className="text-gray-600 tabular-nums">{c.academic_score.toFixed(1)}</AdminTD>
                                <AdminTD align="right" className="text-gray-600 tabular-nums">{c.practical_score.toFixed(1)}</AdminTD>
                                <AdminTD align="right" className="text-gray-600 tabular-nums">{c.relevance_score.toFixed(1)}</AdminTD>
                                <AdminTD align="right"><ScoreBadge score={c.total_score} /></AdminTD>
                                <AdminTD align="center">{c.is_top_10_pct ? <AdminIcon name="star" className="w-4 h-4 text-amber-500 inline" /> : '—'}</AdminTD>
                                <AdminTD align="center" className="" >
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onReprocessUser(c.user_id); }}
                                        className="inline-flex items-center justify-center w-7 h-7 rounded-md text-brand-navy hover:bg-brand-navy/10 transition"
                                        title="Reprocess this resume"
                                    >
                                        <AdminIcon name="refresh" className="w-3.5 h-3.5" />
                                    </button>
                                </AdminTD>
                            </AdminTR>
                        ))}
                    </tbody>
                </AdminTable>
            )}

            {/* Pagination */}
            {rankings?.candidates?.length > 0 ? (
                <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
                    <span>Showing {((filters.page - 1) * filters.limit) + 1}–{Math.min(filters.page * filters.limit, rankings.total)} of {rankings.total}</span>
                    <div className="flex items-center gap-2">
                        <AdminToolbarButton variant="secondary" size="sm" disabled={filters.page <= 1} onClick={() => updateFilter('page', filters.page - 1)}>← Prev</AdminToolbarButton>
                        <span className="px-2">{filters.page} / {totalPages}</span>
                        <AdminToolbarButton variant="secondary" size="sm" disabled={filters.page >= totalPages} onClick={() => updateFilter('page', filters.page + 1)}>Next →</AdminToolbarButton>
                    </div>
                </div>
            ) : null}

            {/* Score breakdown — slide-out drawer instead of inline panel */}
            <AdminDrawer
                open={!!selectedUserId}
                onClose={onCloseDrilldown}
                title="Score breakdown"
                subtitle={drilldownData?.extraction?.extracted_name || drilldownData?.extraction?.extracted_email || selectedUserId || ''}
                width="2xl"
            >
                {drilldownLoading ? (
                    <AdminEmptyState kind="loading" title="Loading breakdown…" />
                ) : !drilldownData ? (
                    <AdminEmptyState title="No data" message="Score data isn't available for this candidate yet." />
                ) : (
                    <div className="p-6">
                        <ScoreDrilldown data={drilldownData} hideClose />
                    </div>
                )}
            </AdminDrawer>
        </>
    );
}

// ---------- Stats Tab ----------
function StatsTab({ stats, rechartsModule }) {
    if (!stats) return <AdminEmptyState kind="loading" title="Loading stats…" />;

    const totalCandidates = Number(stats.total_candidates ?? 0);
    const scoredCandidates = Number(stats.scored_candidates ?? 0);

    const domainData = stats.domain_counts
        ? Object.entries(stats.domain_counts)
            .map(([domain, rawCount]) => {
                const count = Number(rawCount ?? 0);
                const avg = Number(stats.avg_scores?.[domain] ?? 0);
                const top10 = Number(stats.top_10_pct_counts?.[domain] ?? 0);
                const share = scoredCandidates > 0 ? (count / scoredCandidates) * 100 : 0;
                const top10Rate = count > 0 ? (top10 / count) * 100 : 0;
                return { domain, count, avg, top10, share, top10Rate };
            })
            .sort((a, b) => b.count - a.count)
        : [];

    const scoringCoverage = totalCandidates > 0 ? (scoredCandidates / totalCandidates) * 100 : 0;
    const jobsQueued = Number(stats.jobs?.queued ?? 0);
    const jobsProcessing = Number(stats.jobs?.processing ?? 0);
    const jobsCompleted = Number(stats.jobs?.completed ?? 0);
    const jobsFailed = Number(stats.jobs?.failed ?? 0);
    const jobsTotal = Number(stats.jobs?.total ?? 0);
    const processedJobs = jobsCompleted + jobsFailed;
    const pipelineSuccessRate = processedJobs > 0 ? (jobsCompleted / processedJobs) * 100 : 0;
    const queuePressure = jobsTotal > 0 ? ((jobsQueued + jobsProcessing) / jobsTotal) * 100 : 0;
    const totalDomainEntries = domainData.reduce((sum, d) => sum + d.count, 0);
    const avgScoreGlobal = totalDomainEntries > 0
        ? domainData.reduce((sum, d) => sum + (d.avg * d.count), 0) / totalDomainEntries
        : 0;
    const top10Global = domainData.reduce((sum, d) => sum + d.top10, 0);
    const dominantDomain = domainData[0];
    const healthiestDomain = [...domainData].sort((a, b) => b.avg - a.avg)[0];
    const weakestDomain = [...domainData].sort((a, b) => a.avg - b.avg)[0];

    const domainMixData = domainData.map((d) => ({
        name: d.domain,
        value: d.count,
        fill: DOMAIN_COLORS[d.domain] || '#64748b',
    }));

    const pipelineData = [
        { stage: 'Queued', value: jobsQueued, fill: '#3b82f6' },
        { stage: 'Processing', value: jobsProcessing, fill: '#f59e0b' },
        { stage: 'Completed', value: jobsCompleted, fill: '#16a34a' },
        { stage: 'Failed', value: jobsFailed, fill: '#ef4444' },
    ];

    return (
        <>
            <AdminStatsBar stats={[
                { label: 'Total candidates', value: stats.total_candidates ?? 0, hint: 'Users with resumes', icon: <AdminIcon name="users" /> },
                { label: 'Scored', value: stats.scored_candidates ?? 0, hint: 'Successfully scored', tone: 'success', icon: <AdminIcon name="check" /> },
                { label: 'Jobs queued', value: stats.jobs?.queued ?? 0, hint: `${stats.jobs?.processing ?? 0} processing`, tone: 'info', icon: <AdminIcon name="refresh" /> },
                { label: 'Failed jobs', value: stats.jobs?.failed ?? 0, hint: `${stats.jobs?.completed ?? 0} completed`, tone: 'danger', icon: <AdminIcon name="exclamation" /> },
            ]} />

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                    <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase flex items-center gap-1.5">
                        Scoring coverage
                        <InfoTip text="Percentage of total candidates that have at least one scored domain." />
                    </p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{scoringCoverage.toFixed(1)}%</p>
                    <p className="text-xs text-gray-500 mt-1">{scoredCandidates} of {totalCandidates} candidates scored</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                    <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase flex items-center gap-1.5">
                        Pipeline success
                        <InfoTip text="Completed jobs divided by (completed + failed), excluding queued and processing jobs." />
                    </p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1">{pipelineSuccessRate.toFixed(1)}%</p>
                    <p className="text-xs text-gray-500 mt-1">{jobsCompleted} completed · {jobsFailed} failed</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                    <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase flex items-center gap-1.5">
                        Global quality index
                        <InfoTip text="Weighted average score across all scored domain entries. Range should remain 0-100." />
                    </p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{avgScoreGlobal.toFixed(1)}/100</p>
                    <p className="text-xs text-gray-500 mt-1">Weighted average across domain-level scores</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                    <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase flex items-center gap-1.5">
                        Queue pressure
                        <InfoTip text="Share of total jobs that are still open (queued + processing)." />
                    </p>
                    <p className="text-2xl font-bold text-amber-700 mt-1">{queuePressure.toFixed(1)}%</p>
                    <p className="text-xs text-gray-500 mt-1">{jobsQueued + jobsProcessing} open jobs out of {jobsTotal}</p>
                </div>
            </div>

            {domainData.length > 0 && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-6">
                    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                        <h3 className="text-sm font-semibold text-gray-800 mb-3">Domain highlights</h3>
                        <div className="space-y-3 text-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">Dominant domain</span>
                                <span className="font-semibold text-gray-900">{dominantDomain?.domain ?? '—'} ({dominantDomain?.count ?? 0})</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">Strongest quality</span>
                                <span className="font-semibold text-emerald-700">{healthiestDomain?.domain ?? '—'} ({healthiestDomain?.avg?.toFixed(1) ?? '0.0'})</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">Needs attention</span>
                                <span className="font-semibold text-amber-700">{weakestDomain?.domain ?? '—'} ({weakestDomain?.avg?.toFixed(1) ?? '0.0'})</span>
                            </div>
                            <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                                <span className="text-gray-500">Top-10 candidates</span>
                                <span className="font-semibold text-brand-navy">{top10Global}</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm xl:col-span-2">
                        <h3 className="text-sm font-semibold text-gray-800 mb-3">Domain score and volume correlation</h3>
                        {rechartsModule ? (
                            <rechartsModule.ResponsiveContainer width="100%" height={260}>
                                <rechartsModule.ComposedChart data={domainData}>
                                    <rechartsModule.CartesianGrid strokeDasharray="3 3" />
                                    <rechartsModule.XAxis dataKey="domain" tick={{ fontSize: 12 }} />
                                    <rechartsModule.YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                                    <rechartsModule.YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} domain={[0, 100]} />
                                    <rechartsModule.Tooltip />
                                    <rechartsModule.Bar yAxisId="left" dataKey="count" fill="#3b4f80" radius={[6, 6, 0, 0]} name="Candidates" />
                                    <rechartsModule.Line yAxisId="right" type="monotone" dataKey="avg" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} name="Avg score" />
                                </rechartsModule.ComposedChart>
                            </rechartsModule.ResponsiveContainer>
                        ) : (
                            <div className="h-[260px] flex items-center justify-center text-sm text-gray-400">Loading chart…</div>
                        )}
                    </div>
                </div>
            )}

            {rechartsModule && domainData.length > 0 && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-6">
                    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                        <h3 className="text-sm font-semibold text-gray-800 mb-3">Candidate mix by domain</h3>
                        <rechartsModule.ResponsiveContainer width="100%" height={280}>
                            <rechartsModule.PieChart>
                                <rechartsModule.Pie
                                    data={domainMixData}
                                    dataKey="value"
                                    nameKey="name"
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={95}
                                    innerRadius={55}
                                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                >
                                    {domainMixData.map((entry) => (
                                        <rechartsModule.Cell key={`domain-mix-${entry.name}`} fill={entry.fill} />
                                    ))}
                                </rechartsModule.Pie>
                                <rechartsModule.Tooltip />
                            </rechartsModule.PieChart>
                        </rechartsModule.ResponsiveContainer>
                    </div>

                    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                        <h3 className="text-sm font-semibold text-gray-800 mb-3">Top-10 penetration by domain</h3>
                        <rechartsModule.ResponsiveContainer width="100%" height={280}>
                            <rechartsModule.BarChart data={domainData}>
                                <rechartsModule.CartesianGrid strokeDasharray="3 3" />
                                <rechartsModule.XAxis dataKey="domain" tick={{ fontSize: 12 }} />
                                <rechartsModule.YAxis tick={{ fontSize: 12 }} domain={[0, 100]} />
                                <rechartsModule.Tooltip formatter={(value) => [`${Number(value).toFixed(1)}%`, 'Top 10% rate']} />
                                <rechartsModule.Bar dataKey="top10Rate" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                            </rechartsModule.BarChart>
                        </rechartsModule.ResponsiveContainer>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm mb-6">
                <h3 className="text-base font-bold text-gray-900 mb-4">Operational pipeline health</h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-3">
                        {pipelineData.map((item) => {
                            const pct = jobsTotal > 0 ? (item.value / jobsTotal) * 100 : 0;
                            return (
                                <div key={item.stage}>
                                    <div className="flex items-center justify-between text-sm mb-1">
                                        <span className="text-gray-600">{item.stage}</span>
                                        <span className="font-medium text-gray-800">{item.value} ({pct.toFixed(1)}%)</span>
                                    </div>
                                    <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: item.fill }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {rechartsModule ? (
                        <rechartsModule.ResponsiveContainer width="100%" height={220}>
                            <rechartsModule.BarChart data={pipelineData}>
                                <rechartsModule.CartesianGrid strokeDasharray="3 3" />
                                <rechartsModule.XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                                <rechartsModule.YAxis tick={{ fontSize: 12 }} />
                                <rechartsModule.Tooltip />
                                <rechartsModule.Bar dataKey="value" radius={[6, 6, 0, 0]}>
                                    {pipelineData.map((entry) => (
                                        <rechartsModule.Cell key={entry.stage} fill={entry.fill} />
                                    ))}
                                </rechartsModule.Bar>
                            </rechartsModule.BarChart>
                        </rechartsModule.ResponsiveContainer>
                    ) : (
                        <div className="h-[220px] flex items-center justify-center text-sm text-gray-400">Loading chart…</div>
                    )}
                </div>
            </div>

            {/* Domain breakdown table */}
            {domainData.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                    <h3 className="text-base font-bold text-gray-900 mb-4">Detailed domain analytics</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Domain</th>
                                    <th className="text-right px-4 py-2 font-semibold text-gray-600">Candidates</th>
                                    <th className="text-right px-4 py-2 font-semibold text-gray-600">
                                        <span className="inline-flex items-center gap-1">
                                            Share
                                            <InfoTip text="Domain share out of all scored domain entries in this dashboard." />
                                        </span>
                                    </th>
                                    <th className="text-right px-4 py-2 font-semibold text-gray-600">Avg Score</th>
                                    <th className="text-right px-4 py-2 font-semibold text-gray-600">Top 10</th>
                                    <th className="text-right px-4 py-2 font-semibold text-gray-600">
                                        <span className="inline-flex items-center gap-1">
                                            Top-10 Rate
                                            <InfoTip text="Top-10 candidates in this domain divided by total candidates in this domain." />
                                        </span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {domainData.map(d => (
                                    <tr key={d.domain} className="border-b border-gray-100">
                                        <td className="px-4 py-3"><DomainBadge domain={d.domain} /></td>
                                        <td className="px-4 py-3 text-right font-medium">{d.count}</td>
                                        <td className="px-4 py-3 text-right text-gray-600">{d.share.toFixed(1)}%</td>
                                        <td className="px-4 py-3 text-right">{d.avg.toFixed(1)}</td>
                                        <td className="px-4 py-3 text-right text-amber-600 font-medium">{d.top10}</td>
                                        <td className="px-4 py-3 text-right text-gray-600">{d.top10Rate.toFixed(1)}%</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </>
    );
}

// ---------- Jobs Tab ----------
function JobsTab({ jobs, statusFilter, onStatusChange, onRefresh }) {
    const statuses = ['', 'queued', 'processing', 'completed', 'failed'];
    const statusColors = {
        queued: 'text-blue-700 bg-blue-50',
        processing: 'text-yellow-700 bg-yellow-50',
        completed: 'text-green-700 bg-green-50',
        failed: 'text-red-700 bg-red-50',
    };

    return (
        <>
            <div className="flex items-center gap-3 mb-4">
                <div className="flex gap-1">
                    {statuses.map(s => (
                        <button
                            key={s || 'all'}
                            onClick={() => onStatusChange(s)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                                statusFilter === s
                                    ? 'bg-brand-navy text-white'
                                    : 'text-gray-600 bg-gray-100 hover:bg-gray-200'
                            }`}
                        >
                            {s || 'All'}
                        </button>
                    ))}
                </div>
                <button onClick={onRefresh} className="px-3 py-1.5 text-xs font-medium text-brand-navy bg-brand-navy/5 rounded-lg hover:bg-brand-navy/10">
                    Refresh
                </button>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                {!jobs?.jobs?.length ? (
                    <div className="text-center py-16 text-gray-400 text-sm">No jobs found.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">ID</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">User</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Type</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Status</th>
                                    <th className="text-right px-4 py-3 font-semibold text-gray-600">Retries</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Error</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Created</th>
                                </tr>
                            </thead>
                            <tbody>
                                {jobs.jobs.map(j => (
                                    <tr key={j.id} className="border-b border-gray-100 hover:bg-gray-50">
                                        <td className="px-4 py-3 text-gray-500 font-mono text-xs">{j.id}</td>
                                        <td className="px-4 py-3 text-gray-700 font-mono text-xs">{j.user_id?.slice(0, 16)}...</td>
                                        <td className="px-4 py-3 text-gray-600 capitalize">{j.job_type}</td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[j.status] || 'text-gray-600 bg-gray-100'}`}>
                                                {j.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right text-gray-600">{j.retries}/{j.max_retries}</td>
                                        <td className="px-4 py-3 text-red-500 text-xs max-w-xs truncate">{j.last_error || '—'}</td>
                                        <td className="px-4 py-3 text-gray-400 text-xs">{j.created_at ? new Date(j.created_at).toLocaleString() : '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </>
    );
}

// ---------- Rubric Tab ----------
function RubricTab() {
    const sections = [
        {
            title: 'Academic Score',
            max: 30,
            color: '#3B82F6',
            items: [
                { label: 'CGPA/GPA', points: '0 - 25', desc: 'Linear scale: (CGPA / 10) x 25. 4-point GPA auto-converted to 10-point scale.' },
                { label: 'CGPA baseline', points: '12.5', desc: 'When CGPA is missing but a degree is detected, a baseline of 12.5 pts is assigned (~50% of max).' },
                { label: 'Tier-1 College bonus', points: '+5', desc: 'IIT, NIT, BITS, IIIT, IIM, IISc, DTU, NSUT. Full list of 40+ institutions.' },
            ],
        },
        {
            title: 'Practical Score',
            max: 30,
            color: '#10B981',
            items: [
                { label: 'Projects', points: '0 - 14', desc: 'Top 3 projects scored by LLM on complexity (0-7 each). Normalized to 0-14 range.' },
                { label: 'Internships', points: '0 - 8', desc: 'Best internship by LLM relevance score (0-8). Company, role, and duration considered.' },
                { label: 'Certifications', points: '0 - 4', desc: '2 pts per certification, capped at 4 pts.' },
                { label: 'Portfolio / URLs', points: '0 - 4', desc: 'GitHub (+3), Portfolio website (+2), LinkedIn (+1). Capped at 4.' },
            ],
        },
        {
            title: 'Domain Relevance Score',
            max: 20,
            color: '#8B5CF6',
            items: [
                { label: 'Degree alignment', points: '0 - 10', desc: 'How well the degree matches the domain. E.g., B.Tech = 10 for Coding, B.Com = 10 for Finance, MBBS = 10 for Healthcare.' },
                { label: 'Skill alignment', points: '0 - 10', desc: '2 pts per matching skill (capped at 10). Skills matched from both regex extraction and LLM identification. Uses the higher of the two.' },
            ],
        },
        {
            title: 'Soft Skills Score',
            max: 20,
            color: '#F59E0B',
            items: [
                { label: 'Leadership', points: '0 - 5', desc: 'Founded companies, led teams, managed people, C-suite roles, mentoring. LLM-assessed with evidence.' },
                { label: 'Communication', points: '0 - 5', desc: 'Debate awards, public speaking, content creation, presentations, campus ambassador roles.' },
                { label: 'Problem Solving', points: '0 - 5', desc: 'Entrepreneurship, innovative approaches, started new initiatives, process improvements.' },
                { label: 'Teamwork', points: '0 - 5', desc: 'Cross-functional collaboration, team management, group projects, operations coordination.' },
            ],
        },
    ];

    const domainDegrees = [
        { domain: 'Coding', degrees: 'B.Tech (10), M.Tech (10), B.E (10), M.E (10), BCA (9), MCA (9), B.Sc (6), Ph.D (7)' },
        { domain: 'Finance', degrees: 'B.Com (10), M.Com (10), MBA (10), BBA (8), B.Sc (5), M.Sc (5), Ph.D (7), B.A (4)' },
        { domain: 'Healthcare', degrees: 'MBBS (10), MD (10), Ph.D (9), M.Sc (8), B.Sc (7)' },
        { domain: 'Legal', degrees: 'LLB (10), LLM (10), Ph.D (7), B.A (4)' },
        { domain: 'Media', degrees: 'M.A (8), B.A (7), BCA (5), B.Sc (5), B.Tech (4)' },
    ];

    return (
        <div className="space-y-6">
            <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-1">Scoring Rubric</h3>
                <p className="text-sm text-gray-500 mb-6">Total score = Academic (30) + Practical (30) + Relevance (20) + Soft Skills (20) = 100 points max per domain</p>

                <div className="space-y-6">
                    {sections.map(section => (
                        <div key={section.title} className="border border-gray-100 rounded-lg overflow-hidden">
                            <div className="px-4 py-3 flex items-center justify-between" style={{ backgroundColor: section.color + '10' }}>
                                <span className="font-semibold text-sm" style={{ color: section.color }}>{section.title}</span>
                                <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: section.color + '20', color: section.color }}>
                                    max {section.max} pts
                                </span>
                            </div>
                            <table className="w-full text-sm">
                                <tbody>
                                    {section.items.map((item, i) => (
                                        <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                            <td className="px-4 py-2.5 font-medium text-gray-800 w-40">{item.label}</td>
                                            <td className="px-4 py-2.5 text-gray-900 font-mono text-xs w-20">{item.points}</td>
                                            <td className="px-4 py-2.5 text-gray-500 text-xs">{item.desc}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-1">Degree-Domain Mapping</h3>
                <p className="text-sm text-gray-500 mb-4">Points awarded for degree alignment with each domain (max 10)</p>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-gray-200">
                                <th className="px-4 py-2 text-left font-semibold text-gray-700">Domain</th>
                                <th className="px-4 py-2 text-left font-semibold text-gray-700">Degree Scores</th>
                            </tr>
                        </thead>
                        <tbody>
                            {domainDegrees.map((d, i) => (
                                <tr key={d.domain} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                    <td className="px-4 py-2.5 font-medium text-gray-800">{d.domain}</td>
                                    <td className="px-4 py-2.5 text-gray-600 text-xs font-mono">{d.degrees}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-1">How It Works</h3>
                <div className="space-y-3 text-sm text-gray-600">
                    <div className="flex items-start gap-3">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">1</span>
                        <p><span className="font-medium text-gray-800">PDF Extraction</span> — Resume text is extracted from PDF using pdftotext CLI or a Go PDF library.</p>
                    </div>
                    <div className="flex items-start gap-3">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">2</span>
                        <p><span className="font-medium text-gray-800">Regex Extraction</span> — CGPA, email, phone, degree, college, skills, and URLs are extracted using word-boundary regex patterns. Skills are matched against a self-learning DB-backed dictionary.</p>
                    </div>
                    <div className="flex items-start gap-3">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center justify-center">3</span>
                        <p><span className="font-medium text-gray-800">LLM Analysis</span> — Claude/GPT analyzes the resume for projects, internships, certifications, skills, and domain classification. New skills are auto-learned into the dictionary for future resumes.</p>
                    </div>
                    <div className="flex items-start gap-3">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center">4</span>
                        <p><span className="font-medium text-gray-800">Classification</span> — Candidate is classified into domains (coding, finance, healthcare, legal, media) using a weighted merge of regex signals (30%) and LLM classification (70%).</p>
                    </div>
                    <div className="flex items-start gap-3">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center">5</span>
                        <p><span className="font-medium text-gray-800">Scoring</span> — Each classified domain is scored independently (Academic + Practical + Relevance). Only classified domains are scored; unmatched domain scores are deleted.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
