import { useEffect, useRef, useState } from 'react';
import { ArrowUpRightIcon, ChevronDownIcon, CheckIcon } from '@heroicons/react/24/outline';
import { safeExternalUrl } from '../../lib/adzzatList';

/**
 * Shared presentational primitives for Eshller's List. Pure render helpers
 * only — grouping/filter/CTA logic lives in src/lib/adzzatList.js.
 */

/** Em-dash placeholder for anything with no public evidence. */
export function Empty() {
    return <span className="text-text-3">—</span>;
}

/**
 * External link that only renders as a link when the URL survives the
 * http(s) allowlist.
 *
 * @param {{href: string|null, children: import('react').ReactNode, onClick?: () => void, className?: string}} props
 */
export function ExternalLink({ href, children, onClick, className = '' }) {
    const url = safeExternalUrl(href);
    if (!url) return children ? <span className={className}>{children}</span> : <Empty />;
    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClick}
            className={`group/link inline-flex items-center gap-1 text-brand-navy font-semibold hover:text-match-strong transition-colors ${className}`}
        >
            {children}
            <ArrowUpRightIcon className="w-3 h-3 opacity-0 -translate-y-px group-hover/link:opacity-100 transition-opacity shrink-0" aria-hidden="true" />
        </a>
    );
}

/**
 * Button-shaped CTA. `external` links open the provider in a new tab;
 * mailto CTAs open the user's mail client in the same tab.
 *
 * @param {{href: string, primary?: boolean, external?: boolean, onClick?: () => void, children: import('react').ReactNode}} props
 */
export function ActionLink({ href, primary = false, external = false, onClick, children }) {
    const isMail = typeof href === 'string' && href.startsWith('mailto:');
    const url = isMail ? href : safeExternalUrl(href);
    if (!url) return null;
    return (
        <a
            href={url}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            onClick={onClick}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors ${
                primary
                    ? 'bg-brand-navy text-white hover:bg-brand-navy-light'
                    : 'border border-line-2 bg-white text-ink-soft hover:border-ink/40 hover:text-ink'
            }`}
        >
            {children}
            <ArrowUpRightIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
        </a>
    );
}

/** Small outlined tag in Adzzat hairlines. */
export function Tag({ children }) {
    return (
        <span className="inline-flex items-center rounded-md border border-line-2 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-ink-soft whitespace-nowrap">
            {children}
        </span>
    );
}

/**
 * Quick-filter / tab pill: hairline at rest, ink fill when active.
 *
 * @param {{active: boolean, onClick: () => void, children: import('react').ReactNode}} props
 */
export function FilterChip({ active, onClick, children }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`inline-flex h-9 items-center justify-center rounded-full border px-4 min-w-[3.75rem] text-[13px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                active
                    ? 'border-ink bg-ink text-white'
                    : 'border-line-2 bg-white text-text-2 hover:border-ink/40 hover:text-ink'
            }`}
        >
            {children}
        </button>
    );
}

/**
 * Multi-select dropdown: a button that opens a checkbox list. Closes on
 * outside click or Escape. Options are plain strings.
 *
 * @param {{label: string, options: string[], selected: string[], onToggle: (value: string) => void, onClear: () => void}} props
 */
export function Dropdown({ label, options, selected, onToggle, onClear }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    if (!options || options.length === 0) return null;
    const count = selected.length;

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={open}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold cursor-pointer transition-colors ${
                    count > 0 ? 'border-ink bg-navy-tint text-ink' : 'border-line-2 bg-white text-text-2 hover:border-ink/40 hover:text-ink'
                } h-10`}
            >
                {label}
                {count > 0 && (
                    <span className="inline-flex items-center justify-center rounded-full bg-ink px-1.5 min-w-5 h-5 text-[11px] font-bold text-white tabular-nums">
                        {count}
                    </span>
                )}
                <ChevronDownIcon className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {open && (
                <div
                    role="listbox"
                    aria-multiselectable="true"
                    aria-label={label}
                    className="absolute left-0 z-40 mt-2 w-72 max-h-80 overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-pop"
                >
                    {count > 0 && (
                        <button
                            type="button"
                            onClick={onClear}
                            className="mb-1 w-full rounded-lg px-2 py-1.5 text-left text-xs font-bold text-text-2 hover:bg-canvas hover:text-rose cursor-pointer"
                        >
                            Clear {label.toLowerCase()}
                        </button>
                    )}
                    {options.map((value) => {
                        const active = selected.includes(value);
                        return (
                            <button
                                key={value}
                                type="button"
                                role="option"
                                aria-selected={active}
                                onClick={() => onToggle(value)}
                                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm cursor-pointer transition-colors ${
                                    active ? 'bg-navy-tint text-ink font-semibold' : 'text-ink-soft hover:bg-canvas'
                                }`}
                            >
                                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${active ? 'border-ink bg-ink text-white' : 'border-line-2 bg-white'}`}>
                                    {active && <CheckIcon className="w-3 h-3" aria-hidden="true" />}
                                </span>
                                <span className="truncate">{value}</span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

/**
 * Definition item inside an expanded asset. Renders nothing when empty.
 *
 * @param {{label: string, children: import('react').ReactNode}} props
 */
export function Detail({ label, children }) {
    if (children === null || children === undefined || children === '' || children === false) return null;
    return (
        <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-text-3">{label}</dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-ink-soft">{children}</dd>
        </div>
    );
}
