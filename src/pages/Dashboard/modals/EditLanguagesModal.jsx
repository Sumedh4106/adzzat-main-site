import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import { saveLanguages, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

const PROFICIENCIES = ['Elementary', 'Limited', 'Professional', 'Fluent', 'Native'];
const MAX_LANGUAGES = 25;

function normalize(list) {
    if (!Array.isArray(list)) return [];
    return list
        .map((l) => ({
            name: String(l?.name ?? '').slice(0, 80).trim(),
            proficiency: PROFICIENCIES.includes(l?.proficiency) ? l.proficiency : 'Professional',
        }))
        .filter((l) => l.name.length > 0);
}

export default function EditLanguagesModal({ open, onClose, profile, setProfile, getToken }) {
    const [rows, setRows] = useState([{ name: '', proficiency: 'Professional' }]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!open) return;
        setError(null);
        const existing = Array.isArray(profile?.languages) ? profile.languages : [];
        setRows(existing.length > 0
            ? existing.map((l) => ({ name: l.name || '', proficiency: l.proficiency || 'Professional' }))
            : [{ name: '', proficiency: 'Professional' }]
        );
    }, [open, profile?.languages]);

    const updateRow = (i, field, value) => {
        setRows((prev) => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
        setError(null);
    };

    const addRow = () => {
        setRows((prev) => prev.length >= MAX_LANGUAGES ? prev : [...prev, { name: '', proficiency: 'Professional' }]);
    };

    const removeRow = (i) => setRows((prev) => prev.filter((_, idx) => idx !== i));

    const handleSave = async () => {
        const cleaned = normalize(rows);
        // Detect duplicates (case-insensitive)
        const lower = cleaned.map((l) => l.name.toLowerCase());
        if (new Set(lower).size !== lower.length) {
            setError('Remove duplicate languages.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const token = await getToken();
            await saveLanguages(token, cleaned);
            const fresh = await getProfile(token);
            setProfile(fresh);
            onClose();
        } catch (err) {
            setError(getApiErrorMessage(err, 'Failed to save languages. Please try again.'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell title="Edit Languages" open={open} onClose={onClose} onSave={handleSave} saving={saving} saveDisabled={saving} error={error}>
            <div className="space-y-4">
                <p className="text-sm text-gray-500">Add the languages you speak and your proficiency level. This helps us match you with roles that need your language skills.</p>

                {rows.map((row, i) => (
                    <div key={`lang-${i}`} className="flex gap-2 items-center">
                        <input
                            type="text"
                            value={row.name}
                            onChange={(e) => updateRow(i, 'name', e.target.value.slice(0, 80))}
                            placeholder="Language (e.g. English, Hindi)"
                            aria-label={`Language ${i + 1}`}
                            className="flex-1 min-w-0 text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400"
                        />
                        <select
                            value={row.proficiency}
                            onChange={(e) => updateRow(i, 'proficiency', e.target.value)}
                            aria-label={`Proficiency for language ${i + 1}`}
                            className="text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                        >
                            {PROFICIENCIES.map((p) => <option key={p} value={p}>{p}</option>)}
                        </select>
                        <button
                            type="button"
                            onClick={() => removeRow(i)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer shrink-0"
                            aria-label={`Remove language ${i + 1}`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>
                ))}

                <button
                    type="button"
                    onClick={addRow}
                    disabled={rows.length >= MAX_LANGUAGES}
                    className="text-sm font-semibold text-brand-navy flex items-center gap-1.5 hover:underline disabled:opacity-50 cursor-pointer"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                    Add language ({rows.length}/{MAX_LANGUAGES})
                </button>
            </div>
        </ModalShell>
    );
}
