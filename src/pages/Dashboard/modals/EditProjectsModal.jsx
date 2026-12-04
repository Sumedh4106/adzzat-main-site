import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import { saveProjects, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

const MAX_PROJECTS = 25;
const MAX_SKILLS_PER_PROJECT = 15;

function isSafeUrl(url) {
    if (!url) return true;
    const lo = url.toLowerCase();
    return lo.startsWith('http://') || lo.startsWith('https://');
}

function toSkillsArray(text) {
    return text
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
        .slice(0, MAX_SKILLS_PER_PROJECT);
}

function normalize(rows) {
    return rows
        .map((p) => ({
            name: String(p.name || '').slice(0, 150).trim(),
            description: String(p.description || '').slice(0, 1000).trim(),
            url: String(p.url || '').slice(0, 500).trim(),
            skills: Array.isArray(p.skills)
                ? p.skills.map((s) => String(s).slice(0, 60).trim()).filter(Boolean)
                : toSkillsArray(String(p.skills || '')),
        }))
        .filter((p) => p.name.length > 0);
}

export default function EditProjectsModal({ open, onClose, profile, setProfile, getToken }) {
    const emptyRow = { name: '', description: '', url: '', skillsText: '' };
    const [rows, setRows] = useState([emptyRow]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!open) return;
        setError(null);
        const existing = Array.isArray(profile?.projects) ? profile.projects : [];
        setRows(existing.length > 0
            ? existing.map((p) => ({
                name: p.name || '',
                description: p.description || '',
                url: p.url || '',
                skillsText: Array.isArray(p.skills) ? p.skills.join(', ') : '',
            }))
            : [emptyRow]
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, profile?.projects]);

    const updateRow = (i, field, value) => {
        setRows((prev) => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
        setError(null);
    };
    const addRow = () => setRows((prev) => prev.length >= MAX_PROJECTS ? prev : [...prev, { ...emptyRow }]);
    const removeRow = (i) => setRows((prev) => prev.filter((_, idx) => idx !== i));

    const handleSave = async () => {
        for (const r of rows) {
            if (r.url && !isSafeUrl(r.url)) {
                setError('Project URL must start with http:// or https://.');
                return;
            }
        }
        const cleaned = normalize(rows.map((r) => ({ ...r, skills: toSkillsArray(r.skillsText) })));
        setSaving(true);
        setError(null);
        try {
            const token = await getToken();
            await saveProjects(token, cleaned);
            const fresh = await getProfile(token);
            setProfile(fresh);
            onClose();
        } catch (err) {
            setError(getApiErrorMessage(err, 'Failed to save projects. Please try again.'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell title="Edit Projects" open={open} onClose={onClose} onSave={handleSave} saving={saving} saveDisabled={saving} error={error}>
            <div className="space-y-4">
                <p className="text-sm text-gray-500">Showcase side projects, open-source contributions, or portfolio work. Add skills that were central to each project.</p>

                {rows.map((row, i) => (
                    <div key={`proj-${i}`} className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3 relative">
                        <button
                            type="button"
                            onClick={() => removeRow(i)}
                            className="absolute top-2 right-2 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                            aria-label={`Remove project ${i + 1}`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Project name</label>
                                <input
                                    type="text"
                                    value={row.name}
                                    onChange={(e) => updateRow(i, 'name', e.target.value)}
                                    placeholder="e.g. Portfolio Website"
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">URL (optional)</label>
                                <input
                                    type="url"
                                    value={row.url}
                                    onChange={(e) => updateRow(i, 'url', e.target.value)}
                                    placeholder="https://..."
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
                                <textarea
                                    value={row.description}
                                    onChange={(e) => updateRow(i, 'description', e.target.value.slice(0, 1000))}
                                    rows={2}
                                    placeholder="What did you build? What was your role?"
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition resize-none"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-medium text-gray-600 mb-1">Skills used (comma-separated, max {MAX_SKILLS_PER_PROJECT})</label>
                                <input
                                    type="text"
                                    value={row.skillsText}
                                    onChange={(e) => updateRow(i, 'skillsText', e.target.value)}
                                    placeholder="React, TypeScript, AWS"
                                    className="w-full text-sm p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                                />
                            </div>
                        </div>
                    </div>
                ))}

                <button
                    type="button"
                    onClick={addRow}
                    disabled={rows.length >= MAX_PROJECTS}
                    className="text-sm font-semibold text-brand-navy flex items-center gap-1.5 hover:underline disabled:opacity-50 cursor-pointer"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                    Add project ({rows.length}/{MAX_PROJECTS})
                </button>
            </div>
        </ModalShell>
    );
}
