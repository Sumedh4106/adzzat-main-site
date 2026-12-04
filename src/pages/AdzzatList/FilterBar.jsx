import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { CATEGORIES, DROPDOWNS, FEATURED, hasActiveFilters } from '../../lib/adzzatList';
import { Dropdown, FilterChip } from './ListPrimitives';

/**
 * The discovery controls, in the order the brief lays them out:
 * category tabs → featured quick filters → five dropdowns + search.
 *
 * @param {{
 *   category: string, filters: object, facets: object, counts: {orgs: number, assets: number, total: number}|null,
 *   onCategory: (key: string) => void, onFeatured: (key: string|null) => void,
 *   onToggle: (dropdown: string, value: string) => void, onClearDropdown: (dropdown: string) => void,
 *   onQuery: (value: string) => void, onClearAll: () => void, categoryCounts: Record<string, number>|null,
 * }} props
 */
export default function FilterBar({
    category, filters, facets, counts, categoryCounts,
    onCategory, onFeatured, onToggle, onClearDropdown, onQuery, onClearAll,
}) {
    return (
        <div>
            <nav aria-label="Asset categories" className="flex gap-8 overflow-x-auto border-b border-line">
                {CATEGORIES.map((c) => (
                    <button
                        key={c.key}
                        type="button"
                        onClick={() => onCategory(c.key)}
                        aria-current={c.key === category ? 'page' : undefined}
                        className={`shrink-0 -mb-px border-b-2 px-1 pb-3.5 pt-1 text-[15px] font-bold cursor-pointer transition-colors ${
                            c.key === category ? 'border-match-strong text-ink' : 'border-transparent text-text-2 hover:text-ink'
                        }`}
                    >
                        {c.label}
                        {categoryCounts && (
                            <span className="ml-1.5 text-xs font-semibold text-text-3 tabular-nums">{categoryCounts[c.key] ?? 0}</span>
                        )}
                    </button>
                ))}
            </nav>

            <div className="mt-6 rounded-2xl border border-line bg-canvas/70 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2" role="group" aria-label="Featured filters">
                    <span className="hidden sm:inline w-16 shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-text-3">Featured</span>
                    <div className="flex flex-wrap gap-2">
                        <FilterChip active={!filters.featured} onClick={() => onFeatured(null)}>All</FilterChip>
                        {FEATURED.map((f) => (
                            <FilterChip key={f.key} active={filters.featured === f.key} onClick={() => onFeatured(filters.featured === f.key ? null : f.key)}>
                                {f.label}
                            </FilterChip>
                        ))}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="hidden sm:inline w-16 shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-text-3">Refine</span>
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                {DROPDOWNS.map((d) => (
                    <Dropdown
                        key={`${category}-${d.key}`}
                        label={d.label}
                        options={facets?.[d.key] || []}
                        selected={filters[d.key] || []}
                        onToggle={(value) => onToggle(d.key, value)}
                        onClear={() => onClearDropdown(d.key)}
                    />
                ))}
                    <label className="relative block w-full sm:w-60 sm:ml-auto">
                    <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-3" aria-hidden="true" />
                    <input
                        type="search"
                        value={filters.query}
                        onChange={(e) => onQuery(e.target.value)}
                        placeholder="Search…"
                        aria-label="Search the list"
                        className="w-full h-10 rounded-xl border border-line-2 bg-white pl-9 pr-3 text-sm text-ink placeholder:text-text-3 focus:outline-none focus:ring-2 focus:ring-brand-navy/30 focus:border-brand-navy/50"
                    />
                    </label>
                    </div>
                </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 px-1 text-xs">
                <span className="text-text-3 tabular-nums" aria-live="polite">
                    {counts ? `${counts.orgs} organisation${counts.orgs === 1 ? '' : 's'} · ${counts.assets} of ${counts.total} shown` : ''}
                </span>
                {hasActiveFilters(filters) && (
                    <button type="button" onClick={onClearAll} className="inline-flex items-center gap-1 font-bold text-text-2 hover:text-rose transition-colors cursor-pointer">
                        <XMarkIcon className="w-3.5 h-3.5" aria-hidden="true" /> Clear all
                    </button>
                )}
            </div>
        </div>
    );
}
