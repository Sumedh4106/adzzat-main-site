import React, { useMemo } from 'react';
import {
    CheckCircleIcon as CheckCircle2,
    ExclamationTriangleIcon as AlertTriangle,
    SparklesIcon as Sparkles,
    ClipboardDocumentCheckIcon as ListChecks,
    DocumentTextIcon as FileText,
    BriefcaseIcon as Briefcase,
} from '@heroicons/react/24/outline';
import {
    extractRoleOverview,
    extractResponsibilities,
    extractWhyApply,
    extractRequiredQualifications,
    extractPreferredQualifications,
    deriveFitBullets,
    stripContamination,
} from '../../lib/jobContent';

const APPLICATION_STEPS = [
    'Resume',
    'Role-fit questions',
    'Availability',
    'Work authorization',
];

/**
 * JobDetailBody — single source of truth for everything below the
 * header on a job detail surface. Used by both the Explore side panel
 * and the standalone /jobs/:id page so they always show identical
 * real-data content.
 *
 * Each section conditionally renders based on whether parsed real
 * content is available. When `description` doesn't yield bullets we
 * fall back to the snapshot text (whitespace-pre-wrap), so the panel
 * never looks empty even on poorly-structured rows.
 *
 * @param {{
 *   job: any,
 *   userProfile?: { skills?: string[], location?: string, yearsExperience?: number },
 *   applicationStatus?: string,
 *   progressCompleted?: number,
 *   hasApplied?: boolean,
 *   variant?: 'panel' | 'page',
 * }} props
 */
export default function JobDetailBody({
    job,
    userProfile = {},
    applicationStatus = 'Not started',
    progressCompleted = 0,
    hasApplied = false,
    variant = 'panel',
}) {
    // Snake_case aliases are listed alongside camelCase because buildContent
    // reads both shapes (BE is mid-migration). Without these the memo would
    // stay stale for snake_case-only payloads.
    const memo = useMemo(() => buildContent(job, userProfile), [
        job?.id,
        job?.description,
        job?.requirements,
        job?.skills,
        job?.location,
        job?.jobType,
        job?.job_type,
        job?.salaryRange,
        job?.salary_range,
        job?.fitSummary,
        job?.fit_summary,
        userProfile?.skills?.join(','),
        userProfile?.location,
        userProfile?.yearsExperience,
    ]);

    return (
        <div className={variant === 'panel' ? 'space-y-4' : 'space-y-6'}>
            {/* Suitability snapshot */}
            <Section icon={<Sparkles className="h-4 w-4 text-brand-navy" />} title="Suitability snapshot">
                <div className="grid gap-3 sm:grid-cols-2">
                    <FitColumn
                        label="Likely fit if you"
                        bullets={memo.fit.idealFor}
                        accent="emerald"
                    />
                    <FitColumn
                        label="Could be a mismatch if you"
                        bullets={memo.fit.notIdealFor}
                        accent="amber"
                    />
                </div>
            </Section>

            {/* Role brief */}
            {(memo.overview || memo.responsibilities.length > 0) && (
                <Section icon={<FileText className="h-4 w-4 text-brand-navy" />} title="Role brief">
                    {memo.overview ? (
                        <div className="space-y-2">
                            {memo.overview.split(/\n\s*\n/).filter(Boolean).map((para, i) => (
                                <p key={i} className="text-sm leading-6 text-gray-700 whitespace-pre-line">
                                    {para}
                                </p>
                            ))}
                        </div>
                    ) : null}
                    {memo.responsibilities.length > 0 ? (
                        <div className="mt-3">
                            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-gray-400 mb-1.5">
                                Key responsibilities
                            </p>
                            <ul className="space-y-1.5">
                                {memo.responsibilities.map((r, i) => (
                                    <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                                        <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-navy/55" />
                                        <span className="leading-6">{r}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                </Section>
            )}

            {/* Why apply (only when parsed) */}
            {memo.whyApply.length > 0 && (
                <Section icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />} title="Why apply">
                    <ul className="space-y-1.5">
                        {memo.whyApply.map((b, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                <span className="leading-6">{b}</span>
                            </li>
                        ))}
                    </ul>
                </Section>
            )}

            {/* Skills */}
            {memo.skills.length > 0 && (
                <Section icon={<Briefcase className="h-4 w-4 text-brand-navy" />} title="Skills">
                    <div className="flex flex-wrap gap-1.5">
                        {memo.skills.map((s) => (
                            <span
                                key={s}
                                className="inline-flex items-center px-2.5 py-1 rounded-full bg-brand-navy/5 text-brand-navy text-xs font-medium border border-brand-navy/10"
                            >
                                {s}
                            </span>
                        ))}
                    </div>
                </Section>
            )}

            {/* Requirements / qualifications */}
            {(memo.required.length > 0 || memo.preferred.length > 0 || memo.requirementsRaw) && (
                <Section icon={<ListChecks className="h-4 w-4 text-brand-navy" />} title="Requirements">
                    {memo.required.length > 0 || memo.preferred.length > 0 ? (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {memo.required.length > 0 ? (
                                <QualColumn label="Required" bullets={memo.required} accent="navy" />
                            ) : null}
                            {memo.preferred.length > 0 ? (
                                <QualColumn label="Preferred" bullets={memo.preferred} accent="indigo" />
                            ) : null}
                        </div>
                    ) : (
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{memo.requirementsRaw}</p>
                    )}
                </Section>
            )}

            {/* Application flow — Adzzat owns these 4 steps for every job
                (internal AND external). For external jobs the redirect to
                the company's site happens AFTER step 4 (Work authorization),
                not before step 1, so the flow is the same up to that point. */}
            <Section title="Application flow">
                <div className="flex items-center justify-between gap-4 mb-2">
                    <p className="text-xs text-gray-500">
                        {progressCompleted} of {APPLICATION_STEPS.length} steps completed
                    </p>
                    <p className="text-sm font-medium text-gray-700">{applicationStatus}</p>
                </div>
                <div
                    className="h-1.5 rounded-full bg-gray-100 overflow-hidden"
                    role="progressbar"
                    aria-label="Application progress"
                    aria-valuenow={progressCompleted}
                    aria-valuemin={0}
                    aria-valuemax={APPLICATION_STEPS.length}
                >
                    <div
                        className={`h-full rounded-full transition-[width] duration-300 ease-out ${hasApplied ? 'bg-emerald-500' : 'bg-brand-navy'}`}
                        style={{ width: `${(progressCompleted / APPLICATION_STEPS.length) * 100}%` }}
                    />
                </div>
                <ul className="grid gap-2 sm:grid-cols-2 mt-3">
                    {APPLICATION_STEPS.map((step, idx) => {
                        const done = idx < progressCompleted;
                        return (
                            <li
                                key={step}
                                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 ${done ? 'border-emerald-100 bg-emerald-50/60' : 'border-gray-100 bg-gray-50/70'}`}
                            >
                                <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${done ? 'bg-emerald-500 text-white' : 'border border-gray-200 bg-white text-gray-500'}`}>
                                    {done ? '✓' : idx + 1}
                                </span>
                                <span className={`truncate text-xs ${done ? 'text-emerald-800' : 'text-gray-700'}`}>{step}</span>
                            </li>
                        );
                    })}
                </ul>
            </Section>
        </div>
    );
}

function buildContent(job, userProfile) {
    const description = job?.description || '';
    const requirements = job?.requirements || '';

    // 1. Real-data first.
    const overviewParsed = extractRoleOverview(description);
    const responsibilities = extractResponsibilities(description);
    const whyApply = extractWhyApply(description);
    const required = extractRequiredQualifications(requirements);
    const preferred = extractPreferredQualifications(requirements);

    // 2. Fit bullets — prefer BE-precomputed `fit_summary` if present.
    let fit;
    const beFitSummary = job?.fitSummary || job?.fit_summary;
    if (beFitSummary && Array.isArray(beFitSummary.idealFor) && Array.isArray(beFitSummary.notIdealFor) && (beFitSummary.idealFor.length > 0 || beFitSummary.notIdealFor.length > 0)) {
        fit = {
            idealFor: beFitSummary.idealFor.slice(0, 4),
            notIdealFor: beFitSummary.notIdealFor.slice(0, 4),
        };
    } else {
        fit = deriveFitBullets({
            jobSkills: parseSkills(job?.skills),
            userSkills: userProfile?.skills || [],
            location: job?.location || '',
            jobType: job?.jobType || job?.job_type || '',
            salaryRange: job?.salaryRange || job?.salary_range || '',
            requirementsText: `${requirements}\n${description}`,
            userLocation: userProfile?.location || '',
            userYearsExperience: userProfile?.yearsExperience || 0,
        });
    }

    // 3. Fallback overview when description is empty/garbled.
    //    extractRoleOverview already strips contamination internally; the
    //    raw-slice fallback (when the parser returns empty because the
    //    posting opens with a heading) ALSO needs stripContamination so
    //    HTML tags and entities don't render as visible literals.
    const strippedDescription = stripContamination(description);
    const overview = overviewParsed
        || (strippedDescription ? strippedDescription.slice(0, 280).trim() : '')
        || `${job?.companyRef?.name || job?.company || 'The company'} is hiring for this role. Open the original posting for full details.`;

    // Same hygiene treatment for the raw-requirements fallback so we never
    // render unstripped HTML/entities even when the parsers find nothing.
    const requirementsRawValue =
        requirements && required.length === 0 && preferred.length === 0
            ? stripContamination(requirements)
            : '';

    return {
        overview,
        responsibilities,
        whyApply,
        required,
        preferred,
        requirementsRaw: requirementsRawValue,
        skills: parseSkills(job?.skills),
        fit,
    };
}

function parseSkills(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter(Boolean);
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
        return [];
    }
}

function Section({ icon, title, children }) {
    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex items-center gap-2 mb-2">
                {icon}
                <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
            </div>
            <div>{children}</div>
        </section>
    );
}

function FitColumn({ label, bullets, accent }) {
    const dot = accent === 'emerald' ? 'bg-emerald-500' : 'bg-amber-500';
    return (
        <div className="rounded-xl border border-gray-100 bg-gray-50/70 px-3 py-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-gray-400 mb-2 inline-flex items-center gap-1">
                {accent === 'amber' ? <AlertTriangle className="h-3 w-3 text-amber-500" /> : <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                {label}
            </p>
            <ul className="space-y-2">
                {bullets.map((point, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
                        <span>{point}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function QualColumn({ label, bullets, accent }) {
    const dot = accent === 'navy' ? 'bg-brand-navy/55' : 'bg-indigo-500';
    return (
        <div className="rounded-xl border border-gray-100 bg-gray-50/70 px-3 py-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-gray-400 mb-2">{label}</p>
            <ul className="space-y-1.5">
                {bullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
                        <span className="leading-6">{b}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
