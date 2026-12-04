import { useRef, useState } from 'react';
import { validateResumeFile } from '../../../utils/validation';
import AutoFillBadge from '../../../components/ui/AutoFillBadge';

const INPUT = 'w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400';
const INPUT_ERROR = 'w-full text-sm p-3 bg-white border border-red-300 rounded-lg outline-none focus:ring-1 focus:ring-red-400 focus:border-red-400 transition placeholder-gray-400';

export default function OnboardingResumeStep({ form, updateForm, errors, onUploadAndParse, isParsing, parseError, autoFilledFields }) {
  const fileRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = (file) => {
    if (!file) return;
    const r = validateResumeFile(file);
    if (r.valid) {
      updateForm('resumeFile', file);
      updateForm('resumeError', null);
      if (onUploadAndParse) onUploadAndParse(file);
    } else {
      updateForm('resumeError', r.error);
    }
  };

  return (
    <div>
      <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Resume & Links</h2>
      <p className="text-sm text-gray-500 mb-2">Profiles with resumes get 3x more recruiter views.</p>
      <p className="text-gray-400 mb-8 border-b border-gray-100 pb-6 text-xs">Upload your resume and add your professional profiles.</p>

      <div className="space-y-6">
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-3">Resume <span className="text-red-500">*</span></h3>
          <div
            className={`border border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${form.resumeError || errors.resume ? 'border-red-300 bg-red-50/30' : isDragging ? 'border-brand-navy bg-blue-50/50' : 'border-gray-300 hover:border-gray-400 bg-gray-50/50'}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFile(e.dataTransfer.files?.[0]); }}
            onClick={() => fileRef.current?.click()}
          >
            <input type="file" ref={fileRef} className="hidden" accept="application/pdf" onChange={(e) => handleFile(e.target.files?.[0])} />
            {form.resumeFile ? (
              <div className="flex flex-col items-center">
                <div className="w-10 h-10 bg-green-100 text-green-600 rounded-lg flex items-center justify-center mb-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                </div>
                <span className="text-brand-navy font-semibold text-sm">{form.resumeFile.name}</span>
                <span className="text-xs text-gray-500 mt-1">Click to replace</span>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-10 h-10 bg-white border border-gray-200 text-brand-navy rounded-lg flex items-center justify-center mb-3 shadow-sm">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                </div>
                <span className="font-semibold text-gray-900 text-sm">Click to upload or drag and drop</span>
                <span className="text-xs text-gray-500 mt-1">PDF up to 10MB</span>
              </div>
            )}
          </div>
          {(form.resumeError || errors.resume) && <p className="text-xs text-red-500 mt-2">{form.resumeError || errors.resume}</p>}
          {isParsing && (
            <div className="flex items-center gap-2 mt-2 text-xs text-sky-600">
              <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
              Analyzing your resume...
            </div>
          )}
          {parseError && (
            <p className="text-xs text-amber-600 mt-2">Resume uploaded, but auto-fill unavailable: {parseError}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">LinkedIn URL {form.noLinkedin ? <span className="text-gray-400 font-normal">(optional)</span> : <span className="text-red-500">*</span>} <AutoFillBadge visible={autoFilledFields?.has('linkedinUrl')} /></label>
            <input type="url" value={form.linkedinUrl} onChange={(e) => updateForm('linkedinUrl', e.target.value)} disabled={form.noLinkedin} className={`${errors.linkedinUrl ? INPUT_ERROR : INPUT} ${form.noLinkedin ? 'opacity-50 cursor-not-allowed !bg-gray-50' : ''}`} placeholder="https://linkedin.com/in/username" />
            {errors.linkedinUrl && <p className="text-xs text-red-500 mt-1">{errors.linkedinUrl}</p>}
            <label className="flex items-center gap-2 mt-2 cursor-pointer select-none">
              <input type="checkbox" checked={form.noLinkedin} onChange={(e) => { updateForm('noLinkedin', e.target.checked); if (e.target.checked) updateForm('linkedinUrl', ''); }} className="w-3.5 h-3.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy" />
              <span className="text-xs text-gray-500">I don't have a LinkedIn</span>
            </label>
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">GitHub URL <span className="text-gray-400 font-normal">(optional)</span> <AutoFillBadge visible={autoFilledFields?.has('githubUrl')} /></label>
            <input type="url" value={form.githubUrl} onChange={(e) => updateForm('githubUrl', e.target.value)} className={errors.githubUrl ? INPUT_ERROR : INPUT} placeholder="https://github.com/username" />
            {errors.githubUrl && <p className="text-xs text-red-500 mt-1">{errors.githubUrl}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
