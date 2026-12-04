import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { getPublicJob } from '../../api/jobs';
import { useAppAuth } from '../../context/AuthContext';
import ShareButton from '@/components/ui/ShareButton';
import JobDetailBody from '../../components/jobs/JobDetailBody';
import { useJobApplicationStatus } from '../../hooks/useJobApplicationStatus';
import SEO from '../../components/SEO';
import { buildJobPostingSchema, buildJobBreadcrumbSchema } from '../../lib/jobSchema';
import { clipDescription } from '../../lib/seo';

function LoadingState() {
    return (
        <div data-testid="job-details-loading" className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
            <div className="inline-block w-8 h-8 border-4 border-brand-navy/20 border-t-brand-navy rounded-full animate-spin" />
            <p className="mt-4 text-sm text-gray-500">Loading role details…</p>
        </div>
    );
}

function NotFoundState({ returnPath, returnLabel }) {
    return (
        <div data-testid="job-details-notfound" className="max-w-lg mx-auto px-4 sm:px-6 py-16 text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">This job is no longer available</h1>
            <p className="text-sm text-gray-500 mb-6">
                It may have been closed by the company or isn't ready to accept applications yet.
            </p>
            <Link
                to={returnPath}
                className="inline-block px-5 py-2.5 bg-brand-navy text-white rounded-lg font-semibold text-sm hover:bg-brand-navy-light transition"
            >
                {returnLabel}
            </Link>
        </div>
    );
}

function ErrorState({ onRetry }) {
    return (
        <div data-testid="job-details-error" className="max-w-lg mx-auto px-4 sm:px-6 py-16 text-center">
            <h1 className="text-xl font-bold text-gray-900 mb-2">Couldn't load this role</h1>
            <p className="text-sm text-gray-500 mb-6">Check your connection and try again.</p>
            <button
                type="button"
                onClick={onRetry}
                className="px-5 py-2.5 bg-brand-navy text-white rounded-lg font-semibold text-sm hover:bg-brand-navy-light transition"
            >
                Retry
            </button>
        </div>
    );
}

export default function JobDetails() {
    const { jobId } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user, signup } = useAppAuth();
    const fromCareers = searchParams.get('from') === 'careers';
    const rawCareersPage = searchParams.get('page');
    const careersPage = Number(rawCareersPage);
    const hasValidCareersPage = Number.isSafeInteger(careersPage)
        && careersPage > 1
        && String(careersPage) === rawCareersPage;
    const returnPath = fromCareers
        ? (hasValidCareersPage ? `/careers?page=${careersPage}` : '/careers')
        : '/explore';
    const returnLabel = fromCareers ? 'Back to careers' : 'Back to explore';

    const [requestState, setRequestState] = useState({
        jobId: null,
        status: 'loading', // loading | ok | notfound | error
        job: null,
    });
    const isCurrentJob = requestState.jobId === jobId;
    const status = isCurrentJob ? requestState.status : 'loading';
    const job = isCurrentJob ? requestState.job : null;

    // Single source of truth for application status — also seeds the Apply
    // button state. Seeded from sessionStorage at mount, then verified via
    // GET /api/v1/jobs/:jobId/application for logged-in users so direct
    // page links show the right state after refresh.
    const appStatus = useJobApplicationStatus(jobId);
    const isApplied = appStatus.hasApplied;

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const fetched = await getPublicJob(jobId);
                if (cancelled) return;
                setRequestState({ jobId, status: 'ok', job: fetched });
            } catch (err) {
                if (cancelled) return;
                setRequestState({
                    jobId,
                    status: err?.response?.status === 404 ? 'notfound' : 'error',
                    job: null,
                });
            }
        })();
        return () => { cancelled = true; };
    }, [jobId]);

    const handleApply = () => {
        if (isApplied) return;
        if (!user) {
            sessionStorage.setItem('pending_apply_job', String(jobId));
            signup();
            return;
        }
        navigate(`/apply/${jobId}`, {
            state: {
                jobTitle: job?.title || '',
                company: job?.company || '',
                sourceUrl: job?.sourceUrl || '',
                isInternal: Boolean(job?.isInternal),
            },
        });
    };

    // Build per-job meta + structured data once per fetch. We compose
    // these eagerly (rather than gating on status==='ok') so the loading
    // state still emits a sensible <title> and canonical for crawlers
    // that hit the page mid-fetch.
    const seoTitle = useMemo(() => {
        if (!job) return null;
        const company = job.companyRef?.name || job.company;
        return company ? `${job.title} at ${company}` : job.title;
    }, [job]);
    const seoDescription = useMemo(() => {
        if (!job) return null;
        const parts = [];
        if (job.location) parts.push(job.location);
        if (job.jobType) parts.push(job.jobType);
        if (job.salaryRange) parts.push(job.salaryRange);
        const head = parts.join(' · ');
        const body = clipDescription(job.description || '');
        return head ? `${head}. ${body}` : body;
    }, [job]);
    const jsonLd = useMemo(() => {
        if (!job) return [];
        const posting = buildJobPostingSchema(job);
        const breadcrumb = buildJobBreadcrumbSchema(job);
        return [posting, breadcrumb].filter(Boolean);
    }, [job]);

    if (status === 'loading') {
        return (
            <>
                <SEO
                    title="Loading role…"
                    description="Loading role details on Adzzat."
                    canonical={`/jobs/${jobId}`}
                />
                <LoadingState />
            </>
        );
    }
    if (status === 'notfound') {
        return (
            <>
                {/* Tell crawlers this URL is gone so it drops out of the index. */}
                <SEO
                    title="Role no longer available"
                    description="This role is no longer accepting applications. Browse other open roles on Adzzat."
                    canonical={`/jobs/${jobId}`}
                    noindex
                />
                <NotFoundState
                    returnPath={returnPath}
                    returnLabel={fromCareers ? 'Browse careers' : 'Browse open roles'}
                />
            </>
        );
    }
    if (status === 'error') {
        return (
            <>
                <SEO title="Couldn't load role" canonical={`/jobs/${jobId}`} noindex />
                <ErrorState onRetry={() => window.location.reload()} />
            </>
        );
    }

    return (
        <div className="bg-[#F8F9FB] min-h-screen">
            <SEO
                title={seoTitle}
                description={seoDescription}
                canonical={`/jobs/${jobId}`}
                ogType="article"
                jsonLd={jsonLd}
            />
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
                <Link to={returnPath} className="text-xs text-gray-500 hover:text-brand-navy transition inline-flex items-center gap-1 mb-6">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                    {returnLabel}
                </Link>

                <article className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <header className="p-6 sm:p-8 border-b border-gray-100 flex items-start gap-4">
                        {(() => {
                            // Prefer the canonical Company entity logo + name; fall back to
                            // the snapshot fields so pre-backfill rows still render.
                            const companyName = job.companyRef?.name || job.company;
                            const companyLogo = job.companyRef?.logoUrl || job.logoUrl;
                            return companyLogo ? (
                                <img
                                    src={companyLogo}
                                    alt={`${companyName || 'Company'} logo`}
                                    className="w-14 h-14 rounded-xl object-contain border border-gray-200 bg-white shrink-0"
                                    onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                                />
                            ) : (
                                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-brand-navy/10 to-brand-navy/5 flex items-center justify-center text-brand-navy font-bold text-lg shrink-0">
                                    {(companyName || 'J').charAt(0).toUpperCase()}
                                </div>
                            );
                        })()}
                        <div className="flex-1 min-w-0">
                            <h1 className="text-2xl font-bold text-gray-900 break-words">{job.title}</h1>
                            <p className="text-sm text-gray-600 mt-1 flex items-center gap-1.5 flex-wrap">
                                <span>{job.companyRef?.name || job.company}</span>
                                {job.companyRef?.verified && (
                                    <span className="inline-flex items-center text-green-600" title="Verified company">✓</span>
                                )}
                                {job.isInternal && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-brand-navy text-white">
                                        Adzzat
                                    </span>
                                )}
                                {job.location && <span className="text-gray-400">· {job.location}</span>}
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100 text-sm font-semibold">
                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <span className="text-[11px] font-medium uppercase tracking-wide text-emerald-600/80">Compensation</span>
                                    <span>{job.salaryRange?.trim() || 'Competitive'}</span>
                                </span>
                                {job.jobType ? (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-gray-50 text-gray-700 border border-gray-200 text-xs font-medium capitalize">
                                        {job.jobType}
                                    </span>
                                ) : null}
                            </div>
                        </div>
                    </header>

                    <div className="p-6 sm:p-8">
                        <JobDetailBody
                            job={job}
                            applicationStatus={appStatus.status}
                            progressCompleted={appStatus.progressCompleted}
                            hasApplied={isApplied}
                            variant="page"
                        />
                    </div>

                    <footer className="border-t border-gray-100 p-6 sm:p-8 bg-gray-50 flex flex-col sm:flex-row items-center gap-3">
                        <button
                            type="button"
                            onClick={handleApply}
                            disabled={isApplied}
                            aria-disabled={isApplied}
                            className={`w-full sm:w-auto px-6 py-2.5 rounded-lg font-semibold text-sm transition ${
                                isApplied
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-not-allowed'
                                    : 'bg-brand-navy text-white hover:bg-brand-navy-light cursor-pointer'
                            }`}
                        >
                            {isApplied ? 'Already applied' : (user ? 'Apply now' : 'Sign up to apply')}
                        </button>
                        <ShareButton jobId={job.id} variant="primary" stopPropagation={false} className="w-full sm:w-auto justify-center" />
                    </footer>
                </article>
            </div>
        </div>
    );
}
