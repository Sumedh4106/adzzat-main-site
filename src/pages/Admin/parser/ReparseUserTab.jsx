import { useEffect, useRef, useState } from 'react';
import { adminReparseUserResume, adminDownloadResume, adminSearchUsers } from '../../../api/adminJobs';

// Best-effort human render of a parsed field value. Arrays of objects render
// one line per item with the most identifying keys; arrays of strings render
// as a comma list; objects render as key:value pairs; primitives render
// verbatim. Falls back to JSON for any shape not handled.
function formatFieldValue(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);

    if (Array.isArray(value)) {
        if (value.length === 0) return '(empty)';
        if (value.every((v) => typeof v === 'string')) {
            return value.join(', ');
        }
        // Array of objects — render one line per item with key fields.
        return value.map((item, i) => {
            if (item == null || typeof item !== 'object') return String(item);
            const keys = Object.keys(item).filter((k) => item[k] !== '' && item[k] != null && !(Array.isArray(item[k]) && item[k].length === 0));
            const summary = keys
                .slice(0, 4)
                .map((k) => {
                    const v = item[k];
                    if (Array.isArray(v)) return `${k}: ${v.join(', ')}`;
                    if (typeof v === 'object') return `${k}: ${JSON.stringify(v)}`;
                    return `${k}: ${v}`;
                })
                .join(' · ');
            return `${i + 1}. ${summary}`;
        }).join('\n');
    }

    if (typeof value === 'object') {
        const keys = Object.keys(value).filter((k) => value[k] !== '' && value[k] != null && !(Array.isArray(value[k]) && value[k].length === 0));
        if (keys.length === 0) return '(empty)';
        return keys.map((k) => `${k}: ${typeof value[k] === 'object' ? JSON.stringify(value[k]) : value[k]}`).join(' · ');
    }

    try {
        return JSON.stringify(value);
    } catch {
        return String(value);
    }
}

const MIN_SEARCH = 2;
const DEBOUNCE_MS = 250;

export default function ReparseUserTab({ adminKey }) {
    // Search/autocomplete state.
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);
    const [selected, setSelected] = useState(null); // {userId, displayName, email, hasResume}

    // Reparse state.
    const [force, setForce] = useState(false);
    const [pending, setPending] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    // Debounced search — fires DEBOUNCE_MS after the last keystroke.
    // When the admin has just picked a user and the input now mirrors that
    // user's display name, skip the search entirely. Otherwise the effect
    // would re-fetch and reopen the dropdown right after a click, which
    // looks like the dropdown "stays open" to the user.
    useEffect(() => {
        const trimmed = query.trim();
        if (trimmed.length < MIN_SEARCH) {
            setResults([]);
            setShowDropdown(false);
            return undefined;
        }
        if (selected && trimmed === (selected.displayName || selected.email || selected.userId)) {
            return undefined;
        }
        let cancelled = false;
        const timer = setTimeout(async () => {
            setSearching(true);
            try {
                const users = await adminSearchUsers(adminKey, trimmed, { limit: 20 });
                if (cancelled) return;
                setResults(users);
                setShowDropdown(true);
            } catch (err) {
                if (cancelled) return;
                setError(err?.response?.data?.error || err?.message || 'Search failed');
            } finally {
                if (!cancelled) setSearching(false);
            }
        }, DEBOUNCE_MS);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query, adminKey, selected]);

    const dropdownRef = useRef(null);
    // Click-outside to close the dropdown.
    useEffect(() => {
        if (!showDropdown) return undefined;
        const onDoc = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', onDoc);
        return () => document.removeEventListener('mousedown', onDoc);
    }, [showDropdown]);

    const onPick = (u) => {
        setSelected(u);
        setQuery(u.displayName || u.email || u.userId);
        setShowDropdown(false);
        setResult(null);
        setError(null);
    };

    const clearSelection = () => {
        setSelected(null);
        setQuery('');
        setResult(null);
        setError(null);
    };

    const handleReparse = async (e) => {
        e.preventDefault();
        if (!selected) return;
        setPending(true);
        setError(null);
        setResult(null);
        try {
            const data = await adminReparseUserResume(adminKey, selected.userId, { force });
            setResult(data);
        } catch (err) {
            setError(err?.response?.data?.error || err?.message || 'Reparse failed');
        } finally {
            setPending(false);
        }
    };

    const handleDownload = async () => {
        if (!selected) return;
        try {
            await adminDownloadResume(adminKey, selected.userId);
        } catch (err) {
            setError(err?.response?.data?.error || err?.message || 'Download failed');
        }
    };

    return (
        <div className="space-y-6">
            <form onSubmit={handleReparse} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
                <div className="relative" ref={dropdownRef}>
                    <label htmlFor="reparse-user-search" className="block text-sm font-semibold text-gray-700 mb-2">User</label>
                    <input
                        id="reparse-user-search"
                        type="text"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            if (selected) setSelected(null);
                        }}
                        onFocus={() => results.length > 0 && setShowDropdown(true)}
                        placeholder="Search by name or email…"
                        autoComplete="off"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />

                    {searching && (
                        <div className="absolute right-3 top-9 text-xs text-gray-400">searching…</div>
                    )}

                    {showDropdown && (
                        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-72 overflow-auto">
                            {results.length === 0 ? (
                                <div className="px-3 py-2 text-sm text-gray-500">No users match "{query}"</div>
                            ) : (
                                results.map((u) => (
                                    <button
                                        key={u.userId}
                                        type="button"
                                        onClick={() => onPick(u)}
                                        className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 border-b border-gray-100 last:border-0 flex items-center justify-between gap-3"
                                    >
                                        <span className="min-w-0">
                                            <span className="block font-medium text-gray-900 truncate">{u.displayName || '(no name)'}</span>
                                            <span className="block text-xs text-gray-500 truncate">{u.email || u.userId}</span>
                                        </span>
                                        {u.hasResume ? (
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 shrink-0">resume</span>
                                        ) : (
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 shrink-0">no resume</span>
                                        )}
                                    </button>
                                ))
                            )}
                        </div>
                    )}
                </div>

                {selected && (
                    <div className="flex items-center justify-between gap-3 px-3 py-2 bg-blue-50 border border-blue-100 rounded-lg text-sm">
                        <div className="min-w-0">
                            <div className="font-medium text-gray-900 truncate">{selected.displayName || '(no name)'}</div>
                            <div className="text-xs text-gray-600 truncate font-mono">{selected.userId} · {selected.email}</div>
                        </div>
                        <button type="button" onClick={clearSelection} className="text-xs text-gray-600 hover:text-gray-900">change</button>
                    </div>
                )}

                <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />
                    <span>
                        <span className="font-semibold">force</span> — overwrite existing profile data
                        <span className="block text-xs text-gray-500">Default off: only-if-empty (preserves user-entered values).</span>
                    </span>
                </label>

                <div className="flex gap-2">
                    <button
                        type="submit"
                        disabled={!selected || pending}
                        className="px-5 py-2.5 bg-[#1C2033] text-white rounded-xl text-sm font-semibold disabled:opacity-50"
                    >
                        {pending ? 'Reparsing…' : 'Reparse'}
                    </button>
                    <button
                        type="button"
                        onClick={handleDownload}
                        disabled={!selected || pending}
                        className="px-5 py-2.5 bg-white text-gray-700 border border-gray-300 rounded-xl text-sm font-semibold disabled:opacity-50"
                    >
                        View stored resume
                    </button>
                </div>
            </form>

            {error && <div className="p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg text-sm">{error}</div>}

            {result && (
                <div className="bg-white border border-gray-200 rounded-xl p-5">
                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Reparse result</h3>
                    <div className="grid grid-cols-3 gap-3 text-sm">
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                            <div className="text-xs uppercase text-emerald-700 font-semibold">Written</div>
                            <div className="text-2xl font-bold text-emerald-900">{result.written ?? 0}</div>
                        </div>
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                            <div className="text-xs uppercase text-amber-700 font-semibold">Skipped</div>
                            <div className="text-2xl font-bold text-amber-900">{result.skipped ?? 0}</div>
                        </div>
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                            <div className="text-xs uppercase text-red-700 font-semibold">Errors</div>
                            <div className="text-2xl font-bold text-red-900">{result.errors ?? 0}</div>
                        </div>
                    </div>
                    {force && (
                        <p className="mt-3 text-xs text-amber-700">⚠ force=true — existing profile data was overwritten.</p>
                    )}

                    {Array.isArray(result.fields) && result.fields.length > 0 && (
                        <div className="mt-5 border-t border-gray-100 pt-4">
                            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">Field-by-field</h4>
                            <ul className="divide-y divide-gray-100 text-sm">
                                {result.fields.map((f) => {
                                    const cls =
                                        f.status === 'written' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                        f.status === 'skipped' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                        'bg-red-50 text-red-700 border-red-200';
                                    const valueText = formatFieldValue(f.value);
                                    const previousText = formatFieldValue(f.previous);
                                    return (
                                        <li key={f.field} className="py-3">
                                            <div className="flex items-start justify-between gap-3 mb-1">
                                                <div className="font-mono text-sm font-semibold text-gray-900">{f.field}</div>
                                                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold uppercase tracking-wide shrink-0 ${cls}`}>{f.status}</span>
                                            </div>
                                            {f.error && (
                                                <div className="text-xs text-red-700 bg-red-50 border border-red-100 rounded px-2 py-1 mb-1">{f.error}</div>
                                            )}
                                            {f.status === 'written' && valueText && (
                                                <div className="text-xs">
                                                    <span className="text-emerald-700 font-semibold">written:</span>{' '}
                                                    <span className="text-gray-800 whitespace-pre-wrap">{valueText}</span>
                                                </div>
                                            )}
                                            {f.status === 'skipped' && (
                                                <div className="space-y-1">
                                                    {previousText && (
                                                        <div className="text-xs">
                                                            <span className="text-gray-500 font-semibold">user already had:</span>{' '}
                                                            <span className="text-gray-800 whitespace-pre-wrap">{previousText}</span>
                                                        </div>
                                                    )}
                                                    {valueText && (
                                                        <div className="text-xs">
                                                            <span className="text-amber-700 font-semibold">parser proposed:</span>{' '}
                                                            <span className="text-gray-800 whitespace-pre-wrap">{valueText}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                            {f.status === 'error' && valueText && (
                                                <div className="text-xs">
                                                    <span className="text-red-700 font-semibold">attempted:</span>{' '}
                                                    <span className="text-gray-800 whitespace-pre-wrap">{valueText}</span>
                                                </div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                            <p className="mt-3 text-xs text-gray-500">
                                <span className="font-semibold text-emerald-700">written</span> = parser populated this section ·{' '}
                                <span className="font-semibold text-amber-700">skipped</span> = user already had data here (only-if-empty preserves manual edits) ·{' '}
                                <span className="font-semibold text-red-700">error</span> = write failed
                            </p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
