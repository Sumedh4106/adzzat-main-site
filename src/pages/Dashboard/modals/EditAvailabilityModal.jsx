import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import Combobox from '@/components/ui/combobox';
import WeeklyScheduleEditor from '../../Apply/components/WeeklyScheduleEditor';
import { getAvailabilityProfile, updateAvailabilityProfile } from '../../../api/adzzat';

const START_OPTIONS = [
    'Immediately',
    'Within 1 week',
    'Within 2 weeks',
    'Within 1 month',
    'Within 2 months',
    'More than 2 months',
];

const TIMEZONE_OPTIONS = (() => {
    try {
        return Intl.supportedValuesOf('timeZone');
    } catch {
        return [
            'Asia/Kolkata', 'America/New_York', 'America/Chicago', 'America/Denver',
            'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Europe/Paris',
            'Asia/Dubai', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Singapore',
            'Australia/Sydney',
        ];
    }
})();

const DEFAULT_WEEKLY_SCHEDULE = {
    sun: { available: false, start: '', end: '' },
    mon: { available: true, start: '09:00', end: '17:00' },
    tue: { available: true, start: '09:00', end: '17:00' },
    wed: { available: true, start: '09:00', end: '17:00' },
    thu: { available: true, start: '09:00', end: '17:00' },
    fri: { available: true, start: '09:00', end: '17:00' },
    sat: { available: false, start: '', end: '' },
};

const DEFAULTS = () => ({
    startAvailability: 'Immediately',
    hoursPerWeek: '40',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    weeklySchedule: Object.fromEntries(
        Object.entries(DEFAULT_WEEKLY_SCHEDULE).map(([k, v]) => [k, { ...v }])
    ),
});

const INPUT =
    'w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition';

/**
 * EditAvailabilityModal — lets users view and update their persistent
 * availability profile (start availability, hours/week, timezone, and
 * weekly schedule) from the Profile page. Mirrors EditWorkAuthModal in
 * structure: hydrates from /api/v1/user/availability on open, falls
 * back to sensible defaults for first-time users, and hands the saved
 * payload back via `onSaved` so the parent SectionCard updates without
 * a re-fetch.
 *
 * Persisting availability here means the Apply flow can render a
 * read-only summary instead of asking the user to re-enter their
 * weekly schedule on every job application.
 */
export default function EditAvailabilityModal({ open, onClose, getToken, onSaved = null }) {
    const [profile, setProfile] = useState(DEFAULTS);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!open) return;
        setError(null);
        let cancelled = false;
        (async () => {
            setLoading(true);
            try {
                const token = await getToken();
                const res = await getAvailabilityProfile(token);
                if (cancelled) return;
                if (res?.profile && typeof res.profile === 'object' && Object.keys(res.profile).length > 0) {
                    const incoming = res.profile;
                    setProfile({
                        startAvailability: incoming.startAvailability || 'Immediately',
                        hoursPerWeek: incoming.hoursPerWeek != null ? String(incoming.hoursPerWeek) : '40',
                        timezone: incoming.timezone || (Intl.DateTimeFormat().resolvedOptions().timeZone || ''),
                        weeklySchedule: incoming.weeklySchedule && typeof incoming.weeklySchedule === 'object'
                            ? { ...DEFAULT_WEEKLY_SCHEDULE, ...incoming.weeklySchedule }
                            : Object.fromEntries(Object.entries(DEFAULT_WEEKLY_SCHEDULE).map(([k, v]) => [k, { ...v }])),
                    });
                } else {
                    setProfile(DEFAULTS());
                }
            } catch {
                if (!cancelled) setError('Couldn\'t load your availability. You can still save below.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [open, getToken]);

    const update = (field, value) => {
        setProfile((prev) => ({ ...prev, [field]: value }));
        setError(null);
    };

    const updateScheduleDay = (day, field, value) => {
        setProfile((prev) => ({
            ...prev,
            weeklySchedule: {
                ...prev.weeklySchedule,
                [day]: { ...prev.weeklySchedule[day], [field]: value },
            },
        }));
    };

    const toggleDay = (day) => {
        setProfile((prev) => {
            const current = prev.weeklySchedule[day];
            const nowAvailable = !current.available;
            return {
                ...prev,
                weeklySchedule: {
                    ...prev.weeklySchedule,
                    [day]: nowAvailable
                        ? { available: true, start: '09:00', end: '17:00' }
                        : { available: false, start: '', end: '' },
                },
            };
        });
    };

    const handleSave = async () => {
        setSaving(true);
        setError(null);
        try {
            const hours = parseInt(profile.hoursPerWeek, 10);
            if (Number.isNaN(hours) || hours < 1 || hours > 168) {
                setError('Hours per week must be between 1 and 168.');
                setSaving(false);
                return;
            }
            const token = await getToken();
            const payload = {
                startAvailability: String(profile.startAvailability || '').trim(),
                hoursPerWeek: hours,
                timezone: String(profile.timezone || '').trim(),
                weeklySchedule: profile.weeklySchedule,
            };
            await updateAvailabilityProfile(token, payload);
            if (onSaved) {
                try {
                    onSaved(payload, new Date().toISOString());
                } catch {
                    // ignore — saved state is authoritative on the BE
                }
            }
            onClose();
        } catch (err) {
            const apiMsg = err?.response?.data?.error;
            setError(apiMsg || 'Couldn\'t save. Please check the fields and try again.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell
            title="Availability"
            open={open}
            onClose={onClose}
            onSave={handleSave}
            saving={saving}
            saveDisabled={saving || loading}
            error={error}
        >
            <div className="space-y-4">
                <p className="text-sm text-gray-500">
                    Set your typical schedule once — we'll use it on every job application instead of asking again. Update here whenever it changes.
                </p>

                {loading ? (
                    <div className="py-6 text-center text-sm text-gray-500">Loading…</div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">
                                    Availability to start <span className="text-red-500">*</span>
                                </label>
                                <Combobox
                                    options={START_OPTIONS}
                                    value={profile.startAvailability}
                                    onChange={(val) => update('startAvailability', val)}
                                    placeholder="Select..."
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">
                                    Hours per week <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    max="168"
                                    value={profile.hoursPerWeek}
                                    onChange={(e) => update('hoursPerWeek', e.target.value)}
                                    className={INPUT}
                                    placeholder="Ex: 40"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1.5">
                                Timezone <span className="text-red-500">*</span>
                            </label>
                            <Combobox
                                options={TIMEZONE_OPTIONS}
                                value={profile.timezone}
                                onChange={(val) => update('timezone', val)}
                                placeholder="Search timezone..."
                                emptyMessage="No timezone found"
                            />
                        </div>

                        <WeeklyScheduleEditor
                            schedule={profile.weeklySchedule}
                            onToggleDay={toggleDay}
                            onUpdateDay={updateScheduleDay}
                        />
                    </>
                )}
            </div>
        </ModalShell>
    );
}
