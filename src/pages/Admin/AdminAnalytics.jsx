import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { getAdminAnalytics } from '../../api/admin';
import { AdminCommandPalette, AdminIcon } from '../../components/admin';

let rechartsPromise = null;
function loadRecharts() {
    if (!rechartsPromise) rechartsPromise = import('recharts');
    return rechartsPromise;
}

const TOP_AMBASSADORS_INITIAL = 5;

export default function AdminAnalytics() {
    const navigate = useNavigate();
    const [passcode, setPasscode] = useState('');
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [data, setData] = useState(null);
    const [rechartsModule, setRechartsModule] = useState(null);
    const [ambassadorSearch, setAmbassadorSearch] = useState('');
    const [showAllAmbassadors, setShowAllAmbassadors] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const res = await getAdminAnalytics(passcode);
            if (res && typeof res === 'object') {
                setData(res);
                setIsAuthenticated(true);
            } else {
                setError('Invalid response from server. Please try again.');
            }
        } catch (err) {
            console.error(err);
            setError('Invalid Passcode or Authentication Failed.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isAuthenticated && data) loadRecharts().then(setRechartsModule);
    }, [isAuthenticated, data]);

    if (!isAuthenticated) {
        return (
            <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-4 selection:bg-brand-navy selection:text-white">
                <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-gray-100 animate-fade-in-up">
                    <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center mb-6 shadow-sm mx-auto">
                        <svg className="w-6 h-6 text-brand-navy" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                    </div>
                    <h1 className="text-2xl font-black text-center text-gray-900 mb-2">Superadmin Analytics</h1>
                    <p className="text-sm text-center text-gray-500 mb-8">Enter your admin passcode to view platform metrics.</p>

                    <form onSubmit={handleLogin} className="space-y-4">
                        {error && (
                            <div className="p-3 bg-red-50 border border-red-100 text-red-600 rounded-lg text-sm font-medium text-center">
                                {error}
                            </div>
                        )}
                        <div>
                            <input
                                type="password"
                                value={passcode}
                                onChange={e => setPasscode(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy outline-none transition"
                                placeholder="Enter passcode..."
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={loading || !passcode}
                            className="w-full bg-[#1C2033] hover:bg-black text-white px-4 py-3 rounded-xl font-bold transition shadow-sm cursor-pointer disabled:opacity-50"
                        >
                            {loading ? 'Verifying...' : 'Access Dashboard'}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    const exportAmbassadorReferralsCsv = () => {
        const escapeCsv = (v) => {
            if (v == null) return '';
            const s = String(v).replace(/"/g, '""');
            return /[",\n\r]/.test(s) ? `"${s}"` : s;
        };
        const header = ['Ambassador Name', 'Referral Code', 'Total Referrals', 'Referred User Name', 'Joined At'];
        const rows = [];
        (data.topAmbassadors || []).forEach((amb) => {
            const refs = amb.referredUsers || [];
            if (refs.length === 0) {
                rows.push([amb.name, amb.referralCode, amb.referralCount, '', '']);
            } else {
                refs.forEach((ref) => {
                    rows.push([
                        amb.name,
                        amb.referralCode,
                        amb.referralCount,
                        ref.name,
                        new Date(ref.joinedAt).toISOString(),
                    ]);
                });
            }
        });
        const csv = [header.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ambassador-referrals-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    if (!data || typeof data !== 'object') {
        return (
            <div className="min-h-screen bg-[#F8F9FB] font-sans text-[#1C2033] p-10 flex flex-col items-center justify-center">
                <div className="bg-white p-8 rounded-2xl border border-gray-200 shadow-sm max-w-md w-full text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-navy mx-auto mb-4" />
                    <p className="text-gray-700 font-medium mb-2">Loading analytics...</p>
                    <p className="text-sm text-gray-500 mb-6">If this takes too long, the server may be unavailable.</p>
                    <button
                        type="button"
                        onClick={() => setIsAuthenticated(false)}
                        className="text-sm font-bold text-brand-navy hover:underline"
                    >
                        Back to passcode
                    </button>
                </div>
            </div>
        );
    }

    const safe = {
        totalReferrals: data.totalReferrals ?? 0,
        newUsersThisWeek: data.newUsersThisWeek ?? 0,
        newUsersThisMonth: data.newUsersThisMonth ?? 0,
        activeReferrers: data.activeReferrers ?? 0,
        totalClicks: data.totalClicks ?? 0,
        totalIntents: data.totalIntents ?? 0,
        totalSignups: data.totalSignups ?? 0,
        dailySignups: Array.isArray(data.dailySignups) ? data.dailySignups : [],
        topColleges: Array.isArray(data.topColleges) ? data.topColleges : [],
        topAmbassadors: Array.isArray(data.topAmbassadors) ? data.topAmbassadors : [],
    };

    return (
        <div className="min-h-screen bg-[#F8F9FB] font-sans text-[#1C2033] p-10">
            <div className="max-w-7xl mx-auto space-y-8 animate-fade-in-up">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-black text-gray-900 tracking-tight">Analytics Dashboard</h1>
                        <p className="text-sm text-gray-500 font-medium mt-1">Superadmin overview of acquisition and conversion metrics.</p>
                    </div>
                    <button onClick={() => setIsAuthenticated(false)} className="text-sm font-bold text-gray-500 hover:text-gray-900 px-4 py-2 bg-white border border-gray-200 rounded-lg transition shadow-sm cursor-pointer">
                        Lock Tracker
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <MetricCard title="Total Referrals" value={safe.totalReferrals} subtitle="Platform lifetime" icon="users" />
                    <MetricCard title="New Users (Week)" value={safe.newUsersThisWeek} subtitle="Past 7 days" icon="trending-up" />
                    <MetricCard title="New Users (Month)" value={safe.newUsersThisMonth} subtitle="Past 30 days" icon="calendar" />
                    <MetricCard title="Active Referrers" value={safe.activeReferrers} subtitle="Unique ambassadors" icon="star" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <MetricCard title="Referral Links Shared" value={safe.totalClicks} subtitle="Total platform visitors" icon="link" />
                    <MetricCard title="Signups from Referral" value={safe.totalIntents} subtitle="Join attempts clicked" icon="mouse-pointer" />
                    <MetricCard title="Activated Users" value={safe.totalSignups} subtitle="Confirmed WhatsApp joins" icon="check-circle" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {!rechartsModule ? (
                        <div className="col-span-2 bg-white p-12 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-center min-h-[18rem]">
                            <div className="animate-spin rounded-full h-10 w-10 border-2 border-brand-navy border-t-transparent" />
                        </div>
                    ) : (
                        <AdminCharts recharts={rechartsModule} safe={safe} />
                    )}
                </div>

                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm w-full block">
                    <div className="flex flex-wrap items-center justify-between gap-4 mb-2">
                        <div>
                            <h2 className="text-lg font-bold text-gray-900">Top Performing Ambassadors</h2>
                            <p className="text-sm text-gray-500 mt-1">Each ambassador shows who joined using their referral link.</p>
                        </div>
                        <button
                            type="button"
                            onClick={exportAmbassadorReferralsCsv}
                            disabled={!safe.topAmbassadors.length}
                            className="inline-flex items-center gap-2 px-4 py-2.5 bg-brand-navy hover:bg-[#2d3a5f] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-lg transition shadow-sm"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            Export CSV
                        </button>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                        <div className="relative flex-1 min-w-[200px] max-w-xs">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                value={ambassadorSearch}
                                onChange={(e) => setAmbassadorSearch(e.target.value)}
                                placeholder="Search ambassadors by name or code..."
                                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy outline-none"
                            />
                        </div>
                    </div>
                    <div className="mt-6 overflow-x-auto space-y-6">
                        {(() => {
                            const searchLower = ambassadorSearch.trim().toLowerCase();
                            const filtered = searchLower
                                ? safe.topAmbassadors.filter((amb) =>
                                    (amb.name && amb.name.toLowerCase().includes(searchLower)) ||
                                    (amb.referralCode && amb.referralCode.toLowerCase().includes(searchLower))
                                )
                                : safe.topAmbassadors;
                            const toShow = showAllAmbassadors ? filtered : filtered.slice(0, TOP_AMBASSADORS_INITIAL);
                            const hasMore = filtered.length > TOP_AMBASSADORS_INITIAL;
                            return safe.topAmbassadors.length > 0 ? (
                                <>
                                    {filtered.length === 0 ? (
                                        <div className="py-8 text-center text-gray-500">No ambassadors match your search.</div>
                                    ) : (
                                        <>
                                            {toShow.map((amb, i) => (
                                <div key={`amb-${i}-${amb.referralCode ?? ''}`} className="border border-gray-200 rounded-xl overflow-hidden">
                                    <div className="bg-gray-50 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <span className="font-bold text-gray-900">{amb.name}</span>
                                            <span className="inline-flex px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-md font-mono text-xs font-semibold">{amb.referralCode}</span>
                                        </div>
                                        <span className="font-black text-indigo-700 text-lg">{amb.referralCount} confirmed referral{amb.referralCount !== 1 ? 's' : ''}</span>
                                    </div>
                                    <div className="px-6 py-4">
                                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Joined using this link</h3>
                                        {amb.referredUsers?.length > 0 ? (
                                            <ul className="space-y-2">
                                                {amb.referredUsers.map((ref, j) => (
                                                    <li key={`ref-${j}-${ref.name}-${ref.joinedAt}`} className="flex items-center justify-between text-sm py-2 border-b border-gray-100 last:border-0">
                                                        <span className="font-medium text-gray-900">{ref.name}</span>
                                                        <span className="text-gray-500 text-xs">
                                                            {new Date(ref.joinedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="text-sm text-gray-400 italic">No referred users listed.</p>
                                        )}
                                    </div>
                                </div>
                                            ))}
                                            {hasMore && (
                                                <div className="pt-2 flex justify-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowAllAmbassadors((v) => !v)}
                                                        className="text-sm font-bold text-brand-navy hover:underline cursor-pointer"
                                                    >
                                                        {showAllAmbassadors ? 'View less' : `View more (${filtered.length - TOP_AMBASSADORS_INITIAL} more)`}
                                                    </button>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </>
                            ) : (
                                <div className="py-12 text-center text-gray-500">No ambassadors found.</div>
                            );
                        })()}
                    </div>
                </div>

            </div>

            <AdminCommandPalette
                actions={[
                    { id: 'export-ambassadors', group: 'Actions', label: 'Export ambassador referrals CSV', hint: 'Download referral report', icon: <AdminIcon name="download" />, onSelect: exportAmbassadorReferralsCsv },
                    { id: 'lock-tracker', group: 'Actions', label: 'Lock tracker', hint: 'Return to passcode screen', icon: <AdminIcon name="lock" />, onSelect: () => setIsAuthenticated(false) },
                    { id: 'go-jobs', group: 'Navigate', label: 'Go to Jobs', hint: '/admin/jobs', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/admin/jobs') },
                    { id: 'go-companies', group: 'Navigate', label: 'Go to Companies', hint: '/admin/companies', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/admin/companies') },
                    { id: 'go-judge', group: 'Navigate', label: 'Go to Judge', hint: '/superadmin/judge', icon: <AdminIcon name="sparkles" />, onSelect: () => navigate('/superadmin/judge') },
                    { id: 'go-verifications', group: 'Navigate', label: 'Go to Verifications', hint: '/superadmin/verifications', icon: <AdminIcon name="check" />, onSelect: () => navigate('/superadmin/verifications') },
                    { id: 'go-ranker', group: 'Navigate', label: 'Go to Ranker', hint: '/superadmin/ranker', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/ranker') },
                    { id: 'go-blog', group: 'Navigate', label: 'Go to Blog', hint: '/superadmin/blogs', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/blogs') },
                    { id: 'go-parser', group: 'Navigate', label: 'Go to Resume parser', hint: '/superadmin/resume-parser', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/resume-parser') },
                ]}
            />
        </div>
    );
}

function AdminCharts({ recharts, safe }) {
    const { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } = recharts;
    return (
        <>
            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                <h2 className="text-lg font-bold text-gray-900 mb-6">Daily Signups (30 Days)</h2>
                <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={safe.dailySignups} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} dy={10} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} dx={-10} allowDecimals={false} />
                            <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }} />
                            <Line type="monotone" dataKey="count" stroke="#3b4f80" strokeWidth={3} dot={{ r: 4, fill: '#3b4f80', strokeWidth: 0 }} activeDot={{ r: 6 }} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                <h2 className="text-lg font-bold text-gray-900 mb-6">Top Performing Colleges</h2>
                <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={safe.topColleges.map((row) => ({
                                ...row,
                                label: row.college?.length > 36 ? row.college.slice(0, 35).trim() + '…' : row.college,
                            }))}
                            layout="vertical"
                            margin={{ top: 5, right: 30, left: 8, bottom: 5 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E5E7EB" />
                            <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} allowDecimals={false} />
                            <YAxis
                                type="category"
                                dataKey="label"
                                width={260}
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#374151', fontWeight: 500 }}
                                tickMargin={8}
                                interval={0}
                            />
                            <Tooltip
                                cursor={{ fill: '#F3F4F6' }}
                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', maxWidth: '320px' }}
                                formatter={(value) => [value, 'Referrals']}
                                labelFormatter={(label, payload) => {
                                    const fullName = payload?.[0]?.payload?.college;
                                    return fullName ?? label;
                                }}
                            />
                            <Bar dataKey="count" fill="#3b4f80" radius={[0, 4, 4, 0]} barSize={22} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </>
    );
}

function MetricCard({ title, value, subtitle, icon }) {
    return (
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between hover:shadow-md transition">
            <div className="flex items-start justify-between mb-4">
                <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">{title}</h3>
                <div className="bg-indigo-50 p-2 rounded-lg">
                    {IconSVG(icon)}
                </div>
            </div>
            <div>
                <p className="text-3xl font-black text-gray-900">{value}</p>
                <p className="text-xs text-gray-400 mt-1 font-medium">{subtitle}</p>
            </div>
        </div>
    );
}

function IconSVG(name) {
    const baseClass = "w-5 h-5 text-indigo-600";
    switch (name) {
        case 'users':
            return <svg className={baseClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
        case 'trending-up':
            return <svg className={baseClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>;
        case 'calendar':
            return <svg className={baseClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>;
        case 'star':
            return <svg className={baseClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>;
        case 'link':
            return <svg className={baseClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>;
        case 'mouse-pointer':
            return <svg className={baseClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" /></svg>;
        case 'check-circle':
            return <svg className={baseClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
        default:
            return null;
    }
}
