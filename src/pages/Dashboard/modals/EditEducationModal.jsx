import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import MonthPicker from '@/components/ui/month-picker';
import { validateEducationCgpa, normalizeEducationForApi, normalizeExperienceForApi, buildDashboardProfileUpdatePayload } from '../../../utils/profileForm';
import { updateProfile, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

const INPUT = 'w-full text-sm p-2.5 border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy';

export default function EditEducationModal({ open, onClose, profile, setProfile, editForm, getToken }) {
  const [entries, setEntries] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEntries(
      profile?.educationList?.length
        ? profile.educationList.map((e) => ({ ...e }))
        : [{ college: '', degree: '', major: '', cgpa: '', startDate: '', graduationDate: '', currentlyStudying: false }]
    );
  }, [open, profile?.educationList]);

  const update = (i, field, val) => setEntries((prev) => prev.map((e, idx) => idx === i ? { ...e, [field]: val } : e));
  const add = () => setEntries((prev) => [...prev, { college: '', degree: '', major: '', cgpa: '', startDate: '', graduationDate: '', currentlyStudying: false }]);
  const remove = (i) => setEntries((prev) => prev.filter((_, idx) => idx !== i));

  const handleSave = async () => {
    if (entries.length === 0) { setError('At least one education entry is required.'); return; }
    for (const edu of entries) {
      const cgpaErr = validateEducationCgpa(edu.cgpa);
      if (cgpaErr) { setError(cgpaErr); return; }
      if (!edu.college || !edu.degree || !edu.major || !edu.startDate || (!edu.currentlyStudying && !edu.graduationDate)) {
        setError('Please fill all required fields.'); return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      const token = await getToken();
      await updateProfile(token, buildDashboardProfileUpdatePayload(editForm, profile, {
        educationList: normalizeEducationForApi(entries),
        experienceList: normalizeExperienceForApi(profile?.experienceList || []),
      }));
      const fresh = await getProfile(token);
      setProfile(fresh);
      setEntries([]);
      onClose();
    } catch (err) { setError(getApiErrorMessage(err, 'Failed to save. Please try again.')); }
    finally { setSaving(false); }
  };

  const handleClose = () => { setEntries([]); setError(null); onClose(); };

  return (
    <ModalShell title="Edit Education" open={open} onClose={handleClose} onSave={handleSave} saving={saving} error={error}>
      <div className="space-y-6">
        {entries.map((edu, i) => (
          <div key={`edit-edu-${i}`} className="p-5 border border-gray-200 rounded-xl relative">
            {entries.length > 1 && (
              <button onClick={() => remove(i)} className="absolute top-4 right-4 text-gray-400 hover:text-red-500 cursor-pointer transition">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Degree *</label><input type="text" value={edu.degree} onChange={(e) => update(i, 'degree', e.target.value)} className={INPUT} placeholder="e.g. B.Tech" /></div>
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Field of Study *</label><input type="text" value={edu.major} onChange={(e) => update(i, 'major', e.target.value)} className={INPUT} placeholder="e.g. Computer Science" /></div>
              <div className="col-span-2"><label className="block text-xs font-bold text-gray-700 mb-1">University *</label><input type="text" value={edu.college} onChange={(e) => update(i, 'college', e.target.value)} className={INPUT} placeholder="e.g. IIT Delhi" /></div>
              <div><label className="block text-xs font-bold text-gray-700 mb-1">CGPA * (0-10)</label><input type="text" value={edu.cgpa} onChange={(e) => { const v = e.target.value; if (v === '' || /^\d*\.?\d*$/.test(v)) update(i, 'cgpa', v); }} className={INPUT} placeholder="e.g. 8.5" /></div>
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Start Date *</label><MonthPicker value={edu.startDate} onChange={(val) => update(i, 'startDate', val)} placeholder="Select start..." /></div>
              <div className="col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700">Graduation Date *</label>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-navy cursor-pointer"><input type="checkbox" checked={edu.currentlyStudying} onChange={(e) => update(i, 'currentlyStudying', e.target.checked)} className="w-3.5 h-3.5 accent-brand-navy" />Currently studying</label>
                </div>
                {edu.currentlyStudying ? <div className="text-sm p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-brand-navy font-semibold">Present</div> : <MonthPicker value={edu.graduationDate} onChange={(val) => update(i, 'graduationDate', val)} placeholder="Select graduation..." />}
              </div>
            </div>
          </div>
        ))}
        <button onClick={add} className="text-sm font-semibold text-brand-navy flex items-center gap-1.5 hover:underline cursor-pointer">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          Add Another Degree
        </button>
      </div>
    </ModalShell>
  );
}
