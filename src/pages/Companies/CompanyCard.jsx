import { ArrowUpRightIcon, MapPinIcon, TrophyIcon } from '@heroicons/react/24/outline';
import CompanyLogo from './CompanyLogo';
import { cityLabel } from './companyData';

/**
 * One company in the directory. The same element renders both the grid card
 * and the list row, so GSAP Flip can morph it between the two layouts, and
 * filtered-out cards stay mounted (display: none) so Flip can animate them
 * out and back in. The name is a real button stretched over the card, so
 * the whole card is clickable and still one tab stop.
 */
const MAX_TAGS = 3;

export default function CompanyCard({ company, view, hidden, onOpen }) {
  const list = view === 'list';
  const extra = company.otherLocations.length;
  const benchNames = company.benchmarks.map((b) => b.name);
  // The card shows the first few focus areas; the detail panel has them all.
  const shownDomains = company.domains.slice(0, MAX_TAGS);
  const moreDomains = company.domains.length - shownDomains.length;

  return (
    <article
      data-card
      data-flip-id={company.id}
      style={hidden ? { display: 'none' } : undefined}
      className={list ? 'col-span-full' : ''}
    >
      <div
        data-card-inner
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
          e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
        }}
        className={`company-card group relative h-full rounded-2xl border border-line bg-white transition-[border-color,box-shadow,translate] duration-300 hover:-translate-y-0.5 hover:border-[#819CE0]/50 hover:shadow-[0_22px_44px_-26px_rgba(40,56,110,0.45)] focus-within:border-[#819CE0]/60 motion-reduce:hover:translate-y-0 ${
          list ? 'px-4 py-3.5 sm:px-5' : 'p-5'
        }`}
      >
        <div
          className={
            list
              ? 'relative grid grid-cols-[auto_1fr_auto] md:grid-cols-[auto_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1'
              : 'relative flex h-full flex-col'
          }
        >
          {/* Logo + name */}
          <div className={list ? 'contents' : 'flex items-start gap-3.5'}>
            <CompanyLogo company={company} size={list ? 36 : 44} />
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-[1.05rem] font-semibold leading-snug tracking-tight text-ink">
                <button
                  type="button"
                  onClick={(e) => onOpen(company.id, e.currentTarget)}
                  className="text-left cursor-pointer rounded-sm after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-navy"
                >
                  {company.name}
                </button>
              </h3>
              <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-text-3">
                <span className="truncate">{company.site}</span>
                {company.acquiredBy && (
                  <span title={`Acquired by ${company.acquiredBy}`} className="shrink-0 rounded-full border border-line px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.08em] text-text-2">
                    Acquired
                  </span>
                )}
              </p>
            </div>
            {!list && (
              <ArrowUpRightIcon
                aria-hidden="true"
                className="mt-1 h-4 w-4 shrink-0 text-text-3 transition-[translate,color] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-navy"
              />
            )}
          </div>

          {!list && <p className="mt-3.5 line-clamp-3 text-sm leading-relaxed text-text-2">{company.description}</p>}

          {/* Focus areas */}
          <ul className={`flex flex-wrap gap-1.5 ${list ? 'hidden md:flex' : 'mt-4 mb-4'}`} aria-label="Focus areas">
            {shownDomains.map((d) => (
              <li key={d} className="rounded-full bg-navy-tint px-2.5 py-1 text-[11px] font-semibold text-brand-navy">
                {d}
              </li>
            ))}
            {moreDomains > 0 && (
              <li className="rounded-full px-1.5 py-1 text-[11px] font-semibold text-text-3" title={company.domains.slice(MAX_TAGS).join(', ')}>
                <span aria-hidden="true">+{moreDomains}</span>
                <span className="sr-only">and {company.domains.slice(MAX_TAGS).join(', ')}</span>
              </li>
            )}
          </ul>

          {/* Location + benchmark */}
          <div
            className={
              list
                ? 'hidden md:contents'
                : 'mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line pt-3.5'
            }
          >
            <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-text-2">
              <MapPinIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-text-3" />
              <span className="truncate">{cityLabel(company.location)}</span>
              {extra > 0 && (
                <span className="shrink-0 text-text-3" title={company.otherLocations.join(', ')}>
                  +{extra}
                </span>
              )}
            </p>
            {benchNames.length ? (
              <p title={benchNames.join(', ')} className="flex min-w-0 items-center gap-1.5 rounded-full bg-match-soft px-2.5 py-1 text-[11px] font-semibold text-match-ink">
                <TrophyIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span className="sr-only">{benchNames.length === 1 ? 'Benchmark: ' : 'Benchmarks: '}{benchNames.join(', ')}</span>
                <span aria-hidden="true" className="truncate">{benchNames[0]}</span>
                {benchNames.length > 1 && <span aria-hidden="true" className="shrink-0 opacity-70">+{benchNames.length - 1}</span>}
              </p>
            ) : (
              <p className={`text-[11px] font-medium text-text-3 ${list ? '' : 'hidden'}`}>No public benchmark</p>
            )}
          </div>

          {list && (
            <ArrowUpRightIcon
              aria-hidden="true"
              className="h-4 w-4 shrink-0 justify-self-end text-text-3 transition-[translate,color] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-navy"
            />
          )}
        </div>
      </div>
    </article>
  );
}
