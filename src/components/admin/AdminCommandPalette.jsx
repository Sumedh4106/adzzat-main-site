import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import AdminIcon from './AdminIcon';

/**
 * AdminCommandPalette — Cmd/Ctrl+K opens, type to filter, ↑↓ to
 * navigate, Enter to run, Esc to close. Built without external deps so
 * the bundle stays lean.
 *
 * Two command kinds:
 *   1. Static actions (navigate to a page, trigger a callback)
 *   2. Async results (live job/company search via the optional fetcher)
 *
 * @param {{
 *   actions?: Array<{ id: string, label: string, hint?: string, group?: string, onSelect: () => void, icon?: React.ReactNode }>,
 *   fetcher?: (q: string) => Promise<Array<{ id: string, label: string, hint?: string, group?: string, onSelect: () => void, icon?: React.ReactNode }>>,
 * }} props
 */
export default function AdminCommandPalette({ actions = [], fetcher }) {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const [cursor, setCursor] = useState(0);
    const [remote, setRemote] = useState([]);
    const inputRef = useRef(null);
    const debounceRef = useRef(null);
    const navigate = useNavigate();

    // Cmd/Ctrl+K toggles the palette globally.
    useEffect(() => {
        const onKey = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setOpen((v) => !v);
            } else if (e.key === 'Escape' && open) {
                setOpen(false);
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open]);

    // Reset state when closing.
    useEffect(() => {
        if (!open) {
            setQ('');
            setCursor(0);
            setRemote([]);
            return;
        }
        // Focus input after the dialog mounts.
        const t = setTimeout(() => inputRef.current?.focus(), 30);
        return () => clearTimeout(t);
    }, [open]);

    // Debounced async fetch.
    useEffect(() => {
        if (!fetcher) return;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (!q || q.length < 2) {
            setRemote([]);
            return;
        }
        debounceRef.current = setTimeout(async () => {
            try {
                const results = await fetcher(q);
                setRemote(Array.isArray(results) ? results : []);
            } catch (err) {
                console.error('command palette fetch failed', err);
                setRemote([]);
            }
        }, 250);
        return () => debounceRef.current && clearTimeout(debounceRef.current);
    }, [q, fetcher]);

    const filtered = useMemo(() => {
        const lower = q.trim().toLowerCase();
        const filteredActions = !lower
            ? actions
            : actions.filter((a) =>
                  a.label.toLowerCase().includes(lower) || (a.hint || '').toLowerCase().includes(lower),
              );
        return [...filteredActions, ...remote];
    }, [actions, remote, q]);

    useEffect(() => {
        // Clamp cursor when results change.
        if (cursor >= filtered.length) setCursor(0);
    }, [filtered, cursor]);

    if (!open) return null;

    const onKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, Math.max(0, filtered.length - 1)));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setCursor((c) => Math.max(0, c - 1));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const item = filtered[cursor];
            if (item) {
                item.onSelect({ navigate });
                setOpen(false);
            }
        }
    };

    // Group items by their `group` field for visual sections.
    const grouped = filtered.reduce((acc, item) => {
        const g = item.group || 'Actions';
        if (!acc[g]) acc[g] = [];
        acc[g].push(item);
        return acc;
    }, {});

    let runningIdx = -1;

    return (
        <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-start justify-center p-4 pt-[15vh]" onClick={() => setOpen(false)}>
            <div
                className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-gray-100 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center px-4 border-b border-gray-100">
                    <AdminIcon name="search" className="w-4 h-4 text-gray-400 shrink-0" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        onKeyDown={onKeyDown}
                        placeholder="Search jobs, companies, or run an action…"
                        className="flex-1 px-3 py-3.5 text-sm outline-none bg-transparent"
                    />
                    <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono text-gray-400 bg-gray-100 border border-gray-200">Esc</kbd>
                </div>

                <div className="max-h-[60vh] overflow-y-auto py-1">
                    {filtered.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm text-gray-400">
                            {q.length < 2 ? 'Start typing to search…' : 'No matches.'}
                        </div>
                    ) : (
                        Object.entries(grouped).map(([group, items]) => (
                            <div key={group}>
                                <div className="px-4 pt-2 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{group}</div>
                                {items.map((item) => {
                                    runningIdx++;
                                    const active = runningIdx === cursor;
                                    return (
                                        <button
                                            key={item.id}
                                            onMouseEnter={(() => {
                                                const idx = runningIdx;
                                                return () => setCursor(idx);
                                            })()}
                                            onClick={() => {
                                                item.onSelect({ navigate });
                                                setOpen(false);
                                            }}
                                            className={`w-full text-left px-4 py-2 flex items-center gap-3 ${active ? 'bg-brand-navy/10' : 'hover:bg-gray-50'}`}
                                        >
                                            <span className={`shrink-0 w-7 h-7 rounded-md flex items-center justify-center ${active ? 'bg-brand-navy/20 text-brand-navy' : 'bg-gray-100 text-gray-500'}`}>
                                                {item.icon || <AdminIcon name="chevron-right" className="w-4 h-4" />}
                                            </span>
                                            <span className="flex-1 min-w-0">
                                                <span className="block text-sm text-gray-900 truncate">{item.label}</span>
                                                {item.hint ? <span className="block text-xs text-gray-500 truncate">{item.hint}</span> : null}
                                            </span>
                                            {active ? <kbd className="text-[10px] font-mono text-gray-400">↵</kbd> : null}
                                        </button>
                                    );
                                })}
                            </div>
                        ))
                    )}
                </div>

                <div className="border-t border-gray-100 px-4 py-2 flex items-center justify-between text-[10px] text-gray-400">
                    <span>↑↓ navigate · ↵ select · Esc close</span>
                    <span>⌘ K to toggle</span>
                </div>
            </div>
        </div>
    );
}
