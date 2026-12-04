import { useState, useEffect, useMemo } from 'react';
import DashboardHeader from '../components/DashboardHeader';
import ProfileTab from '../tabs/ProfileTab';
import useDashboardData from '../hooks/useDashboardData';
import { useNavigate } from 'react-router';
import {
  MapPinIcon, ClockIcon, EnvelopeIcon, PencilSquareIcon, ShareIcon,
  AcademicCapIcon, BriefcaseIcon, WrenchScrewdriverIcon, LanguageIcon, ShieldCheckIcon,
  FolderIcon, BookOpenIcon, LinkIcon, ArrowTopRightOnSquareIcon, AdjustmentsHorizontalIcon,
  DocumentTextIcon, ArrowUpTrayIcon, CheckIcon, PlusIcon,
} from '@heroicons/react/24/outline';
import EditEducationModal from '../modals/EditEducationModal';
import EditExperienceModal from '../modals/EditExperienceModal';
import EditSkillsModal from '../modals/EditSkillsModal';
import EditLanguagesModal from '../modals/EditLanguagesModal';
import EditCertificationsModal from '../modals/EditCertificationsModal';
import EditPreferencesModal from '../modals/EditPreferencesModal';
import EditProjectsModal from '../modals/EditProjectsModal';
import EditLocationModal from '../modals/EditLocationModal';
import EditPublicationsModal from '../modals/EditPublicationsModal';
import EditWorkAuthModal from '../modals/EditWorkAuthModal';
import EditAvailabilityModal from '../modals/EditAvailabilityModal';
import UploadResumeModal from '../modals/UploadResumeModal';
import { getWorkAuthProfile, getAvailabilityProfile } from '../../../api/adzzat';
import { profileChecklist } from '../../../lib/profileStrength';
import { useToast } from '@/components/ui/toast';

/* Profile is organised into tabs so it reads as a tidy snapshot rather than an
   endless scroll. Names are ours (not the reference) and grouped by intent. */
const PROFILE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'experience', label: 'Experience' },
  { id: 'work', label: 'Work & availability' },
  { id: 'account', label: 'Account' },
];

/* Where each profile-strength checklist item gets fixed. Basic-info items
   live in the Account tab's form; the rest have their own edit modal. */
const CHECKLIST_ACTIONS = {
  'Add education': { modal: 'education' },
  'Add work experience': { modal: 'experience' },
  'Add 3+ skills': { modal: 'skills' },
  'Upload resume': { modal: 'resume' },
};

function strengthLabel(strength) {
  if (strength >= 100) return 'Complete';
  if (strength >= 75) return 'Almost there';
  if (strength >= 40) return 'Good progress';
  return 'Just getting started';
}

export default function ProfilePage() {
  const data = useDashboardData();
  const {
    user, profile, setProfile, editForm, setEditForm, unreadCount, getToken,
    loading, resumeBlobUrl, applications, stats,
  } = data;
  const navigate = useNavigate();
  const toast = useToast();
  const [editModal, setEditModal] = useState(null);
  const [tab, setTab] = useState('overview');

  // Persistent work-auth + availability profiles (used by the read-only cards
  // and to populate the hero's location / timezone / availability).
  const [workAuth, setWorkAuth] = useState(null);
  const [workAuthUpdatedAt, setWorkAuthUpdatedAt] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [availabilityUpdatedAt, setAvailabilityUpdatedAt] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const [waRes, avRes] = await Promise.allSettled([
          getWorkAuthProfile(token),
          getAvailabilityProfile(token),
        ]);
        if (cancelled) return;
        if (waRes.status === 'fulfilled') {
          setWorkAuth(waRes.value?.profile || null);
          setWorkAuthUpdatedAt(waRes.value?.updatedAt || null);
        }
        if (avRes.status === 'fulfilled') {
          setAvailability(avRes.value?.profile || null);
          setAvailabilityUpdatedAt(avRes.value?.updatedAt || null);
        }
      } catch { /* best-effort */ }
    })();
    return () => { cancelled = true; };
  }, [getToken]);

  const name = profile?.displayName || user?.name || 'Your profile';
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const { strength, items: checklist } = useMemo(() => profileChecklist(profile), [profile]);
  const missing = checklist.filter((item) => !item.done);
  const runChecklistAction = (label) => {
    const action = CHECKLIST_ACTIONS[label];
    if (action?.modal) setEditModal(action.modal);
    else setTab('account');
  };

  const locationText = useMemo(() => {
    const loc = profile?.location;
    const parts = [loc?.city, loc?.state, loc?.country].filter(Boolean);
    if (parts.length) return parts.join(', ');
    const wa = [workAuth?.city, workAuth?.state, workAuth?.country].filter(Boolean);
    return wa.length ? wa.join(', ') : null;
  }, [profile?.location, workAuth]);
  const timezone = profile?.location?.timezone || availability?.timezone || null;
  const isAvailable = Boolean(availability?.hoursPerWeek);

  const links = useMemo(() => {
    const out = [];
    if (profile?.linkedinUrl) out.push({ label: 'LinkedIn', href: profile.linkedinUrl });
    if (profile?.githubUrl) out.push({ label: 'GitHub', href: profile.githubUrl });
    (profile?.projects || []).forEach((p) => { if (p.url) out.push({ label: p.name || 'Project', href: p.url }); });
    (profile?.publications || []).forEach((p) => { if (p.url) out.push({ label: p.title || 'Publication', href: p.url }); });
    return out;
  }, [profile]);

  const pref = profile?.preferences;
  const rate = pref?.minSalary ? `${pref.currency ? pref.currency + ' ' : '$'}${pref.minSalary.toLocaleString()}` : null;
  const hasPrefs = pref && (pref.jobTypes?.length || pref.remotePref || pref.minSalary || pref.hoursPerWeek);

  const handleShare = async () => {
    const url = window.location.origin + '/profile';
    try {
      if (navigator.share) await navigator.share({ title: name, url });
      else { await navigator.clipboard.writeText(url); toast.success('Profile link copied'); }
    } catch { /* user cancelled */ }
  };

  return (
    <>
      <DashboardHeader user={user} profile={profile} unreadCount={unreadCount} onNotificationsClick={() => navigate('/notifications')} />
      <div className="p-4 md:p-8 bg-canvas flex-1">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-navy" />
          </div>
        ) : (
          <div className="max-w-5xl mx-auto space-y-6 animate-fade-in-up">
            {/* ── Hero card: identity, quick stats, and the tab bar ── */}
            <div className="rounded-2xl border border-line bg-white shadow-soft">
              <div className="p-5 md:p-7">
                <div className="flex flex-col sm:flex-row sm:items-start gap-5">
                  <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl bg-brand-navy text-white font-display font-semibold text-2xl md:text-3xl flex items-center justify-center shrink-0 overflow-hidden">
                    {user?.picture ? <img src={user.picture} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : initials}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-3 flex-wrap">
                          <h2 className="font-display text-2xl md:text-[1.75rem] leading-tight font-semibold text-ink">{name}</h2>
                          {isAvailable && (
                            <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-match-soft text-match-ink text-xs font-semibold">
                              <span className="w-1.5 h-1.5 rounded-full bg-match" /> Available for work
                            </span>
                          )}
                        </div>
                        {profile?.designation && <div className="text-[15px] text-text-2 mt-1">{profile.designation}</div>}
                        <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3 text-[13px] text-text-2">
                          {locationText && <span className="inline-flex items-center gap-1.5"><MapPinIcon className="w-4 h-4 text-text-3" />{locationText}</span>}
                          {timezone && <span className="inline-flex items-center gap-1.5"><ClockIcon className="w-4 h-4 text-text-3" />{timezone}</span>}
                          {user?.email && <span className="inline-flex items-center gap-1.5 min-w-0"><EnvelopeIcon className="w-4 h-4 text-text-3 shrink-0" /><span className="truncate">{user.email}</span></span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button onClick={handleShare} title="Share profile" aria-label="Share profile" className="w-10 h-10 rounded-xl border border-line-2 bg-white text-ink flex items-center justify-center hover:bg-canvas-2 transition cursor-pointer">
                          <ShareIcon className="w-[18px] h-[18px]" />
                        </button>
                        <button onClick={() => setTab('account')} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-brand-navy text-white text-sm font-semibold hover:bg-brand-navy-light transition cursor-pointer">
                          <PencilSquareIcon className="w-[18px] h-[18px]" /> Edit profile
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick stats — real values only */}
                <dl className="grid grid-cols-2 md:grid-cols-4 gap-px mt-6 rounded-xl overflow-hidden border border-line bg-line">
                  {rate && <QuickStat label="Desired rate" value={rate} />}
                  <QuickStat label="Skills" value={profile?.skills?.length || 0} />
                  <QuickStat label="Experience" value={`${profile?.experienceList?.length || 0}`} suffix={(profile?.experienceList?.length || 0) === 1 ? 'role' : 'roles'} />
                  <QuickStat label="Applications" value={applications?.length || 0} />
                  {!rate && <QuickStat label="Referrals" value={stats?.confirmCount || 0} />}
                </dl>
              </div>

              {/* Tabs sit on the card's bottom edge so they read as part of the profile */}
              <div role="tablist" aria-label="Profile sections" className="flex gap-7 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-5 md:px-7 border-t border-line">
                {PROFILE_TABS.map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={`relative py-3.5 text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                      tab === t.id ? 'text-ink' : 'text-text-3 hover:text-text-2'
                    }`}
                  >
                    {t.label}
                    {tab === t.id && <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-brand-navy rounded-full" />}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Overview ── */}
            {tab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
                <div className="flex flex-col gap-6 min-w-0">
                  <SectionCard title="Skills" icon={<WrenchScrewdriverIcon className="w-5 h-5" />} onEdit={() => setEditModal('skills')}
                    empty={!profile?.skills?.length} emptyText="Add at least 3 skills to get discovered">
                    <div className="flex flex-wrap gap-2">
                      {profile?.skills?.map((skill, i) => (
                        <span key={`skill-${i}`} className="inline-flex px-3 py-1.5 rounded-lg text-sm font-medium bg-navy-tint text-navy-700">{skill}</span>
                      ))}
                    </div>
                    {profile?.skills?.length > 0 && profile.skills.length < 5 && (
                      <p className="text-xs text-warn mt-3">Add {5 - profile.skills.length} more skills to improve visibility</p>
                    )}
                  </SectionCard>

                  <SectionCard title="Languages" icon={<LanguageIcon className="w-5 h-5" />} onEdit={() => setEditModal('languages')}
                    empty={!profile?.languages?.length} emptyText="Add the languages you speak to improve matching">
                    <div className="flex flex-wrap gap-2">
                      {profile?.languages?.map((l, i) => (
                        <span key={`lang-${i}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-navy-tint text-navy-700">
                          {l.name}{l.proficiency && <span className="text-xs opacity-70">· {l.proficiency}</span>}
                        </span>
                      ))}
                    </div>
                  </SectionCard>
                </div>

                <div className="flex flex-col gap-6">
                  {/* Profile strength: the score plus exactly what's left to do */}
                  <section className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-base font-semibold text-ink">Profile strength</h3>
                      <span className="font-display text-xl font-semibold text-ink tabular-nums">{strength}%</span>
                    </div>
                    <div className="mt-3 h-1.5 rounded-full bg-line overflow-hidden" role="progressbar" aria-valuenow={strength} aria-valuemin={0} aria-valuemax={100} aria-label="Profile strength">
                      <div className="h-full rounded-full bg-brand-navy transition-[width] duration-700" style={{ width: `${strength}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-text-2">
                      <span className="font-semibold text-ink">{strengthLabel(strength)}</span>
                      {strength < 100 && ' · finish the basics to rank higher in matches.'}
                    </p>

                    {missing.length > 0 ? (
                      <ul className="mt-4 pt-4 border-t border-line space-y-1">
                        {missing.map((item) => (
                          <li key={item.label}>
                            <button
                              onClick={() => runChecklistAction(item.label)}
                              className="group w-full flex items-center gap-3 -mx-2 px-2 py-2 rounded-lg text-left hover:bg-canvas transition cursor-pointer"
                            >
                              <span className="w-5 h-5 rounded-full border border-line-2 shrink-0" aria-hidden="true" />
                              <span className="flex-1 text-sm text-ink">{item.label}</span>
                              <PlusIcon className="w-4 h-4 text-text-3 group-hover:text-brand-navy transition" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-4 pt-4 border-t border-line flex items-center gap-2 text-sm text-match-ink">
                        <CheckIcon className="w-4 h-4" /> Every section is filled in.
                      </p>
                    )}
                  </section>

                  {/* Resume */}
                  <section className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6">
                    <h3 className="font-display text-base font-semibold text-ink mb-4">Resume</h3>
                    {profile?.resumeUrl ? (
                      <div className="flex items-center gap-3 rounded-xl border border-line p-3">
                        <span className="w-10 h-10 rounded-lg bg-navy-tint text-brand-navy flex items-center justify-center shrink-0"><DocumentTextIcon className="w-5 h-5" /></span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-ink">Resume.pdf</p>
                          <p className="text-xs text-text-3">PDF uploaded</p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          {resumeBlobUrl && (
                            <a href={resumeBlobUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-line-2 text-ink hover:bg-canvas-2 transition" title="View">View</a>
                          )}
                          <button onClick={() => setEditModal('resume')} className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-navy-tint text-navy-700 hover:bg-navy-tint-2 transition cursor-pointer">Replace</button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setEditModal('resume')}
                        className="w-full flex flex-col items-center gap-2 rounded-xl border border-dashed border-line-2 px-4 py-6 text-center hover:border-brand-navy/40 hover:bg-canvas transition cursor-pointer"
                      >
                        <ArrowUpTrayIcon className="w-5 h-5 text-brand-navy" />
                        <span className="text-sm font-semibold text-brand-navy">Upload resume</span>
                        <span className="text-xs text-text-3">Profiles with resumes get 3× more views</span>
                      </button>
                    )}
                  </section>

                  {/* Links (real, derived) */}
                  {links.length > 0 && (
                    <section className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6">
                      <h3 className="font-display text-base font-semibold text-ink mb-3">Links</h3>
                      <div className="space-y-0.5">
                        {links.map((lk, i) => (
                          <a key={`lk-${i}`} href={lk.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 -mx-2 px-2 py-2 rounded-lg text-sm font-medium text-ink hover:bg-canvas transition">
                            <LinkIcon className="w-4 h-4 text-text-3 shrink-0" />
                            <span className="flex-1 truncate">{lk.label}</span>
                            <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5 text-text-3" />
                          </a>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              </div>
            )}

            {/* ── Experience ── */}
            {tab === 'experience' && (
              <div className="flex flex-col gap-6">
                <SectionCard title="Experience" icon={<BriefcaseIcon className="w-5 h-5" />} onEdit={() => setEditModal('experience')}
                  empty={!profile?.experienceList?.length} emptyText="Add work experience to get matched with senior roles">
                  <div className="relative pl-5 border-l-2 border-match/30 space-y-5">
                    {profile?.experienceList?.map((exp, i) => (
                      <div key={`exp-${i}`} className="relative">
                        <span className="absolute -left-[25px] top-1 w-3 h-3 rounded-full ring-4 ring-white" style={{ background: i === 0 ? 'var(--color-match)' : 'var(--color-brand-navy)' }} />
                        <h4 className="font-semibold text-ink">{exp.role}</h4>
                        <p className="text-sm text-brand-navy font-medium mt-0.5">{exp.name}</p>
                        <p className="text-xs text-text-3 mt-0.5">{exp.startDate} — {exp.endDate || 'Present'}</p>
                        {exp.description && <p className="text-sm text-text-2 mt-1.5 leading-relaxed">{exp.description}</p>}
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard title="Education" icon={<AcademicCapIcon className="w-5 h-5" />} onEdit={() => setEditModal('education')}
                  empty={!profile?.educationList?.length} emptyText="Add your education to strengthen your profile">
                  <div className="space-y-4">
                    {profile?.educationList?.map((edu, i) => (
                      <div key={`edu-${i}`} className="flex items-start gap-3">
                        <span className="w-9 h-9 rounded-xl bg-navy-tint text-brand-navy flex items-center justify-center shrink-0"><AcademicCapIcon className="w-[18px] h-[18px]" /></span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <h4 className="font-semibold text-ink">{edu.degree}{edu.major ? ` in ${edu.major}` : ''}</h4>
                            {edu.cgpa && <span className="text-xs font-medium text-brand-navy bg-brand-navy/8 px-2 py-0.5 rounded-full">CGPA {edu.cgpa}</span>}
                          </div>
                          <p className="text-sm text-text-2 font-medium mt-0.5">{edu.college}</p>
                          <p className="text-xs text-text-3 mt-0.5">{edu.startDate} — {edu.graduationDate || 'Present'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard title="Certifications" icon={<ShieldCheckIcon className="w-5 h-5" />} onEdit={() => setEditModal('certifications')}
                  empty={!profile?.certifications?.length} emptyText="Add certifications to strengthen your profile">
                  <ul className="space-y-2">
                    {profile?.certifications?.map((c, i) => (
                      <li key={`cert-${i}`} className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{c.name}</p>
                          <p className="text-xs text-text-3 truncate">{c.issuer}{c.issueDate && <span> · Issued {c.issueDate}</span>}{c.expiryDate && <span> · Expires {c.expiryDate}</span>}</p>
                        </div>
                        {c.credentialUrl && <a href={c.credentialUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-navy hover:underline shrink-0">Verify</a>}
                      </li>
                    ))}
                  </ul>
                </SectionCard>

                <SectionCard title="Projects" icon={<FolderIcon className="w-5 h-5" />} onEdit={() => setEditModal('projects')}
                  empty={!profile?.projects?.length} emptyText="Showcase your side projects, open-source work, or portfolio">
                  <ul className="space-y-3">
                    {profile?.projects?.map((p, i) => (
                      <li key={`proj-${i}`} className="border-l-2 border-brand-navy/20 pl-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-ink">{p.name}</p>
                            {p.description && <p className="text-xs text-text-3 mt-0.5 line-clamp-2">{p.description}</p>}
                            {p.skills?.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {p.skills.map((s, j) => <span key={`ps-${i}-${j}`} className="text-[11px] font-medium bg-navy-tint text-navy-700 px-1.5 py-0.5 rounded">{s}</span>)}
                              </div>
                            )}
                          </div>
                          {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-navy hover:underline shrink-0">View</a>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </SectionCard>

                <SectionCard title="Publications" icon={<BookOpenIcon className="w-5 h-5" />} onEdit={() => setEditModal('publications')}
                  empty={!profile?.publications?.length} emptyText="Add papers, articles, or talks">
                  <ul className="space-y-2">
                    {profile?.publications?.map((p, i) => (
                      <li key={`pub-${i}`} className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{p.title}</p>
                          <p className="text-xs text-text-3 truncate">{p.venue}{p.date && <span> · {p.date}</span>}</p>
                        </div>
                        {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-navy hover:underline shrink-0">Read</a>}
                      </li>
                    ))}
                  </ul>
                </SectionCard>
              </div>
            )}

            {/* ── Work & availability ── */}
            {tab === 'work' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <SectionCard title="Work authorization" icon={<ShieldCheckIcon className="w-5 h-5" />} onEdit={() => setEditModal('workAuth')}
                  empty={!workAuth || !(workAuth.country || workAuth.city || workAuth.dob)}
                  emptyText="Save your address and DOB once — we'll prefill them on every application. You'll still re-sign per role.">
                  {workAuth && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                      {workAuth.dob && <Field label="Date of birth" value={workAuth.dob} />}
                      {(workAuth.city || workAuth.state || workAuth.country) && <Field label="Location" value={[workAuth.city, workAuth.state, workAuth.country].filter(Boolean).join(', ')} />}
                      {workAuth.postalCode && <Field label="Postal code" value={workAuth.postalCode} />}
                      <Field label="Working from a different country" value={workAuth.workFromDifferentCountry ? `Yes — ${workAuth.workFromCountry || 'a different country'}` : 'No'} />
                      {workAuthUpdatedAt && <div className="sm:col-span-2 mt-2 text-xs text-text-3">Last updated {new Date(workAuthUpdatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</div>}
                    </dl>
                  )}
                </SectionCard>

                <SectionCard title="Availability" icon={<ClockIcon className="w-5 h-5" />} onEdit={() => setEditModal('availability')}
                  empty={!availability || !(availability.timezone || availability.hoursPerWeek)}
                  emptyText="Save your typical schedule once — we'll skip the availability step on every application.">
                  {availability && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                      {availability.startAvailability && <Field label="Available to start" value={availability.startAvailability} />}
                      {availability.hoursPerWeek != null && <Field label="Hours per week" value={availability.hoursPerWeek} />}
                      {availability.timezone && <div className="sm:col-span-2"><Field label="Timezone" value={availability.timezone} /></div>}
                      {availabilityUpdatedAt && <div className="sm:col-span-2 mt-2 text-xs text-text-3">Last updated {new Date(availabilityUpdatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</div>}
                    </dl>
                  )}
                </SectionCard>

                <SectionCard title="Location" icon={<MapPinIcon className="w-5 h-5" />} onEdit={() => setEditModal('location')}
                  empty={!profile?.location || !(profile.location.country || profile.location.city || profile.location.timezone)}
                  emptyText="Add your location to see relevant roles">
                  {profile?.location && (
                    <div className="text-sm text-text-2 space-y-1">
                      {(profile.location.city || profile.location.state || profile.location.country) && (
                        <p className="font-medium text-ink">{[profile.location.city, profile.location.state, profile.location.country].filter(Boolean).join(', ')}</p>
                      )}
                      <div className="flex flex-wrap gap-x-3 text-xs text-text-3">
                        {profile.location.postalCode && <span>Postal: {profile.location.postalCode}</span>}
                        {profile.location.timezone && <span>TZ: {profile.location.timezone}</span>}
                      </div>
                    </div>
                  )}
                </SectionCard>

                <SectionCard title="Work preferences" icon={<AdjustmentsHorizontalIcon className="w-5 h-5" />} onEdit={() => setEditModal('preferences')}
                  empty={!hasPrefs} emptyText="Set your job preferences for better matches">
                  {pref && (
                    <div className="space-y-3 text-sm">
                      {pref.jobTypes?.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {pref.jobTypes.map((jt) => <span key={jt} className="px-2 py-1 rounded-md bg-navy-tint text-navy-700 text-xs font-medium">{jt}</span>)}
                        </div>
                      )}
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                        {pref.remotePref && <Field label="Location preference" value={pref.remotePref} />}
                        {pref.minSalary > 0 && <Field label="Minimum rate" value={`${pref.currency || ''} ${pref.minSalary.toLocaleString()}`} />}
                        {pref.hoursPerWeek > 0 && <Field label="Target hours / week" value={pref.hoursPerWeek} />}
                        {pref.willingToRelocate && <Field label="Relocation" value="Open to relocation" />}
                      </dl>
                    </div>
                  )}
                </SectionCard>
              </div>
            )}

            {/* ── Account (basic info editor: real autosave + delete account) ── */}
            {tab === 'account' && (
              <div className="scroll-mt-24">
                <ProfileTab profile={profile} setProfile={setProfile} editForm={editForm} setEditForm={setEditForm} getToken={getToken} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Modals (unchanged wiring) */}
      <EditEducationModal open={editModal === 'education'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} editForm={editForm} getToken={getToken} />
      <EditExperienceModal open={editModal === 'experience'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} editForm={editForm} getToken={getToken} />
      <EditSkillsModal open={editModal === 'skills'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} editForm={editForm} getToken={getToken} />
      <EditLanguagesModal open={editModal === 'languages'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} getToken={getToken} />
      <EditCertificationsModal open={editModal === 'certifications'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} getToken={getToken} />
      <EditPreferencesModal open={editModal === 'preferences'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} getToken={getToken} />
      <EditProjectsModal open={editModal === 'projects'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} getToken={getToken} />
      <EditLocationModal open={editModal === 'location'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} getToken={getToken} />
      <EditPublicationsModal open={editModal === 'publications'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} getToken={getToken} />
      <EditWorkAuthModal open={editModal === 'workAuth'} onClose={() => setEditModal(null)} getToken={getToken}
        onSaved={(p, updatedAt) => { setWorkAuth(p); setWorkAuthUpdatedAt(updatedAt); }} />
      <EditAvailabilityModal open={editModal === 'availability'} onClose={() => setEditModal(null)} getToken={getToken}
        onSaved={(payload, updatedAt) => { setAvailability(payload); setAvailabilityUpdatedAt(updatedAt); }} />
      <UploadResumeModal open={editModal === 'resume'} onClose={() => setEditModal(null)} setProfile={setProfile} getToken={getToken} />
    </>
  );
}

/* ── Sub-components ── */

function QuickStat({ label, value, suffix }) {
  return (
    <div className="bg-canvas px-4 py-3.5 md:px-5">
      <dt className="text-xs text-text-3">{label}</dt>
      <dd className="mt-1 font-display text-xl font-semibold text-ink tabular-nums">
        {value}{suffix && <span className="text-sm font-medium text-text-3 ml-1">{suffix}</span>}
      </dd>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-text-3">{label}</dt>
      <dd className="text-ink font-medium mt-0.5">{value}</dd>
    </div>
  );
}

function SectionCard({ title, icon, onEdit, empty, emptyText, children }) {
  return (
    <section className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="font-display text-base font-semibold text-ink flex items-center gap-2.5">
          <span className="text-text-3">{icon}</span>
          {title}
        </h3>
        {onEdit && !empty && (
          <button onClick={onEdit} className="text-sm font-semibold text-brand-navy hover:bg-navy-tint px-3 py-1.5 -mr-1.5 rounded-lg transition cursor-pointer">Edit</button>
        )}
      </div>
      {empty ? (
        // Compact empty state: say what's missing and offer the one action,
        // instead of a tall blank box.
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-canvas px-4 py-3.5">
          <p className="text-sm text-text-2">{emptyText}</p>
          {onEdit && (
            <button onClick={onEdit} className="inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 h-9 px-3.5 rounded-lg bg-white border border-line-2 text-sm font-semibold text-brand-navy hover:border-brand-navy/40 transition cursor-pointer">
              <PlusIcon className="w-4 h-4" /> Add
            </button>
          )}
        </div>
      ) : children}
    </section>
  );
}
