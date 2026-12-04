import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { listPublicJobs } from '../../api/jobs';
import SEO from '../../components/SEO';

const PAGE_SIZE = 12;

function pageFromParams(searchParams) {
    const rawPage = searchParams.get('page');
    if (rawPage === null) return { page: 1, isValid: true };

    const value = Number(rawPage);
    const isValid = Number.isSafeInteger(value) && value > 0 && String(value) === rawPage;
    return isValid ? { page: value, isValid: true } : { page: 1, isValid: false };
}

function RoleSkeleton() {
    return (
        <div className="border-t border-line py-7 sm:py-8 animate-pulse" aria-hidden="true">
            <div className="h-5 w-2/5 rounded bg-navy-tint-2" />
            <div className="mt-3 h-3 w-1/3 rounded bg-canvas-2" />
        </div>
    );
}

function EmptyState() {
    return (
        <div className="border-y border-line py-16 sm:py-20">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-navy">Stay close</p>
            <h2 className="font-display mt-4 text-2xl font-semibold text-ink">No open roles right now.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-text-2">
                We are always building the next chapter. Check back soon, or follow Adzzat for new openings.
            </p>
            <a
                href="https://www.linkedin.com/company/adzzat/"
                target="_blank"
                rel="noreferrer"
                className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-brand-navy hover:text-brand-navy-dark"
            >
                Follow us on LinkedIn
                <span aria-hidden="true">↗</span>
            </a>
        </div>
    );
}

function CareersPagination({ page, totalPages }) {
    if (totalPages <= 1) return null;

    return (
        <nav className="mt-10 flex items-center justify-between border-t border-line pt-6" aria-label="Careers pagination">
            {page > 1 ? (
                <Link
                    to={`/careers?page=${page - 1}`}
                    className="text-sm font-semibold text-text-2 transition-colors hover:text-ink"
                >
                    ← Previous
                </Link>
            ) : <span />}
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-text-3">
                {page} / {totalPages}
            </span>
            {page < totalPages ? (
                <Link
                    to={`/careers?page=${page + 1}`}
                    className="text-sm font-semibold text-brand-navy transition-colors hover:text-brand-navy-dark"
                >
                    Next →
                </Link>
            ) : <span />}
        </nav>
    );
}

export default function Careers() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { page, isValid: isValidPage } = pageFromParams(searchParams);
    const [requestVersion, setRequestVersion] = useState(0);
    const [state, setState] = useState({
        status: 'loading',
        jobs: [],
        total: 0,
        page: null,
    });

    useEffect(() => {
        if (!isValidPage) {
            navigate('/careers', { replace: true });
            return undefined;
        }

        let cancelled = false;
        listPublicJobs({
            audience: 'internal',
            limit: PAGE_SIZE,
            offset: (page - 1) * PAGE_SIZE,
        })
            .then(({ jobs, total }) => {
                if (cancelled) return;
                const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
                if (page > lastPage) {
                    navigate(lastPage === 1 ? '/careers' : `/careers?page=${lastPage}`, { replace: true });
                    return;
                }
                setState({ status: 'ready', jobs, total, page });
            })
            .catch(() => {
                if (!cancelled) setState({ status: 'error', jobs: [], total: 0, page });
            });

        return () => { cancelled = true; };
    }, [isValidPage, navigate, page, requestVersion]);

    const totalPages = useMemo(
        () => Math.max(1, Math.ceil(state.total / PAGE_SIZE)),
        [state.total],
    );
    const displayStatus = isValidPage && state.page === page ? state.status : 'loading';

    return (
        <main className="landing min-h-screen bg-[#f8f9fb] text-ink">
            <SEO
                title="Careers"
                description="Join Adzzat and help build a more direct, trusted path between ambitious people and meaningful work."
                canonical="/careers"
            />

            <div className="flex min-h-[100svh] flex-col">
                <section className="relative flex flex-1 items-center overflow-hidden border-b border-line bg-[#f8f9fb] px-6 pb-20 pt-40 sm:pb-28 sm:pt-44">
                    <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] border-l border-line lg:block">
                        <div className="h-full bg-[linear-gradient(135deg,transparent_0%,rgba(59,79,128,0.06)_100%)]" />
                    </div>
                    <div className="relative mx-auto grid w-full max-w-5xl gap-12 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-navy">Careers at Adzzat</p>
                            <h1 className="font-display mt-6 max-w-3xl text-[clamp(3rem,7vw,6.4rem)] font-semibold leading-[0.94] tracking-[-0.055em] text-ink">
                            Better work starts here
                            </h1>
                        </div>
                        <p className="max-w-md text-base leading-7 text-text-2 lg:pb-2">
                            We are building a more direct path between ambitious people and meaningful opportunities.
                            Join a small team shaping how talent gets discovered, understood, and hired.
                        </p>
                    </div>
                </section>

                <section className="shrink-0 bg-ink px-6 py-10 text-[#f5f7fc]">
                    <div className="mx-auto grid w-full max-w-5xl gap-8 sm:grid-cols-3 sm:gap-10">
                        {[
                            ['01', 'Own the outcome', 'Work close to the problem, make decisions, and see the result.'],
                            ['02', 'Move with intent', 'Speed matters when it is paired with clear thinking and high standards.'],
                            ['03', 'Stay close to people', 'The best systems begin with a real understanding of who they serve.'],
                        ].map(([number, title, copy]) => (
                            <div key={number} className="border-t border-[#f5f7fc]/20 pt-5">
                                <span className="text-[11px] font-semibold tracking-[0.18em] text-[#b7c2dd]">{number}</span>
                                <h2 className="font-display mt-4 text-lg font-semibold">{title}</h2>
                                <p className="mt-2 text-sm leading-6 text-[#ccd3e3]">{copy}</p>
                            </div>
                        ))}
                    </div>
                </section>
            </div>

            <section className="px-6 py-20 sm:py-28" aria-labelledby="open-roles-title">
                <div className="mx-auto w-full max-w-5xl">
                    <div className="mb-10 flex flex-col gap-4 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-navy">Work with us</p>
                            <h2 id="open-roles-title" className="font-display mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                                Open roles
                            </h2>
                        </div>
                        {displayStatus === 'ready' && state.total > 0 ? (
                            <p className="text-sm text-text-2">
                                {state.total} {state.total === 1 ? 'position' : 'positions'}
                            </p>
                        ) : null}
                    </div>

                    {displayStatus === 'loading' ? (
                        <div role="status" aria-live="polite">
                            <span className="sr-only">Loading open roles</span>
                            <RoleSkeleton />
                            <RoleSkeleton />
                            <RoleSkeleton />
                        </div>
                    ) : null}

                    {displayStatus === 'error' ? (
                        <div className="border-y border-line py-14">
                            <h2 className="font-display text-2xl font-semibold text-ink">We couldn&apos;t load our openings.</h2>
                            <p className="mt-3 text-sm text-text-2">Please check your connection and try once more.</p>
                            <button
                                type="button"
                                onClick={() => { setState({ status: 'loading', jobs: [], total: 0, page }); setRequestVersion((version) => version + 1); }}
                                className="mt-6 bg-brand-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-navy-dark"
                            >
                                Try again
                            </button>
                        </div>
                    ) : null}

                    {displayStatus === 'ready' && state.jobs.length === 0 ? <EmptyState /> : null}

                    {displayStatus === 'ready' && state.jobs.length > 0 ? (
                        <div>
                            {state.jobs.map((job) => (
                                <article key={job.id} className="group border-t border-line last:border-b">
                                    <Link
                                        to={`/jobs/${job.id}?from=careers${page > 1 ? `&page=${page}` : ''}`}
                                        aria-label={`View ${job.title}`}
                                        className="grid gap-5 py-7 transition-colors hover:bg-navy-tint/55 sm:grid-cols-[1fr_auto] sm:items-center sm:px-5 sm:py-8"
                                    >
                                        <div>
                                            <h3 className="font-display text-xl font-semibold text-ink transition-transform duration-200 group-hover:translate-x-1 sm:text-2xl">
                                                {job.title}
                                            </h3>
                                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-text-2">
                                                <span>{job.location || 'Flexible'}</span>
                                                {(job.jobType || job.job_type) ? <><span className="text-line-2">/</span><span>{job.jobType || job.job_type}</span></> : null}
                                                {(job.salaryRange || job.salary_range) ? <><span className="text-line-2">/</span><span>{job.salaryRange || job.salary_range}</span></> : null}
                                            </div>
                                        </div>
                                        <span className="inline-flex items-center gap-3 text-sm font-semibold text-brand-navy">
                                            View role
                                            <span
                                                aria-hidden="true"
                                                className="flex size-9 items-center justify-center border border-line-2 transition-all duration-200 group-hover:border-brand-navy group-hover:bg-brand-navy group-hover:text-white"
                                            >
                                                →
                                            </span>
                                        </span>
                                    </Link>
                                </article>
                            ))}
                            <CareersPagination page={page} totalPages={totalPages} />
                        </div>
                    ) : null}
                </div>
            </section>
        </main>
    );
}
