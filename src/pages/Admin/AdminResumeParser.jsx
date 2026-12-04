import { useState } from 'react';
import SingleParseTab from './parser/SingleParseTab';
import BulkParseTab from './parser/BulkParseTab';
import ReparseUserTab from './parser/ReparseUserTab';

const TABS = [
    { id: 'single', label: 'Parse a resume' },
    { id: 'bulk', label: 'Bulk parse' },
    { id: 'reparse', label: 'Reparse existing user' },
];

// Admin-only resume parser tool. The admin key entered on the login screen
// IS the X-Admin-Key sent with every API call. Mirrors the AdminAnalytics
// gating pattern for consistency with the rest of /superadmin/*.
export default function AdminResumeParser() {
    const [adminKey, setAdminKey] = useState('');
    const [authed, setAuthed] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(null);
    const [tab, setTab] = useState('single');

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!adminKey.trim()) return;
        // No auth-only health endpoint exists for the parser sandbox — accept
        // any non-empty key locally and let the server reject on first call.
        // The submitted key is never persisted to localStorage; refresh = re-auth.
        setPending(true);
        setError(null);
        setTimeout(() => {
            setAuthed(true);
            setPending(false);
        }, 0);
    };

    if (!authed) {
        return (
            <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-4 selection:bg-brand-navy selection:text-white">
                <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-gray-100">
                    <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center mb-6 shadow-sm mx-auto">
                        <svg className="w-6 h-6 text-brand-navy" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                    </div>
                    <h1 className="text-2xl font-black text-center text-gray-900 mb-2">Resume Parser</h1>
                    <p className="text-sm text-center text-gray-500 mb-8">Enter your admin key to continue.</p>
                    <form onSubmit={handleLogin} className="space-y-4">
                        {error && <div className="p-3 bg-red-50 border border-red-100 text-red-600 rounded-lg text-sm text-center">{error}</div>}
                        <input
                            type="password"
                            value={adminKey}
                            onChange={(e) => setAdminKey(e.target.value)}
                            placeholder="Admin key"
                            autoComplete="off"
                            className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy outline-none transition"
                            required
                        />
                        <button
                            type="submit"
                            disabled={pending || !adminKey.trim()}
                            className="w-full bg-[#1C2033] hover:bg-black text-white px-4 py-3 rounded-xl font-bold transition shadow-sm disabled:opacity-50"
                        >
                            {pending ? 'Verifying…' : 'Unlock'}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F8F9FB] p-4 sm:p-8">
            <div className="max-w-5xl mx-auto">
                <header className="mb-6">
                    <h1 className="text-2xl font-black text-gray-900">Resume Parser</h1>
                    <p className="text-sm text-gray-500 mt-1">Extract structured profile data from a candidate resume, run a batch, or refresh an existing user's profile.</p>
                </header>

                <nav className="flex gap-2 border-b border-gray-200 mb-6" role="tablist">
                    {TABS.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={tab === t.id}
                            onClick={() => setTab(t.id)}
                            className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px transition ${tab === t.id ? 'border-brand-navy text-brand-navy' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                        >
                            {t.label}
                        </button>
                    ))}
                </nav>

                {tab === 'single' && <SingleParseTab adminKey={adminKey} />}
                {tab === 'bulk' && <BulkParseTab adminKey={adminKey} />}
                {tab === 'reparse' && <ReparseUserTab adminKey={adminKey} />}
            </div>
        </div>
    );
}
