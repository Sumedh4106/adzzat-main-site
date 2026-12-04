import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import { savePublications, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

const MAX_PUBLICATIONS = 25;
const YEAR_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function isSafeUrl(url) {
    if (!url) return true;
    const lo = url.toLowerCase();
    return lo.startsWith('http://') || lo.startsWith('https://');
}

function normalize(rows) {
    return rows
        .map((p) => ({
            title: String(p.title || '').slice(0, 300).trim(),
            venue: String(p.venue || '').slice(0, 200).trim(),
            date: String(p.date || '').trim(),
            url: String(p.url || '').slice(0, 500).trim(),
        }))
        .filter((p) => p.title.length > 0);
}

export default function EditPublicationsModal({ open, onClose, profile, setProfile, getToken }) {
    const emptyRow = { title: '', venue: '', date: '', url: '' };
    const [rows, setRows] = useState([emptyRow]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!open) return;
        setError(null);
        const existing = Array.isArray(profile?.publications) ? profile.publications : [];
        setRows(existing.length > 0
            ? existing.map((p) => ({ ...emptyRow, ...p }))
            : [emptyRow]
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, profile?.publications]);

    const updateRow = (i, field, value) => {
        setRows((prev) => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
        setError(null);
    };
    const addRow = () => setRows((prev) => prev.length >= MAX_PUBLICATIONS ? prev : [...prev, { ...emptyRow }]);
    const removeRow = (i) => setRows((prev) => prev.filter((_, idx) => idx !== i));

    const handleSave = async () => {
        const cleaned = normalize(rows);
        for (const p of cleaned) {
            if (p.date && !YEAR_MONTH_RE.test(p.date)) {
                setError('Date must be YYYY-MM.');
                return;
            }
            if (!isSafeUrl(p.url)) {
                setError('URL must start with http:// or https://.');
                return;
            }
        }
        setSaving(true);
        setError(null);
        try {
            const token = await getToken();
            await savePublications(token, cleaned);
            const fresh = await getProfile(token);
            setProfile(fresh);
            onClose();
        } catch (err) {
            setError(getApiErrorMessage(err, 'Failed to save publications. Please try again.'));
        } finally {
            setSaving(false);
        }
    };

    const INPUT = 'w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition';

    return (
        <ModalShell title="Edit Publications" open={open} onClose={onClose} onSave={handleSave} saving={saving} saveDisabled={saving} error={error}>
            <div className="space-y-4">
                <p className="text-sm text-gray-500">Papers, articles, books, or talks you've published.</p>

                {rows.map((row, i) => (
                    <div key={`pub-${i}`} className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3 relative">
                        <button
                            type="button"
                            onClick={() => removeRow(i)}
                            className="absolute top-2 right-2 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                            aria-label={`Remove publication ${i + 1}`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>

                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Title</label>
                                <input type="text" value={row.title} onChange={(e) => updateRow(i, 'title', e.target.value)} placeholder="e.g. A Novel Approach to…" className={INPUT} />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-600 mb-1">Venue</label>
                                    <input type="text" value={row.venue} onChange={(e) => updateRow(i, 'venue', e.target.value)} placeholder="e.g. Nature, ACM, Medium" className={INPUT} />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-600 mb-1">Date</label>
                                    <input type="month" value={row.date} onChange={(e) => updateRow(i, 'date', e.target.value)} className={INPUT} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">URL (optional)</label>
                                <input type="url" value={row.url} onChange={(e) => updateRow(i, 'url', e.target.value)} placeholder="https://..." className={INPUT} />
                            </div>
                        </div>
                    </div>
                ))}

                <button
                    type="button"
                    onClick={addRow}
                    disabled={rows.length >= MAX_PUBLICATIONS}
                    className="text-sm font-semibold text-brand-navy flex items-center gap-1.5 hover:underline disabled:opacity-50 cursor-pointer"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                    Add publication ({rows.length}/{MAX_PUBLICATIONS})
                </button>
            </div>
        </ModalShell>
    );
}
