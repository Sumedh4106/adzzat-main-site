import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import SEO from '../../components/SEO';
import { useMediaQuery } from '../../hooks/useViewport';
import { Flip, gsap, ScrollTrigger, useGSAP } from '../../lib/gsap';
import CompaniesHero from './CompaniesHero';
import CompanyCard from './CompanyCard';
import CompanyDrawer from './CompanyDrawer';
import HubMap from './HubMap';
import Toolbar from './Toolbar';
import {
  COMPANIES,
  COMPANY_COUNT,
  domainCounts,
  EMPTY_FILTERS,
  hasActiveFilters,
  hubCounts,
  matchesFilters,
  offeringCounts,
  sortCompanies,
  SOURCES,
} from './companyData';

const ALL_HUBS = hubCounts(COMPANIES);
const FLIP_DURATION = 0.65;

/**
 * Companies: a directory of the companies selling RL environments, evals
 * and training data to AI labs. Hero (logo rows) → where they build (map) → directory
 * (filters, grid/list, detail panel).
 *
 * Motion: GSAP throughout. ScrollTrigger runs the hero rows, the map sweep,
 * the card reveals and the pinned filter bar; Flip animates every layout
 * change in the directory (filtering, sorting, grid ↔ list). With reduced
 * motion all of it is skipped and the page is complete and static.
 */
export default function Companies() {
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState('featured');
  const [view, setView] = useState('grid');
  const [openId, setOpenId] = useState(null);

  const page = useRef(null);
  const grid = useRef(null);
  const toolbar = useRef(null);
  const directory = useRef(null);
  const search = useRef(null);
  const pendingFlip = useRef(null);
  const activeFlip = useRef(null);
  const opener = useRef(null);

  const ordered = sortCompanies(COMPANIES, sort);
  const visible = ordered.filter((c) => matchesFilters(c, filters));
  const visibleIds = new Set(visible.map((c) => c.id));
  // Facet counts: each control counts what the *other* filters leave.
  const offeringFacet = offeringCounts(COMPANIES.filter((c) => matchesFilters(c, { ...filters, offering: 'all' })));
  const domainFacet = domainCounts(COMPANIES.filter((c) => matchesFilters(c, { ...filters, domain: 'all' })));
  const hubFacet = hubCounts(COMPANIES.filter((c) => matchesFilters(c, { ...filters, hub: 'all' })));
  const active = hasActiveFilters(filters);

  /* ── Layout changes go through Flip ── */

  // Record where every card is right now, then apply the change. The
  // layout effect below animates from the recorded state to the new one.
  const withFlip = (apply) => {
    if (!reduce && grid.current) {
      const cards = grid.current.querySelectorAll('[data-card]');
      pendingFlip.current = { state: Flip.getState(cards), height: grid.current.offsetHeight };
      activeFlip.current?.progress(1).kill();
      // Once someone is filtering, every card is simply shown: one the
      // scroll reveal hadn't reached yet must not slide into view blank.
      gsap.to(grid.current.querySelectorAll('[data-card-inner]'), { opacity: 1, y: 0, duration: 0.3, overwrite: true });
    }
    apply();
  };

  useLayoutEffect(() => {
    const pending = pendingFlip.current;
    const el = grid.current;
    if (!pending || !el) return;
    pendingFlip.current = null;
    const toHeight = el.offsetHeight;
    // Cards go absolute while they move; hold the grid's height and ease it
    // to the new one so the page below doesn't jump.
    gsap.fromTo(el, { height: pending.height }, { height: toHeight, duration: FLIP_DURATION, ease: 'power3.inOut', clearProps: 'height', overwrite: true });
    activeFlip.current = Flip.from(pending.state, {
      targets: el.querySelectorAll('[data-card]'),
      duration: FLIP_DURATION,
      ease: 'power3.inOut',
      absolute: true,
      stagger: 0.008,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.5, delay: 0.18, ease: 'power3.out' }),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.92, duration: 0.32, ease: 'power2.in' }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }, [filters, sort, view]);

  const setFilter = (key, value) => withFlip(() => setFilters((f) => ({ ...f, [key]: value })));
  const clearFilters = () => withFlip(() => setFilters(EMPTY_FILTERS));
  const changeSort = (value) => withFlip(() => setSort(value));
  const changeView = (value) => value !== view && withFlip(() => setView(value));

  const scrollToDirectory = () => directory.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });

  // From the map: filter to that hub (or clear it) and bring the directory up.
  const pickHub = (hub) => {
    setFilter('hub', filters.hub === hub ? 'all' : hub);
    scrollToDirectory();
  };

  /* ── Scroll choreography: card reveals + pinned filter bar ── */

  useGSAP(
    () => {
      if (reduce) return;
      const inners = gsap.utils.toArray('[data-card-inner]', grid.current);
      gsap.set(inners, { opacity: 0, y: 26 });
      ScrollTrigger.batch(inners, {
        start: 'top 94%',
        once: true,
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out', overwrite: true }),
      });

      ScrollTrigger.create({
        trigger: toolbar.current,
        start: 'top top',
        endTrigger: directory.current,
        end: 'bottom top+=180',
        pin: true,
        pinSpacing: false,
        onToggle: (self) => {
          toolbar.current.dataset.stuck = String(self.isActive);
        },
      });
    },
    { scope: page, dependencies: [reduce] }
  );

  // "/" jumps to search, like most directories.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      search.current?.focus({ preventScroll: true });
      directory.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reduce]);

  /* ── Detail panel ── */

  const openCompany = (id, from) => {
    opener.current = from ?? null;
    setOpenId(id);
  };
  // Step through what the directory shows; a company opened from the logo
  // rows while filters hide it steps through the full list instead.
  const stepList = visibleIds.has(openId) ? visible : ordered;
  const position = stepList.findIndex((c) => c.id === openId);
  const openCompanyData = COMPANIES.find((c) => c.id === openId) ?? null;
  const step = (dir) => {
    if (!stepList.length) return;
    const next = stepList[(position + dir + stepList.length) % stepList.length];
    setOpenId(next.id);
  };
  const closeCompany = () => {
    const id = openId;
    setOpenId(null);
    // Return focus to that company's card if it's on screen, else to the opener.
    const card = grid.current?.querySelector(`[data-flip-id="${id}"] h3 button`);
    const target = card && card.offsetParent !== null ? card : opener.current;
    if (target?.isConnected && !target.closest('[aria-hidden="true"]')) target.focus({ preventScroll: true });
  };

  return (
    <main ref={page} className="relative min-h-screen bg-white">
      <SEO
        title="AI training data & RL environment companies"
        description={`A directory of ${COMPANY_COUNT} companies selling RL environments, evals, human and training data to frontier AI labs, with what they sell, where they're based and the benchmarks they've published.`}
        canonical="/companies"
      />

      <CompaniesHero companies={COMPANIES} onPick={(id) => openCompany(id, null)} onBrowse={scrollToDirectory} reduce={reduce} />

      <HubMap hubs={ALL_HUBS} total={COMPANY_COUNT} activeHub={filters.hub} onPick={pickHub} reduce={reduce} />

      <section ref={directory} aria-labelledby="directory-title" className="mx-auto max-w-6xl scroll-mt-2 px-4 pb-24 pt-14 sm:px-6 sm:pt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-text-2">
              <span aria-hidden="true" className="h-px w-8 bg-[#0F9487]" />
              Directory
            </p>
            <h2 id="directory-title" className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              <span className="text-brand-navy">Every company,</span> <span className="text-text-3">at a glance</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-text-2">
            Open any company for its benchmarks, offices and website. Use <kbd className="rounded border border-line px-1 text-xs font-semibold">←</kbd>{' '}
            <kbd className="rounded border border-line px-1 text-xs font-semibold">→</kbd> to move between them.
          </p>
        </div>

        <div className="mt-8">
          <Toolbar
            ref={toolbar}
            searchRef={search}
            filters={filters}
            onFilter={setFilter}
            sort={sort}
            onSort={changeSort}
            view={view}
            onView={changeView}
            offerings={offeringFacet}
            domains={domainFacet}
            hubs={hubFacet}
            shown={visible.length}
            total={COMPANY_COUNT}
            active={active}
            onClear={clearFilters}
          />
        </div>

        <div
          ref={grid}
          className={`relative mt-5 grid ${view === 'grid' ? 'gap-4 sm:grid-cols-2 xl:grid-cols-3' : 'gap-2.5 grid-cols-1'}`}
        >
          {ordered.map((c) => (
            <CompanyCard key={c.id} company={c} view={view} hidden={!visibleIds.has(c.id)} onOpen={openCompany} />
          ))}
        </div>

        {visible.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-line-2 px-6 py-14 text-center">
            <p className="font-display text-lg font-semibold text-ink">No companies match those filters</p>
            <p className="mt-1 text-sm text-text-2">Try a broader search or another focus area.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 inline-flex h-10 items-center rounded-full bg-brand-navy px-5 text-sm font-semibold text-white hover:bg-brand-navy-light cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
            >
              Clear filters
            </button>
          </div>
        )}

        <p className="mt-12 border-t border-line pt-6 text-xs leading-relaxed text-text-3">
          Companies chosen by Adzzat, with details from{' '}
          {SOURCES.map((s, i) => (
            <Fragment key={s.id}>
              {i > 0 && ' and '}
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-text-2 hover:text-brand-navy underline-offset-2 hover:underline">
                {s.name}
              </a>{' '}
              ({s.kind} of {s.asOf})
            </Fragment>
          ))}
          ; each company's Who Sells Data profile links its sources. Descriptions by Adzzat. Something out of date? Tell us in
          Community.
        </p>
      </section>

      <CompanyDrawer
        company={openCompanyData}
        position={position}
        total={stepList.length}
        onClose={closeCompany}
        onStep={step}
        reduce={reduce}
      />
    </main>
  );
}
