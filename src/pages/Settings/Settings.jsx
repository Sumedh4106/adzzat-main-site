import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  UserIcon, MapPinIcon, BriefcaseIcon, BellIcon, ShieldExclamationIcon,
} from '@heroicons/react/24/outline';
import DashboardHeader from '../Dashboard/components/DashboardHeader';
import useDashboardData from '../Dashboard/hooks/useDashboardData';
import { useAppAuth } from '../../context/AuthContext';
import {
  updateBasicProfile, saveLocation, savePreferences, updateWhatsappConsent,
  getProfile, deleteAccount,
} from '../../api/adzzat';
import { Toggle, Chip } from '../../components/platform/primitives';
import { useToast } from '@/components/ui/toast';
import ConfirmDialog from '@/components/ui/confirm-dialog';

const SECTIONS = [
  { id: 'account', label: 'Account', icon: UserIcon },
  { id: 'location', label: 'Location', icon: MapPinIcon },
  { id: 'preferences', label: 'Work preferences', icon: BriefcaseIcon },
  { id: 'notifications', label: 'Notifications', icon: BellIcon },
  { id: 'privacy', label: 'Account & privacy', icon: ShieldExclamationIcon },
];

const ENGAGEMENTS = ['Full-time', 'Part-time', 'Contract', 'Internship'];
const INPUT = 'w-full px-3.5 py-2.5 rounded-xl border border-line focus:ring-1 focus:ring-brand-navy focus:border-brand-navy outline-none transition text-sm bg-white';

export default function Settings() {
  const navigate = useNavigate();
  const toast = useToast();
  const { logout } = useAppAuth();
  const { user, profile, setProfile, unreadCount, getToken, loading } = useDashboardData();

  const [active, setActive] = useState('account');
  const [account, setAccount] = useState({ displayName: '', designation: '', phoneNumber: '' });
  const [location, setLocation] = useState({ city: '', state: '', country: '', postalCode: '', timezone: '' });
  const [prefs, setPrefs] = useState({ jobTypes: [], minSalary: '', currency: 'USD', hoursPerWeek: '' });
  const [whatsapp, setWhatsapp] = useState(false);
  const [saving, setSaving] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Hydrate forms from the real profile once it loads.
  useEffect(() => {
    if (!profile) return;
    setAccount({
      displayName: profile.displayName || user?.name || '',
      designation: profile.designation || '',
      phoneNumber: profile.phoneNumber || '',
    });
    setLocation({
      city: profile.location?.city || '',
      state: profile.location?.state || '',
      country: profile.location?.country || '',
      postalCode: profile.location?.postalCode || '',
      timezone: profile.location?.timezone || '',
    });
    setPrefs({
      jobTypes: profile.preferences?.jobTypes || [],
      minSalary: profile.preferences?.minSalary ?? '',
      currency: profile.preferences?.currency || 'USD',
      hoursPerWeek: profile.preferences?.hoursPerWeek ?? '',
    });
    setWhatsapp(Boolean(profile.whatsappConsent));
  }, [profile, user]);

  const refresh = async (token) => {
    try { const fresh = await getProfile(token); setProfile(fresh); } catch { /* keep optimistic */ }
  };

  const saveAccount = async () => {
    setSaving('account');
    try {
      const token = await getToken();
      await updateBasicProfile(token, {
        displayName: account.displayName,
        designation: account.designation,
        phoneNumber: account.phoneNumber,
        // Preserve link fields managed on the Profile page.
        linkedinUrl: profile?.linkedinUrl || '',
        noLinkedin: !!profile?.noLinkedin,
        githubUrl: profile?.githubUrl || '',
      }, profile);
      await refresh(token);
      toast.success('Account updated');
    } catch (e) { toast.error(e.response?.data?.error || 'Could not save account.'); }
    finally { setSaving(null); }
  };

  const saveLoc = async () => {
    setSaving('location');
    try {
      const token = await getToken();
      await saveLocation(token, location);
      await refresh(token);
      toast.success('Location updated');
    } catch (e) { toast.error(e.response?.data?.error || 'Could not save location.'); }
    finally { setSaving(null); }
  };

  const savePrefs = async () => {
    setSaving('preferences');
    try {
      const token = await getToken();
      await savePreferences(token, {
        ...(profile?.preferences || {}),
        jobTypes: prefs.jobTypes,
        minSalary: prefs.minSalary === '' ? undefined : Number(prefs.minSalary),
        currency: prefs.currency,
        hoursPerWeek: prefs.hoursPerWeek === '' ? undefined : Number(prefs.hoursPerWeek),
      });
      await refresh(token);
      toast.success('Preferences updated');
    } catch (e) { toast.error(e.response?.data?.error || 'Could not save preferences.'); }
    finally { setSaving(null); }
  };

  const toggleWhatsapp = async () => {
    const next = !whatsapp;
    setWhatsapp(next);
    try {
      const token = await getToken();
      await updateWhatsappConsent(token, next);
    } catch {
      setWhatsapp(!next);
      toast.error('Could not update notification preference.');
    }
  };

  const toggleEngagement = (t) => setPrefs((p) => ({
    ...p,
    jobTypes: p.jobTypes.includes(t) ? p.jobTypes.filter((x) => x !== t) : [...p.jobTypes, t],
  }));

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const token = await getToken();
      await deleteAccount(token);
      logout();
      navigate('/', { replace: true });
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to delete account. Please try again.');
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const jump = (id) => {
    setActive(id);
    document.getElementById(`set-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 animate-fade-in-up">
            {/* Section nav */}
            <nav className="lg:sticky lg:top-24 h-max flex lg:flex-col gap-1 overflow-x-auto">
              {SECTIONS.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.id}
                    onClick={() => jump(s.id)}
                    className={`inline-flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                      active === s.id ? 'bg-navy-tint text-navy-700' : 'text-text-2 hover:bg-canvas-2 hover:text-ink'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" /> {s.label}
                  </button>
                );
              })}
            </nav>

            {/* Content */}
            <div className="space-y-6 min-w-0">
              {/* Account */}
              <Card id="account" title="Account" desc="Your personal information and how we reach you.">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Full name" value={account.displayName} onChange={(v) => setAccount((a) => ({ ...a, displayName: v }))} />
                  <Field label="Headline" value={account.designation} onChange={(v) => setAccount((a) => ({ ...a, designation: v }))} placeholder="e.g. ML Research Engineer" />
                  <Field label="Phone" value={account.phoneNumber} onChange={(v) => setAccount((a) => ({ ...a, phoneNumber: v }))} placeholder="+91 98765 43210" />
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-text-3 mb-1.5">Email</label>
                    <input className={`${INPUT} opacity-60 cursor-not-allowed`} value={user?.email || ''} readOnly />
                  </div>
                </div>
                <SaveBar onSave={saveAccount} saving={saving === 'account'} />
              </Card>

              {/* Location */}
              <Card id="location" title="Location" desc="Used to show relevant roles and prefill applications.">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="City" value={location.city} onChange={(v) => setLocation((l) => ({ ...l, city: v }))} />
                  <Field label="State / Region" value={location.state} onChange={(v) => setLocation((l) => ({ ...l, state: v }))} />
                  <Field label="Country" value={location.country} onChange={(v) => setLocation((l) => ({ ...l, country: v }))} />
                  <Field label="Postal code" value={location.postalCode} onChange={(v) => setLocation((l) => ({ ...l, postalCode: v }))} />
                  <Field label="Timezone" value={location.timezone} onChange={(v) => setLocation((l) => ({ ...l, timezone: v }))} placeholder="e.g. IST (UTC+5:30)" />
                </div>
                <SaveBar onSave={saveLoc} saving={saving === 'location'} />
              </Card>

              {/* Work preferences */}
              <Card id="preferences" title="Work preferences" desc="Help us match you with the right roles.">
                <Row title="Engagement types" desc="What kind of work you want to see.">
                  <div className="flex flex-wrap gap-2 justify-end max-w-xs">
                    {ENGAGEMENTS.map((t) => (
                      <Chip key={t} active={prefs.jobTypes.includes(t)} onClick={() => toggleEngagement(t)}>{t}</Chip>
                    ))}
                  </div>
                </Row>
                <Row title="Desired minimum rate" desc="Used to filter and rank roles for you.">
                  <div className="flex items-center gap-2">
                    <select value={prefs.currency} onChange={(e) => setPrefs((p) => ({ ...p, currency: e.target.value }))} className={`${INPUT} w-24`}>
                      <option value="USD">USD</option><option value="INR">INR</option><option value="EUR">EUR</option><option value="GBP">GBP</option>
                    </select>
                    <input type="number" value={prefs.minSalary} onChange={(e) => setPrefs((p) => ({ ...p, minSalary: e.target.value }))} className={`${INPUT} w-28`} placeholder="0" />
                  </div>
                </Row>
                <Row title="Target hours per week" desc="Your typical weekly availability." last>
                  <input type="number" value={prefs.hoursPerWeek} onChange={(e) => setPrefs((p) => ({ ...p, hoursPerWeek: e.target.value }))} className={`${INPUT} w-28`} placeholder="e.g. 40" />
                </Row>
                <SaveBar onSave={savePrefs} saving={saving === 'preferences'} />
              </Card>

              {/* Notifications */}
              <Card id="notifications" title="Notifications" desc="Choose how Adzzat keeps you updated.">
                <Row title="WhatsApp updates" desc="Get application and match updates on WhatsApp." last
                  control={<Toggle on={whatsapp} onClick={toggleWhatsapp} />} />
                <p className="text-xs text-text-3 mt-3">More granular email and push controls are coming soon.</p>
              </Card>

              {/* Account & privacy */}
              <Card id="privacy" title="Account & privacy" desc="Manage your data and account.">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-rose-600">Delete account</div>
                    <div className="text-xs text-text-3 mt-0.5">Permanently remove your account and all associated data.</div>
                  </div>
                  <button onClick={() => setConfirmDelete(true)} className="px-4 py-2 rounded-lg bg-rose-50 text-rose-600 text-sm font-bold hover:bg-rose-100 transition cursor-pointer shrink-0">
                    Delete
                  </button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete your account?"
        description="All your profile data, notifications, and referral records will be permanently removed. This cannot be undone."
        confirmLabel="Delete Account"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

/* ── Sub-components ── */

function Card({ id, title, desc, children }) {
  return (
    <section id={`set-${id}`} className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6 scroll-mt-24">
      <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
      {desc && <p className="text-sm text-text-2 mt-1 mb-5">{desc}</p>}
      {children}
    </section>
  );
}

function Field({ label, value, onChange, placeholder, readOnly }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold uppercase tracking-wider text-text-3 mb-1.5">{label}</span>
      <input className={INPUT} value={value} placeholder={placeholder} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value)} />
    </label>
  );
}

function Row({ title, desc, control, children, last }) {
  return (
    <div className={`flex items-center justify-between gap-4 py-4 ${last ? '' : 'border-b border-line'}`}>
      <div className="flex-1 min-w-0 pr-2">
        <div className="text-sm font-semibold text-ink">{title}</div>
        {desc && <div className="text-xs text-text-3 mt-0.5">{desc}</div>}
      </div>
      <div className="shrink-0">{control || children}</div>
    </div>
  );
}

function SaveBar({ onSave, saving }) {
  return (
    <div className="mt-5 flex justify-end">
      <button
        onClick={onSave}
        disabled={saving}
        className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navy-light transition cursor-pointer disabled:opacity-60"
      >
        {saving && <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
        {saving ? 'Saving…' : 'Save changes'}
      </button>
    </div>
  );
}
