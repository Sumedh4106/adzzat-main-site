import React, { useState, useEffect, useRef } from 'react';
import { adminMatchCompany, adminCreateCompany } from '../../api/adminCompanies';

/**
 * CompanyPicker — typeahead with create-new affordance. Used by the
 * job form (replaces the plain `company` text input) and the bulk
 * upload preflight UI.
 *
 * Props:
 *   - adminKey: required for API calls
 *   - value: { id, slug, name } | null
 *   - onChange: ({ id, slug, name, logoUrl }) => void
 *   - autoFocus: boolean
 */
export default function CompanyPicker({ adminKey, value, onChange, autoFocus = false }) {
    const [query, setQuery] = useState(value?.name || '');
    const [matches, setMatches] = useState([]);
    const [candidates, setCandidates] = useState([]);
    const [loading, setLoading] = useState(false);
    const [open, setOpen] = useState(false);
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState(null);
    const debounceRef = useRef(null);
    const containerRef = useRef(null);

    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (!query || query.length < 2) {
            setMatches([]);
            setCandidates([]);
            return;
        }
        debounceRef.current = setTimeout(async () => {
            setLoading(true);
            try {
                const result = await adminMatchCompany(adminKey, { q: query });
                if (result.company) setMatches([result.company]);
                else setMatches([]);
                setCandidates(result.candidates || []);
            } catch (err) {
                console.error('match company failed', err);
                setMatches([]);
                setCandidates([]);
            } finally {
                setLoading(false);
            }
        }, 200);
        return () => debounceRef.current && clearTimeout(debounceRef.current);
    }, [query, adminKey]);

    useEffect(() => {
        function handleOutside(e) {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false);
            }
        }
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const pick = (c) => {
        onChange({ id: c.id, slug: c.slug, name: c.name, logoUrl: c.logoUrl, website: c.website, verified: !!c.verifiedAt });
        setQuery(c.name);
        setOpen(false);
    };

    const handleCreateNew = async () => {
        if (!query.trim()) return;
        setCreating(true);
        setCreateError(null);
        try {
            const created = await adminCreateCompany(adminKey, { name: query.trim(), status: 'pending_review' });
            pick(created);
        } catch (err) {
            const msg = err?.response?.data?.error || err?.message || 'failed to create';
            setCreateError(msg);
        } finally {
            setCreating(false);
        }
    };

    return (
        <div className="relative" ref={containerRef}>
            <input
                type="text"
                value={query}
                placeholder="Search a company or type to create..."
                autoFocus={autoFocus}
                onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                    if (value && e.target.value !== value.name) onChange(null);
                }}
                onFocus={() => setOpen(true)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {value?.id ? (
                <div className="mt-1 flex items-center gap-2 text-xs text-green-700">
                    <span className="inline-block w-2 h-2 rounded-full bg-green-500" />
                    Linked: {value.name} (#{value.id}{value.verified ? ' ✓' : ''})
                </div>
            ) : null}

            {open && query.length >= 2 ? (
                <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg max-h-72 overflow-y-auto">
                    {loading ? (
                        <div className="px-3 py-2 text-xs text-gray-500">Searching…</div>
                    ) : null}

                    {matches.map((m) => (
                        <button
                            key={`m-${m.id}`}
                            type="button"
                            onClick={() => pick(m)}
                            className="block w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-gray-100"
                        >
                            <div className="font-medium text-sm">{m.name} {m.verifiedAt ? <span className="text-green-600 text-xs">✓ verified</span> : <span className="text-gray-400 text-xs">unverified</span>}</div>
                            <div className="text-xs text-gray-500">{m.slug} · {m.industry || 'no industry'}</div>
                        </button>
                    ))}

                    {candidates.length > 0 ? (
                        <div className="px-3 py-1 text-xs text-gray-500 bg-gray-50 border-y">Possible matches (click to use)</div>
                    ) : null}
                    {candidates.map((c) => (
                        <button
                            key={`c-${c.company.id}`}
                            type="button"
                            onClick={() => pick(c.company)}
                            className="block w-full text-left px-3 py-2 hover:bg-yellow-50 border-b border-gray-100"
                        >
                            <div className="text-sm">{c.company.name} <span className="text-xs text-yellow-700">~{Math.round(c.confidence * 100)}%</span></div>
                            <div className="text-xs text-gray-500">{c.company.slug}</div>
                        </button>
                    ))}

                    {!loading && matches.length === 0 ? (
                        <div className="px-3 py-2">
                            <button
                                type="button"
                                onClick={handleCreateNew}
                                disabled={creating}
                                className="text-sm text-blue-600 font-medium hover:underline disabled:opacity-50"
                            >
                                {creating ? 'Creating…' : `+ Create "${query.trim()}" as a new company`}
                            </button>
                            {createError ? <div className="text-xs text-red-600 mt-1">{createError}</div> : null}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
