import { useState, useRef } from 'react';
import ModalShell from './ModalShell';
import { validateResumeFile } from '../../../utils/validation';
import { uploadResume, getProfile } from '../../../api/adzzat';
import { getApiErrorMessage } from '../../../utils/apiError';
import { usePostHog } from '@posthog/react';

export default function UploadResumeModal({ open, onClose, setProfile, getToken }) {
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);
  const posthog = usePostHog();

  const handleFile = (f) => {
    if (!f) return;
    const r = validateResumeFile(f);
    if (r.valid) { setFile(f); setError(null); }
    else setError(r.error);
  };

  const handleSave = async () => {
    if (!file) { setError('Please select a PDF file.'); return; }
    setSaving(true);
    setError(null);
    try {
      const token = await getToken();
      await uploadResume(token, file);
      const fresh = await getProfile(token);
      setProfile(fresh);
      posthog?.capture('resume_uploaded', { file_size_mb: parseFloat((file.size / 1024 / 1024).toFixed(2)) });
      handleClose();
    } catch (err) { setError(getApiErrorMessage(err, 'Failed to upload resume. Please try again.')); }
    finally { setSaving(false); }
  };

  const handleClose = () => { setFile(null); setError(null); onClose(); };

  return (
    <ModalShell title="Upload New Resume" open={open} onClose={handleClose} onSave={handleSave} saving={saving} error={error}>
      <div>
        <p className="text-sm text-gray-500 mb-4">Select a PDF file to replace your current resume.</p>
        <div
          className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-brand-navy transition"
          onClick={() => fileRef.current?.click()}
        >
          <input type="file" ref={fileRef} className="hidden" accept="application/pdf" onChange={(e) => handleFile(e.target.files?.[0])} />
          {file ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-10 h-10 bg-green-100 text-green-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              </div>
              <p className="text-sm font-semibold text-gray-800">{file.name}</p>
              <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB - click to change</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-gray-400">
              <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
              <p className="text-sm font-medium text-gray-600">Click to select a PDF</p>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
