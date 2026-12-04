import { useMemo, useState } from 'react';
import { renderAgreementMarkdown } from '../../../lib/agreement/renderAgreementMarkdown';
import SignatureField from '../components/SignatureField';

const MAX_SIGNATURE_LEN = 200;

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Signed-agreement gate (NDA / contract) for jobs that require one. Shown
 * between the assessment and verification/submit — same pattern as
 * TestStep. Renders the admin's markdown and collects the same typed
 * signature the work-authorization step uses.
 *
 * @param {object} props
 * @param {{title: string, contentMd: string}} props.agreement
 * @param {string} props.defaultName - prefill for the signature (e.g. work-auth signature)
 * @param {{signatureName: string, signatureDate: string}|null} props.initialSignature
 * @param {boolean} props.submitting
 * @param {(signature: {signatureName: string, signatureDate: string}) => void} props.onContinue
 * @param {() => void} props.onBack
 */
export default function AgreementStep({ agreement, defaultName, initialSignature, submitting, onContinue, onBack }) {
  const [name, setName] = useState(initialSignature?.signatureName || defaultName || '');
  const [agreed, setAgreed] = useState(Boolean(initialSignature));
  const [errors, setErrors] = useState({});
  const date = initialSignature?.signatureDate || todayIso();
  const html = useMemo(() => renderAgreementMarkdown(agreement?.contentMd), [agreement?.contentMd]);
  const title = agreement?.title || 'Agreement';

  const handleContinue = () => {
    const e = {};
    const trimmed = name.trim();
    if (!trimmed) e.name = 'Full name is required.';
    else if (trimmed.length > MAX_SIGNATURE_LEN) e.name = `Keep your name under ${MAX_SIGNATURE_LEN} characters.`;
    if (!agreed) e.agreed = 'Please confirm that you have read and agree to the document above.';
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    onContinue({ signatureName: trimmed, signatureDate: date });
  };

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-900 mb-1">{title}</h2>
      <p className="text-sm text-gray-500 mb-4">
        Please read the document below carefully. Your application is submitted once you sign it.
      </p>

      <div
        tabIndex={0}
        role="region"
        aria-label={`${title} document`}
        className="max-h-[420px] overflow-y-auto isolate [contain:paint] border border-gray-200 rounded-lg bg-white px-5 py-4 focus:outline-none focus:ring-1 focus:ring-brand-navy"
      >
        <article className="blog-prose text-sm" dangerouslySetInnerHTML={{ __html: html }} />
      </div>

      <SignatureField name={name} date={date} onNameChange={(v) => { setName(v); setErrors((p) => ({ ...p, name: null })); }} error={errors.name} />

      <label className="mt-5 flex items-start gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => { setAgreed(e.target.checked); setErrors((p) => ({ ...p, agreed: null })); }}
          aria-invalid={Boolean(errors.agreed)}
          aria-describedby={errors.agreed ? 'agreement-consent-error' : undefined}
          className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-navy focus:ring-brand-navy/20"
        />
        <span className="text-sm text-gray-700" id="agreement-consent-label">
          I have read and agree to the {title}, and I understand that typing my name above constitutes my electronic signature.
        </span>
      </label>
      {errors.agreed && <p id="agreement-consent-error" className="mt-1.5 text-xs text-red-500">{errors.agreed}</p>}

      <div className="mt-8 flex justify-between items-center">
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleContinue}
          disabled={submitting}
          className="px-8 py-2.5 text-sm font-bold text-white bg-brand-navy hover:bg-brand-navy-light rounded-lg transition shadow-sm cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'Submitting...' : 'Agree and Continue'}
        </button>
      </div>
    </div>
  );
}
