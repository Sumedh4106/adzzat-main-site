import { useState, useEffect } from 'react';
import ModalShell from './ModalShell';
import MonthPicker from '@/components/ui/month-picker';
import { normalizeEducationForApi, normalizeExperienceForApi, buildDashboardProfileUpdatePayload } from '../../../utils/profileForm';
import { updateProfile, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';

const INPUT = 'w-full text-sm p-2.5 border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy';

export default function EditExperienceModal({ open, onClose, profile, setProfile, editForm, getToken }) {
  const [entries, setEntries] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEntries(profile?.experienceList?.length ? profile.experienceList.map((e) => ({ ...e })) : []);
  }, [open, profile?.experienceList]);

  const update = (i, field, val) => setEntries((prev) => prev.map((e, idx) => idx === i ? { ...e, [field]: val } : e));
  const add = () => setEntries((prev) => [...prev, { category: '', name: '', role: '', city: '', country: '', description: '', startDate: '', endDate: '', currentlyWorking: false }]);
  const remove = (i) => setEntries((prev) => prev.filter((_, idx) => idx !== i));

  const handleSave = async () => {
    for (const exp of entries) {
      if (!exp.role || !exp.name || !exp.startDate || (!exp.currentlyWorking && !exp.endDate)) {
        setError('Please fill all required fields (Job Title, Company, Start Date, End Date).'); return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      const token = await getToken();
      await updateProfile(token, buildDashboardProfileUpdatePayload(editForm, profile, {
        educationList: normalizeEducationForApi(profile?.educationList || []),
        experienceList: normalizeExperienceForApi(entries),
      }));
      const fresh = await getProfile(token);
      setProfile(fresh);
      handleClose();
    } catch (err) { setError(getApiErrorMessage(err, 'Failed to save. Please try again.')); }
    finally { setSaving(false); }
  };

  const handleClose = () => { setEntries([]); setError(null); onClose(); };

  return (
    <ModalShell title="Edit Experience" open={open} onClose={handleClose} onSave={handleSave} saving={saving} error={error}>
      <div className="space-y-6">
        {entries.map((exp, i) => (
          <div key={`edit-exp-${i}`} className="p-5 border border-gray-200 rounded-xl relative">
            <button onClick={() => remove(i)} className="absolute top-4 right-4 text-gray-400 hover:text-red-500 cursor-pointer transition">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Job Title *</label><input type="text" value={exp.role} onChange={(e) => update(i, 'role', e.target.value)} className={INPUT} placeholder="e.g. Software Engineer" /></div>
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Company *</label><input type="text" value={exp.name} onChange={(e) => update(i, 'name', e.target.value)} className={INPUT} placeholder="e.g. Google" /></div>
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Start Date *</label><MonthPicker value={exp.startDate} onChange={(val) => update(i, 'startDate', val)} placeholder="Select start..." /></div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700">End Date *</label>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-navy cursor-pointer"><input type="checkbox" checked={exp.currentlyWorking} onChange={(e) => update(i, 'currentlyWorking', e.target.checked)} className="w-3.5 h-3.5 accent-brand-navy" />Currently working</label>
                </div>
                {exp.currentlyWorking ? <div className="text-sm p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-brand-navy font-semibold">Present</div> : <MonthPicker value={exp.endDate} onChange={(val) => update(i, 'endDate', val)} placeholder="Select end..." />}
              </div>
              <div className="col-span-2"><label className="block text-xs font-bold text-gray-700 mb-1">Description</label><textarea value={exp.description} onChange={(e) => update(i, 'description', e.target.value)} rows={3} className={INPUT} placeholder="Briefly describe your role..." /></div>
            </div>
          </div>
        ))}
        {entries.length === 0 && <p className="text-sm text-gray-400 italic">No experience added yet.</p>}
        <button onClick={add} className="text-sm font-semibold text-brand-navy flex items-center gap-1.5 hover:underline cursor-pointer">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          Add Experience
        </button>
      </div>
    </ModalShell>
  );
}
