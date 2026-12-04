import { useNavigate } from 'react-router';
import { useState, useMemo, useEffect, useRef } from 'react';
import {
  PaperAirplaneIcon,
  BookmarkIcon,
  CheckBadgeIcon,
  UsersIcon,
  ArrowRightIcon,
  MagnifyingGlassIcon,
  CheckIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import ApplicationCard from '../components/ApplicationCard';
import { getSavedJobs, getSavedJobIDs, unsaveJob } from '../../../api/adzzat';
import { listPublicJobs } from '../../../api/jobs';
import { recommendJobs, jobSkills, matchScore } from '../../../lib/match';
import { profileChecklist } from '../../../lib/profileStrength';
import { formatJobPay } from '../../../lib/platformFormat';
import { getCompanyLogo } from '../../../lib/companyLogos';
import { Panel, MatchRing, CompanyMark } from '../../../components/platform/primitives';

const TABS = [
  { id: 'applications', label: 'Applications' },
  { id: 'saved', label: 'Saved' },
];

const PAST_STATUSES = new Set(['rejected', 'withdrawn', 'offered']);

/* Checklist items that have an edit modal on the dashboard itself; the rest
   (basic info, headline, phone, LinkedIn) are fixed on the profile page. */
const CHECKLIST_MODALS = {
  'Add education': 'education',
  'Add work experience': 'experience',
  'Add 3+ skills': 'skills',
  'Upload resume': 'resume',
};

function strengthLabel(strength) {
  if (strength >= 100) return 'Complete';
  if (strength >= 75) return 'Almost there';
  if (strength >= 40) return 'Good progress';
  return 'Just getting started';
}

export default function OverviewTab({
  user,
  profile,
  stats,
  applications,
  onOpenModal,
  getToken,
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('applications');
  const [showPast, setShowPast] = useState(false);
  // Dashboard keeps each list to a top-3 preview with a "See all" expander, so
  // the overview stays compact for power users with many apps/saved roles.
  const [showAllApps, setShowAllApps] = useState(false);
  const [showAllSaved, setShowAllSaved] = useState(false);
  const [savedJobs, setSavedJobs] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedCount, setSavedCount] = useState(null);
  const [publicJobs, setPublicJobs] = useState([]);
  const listRef = useRef(null);

  const firstName = (profile?.displayName || user?.name || 'there').split(' ')[0];
  const userSkills = useMemo(() => profile?.skills || [], [profile?.skills]);

  // Saved-job count + a pool of public jobs for "Recommended for you".
  // Both are real reads; recommendation is derived from real skill overlap.
  useEffect(() => {
    if (!getToken) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const [ids, jobsRes] = await Promise.all([
          getSavedJobIDs(token).catch(() => []),
          listPublicJobs({ limit: 24, audience: 'external' }).catch(() => ({ jobs: [] })),
        ]);
        if (cancelled) return;
        setSavedCount(Array.isArray(ids) ? ids.length : 0);
        setPublicJobs(jobsRes.jobs || []);
      } catch {
        if (!cancelled) { setSavedCount(0); setPublicJobs([]); }
      }
    })();
    return () => { cancelled = true; };
  }, [getToken]);

  // Load full saved-job objects only when the Saved tab is opened.
  useEffect(() => {
    if (activeTab !== 'saved' || !getToken) return;
    let cancelled = false;
    setSavedLoading(true);
    (async () => {
      try {
        const token = await getToken();
        const jobs = await getSavedJobs(token);
        if (!cancelled) setSavedJobs(jobs);
      } catch {
        if (!cancelled) setSavedJobs([]);
      } finally {
        if (!cancelled) setSavedLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, getToken]);

  const removeSavedJob = async (jobId) => {
    setSavedJobs((prev) => prev.filter((j) => String(j.id) !== String(jobId)));
    setSavedCount((c) => (c == null ? c : Math.max(0, c - 1)));
    try {
      const token = await getToken();
      await unsaveJob(token, jobId);
    } catch {
      try {
        const token = await getToken();
        const jobs = await getSavedJobs(token);
        setSavedJobs(jobs);
      } catch { /* ignore */ }
    }
  };

  const { activeApps, pastApps } = useMemo(() => {
    const apps = applications || [];
    return {
      activeApps: apps.filter((a) => !PAST_STATUSES.has(a.status)),
      pastApps: apps.filter((a) => PAST_STATUSES.has(a.status)),
    };
  }, [applications]);

  const recommended = useMemo(
    () => recommendJobs(publicJobs, userSkills, 5),
    [publicJobs, userSkills]
  );
  const strongMatchCount = useMemo(
    () => publicJobs.filter((j) => matchScore(jobSkills(j), userSkills).score >= 50).length,
    [publicJobs, userSkills]
  );

  const { items: checklist, strength } = useMemo(() => profileChecklist(profile), [profile]);
  const missing = checklist.filter((t) => !t.done);
  const runChecklistAction = (label) => {
    const modal = CHECKLIST_MODALS[label];
    if (modal) onOpenModal(modal);
    else navigate('/profile');
  };
  // Stat cells double as shortcuts: open the matching list and bring it into view.
  const showList = (tabId) => {
    setActiveTab(tabId);
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Welcome hero */}
      <div data-tour="welcome" className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-semibold text-ink tracking-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-text-2 mt-1">
            {activeApps.length > 0
              ? `You have ${applications.length} application${applications.length !== 1 ? 's' : ''} in progress.`
              : 'Find expert work matched to your skills.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/explore')}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-brand-navy text-white text-sm font-bold shadow-soft-lg hover:bg-brand-navy-light transition cursor-pointer"
        >
          <MagnifyingGlassIcon className="w-[18px] h-[18px]" />
          Explore roles
        </button>
      </div>

      {/* Stats — every value is real; each cell is a shortcut */}
      <div data-tour="profile-stats" className="grid grid-cols-2 lg:grid-cols-4 gap-px rounded-2xl overflow-hidden border border-line bg-line shadow-soft">
        <StatCell icon={<PaperAirplaneIcon className="w-4 h-4" />} label="Applications" value={applications?.length || 0}
          note={activeApps.length > 0 ? `${activeApps.length} active` : 'None active'} onClick={() => showList('applications')} />
        <StatCell icon={<BookmarkIcon className="w-4 h-4" />} label="Saved roles" value={savedCount ?? '—'}
          onClick={() => showList('saved')} />
        <StatCell icon={<CheckBadgeIcon className="w-4 h-4" />} label="Strong matches" value={strongMatchCount}
          note="Based on your skills" onClick={() => navigate('/explore')} />
        <StatCell icon={<UsersIcon className="w-4 h-4" />} label="Referrals" value={stats?.confirmCount || 0}
          note="Confirmed joins" onClick={() => navigate('/refer')} />
      </div>

      {/* Two-column body */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        {/* Left column */}
        <div className="flex flex-col gap-6 min-w-0">
          {/* Applications / Saved — tabs live in the panel header */}
          <section ref={listRef} className="scroll-mt-24 rounded-2xl border border-line bg-white shadow-soft">
            <div className="flex items-center justify-between gap-4 px-5 md:px-6 border-b border-line">
              <nav className="flex gap-6" aria-label="Dashboard tabs">
                {TABS.map((tab) => {
                  const count = tab.id === 'applications' ? activeApps.length : savedCount || 0;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative py-4 text-sm font-semibold transition cursor-pointer ${
                        activeTab === tab.id ? 'text-ink' : 'text-text-3 hover:text-text-2'
                      }`}
                    >
                      {tab.label}
                      {count > 0 && (
                        <span className={`ml-1.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${activeTab === tab.id ? 'text-brand-navy bg-navy-tint' : 'text-text-3 bg-canvas-2'}`}>
                          {count}
                        </span>
                      )}
                      {activeTab === tab.id && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-navy rounded-full" />
                      )}
                    </button>
                  );
                })}
              </nav>
              <button onClick={() => navigate('/explore')} className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-brand-navy hover:text-brand-navy-light transition cursor-pointer shrink-0">
                Browse roles <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-5 md:p-6">
            {activeTab === 'applications' && (
              <div>
                {activeApps.length > 0 ? (
                  <>
                    <div className="space-y-3">
                      {(showAllApps ? activeApps : activeApps.slice(0, 5)).map((app) => {
                        const enriched = { ...app, jobTitle: app.jobTitle || '', company: app.company || '' };
                        return <ApplicationCard key={app.id || app.jobId} application={enriched} />;
                      })}
                    </div>
                    {activeApps.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setShowAllApps((v) => !v)}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-navy hover:text-brand-navy-light transition cursor-pointer"
                      >
                        {showAllApps ? 'Show fewer' : `See all ${activeApps.length}`}
                        <ArrowRightIcon className={`w-3.5 h-3.5 transition-transform ${showAllApps ? '-rotate-90' : ''}`} />
                      </button>
                    )}
                  </>
                ) : (
                  <EmptyState
                    title="No active applications"
                    description="Browse open roles and find your next opportunity."
                    actionLabel="Explore roles"
                    onAction={() => navigate('/explore')}
                  />
                )}

                {pastApps.length > 0 && (
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => setShowPast(!showPast)}
                      className="flex items-center gap-2 text-sm font-semibold text-text-3 hover:text-text-2 transition cursor-pointer"
                    >
                      <ArrowRightIcon className={`w-4 h-4 transition-transform ${showPast ? 'rotate-90' : ''}`} />
                      Past applications ({pastApps.length})
                    </button>
                    {showPast && (
                      <div className="mt-3 space-y-3">
                        {pastApps.map((app) => {
                          const enriched = { ...app, jobTitle: app.jobTitle || '', company: app.company || '' };
                          return <ApplicationCard key={app.id || app.jobId} application={enriched} />;
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'saved' && (
              savedLoading ? (
                <div className="flex justify-center py-16">
                  <div className="w-6 h-6 border-2 border-brand-navy/30 border-t-brand-navy rounded-full animate-spin" />
                </div>
              ) : savedJobs.length === 0 ? (
                <EmptyState
                  title="No saved roles"
                  description="Save roles you're interested in to review later."
                  actionLabel="Browse roles"
                  onAction={() => navigate('/explore')}
                />
              ) : (
                <>
                <div className="space-y-3">
                  {(showAllSaved ? savedJobs : savedJobs.slice(0, 5)).map((job) => {
                    const openJob = () => navigate(`/jobs/${job.id}`);
                    return (
                    <div
                      key={job.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`View ${job.title || 'job'}`}
                      onClick={openJob}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openJob(); } }}
                      className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-line hover:border-line-2 hover:shadow-soft-lg transition bg-white cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <CompanyMark name={job.company} logoUrl={job.companyRef?.logoUrl || job.logoUrl || job.logo_url || getCompanyLogo(job.company)} size={40} radius={11} />
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-ink truncate">{job.title}</h4>
                          <p className="text-xs text-text-3 mt-0.5">{job.company} · {job.location || 'Remote'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); navigate(`/apply/${job.id}`, { state: { jobTitle: job.title, company: job.company } }); }}
                          className="px-3 py-1.5 text-xs font-bold rounded-lg bg-brand-navy text-white hover:bg-brand-navy-light transition cursor-pointer"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); removeSavedJob(job.id); }}
                          title="Remove from saved"
                          className="p-1.5 rounded-lg text-text-3 hover:text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                  })}
                </div>
                {savedJobs.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllSaved((v) => !v)}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-navy hover:text-brand-navy-light transition cursor-pointer"
                  >
                    {showAllSaved ? 'Show fewer' : `See all ${savedJobs.length}`}
                    <ArrowRightIcon className={`w-3.5 h-3.5 transition-transform ${showAllSaved ? '-rotate-90' : ''}`} />
                  </button>
                )}
                </>
              )
            )}
            </div>
          </section>

          {/* Recommended for you — real public jobs ranked by skill overlap */}
          {recommended.length > 0 && (
            <Panel
              title="Recommended for you"
              action={
                <button onClick={() => navigate('/explore')} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-navy hover:text-brand-navy-light transition cursor-pointer">
                  See all <ArrowRightIcon className="w-3.5 h-3.5" />
                </button>
              }
            >
              <div className="grid gap-2.5">
                {recommended.map(({ job, score }) => {
                  const pay = formatJobPay(job);
                  return (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => navigate(`/jobs/${job.id}`)}
                      className="flex items-center gap-3 p-3 rounded-2xl border border-line hover:border-line-2 hover:shadow-soft transition text-left cursor-pointer"
                    >
                      <CompanyMark name={job.company} logoUrl={job.companyRef?.logoUrl || job.logoUrl || job.logo_url || getCompanyLogo(job.company)} size={40} radius={11} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-ink truncate">{job.title}</div>
                        <div className="text-xs text-text-3 mt-0.5 truncate">
                          {job.company}{job.location ? ` · ${String(job.location).split('·')[0].trim()}` : ''}
                        </div>
                      </div>
                      {pay && <div className="font-display text-sm font-semibold text-ink shrink-0 hidden sm:block">{pay}</div>}
                      <MatchRing score={score} size={40} stroke={4} label={false} />
                    </button>
                  );
                })}
              </div>
            </Panel>
          )}
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-6">
          {/* Next steps: one profile score and only what's still missing */}
          <section
            data-tour={missing.length > 0 ? 'task-cards' : undefined}
            className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-base font-semibold text-ink">
                {missing.length > 0 ? 'Next steps' : 'Profile strength'}
              </h3>
              <span className="font-display text-xl font-semibold text-ink tabular-nums">{strength}%</span>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-line overflow-hidden" role="progressbar" aria-valuenow={strength} aria-valuemin={0} aria-valuemax={100} aria-label="Profile strength">
              <div className="h-full rounded-full bg-brand-navy transition-[width] duration-700" style={{ width: `${strength}%` }} />
            </div>
            <p className="mt-2 text-xs text-text-2">
              <span className="font-semibold text-ink">{strengthLabel(strength)}</span>
              {strength < 100 && ' · complete your profile to rank higher in role matches.'}
            </p>

            {missing.length > 0 ? (
              <ul className="mt-4 pt-4 border-t border-line space-y-1">
                {missing.map((t) => (
                  <li key={t.label}>
                    <button
                      type="button"
                      onClick={() => runChecklistAction(t.label)}
                      className="group w-full flex items-center gap-3 -mx-2 px-2 py-2 rounded-lg text-left hover:bg-canvas transition cursor-pointer"
                    >
                      <span className="w-5 h-5 rounded-full border border-line-2 shrink-0" aria-hidden="true" />
                      <span className="flex-1 text-sm text-ink">{t.label}</span>
                      <PlusIcon className="w-4 h-4 text-text-3 group-hover:text-brand-navy transition" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 pt-4 border-t border-line flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm text-match-ink">
                  <CheckIcon className="w-4 h-4" /> Every section is filled in.
                </span>
                <button onClick={() => navigate('/profile')} className="text-sm font-semibold text-brand-navy hover:text-brand-navy-light transition cursor-pointer">
                  View profile
                </button>
              </div>
            )}
          </section>

          {/* Refer & earn */}
          <section className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6">
            <div className="flex items-center gap-3 mb-3">
              <span className="w-9 h-9 rounded-xl bg-navy-tint text-brand-navy flex items-center justify-center shrink-0">
                <UsersIcon className="w-[18px] h-[18px]" />
              </span>
              <h3 className="font-display text-base font-semibold text-ink">Refer & earn</h3>
            </div>
            <p className="text-sm text-text-2 leading-relaxed">
              Invite an expert to Adzzat and track their progress as they join and get hired.
            </p>
            <button
              onClick={() => navigate('/refer')}
              className="w-full mt-4 h-10 rounded-xl bg-brand-navy text-white text-sm font-semibold hover:bg-brand-navy-light transition cursor-pointer"
            >
              Get your referral link
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ── Sub-components ── */

function StatCell({ icon, label, value, note, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-start justify-start bg-white p-4 md:p-5 text-left hover:bg-canvas transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-navy/30"
    >
      <span className="flex items-center gap-2 text-xs font-medium text-text-2">
        <span className="text-text-3 group-hover:text-brand-navy transition">{icon}</span>
        {label}
      </span>
      <span className="block mt-2 font-display text-2xl md:text-[1.75rem] font-semibold text-ink tabular-nums leading-none">{value}</span>
      {note && <span className="block mt-1.5 text-xs text-text-3">{note}</span>}
    </button>
  );
}

function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="w-12 h-12 rounded-2xl bg-navy-tint text-brand-navy flex items-center justify-center mb-4">
        <PaperAirplaneIcon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-ink mb-1">{title}</h3>
      <p className="text-sm text-text-2 mb-5 max-w-xs">{description}</p>
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="px-5 py-2.5 text-sm font-semibold text-ink bg-white border border-line-2 rounded-xl hover:bg-canvas-2 transition cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
