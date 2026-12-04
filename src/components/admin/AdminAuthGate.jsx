import React, { useState } from 'react';
import AdminIcon from './AdminIcon';

/**
 * AdminAuthGate — uniform admin-key login screen used by every admin
 * page. Replaces the three different login layouts that existed across
 * AdminJobs, AdminCompanies, and AdminAnalytics.
 *
 * @param {{
 *   title?: string,
 *   subtitle?: string,
 *   onAuthenticate: (key: string) => Promise<void> | void,
 *   storageKey?: string,
 * }} props
 */
export default function AdminAuthGate({
    title = 'Admin access',
    subtitle = 'Enter your admin key to continue.',
    onAuthenticate,
    storageKey = 'adminKey',
}) {
    const [key, setKey] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!key.trim()) return;
        setLoading(true);
        setError(null);
        try {
            await onAuthenticate(key);
            sessionStorage.setItem(storageKey, key);
        } catch (err) {
            setError(err?.response?.data?.error || err?.message || 'Authentication failed.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-4 selection:bg-brand-navy selection:text-white">
            <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-gray-100">
                <div className="w-12 h-12 bg-brand-navy/10 rounded-xl flex items-center justify-center mb-6 mx-auto">
                    <AdminIcon name="lock" className="w-6 h-6 text-brand-navy" />
                </div>
                <h1 className="text-2xl font-bold text-center text-gray-900 mb-1">{title}</h1>
                <p className="text-sm text-center text-gray-500 mb-6">{subtitle}</p>
                <form onSubmit={handleSubmit} className="space-y-3">
                    {error ? (
                        <div className="p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg text-sm font-medium">
                            {error}
                        </div>
                    ) : null}
                    <input
                        type="password"
                        value={key}
                        onChange={(e) => setKey(e.target.value)}
                        placeholder="Admin key"
                        autoFocus
                        autoComplete="current-password"
                        className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm"
                        required
                    />
                    <button
                        type="submit"
                        disabled={loading || !key.trim()}
                        className="w-full px-4 py-2.5 bg-brand-navy text-white rounded-lg font-semibold text-sm hover:bg-brand-navy-light transition disabled:opacity-50"
                    >
                        {loading ? 'Verifying…' : 'Continue'}
                    </button>
                </form>
            </div>
        </div>
    );
}
