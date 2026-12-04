import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { track } from "../../lib/analytics";
import { EVENTS } from "../../lib/analytics-events";
import {
  ExclamationCircleIcon as AlertCircle,
  BriefcaseIcon as BriefcaseBusiness,
  BuildingOffice2Icon as Building2,
  ClockIcon as Clock3,
  GlobeAltIcon as Globe2,
  MapPinIcon as MapPin,
  MagnifyingGlassIcon as Search,
  XMarkIcon as X,
} from "@heroicons/react/24/outline";
import { useAppAuth } from "../../context/AuthContext";
import { getMyApplications } from "../../api/applications";
import JobDetailBody from "../../components/jobs/JobDetailBody";
import { useJobApplicationStatus } from "../../hooks/useJobApplicationStatus";
import { getProfile, getSavedJobIDs, saveJob, unsaveJob } from "../../api/adzzat";
import { listPublicJobs } from "../../api/jobs";
import { mapApiJobToCard } from "./mapJob";
import { saveAppliedIds } from "../../utils/appliedIds";
import ShareButton from "@/components/ui/ShareButton";
import afterQueryLogo from "../../assets/afterquery-logo.png";
import micro1Logo from "../../assets/micro1-logo.svg";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import SEO from "../../components/SEO";
import AgentConnect from "../../components/agent/AgentConnect";
import StaggerGrid from "../../components/motion/StaggerGrid";
import { splitPay } from "./splitPay";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";

const MOCK_JOBS = [
  {
    id: "1",
    title: "Generalist Expert",
    company: "Mercor Labs",
    location: "Remote",
    pay: "$23 - $30 / hour",
    hired: "23 hired this month",
    badge: "New",
    logo: ["M", "R", "C"],
    logoColors: [
      "bg-violet-200 text-violet-700",
      "bg-cyan-200 text-cyan-700",
      "bg-amber-200 text-amber-700",
    ],
    requiredSkills: ["writing", "research", "communication"],
    type: "Contract",
    experienceLevel: "Entry",
  },
  {
    id: "2",
    title: "Experienced Generalist Writer",
    company: "Adzzat Research",
    location: "Remote",
    pay: "$45 - $60 / hour",
    hired: "44 hired this month",
    badge: "Trending",
    logo: ["A", "D", "Z"],
    logoColors: [
      "bg-blue-200 text-blue-700",
      "bg-rose-200 text-rose-700",
      "bg-emerald-200 text-emerald-700",
    ],
    requiredSkills: ["writing", "editing", "research", "content strategy"],
    type: "Full-time",
    experienceLevel: "Mid",
  },
  {
    id: "3",
    title: "Physics PhD Experts (General Relativity, Astrophysics)",
    company: "STEM Faculty",
    location: "Remote",
    pay: "$70 - $90 / hour",
    hired: "112 hired this month",
    badge: "Priority",
    logo: ["P", "H", "D"],
    logoColors: [
      "bg-indigo-200 text-indigo-700",
      "bg-fuchsia-200 text-fuchsia-700",
      "bg-teal-200 text-teal-700",
    ],
    requiredSkills: ["physics", "mathematics", "research", "python"],
    type: "Part-time",
    experienceLevel: "Senior",
  },
  {
    id: "4",
    title: "Professional Domain Expert (Manufacturing)",
    company: "Ops Guild",
    location: "Remote",
    pay: "$25 - $35 / hour",
    hired: "41 hired this month",
    badge: "Featured",
    logo: ["O", "P", "S"],
    logoColors: [
      "bg-orange-200 text-orange-800",
      "bg-lime-200 text-lime-800",
      "bg-sky-200 text-sky-800",
    ],
    requiredSkills: ["manufacturing", "operations", "quality control"],
    type: "Contract",
    experienceLevel: "Mid",
  },
  {
    id: "5",
    title: "Physics PhD Experts (Advanced Quantum Mechanics)",
    company: "STEM Faculty",
    location: "Remote",
    pay: "$70 - $90 / hour",
    hired: "89 hired this month",
    badge: "New",
    logo: ["Q", "T", "F"],
    logoColors: [
      "bg-purple-200 text-purple-800",
      "bg-cyan-200 text-cyan-700",
      "bg-amber-200 text-amber-700",
    ],
    requiredSkills: ["quantum mechanics", "physics", "python", "mathematics"],
    type: "Part-time",
    experienceLevel: "Senior",
  },
  {
    id: "6",
    title: "Professional Domain Expert (Real Estate)",
    company: "Property Intel",
    location: "Remote",
    pay: "$25 - $35 / hour",
    hired: "32 hired this month",
    badge: "Trending",
    logo: ["R", "E", "I"],
    logoColors: [
      "bg-emerald-200 text-emerald-800",
      "bg-slate-200 text-slate-700",
      "bg-rose-200 text-rose-700",
    ],
    requiredSkills: ["real estate", "market analysis", "valuation"],
    type: "Contract",
    experienceLevel: "Entry",
  },
  {
    id: "7",
    title: "Software Engineer (Code QA)",
    company: "APEX Labs",
    location: "Remote",
    pay: "$70 - $120 / hour",
    hired: "42 hired this month",
    badge: "Priority",
    logo: ["S", "E", "Q"],
    logoColors: [
      "bg-violet-200 text-violet-700",
      "bg-blue-200 text-blue-700",
      "bg-amber-200 text-amber-700",
    ],
    requiredSkills: ["python", "javascript", "code review", "testing"],
    type: "Full-time",
    experienceLevel: "Senior",
  },
  {
    id: "8",
    title: "STEM Python Experts (Math, Physics, Data Science)",
    company: "Modeling Team",
    location: "Remote",
    pay: "$70 - $90 / hour",
    hired: "71 hired this month",
    badge: "Featured",
    logo: ["P", "Y", "T"],
    logoColors: [
      "bg-cyan-200 text-cyan-700",
      "bg-amber-200 text-amber-700",
      "bg-teal-200 text-teal-800",
    ],
    requiredSkills: ["python", "mathematics", "physics", "data analysis"],
    type: "Full-time",
    experienceLevel: "Mid",
  },
  {
    id: "9",
    title: "Generalist - English & French",
    company: "Language Bureau",
    location: "Remote",
    pay: "$36 - $40 / hour",
    hired: "249 hired this month",
    badge: "Trending",
    logo: ["E", "F", "L"],
    logoColors: [
      "bg-sky-200 text-sky-800",
      "bg-rose-200 text-rose-700",
      "bg-emerald-200 text-emerald-800",
    ],
    requiredSkills: ["english", "french", "translation", "writing"],
    type: "Contract",
    experienceLevel: "Mid",
  },
  {
    id: "10",
    title: "Research Experts for Frontier AI/ML",
    company: "Adzzat Research",
    location: "Remote",
    pay: "$80 - $90 / hour",
    hired: "83 hired this month",
    badge: "Priority",
    logo: ["R", "E", "X"],
    logoColors: [
      "bg-indigo-200 text-indigo-700",
      "bg-fuchsia-200 text-fuchsia-700",
      "bg-lime-200 text-lime-800",
    ],
    requiredSkills: ["machine learning", "python", "research", "deep learning"],
    type: "Full-time",
    experienceLevel: "Senior",
  },
  {
    id: "11",
    title: "LMIC Primary Care Physician",
    company: "Global Health",
    location: "Remote",
    pay: "$15 - $25 / hour",
    hired: "12 hired this month",
    badge: "New",
    logo: ["H", "C", "P"],
    logoColors: [
      "bg-emerald-200 text-emerald-800",
      "bg-sky-200 text-sky-800",
      "bg-amber-200 text-amber-700",
    ],
    requiredSkills: ["medicine", "primary care", "clinical"],
    type: "Part-time",
    experienceLevel: "Entry",
  },
  {
    id: "12",
    title: "Bilingual German Generalist Evaluator",
    company: "Language Bureau",
    location: "Remote",
    pay: "$25 - $30 / hour",
    hired: "19 hired this month",
    badge: "Featured",
    logo: ["D", "E", "U"],
    logoColors: [
      "bg-rose-200 text-rose-700",
      "bg-indigo-200 text-indigo-700",
      "bg-emerald-200 text-emerald-800",
    ],
    requiredSkills: ["german", "writing", "evaluation"],
    type: "Part-time",
    experienceLevel: "Entry",
  },
];

const COMPANY_LOGOS = {
  afterquery: afterQueryLogo,
  micro1: micro1Logo,
};

function normalizeCompanyKey(companyName) {
  return String(companyName || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function getCompanyLogo(companyName) {
  const key = normalizeCompanyKey(companyName);
  return COMPANY_LOGOS[key] ?? null;
}

function computeMatchScore(jobSkills, userSkills) {
  if (!jobSkills?.length || !userSkills?.length) return 0;
  const userSet = new Set(userSkills.map((s) => s.toLowerCase()));
  const matches = jobSkills.filter((s) => userSet.has(s.toLowerCase()));
  return Math.round((matches.length / jobSkills.length) * 100);
}

const DETAIL_LOAD_DELAY_MS = 220;

function buildJobDetails(job) {
  return { ...job };
}

function JobCard({
  job,
  onOpen,
  isSelected = false,
  isSaved = false,
  onToggleSave,
  isApplied = false,
  matchScore = 0,
}) {
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const logoSrc = !logoLoadFailed ? job.companyLogo || getCompanyLogo(job.company) : null;
  const companyInitial = String(job.company || "").trim().charAt(0).toUpperCase();

  return (
    <article
      data-job-card-id={job.id}
      role="button"
      tabIndex={0}
      aria-expanded={isSelected}
      aria-controls="role-details-panel"
      aria-label={`${job.title} at ${job.company}`}
      onClick={() => onOpen(job)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(job);
        }
      }}
      // Cursor-following glow, same as the Companies directory cards.
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      className={`company-card job-card-glow isolate group relative w-full cursor-pointer flex flex-col p-5 rounded-2xl bg-white border transition-[border-color,box-shadow,transform] duration-200 hover:border-brand-navy/35 hover:shadow-[0_14px_32px_-16px_rgba(22,30,54,0.28)] hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-brand-navy/20 focus-visible:outline-none ${
        isSelected ? "border-brand-navy/50 shadow-[0_14px_32px_-16px_rgba(22,30,54,0.28)]" : "border-line"
      }`}
    >
      {/* SEO crawler anchor — visually hidden, screen-reader hidden
          (the article's aria-label already announces the role to AT
          users), but search-engine crawlers follow the href and treat
          the title as anchor text. Without this, every job card is a
          dead-end <article role=button> that Googlebot can't traverse,
          so /jobs/:id pages would have zero internal-link authority. */}
      <a
        href={`/jobs/${job.id}`}
        aria-hidden="true"
        tabIndex={-1}
        className="sr-only"
      >
        {`${job.title} at ${job.company}`}
      </a>

      {/* Header: company logo leads the card; match chip + Save sit on
          the right so the logo and title column never shift. */}
      <div className="flex items-start justify-between gap-3">
        <span className="w-12 h-12 shrink-0 rounded-xl bg-white border border-line flex items-center justify-center overflow-hidden">
          {logoSrc ? (
            <img
              src={logoSrc}
              alt={`${job.company} logo`}
              className="w-full h-full object-contain p-2"
              onError={() => setLogoLoadFailed(true)}
            />
          ) : companyInitial ? (
            // No logo on file: the company's initial reads as "this
            // company" far better than a generic building glyph.
            <span
              className="w-full h-full flex items-center justify-center bg-navy-tint text-brand-navy text-xl font-semibold"
              aria-hidden="true"
            >
              {companyInitial}
            </span>
          ) : (
            <Building2 className="w-6 h-6 text-text-3" aria-hidden="true" />
          )}
        </span>

        <div className="flex items-center gap-1 -mr-2 -mt-1.5">
          {matchScore > 0 && (
            <span
              className="inline-flex items-center px-2 py-1 rounded-full bg-match-soft text-match-ink text-[11px] font-semibold leading-none"
              aria-label={`${matchScore} percent match`}
            >
              {matchScore}% match
            </span>
          )}
          {/* Keep one quick action on the card: Save. Share lives in detail view
              to avoid cramped card headers and overlap on long titles. */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave?.(job.id);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            aria-pressed={isSaved}
            aria-label={`Save ${job.title}`}
            className="min-w-[44px] min-h-[44px] w-11 h-11 flex items-center justify-center rounded-lg text-text-3 hover:text-brand-navy hover:bg-navy-tint transition-colors cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              className="w-5 h-5"
              fill={isSaved ? "var(--color-brand-navy, #151b3b)" : "none"}
              stroke={isSaved ? "var(--color-brand-navy, #151b3b)" : "currentColor"}
              strokeWidth={isSaved ? 0 : 1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="mt-4 min-w-0">
        <h3 className="text-base leading-snug font-semibold tracking-[-0.012em] text-ink transition-colors group-hover:text-brand-navy line-clamp-2 break-words">
          {job.title}
        </h3>
        <p className="mt-1.5 text-[13px] text-text-3 truncate">
          {job.company} · {job.location}
        </p>
      </div>

      <p className="mt-4 text-[17px] font-semibold text-ink tracking-[-0.015em] tabular-nums break-words">
        {job.pay}
      </p>

      <div className="mt-auto pt-5">
        <div className="flex items-center justify-between gap-3 pt-4 border-t border-line">
          <div className="flex items-center gap-2 min-w-0">
            {isApplied && (
              <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                Applied
              </span>
            )}
            {job.hired && <span className="text-[11px] text-text-3 truncate">{job.hired}</span>}
          </div>

          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-navy leading-none shrink-0">
            Apply now
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M3 10a.75.75 0 0 1 .75-.75h10.638L10.23 5.29a.75.75 0 1 1 1.04-1.08l5.5 5.25a.75.75 0 0 1 0 1.08l-5.5 5.25a.75.75 0 1 1-1.04-1.08l4.158-3.96H3.75A.75.75 0 0 1 3 10Z"
                clipRule="evenodd"
              />
            </svg>
          </span>
        </div>
      </div>
    </article>
  );
}

function JobDetailsPanel({ job, onApply, onClose, showCloseButton = false, isApplied = false }) {
  const appStatus = useJobApplicationStatus(job?.id);
  const closeButtonRef = useRef(null);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  // Guard against `job` being null mid-close: the Sheet animates out for
  // ~300ms while detailState.data is already cleared, so this component
  // re-renders with job === null before unmounting. Without the guard,
  // the dereference below threw and the app's ErrorBoundary swallowed it
  // ("Something went wrong" on close).
  const logoSrc = !logoLoadFailed && job
    ? job.companyLogo || getCompanyLogo(job.company)
    : null;

  useEffect(() => {
    if (showCloseButton) {
      closeButtonRef.current?.focus();
    }
  }, [job, showCloseButton]);

  if (!job) {
    return <div className="p-5 text-sm text-gray-500">No role selected.</div>;
  }

  // Split a free-form salary string into (amount, cadence subtext).
  // Admin-typed strings vary wildly — "$23 - $30 / hour", "30,000 Rs
  // per month", "₹15L per annum", "Competitive". Goal: show the
  // amount big, the cadence small. If we can't confidently extract a
  // cadence, show the whole string in the big slot and skip the
  // subtext entirely — better than guessing "per hour" and being
  // wrong (the bug screenshot showed "30,000 Rs – 50,000 Rs per month"
  // with a hardcoded "per hour" beneath it).
  const { amount: payAmount, unit: payUnit } = splitPay(job.pay);

  return (
    <div
      id="role-details-panel"
      className="detail-panel-content-enter flex h-full flex-col bg-white"
    >
      <div className="border-b border-gray-200 bg-white">
        <div className="px-6 py-6 sm:px-8">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-brand-navy/15 bg-brand-navy/[0.05] px-2.5 py-1 text-[11px] font-medium tracking-wide text-brand-navy">
                  {job.badge}
                </span>
                {job.jobType ? (
                  <span className="inline-flex items-center gap-1 text-xs text-gray-500 capitalize">
                    <Clock3 className="h-3.5 w-3.5" />
                    {job.jobType}
                  </span>
                ) : null}
                {job.location ? (
                  <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                    <Globe2 className="h-3.5 w-3.5" />
                    {job.location}
                  </span>
                ) : null}
              </div>

              <h2
                id={`role-details-title-${job.id}`}
                className="max-w-xl break-words text-xl sm:text-[26px] leading-[1.15] font-semibold tracking-tight text-gray-950"
              >
                {job.title}
              </h2>
            </div>

            <div className="flex min-w-0 items-start gap-2">
              <div className="min-w-0 flex-1 text-left">
                <div className="break-words text-lg sm:text-xl leading-snug font-semibold tracking-tight text-gray-950 [overflow-wrap:anywhere]">
                  {payAmount}
                </div>
                {payUnit ? (
                  <div className="mt-1 text-xs text-gray-500">{payUnit}</div>
                ) : null}
              </div>
              <div className="shrink-0 pt-0.5" onKeyDown={(e) => e.stopPropagation()}>
                <ShareButton jobId={job.id} variant="icon" />
              </div>
              {showCloseButton && (
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
                  aria-label="Close role details"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-gray-200 bg-gray-50/70 px-4 py-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-navy/[0.08] text-brand-navy overflow-hidden">
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt={`${job.company} logo`}
                      className="w-full h-full object-contain p-1"
                      onError={() => setLogoLoadFailed(true)}
                    />
                  ) : (
                    <Building2 className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-gray-400">
                    Posted by
                  </p>
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {job.company}
                  </p>
                  <p className="text-xs text-gray-500">{job.hired}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-8">
        <JobDetailBody
          job={job}
          applicationStatus={appStatus.status}
          progressCompleted={appStatus.progressCompleted}
          hasApplied={appStatus.hasApplied || isApplied}
          variant="panel"
        />
      </div>

      <div className="border-t border-gray-200 bg-white/95 px-6 py-5 backdrop-blur-sm sm:px-8">
        <button
          type="button"
          onClick={isApplied ? undefined : onApply}
          disabled={isApplied}
          aria-disabled={isApplied}
          className={`w-full h-11 rounded-lg font-semibold transition-all duration-200 ${
            isApplied
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-not-allowed"
              : "bg-brand-navy text-white shadow-[0_14px_30px_rgba(59,79,128,0.18)] hover:bg-brand-navy-light cursor-pointer"
          }`}
        >
          {isApplied ? "Already applied" : "Apply now"}
        </button>
        <p className="mt-2 text-center text-xs text-gray-400">
          {isApplied
            ? "You already submitted an application for this role."
            : "No commitment yet. You can review fit details before continuing."}
        </p>
      </div>
    </div>
  );
}

function JobDetailsPanelSkeleton({ onClose, showCloseButton = false }) {
  return (
    <div
      id="role-details-panel"
      className="detail-panel-content-enter flex h-full flex-col bg-white"
      role="status"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading role details.</span>
      <div className="border-b border-gray-200 bg-white">
        <div className="px-6 py-6 sm:px-8 animate-pulse">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex gap-2">
                <div className="h-6 w-20 rounded-full bg-gray-100" />
                <div className="h-6 w-28 rounded-full bg-gray-100" />
                <div className="h-6 w-20 rounded-full bg-gray-100" />
              </div>
              <div className="h-8 w-4/5 rounded-lg bg-gray-100" />
              <div className="mt-3 h-8 w-3/5 rounded-lg bg-gray-100" />
            </div>

            <div className="flex items-start gap-3">
              <div className="pt-1">
                <div className="h-8 w-24 rounded-lg bg-gray-100" />
                <div className="mt-2 h-4 w-14 rounded bg-gray-100" />
              </div>
              {showCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-400 hover:text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
                  aria-label="Close role details"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-gray-200 bg-gray-50/70 px-4 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-gray-100" />
                <div>
                  <div className="h-3 w-16 rounded bg-gray-100" />
                  <div className="mt-2 h-4 w-32 rounded bg-gray-100" />
                  <div className="mt-2 h-3 w-24 rounded bg-gray-100" />
                </div>
              </div>
              <div className="h-9 w-9 rounded-lg bg-gray-100" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-8">
        <div className="space-y-4 animate-pulse">
          <section className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="h-4 w-24 rounded bg-gray-100" />
                <div className="mt-2 h-3 w-56 rounded bg-gray-100" />
                <div className="mt-2 h-3 w-44 rounded bg-gray-100" />
              </div>
              <div className="h-6 w-24 rounded-full bg-gray-100" />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {[0, 1].map((item) => (
                <div
                  key={`skeleton-fit-${item}`}
                  className="rounded-xl border border-gray-100 bg-gray-50/70 px-3 py-3"
                >
                  <div className="h-3 w-24 rounded bg-gray-100" />
                  <div className="mt-2 h-3 w-28 rounded bg-gray-100" />
                  <div className="mt-2 h-3 w-24 rounded bg-gray-100" />
                  <div className="mt-2 h-3 w-20 rounded bg-gray-100" />
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="h-4 w-24 rounded bg-gray-100" />
                <div className="mt-2 h-3 w-32 rounded bg-gray-100" />
              </div>
              <div className="h-4 w-20 rounded bg-gray-100" />
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-gray-100" />
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={`skeleton-step-${item}`}
                  className="flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50/70 px-2.5 py-2"
                >
                  <div className="h-6 w-6 rounded-full bg-gray-100" />
                  <div className="h-3 w-24 rounded bg-gray-100" />
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="h-4 w-24 rounded bg-gray-100" />
            <div className="mt-3 space-y-2">
              <div className="h-4 w-full rounded bg-gray-100" />
              <div className="h-4 w-[92%] rounded bg-gray-100" />
            </div>
            <div className="mt-3 space-y-2">
              <div className="h-4 w-[88%] rounded bg-gray-100" />
              <div className="h-4 w-[84%] rounded bg-gray-100" />
            </div>
            <div className="mt-3 rounded-xl border border-gray-100 bg-gray-50/70 px-3 py-3">
              <div className="h-3 w-20 rounded bg-gray-100" />
              <div className="mt-2 h-4 w-full rounded bg-gray-100" />
            </div>
          </section>
        </div>
      </div>

      <div className="border-t border-gray-200 bg-white/95 px-6 py-5 backdrop-blur-sm sm:px-8 animate-pulse">
        <div className="h-11 w-full rounded-lg bg-gray-100" />
        <div className="mt-3 mx-auto h-3 w-48 rounded bg-gray-100" />
      </div>
    </div>
  );
}

/**
 * ForYouBanner — explanatory strip rendered at the top of the For You
 * tab when the user can't yet receive personalised recommendations.
 *
 * The Explore page intentionally still shows recency-fill jobs below
 * this banner (handled by the Tier 3 path in the badgeFiltered logic),
 * so the page never looks empty. The banner exists to set expectations:
 * "you ARE seeing some jobs, here's how to get better ones".
 *
 * Three render states, in priority order:
 *   - Anonymous (no user) → sign-in nudge
 *   - Signed-in, no resume → upload-resume nudge
 *   - Signed-in, resume but parser found no skills → add-skills nudge
 *
 * When skills are present, the parent skips rendering this entirely.
 */
function ForYouBanner({ isAnonymous, hasResume, hasSkills, onSignIn, onUploadResume }) {
  if (isAnonymous) {
    return (
      <div className="mt-4 rounded-xl border border-brand-navy/15 bg-brand-navy/5 px-4 py-3 sm:px-5 sm:py-4 flex items-start gap-3 sm:items-center sm:flex-row flex-col">
        <div className="flex-1">
          <p className="text-sm font-semibold text-gray-900">Sign in to unlock personalised picks</p>
          <p className="text-xs text-gray-600 mt-0.5">We're showing recent roles for now. Sign in and we'll match jobs to your skills, location, and history.</p>
        </div>
        <button
          type="button"
          onClick={onSignIn}
          className="shrink-0 rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-light transition cursor-pointer self-stretch sm:self-auto"
        >
          Sign in
        </button>
      </div>
    );
  }
  if (!hasResume) {
    return (
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:px-5 sm:py-4 flex items-start gap-3 sm:items-center sm:flex-row flex-col">
        <div className="flex-1">
          <p className="text-sm font-semibold text-gray-900">Upload your resume to unlock For You</p>
          <p className="text-xs text-gray-600 mt-0.5">We'll auto-extract your skills and match you to roles. For now we're showing recent roles below.</p>
        </div>
        <button
          type="button"
          onClick={onUploadResume}
          className="shrink-0 rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-light transition cursor-pointer self-stretch sm:self-auto"
        >
          Upload resume
        </button>
      </div>
    );
  }
  if (!hasSkills) {
    return (
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:px-5 sm:py-4 flex items-start gap-3 sm:items-center sm:flex-row flex-col">
        <div className="flex-1">
          <p className="text-sm font-semibold text-gray-900">Add a few skills to your profile</p>
          <p className="text-xs text-gray-600 mt-0.5">We didn't find enough skill signals in your resume. Add a few in Profile and we'll personalise your matches.</p>
        </div>
        <button
          type="button"
          onClick={onUploadResume}
          className="shrink-0 rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-light transition cursor-pointer self-stretch sm:self-auto"
        >
          Edit profile
        </button>
      </div>
    );
  }
  return null;
}

function JobDetailsErrorState({
  message,
  onRetry,
  onClose,
  showCloseButton = false,
}) {
  return (
    <div
      id="role-details-panel"
      className="detail-panel-content-enter flex h-full flex-col bg-white"
      role="alert"
      aria-live="assertive"
    >
      <div className="border-b border-gray-200 bg-white px-6 py-6 sm:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Couldn&apos;t load role details
            </h2>
            <p className="mt-1 text-sm text-gray-500">{message}</p>
          </div>
          {showCloseButton && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
              aria-label="Close role details"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-8">
        <div className="max-w-sm text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-red-100 bg-red-50 text-red-500">
            <AlertCircle className="h-5 w-5" />
          </div>
          <p className="mt-4 text-sm leading-6 text-gray-600">
            We hit a problem while preparing the role details. Please try again.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              className="h-10 rounded-lg bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-navy-light transition-colors cursor-pointer"
            >
              Retry
            </button>
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// PAGE_SIZE_BREAKPOINTS maps viewport → page size so each page renders
// 3 full rows regardless of screen width. Tailwind's sm/lg/2xl are used
// on the cards grid (grid-cols-1 → sm:grid-cols-2 → lg:grid-cols-3 →
// 2xl:grid-cols-4). Widths below match Tailwind defaults.
const PAGE_SIZE_BREAKPOINTS = [
  { minWidth: 1536, size: 12 }, // 2xl: 4 cols × 3 rows
  { minWidth: 1024, size: 9 },  // lg:  3 cols × 3 rows
  { minWidth: 640,  size: 8 },  // sm:  2 cols × 4 rows
  { minWidth: 0,    size: 6 },  // mobile: 1 col × 6 rows
];

function pickPageSizeForWidth(width) {
  for (const bp of PAGE_SIZE_BREAKPOINTS) {
    if (width >= bp.minWidth) return bp.size;
  }
  return PAGE_SIZE_BREAKPOINTS[PAGE_SIZE_BREAKPOINTS.length - 1].size;
}

function useResponsivePageSize() {
  const getInitial = () =>
    typeof window === "undefined" ? 9 : pickPageSizeForWidth(window.innerWidth);
  const [size, setSize] = useState(getInitial);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => {
      const next = pickPageSizeForWidth(window.innerWidth);
      setSize((prev) => (prev === next ? prev : next));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return size;
}

export default function Explore() {
  const { user, login, signup, isLoaded, getToken } = useAppAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState("Best match");
  const [badgeFilter, setBadgeFilter] = useState(() => new Set());
  const [advancedFilters, setAdvancedFilters] = useState({
    types: new Set(),
    levels: new Set(),
  });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [page, setPage] = useState(1);
  // Page size matches the grid's column count × 3 rows so every page
  // looks full regardless of viewport. Tailwind breakpoints used by the
  // cards grid: 1-col mobile / sm(2) / lg(3) / 2xl(4).
  const pageSize = useResponsivePageSize();
  const [isLoading, setIsLoading] = useState(true);
  const [appliedJobIds, setAppliedJobIds] = useState(new Set());
  const [userSkills, setUserSkills] = useState([]);
  // userLocation is the city / region string from the user's profile
  // (e.g. "Bengaluru" or "Bengaluru, India"). Used as a soft signal in
  // the For You filter — a job whose location string contains the
  // user's location is surfaced even without a skill match. Empty
  // string for anonymous users; the For You logic short-circuits the
  // location branch when this is empty.
  const [userLocation, setUserLocation] = useState("");
  // hasResume tracks whether the signed-in user has a parsed resume.
  // Drives the For You banner copy: profile-but-no-resume sees a
  // "Upload your resume" prompt; profile-with-resume but no skills
  // detected sees a different one. Anonymous bypasses both.
  const [hasResume, setHasResume] = useState(false);
  const [apiJobs, setApiJobs] = useState(null); // null = not loaded yet, use mock fallback
  const [apiTotal, setApiTotal] = useState(0);
  const searchTimerRef = useRef(null);
  // Keep pageSize/page aligned so API offset stays stable across
  // responsive breakpoints.
  const prevPageSizeRef = useRef(pageSize);

  // Fetch jobs from API (public, no auth needed)
  useEffect(() => {
    let cancelled = false;
    if (prevPageSizeRef.current !== pageSize) {
      prevPageSizeRef.current = pageSize;
      if (page !== 1) {
        setPage(1);
        return () => {
          cancelled = true;
          if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        };
      }
    }

    setIsLoading(true);

    // Debounce search queries
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    const fetchStartedAt = Date.now();
    const doFetch = async () => {
      try {
        // 'all' = aggregated external jobs + Adzzat's own internal postings.
        // Internal roles (e.g. internships) must be discoverable on Explore —
        // the Careers page only surfaces full-time internal roles, so 'external'
        // here would leave internal internships with no public surface at all.
        const result = await listPublicJobs({
          audience: 'all',
          limit: pageSize,
          offset: (page - 1) * pageSize,
          q: query.trim(),
        });
        if (cancelled) return;
        if (result.jobs?.length > 0) {
          const mapped = result.jobs.map((j) => mapApiJobToCard(j, getCompanyLogo));
          setApiJobs(mapped);
          setApiTotal(result.total);
        } else if (query.trim()) {
          // Search returned no results — show empty state, not mock fallback
          setApiJobs([]);
          setApiTotal(0);
        } else {
          // No API jobs yet — fall back to mock
          setApiJobs(null);
        }
        // Fire job_search_submitted only when the user actually typed
        // a query — page-change fetches without a query are not searches.
        if (query.trim()) {
          track(EVENTS.JOB_SEARCH_SUBMITTED, {
            query_length: query.trim().length,
            total_results: result.total ?? 0,
            ms_to_results: Date.now() - fetchStartedAt,
          });
        }
      } catch {
        // API failed — fall back to mock data
        setApiJobs(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    const delay = query.trim() ? 300 : 0; // debounce only for search
    searchTimerRef.current = setTimeout(doFetch, delay);

    return () => {
      cancelled = true;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [query, page, pageSize]);

  // Track filter changes — skips initial mount with a ref guard so the
  // default empty filter set doesn't fire a spurious "filter applied"
  // event. Records counts (not values) so we don't ship arbitrary
  // user filter strings to analytics.
  const filterTrackRef = useRef(false);
  useEffect(() => {
    if (!filterTrackRef.current) {
      filterTrackRef.current = true;
      return;
    }
    track(EVENTS.JOB_FILTER_APPLIED, {
      badge_filter_count: badgeFilter.size,
      type_filter_count: advancedFilters.types.size,
      level_filter_count: advancedFilters.levels.size,
      priority,
    });
  }, [badgeFilter, advancedFilters, priority]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const token = await getToken();
        const [apps, profile, savedIds] = await Promise.all([
          getMyApplications(token).catch(() => []),
          getProfile(token).catch(() => null),
          getSavedJobIDs(token).catch(() => []),
        ]);
        if (Array.isArray(apps)) {
          const ids = new Set(apps.map((a) => String(a.jobId)));
          setAppliedJobIds(ids);
          saveAppliedIds(ids);
        }
        if (profile?.skills?.length) {
          setUserSkills(profile.skills);
        }
        // Pull a human-readable city/region from the profile's nested
        // location object. Falls back across common shapes (the parser
        // sometimes writes city, sometimes a single label) so the For
        // You filter can match against whatever the user has set.
        const locStr =
          (profile?.location?.city ||
            profile?.location?.label ||
            profile?.location?.name ||
            "")
            .toString()
            .trim();
        if (locStr) setUserLocation(locStr);
        setHasResume(Boolean(profile?.resumeUrl));
        setSavedJobs(new Set(savedIds.map(String)));
      } catch {
        /* ignore — show no applied badges and no match scores */
      }
    })();
  }, [user]);

  const [savedJobs, setSavedJobs] = useState(() => new Set());

  const toggleSaveJob = async (jobId) => {
    if (!user) { login(); return; }
    // Only allow saving real API jobs (numeric IDs), not mock jobs
    if (isNaN(Number(jobId))) return;
    const isSaved = savedJobs.has(String(jobId));
    // Optimistic update
    setSavedJobs((prev) => {
      const next = new Set(prev);
      isSaved ? next.delete(String(jobId)) : next.add(String(jobId));
      return next;
    });
    try {
      const token = await getToken();
      if (isSaved) {
        await unsaveJob(token, jobId);
        track(EVENTS.JOB_UNSAVED, { job_id: jobId });
      } else {
        await saveJob(token, jobId);
        track(EVENTS.JOB_SAVED, { job_id: jobId });
      }
    } catch {
      // Revert on failure
      setSavedJobs((prev) => {
        const next = new Set(prev);
        isSaved ? next.add(String(jobId)) : next.delete(String(jobId));
        return next;
      });
    }
  };

  // Loading is now controlled by the API fetch effect above
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const detailsCacheRef = useRef(new Map());
  const [detailRequestVersion, setDetailRequestVersion] = useState(0);
  const [detailState, setDetailState] = useState({
    status: "idle",
    data: null,
    error: null,
  });

  const extractMaxPay = (pay) => {
    const numericValues = String(pay).match(/\d+/g)?.map(Number) ?? [];

    return numericValues.length > 0 ? Math.max(...numericValues) : 0;
  };

  const extractHiredCount = (hired) => {
    const numericValue = String(hired).match(/\d+/)?.[0];
    return numericValue ? Number(numericValue) : 0;
  };

  // Use API jobs if available; otherwise fall back to MOCK_JOBS with client-side filtering
  const sourceJobs = apiJobs !== null ? apiJobs : MOCK_JOBS;

  const filtered = useMemo(() => {
    // When using API jobs, search is already server-side — no client filtering needed
    const qFiltered = apiJobs !== null
      ? sourceJobs
      : (() => {
          const q = query.trim().toLowerCase();
          return q
            ? MOCK_JOBS.filter(
                (j) =>
                  j.title.toLowerCase().includes(q) ||
                  j.company.toLowerCase().includes(q),
              )
            : MOCK_JOBS;
        })();

    // Badge filter — "Priority" is the "For You" pill and is treated
    // very differently from a literal badge match. The mapApiJobToCard
    // mapper hardcodes every API job's badge to "New", so a string
    // equality on j.badge would always return zero results, breaking
    // the feature. Instead we build a personalised list with a
    // graceful fallback so it's NEVER empty:
    //
    //   Tier 1 — Strong match  (skill overlap ≥ 35%)
    //   Tier 2 — Soft signals  (skill overlap ≥ 15%, OR location match)
    //   Tier 3 — Recency fill  (whatever's left, in catalogue order)
    //
    // For anonymous users / users without a parsed resume, Tiers 1+2
    // produce nothing (no skills to compare) and Tier 3 fills the list
    // with recent jobs. The banner below the filter pills explains
    // what's happening so the result still feels intentional.
    const FOR_YOU_STRONG = 35;
    const FOR_YOU_SOFT = 15;
    const FOR_YOU_MIN_RESULTS = 6;

    const badgeFiltered = (() => {
      if (badgeFilter.size === 0) return qFiltered;

      if (badgeFilter.has("Priority")) {
        const seen = new Set();
        const out = [];

        // Tier 1 — strong skill match
        if (userSkills.length > 0) {
          for (const j of qFiltered) {
            if (
              computeMatchScore(j.requiredSkills, userSkills) >= FOR_YOU_STRONG
            ) {
              if (!seen.has(j.id)) {
                seen.add(j.id);
                out.push(j);
              }
            }
          }
        }

        // Tier 2 — soft skill match OR same-city / same-region location
        // hint. We're intentionally lenient here: an exact city match is
        // strong enough on its own to surface a job, even without skill
        // signal, because location is a hard constraint for many users.
        if (out.length < FOR_YOU_MIN_RESULTS * 2) {
          for (const j of qFiltered) {
            if (seen.has(j.id)) continue;
            const skillSoft =
              userSkills.length > 0 &&
              computeMatchScore(j.requiredSkills, userSkills) >= FOR_YOU_SOFT;
            const locSoft =
              !!userLocation &&
              !!j.location &&
              j.location.toLowerCase().includes(userLocation.toLowerCase());
            if (skillSoft || locSoft) {
              seen.add(j.id);
              out.push(j);
            }
          }
        }

        // Tier 3 — recency fill so the list always has at least
        // FOR_YOU_MIN_RESULTS entries (or the whole catalogue if it's
        // smaller). qFiltered is already in API order which is roughly
        // newest-first.
        if (out.length < FOR_YOU_MIN_RESULTS) {
          for (const j of qFiltered) {
            if (seen.has(j.id)) continue;
            seen.add(j.id);
            out.push(j);
            if (out.length >= FOR_YOU_MIN_RESULTS) break;
          }
        }

        return out;
      }

      // Other badges (just "New" today, since Trending/Featured are
      // hidden). Literal string match — "New" matches every API job by
      // mapper convention, so this is effectively a no-op filter, but
      // we leave the branch wired for when more badges come back.
      return qFiltered.filter((j) => badgeFilter.has(j.badge));
    })();

    const advancedFiltered = badgeFiltered.filter((j) => {
      if (advancedFilters.types.size > 0 && !advancedFilters.types.has(j.type))
        return false;
      if (
        advancedFilters.levels.size > 0 &&
        !advancedFilters.levels.has(j.experienceLevel)
      )
        return false;
      return true;
    });

    // Sorting — when "For You" is active, the progressive ordering
    // produced by badgeFiltered is the right order (strong matches at
    // the top, soft in the middle, recency at the tail). Re-sorting by
    // pay or hired-count would scramble that intent, so we preserve the
    // tier order and only let the user-selected sort apply when For You
    // is OFF.
    if (badgeFilter.has("Priority")) {
      return advancedFiltered;
    }
    if (priority === "Highest pay")
      return [...advancedFiltered].sort(
        (a, b) => extractMaxPay(b.pay) - extractMaxPay(a.pay),
      );
    if (priority === "Most hired")
      return [...advancedFiltered].sort(
        (a, b) => extractHiredCount(b.hired) - extractHiredCount(a.hired),
      );
    if (priority === "Newest") return [...advancedFiltered].reverse();
    // Default: Best match — sort by match score descending
    return [...advancedFiltered].sort(
      (a, b) =>
        computeMatchScore(b.requiredSkills, userSkills) -
        computeMatchScore(a.requiredSkills, userSkills),
    );
  }, [query, priority, badgeFilter, advancedFilters, userSkills, userLocation, apiJobs, sourceJobs]);

  const hasResults = filtered.length > 0;
  const totalPages = apiJobs !== null
    ? Math.max(1, Math.ceil(apiTotal / pageSize))
    : hasResults ? Math.ceil(filtered.length / pageSize) : 1;
  const safePage = hasResults ? Math.min(page, totalPages) : 1;
  // Mobile screens can't fit 7 page buttons + Previous/Next + first/last
  // without wrapping, so collapse the window to 3 below the sm breakpoint.
  const maxVisiblePageButtons = pageSize <= 6 ? 3 : 7;
  const pageWindowStart = Math.max(
    1,
    Math.min(
      safePage - Math.floor(maxVisiblePageButtons / 2),
      totalPages - maxVisiblePageButtons + 1
    )
  );
  const pageWindowEnd = Math.min(totalPages, pageWindowStart + maxVisiblePageButtons - 1);
  const visiblePageNumbers = Array.from(
    { length: Math.max(0, pageWindowEnd - pageWindowStart + 1) },
    (_, i) => pageWindowStart + i
  );

  const visible = apiJobs !== null
    ? filtered // API already returns paginated results
    : hasResults
      ? filtered.slice((safePage - 1) * pageSize, safePage * pageSize)
      : [];
  const desktopSplitOpen = Boolean(selectedJob);

  useEffect(() => {
    const syncDetailPresentation = () => {
      if (!selectedJob) {
        setSheetOpen(false);
        return;
      }

      if (window.innerWidth < 1024) {
        setSheetOpen(true);
      } else {
        setSheetOpen(false);
      }
    };

    syncDetailPresentation();
    window.addEventListener("resize", syncDetailPresentation);
    return () => window.removeEventListener("resize", syncDetailPresentation);
  }, [selectedJob]);

  useEffect(() => {
    if (!selectedJob) return;

    const cachedDetails = detailsCacheRef.current.get(selectedJob.id);
    if (cachedDetails) return;

    let isCancelled = false;

    const timerId = window.setTimeout(() => {
      if (isCancelled) return;

      try {
        const loadedDetails = buildJobDetails(selectedJob);
        detailsCacheRef.current.set(selectedJob.id, loadedDetails);
        setDetailState({
          status: "success",
          data: loadedDetails,
          error: null,
        });
      } catch (error) {
        setDetailState({
          status: "error",
          data: null,
          error:
            error instanceof Error
              ? error.message
              : "Unable to load role details.",
        });
      }
    }, DETAIL_LOAD_DELAY_MS);

    return () => {
      isCancelled = true;
      window.clearTimeout(timerId);
    };
  }, [selectedJob, detailRequestVersion]);

  const openJob = (job) => {
    track(EVENTS.JOB_CARD_CLICKED, {
      job_id: job.id,
      // Position in the visible list — useful to know if users open
      // jobs near the top vs scroll deep before clicking.
      position_in_list: visible.findIndex((j) => j.id === job.id),
      page_num: safePage,
      // Match score from local computation (not LLM fit_summary which
      // is pre-computed BE-side; that lives in the rendered detail view).
      // Cap to avoid sending unbounded numbers.
      match_score: typeof job.matchScore === 'number'
        ? Math.min(Math.max(Math.round(job.matchScore), 0), 100)
        : null,
    });
    const cachedDetails = detailsCacheRef.current.get(job.id);
    setSelectedJob(job);
    setDetailState(
      cachedDetails
        ? {
            status: "success",
            data: cachedDetails,
            error: null,
          }
        : {
            status: "loading",
            data: null,
            error: null,
          },
    );
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSheetOpen(true);
    } else {
      setSheetOpen(false);
    }
  };

  const retryLoadingDetails = () => {
    if (!selectedJob) return;

    detailsCacheRef.current.delete(selectedJob.id);
    setDetailState({
      status: "loading",
      data: null,
      error: null,
    });
    setDetailRequestVersion((version) => version + 1);
  };

  const restoreFocusToJobCard = (jobId) => {
    if (!jobId || typeof window === "undefined") return;

    window.requestAnimationFrame(() => {
      document.querySelector(`[data-job-card-id="${jobId}"]`)?.focus();
    });
  };

  const closeDesktopPanel = () => {
    const previouslySelectedId = selectedJob?.id;
    setSelectedJob(null);
    setSheetOpen(false);
    setDetailState({
      status: "idle",
      data: null,
      error: null,
    });
    restoreFocusToJobCard(previouslySelectedId);
  };

  const renderDetailPanelContent = ({
    onApply,
    onClose,
    showCloseButton = false,
  } = {}) => {
    if (detailState.status === "loading") {
      return (
        <JobDetailsPanelSkeleton
          onClose={onClose}
          showCloseButton={showCloseButton}
        />
      );
    }

    if (detailState.status === "error") {
      return (
        <JobDetailsErrorState
          message={detailState.error ?? "Unable to load role details."}
          onRetry={retryLoadingDetails}
          onClose={onClose}
          showCloseButton={showCloseButton}
        />
      );
    }

    const panelJobId = detailState.data?.id ?? selectedJob?.id;
    const panelIsApplied = panelJobId != null && appliedJobIds.has(panelJobId);

    return (
      <JobDetailsPanel
        key={detailState.data?.id ?? selectedJob?.id ?? "job-details"}
        job={detailState.data}
        onApply={onApply}
        onClose={onClose}
        showCloseButton={showCloseButton}
        isApplied={panelIsApplied}
      />
    );
  };

  const handleApply = () => {
    if (!isLoaded) return;
    const jobId = selectedJob?.id || detailState.data?.id;
    // Belt-and-braces: UI already disables the button for applied jobs, but
    // guard here so a mobile double-tap / race can't push a duplicate apply.
    if (jobId && appliedJobIds.has(jobId)) return;
    if (!user) {
      // Save the job so we can redirect after auth
      if (jobId) sessionStorage.setItem("pending_apply_job", jobId);
      signup();
      return;
    }
    if (jobId) {
      const job = selectedJob || detailState.data;
      navigate(`/apply/${jobId}`, {
        state: {
          jobTitle: job?.title || "",
          company: job?.company || "",
          sourceUrl: job?.sourceUrl || "",
          isInternal: Boolean(job?.isInternal),
        },
      });
    }
  };

  const renderExploreContent = ({ splitView = false } = {}) => (
    <>
      <div className="flex items-start justify-between gap-6 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900">
            Explore opportunities
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Browse roles and apply when it fits your skills.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3">
            <select
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setSelectedJob(null);
                setSheetOpen(false);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-800 hover:border-gray-300 transition-colors"
              aria-label="Sort by"
              title="Based on your profile, skills, and activity"
            >
              <option>Best match</option>
              <option>Highest pay</option>
              <option>Most hired</option>
              <option>Newest</option>
            </select>
          </div>
          <ShimmerButton
            type="button"
            onClick={() => {
              if (!user) login();
              else navigate('/refer');
            }}
            borderRadius="0.5rem"
            background="var(--color-brand-navy)"
            shimmerColor="#ffffff"
            className="explore-refer-button h-10 px-4 py-2 border border-brand-navy text-sm font-semibold transition-all hover:[--bg:var(--color-brand-navy-light)] hover:-translate-y-0.5 hover:shadow-[0_12px_35px_rgba(59,79,128,0.25)]"
          >
            <span className="text-center text-sm leading-none font-semibold tracking-tight whitespace-pre-wrap text-white">
              Refer &amp; earn
            </span>
          </ShimmerButton>
        </div>
      </div>

      <div className="mt-6">
        {/* Search, with "Connect Adzzat to your agent" beside it (below it
            while a job is open beside the list). */}
        <div className={`flex flex-col gap-3 ${splitView ? "" : "lg:flex-row lg:items-center"}`}>
        <div className={`${splitView ? "max-w-md" : "max-w-xl"} relative w-full`}>
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
            <Search className="w-4 h-4" />
          </span>
          {query.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedJob(null);
                setSheetOpen(false);
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <input
            aria-label="Search roles"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedJob(null);
              setSheetOpen(false);
              setPage(1);
            }}
            placeholder="Type to search"
            className="w-full h-11 rounded-lg border border-gray-200 bg-white pl-10 pr-10 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-brand-navy/40 focus:ring-2 focus:ring-brand-navy/10"
          />
        </div>
        <AgentConnect size="sm" className={splitView ? "max-w-md" : "lg:max-w-xl"} />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            key="All"
            type="button"
            role="checkbox"
            aria-checked={badgeFilter.size === 0}
            onClick={() => {
              setBadgeFilter(new Set());
              setSelectedJob(null);
              setSheetOpen(false);
              setPage(1);
            }}
            className={`h-9 rounded-full border px-4 text-sm transition-colors cursor-pointer ${
              badgeFilter.size === 0
                ? "border-brand-navy bg-brand-navy text-white"
                : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            All
          </button>
          {[
            // "For You" personalises by skill match score (see
            // FOR_YOU_MATCH_THRESHOLD in the badgeFiltered useMemo).
            // "New" maps directly to the hardcoded badge mapApiJobToCard
            // emits for every API job — so it always shows everything,
            // which is fine as a "no filter" affordance.
            //
            // "Trending" and "Featured" are intentionally hidden until
            // the BE supplies real signals to back them. The mapper
            // doesn't currently set those badges on any API job, so
            // surfacing the pills would just show empty results — same
            // bug class as the For You issue we just fixed. Re-enable
            // once the BE returns trending/featured flags per job.
            { value: "Priority", label: "For You" },
            { value: "New", label: "New" },
            // { value: "Trending", label: "Trending" },
            // { value: "Featured", label: "Featured" },
          ].map(({ value: opt, label }) => {
            const active = badgeFilter.has(opt);
            return (
              <button
                key={opt}
                type="button"
                role="checkbox"
                aria-checked={active}
                onClick={() => {
                  setBadgeFilter((prev) => {
                    const next = new Set(prev);
                    if (next.has(opt)) {
                      next.delete(opt);
                    } else {
                      next.add(opt);
                    }
                    return next;
                  });
                  setSelectedJob(null);
                  setSheetOpen(false);
                  setPage(1);
                }}
                className={`h-9 rounded-full border px-4 text-sm transition-colors cursor-pointer ${
                  active
                    ? "border-brand-navy bg-brand-navy text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                {label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowAdvancedFilters((prev) => !prev)}
            className={`h-9 rounded-full border px-4 text-sm transition-colors cursor-pointer ${
              advancedFilters.types.size > 0 || advancedFilters.levels.size > 0
                ? "border-brand-navy bg-brand-navy/10 text-brand-navy"
                : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            {showAdvancedFilters ? "Less filters" : "More filters"}
          </button>
        </div>

        {/* Advanced filter drawer */}
        {showAdvancedFilters && (
          <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50/70 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-gray-900">
                Advanced filters
              </h4>
              {(advancedFilters.types.size > 0 ||
                advancedFilters.levels.size > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setAdvancedFilters({ types: new Set(), levels: new Set() });
                    setPage(1);
                  }}
                  className="text-xs text-brand-navy hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Job Type</p>
              <div className="flex flex-wrap gap-3">
                {["Full-time", "Part-time", "Contract"].map((t) => (
                  <label
                    key={t}
                    className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={advancedFilters.types.has(t)}
                      onChange={() => {
                        setAdvancedFilters((prev) => {
                          const next = new Set(prev.types);
                          if (next.has(t)) {
                            next.delete(t);
                          } else {
                            next.add(t);
                          }
                          return { ...prev, types: next };
                        });
                        setPage(1);
                      }}
                      className="rounded border-gray-300 text-brand-navy focus:ring-brand-navy/30"
                    />
                    {t}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">
                Experience Level
              </p>
              <div className="flex flex-wrap gap-3">
                {["Entry", "Mid", "Senior"].map((l) => (
                  <label
                    key={l}
                    className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={advancedFilters.levels.has(l)}
                      onChange={() => {
                        setAdvancedFilters((prev) => {
                          const next = new Set(prev.levels);
                          if (next.has(l)) {
                            next.delete(l);
                          } else {
                            next.add(l);
                          }
                          return { ...prev, levels: next };
                        });
                        setPage(1);
                      }}
                      className="rounded border-gray-300 text-brand-navy focus:ring-brand-navy/30"
                    />
                    {l}
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Active filter summary + result count */}
        {(badgeFilter.size > 0 ||
          query.trim().length > 0 ||
          advancedFilters.types.size > 0 ||
          advancedFilters.levels.size > 0) && (
          <div className="mt-3 space-y-2">
            <p className="text-sm text-gray-500">
              Showing {visible.length} of {apiJobs !== null ? apiTotal : MOCK_JOBS.length} opportunities
            </p>
            {(badgeFilter.size > 0 ||
              advancedFilters.types.size > 0 ||
              advancedFilters.levels.size > 0) && (
              <div className="flex flex-wrap items-center gap-2">
                {[...badgeFilter].map((f) => (
                  <span
                    key={f}
                    className="inline-flex items-center gap-1 rounded-full border border-brand-navy/20 bg-brand-navy/5 px-2.5 py-1 text-xs font-medium text-brand-navy"
                  >
                    {f === "Priority" ? "For You" : f}
                    <button
                      type="button"
                      onClick={() => {
                        setBadgeFilter((prev) => {
                          const next = new Set(prev);
                          next.delete(f);
                          return next;
                        });
                        setPage(1);
                      }}
                      className="ml-0.5 hover:text-brand-navy-light cursor-pointer"
                      aria-label={`Remove ${f} filter`}
                    >
                      &times;
                    </button>
                  </span>
                ))}
                {[...advancedFilters.types].map((f) => (
                  <span
                    key={`type-${f}`}
                    className="inline-flex items-center gap-1 rounded-full border border-brand-navy/20 bg-brand-navy/5 px-2.5 py-1 text-xs font-medium text-brand-navy"
                  >
                    {f}
                    <button
                      type="button"
                      onClick={() => {
                        setAdvancedFilters((prev) => {
                          const next = new Set(prev.types);
                          next.delete(f);
                          return { ...prev, types: next };
                        });
                        setPage(1);
                      }}
                      className="ml-0.5 hover:text-brand-navy-light cursor-pointer"
                      aria-label={`Remove ${f} filter`}
                    >
                      &times;
                    </button>
                  </span>
                ))}
                {[...advancedFilters.levels].map((f) => (
                  <span
                    key={`level-${f}`}
                    className="inline-flex items-center gap-1 rounded-full border border-brand-navy/20 bg-brand-navy/5 px-2.5 py-1 text-xs font-medium text-brand-navy"
                  >
                    {f}
                    <button
                      type="button"
                      onClick={() => {
                        setAdvancedFilters((prev) => {
                          const next = new Set(prev.levels);
                          next.delete(f);
                          return { ...prev, levels: next };
                        });
                        setPage(1);
                      }}
                      className="ml-0.5 hover:text-brand-navy-light cursor-pointer"
                      aria-label={`Remove ${f} filter`}
                    >
                      &times;
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setBadgeFilter(new Set());
                    setAdvancedFilters({ types: new Set(), levels: new Set() });
                    setPage(1);
                  }}
                  className="text-xs text-brand-navy hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* For You contextual banner — shown only when the For You pill is
          active. Three states:
            (a) Anonymous user → "Sign in to personalise". CTA opens the
                login flow; below it we still show the recency-fill list
                so the page never looks broken.
            (b) Signed-in but no resume → "Upload your resume to unlock
                personalised matches". The strongest signal we have for
                personalisation is parsed skills, which only exist after
                a resume is uploaded.
            (c) Signed-in with resume but no skills detected → "Add a
                few skills to your profile". Edge case where the parser
                produced no usable skills (sparse resume, image-only
                PDF, etc.) but the user did upload something.
          When a signed-in user has skills, we show no banner at all —
          the personalised list speaks for itself. */}
      {badgeFilter.has("Priority") && (
        <ForYouBanner
          isAnonymous={!user}
          hasResume={hasResume}
          hasSkills={userSkills.length > 0}
          onSignIn={() => login()}
          onUploadResume={() => navigate('/profile')}
        />
      )}

      <div className="mt-8">
        {isLoading ? (
          <div
            className={`grid grid-cols-1 gap-4 sm:gap-5 ${splitView ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"}`}
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={`skeleton-card-${i}`}
                className="p-4 sm:p-5 rounded-xl bg-white border border-gray-200 flex flex-col justify-between min-h-[186px] animate-pulse"
              >
                <div>
                  <div className="h-5 w-3/4 rounded bg-gray-100 mb-2" />
                  <div className="h-3 w-1/2 rounded bg-gray-100 mb-2" />
                  <div className="h-5 w-2/5 rounded bg-gray-100" />
                </div>
                <div className="flex items-center justify-between mt-4">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-2">
                      <div className="w-5 h-5 rounded-full bg-gray-100" />
                      <div className="w-5 h-5 rounded-full bg-gray-100" />
                      <div className="w-5 h-5 rounded-full bg-gray-100" />
                    </div>
                    <div className="h-3 w-20 rounded bg-gray-100" />
                  </div>
                  <div className="h-4 w-16 rounded bg-gray-100" />
                </div>
              </div>
            ))}
          </div>
        ) : hasResults ? (
          <StaggerGrid
            signature={visible.map((job) => job.id).join(",")}
            className={`grid grid-cols-1 gap-4 sm:gap-5 ${splitView ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"}`}
          >
            {visible.map((job) => (
              <div key={job.id} className="flex">
                <JobCard
                  job={job}
                  onOpen={openJob}
                  isSelected={selectedJob?.id === job.id}
                  isSaved={savedJobs.has(job.id)}
                  onToggleSave={toggleSaveJob}
                  isApplied={appliedJobIds.has(job.id)}
                  matchScore={computeMatchScore(job.requiredSkills, userSkills)}
                />
              </div>
            ))}
          </StaggerGrid>
        ) : (
          <div className="w-full min-h-[340px] flex flex-col items-center justify-center text-center px-4">
            <div className="w-12 h-12 rounded-xl bg-brand-navy/5 border border-brand-navy/10 flex items-center justify-center text-brand-navy">
              <BriefcaseBusiness className="w-5 h-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-gray-900">
              No roles found
            </h3>
            <p className="mt-2 max-w-lg text-sm text-gray-500">
              {query.trim()
                ? `We couldn't find any roles matching “${query.trim()}”. Try a different keyword.`
                : "Roles will appear here shortly."}
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3 items-center justify-center">
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setPriority("Best match");
                    setBadgeFilter(new Set());
                    setSelectedJob(null);
                    setSheetOpen(false);
                    setPage(1);
                  }}
                  className="h-10 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  Clear search
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPriority("Priority");
                  setBadgeFilter(new Set());
                  setSelectedJob(null);
                  setSheetOpen(false);
                  setPage(1);
                }}
                className="h-10 rounded-lg bg-brand-navy text-white px-4 text-sm font-semibold hover:bg-brand-navy-light transition-colors cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          </div>
        )}

        {hasResults && totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedJob(null);
                setSheetOpen(false);
                setPage((p) => Math.max(1, p - 1));
              }}
              disabled={safePage === 1}
              aria-label="Previous page"
              className="h-9 px-2.5 sm:px-3 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="sm:hidden" aria-hidden="true">&lt;</span>
              <span className="hidden sm:inline">&lt; Previous</span>
            </button>
            {pageWindowStart > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedJob(null);
                    setSheetOpen(false);
                    setPage(1);
                  }}
                  className={`h-9 w-9 rounded-lg border text-sm transition-colors ${
                    safePage === 1
                      ? "border-brand-navy bg-brand-navy text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  1
                </button>
                {pageWindowStart > 2 && <span className="px-1 text-gray-500">...</span>}
              </>
            )}
            {visiblePageNumbers.map((n) => (
              <button
                key={`page-${n}`}
                type="button"
                onClick={() => {
                  setSelectedJob(null);
                  setSheetOpen(false);
                  setPage(n);
                }}
                className={`h-9 w-9 rounded-lg border text-sm transition-colors ${
                  n === safePage
                    ? "border-brand-navy bg-brand-navy text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                {n}
              </button>
            ))}
            {pageWindowEnd < totalPages && (
              <>
                {pageWindowEnd < totalPages - 1 && <span className="px-1 text-gray-500">...</span>}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedJob(null);
                    setSheetOpen(false);
                    setPage(totalPages);
                  }}
                  className={`h-9 w-9 rounded-lg border text-sm transition-colors ${
                    safePage === totalPages
                      ? "border-brand-navy bg-brand-navy text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {totalPages}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedJob(null);
                setSheetOpen(false);
                setPage((p) => Math.min(totalPages, p + 1));
              }}
              disabled={safePage === totalPages}
              aria-label="Next page"
              className="h-9 px-2.5 sm:px-3 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="sm:hidden" aria-hidden="true">&gt;</span>
              <span className="hidden sm:inline">Next &gt;</span>
            </button>
          </div>
        )}
      </div>
    </>
  );

  // Build an ItemList JSON-LD over the visible jobs so crawlers
  // understand /explore as a structured catalog rather than just a
  // page of cards. Only emit when we have real BE data — sending an
  // empty list would hurt more than help (ItemList with 0 items
  // signals "this page has no content").
  const exploreItemListJsonLd = (() => {
    if (!Array.isArray(apiJobs) || apiJobs.length === 0) return null;
    const origin = (import.meta.env.VITE_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: apiJobs.slice(0, 25).map((job, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${origin}/jobs/${job.id}`,
        name: job.title,
      })),
    };
  })();

  return (
    <div className="min-h-screen bg-white">
      <SEO
        title="Explore remote AI engineering jobs"
        description="Browse curated remote roles for AI engineers, ML researchers, and data scientists. Filter by stack, level, and pay — apply in minutes through Adzzat."
        canonical="/explore"
        jsonLd={exploreItemListJsonLd ? [exploreItemListJsonLd] : []}
      />
      {/* Main content */}
      <main className="relative">
        {desktopSplitOpen && (
          <div className="hidden lg:grid grid-cols-2 h-screen overflow-hidden">
            <section className="min-w-0 px-6 lg:px-8 xl:px-10 pt-10 pb-16 overflow-y-auto">
              {renderExploreContent({ splitView: true })}
            </section>

            <aside
              className="detail-panel-shell min-w-0 border-l border-gray-200 bg-white h-full overflow-y-auto"
              aria-labelledby={
                detailState.status === "success" && detailState.data
                  ? `role-details-title-${detailState.data.id}`
                  : undefined
              }
              aria-label={
                detailState.status !== "success" ? "Role details" : undefined
              }
              aria-busy={detailState.status === "loading"}
            >
              {renderDetailPanelContent({
                onApply: handleApply,
                onClose: closeDesktopPanel,
                showCloseButton: true,
              })}
            </aside>
          </div>
        )}

        <div className={`${desktopSplitOpen ? "lg:hidden" : ""} pt-10`}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 lg:max-w-7xl xl:max-w-8xl 2xl:max-w-none pb-16">
            {renderExploreContent()}
          </div>
        </div>
      </main>

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          const previouslySelectedId = selectedJob?.id;
          setSheetOpen(open);
          if (
            !open &&
            typeof window !== "undefined" &&
            window.innerWidth < 1024
          ) {
            setSelectedJob(null);
            setDetailState({
              status: "idle",
              data: null,
              error: null,
            });
            restoreFocusToJobCard(previouslySelectedId);
          }
        }}
      >
        <SheetContent
          side="right"
          className="detail-sheet-content p-0 max-w-none sm:max-w-lg"
        >
          {selectedJob && (
            <div className="sr-only">
              <SheetTitle>{selectedJob.title}</SheetTitle>
              <SheetDescription>
                {selectedJob.company} · {selectedJob.location}
              </SheetDescription>
            </div>
          )}
          {renderDetailPanelContent({
            onApply: () => {
              handleApply();
              setSheetOpen(false);
            },
            onClose: () => setSheetOpen(false),
          })}
        </SheetContent>
      </Sheet>
    </div>
  );
}
