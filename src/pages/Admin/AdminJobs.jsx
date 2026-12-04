import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router';
import { adminListJobs, adminCreateJob, adminUpdateJob, adminDeleteJob, adminGetJobApplications, adminDownloadResume, adminRegradeTest } from '../../api/adminJobs';
import BulkJobUploadModal from './BulkJobUploadModal';
import CompanyPicker from './CompanyPicker';
import JobTestBuilder from './JobTestBuilder';
import JobAgreementBuilder from './JobAgreementBuilder';
import ApplicantAgreement from './ApplicantAgreement';
import { summarizeApplicantTest } from './applicantTestSummary';
import {
    decodeJsonField,
    decodeObjectField,
    formatApplicantLocation,
    buildApplicantsCsv,
} from './applicantsCsv';
import { EMPTY_AGREEMENT_CONFIG, buildAgreementConfigPayload, validateAgreementConfigDraft, agreementConfigFromJob } from './jobAgreementConfig';
import { EMPTY_TEST_CONFIG, buildTestConfigPayload, validateTestConfigDraft } from './jobTestConfig';
import { buildShareUrl, copyToClipboard } from '../../lib/share';
import { useToast } from '@/components/ui/toast';
import {
    AdminShell,
    AdminPageHeader,
    AdminAuthGate,
    AdminStatusBadge,
    AdminStatsBar,
    AdminSearchBar,
    AdminEmptyState,
    AdminCommandPalette,
    AdminToolbarButton,
    AdminTable,
    AdminTH,
    AdminTR,
    AdminTD,
    AdminIcon,
    AdminDrawer,
    adminConfirm,
    useAdminAuth,
} from '../../components/admin';
import { formatAdminError, formatAdminDate, isUnauthorized } from '../../lib/admin';

const JOB_TYPES = [
    { value: 'full-time', label: 'Full-time' },
    { value: 'part-time', label: 'Part-time' },
    { value: 'contract', label: 'Contract' },
    { value: 'internship', label: 'Internship' },
];

const STATUS_OPTIONS = [
    { value: 'active', label: 'Active' },
    { value: 'draft', label: 'Draft' },
    { value: 'closed', label: 'Closed' },
];

const STATUS_TABS = [
    { value: '', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'draft', label: 'Draft' },
    { value: 'closed', label: 'Closed' },
];

const DEFAULT_APPLICANT_SORT = 'appliedAt:desc';
const APPLICANTS_EXPORT_LIMIT = 100;
const APPLICANTS_EXPORT_MAX = 10000;
const APPLICANT_SORT_OPTIONS = [
    { value: DEFAULT_APPLICANT_SORT, label: 'Newest applied' },
    { value: 'appliedAt:asc', label: 'Oldest applied' },
    { value: 'name:asc', label: 'Name A-Z' },
    { value: 'name:desc', label: 'Name Z-A' },
    { value: 'location:asc', label: 'Location A-Z' },
    { value: 'location:desc', label: 'Location Z-A' },
    { value: 'status:asc', label: 'Status A-Z' },
];

const EMPTY_FORM = {
    title: '',
    // company holds the resolved Company entity (nullable). Snapshot
    // legacy fields companyName / logoUrl are kept only for editing
    // pre-backfill rows where a Company hasn't been linked yet.
    company: null,
    companyName: '',
    description: '',
    sourceUrl: '',
    logoUrl: '',
    location: '',
    jobType: 'full-time',
    salaryRange: '',
    skills: '',
    requirements: '',
    status: 'draft',
    isInternal: false,
    verificationRequired: false,
    isPinned: false,
    meridialOpportunityId: '',
    meridialRequirementSetId: '',
    testConfig: EMPTY_TEST_CONFIG,
    agreementConfig: EMPTY_AGREEMENT_CONFIG,
};

// Edit-mode prefill: the BE sends the full config (incl. answer key) as
// adminTestConfig on the admin list endpoint only.
function testConfigFromJob(job) {
    const raw = job.adminTestConfig || job.admin_test_config;
    if (!raw || !Array.isArray(raw.questions) || raw.questions.length === 0) {
        return EMPTY_TEST_CONFIG;
    }
    return {
        enabled: Boolean(raw.enabled),
        referenceDoc: raw.referenceDoc?.ref
            ? { ref: raw.referenceDoc.ref, name: raw.referenceDoc.name || '', sizeBytes: raw.referenceDoc.sizeBytes || 0 }
            : null,
        questions: raw.questions.map(q => ({
            id: q.id,
            type: q.type,
            prompt: q.prompt || '',
            required: Boolean(q.required),
            options: Array.isArray(q.options) ? q.options : [],
            correctIndex: Number.isInteger(q.correctIndex) ? q.correctIndex : null,
            referenceAnswer: q.referenceAnswer || '',
            rubric: Array.isArray(q.rubric) ? q.rubric.map(p => p?.point || '') : [],
        })),
    };
}

function StatusBadge({ status }) {
    const styles = {
        active: 'bg-green-50 text-green-700 border-green-200',
        draft: 'bg-yellow-50 text-yellow-700 border-yellow-200',
        closed: 'bg-gray-100 text-gray-500 border-gray-200',
    };
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${styles[status] || styles.draft}`}>
            {status}
        </span>
    );
}

/**
 * sortValue — returns the comparable scalar a job contributes for the
 * given sort column. Designed so the sort comparator can stay a single
 * `<` / `>` check regardless of which column is active. Numbers stay
 * numeric (so 12 < 100, not "100" < "12"), strings are lowercased so
 * sort is case-insensitive, dates are parsed once.
 *
 * Unknown / falsy values normalise to a sentinel that sorts LAST in
 * descending order — admins clicking "sort by Applicants desc"
 * expect to see jobs with applicants on top, not nulls.
 */
function sortValue(job, key) {
    switch (key) {
        case 'title':
            return (job.title || '').toLowerCase();
        case 'company':
            return (job.companyRef?.name || job.company || '').toLowerCase();
        case 'applicantCount':
            // Falsy applicantCount becomes -1 so "no applicants" rows
            // sink below the "1 applicant" rows in desc order.
            return typeof job.applicantCount === 'number' ? job.applicantCount : -1;
        case 'createdAt': {
            const raw = job.created_at || job.createdAt;
            const t = raw ? new Date(raw).getTime() : 0;
            return Number.isFinite(t) ? t : 0;
        }
        default:
            return 0;
    }
}

function parseApplicantSort(value = DEFAULT_APPLICANT_SORT) {
    const [sort = 'appliedAt', dir = 'desc'] = String(value || DEFAULT_APPLICANT_SORT).split(':');
    return { sort, dir: dir === 'asc' ? 'asc' : 'desc' };
}

function applicantSortLabel(value) {
    return APPLICANT_SORT_OPTIONS.find((opt) => opt.value === value)?.label || 'Newest applied';
}

function safeFilePart(value) {
    const part = String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
    return part || 'job';
}

function downloadCsv(filename, csv) {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * QuickFilterPill — compact toggle button rendered in the AdminJobs
 * filter row. Active state mirrors the brand-navy treatment used by
 * the badgeFilter pills on Explore so admins find the affordance
 * familiar across pages. Single visual style, two states.
 */
function QuickFilterPill({ label, active, onClick }) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={active}
            onClick={onClick}
            className={`h-8 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer ${
                active
                    ? 'border-brand-navy bg-brand-navy text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
            }`}
        >
            {label}
        </button>
    );
}

function JobFormModal({ job, onSave, onCancel, saving, adminKey }) {
    const [form, setForm] = useState(() => {
        if (job) {
            // Pre-populate the company entity from the embedded companyRef
            // when present (post-backfill / new jobs). Otherwise fall back
            // to the snapshot string so the picker shows the legacy text
            // and the admin can re-link explicitly.
            const ref = job.companyRef || (job.company_id || job.companyId
                ? { id: job.companyId || job.company_id, name: job.company || '', logoUrl: job.logoUrl || job.logo_url || '' }
                : null);
            return {
                title: job.title || '',
                company: ref || null,
                companyName: ref?.name || job.company || '',
                description: job.description || '',
                sourceUrl: job.sourceUrl || job.source_url || '',
                logoUrl: ref?.logoUrl || job.logoUrl || job.logo_url || '',
                location: job.location || '',
                jobType: job.jobType || job.job_type || 'full-time',
                salaryRange: job.salaryRange || job.salary_range || '',
                skills: Array.isArray(job.skills) ? job.skills.join(', ') : (job.skills || ''),
                requirements: job.requirements || '',
                status: job.status || 'draft',
                isInternal: Boolean(job.isInternal ?? job.is_internal ?? false),
                verificationRequired: Boolean(job.verificationRequired ?? job.verification_required ?? false),
                isPinned: Boolean(job.isPinned ?? job.is_pinned ?? false),
                meridialOpportunityId: job.meridialOpportunityId || job.meridial_opportunity_id || '',
                meridialRequirementSetId: job.meridialRequirementSetId || job.meridial_requirement_set_id || '',
                testConfig: testConfigFromJob(job),
                agreementConfig: agreementConfigFromJob(job),
            };
        }
        return { ...EMPTY_FORM };
    });

    const handleChange = (field, value) => {
        setForm(prev => ({ ...prev, [field]: value }));
    };

    // CompanyPicker calls this with the resolved company (or null on clear).
    // Snapshot the company's logo into the form so the preview renders;
    // server-side, the canonical logo is taken from companies.logo_url.
    const handleCompanyChange = (c) => {
        if (!c) {
            setForm(prev => ({ ...prev, company: null, companyName: '', logoUrl: '' }));
            return;
        }
        setForm(prev => ({
            ...prev,
            company: c,
            companyName: c.name,
            logoUrl: c.logoUrl || prev.logoUrl,
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const payload = {
            title: form.title.trim(),
            // Send the strongest identifier we have. The BE accepts any
            // of (companyId | companySlug | companyName) and resolves
            // through CompanyStore.Ensure.
            ...(form.company?.id ? { companyId: form.company.id } : {}),
            ...(form.company?.slug ? { companySlug: form.company.slug } : {}),
            companyName: form.companyName.trim(),
            description: form.description,
            sourceUrl: form.sourceUrl.trim(),
            location: form.location,
            jobType: form.jobType,
            salaryRange: form.salaryRange,
            requirements: form.requirements,
            status: form.status,
            isInternal: form.isInternal,
            verificationRequired: form.verificationRequired,
            isPinned: form.isPinned,
            meridialOpportunityId: form.meridialOpportunityId.trim(),
            meridialRequirementSetId: form.meridialRequirementSetId.trim(),
            testConfig: buildTestConfigPayload(form.testConfig),
            agreementConfig: buildAgreementConfigPayload(form.agreementConfig),
            skills: form.skills
                .split(',')
                .map(s => s.trim())
                .filter(Boolean),
        };
        onSave(payload);
    };

    // Linked-company is the strongest signal; fall back to a non-empty
    // snapshot name so legacy edit flows still validate.
    const hasCompany = !!form.company?.id || !!form.companyName.trim();
    const testDraftError = validateTestConfigDraft(form.testConfig);
    const agreementDraftError = validateAgreementConfigDraft(form.agreementConfig);
    const isValid = form.title.trim() && hasCompany && (form.isInternal || form.sourceUrl.trim()) && !testDraftError && !agreementDraftError;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-100">
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <h2 className="text-lg font-bold text-gray-900">
                        {job ? 'Edit Job' : 'Create Job'}
                    </h2>
                    <button onClick={onCancel} className="text-gray-400 hover:text-gray-600 p-1">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
                        <input
                            type="text"
                            value={form.title}
                            onChange={(e) => handleChange('title', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm"
                            placeholder="e.g. Frontend Engineer"
                            required
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-medium text-gray-600">Company *</label>
                            <a
                                href="/admin/companies"
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] text-brand-navy hover:underline"
                            >
                                Manage companies →
                            </a>
                        </div>
                        <CompanyPicker
                            adminKey={adminKey}
                            value={form.company}
                            onChange={handleCompanyChange}
                        />
                        {!form.company?.id && form.companyName.trim() ? (
                            <p className="mt-1 text-[11px] text-yellow-700">
                                Pre-backfill row — re-pick the company from the list to link this job to a Company entity.
                            </p>
                        ) : null}
                        {form.company?.logoUrl ? (
                            <div className="mt-2 flex items-center gap-2 text-[11px] text-gray-500">
                                <img
                                    src={form.company.logoUrl}
                                    alt={form.company.name}
                                    className="h-8 w-8 rounded object-contain border border-gray-200 bg-white"
                                    onError={(e) => { e.currentTarget.style.opacity = '0.3'; }}
                                />
                                <span>Logo from company profile. Upload / change at <a href={`/admin/companies?status=&q=${encodeURIComponent(form.company.name)}`} target="_blank" rel="noreferrer" className="text-brand-navy hover:underline">/admin/companies</a>.</span>
                            </div>
                        ) : form.company?.id ? (
                            <p className="mt-2 text-[11px] text-gray-500">
                                No logo on this company yet. Open the <a href="/admin/companies" target="_blank" rel="noreferrer" className="text-brand-navy hover:underline">Companies page</a> to upload one — it'll appear on every job for {form.company.name}.
                            </p>
                        ) : null}
                    </div>

                    <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3">
                        <label className="flex items-start gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.isInternal}
                                onChange={(e) => {
                                    const checked = e.target.checked;
                                    setForm(prev => ({
                                        ...prev,
                                        isInternal: checked,
                                        // Clear sourceUrl when toggling internal ON so a stale
                                        // URL doesn't leak into the DB; when toggling OFF the
                                        // admin must provide a URL before save (isValid enforces).
                                        sourceUrl: checked ? '' : prev.sourceUrl,
                                    }));
                                }}
                                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-navy focus:ring-brand-navy/20"
                            />
                            <span className="text-xs text-gray-700">
                                <span className="font-medium">This is an internal Adzzat job</span>
                                <span className="block text-[11px] text-gray-500 mt-0.5">Applicants stay on Adzzat — no external redirect after submit.</span>
                            </span>
                        </label>
                    </div>

                    <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3">
                        <label className="flex items-start gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.verificationRequired}
                                onChange={(e) => handleChange('verificationRequired', e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-navy focus:ring-brand-navy/20"
                            />
                            <span className="text-xs text-gray-700">
                                <span className="font-medium">Require identity verification</span>
                                <span className="block text-[11px] text-gray-500 mt-0.5">Applicants must submit a govt ID, proof of address and selfie before applying. Reviewed in the Verifications queue; feeds partner (Meridial) referrals.</span>
                            </span>
                        </label>
                        {form.verificationRequired && (
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-1">Meridial opportunityId</label>
                                    <input
                                        type="text"
                                        value={form.meridialOpportunityId}
                                        onChange={(e) => handleChange('meridialOpportunityId', e.target.value)}
                                        placeholder="oppo_invi_…"
                                        className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-1">Meridial requirementSetId</label>
                                    <input
                                        type="text"
                                        value={form.meridialRequirementSetId}
                                        onChange={(e) => handleChange('meridialRequirementSetId', e.target.value)}
                                        placeholder="ereq_invi_…"
                                        className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-xs font-mono"
                                    />
                                </div>
                                <p className="sm:col-span-2 text-[11px] text-gray-400">From the partner opportunity link Meridial shared. Prefills the signup-link generator in the review drawer.</p>
                            </div>
                        )}
                    </div>

                    <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3">
                        <label className="flex items-start gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.isPinned}
                                onChange={(e) => handleChange('isPinned', e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-navy focus:ring-brand-navy/20"
                            />
                            <span className="text-xs text-gray-700">
                                <span className="font-medium">Pin to top of Explore</span>
                                <span className="block text-[11px] text-gray-500 mt-0.5">Pinned jobs appear before everything else in the public catalogue. Pin as many jobs as you like — they all float above the regular rotation.</span>
                            </span>
                        </label>
                    </div>

                    <JobTestBuilder
                        value={form.testConfig}
                        adminKey={adminKey}
                        onChange={(next) => handleChange('testConfig', next)}
                    />

                    <JobAgreementBuilder
                        value={form.agreementConfig}
                        onChange={(next) => handleChange('agreementConfig', next)}
                    />

                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                            Application URL {form.isInternal ? <span className="text-gray-400">(not needed for internal jobs)</span> : <span className="text-red-500">*</span>}
                        </label>
                        <input
                            type="url"
                            value={form.sourceUrl}
                            onChange={(e) => handleChange('sourceUrl', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm disabled:bg-gray-50 disabled:text-gray-400"
                            placeholder={form.isInternal ? '— disabled for internal jobs —' : 'https://company.com/careers/role-id'}
                            required={!form.isInternal}
                            disabled={form.isInternal}
                        />
                        {!form.isInternal && (
                            <p className="mt-1 text-[11px] text-gray-500">Public apply link — jobs without this are hidden from Explore.</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
                        <textarea
                            value={form.description}
                            onChange={(e) => handleChange('description', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm resize-none"
                            rows={4}
                            placeholder="Job description..."
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Location</label>
                            <input
                                type="text"
                                value={form.location}
                                onChange={(e) => handleChange('location', e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm"
                                placeholder="e.g. Remote, New York"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Job Type</label>
                            <select
                                value={form.jobType}
                                onChange={(e) => handleChange('jobType', e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm bg-white"
                            >
                                {JOB_TYPES.map(t => (
                                    <option key={t.value} value={t.value}>{t.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Salary Range</label>
                            <input
                                type="text"
                                value={form.salaryRange}
                                onChange={(e) => handleChange('salaryRange', e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm"
                                placeholder="e.g. $80k - $120k"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
                            <select
                                value={form.status}
                                onChange={(e) => handleChange('status', e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm bg-white"
                            >
                                {STATUS_OPTIONS.map(s => (
                                    <option key={s.value} value={s.value}>{s.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Skills (comma-separated)</label>
                        <input
                            type="text"
                            value={form.skills}
                            onChange={(e) => handleChange('skills', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm"
                            placeholder="e.g. React, TypeScript, Node.js"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Requirements</label>
                        <textarea
                            value={form.requirements}
                            onChange={(e) => handleChange('requirements', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm resize-none"
                            rows={3}
                            placeholder="Job requirements..."
                        />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onCancel}
                            className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!isValid || saving}
                            className="px-5 py-2 bg-brand-navy text-white rounded-lg font-semibold text-sm hover:bg-brand-navy-light transition disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : (job ? 'Update Job' : 'Create Job')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function AdminJobs() {
    const navigate = useNavigate();
    const toast = useToast();

    const handleShare = async (job) => {
        const url = buildShareUrl(job.id || job.job_id);
        const ok = await copyToClipboard(url);
        if (ok) {
            toast.success('Share link copied');
        } else {
            toast.error(`Couldn't copy — manual: ${url}`);
        }
    };
    const { adminKey, setKey, signOut, handleApiError } = useAdminAuth();
    const isAuthenticated = !!adminKey;
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    const [jobs, setJobs] = useState([]);
    const [jobsTotal, setJobsTotal] = useState(0);
    const [statusFilter, setStatusFilter] = useState('');
    const [offset, setOffset] = useState(0);
    const LIMIT = 20;

    const [showForm, setShowForm] = useState(false);
    const [showBulkUpload, setShowBulkUpload] = useState(false);
    const [editingJob, setEditingJob] = useState(null);
    const [saving, setSaving] = useState(false);
    const [search, setSearch] = useState('');
    // Debounced copy of `search` — the BE query is keyed off this so a
    // burst of typing doesn't fire a request per keystroke. 250ms is
    // the same delay used elsewhere in the admin panel for combobox
    // searches (consistency across the surface matters more than
    // tuning per-input).
    const [debouncedSearch, setDebouncedSearch] = useState('');
    // Sortable columns. sortKey is null when no column is the active
    // sort (the API order — typically newest-first — is preserved).
    // Cycling on a header: null → desc → asc → null.
    const [sortKey, setSortKey] = useState(null); // 'title' | 'company' | 'applicantCount' | 'createdAt' | null
    const [sortDir, setSortDir] = useState('desc'); // 'asc' | 'desc'
    // Quick-filter pills. Multi-select Set so an admin can compose
    // (e.g. "Has applicants" + "Internal") to drill down quickly.
    // Mutually exclusive within a category — toggling 'has_applicants'
    // automatically clears 'no_applicants' (handled in togglePill).
    const [quickFilter, setQuickFilter] = useState(() => new Set());

    // Pipeline: page jobs → quick-filter → sort.
    // Text search is now server-side (debouncedSearch → ?q= on the
    // BE). Quick-filter and sort stay client-side because they
    // operate on the current 20-row page and don't make sense to
    // round-trip.
    const visibleJobs = useMemo(() => {
        let result = jobs;

        if (quickFilter.size > 0) {
            result = result.filter((j) => {
                const isInternal = !!(j.isInternal ?? j.is_internal);
                const count = j.applicantCount ?? 0;
                if (quickFilter.has('has_applicants') && count === 0) return false;
                if (quickFilter.has('no_applicants') && count > 0) return false;
                if (quickFilter.has('internal') && !isInternal) return false;
                if (quickFilter.has('external') && isInternal) return false;
                return true;
            });
        }

        if (sortKey) {
            const dirMul = sortDir === 'asc' ? 1 : -1;
            result = [...result].sort((a, b) => {
                const va = sortValue(a, sortKey);
                const vb = sortValue(b, sortKey);
                if (va < vb) return -1 * dirMul;
                if (va > vb) return 1 * dirMul;
                return 0;
            });
        }

        return result;
    }, [jobs, sortKey, sortDir, quickFilter]);

    // Toggle a header's sort. First click → desc. Second click → asc.
    // Third click on the same column → clear (back to API order).
    const toggleSort = (key) => {
        if (sortKey !== key) {
            setSortKey(key);
            setSortDir('desc');
        } else if (sortDir === 'desc') {
            setSortDir('asc');
        } else {
            setSortKey(null);
            setSortDir('desc');
        }
    };

    // Toggle a quick-filter pill, with mutual-exclusion within
    // categorical pairs so the result set stays meaningful (a row
    // can't be "has applicants" AND "no applicants").
    const togglePill = (pill) => {
        setQuickFilter((prev) => {
            const next = new Set(prev);
            if (next.has(pill)) {
                next.delete(pill);
                return next;
            }
            // Clear the opposing pill in the same category.
            if (pill === 'has_applicants') next.delete('no_applicants');
            if (pill === 'no_applicants') next.delete('has_applicants');
            if (pill === 'internal') next.delete('external');
            if (pill === 'external') next.delete('internal');
            next.add(pill);
            return next;
        });
    };

    // Applicants drill-down state
    const [viewingJob, setViewingJob] = useState(null);
    const [applicants, setApplicants] = useState([]);
    const [applicantsTotal, setApplicantsTotal] = useState(0);
    const [applicantsLoading, setApplicantsLoading] = useState(false);
    const [applicantsOffset, setApplicantsOffset] = useState(0);
    const [expandedApplicant, setExpandedApplicant] = useState(null);
    const [applicantSearch, setApplicantSearch] = useState('');
    const [applicantSearchDraft, setApplicantSearchDraft] = useState('');
    const [applicantSort, setApplicantSort] = useState(DEFAULT_APPLICANT_SORT);
    const [exportingApplicants, setExportingApplicants] = useState(false);
    const exportRunRef = useRef(0);
    const APPLICANTS_LIMIT = 50;

    const clearMessages = () => {
        setError(null);
        setSuccess(null);
    };

    const fetchJobs = useCallback(async () => {
        if (!adminKey) return;
        setLoading(true);
        try {
            const data = await adminListJobs(adminKey, {
                status: statusFilter || undefined,
                limit: LIMIT,
                offset,
                q: debouncedSearch || undefined,
            });
            const list = Array.isArray(data) ? data : (data.jobs || []);
            setJobs(list);
            // BE responds with { jobs, total }; legacy array response
            // falls back to list length so the paging UI stays sane.
            setJobsTotal(typeof data?.total === 'number' ? data.total : list.length);
        } catch (err) {
            if (isUnauthorized(err)) {
                handleApiError(err);
                setError('Session expired. Please log in again.');
                return;
            }
            setError('Failed to fetch jobs.');
        } finally {
            setLoading(false);
        }
    }, [adminKey, statusFilter, offset, debouncedSearch, handleApiError]);

    useEffect(() => {
        if (isAuthenticated) fetchJobs();
    }, [isAuthenticated, fetchJobs]);

    // Debounce the search input → debouncedSearch. 250ms matches the
    // other admin combobox searches; tight enough that typing feels
    // live, loose enough that a burst doesn't fire a request per key.
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
        return () => clearTimeout(t);
    }, [search]);

    // Reset offset to 0 whenever the effective query changes — a
    // user on page 3 of unfiltered results doesn't expect to land
    // on offset=40 of a brand-new search result set.
    useEffect(() => {
        setOffset(0);
    }, [debouncedSearch]);

    const handleSave = async (payload) => {
        setSaving(true);
        clearMessages();
        try {
            if (editingJob) {
                await adminUpdateJob(adminKey, editingJob.id || editingJob.job_id, payload);
                setSuccess('Job updated successfully.');
            } else {
                await adminCreateJob(adminKey, payload);
                setSuccess('Job created successfully.');
            }
            setShowForm(false);
            setEditingJob(null);
            fetchJobs();
        } catch (err) {
            setError(err?.response?.data?.error || 'Failed to save job.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (job) => {
        const ok = await adminConfirm({
            title: `Close "${job.title}"?`,
            message: 'The job is moved to Closed status (soft-delete). This is a one-way action — you would have to re-create it to undo.',
            tone: 'danger',
            confirmLabel: 'Close job',
        });
        if (!ok) return;
        clearMessages();
        try {
            await adminDeleteJob(adminKey, job.id || job.job_id);
            setSuccess('Job closed/deleted successfully.');
            fetchJobs();
        } catch (err) {
            setError(formatAdminError(err, 'Failed to delete job.'));
        }
    };

    const openCreate = () => {
        setEditingJob(null);
        setShowForm(true);
    };

    const openEdit = (job) => {
        setEditingJob(job);
        setShowForm(true);
    };

    const formatDate = formatAdminDate;

    const fetchApplicants = useCallback(async (jobId, currentOffset = 0) => {
        const { sort, dir } = parseApplicantSort(applicantSort);
        setApplicantsLoading(true);
        try {
            const data = await adminGetJobApplications(adminKey, jobId, {
                limit: APPLICANTS_LIMIT,
                offset: currentOffset,
                q: applicantSearch,
                sort,
                dir,
            });
            setApplicants(data.applications || []);
            setApplicantsTotal(data.total || 0);
        } catch (err) {
            setError(err?.response?.data?.error || 'Failed to fetch applicants.');
        } finally {
            setApplicantsLoading(false);
        }
    }, [adminKey, applicantSearch, applicantSort]);

    const handleViewApplicants = (job) => {
        exportRunRef.current += 1;
        setExportingApplicants(false);
        setViewingJob(job);
        setApplicantsOffset(0);
        setExpandedApplicant(null);
        setApplicantSearch('');
        setApplicantSearchDraft('');
        setApplicantSort(DEFAULT_APPLICANT_SORT);
    };

    const handleCloseApplicants = () => {
        exportRunRef.current += 1;
        setViewingJob(null);
        setApplicants([]);
        setApplicantsTotal(0);
        setApplicantsOffset(0);
        setExpandedApplicant(null);
        setApplicantSearch('');
        setApplicantSearchDraft('');
        setApplicantSort(DEFAULT_APPLICANT_SORT);
        setExportingApplicants(false);
    };

    const handleExportApplicants = async () => {
        if (!viewingJob || exportingApplicants) return;
        if (applicantsTotal > APPLICANTS_EXPORT_MAX) {
            setError(`CSV export supports up to ${APPLICANTS_EXPORT_MAX.toLocaleString()} applicants at a time. Narrow the applicant search and try again.`);
            return;
        }

        const runId = exportRunRef.current + 1;
        exportRunRef.current = runId;
        const jobId = viewingJob.id || viewingJob.job_id;
        const { sort, dir } = parseApplicantSort(applicantSort);
        const exportSearch = applicantSearchDraft;
        let nextOffset = 0;
        let total = applicantsTotal;
        const exportedApplicants = [];

        clearMessages();
        setExportingApplicants(true);
        try {
            do {
                if (nextOffset >= APPLICANTS_EXPORT_MAX) {
                    setError(`CSV export stopped at ${APPLICANTS_EXPORT_MAX.toLocaleString()} applicants. Narrow the applicant search and try again.`);
                    return;
                }

                const data = await adminGetJobApplications(adminKey, jobId, {
                    limit: APPLICANTS_EXPORT_LIMIT,
                    offset: nextOffset,
                    q: exportSearch,
                    sort,
                    dir,
                });
                if (exportRunRef.current !== runId) return;

                const page = Array.isArray(data?.applications) ? data.applications : [];
                if (typeof data?.total === 'number') total = data.total;
                if (total > APPLICANTS_EXPORT_MAX) {
                    setError(`CSV export supports up to ${APPLICANTS_EXPORT_MAX.toLocaleString()} applicants at a time. Narrow the applicant search and try again.`);
                    return;
                }
                if (page.length === 0) break;
                exportedApplicants.push(...page);
                nextOffset += page.length;
            } while (exportedApplicants.length < total);

            if (exportRunRef.current !== runId) return;
            if (exportedApplicants.length === 0) {
                setError('No applicants to export.');
                return;
            }

            const date = new Date().toISOString().slice(0, 10);
            const filename = `job-applicants-${safeFilePart(viewingJob.title)}-${date}.csv`;
            downloadCsv(filename, buildApplicantsCsv(exportedApplicants, viewingJob));
            setSuccess(`Exported ${exportedApplicants.length.toLocaleString()} applicant${exportedApplicants.length === 1 ? '' : 's'} to CSV.`);
        } catch (err) {
            if (exportRunRef.current !== runId) return;
            if (isUnauthorized(err)) {
                handleApiError(err);
                setError('Session expired. Please log in again.');
                return;
            }
            setError(formatAdminError(err, 'Failed to export applicants CSV.'));
        } finally {
            if (exportRunRef.current === runId) setExportingApplicants(false);
        }
    };

    useEffect(() => {
        if (viewingJob) {
            fetchApplicants(viewingJob.id || viewingJob.job_id, applicantsOffset);
        }
    }, [applicantsOffset, viewingJob, fetchApplicants]);

    // ---------- Auth screen ----------
    if (!isAuthenticated) {
        return (
            <AdminAuthGate
                title="Admin · Jobs"
                subtitle="Enter your admin key to manage job postings."
                onAuthenticate={async (key) => {
                    const res = await adminListJobs(key, { limit: 1 });
                    if (!res || typeof res !== 'object') throw new Error('Invalid response from server.');
                    setKey(key);
                }}
            />
        );
    }

    // ---------- Dashboard ----------
    return (
        <AdminShell>
            <AdminPageHeader
                title="Job Postings"
                subtitle={`${jobsTotal.toLocaleString()} ${debouncedSearch ? 'matching' : 'total'} · ${jobs.length} on this page · type / to focus search, ⌘K for actions`}
                icon={<AdminIcon name="briefcase" />}
                breadcrumbs={[{ label: 'Admin' }, { label: 'Jobs' }]}
                actions={
                    <>
                        <AdminToolbarButton variant="ghost" size="sm" onClick={() => triggerCmdK()} title="Command palette (⌘K)">⌘K</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/admin/companies')}>Companies</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/blogs')}>Blog</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/ranker')}>Ranker</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/resume-parser')}>Resume parser</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/judge')}>Judge</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/verifications')}>Verifications</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => setShowBulkUpload(true)} icon={<AdminIcon name="upload" />}>Bulk upload</AdminToolbarButton>
                        <AdminToolbarButton variant="primary" onClick={openCreate} icon={<AdminIcon name="plus" />}>New Job</AdminToolbarButton>
                        <AdminToolbarButton variant="ghost" size="sm" onClick={() => { signOut(); }}>Sign out</AdminToolbarButton>
                    </>
                }
            />

            <AdminStatsBar stats={[
                { label: 'Active', value: jobs.filter(j => j.status === 'active').length, hint: 'on this page', tone: 'success', icon: <AdminIcon name="check" /> },
                { label: 'Drafts', value: jobs.filter(j => j.status === 'draft').length, hint: 'on this page', tone: 'warning', icon: <AdminIcon name="edit" /> },
                { label: 'Closed', value: jobs.filter(j => j.status === 'closed').length, hint: 'on this page', tone: 'danger', icon: <AdminIcon name="x" /> },
                { label: 'Internal', value: jobs.filter(j => j.isInternal ?? j.is_internal).length, hint: 'Adzzat-hosted apply', tone: 'info', icon: <AdminIcon name="bolt" /> },
            ]} />

            <AdminSearchBar
                query={search}
                onQueryChange={setSearch}
                placeholder="Filter by title, company, or location… (page-local, type / to focus)"
                statusOptions={STATUS_TABS}
                activeStatus={statusFilter}
                onStatusChange={(s) => { setStatusFilter(s); setOffset(0); }}
                resultCount={visibleJobs.length}
            />

            {/* Quick-filter pills — page-local, compose with search +
                column sorts. Mutually-exclusive pairs (has/no, internal/
                external) auto-clear their opposite on toggle. The
                "Reset" pill is hidden until a sort or filter is active
                so the row stays minimal in the default state. */}
            <div className="flex items-center gap-2 flex-wrap mb-3 mt-1">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Quick filters</span>
                <QuickFilterPill
                    label="Has applicants"
                    active={quickFilter.has('has_applicants')}
                    onClick={() => togglePill('has_applicants')}
                />
                <QuickFilterPill
                    label="No applicants"
                    active={quickFilter.has('no_applicants')}
                    onClick={() => togglePill('no_applicants')}
                />
                <QuickFilterPill
                    label="Internal"
                    active={quickFilter.has('internal')}
                    onClick={() => togglePill('internal')}
                />
                <QuickFilterPill
                    label="External"
                    active={quickFilter.has('external')}
                    onClick={() => togglePill('external')}
                />
                {(sortKey || quickFilter.size > 0) && (
                    <button
                        type="button"
                        onClick={() => { setSortKey(null); setQuickFilter(new Set()); }}
                        className="text-xs font-medium text-gray-500 hover:text-brand-navy transition cursor-pointer ml-1"
                    >
                        Reset filters & sort
                    </button>
                )}
                {sortKey && (
                    <span className="text-xs text-gray-500 ml-auto">
                        Sorted by <span className="font-semibold text-gray-700">{sortKey === 'applicantCount' ? 'applicants' : sortKey}</span> · {sortDir === 'desc' ? 'high → low' : 'low → high'}
                    </span>
                )}
            </div>

            {/* Messages */}
            {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg text-sm font-medium flex items-center justify-between">
                    <span>{error}</span>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 ml-2">✕</button>
                </div>
            )}
            {success && (
                <div className="mb-4 p-3 bg-green-50 border border-green-100 text-green-700 rounded-lg text-sm font-medium flex items-center justify-between">
                    <span>{success}</span>
                    <button onClick={() => setSuccess(null)} className="text-green-400 hover:text-green-600 ml-2">✕</button>
                </div>
            )}

            {loading && jobs.length === 0 ? (
                <AdminEmptyState kind="loading" />
            ) : visibleJobs.length === 0 ? (
                <AdminEmptyState
                    title={debouncedSearch ? 'No jobs match your search' : 'No jobs found'}
                    message={debouncedSearch
                        ? `Nothing matches “${debouncedSearch}” across the full catalogue${statusFilter ? ` in ${statusFilter}` : ''}. Try a broader term or clear the search.`
                        : 'Create a new job posting to get started.'}
                    action={!debouncedSearch ? <AdminToolbarButton variant="primary" onClick={openCreate}>New Job</AdminToolbarButton> : null}
                />
            ) : (
                <AdminTable>
                    <thead className="bg-gray-50">
                        <tr>
                            <AdminTH
                                sortable
                                active={sortKey === 'title'}
                                direction={sortDir}
                                onClick={() => toggleSort('title')}
                            >
                                Title
                            </AdminTH>
                            <AdminTH
                                sortable
                                active={sortKey === 'company'}
                                direction={sortDir}
                                onClick={() => toggleSort('company')}
                            >
                                Company
                            </AdminTH>
                            <AdminTH className="hidden sm:table-cell">Location</AdminTH>
                            <AdminTH className="hidden md:table-cell">Type</AdminTH>
                            <AdminTH className="hidden xl:table-cell">Salary</AdminTH>
                            <AdminTH>Status</AdminTH>
                            <AdminTH
                                sortable
                                active={sortKey === 'applicantCount'}
                                direction={sortDir}
                                onClick={() => toggleSort('applicantCount')}
                                className="text-right"
                            >
                                Applicants
                            </AdminTH>
                            <AdminTH
                                sortable
                                active={sortKey === 'createdAt'}
                                direction={sortDir}
                                onClick={() => toggleSort('createdAt')}
                                className="hidden lg:table-cell"
                            >
                                Created
                            </AdminTH>
                            <AdminTH className="text-right">Actions</AdminTH>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleJobs.map((job) => {
                            const jobId = job.id || job.job_id;
                            const companyRef = job.companyRef;
                            return (
                                <AdminTR key={jobId}>
                                    <AdminTD className="font-medium text-gray-900">
                                        <span className="inline-flex items-center gap-1.5">
                                            {companyRef?.logoUrl || job.logoUrl ? (
                                                <img src={companyRef?.logoUrl || job.logoUrl} alt="" className="w-5 h-5 rounded object-contain border border-gray-100" />
                                            ) : null}
                                            {job.title}
                                            {(job.isPinned ?? job.is_pinned) && (
                                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200" title="Pinned to the top of Explore">📌 Pinned</span>
                                            )}
                                            {(job.isInternal ?? job.is_internal) && (
                                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-brand-navy/10 text-brand-navy border border-brand-navy/20">Internal</span>
                                            )}
                                        </span>
                                    </AdminTD>
                                    <AdminTD className="text-gray-600">
                                        <span className="inline-flex items-center gap-1">
                                            {companyRef?.name || job.company}
                                            {companyRef?.verified ? <span className="text-green-600" title="Verified company">✓</span> : null}
                                        </span>
                                    </AdminTD>
                                    <AdminTD className="text-gray-500 hidden sm:table-cell">{job.location || '—'}</AdminTD>
                                    <AdminTD className="text-gray-500 hidden md:table-cell capitalize">{job.jobType || job.job_type || '—'}</AdminTD>
                                    <AdminTD className="text-gray-500 hidden xl:table-cell">{job.salaryRange || job.salary_range || '—'}</AdminTD>
                                    <AdminTD><AdminStatusBadge status={job.status} dot /></AdminTD>
                                    <AdminTD align="right">
                                        <button
                                            type="button"
                                            onClick={() => handleViewApplicants(job)}
                                            disabled={(job.applicantCount ?? 0) === 0}
                                            title={(job.applicantCount ?? 0) === 0 ? 'No applicants yet' : `Open ${job.applicantCount} applicant${job.applicantCount === 1 ? '' : 's'}`}
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold tabular-nums transition border ${(job.applicantCount ?? 0) > 0
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100 cursor-pointer'
                                                : 'bg-gray-50 text-gray-400 border-gray-100 cursor-not-allowed'}`}
                                        >
                                            <AdminIcon name="users" className="w-3.5 h-3.5" />
                                            {job.applicantCount ?? 0}
                                        </button>
                                    </AdminTD>
                                    <AdminTD className="text-gray-500 hidden lg:table-cell">{formatDate(job.created_at || job.createdAt)}</AdminTD>
                                    <AdminTD align="right">
                                        <div className="inline-flex items-center gap-1">
                                            <AdminToolbarButton variant="ghost" size="sm" onClick={() => handleViewApplicants(job)}>Applicants</AdminToolbarButton>
                                            <AdminToolbarButton variant="ghost" size="sm" onClick={() => handleShare(job)}>Share</AdminToolbarButton>
                                            <AdminToolbarButton variant="ghost" size="sm" onClick={() => openEdit(job)}>Edit</AdminToolbarButton>
                                            <AdminToolbarButton variant="ghost" size="sm" onClick={() => handleDelete(job)} className="!text-red-600">Delete</AdminToolbarButton>
                                        </div>
                                    </AdminTD>
                                </AdminTR>
                            );
                        })}
                    </tbody>
                </AdminTable>
            )}

            {/* Pagination — total comes from the BE so Next can be
                gated correctly across the full catalogue (not just
                jobs.length < LIMIT, which lies on the last page). */}
            {jobs.length > 0 && (
                <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
                    <span>
                        Showing {offset + 1} – {offset + jobs.length}
                        {jobsTotal > jobs.length ? ` of ${jobsTotal.toLocaleString()}` : ''}
                        {debouncedSearch ? ` matching “${debouncedSearch}”` : ''}
                    </span>
                    <div className="flex items-center gap-2">
                        <AdminToolbarButton variant="secondary" size="sm" disabled={offset === 0} onClick={() => setOffset(prev => Math.max(0, prev - LIMIT))}>← Previous</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" size="sm" disabled={offset + jobs.length >= jobsTotal} onClick={() => setOffset(prev => prev + LIMIT)}>Next →</AdminToolbarButton>
                    </div>
                </div>
            )}

            {/* Applicants — slide-out drawer */}
            <AdminDrawer
                open={!!viewingJob}
                onClose={handleCloseApplicants}
                title={viewingJob ? `Applicants · ${viewingJob.title}` : ''}
                subtitle={viewingJob ? `${viewingJob.companyRef?.name || viewingJob.company} · ${applicantsTotal} total applicant${applicantsTotal !== 1 ? 's' : ''}` : ''}
                width="2xl"
                footer={applicants.length > 0 ? (
                    <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>
                            Showing {applicantsOffset + 1}–{applicantsOffset + applicants.length} of {applicantsTotal}
                            {applicantSearch.trim() ? ` matching “${applicantSearch.trim()}”` : ''}
                        </span>
                        <div className="flex items-center gap-2">
                            <AdminToolbarButton variant="secondary" size="sm" disabled={applicantsOffset === 0} onClick={() => setApplicantsOffset(prev => Math.max(0, prev - APPLICANTS_LIMIT))}>← Previous</AdminToolbarButton>
                            <AdminToolbarButton variant="secondary" size="sm" disabled={applicantsOffset + applicants.length >= applicantsTotal} onClick={() => setApplicantsOffset(prev => prev + APPLICANTS_LIMIT)}>Next →</AdminToolbarButton>
                        </div>
                    </div>
                ) : null}
            >
                {/* AdminDrawer's body has no padding of its own (drawer
                    convention is a p-6 wrapper — see AdminVerifications);
                    without it the export row and table sit flush against
                    the drawer edges. */}
                <div className="p-6">
                {(applicants.length > 0 || applicantsTotal > 0 || applicantSearch.trim()) && (
                    <div className="mb-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-gray-500">
                                Export includes the current applicant search and sort.
                            </span>
                            <AdminToolbarButton
                                variant="secondary"
                                size="sm"
                                onClick={handleExportApplicants}
                                disabled={exportingApplicants || applicantsTotal === 0 || applicantsTotal > APPLICANTS_EXPORT_MAX}
                                icon={<AdminIcon name="download" className="w-3.5 h-3.5" />}
                                title={applicantsTotal === 0 ? 'No applicants to export' : applicantsTotal > APPLICANTS_EXPORT_MAX ? `Narrow search to ${APPLICANTS_EXPORT_MAX.toLocaleString()} applicants or fewer before exporting` : `Download ${applicantsTotal} applicant${applicantsTotal === 1 ? '' : 's'} as CSV`}
                            >
                                {exportingApplicants ? 'Exporting...' : `Export CSV${applicantsTotal > 0 ? ` (${applicantsTotal.toLocaleString()})` : ''}`}
                            </AdminToolbarButton>
                        </div>
                        <AdminSearchBar
                            query={applicantSearch}
                            onInputValueChange={setApplicantSearchDraft}
                            onQueryChange={(q) => {
                                setApplicantSearch(q);
                                setApplicantSearchDraft(q);
                                setApplicantsOffset(0);
                                setExpandedApplicant(null);
                            }}
                            placeholder="Search applicants by name, email, phone, LinkedIn, or location…"
                            sortOptions={APPLICANT_SORT_OPTIONS}
                            activeSort={applicantSort}
                            onSortChange={(value) => {
                                setApplicantSort(value || DEFAULT_APPLICANT_SORT);
                                setApplicantsOffset(0);
                                setExpandedApplicant(null);
                            }}
                            debounceMs={200}
                        />
                        <div className="-mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                            <span className="inline-flex items-center gap-1 rounded-full bg-gray-50 px-2.5 py-1 border border-gray-100">
                                {applicantsTotal.toLocaleString()} result{applicantsTotal === 1 ? '' : 's'}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-gray-50 px-2.5 py-1 border border-gray-100">
                                Sorted: {applicantSortLabel(applicantSort)}
                            </span>
                            {applicantSearch.trim() && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setApplicantSearch('');
                                        setApplicantSearchDraft('');
                                        setApplicantsOffset(0);
                                    }}
                                    className="text-brand-navy hover:text-brand-navy-light font-medium transition cursor-pointer"
                                >
                                    Clear applicant search
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {applicantsLoading && applicants.length === 0 ? (
                    <AdminEmptyState kind="loading" title="Loading applicants…" />
                ) : applicants.length === 0 ? (
                    <AdminEmptyState
                        title={applicantSearch.trim() ? 'No applicants match your search' : 'No applicants yet'}
                        message={applicantSearch.trim()
                            ? `No applicant matches “${applicantSearch.trim()}”. Try a broader name, email, phone, LinkedIn, or location search.`
                            : 'Applications will appear here when candidates apply.'}
                        action={applicantSearch.trim() ? (
                            <AdminToolbarButton variant="secondary" size="sm" onClick={() => { setApplicantSearch(''); setApplicantSearchDraft(''); setApplicantsOffset(0); }}>Clear search</AdminToolbarButton>
                        ) : null}
                    />
                ) : (
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 sticky top-0 z-[1]">
                            <tr>
                                <th className="text-left px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500">Name</th>
                                <th className="text-left px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500">Email</th>
                                <th className="text-left px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500 hidden sm:table-cell">Location</th>
                                <th className="text-left px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500 hidden md:table-cell">Phone</th>
                                <th className="text-left px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500 hidden lg:table-cell">LinkedIn</th>
                                <th className="text-left px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500">Status</th>
                                <th className="text-left px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500">Assessment</th>
                                <th className="text-left px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500 hidden xl:table-cell">Applied</th>
                                <th className="text-right px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide text-gray-500">Details</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {applicants.map((app) => (
                                <React.Fragment key={app.id}>
                                    <tr className="hover:bg-gray-50 transition">
                                        <td className="px-4 py-3 font-medium text-gray-900">
                                            <div>{app.displayName || '—'}</div>
                                            <div className="mt-0.5 text-[11px] font-normal text-gray-500 sm:hidden">{formatApplicantLocation(app)}</div>
                                        </td>
                                        <td className="px-4 py-3 text-gray-600">
                                            {app.email ? (
                                                <a href={`mailto:${app.email}`} className="text-brand-navy hover:underline">{app.email}</a>
                                            ) : '—'}
                                        </td>
                                        <td className="px-4 py-3 text-gray-600 hidden sm:table-cell">{formatApplicantLocation(app)}</td>
                                        <td className="px-4 py-3 text-gray-600 hidden md:table-cell">{app.phoneNumber || '—'}</td>
                                        <td className="px-4 py-3 hidden lg:table-cell">
                                            {app.linkedinUrl ? (
                                                <a href={app.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-brand-navy hover:underline text-xs">Profile</a>
                                            ) : '—'}
                                        </td>
                                        <td className="px-4 py-3">
                                            <AdminStatusBadge status={app.status || 'applied'} dot />
                                        </td>
                                        <td className="px-4 py-3">
                                            <ApplicantTestCell app={app} />
                                        </td>
                                        <td className="px-4 py-3 text-gray-500 hidden xl:table-cell">{formatDate(app.appliedAt)}</td>
                                        <td className="px-4 py-3 text-right">
                                            <button
                                                type="button"
                                                onClick={() => setExpandedApplicant(expandedApplicant === app.id ? null : app.id)}
                                                className="text-brand-navy hover:text-brand-navy-light text-xs font-medium transition cursor-pointer"
                                            >
                                                {expandedApplicant === app.id ? 'Hide' : 'Expand'}
                                            </button>
                                        </td>
                                    </tr>
                                    {expandedApplicant === app.id && (
                                        <tr className="bg-gray-50">
                                            <td colSpan={9} className="px-6 py-4">
                                                <ApplicantDetails app={app} adminKey={adminKey} />
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                )}
                </div>
            </AdminDrawer>

            {/* Bulk upload modal */}
            {showBulkUpload && (
                <BulkJobUploadModal
                    adminKey={adminKey}
                    onClose={() => setShowBulkUpload(false)}
                    onSuccess={() => { setShowBulkUpload(false); fetchJobs(); }}
                />
            )}

            {/* Form Modal */}
            {showForm && (
                <JobFormModal
                    job={editingJob}
                    onSave={handleSave}
                    onCancel={() => { setShowForm(false); setEditingJob(null); }}
                    saving={saving}
                    adminKey={adminKey}
                />
            )}

            <AdminCommandPalette
                actions={[
                    { id: 'new-job', group: 'Actions', label: 'New job', hint: 'Create a new job posting', icon: <AdminIcon name="plus" />, onSelect: () => openCreate() },
                    { id: 'bulk', group: 'Actions', label: 'Bulk upload jobs', hint: 'Paste / upload a JSON manifest', icon: <AdminIcon name="upload" />, onSelect: () => setShowBulkUpload(true) },
                    { id: 'companies', group: 'Navigate', label: 'Go to Companies', hint: '/admin/companies', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/admin/companies') },
                    { id: 'blog', group: 'Navigate', label: 'Go to Blog', hint: '/superadmin/blogs', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/blogs') },
                    { id: 'ranker', group: 'Navigate', label: 'Go to Ranker', hint: '/superadmin/ranker', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/ranker') },
                    { id: 'resume-parser', group: 'Navigate', label: 'Go to Resume parser', hint: '/superadmin/resume-parser', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/resume-parser') },
                    { id: 'judge', group: 'Navigate', label: 'Go to Judge', hint: '/superadmin/judge', icon: <AdminIcon name="sparkles" />, onSelect: () => navigate('/superadmin/judge') },
                    { id: 'go-verifications', group: 'Navigate', label: 'Go to Verifications', hint: '/superadmin/verifications', icon: <AdminIcon name="check" />, onSelect: () => navigate('/superadmin/verifications') },
                    { id: 'analytics', group: 'Navigate', label: 'Go to Analytics', hint: '/superadmin/analytics', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/analytics') },
                    { id: 'filter-active', group: 'Filter', label: 'Show only active', icon: <AdminIcon name="check" />, onSelect: () => { setStatusFilter('active'); setOffset(0); } },
                    { id: 'filter-draft', group: 'Filter', label: 'Show only drafts', icon: <AdminIcon name="edit" />, onSelect: () => { setStatusFilter('draft'); setOffset(0); } },
                    { id: 'filter-closed', group: 'Filter', label: 'Show only closed', icon: <AdminIcon name="x" />, onSelect: () => { setStatusFilter('closed'); setOffset(0); } },
                    { id: 'filter-all', group: 'Filter', label: 'Clear filters', icon: <AdminIcon name="refresh" />, onSelect: () => { setStatusFilter(''); setSearch(''); setOffset(0); } },
                    { id: 'logout', group: 'Account', label: 'Sign out', icon: <AdminIcon name="logout" />, onSelect: () => { signOut(); } },
                ]}
                fetcher={async (q) => {
                    try {
                        const data = await adminListJobs(adminKey, { limit: 5 });
                        const jobsArr = Array.isArray(data) ? data : (data.jobs || []);
                        const lower = q.toLowerCase();
                        return jobsArr
                            .filter((j) => (j.title || '').toLowerCase().includes(lower) || (j.companyRef?.name || j.company || '').toLowerCase().includes(lower))
                            .slice(0, 5)
                            .map((j) => ({
                                id: `j-${j.id || j.job_id}`,
                                group: 'Jobs',
                                label: j.title,
                                hint: `${j.companyRef?.name || j.company} · ${j.status}`,
                                icon: <AdminIcon name="briefcase" />,
                                onSelect: () => openEdit(j),
                            }));
                    } catch { return []; }
                }}
            />
        </AdminShell>
    );
}

function triggerCmdK() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true, bubbles: true }));
}


const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABELS = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

const RUBRIC_STATUS_STYLES = {
    present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    unclear: 'bg-amber-50 text-amber-700 border-amber-200',
    missing: 'bg-red-50 text-red-600 border-red-200',
};

/* ── AI rubric coverage for one written answer (admin-only).
   Deliberately no aggregate score/percentage — the coverage chips and
   evidence quotes ARE the output; read them, don't tally them. ── */
function scoreTone(percent) {
    if (percent >= 70) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (percent >= 40) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-red-50 text-red-600 border-red-200';
}

function AIQuestionCoverage({ entry, pending }) {
    if (!entry) {
        // Grading runs asynchronously after submission (seconds, not
        // instant). Without this the drawer looked identical to "the AI
        // never scored it", which reads as a bug.
        return pending ? (
            <p className="mt-1.5 text-[11px] text-gray-400 italic">AI grading pending — refresh in a moment.</p>
        ) : null;
    }
    if (entry.status === 'ungraded') {
        return (
            <p className="mt-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded px-2 py-1 inline-block">
                AI grading failed for this answer ({entry.error || 'unknown error'}) — review manually.
            </p>
        );
    }
    return (
        <div className="mt-1.5 rounded-md border border-gray-200 bg-gray-50/60 p-2 space-y-1">
            <div className="flex items-center gap-2">
                <p className="text-[10px] uppercase tracking-wide font-semibold text-gray-400">AI coverage vs reference</p>
                {entry.score && (
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${scoreTone(entry.score.percent)}`}>
                        {entry.score.percent}%
                    </span>
                )}
            </div>
            {(entry.points || []).map((p, pi) => (
                <div key={pi} className="flex items-start gap-1.5">
                    <span className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${RUBRIC_STATUS_STYLES[p.status] || RUBRIC_STATUS_STYLES.unclear}`}>
                        {p.status}
                    </span>
                    <span className="text-[11px] text-gray-700">
                        {p.point}
                        {p.evidence && <span className="text-gray-400 italic"> — “{p.evidence}”</span>}
                    </span>
                </div>
            ))}
            {entry.summary && <p className="text-[11px] text-gray-500 pt-0.5">{entry.summary}</p>}
        </div>
    );
}

/* ── Assessment roll-up for the applicants table (admin-only).
   At-a-glance only: the drawer's per-question evidence is still the
   thing to read before acting on anyone. Deliberately NOT wired into
   sorting or filtering — the score is an unproctored weak signal, and
   ranking on it requires the schema re-review noted in
   store/job_test_config.go (ScoreTestSubmission). ── */
function ApplicantTestCell({ app }) {
    const summary = summarizeApplicantTest(
        decodeObjectField(app.testResponses),
        decodeObjectField(app.testAiGrade),
    );
    if (!summary) return <span className="text-gray-300">—</span>;

    const mcq = summary.mcqGraded ? `${summary.mcqCorrect}/${summary.mcqGraded} MCQ` : null;

    return (
        <div className="flex flex-col gap-0.5 items-start">
            {summary.overallPercent !== null ? (
                <span
                    className={`px-1.5 py-0.5 rounded border text-[11px] font-bold ${scoreTone(summary.overallPercent)}`}
                    title="Overall = rubric coverage of written answers with MCQs folded in. Unproctored — expand for the evidence."
                >
                    {summary.overallPercent}%
                </span>
            ) : summary.aiPending ? (
                <span className="text-[11px] text-gray-400 italic">Grading…</span>
            ) : mcq === null ? (
                <span className="text-[11px] text-gray-500">Submitted</span>
            ) : null}
            {mcq && <span className="text-[10px] text-gray-500">{mcq}</span>}
            {summary.writtenPercent !== null && summary.overallPercent === null && (
                <span className="text-[10px] text-gray-500">Written {summary.writtenPercent}%</span>
            )}
            {summary.ungradedCount > 0 && (
                <span className="text-[10px] text-amber-700">{summary.ungradedCount} ungraded</span>
            )}
            {summary.answeredCount < summary.questionCount && (
                <span className="text-[10px] text-gray-400">{summary.answeredCount}/{summary.questionCount} answered</span>
            )}
        </div>
    );
}

/* ── Assessment answers + score (admin-only surface) ── */
function ApplicantTestResults({ record, aiGrade, aiGradeCount, onRegrade, regradeState }) {
    const questions = Array.isArray(record?.questions) ? record.questions : [];
    const answers = record?.answers && typeof record.answers === 'object' ? record.answers : {};
    const score = record?.score;
    if (questions.length === 0) return null;

    const aiResults = aiGrade?.results && typeof aiGrade.results === 'object' ? aiGrade.results : {};
    // Show the grading button whenever written answers exist — the server
    // falls back to the job's CURRENT reference answers for applications
    // submitted before references were added (backfill path).
    const hasWritten = questions.some(q => q.type === 'text');

    return (
        <div className="lg:col-span-2 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-semibold text-gray-700 text-sm">Assessment</h4>
                {score && score.graded > 0 && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {score.correct}/{score.graded} auto-graded MCQs correct
                    </span>
                )}
                <span className="text-[11px] text-gray-400">Unproctored — treat results as a weak signal, not a verdict.</span>
                {hasWritten && (
                    <button
                        type="button"
                        onClick={onRegrade}
                        disabled={regradeState === 'running'}
                        className="ml-auto px-2.5 py-1 rounded-md border border-gray-200 bg-white text-[11px] font-medium text-gray-700 hover:border-brand-navy hover:text-brand-navy transition disabled:opacity-50"
                    >
                        {regradeState === 'running' ? 'Grading…' : aiGrade ? 'Re-run AI grading' : 'Run AI grading'}
                    </button>
                )}
            </div>
            {aiGrade && (
                <>
                    <div className="flex items-center gap-2 flex-wrap">
                        {Number.isInteger(aiGrade.overallPercent) && (
                            <span className={`px-2 py-0.5 rounded-md border text-xs font-bold ${scoreTone(aiGrade.overallPercent)}`}>
                                Overall {aiGrade.overallPercent}%
                            </span>
                        )}
                        {aiGrade.writtenScore && (
                            <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${scoreTone(aiGrade.writtenScore.percent)}`}>
                                Written {aiGrade.writtenScore.percent}%
                            </span>
                        )}
                        {aiGrade.ungradedCount > 0 && (
                            <span className="px-2 py-0.5 rounded-md border border-amber-200 bg-amber-50 text-amber-700 text-[11px] font-semibold">
                                {aiGrade.ungradedCount} answer{aiGrade.ungradedCount > 1 ? 's' : ''} ungraded
                            </span>
                        )}
                    </div>
                    <p className="text-[11px] text-gray-400">
                        Score = rubric coverage (present 1, partial ½, missing 0){Number.isInteger(aiGrade.overallPercent) ? ', MCQs folded in' : ''} · graded {aiGrade.gradedAt ? formatAdminDate(aiGrade.gradedAt) : ''} · {aiGrade.model || '?'} · prompt v{aiGrade.promptVersion || '?'} · {aiGrade.triggeredBy || '?'}
                        {aiGradeCount > 1 ? ` · ${aiGradeCount} runs (history kept)` : ''}
                        {' — '}graded against one reference answer; check the evidence before rejecting anyone.
                    </p>
                </>
            )}
            {!aiGrade && hasWritten && regradeState === 'idle' && (
                <p className="text-[11px] text-gray-500">
                    No AI grades yet. Grading normally lands within a minute of submission — reopen this drawer to refresh,
                    or use the button above if the job had no reference answers when this application came in.
                </p>
            )}
            {regradeState === 'queued' && (
                <p className="text-[11px] text-emerald-700">AI grading queued — it runs in the background; refresh applicants in ~30s.</p>
            )}
            {regradeState === 'error' && (
                <p className="text-[11px] text-red-600">Failed to queue AI grading — try again.</p>
            )}
            <div className="bg-white rounded-lg border border-gray-200 p-3 space-y-3">
                {questions.map((q, qi) => {
                    const a = answers[q.id];
                    let answerNode;
                    if (!a) {
                        answerNode = <span className="text-gray-400 italic">Not answered</span>;
                    } else if (q.type === 'mcq') {
                        const idx = a.selectedIndex;
                        const picked = Number.isInteger(idx) ? q.options?.[idx] : null;
                        const graded = Number.isInteger(q.correctIndex);
                        const correct = graded && idx === q.correctIndex;
                        answerNode = (
                            <span className={`px-2 py-0.5 rounded ${!graded ? 'bg-gray-100 text-gray-700' : correct ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                                {picked ?? '—'}
                                {graded && !correct && q.options?.[q.correctIndex] != null && (
                                    <span className="text-gray-400"> (correct: {q.options[q.correctIndex]})</span>
                                )}
                            </span>
                        );
                    } else {
                        answerNode = <span className="text-gray-900 whitespace-pre-wrap break-words">{a.text || '—'}</span>;
                    }
                    return (
                        <div key={q.id || qi}>
                            <p className="text-gray-500 font-medium">{qi + 1}. {q.prompt}</p>
                            <div className="mt-1">{answerNode}</div>
                            {q.type === 'text' && (
                                <AIQuestionCoverage
                                    entry={aiResults[q.id]}
                                    pending={!aiGrade && Boolean((answers[q.id]?.text || '').trim())}
                                />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function ApplicantDetails({ app, adminKey }) {
    const workAuth = decodeJsonField(app.workAuth);
    const availability = decodeJsonField(app.availability);
    const testRecord = decodeJsonField(app.testResponses);
    const testAiGrade = decodeJsonField(app.testAiGrade);
    const agreement = decodeJsonField(app.agreementAcceptance);
    // idle | running | queued | error — grading is async server-side, so
    // "queued" is the terminal success state here; results appear on the
    // next applicants refresh.
    const [regradeState, setRegradeState] = useState('idle');
    const handleRegrade = async () => {
        setRegradeState('running');
        try {
            await adminRegradeTest(adminKey, app.id);
            setRegradeState('queued');
        } catch {
            setRegradeState('error');
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            {/* Work Authorization */}
            <div className="space-y-2">
                <h4 className="font-semibold text-gray-700 text-sm">Work Authorization</h4>
                {workAuth && typeof workAuth === 'object' ? (
                    <div className="bg-white rounded-lg border border-gray-200 p-3 space-y-2">
                        {workAuth.country && <Field label="Country" value={workAuth.country} />}
                        {workAuth.city && <Field label="City" value={workAuth.city} />}
                        {workAuth.state && <Field label="State" value={workAuth.state} />}
                        {workAuth.postalCode && <Field label="Postal Code" value={workAuth.postalCode} />}
                        {workAuth.dob && <Field label="Date of Birth" value={workAuth.dob} />}
                        {workAuth.signatureName && <Field label="Signed By" value={workAuth.signatureName} />}
                        {workAuth.signatureDate && <Field label="Signed Date" value={workAuth.signatureDate} />}
                        {workAuth.legalAuthConfirmed != null && <Field label="Legal Auth Confirmed" value={workAuth.legalAuthConfirmed ? 'Yes' : 'No'} />}
                        {workAuth.agreeToRemain != null && <Field label="Agrees to Remain" value={workAuth.agreeToRemain ? 'Yes' : 'No'} />}
                        {workAuth.workFromDifferentCountry != null && <Field label="Working from Different Country" value={workAuth.workFromDifferentCountry ? 'Yes' : 'No'} />}
                        {workAuth.workFromCountry && <Field label="Working From" value={workAuth.workFromCountry} />}
                    </div>
                ) : (
                    <p className="text-gray-400 italic">No work authorization data</p>
                )}
            </div>

            {/* Availability */}
            <div className="space-y-2">
                <h4 className="font-semibold text-gray-700 text-sm">Availability</h4>
                {availability && typeof availability === 'object' ? (
                    <div className="bg-white rounded-lg border border-gray-200 p-3 space-y-2">
                        {availability.startAvailability && <Field label="Start" value={availability.startAvailability} />}
                        {availability.timezone && <Field label="Timezone" value={availability.timezone} />}
                        {availability.hoursPerWeek != null && <Field label="Hours/Week" value={`${availability.hoursPerWeek}h`} />}
                        {availability.weeklySchedule && (
                            <div>
                                <span className="text-gray-500 font-medium">Weekly Schedule</span>
                                <div className="mt-1 space-y-1">
                                    {DAY_ORDER.map((day) => {
                                        const s = availability.weeklySchedule[day];
                                        if (!s) return null;
                                        return (
                                            <div key={day} className="flex items-center gap-2">
                                                <span className="w-20 text-gray-600 font-medium">{DAY_LABELS[day]}</span>
                                                {s.available ? (
                                                    <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">{s.start} - {s.end}</span>
                                                ) : (
                                                    <span className="text-gray-400">Off</span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <p className="text-gray-400 italic">No availability data</p>
                )}
            </div>

            {/* Assessment answers + auto-graded score + AI coverage */}
            {testRecord && typeof testRecord === 'object' && (
                <ApplicantTestResults
                    record={testRecord}
                    aiGrade={testAiGrade && typeof testAiGrade === 'object' ? testAiGrade : null}
                    aiGradeCount={app.testAiGradeCount || 0}
                    onRegrade={handleRegrade}
                    regradeState={regradeState}
                />
            )}

            {/* Signed agreement (NDA / contract) snapshot */}
            {agreement && typeof agreement === 'object' && (
                <ApplicantAgreement record={agreement} />
            )}

            {/* Resume */}
            {app.resumeUrl && (
                <div className="lg:col-span-2">
                    <span className="font-semibold text-gray-700 text-sm">Resume</span>
                    <div className="mt-1">
                        <button
                            type="button"
                            onClick={() => adminDownloadResume(adminKey, app.userId).catch(() => alert('Failed to download resume'))}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-navy text-white rounded-lg text-xs font-medium hover:bg-brand-navy-light transition cursor-pointer"
                        >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Download Resume
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

function Field({ label, value }) {
    return (
        <div className="flex items-start gap-2">
            <span className="text-gray-500 font-medium min-w-[120px] shrink-0">{label}</span>
            <span className="text-gray-900">{String(value)}</span>
        </div>
    );
}
