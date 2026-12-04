import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import { savePreferences, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

const JOB_TYPES = ['FullTime', 'PartTime', 'Contract', 'Internship', 'Freelance', 'Temporary'];
const REMOTE_PREFS = ['', 'Remote', 'Hybrid', 'Onsite', 'NoPreference'];
const CURRENCIES = ['', 'USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'SGD', 'AED', 'JPY'];

const DEFAULTS = {
    jobTypes: [],
    remotePref: '',
    minSalary: 0,
    currency: '',
    willingToRelocate: false,
    hoursPerWeek: 0,
};

export default function EditPreferencesModal({ open, onClose, profile, setProfile, getToken }) {
    const [prefs, setPrefs] = useState(DEFAULTS);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!open) return;
        setError(null);
        setPrefs({ ...DEFAULTS, ...(profile?.preferences || {}) });
    }, [open, profile?.preferences]);

    const update = (field, value) => {
        setPrefs((prev) => ({ ...prev, [field]: value }));
        setError(null);
    };

    const toggleJobType = (jt) => {
        setPrefs((prev) => {
            const has = prev.jobTypes.includes(jt);
            return {
                ...prev,
                jobTypes: has ? prev.jobTypes.filter((x) => x !== jt) : [...prev.jobTypes, jt],
            };
        });
    };

    const handleSave = async () => {
        if (prefs.minSalary < 0) {
            setError('Minimum salary cannot be negative.');
            return;
        }
        if (prefs.hoursPerWeek < 0 || prefs.hoursPerWeek > 168) {
            setError('Hours per week must be between 0 and 168.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const token = await getToken();
            await savePreferences(token, prefs);
            const fresh = await getProfile(token);
            setProfile(fresh);
            onClose();
        } catch (err) {
            setError(getApiErrorMessage(err, 'Failed to save preferences. Please try again.'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell title="Edit Preferences" open={open} onClose={onClose} onSave={handleSave} saving={saving} saveDisabled={saving} error={error}>
            <div className="space-y-5">
                <p className="text-sm text-gray-500">Tell us what you're looking for. The more specific, the better the matches.</p>

                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Job types</label>
                    <div className="flex flex-wrap gap-2">
                        {JOB_TYPES.map((jt) => {
                            const active = prefs.jobTypes.includes(jt);
                            return (
                                <button
                                    key={jt}
                                    type="button"
                                    onClick={() => toggleJobType(jt)}
                                    aria-pressed={active}
                                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition cursor-pointer ${active
                                        ? 'bg-brand-navy text-white border-brand-navy'
                                        : 'bg-white text-gray-700 border-gray-200 hover:border-brand-navy/40'
                                        }`}
                                >
                                    {jt}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Work location preference</label>
                    <select
                        value={prefs.remotePref}
                        onChange={(e) => update('remotePref', e.target.value)}
                        className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                    >
                        {REMOTE_PREFS.map((rp) => <option key={rp || 'none'} value={rp}>{rp || 'No preference'}</option>)}
                    </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Minimum salary (annual)</label>
                        <input
                            type="number"
                            min="0"
                            value={prefs.minSalary}
                            onChange={(e) => update('minSalary', Math.max(0, Number(e.target.value) || 0))}
                            placeholder="0 (no minimum)"
                            className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Currency</label>
                        <select
                            value={prefs.currency}
                            onChange={(e) => update('currency', e.target.value)}
                            className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                        >
                            {CURRENCIES.map((c) => <option key={c || 'none'} value={c}>{c || '—'}</option>)}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Hours per week (target)</label>
                    <input
                        type="number"
                        min="0"
                        max="168"
                        value={prefs.hoursPerWeek}
                        onChange={(e) => update('hoursPerWeek', Math.min(168, Math.max(0, Number(e.target.value) || 0)))}
                        className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                    />
                </div>

                <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                        type="checkbox"
                        checked={prefs.willingToRelocate}
                        onChange={(e) => update('willingToRelocate', e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
                    />
                    <span className="text-sm text-gray-700">I'm willing to relocate for the right opportunity</span>
                </label>
            </div>
        </ModalShell>
    );
}
