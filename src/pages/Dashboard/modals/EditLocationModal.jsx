import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import { saveLocation, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

const DEFAULTS = { country: '', state: '', city: '', postalCode: '', timezone: '' };

export default function EditLocationModal({ open, onClose, profile, setProfile, getToken }) {
    const [loc, setLoc] = useState(DEFAULTS);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!open) return;
        setError(null);
        setLoc({ ...DEFAULTS, ...(profile?.location || {}) });
    }, [open, profile?.location]);

    const update = (field, value) => {
        setLoc((prev) => ({ ...prev, [field]: value }));
        setError(null);
    };

    const detectTimezone = () => {
        try {
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
            if (tz) update('timezone', tz);
        } catch {
            // ignore — browser doesn't support Intl
        }
    };

    const handleSave = async () => {
        setSaving(true);
        setError(null);
        try {
            const token = await getToken();
            const cleaned = {
                country: String(loc.country || '').slice(0, 100).trim(),
                state: String(loc.state || '').slice(0, 100).trim(),
                city: String(loc.city || '').slice(0, 100).trim(),
                postalCode: String(loc.postalCode || '').slice(0, 20).trim(),
                timezone: String(loc.timezone || '').slice(0, 80).trim(),
            };
            await saveLocation(token, cleaned);
            const fresh = await getProfile(token);
            setProfile(fresh);
            onClose();
        } catch (err) {
            setError(getApiErrorMessage(err, 'Failed to save location. Please try again.'));
        } finally {
            setSaving(false);
        }
    };

    const INPUT = 'w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition';

    return (
        <ModalShell title="Edit Location" open={open} onClose={onClose} onSave={handleSave} saving={saving} saveDisabled={saving} error={error}>
            <div className="space-y-4">
                <p className="text-sm text-gray-500">Your canonical location helps us surface roles that fit your time zone and country.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Country</label>
                        <input type="text" value={loc.country} onChange={(e) => update('country', e.target.value)} placeholder="e.g. India" className={INPUT} />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">State / Province</label>
                        <input type="text" value={loc.state} onChange={(e) => update('state', e.target.value)} placeholder="e.g. Maharashtra" className={INPUT} />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">City</label>
                        <input type="text" value={loc.city} onChange={(e) => update('city', e.target.value)} placeholder="e.g. Mumbai" className={INPUT} />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Postal / ZIP code</label>
                        <input type="text" value={loc.postalCode} onChange={(e) => update('postalCode', e.target.value)} placeholder="e.g. 400001" className={INPUT} />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Timezone</label>
                        <div className="flex gap-2">
                            <input type="text" value={loc.timezone} onChange={(e) => update('timezone', e.target.value)} placeholder="e.g. Asia/Kolkata" className={INPUT} />
                            <button
                                type="button"
                                onClick={detectTimezone}
                                className="shrink-0 px-3 py-2 text-xs font-semibold text-brand-navy border border-brand-navy/20 rounded-lg hover:bg-brand-navy/5 transition cursor-pointer"
                            >
                                Detect
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </ModalShell>
    );
}
