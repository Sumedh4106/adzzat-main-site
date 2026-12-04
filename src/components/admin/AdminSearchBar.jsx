import React, { useEffect, useRef, useState } from 'react';
import AdminIcon from './AdminIcon';

/**
 * AdminSearchBar — responsive advanced search with:
 *   - Debounced text input (300ms default)
 *   - Status filter chips (multi-select-friendly)
 *   - Sort dropdown
 *   - Optional secondary filter slot (custom select)
 *   - Visible "/" keyboard shortcut to focus, Esc to clear
 *
 * State stays in the parent — this component is a pure controlled
 * input. The debounce is local so we don't fire a query on every
 * keystroke.
 *
 * @param {{
 *   query: string,
 *   onQueryChange: (q: string) => void,
 *   onInputValueChange?: (q: string) => void,
 *   placeholder?: string,
 *   statusOptions?: { value: string, label: string }[],
 *   activeStatus?: string,
 *   onStatusChange?: (s: string) => void,
 *   sortOptions?: { value: string, label: string }[],
 *   activeSort?: string,
 *   onSortChange?: (s: string) => void,
 *   children?: React.ReactNode,  // extra filter slots
 *   resultCount?: number | null,
 *   debounceMs?: number,
 * }} props
 */
export default function AdminSearchBar({
    query,
    onQueryChange,
    onInputValueChange,
    placeholder = 'Search…',
    statusOptions,
    activeStatus,
    onStatusChange,
    sortOptions,
    activeSort,
    onSortChange,
    children,
    resultCount,
    debounceMs = 300,
}) {
    const [local, setLocal] = useState(query || '');
    const inputRef = useRef(null);
    const debounceRef = useRef(null);

    // Sync external updates (e.g. URL state) into the local input.
    useEffect(() => {
        if (query !== local) setLocal(query || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query]);

    // Debounce upward emits — only fire after the user stops typing.
    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (local === query) return;
        debounceRef.current = setTimeout(() => onQueryChange(local), debounceMs);
        return () => debounceRef.current && clearTimeout(debounceRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [local]);

    const handleInputChange = (value) => {
        setLocal(value);
        if (onInputValueChange) onInputValueChange(value);
    };

    // Global "/" focuses the search box; Esc clears.
    useEffect(() => {
        const onKey = (e) => {
            const tag = (e.target?.tagName || '').toLowerCase();
            const editable = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;
            if (e.key === '/' && !editable) {
                e.preventDefault();
                inputRef.current?.focus();
            } else if (e.key === 'Escape' && document.activeElement === inputRef.current) {
                handleInputChange('');
                onQueryChange('');
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 mb-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                        <AdminIcon name="search" className="w-4 h-4" />
                    </span>
                    <input
                        ref={inputRef}
                        type="search"
                        value={local}
                        onChange={(e) => handleInputChange(e.target.value)}
                        placeholder={placeholder}
                        className="w-full pl-9 pr-16 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm"
                    />
                    <kbd className="hidden sm:inline-flex absolute right-3 top-1/2 -translate-y-1/2 items-center px-1.5 py-0.5 rounded text-[10px] font-mono text-gray-400 bg-gray-100 border border-gray-200">/</kbd>
                </div>

                {sortOptions && sortOptions.length > 0 ? (
                    <select
                        value={activeSort || ''}
                        onChange={(e) => onSortChange && onSortChange(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none"
                    >
                        {sortOptions.map((o) => (
                            <option key={o.value} value={o.value}>Sort: {o.label}</option>
                        ))}
                    </select>
                ) : null}

                {children}
            </div>

            {statusOptions && statusOptions.length > 0 ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                    {statusOptions.map((opt) => {
                        const active = (activeStatus || '') === opt.value;
                        return (
                            <button
                                key={opt.value || 'all'}
                                type="button"
                                onClick={() => onStatusChange && onStatusChange(opt.value)}
                                className={`px-3 py-1 text-xs font-medium rounded-full transition border ${active
                                    ? 'bg-brand-navy text-white border-brand-navy'
                                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50 hover:border-gray-300'}`}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                    {typeof resultCount === 'number' ? (
                        <span className="ml-auto text-xs text-gray-500">{resultCount.toLocaleString()} result{resultCount === 1 ? '' : 's'}</span>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
