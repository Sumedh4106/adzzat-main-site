import { useState, useEffect, useRef } from 'react';
import { useAppAuth } from '../../../context/AuthContext';
import { useNavigate } from 'react-router';
import { updateBasicProfile, getProfile, deleteAccount } from '../../../api/adzzat';
import { isValidLinkedInUrl, isValidGithubUrl } from '../../../utils/profileForm';
import { useToast } from '@/components/ui/toast';
import ConfirmDialog from '@/components/ui/confirm-dialog';

export default function ProfileTab({ profile, setProfile, editForm, setEditForm, getToken }) {
  const { logout } = useAppAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [saveStatus, setSaveStatus] = useState(null); // null | 'saving' | 'saved' | 'error'
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const lastSavedRef = useRef(null);
  const debounceRef = useRef(null);
  const editFormRef = useRef(editForm);
  editFormRef.current = editForm;

  // Initialize lastSavedRef on mount so the initial form state is not treated as a change
  useEffect(() => {
    if (!lastSavedRef.current) {
      lastSavedRef.current = JSON.stringify(editForm);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounced auto-save effect
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const form = editFormRef.current;
      const currentJSON = JSON.stringify(form);
      if (lastSavedRef.current === currentJSON) return;

      // Validate silently — skip save if invalid
      if (!form.phoneNumber.trim() || form.phoneNumber.replace(/\D/g, '').length !== 10) return;
      if (!form.noLinkedin && (!form.linkedinUrl.trim() || !isValidLinkedInUrl(form.linkedinUrl))) return;
      if (form.githubUrl.trim() && !isValidGithubUrl(form.githubUrl)) return;

      setSaveStatus('saving');
      try {
        const digitsOnly = (form.phoneNumber || '').replace(/\D/g, '');
        const fullPhone = digitsOnly.length === 10
          ? (form.phoneCountryCode?.trim().startsWith('+') ? form.phoneCountryCode.trim() : '+' + (form.phoneCountryCode?.replace(/\D/g, '') || '91')) + digitsOnly
          : '';
        const payload = {
          displayName: form.displayName,
          designation: form.designation,
          phoneNumber: fullPhone,
          linkedinUrl: form.noLinkedin ? '' : (form.linkedinUrl || '').trim(),
          noLinkedin: form.noLinkedin,
          githubUrl: (form.githubUrl || '').trim(),
        };
        const token = await getToken();
        await updateBasicProfile(token, payload, profile);
        const freshProfile = await getProfile(token);
        setProfile(freshProfile);
        lastSavedRef.current = currentJSON;
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus((s) => s === 'saved' ? null : s), 2000);
      } catch {
        setSaveStatus('error');
        setTimeout(() => setSaveStatus((s) => s === 'error' ? null : s), 3000);
      }
    }, 1500);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [editForm]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      const token = await getToken();
      await deleteAccount(token);
      logout();
      navigate('/', { replace: true });
    } catch (e) {
      void e;
      toast.error(e.response?.data?.error || 'Failed to delete account. Please try again.');
    } finally {
      setDeleteLoading(false);
      setConfirmDeleteOpen(false);
    }
  };

  const INPUT = 'w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:ring-1 focus:ring-brand-navy focus:border-brand-navy outline-none transition text-sm';

  return (
    <div className="space-y-6 animate-fade-in-up">
      <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Profile Details</h2>

      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden p-6 md:p-8">
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">Full Name</label>
            <input
              type="text"
              value={editForm.displayName}
              onChange={(e) => setEditForm((prev) => ({ ...prev, displayName: e.target.value }))}
              className={INPUT}
              placeholder="e.g. John Doe"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">Designation</label>
              <input
                type="text"
                value={editForm.designation}
                onChange={(e) => setEditForm((prev) => ({ ...prev, designation: e.target.value }))}
                className={INPUT}
                placeholder="e.g. Software Engineer"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">Phone Number <span className="text-red-500">*</span></label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editForm.phoneCountryCode}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '' || /^\+?\d{0,4}$/.test(v)) setEditForm((prev) => ({ ...prev, phoneCountryCode: v || '+' }));
                  }}
                  className="w-16 px-3 py-2.5 rounded-lg border border-gray-200 focus:ring-1 focus:ring-brand-navy focus:border-brand-navy outline-none transition text-sm text-center"
                  placeholder="+91"
                  maxLength={5}
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={editForm.phoneNumber}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setEditForm((prev) => ({ ...prev, phoneNumber: v }));
                  }}
                  className={`flex-1 ${INPUT}`}
                  placeholder="10-digit number"
                  maxLength={10}
                />
              </div>
              {editForm.phoneNumber.length > 0 && editForm.phoneNumber.replace(/\D/g, '').length !== 10 && (
                <p className="text-xs text-red-500 mt-1">Enter exactly 10 digits.</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5 flex items-center gap-2">
              <svg className="w-4 h-4 text-[#0077b5]" fill="currentColor" viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" /></svg>
              LinkedIn Profile URL {editForm.noLinkedin ? <span className="text-gray-400 font-normal text-xs">(optional)</span> : <span className="text-red-500">*</span>}
            </label>
            <input
              type="url"
              value={editForm.linkedinUrl}
              onChange={(e) => setEditForm((prev) => ({ ...prev, linkedinUrl: e.target.value }))}
              disabled={editForm.noLinkedin}
              className={`${INPUT} ${editForm.noLinkedin ? 'opacity-50 cursor-not-allowed bg-gray-50' : ''}`}
              placeholder="https://linkedin.com/in/username"
            />
            {!editForm.noLinkedin && editForm.linkedinUrl.trim() && !isValidLinkedInUrl(editForm.linkedinUrl) && (
              <p className="text-xs text-red-500 mt-1">Only LinkedIn profile URLs are allowed (e.g. https://linkedin.com/in/username).</p>
            )}
            <label className="flex items-center gap-2 mt-2 cursor-pointer select-none">
              <input type="checkbox" checked={editForm.noLinkedin} onChange={(e) => setEditForm((prev) => ({ ...prev, noLinkedin: e.target.checked, linkedinUrl: e.target.checked ? '' : prev.linkedinUrl }))} className="w-3.5 h-3.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy" />
              <span className="text-xs text-gray-500">I don't have a LinkedIn</span>
            </label>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5 flex items-center gap-2">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" /></svg>
              GitHub Profile URL
            </label>
            <input
              type="url"
              value={editForm.githubUrl}
              onChange={(e) => setEditForm((prev) => ({ ...prev, githubUrl: e.target.value }))}
              className={INPUT}
              placeholder="https://github.com/username"
            />
            {editForm.githubUrl.trim() && !isValidGithubUrl(editForm.githubUrl) && (
              <p className="text-xs text-red-500 mt-1">Only GitHub profile URLs are allowed (e.g. https://github.com/username).</p>
            )}
          </div>
        </div>

        <div className="mt-8 flex justify-end items-center gap-2 h-10">
          {saveStatus === 'saving' && (
            <span className="text-sm text-gray-500 flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-brand-navy/30 border-t-brand-navy rounded-full animate-spin" />
              Saving...
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="text-sm text-green-600 flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Saved
            </span>
          )}
          {saveStatus === 'error' && (
            <span className="text-sm text-red-500">Failed to save</span>
          )}
        </div>

        <div className="mt-10 pt-8 border-t border-gray-200">
          <p className="text-sm text-gray-500 mb-3">Permanently remove your account and all associated data. This cannot be undone.</p>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="text-red-600 hover:text-red-700 hover:bg-red-50 px-4 py-2 rounded-lg font-semibold text-sm border border-red-200 transition cursor-pointer"
          >
            Delete account
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete your account?"
        description="All your profile data, notifications, and referral records will be permanently removed. This cannot be undone."
        confirmLabel="Delete Account"
        variant="danger"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
