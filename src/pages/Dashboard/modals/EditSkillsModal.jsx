import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import { usePostHog } from '@posthog/react';
import Combobox from '@/components/ui/combobox';
import { SKILLS_OPTIONS } from '../../../utils/profileForm';
import { dedupeSkillsPreservingOrder, skillExistsElsewhere, hasDuplicateSkills, skillSelectOptionsForRow } from '../../../utils/skills';
import { saveSkills, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

export default function EditSkillsModal({ open, onClose, profile, setProfile, getToken }) {
  const [skills, setSkills] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const posthog = usePostHog();

  useEffect(() => {
    if (!open) return;
    setError(null);
    const s = profile?.skills ?? [];
    const arr = Array.isArray(s) ? [...s] : [];
    while (arr.length < 3) arr.push('');
    setSkills(arr);
  }, [open, profile?.skills]);

  const updateSkill = (i, val) => {
    if (String(val).trim() && skillExistsElsewhere(skills, i, val)) {
      setError('That skill is already in your list.');
      return;
    }
    setError(null);
    setSkills((prev) => prev.map((s, idx) => idx === i ? val : s));
  };

  const removeSkill = (i) => setSkills((prev) => prev.filter((_, idx) => idx !== i));
  const addSkill = () => setSkills((prev) => prev.length >= 15 ? prev : [...prev, '']);

  const filledCount = skills.filter((s) => String(s || '').trim()).length;
  const hasDupes = hasDuplicateSkills(skills);
  const saveDisabled = filledCount < 3 || hasDupes;

  const handleSave = async () => {
    if (hasDupes) { setError('Remove duplicate skills.'); return; }
    const filtered = dedupeSkillsPreservingOrder(skills);
    if (filtered.length < 3) { setError('Add at least 3 distinct skills.'); return; }
    if (filtered.length > 15) { setError('Maximum 15 skills allowed.'); return; }
    setSaving(true);
    setError(null);
    try {
      const token = await getToken();
      // Skills-only endpoint: never re-validates unrelated profile fields
      // (phone, LinkedIn, ...), so a skills edit can't be blocked by them.
      await saveSkills(token, filtered);
      const fresh = await getProfile(token);
      setProfile(fresh);
      posthog?.capture('skills_updated', { skill_count: filtered.length });
      handleClose();
    } catch (err) { setError(getApiErrorMessage(err, 'Could not save your skills. Please try again.')); }
    finally { setSaving(false); }
  };

  const handleClose = () => { setSkills([]); setError(null); onClose(); };

  return (
    <ModalShell title="Edit Skills" open={open} onClose={handleClose} onSave={handleSave} saving={saving} saveDisabled={saveDisabled} error={error}>
      <div className="space-y-4">
        <p className="text-sm text-gray-500">Add between 3 and 15 skills. Each skill can only be added once.</p>

        {skills.map((skill, i) => {
          const rowOptions = skillSelectOptionsForRow(SKILLS_OPTIONS, skills, i);
          return (
            <div key={`eskill-${i}`} className="flex gap-2 items-center">
              <Combobox
                options={rowOptions.filter((s) => s !== 'Other')}
                value={skill || ''}
                onChange={(val) => updateSkill(i, val)}
                placeholder="Search or type skill..."
                allowCustom
                customLabel="Custom"
                className="flex-1 min-w-[200px]"
              />
              <button
                type="button"
                onClick={() => removeSkill(i)}
                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer shrink-0"
                aria-label="Remove skill"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          );
        })}

        {hasDupes && <p className="text-xs text-red-600 font-medium">Fix duplicate skills above before saving.</p>}
        {filledCount > 0 && filledCount < 3 && !hasDupes && (
          <p className="text-xs text-amber-600">Add at least {3 - filledCount} more skill(s) to save.</p>
        )}

        <button
          type="button"
          onClick={addSkill}
          disabled={skills.length >= 15}
          className="text-sm font-semibold text-brand-navy flex items-center gap-1.5 hover:underline disabled:opacity-50 cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          Add skill ({skills.length}/15)
        </button>
      </div>
    </ModalShell>
  );
}
