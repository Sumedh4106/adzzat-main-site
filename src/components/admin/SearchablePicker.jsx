import { useState, useEffect, useMemo, useRef, useCallback, useId } from 'react';

/**
 * SearchablePicker — generic combobox for picking one item from a list.
 *
 * Replaces native <select> on admin pages where the option list is
 * long enough that a typed substring search beats scrolling. Built
 * for the Job and Candidate pickers on AdminJudge but kept generic so
 * other admin pages can reuse.
 *
 * @template T
 * @param {{
 *   items: T[],
 *   value: T | null,
 *   onChange: (item: T | null) => void,
 *   getKey: (item: T) => string | number,
 *   getLabel: (item: T) => string,
 *   getSecondary?: (item: T) => string,
 *   getSearchableText?: (item: T) => string,
 *   placeholder?: string,
 *   emptyText?: string,
 *   loading?: boolean,
 *   onQueryChange?: (q: string) => void,
 *   id?: string,
 *   ariaLabel?: string,
 * }} props
 */
export default function SearchablePicker({
    items,
    value,
    onChange,
    getKey,
    getLabel,
    getSecondary,
    getSearchableText,
    placeholder = 'Select…',
    emptyText = 'No matches',
    loading = false,
    onQueryChange,
    id,
    ariaLabel,
}) {
    const generatedId = useId();
    const inputId = id || `searchable-picker-${generatedId}`;
    const listboxId = `${inputId}-listbox`;

    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const listboxRef = useRef(null);

    // Notify parent on query changes (used for server-side autocomplete).
    // Memo'd so the consumer's effects don't loop on every render of this.
    useEffect(() => {
        if (onQueryChange) onQueryChange(query);
    }, [query, onQueryChange]);

    // Filtered items. When the consumer supplies onQueryChange (server
    // search) the items prop is already pre-filtered — local search is
    // a no-op. Otherwise we filter client-side on the searchableText
    // (or label fallback).
    const filtered = useMemo(() => {
        if (onQueryChange) return items; // server-filtered
        const q = query.trim().toLowerCase();
        if (!q) return items;
        return items.filter((item) => {
            const text = getSearchableText
                ? getSearchableText(item)
                : `${getLabel(item)} ${getSecondary ? getSecondary(item) : ''}`;
            return text.toLowerCase().includes(q);
        });
    }, [items, query, getLabel, getSecondary, getSearchableText, onQueryChange]);

    // Click-outside collapses the dropdown.
    useEffect(() => {
        if (!open) return;
        const onDocClick = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, [open]);

    // Effective active index — derived rather than a separate state
    // assignment so we don't trigger setState-in-effect when the
    // filtered list shrinks past the current activeIndex.
    const safeActive = filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

    // Auto-scroll the active option into view.
    useEffect(() => {
        if (!open || !listboxRef.current) return;
        const el = listboxRef.current.querySelector(`[data-idx="${safeActive}"]`);
        if (el && typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ block: 'nearest' });
        }
    }, [safeActive, open]);

    const selectIndex = useCallback((idx) => {
        const item = filtered[idx];
        if (!item) return;
        onChange(item);
        setOpen(false);
        setQuery('');
    }, [filtered, onChange]);

    const handleKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            setActiveIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (open) selectIndex(safeActive);
            else setOpen(true);
        } else if (e.key === 'Escape') {
            setOpen(false);
        }
    };

    const clearSelection = () => {
        onChange(null);
        setQuery('');
        setOpen(true);
        inputRef.current?.focus();
    };

    const displayValue = value && !open ? getLabel(value) : query;

    return (
        <div ref={containerRef} className="relative">
            <div className={`flex items-center border rounded-lg bg-white transition focus-within:ring-1 focus-within:ring-brand-navy focus-within:border-brand-navy ${open ? 'ring-1 ring-brand-navy border-brand-navy' : 'border-gray-300'}`}>
                <input
                    ref={inputRef}
                    id={inputId}
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    aria-label={ariaLabel}
                    aria-expanded={open}
                    aria-controls={listboxId}
                    aria-autocomplete="list"
                    aria-activedescendant={open ? `${inputId}-opt-${safeActive}` : undefined}
                    value={displayValue}
                    onChange={(e) => { setQuery(e.target.value); setOpen(true); setActiveIndex(0); }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={handleKeyDown}
                    placeholder={value ? getLabel(value) : placeholder}
                    className="flex-1 px-3 py-2 text-sm bg-transparent outline-none rounded-lg"
                />
                {value && (
                    <button
                        type="button"
                        onClick={clearSelection}
                        aria-label="Clear selection"
                        className="px-2 text-gray-400 hover:text-gray-700"
                    >
                        ×
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => { setOpen((o) => !o); inputRef.current?.focus(); }}
                    aria-label="Toggle options"
                    className="px-2 text-gray-400 hover:text-gray-700"
                    tabIndex={-1}
                >
                    <svg className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                </button>
            </div>

            {open && (
                <ul
                    ref={listboxRef}
                    id={listboxId}
                    role="listbox"
                    className="absolute z-20 mt-1 w-full max-h-72 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg"
                >
                    {loading ? (
                        <li className="px-3 py-2 text-xs text-gray-500">Loading…</li>
                    ) : filtered.length === 0 ? (
                        <li className="px-3 py-2 text-xs text-gray-500">{emptyText}</li>
                    ) : (
                        filtered.map((item, idx) => {
                            const k = getKey(item);
                            const isActive = idx === safeActive;
                            const isSelected = value && getKey(value) === k;
                            return (
                                <li
                                    key={k}
                                    id={`${inputId}-opt-${idx}`}
                                    data-idx={idx}
                                    role="option"
                                    aria-selected={isSelected}
                                    onMouseDown={(e) => { e.preventDefault(); selectIndex(idx); }}
                                    onMouseEnter={() => setActiveIndex(idx)}
                                    className={`px-3 py-2 text-sm cursor-pointer border-b border-gray-100 last:border-0 ${isActive ? 'bg-brand-navy/5' : 'hover:bg-gray-50'} ${isSelected ? 'font-semibold' : ''}`}
                                >
                                    <div className="text-gray-900">{getLabel(item)}</div>
                                    {getSecondary && (
                                        <div className="text-xs text-gray-500 truncate">{getSecondary(item)}</div>
                                    )}
                                </li>
                            );
                        })
                    )}
                </ul>
            )}
        </div>
    );
}
