import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import SEO from '../../components/SEO';
import { track } from '../../lib/analytics';
import { EVENTS } from '../../lib/analytics-events';
import {
    EMPTY_FILTERS,
    LIST_COPY,
    LIST_DATA_URL,
    categoryConfig,
    claimMailto,
    customRequestMailto,
    filterAssets,
    filtersToParams,
    groupByOrganisation,
    paramsToFilters,
    toggleValue,
} from '../../lib/adzzatList';
import FilterBar from './FilterBar';
import OrgCard from './OrgCard';

/**
 * Eshller's List — Adzzat's discovery layer for AI training and evaluation
 * infrastructure. Three asset categories (datasets, RL environments,
 * benchmarks), organisation-grouped results, asset-specific CTAs.
 *
 * Data is a static JSON snapshot (scripts/generate-list-data.mjs) fetched
 * once on mount. Adzzat hosts nothing: "View" CTAs open the provider's
 * public page; "Request" CTAs go to Adzzat so demand is seen and brokered.
 *
 * Filter state lives in the URL so any filtered view is a shareable link.
 */
export default function AdzzatList() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loadError, setLoadError] = useState(false);

    const { category, filters } = useMemo(() => paramsToFilters(searchParams), [searchParams]);
    const cat = categoryConfig(category);

    useEffect(() => {
        track(EVENTS.LIST_PAGE_VIEWED, { tab: category });
        // Deliberately mount-only: tab changes are tracked as LIST_TAB_CHANGED.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        let cancelled = false;
        fetch(LIST_DATA_URL, { headers: { Accept: 'application/json' } })
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((json) => {
                if (!cancelled) setData(json);
            })
            .catch(() => {
                if (!cancelled) setLoadError(true);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const setUrlState = (nextCategory, nextFilters) =>
        setSearchParams(filtersToParams(nextCategory, nextFilters), { replace: true });

    const switchCategory = (key) => {
        if (key === category) return;
        track(EVENTS.LIST_TAB_CHANGED, { tab: key });
        // Featured + query carry across categories (they are cross-cutting);
        // dropdown selections are category-specific and reset.
        setUrlState(key, { ...EMPTY_FILTERS, featured: filters.featured, query: filters.query });
    };
    const update = (patch) => setUrlState(category, { ...filters, ...patch });
    const onOutbound = (kind, name) => track(EVENTS.LIST_OUTBOUND_CLICKED, { tab: category, kind, name });

    const matching = useMemo(() => filterAssets(data?.assets, category, filters), [data, category, filters]);
    const groups = useMemo(() => groupByOrganisation(matching, data?.organisations), [matching, data]);
    const total = useMemo(() => (data?.assets || []).filter((a) => a.category === category).length, [data, category]);
    const categoryCounts = data ? { dataset: data.counts.datasets, environment: data.counts.environments, benchmark: data.counts.benchmarks } : null;

    return (
        <main className="landing landing-type bg-white text-ink selection:bg-match-soft selection:text-match-ink min-h-screen">
            <SEO
                title="Eshller's List: datasets, RL environments & benchmarks"
                description="Discover the datasets, RL environments and benchmarks AI teams train and evaluate on. Filter by domain, modality, type and access; view what is public and request the rest through Adzzat."
                canonical="/list"
            />

            {/* ── Hero ── same wash as the other public surfaces. */}
            <section
                className="relative border-b border-line overflow-hidden"
                style={{ background: 'linear-gradient(180deg, rgba(129,156,224,0.50) 0%, rgba(129,156,224,0.30) 55%, rgba(15,148,135,0.20) 100%)' }}
            >
                <div className="mx-auto max-w-6xl px-6 lg:px-8 pt-40 sm:pt-44 pb-12 sm:pb-14">
                    <Eyebrow>{LIST_COPY.eyebrow}</Eyebrow>
                    <h1 className="font-display mt-6 max-w-4xl text-[2rem] leading-[1.08] sm:text-4xl lg:text-5xl lg:leading-[1.05] font-semibold tracking-tight text-ink">
                        {LIST_COPY.headline}
                    </h1>
                    <p className="mt-6 max-w-2xl text-lg leading-relaxed text-text-2">{LIST_COPY.subhead}</p>
                    {data?.counts && (
                        <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
                            <Stat value={data.counts.organisations} label="Organisations" />
                            <Stat value={data.counts.datasets} label="Datasets" />
                            <Stat value={data.counts.environments} label="RL environments" />
                            <Stat value={data.counts.benchmarks} label="Benchmarks" />
                            <Stat value={data.counts.verified} label="Adzzat Verified" emphasize />
                        </dl>
                    )}
                    <p className="mt-8 max-w-2xl text-sm leading-relaxed text-text-2 border-l-2 border-match pl-4">
                        {LIST_COPY.disclaimer}
                        {data?.snapshotDate && <span className="block mt-1 text-text-3">Research snapshot: {data.snapshotDate}.</span>}
                    </p>
                </div>
            </section>

            {/* ── Discovery ── */}
            <section className="mx-auto max-w-6xl px-6 lg:px-8 py-10 sm:py-12">
                <FilterBar
                    category={category}
                    filters={filters}
                    facets={data?.facets?.[category]}
                    counts={data ? { orgs: groups.length, assets: matching.length, total } : null}
                    categoryCounts={categoryCounts}
                    onCategory={switchCategory}
                    onFeatured={(key) => update({ featured: key })}
                    onToggle={(dropdown, value) => update({ [dropdown]: toggleValue(filters[dropdown] || [], value) })}
                    onClearDropdown={(dropdown) => update({ [dropdown]: [] })}
                    onQuery={(query) => update({ query })}
                    onClearAll={() => setUrlState(category, EMPTY_FILTERS)}
                />

                <div className="mt-6 space-y-5">
                    {loadError ? (
                        <StateCard>
                            The list failed to load. Refresh the page to try again, or email{' '}
                            <a href="mailto:contact@adzzat.com" className="font-semibold text-brand-navy">contact@adzzat.com</a> if it keeps happening.
                        </StateCard>
                    ) : !data ? (
                        <StateCard aria-busy="true">Loading the list…</StateCard>
                    ) : groups.length === 0 ? (
                        <StateCard>
                            Nothing matches those filters.{' '}
                            <button type="button" onClick={() => setUrlState(category, EMPTY_FILTERS)} className="font-bold text-brand-navy hover:text-match-strong cursor-pointer">
                                Clear filters
                            </button>
                            <span className="block mt-2 text-text-3">Or tell us what you need below and we will help source it.</span>
                        </StateCard>
                    ) : (
                        groups.map(({ org, assets }) => (
                            <OrgCard key={org.id} org={org} assets={assets} category={category} onOutbound={onOutbound} />
                        ))
                    )}
                </div>

                <p className="mt-8 text-xs leading-relaxed text-text-3 max-w-3xl">
                    <span className="font-semibold text-text-2">View</span> buttons open a page the provider has made public.{' '}
                    <span className="font-semibold text-text-2">Request</span> buttons come to Adzzat, and we check with the provider on your behalf.
                    Listings are assembled from public sources; inclusion is discovery evidence, not an endorsement.
                </p>
            </section>

            {/* ── Can't find it? ── custom sourcing (section 30). */}
            <section className="border-t border-line bg-canvas">
                <div className="mx-auto max-w-6xl px-6 lg:px-8 py-14 sm:py-16 grid lg:grid-cols-12 gap-8 items-end">
                    <div className="lg:col-span-8">
                        <Eyebrow>Can't find it?</Eyebrow>
                        <h2 className="font-display mt-4 text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-brand-navy">
                            Tell us what you need and we will help source it.
                        </h2>
                        <p className="mt-4 max-w-xl text-lg leading-relaxed text-text-2">
                            If the {cat.singular} you are after is not listed, we will match it to an existing
                            provider, broker a request, or scope it with the Adzzat network.
                        </p>
                    </div>
                    <div className="lg:col-span-4 lg:text-right">
                        <a
                            href={customRequestMailto(category)}
                            onClick={() => track(EVENTS.LIST_CUSTOM_REQUEST_CLICKED, { tab: category })}
                            className="inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navy-light transition no-underline"
                        >
                            {cat.custom} →
                        </a>
                    </div>
                </div>
            </section>

            {/* ── Provider claim ── (section 29). */}
            <section className="border-t border-line">
                <div className="mx-auto max-w-6xl px-6 lg:px-8 py-14 sm:py-16 grid lg:grid-cols-12 gap-8 items-end">
                    <div className="lg:col-span-8">
                        <Eyebrow>Are you a provider?</Eyebrow>
                        <h2 className="font-display mt-4 text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-brand-navy">
                            Add, correct or manage your listings on Eshller's List.
                        </h2>
                        <p className="mt-4 max-w-xl text-lg leading-relaxed text-text-2">
                            Claim your organisation, confirm what is public, add samples and pricing, and get in front
                            of the teams already reading this page.
                        </p>
                    </div>
                    <div className="lg:col-span-4 lg:text-right">
                        <a
                            href={claimMailto(null)}
                            onClick={() => track(EVENTS.LIST_CLAIM_CLICKED, { tab: category, org: null })}
                            className="inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-white text-ink border border-line-2 text-sm font-bold hover:bg-canvas-2 transition no-underline"
                        >
                            Claim your listing →
                        </a>
                    </div>
                </div>
            </section>
        </main>
    );
}

function Eyebrow({ children }) {
    return (
        <span className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-text-2">
            <span aria-hidden="true" className="h-px w-7 bg-match" />
            {children}
        </span>
    );
}

function Stat({ value, label, emphasize = false }) {
    return (
        <div>
            <dd className={`font-display text-3xl font-semibold tabular-nums ${emphasize ? 'text-match-ink' : 'text-ink'}`}>{value}</dd>
            <dt className="mt-1 text-xs font-semibold uppercase tracking-[0.08em] text-text-2">{label}</dt>
        </div>
    );
}

function StateCard({ children, ...rest }) {
    return (
        <div {...rest} className="rounded-2xl border border-line bg-canvas px-6 py-16 text-center text-sm text-text-2">
            {children}
        </div>
    );
}
