import { useMemo, useRef, useState } from 'react';
import { ID_DOCUMENT_TYPES, ADDRESS_DOCUMENT_TYPES } from '../../../api/verification';
import { COUNTRIES } from '../../../data/countries';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MIN_IMAGE_BYTES = 100 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png'];
const DOC_TYPES = [...IMAGE_TYPES, 'application/pdf'];

const inputCls = 'w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1';
const errCls = 'text-xs text-red-600 mt-1';

function validateFile(file, { photoOnly }) {
  if (!file) return 'This document is required.';
  const allowed = photoOnly ? IMAGE_TYPES : DOC_TYPES;
  if (!allowed.includes(file.type)) {
    return photoOnly ? 'Upload a JPEG or PNG photo.' : 'Upload a JPEG, PNG or PDF.';
  }
  if (file.size > MAX_FILE_BYTES) return 'File must be under 10 MB.';
  if (IMAGE_TYPES.includes(file.type) && file.size < MIN_IMAGE_BYTES) {
    return 'Photo looks too small to be readable — upload the full-resolution original.';
  }
  return null;
}

function FileField({ label, hint, file, error, onChange, photoOnly = false, capture }) {
  const inputRef = useRef(null);
  return (
    <div>
      <span className={labelCls}>{label}</span>
      <input
        ref={inputRef}
        type="file"
        accept={photoOnly ? 'image/jpeg,image/png' : 'image/jpeg,image/png,application/pdf'}
        capture={capture}
        className="hidden"
        onChange={(e) => onChange(e.target.files?.[0] || null)}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`w-full px-3 py-3 rounded-lg border-2 border-dashed text-sm text-left transition cursor-pointer ${
          file ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-gray-200 hover:border-brand-navy/40 text-gray-500'
        } ${error ? 'border-red-300' : ''}`}
      >
        {file ? (
          <span className="font-medium">✓ {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)</span>
        ) : (
          <span>Click to upload{photoOnly ? ' a photo' : ''} — {photoOnly ? 'JPEG/PNG' : 'JPEG/PNG/PDF'}, max 10 MB</span>
        )}
      </button>
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
      {error && <p className={errCls}>{error}</p>}
    </div>
  );
}

/**
 * Identity verification packet for verification-required jobs: legal
 * identity fields + government ID + proof of address + selfie + consent.
 * Prefills from data the user already entered in the work-auth step.
 */
export default function VerificationStep({ initialValues = {}, submitting, onSubmit, onBack }) {
  const [fields, setFields] = useState(() => ({
    legalFirstName: initialValues.legalFirstName || '',
    legalLastName: initialValues.legalLastName || '',
    dateOfBirth: initialValues.dateOfBirth || '',
    country: initialValues.country || '',
    state: initialValues.state || '',
    city: initialValues.city || '',
    postalCode: initialValues.postalCode || '',
    addressLine: '',
    addressLine2: '',
    idDocumentType: 'PASSPORT',
    addressDocumentType: 'UTILITY_BILL',
    consent: false,
  }));
  const [files, setFiles] = useState({ idDocument: null, addressDocument: null, selfie: null });
  const [errors, setErrors] = useState({});

  const setField = (name, value) => {
    setFields((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: null }));
  };
  const setFile = (name, file) => {
    setFiles((prev) => ({ ...prev, [name]: file }));
    setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const isAadhaarSelected = fields.idDocumentType === 'NATIONAL_ID';

  const validate = () => {
    const e = {};
    if (!fields.legalFirstName.trim()) e.legalFirstName = 'Legal first name is required.';
    if (!fields.legalLastName.trim()) e.legalLastName = 'Legal last name is required.';
    if (!fields.dateOfBirth) e.dateOfBirth = 'Date of birth is required.';
    if (!fields.country.trim()) e.country = 'Country is required.';
    if (!fields.city.trim()) e.city = 'City is required.';
    if (!fields.postalCode.trim()) e.postalCode = 'Postal code is required.';
    if (!fields.addressLine.trim()) e.addressLine = 'Address is required (must match your proof of address).';
    e.idDocument = validateFile(files.idDocument, { photoOnly: true });
    e.addressDocument = validateFile(files.addressDocument, { photoOnly: false });
    e.selfie = validateFile(files.selfie, { photoOnly: true });
    if (!fields.consent) e.consent = 'Consent is required to share your verification result with the hiring partner.';
    const filtered = Object.fromEntries(Object.entries(e).filter(([, v]) => v));
    setErrors(filtered);
    return Object.keys(filtered).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    onSubmit(fields, files);
  };

  const idTypeOptions = useMemo(() => ID_DOCUMENT_TYPES, []);
  const addressTypeOptions = useMemo(() => ADDRESS_DOCUMENT_TYPES, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Identity verification</h2>
        <p className="text-sm text-gray-500 mt-1">
          This role requires identity verification. Your documents are reviewed by the Adzzat team
          and stored securely — they are <span className="font-semibold">never shared</span> with
          hiring partners. Only your pass/fail verification result and the identity details below
          are shared, with your consent.
        </p>
      </div>

      {/* Legal identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelCls}>Legal first name</label>
          <input className={inputCls} value={fields.legalFirstName} onChange={(e) => setField('legalFirstName', e.target.value)} placeholder="Exactly as on your ID" />
          {errors.legalFirstName && <p className={errCls}>{errors.legalFirstName}</p>}
        </div>
        <div>
          <label className={labelCls}>Legal last name</label>
          <input className={inputCls} value={fields.legalLastName} onChange={(e) => setField('legalLastName', e.target.value)} placeholder="Exactly as on your ID" />
          {errors.legalLastName && <p className={errCls}>{errors.legalLastName}</p>}
        </div>
        <div>
          <label className={labelCls}>Date of birth</label>
          <input type="date" className={inputCls} value={fields.dateOfBirth} onChange={(e) => setField('dateOfBirth', e.target.value)} />
          {errors.dateOfBirth && <p className={errCls}>{errors.dateOfBirth}</p>}
        </div>
        <div>
          <label className={labelCls}>Country</label>
          <select className={inputCls} value={fields.country} onChange={(e) => setField('country', e.target.value)}>
            <option value="">Select country…</option>
            {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
            {fields.country && !COUNTRIES.includes(fields.country) && (
              <option value={fields.country}>{fields.country}</option>
            )}
          </select>
          {errors.country && <p className={errCls}>{errors.country}</p>}
        </div>
        <div>
          <label className={labelCls}>State / Province</label>
          <input className={inputCls} value={fields.state} onChange={(e) => setField('state', e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>City</label>
          <input className={inputCls} value={fields.city} onChange={(e) => setField('city', e.target.value)} />
          {errors.city && <p className={errCls}>{errors.city}</p>}
        </div>
        <div>
          <label className={labelCls}>Postal code</label>
          <input className={inputCls} value={fields.postalCode} onChange={(e) => setField('postalCode', e.target.value)} />
          {errors.postalCode && <p className={errCls}>{errors.postalCode}</p>}
        </div>
        <div>
          <label className={labelCls}>Street address</label>
          <input className={inputCls} value={fields.addressLine} onChange={(e) => setField('addressLine', e.target.value)} placeholder="Must match your proof of address" />
          {errors.addressLine && <p className={errCls}>{errors.addressLine}</p>}
        </div>
        <div>
          <label className={labelCls}>Address line 2 <span className="text-gray-400 font-normal">(optional)</span></label>
          <input className={inputCls} value={fields.addressLine2} onChange={(e) => setField('addressLine2', e.target.value)} placeholder="Apartment, unit, floor…" />
        </div>
      </div>

      {/* Government ID */}
      <div className="space-y-3 p-4 rounded-xl border border-gray-100 bg-gray-50/50">
        <h3 className="text-sm font-semibold text-gray-900">Government photo ID</h3>
        <div>
          <label className={labelCls}>Document type</label>
          <select className={inputCls} value={fields.idDocumentType} onChange={(e) => setField('idDocumentType', e.target.value)}>
            {idTypeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        {isAadhaarSelected && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            <span className="font-semibold">Uploading Aadhaar?</span> Upload the <span className="font-semibold">masked Aadhaar</span> only
            (first 8 digits hidden — downloadable from the UIDAI website). Unmasked Aadhaar copies will be rejected.
          </div>
        )}
        <FileField
          label="ID document photo"
          hint="All four corners visible, no glare or blur, in color, not expired."
          file={files.idDocument}
          error={errors.idDocument}
          onChange={(f) => setFile('idDocument', f)}
          photoOnly
        />
      </div>

      {/* Proof of address */}
      <div className="space-y-3 p-4 rounded-xl border border-gray-100 bg-gray-50/50">
        <h3 className="text-sm font-semibold text-gray-900">Proof of address</h3>
        <div>
          <label className={labelCls}>Document type</label>
          <select className={inputCls} value={fields.addressDocumentType} onChange={(e) => setField('addressDocumentType', e.target.value)}>
            {addressTypeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <FileField
          label="Address document"
          hint="Your name and address must be legible. Utility bills within 3 months; bank statements within 6 months."
          file={files.addressDocument}
          error={errors.addressDocument}
          onChange={(f) => setFile('addressDocument', f)}
        />
      </div>

      {/* Selfie */}
      <div className="space-y-3 p-4 rounded-xl border border-gray-100 bg-gray-50/50">
        <h3 className="text-sm font-semibold text-gray-900">Selfie</h3>
        <FileField
          label="A clear photo of your face"
          hint="Face fills most of the frame, even lighting, no sunglasses or hat. Used only to match you against your ID."
          file={files.selfie}
          error={errors.selfie}
          onChange={(f) => setFile('selfie', f)}
          photoOnly
          capture="user"
        />
      </div>

      {/* Consent */}
      <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition ${fields.consent ? 'border-brand-navy/30 bg-brand-navy/5' : 'border-gray-200'} ${errors.consent ? 'border-red-300' : ''}`}>
        <input
          type="checkbox"
          checked={fields.consent}
          onChange={(e) => setField('consent', e.target.checked)}
          className="mt-0.5 accent-brand-navy"
        />
        <span className="text-sm text-gray-700">
          I agree to the{' '}
          <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-navy underline">Terms &amp; Conditions</a>{' '}
          and{' '}
          <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-navy underline">Privacy Policy</a>,
          including the identity verification and partner data sharing described in them.
        </span>
      </label>
      {errors.consent && <p className={errCls}>{errors.consent}</p>}

      <div className="flex justify-between items-center pt-2">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="px-5 py-2.5 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer disabled:opacity-50"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="px-6 py-2.5 text-sm font-semibold text-white bg-brand-navy rounded-lg hover:bg-brand-navy-light transition cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Submitting…' : 'Submit & apply'}
        </button>
      </div>
    </div>
  );
}
