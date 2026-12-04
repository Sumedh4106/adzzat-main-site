import { Bars3BottomLeftIcon, MagnifyingGlassIcon, Squares2X2Icon, TrophyIcon, XMarkIcon } from '@heroicons/react/24/outline';
const CHIP =
  'shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy';
const chipTone = (on) =>
  on ? 'border-brand-navy bg-brand-navy text-white' : 'border-line bg-white text-text-2 hover:border-line-2 hover:text-ink';
const SELECT =
  'h-9 rounded-full border border-line bg-white pl-3.5 pr-8 text-[13px] font-semibold text-ink cursor-pointer hover:border-line-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy';

/**
 * Directory filters. Stateless: the page owns every value. The bar is pinned
 * to the top of the viewport by a ScrollTrigger while the directory is on
 * screen; `data-stuck` (set by that trigger) gives it a frosted backdrop.
 */
export default function Toolbar({ ref, filters, onFilter, sort, onSort, view, onView, offerings, domains, hubs, shown, total, active, onClear, searchRef }) {
  return (
    <div
      ref={ref}
      data-stuck="false"
      className="relative z-30 -mx-4 px-4 py-3 sm:-mx-6 sm:px-6 transition-[background-color,box-shadow,backdrop-filter] duration-300 data-[stuck=true]:bg-white/85 data-[stuck=true]:shadow-[0_10px_30px_-18px_rgba(22,30,54,0.35)] data-[stuck=true]:backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search */}
        <label className="relative flex min-w-0 flex-1 basis-full sm:basis-64 items-center">
          <span className="sr-only">Search companies</span>
          <MagnifyingGlassIcon aria-hidden="true" className="pointer-events-none absolute left-3.5 h-4 w-4 text-text-3" />
          <input
            ref={searchRef}
            type="search"
            value={filters.query}
            onChange={(e) => onFilter('query', e.target.value)}
            placeholder="Search by name, focus, benchmark or city"
            className="h-10 w-full rounded-full border border-line bg-white pl-10 pr-16 text-sm text-ink placeholder:text-text-3 hover:border-line-2 focus:border-[#819CE0] focus:outline-none focus:ring-4 focus:ring-[#819CE0]/20 [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.query ? (
            <button
              type="button"
              onClick={() => onFilter('query', '')}
              aria-label="Clear search"
              className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-text-3 hover:bg-canvas-2 hover:text-ink cursor-pointer"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          ) : (
            <kbd aria-hidden="true" className="pointer-events-none absolute right-3 hidden sm:block rounded-md border border-line px-1.5 py-0.5 font-sans text-[11px] font-semibold text-text-3">
              /
            </kbd>
          )}
        </label>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <label className="relative">
            <span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => onSort(e.target.value)} className={`${SELECT} appearance-none`}>
              <option value="featured">Featured</option>
              <option value="az">A–Z</option>
            </select>
            <Chevron />
          </label>
          <div role="group" aria-label="Layout" className="flex items-center rounded-full bg-canvas-2 p-1">
            <ViewButton on={view === 'grid'} label="Grid view" onClick={() => onView('grid')} icon={Squares2X2Icon} />
            <ViewButton on={view === 'list'} label="List view" onClick={() => onView('list')} icon={Bars3BottomLeftIcon} />
          </div>
        </div>
      </div>

      {/* Focus areas, scrolls sideways on narrow screens */}
      <div className="mt-2.5 flex items-center gap-2.5">
        <div
          role="group"
          aria-label="Focus area"
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(90deg,#000_92%,transparent)]"
        >
          <button type="button" aria-pressed={filters.domain === 'all'} onClick={() => onFilter('domain', 'all')} className={`${CHIP} ${chipTone(filters.domain === 'all')}`}>
            All areas
          </button>
          {domains.map((d) => {
            const on = filters.domain === d.name;
            return (
              <button
                key={d.name}
                type="button"
                aria-pressed={on}
                onClick={() => onFilter('domain', on ? 'all' : d.name)}
                className={`${CHIP} ${chipTone(on)}`}
              >
                {d.name}
                <span className={`tabular-nums text-[11px] ${on ? 'text-white/70' : 'text-text-3'}`}>{d.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <label className="relative">
          <span className="sr-only">What they sell</span>
          <select value={filters.offering} onChange={(e) => onFilter('offering', e.target.value)} className={`${SELECT} appearance-none`}>
            <option value="all">Everything they sell</option>
            {offerings.map((o) => (
              <option key={o.name} value={o.name} disabled={o.count === 0 && filters.offering !== o.name}>
                {o.name} ({o.count})
              </option>
            ))}
          </select>
          <Chevron />
        </label>
        <label className="relative">
          <span className="sr-only">Location</span>
          <select value={filters.hub} onChange={(e) => onFilter('hub', e.target.value)} className={`${SELECT} appearance-none`}>
            <option value="all">All locations</option>
            {hubs.map((h) => (
              <option key={h.id} value={h.id}>
                {h.label} ({h.count})
              </option>
            ))}
          </select>
          <Chevron />
        </label>
        <button
          type="button"
          aria-pressed={filters.benchmarkOnly}
          onClick={() => onFilter('benchmarkOnly', !filters.benchmarkOnly)}
          className={`${CHIP} ${filters.benchmarkOnly ? 'border-match-strong bg-match-soft text-match-ink' : 'border-line bg-white text-text-2 hover:border-line-2 hover:text-ink'}`}
        >
          <TrophyIcon aria-hidden="true" className="h-4 w-4" />
          Has public benchmark
        </button>

        <p className="ml-auto text-[13px] font-medium text-text-2" aria-live="polite">
          Showing <span className="font-semibold tabular-nums text-ink">{shown}</span> of{' '}
          <span className="tabular-nums">{total}</span>
        </p>
        {active && (
          <button
            type="button"
            onClick={onClear}
            className="text-[13px] font-semibold text-brand-navy hover:text-ink underline-offset-4 hover:underline cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

function ViewButton({ on, label, onClick, icon }) {
  const Icon = icon;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-7 w-8 items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy ${
        on ? 'bg-white text-ink shadow-[0_1px_3px_rgba(22,30,54,0.12)]' : 'text-text-3 hover:text-ink'
      }`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

function Chevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" fill="currentColor">
      <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
    </svg>
  );
}
