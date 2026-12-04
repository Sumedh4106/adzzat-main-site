import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import { getWorkAuthProfile, updateWorkAuthProfile } from '../../../api/adzzat';
import { track } from '../../../lib/analytics';
import { EVENTS } from '../../../lib/analytics-events';

const DEFAULTS = {
    dob: '',
    country: '',
    state: '',
    city: '',
    postalCode: '',
    workFromDifferentCountry: false,
    workFromCountry: '',
    legalAuthConfirmed: false,
    agreeToRemain: false,
};

const INPUT =
    'w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition';

/**
 * EditWorkAuthModal — lets users view and update their persistent
 * work-authorisation profile from the Profile page. Includes the
 * one-time legal acknowledgments (legalAuthConfirmed + agreeToRemain)
 * the user makes on profile creation; both are required-true on save
 * (the BE validator enforces this — see store/work_auth_validation.go).
 * Signature is intentionally NOT here — it's the only per-application
 * compliance field and is collected fresh on every Apply submission.
 *
 * Hydrates from /api/v1/user/work-auth on open so admin-side or
 * backfill changes are visible immediately. Falls back to empty
 * defaults for first-time users — same modal handles both cases.
 */
export default function EditWorkAuthModal({ open, onClose, getToken, onSaved = null }) {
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
                const res = await getWorkAuthProfile(token);
                if (cancelled) return;
                if (res?.profile && typeof res.profile === 'object') {
                    setProfile({ ...DEFAULTS, ...res.profile });
                } else {
                    setProfile(DEFAULTS);
                }
            } catch {
                if (!cancelled) setError('Couldn\'t load your profile. You can still save new details below.');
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

    const handleSave = async () => {
        // Client-side guard mirrors the BE validator — the BE will reject
        // the save if either ack is false, but failing fast here gives a
        // clearer message than the generic 400.
        if (!profile.legalAuthConfirmed || !profile.agreeToRemain) {
            setError('Please confirm both legal acknowledgments to save your profile.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const token = await getToken();
            const payload = {
                dob: String(profile.dob || '').trim(),
                country: String(profile.country || '').slice(0, 100).trim(),
                state: String(profile.state || '').slice(0, 100).trim(),
                city: String(profile.city || '').slice(0, 100).trim(),
                postalCode: String(profile.postalCode || '').slice(0, 20).trim(),
                workFromDifferentCountry: !!profile.workFromDifferentCountry,
                workFromCountry: profile.workFromDifferentCountry
                    ? String(profile.workFromCountry || '').slice(0, 100).trim()
                    : '',
                legalAuthConfirmed: !!profile.legalAuthConfirmed,
                agreeToRemain: !!profile.agreeToRemain,
            };
            await updateWorkAuthProfile(token, payload);
            // Track edits so we can spot churn (e.g. users frequently
            // changing country = candidate for a future "moved
            // recently?" UX). Only the boolean fields + a flag for
            // workFromDifferentCountry change — never the city/state
            // strings, which would be PII.
            track(EVENTS.WORK_AUTH_PROFILE_EDITED, {
                work_from_different_country: !!payload.workFromDifferentCountry,
            });
            // Hand the saved payload back so the caller (Profile page)
            // can update its read-only summary without a re-fetch round
            // trip. Pair with `updatedAt = now` since the BE bumped it.
            if (onSaved) {
                try {
                    onSaved(payload, new Date().toISOString());
                } catch {
                    // ignore — saved state is authoritative on the BE
                }
            }
            onClose();
        } catch (err) {
            // BE validator messages are user-friendly — surface them
            // verbatim. Fall back to a generic message for network errors.
            const apiMsg = err?.response?.data?.error;
            setError(apiMsg || 'Couldn\'t save. Please check the fields and try again.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell
            title="Work authorization"
            open={open}
            onClose={onClose}
            onSave={handleSave}
            saving={saving}
            saveDisabled={saving || loading}
            error={error}
        >
            <div className="space-y-4">
                <p className="text-sm text-gray-500">
                    These details prefill on your job applications so you don't have to re-enter them. Your digital signature is the only field collected fresh on each Apply submission.
                </p>

                {loading ? (
                    <div className="py-6 text-center text-sm text-gray-500">Loading…</div>
                ) : (
                    <>
                        <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1.5">Date of birth (YYYY-MM-DD) <span className="text-red-500">*</span></label>
                            <input
                                type="date"
                                value={profile.dob}
                                onChange={(e) => update('dob', e.target.value)}
                                max={new Date().toISOString().split('T')[0]}
                                className={INPUT}
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">Country <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    value={profile.country}
                                    onChange={(e) => update('country', e.target.value)}
                                    placeholder="e.g. India"
                                    className={INPUT}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">State / Province <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    value={profile.state}
                                    onChange={(e) => update('state', e.target.value)}
                                    placeholder="e.g. Karnataka"
                                    className={INPUT}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">City <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    value={profile.city}
                                    onChange={(e) => update('city', e.target.value)}
                                    placeholder="e.g. Bengaluru"
                                    className={INPUT}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">Postal code <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    value={profile.postalCode}
                                    onChange={(e) => update('postalCode', e.target.value)}
                                    placeholder="e.g. 560001"
                                    className={INPUT}
                                />
                            </div>
                        </div>

                        <label className="flex items-start gap-3 cursor-pointer select-none mt-2">
                            <input
                                type="checkbox"
                                checked={!!profile.workFromDifferentCountry}
                                onChange={(e) => update('workFromDifferentCountry', e.target.checked)}
                                className="w-4 h-4 mt-0.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
                            />
                            <span className="text-sm text-gray-700">
                                I will be physically working from a different country than my country of residence.
                            </span>
                        </label>

                        {profile.workFromDifferentCountry && (
                            <div className="ml-7">
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">Which country will you be working from? <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    value={profile.workFromCountry}
                                    onChange={(e) => update('workFromCountry', e.target.value)}
                                    placeholder="e.g. Singapore"
                                    className={INPUT}
                                />
                            </div>
                        )}

                        {/* One-time legal acknowledgments — saved on the
                            profile so the user only ticks them once. The
                            BE validator requires both true on every save. */}
                        <div className="border-t border-gray-100 pt-4 mt-4 space-y-3">
                            <p className="text-xs font-medium uppercase tracking-[0.12em] text-gray-400">Legal acknowledgments</p>
                            <label className="flex items-start gap-3 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={!!profile.legalAuthConfirmed}
                                    onChange={(e) => update('legalAuthConfirmed', e.target.checked)}
                                    className="w-4 h-4 mt-0.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
                                />
                                <span className="text-sm text-gray-700">
                                    I confirm I am legally authorized to work from{' '}
                                    {profile.country || 'my country of residence'}, and I have all necessary visas, permits, or legal rights to do so. <span className="text-red-500">*</span>
                                </span>
                            </label>
                            <label className="flex items-start gap-3 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={!!profile.agreeToRemain}
                                    onChange={(e) => update('agreeToRemain', e.target.checked)}
                                    className="w-4 h-4 mt-0.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
                                />
                                <span className="text-sm text-gray-700">
                                    I agree to remain working from{' '}
                                    {profile.country || 'my country of residence'} and to notify Adzzat in writing prior to any change of work location. <span className="text-red-500">*</span>
                                </span>
                            </label>
                        </div>
                    </>
                )}
            </div>
        </ModalShell>
    );
}
