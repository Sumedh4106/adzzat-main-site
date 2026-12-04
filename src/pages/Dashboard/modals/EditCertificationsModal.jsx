import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import { saveCertifications, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

const MAX_CERTIFICATIONS = 25;
const YEAR_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function isSafeUrl(url) {
    if (!url) return true;
    const lo = url.toLowerCase();
    return lo.startsWith('http://') || lo.startsWith('https://');
}

function normalize(list) {
    return list
        .map((c) => ({
            name: String(c.name || '').slice(0, 150).trim(),
            issuer: String(c.issuer || '').slice(0, 150).trim(),
            issueDate: String(c.issueDate || '').trim(),
            expiryDate: String(c.expiryDate || '').trim(),
            credentialUrl: String(c.credentialUrl || '').slice(0, 500).trim(),
        }))
        .filter((c) => c.name.length > 0);
}

export default function EditCertificationsModal({ open, onClose, profile, setProfile, getToken }) {
    const emptyRow = { name: '', issuer: '', issueDate: '', expiryDate: '', credentialUrl: '' };
    const [rows, setRows] = useState([emptyRow]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!open) return;
        setError(null);
        const existing = Array.isArray(profile?.certifications) ? profile.certifications : [];
        setRows(existing.length > 0
            ? existing.map((c) => ({ ...emptyRow, ...c }))
            : [emptyRow]
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, profile?.certifications]);

    const updateRow = (i, field, value) => {
        setRows((prev) => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
        setError(null);
    };
    const addRow = () => setRows((prev) => prev.length >= MAX_CERTIFICATIONS ? prev : [...prev, { ...emptyRow }]);
    const removeRow = (i) => setRows((prev) => prev.filter((_, idx) => idx !== i));

    const handleSave = async () => {
        const cleaned = normalize(rows);
        for (const c of cleaned) {
            if (c.issueDate && !YEAR_MONTH_RE.test(c.issueDate)) {
                setError('Issue date must be in YYYY-MM format.');
                return;
            }
            if (c.expiryDate && !YEAR_MONTH_RE.test(c.expiryDate)) {
                setError('Expiry date must be in YYYY-MM format.');
                return;
            }
            if (!isSafeUrl(c.credentialUrl)) {
                setError('Credential URL must start with http:// or https://.');
                return;
            }
        }
        setSaving(true);
        setError(null);
        try {
            const token = await getToken();
            await saveCertifications(token, cleaned);
            const fresh = await getProfile(token);
            setProfile(fresh);
            onClose();
        } catch (err) {
            setError(getApiErrorMessage(err, 'Failed to save certifications. Please try again.'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell title="Edit Certifications" open={open} onClose={onClose} onSave={handleSave} saving={saving} saveDisabled={saving} error={error}>
            <div className="space-y-4">
                <p className="text-sm text-gray-500">Add any certifications or licenses you hold. Include a credential URL when possible — it strengthens verification.</p>

                {rows.map((row, i) => (
                    <div key={`cert-${i}`} className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3 relative">
                        <button
                            type="button"
                            onClick={() => removeRow(i)}
                            className="absolute top-2 right-2 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                            aria-label={`Remove certification ${i + 1}`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Name</label>
                                <input
                                    type="text"
                                    value={row.name}
                                    onChange={(e) => updateRow(i, 'name', e.target.value)}
                                    placeholder="e.g. AWS Solutions Architect"
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Issuer</label>
                                <input
                                    type="text"
                                    value={row.issuer}
                                    onChange={(e) => updateRow(i, 'issuer', e.target.value)}
                                    placeholder="e.g. Amazon Web Services"
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Issue date</label>
                                <input
                                    type="month"
                                    value={row.issueDate}
                                    onChange={(e) => updateRow(i, 'issueDate', e.target.value)}
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Expiry date (optional)</label>
                                <input
                                    type="month"
                                    value={row.expiryDate}
                                    onChange={(e) => updateRow(i, 'expiryDate', e.target.value)}
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-medium text-gray-600 mb-1">Credential URL (optional)</label>
                                <input
                                    type="url"
                                    value={row.credentialUrl}
                                    onChange={(e) => updateRow(i, 'credentialUrl', e.target.value)}
                                    placeholder="https://..."
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                                />
                            </div>
                        </div>
                    </div>
                ))}

                <button
                    type="button"
                    onClick={addRow}
                    disabled={rows.length >= MAX_CERTIFICATIONS}
                    className="text-sm font-semibold text-brand-navy flex items-center gap-1.5 hover:underline disabled:opacity-50 cursor-pointer"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                    Add certification ({rows.length}/{MAX_CERTIFICATIONS})
                </button>
            </div>
        </ModalShell>
    );
}
