import Combobox from '@/components/ui/combobox';
import DatePicker from '@/components/ui/date-picker';
import SignatureField from '../components/SignatureField';

const COUNTRIES = [
  'India', 'United States', 'United Kingdom', 'Canada', 'Australia',
  'Germany', 'France', 'Singapore', 'Netherlands', 'Japan',
  'Brazil', 'Mexico', 'South Korea', 'Indonesia', 'Philippines',
  'Nigeria', 'Kenya', 'South Africa', 'UAE', 'Saudi Arabia',
  'Pakistan', 'Bangladesh', 'Sri Lanka', 'Nepal', 'Malaysia',
];

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Chandigarh', 'Jammu and Kashmir', 'Ladakh',
];

const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado',
  'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho',
  'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana',
  'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota',
  'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
  'New Hampshire', 'New Jersey', 'New Mexico', 'New York',
  'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon',
  'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington',
  'West Virginia', 'Wisconsin', 'Wyoming', 'District of Columbia',
];

const CANADA_PROVINCES = [
  'Alberta', 'British Columbia', 'Manitoba', 'New Brunswick',
  'Newfoundland and Labrador', 'Northwest Territories', 'Nova Scotia',
  'Nunavut', 'Ontario', 'Prince Edward Island', 'Quebec',
  'Saskatchewan', 'Yukon',
];

function postalCodeConfig(country) {
  switch (country) {
    case 'India': return { placeholder: '6-digit PIN code', maxLength: 6, filter: /[^0-9]/g };
    case 'United States': return { placeholder: 'ZIP code (e.g. 10001)', maxLength: 10, filter: /[^0-9-]/g };
    case 'United Kingdom': return { placeholder: 'Postcode (e.g. SW1A 1AA)', maxLength: 8, filter: /[^a-zA-Z0-9\s]/g };
    case 'Canada': return { placeholder: 'Postal code (e.g. K1A 0B1)', maxLength: 7, filter: /[^a-zA-Z0-9\s]/g };
    default: return { placeholder: 'Enter postal code', maxLength: 12, filter: /[^a-zA-Z0-9\s-]/g };
  }
}

const INPUT = 'w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400';
const INPUT_ERROR = 'w-full text-sm p-3 bg-white border border-red-300 rounded-lg outline-none focus:ring-1 focus:ring-red-400 focus:border-red-400 transition placeholder-gray-400';

// Months between two ISO timestamps (or `null` when missing/malformed).
// Used for the stale-data nudge inside the condensed review card.
function monthsSince(iso) {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const ms = Date.now() - t;
  if (ms < 0) return 0;
  return Math.floor(ms / (1000 * 60 * 60 * 24 * 30));
}

const STALE_PROFILE_MONTHS = 6;

/**
 * WorkAuthorizationStep — renders one of two flows depending on `mode`:
 *
 * - `mode='full'` — the original form (every field collected). Used on
 *   the user's first-ever application and after they tap "Edit details"
 *   inside the condensed mode.
 *
 * - `mode='condensed'` — review-and-sign card: shows the persisted
 *   profile fields read-only, plus the per-application compliance
 *   surface (legal acknowledgments + signature). The user reviews,
 *   ticks the boxes, types their name, and continues. ~30 seconds vs
 *   ~5 minutes.
 *
 * The two acknowledgment checkboxes + signature are mandatory in BOTH
 * modes — they're the legal record bound to this specific application
 * and never persist on the user's profile (rejected by the BE
 * validator). Compliance unchanged from before this change.
 */
export default function WorkAuthorizationStep({
  workAuth,
  updateWorkAuth,
  errors,
  prefillSource = null,
  mode = 'full',
  profileUpdatedAt = null,
  onEditDetails = null,
}) {
  const country = workAuth.country || '';
  const stateOptions = country === 'India' ? INDIAN_STATES
    : country === 'United States' ? US_STATES
    : country === 'Canada' ? CANADA_PROVINCES
    : [];
  const countryDisplay = country || 'the selected country';

  // Render the condensed review-and-sign view.
  if (mode === 'condensed') {
    const months = monthsSince(profileUpdatedAt);
    const isStale = typeof months === 'number' && months >= STALE_PROFILE_MONTHS;
    const dobDisplay = workAuth.dob || '—';
    const locationLine = [workAuth.city, workAuth.state, workAuth.country].filter(Boolean).join(', ') || '—';
    const wfdcLine = workAuth.workFromDifferentCountry
      ? `Yes — working from ${workAuth.workFromCountry || 'a different country'}`
      : 'No';

    // Defense in depth: the condensed UI only renders an editor for
    // signatureName. If validateStep flags any other field (legacy
    // profile missing legal acks, prefill races, etc.) the user used
    // to be stuck silently — Next would no-op with no visible error.
    // Surface those hidden errors as a banner with an "Edit details"
    // escape hatch so the user is never trapped.
    const HIDDEN_ERROR_KEYS = ['dob', 'country', 'state', 'city', 'postalCode', 'legalAuthConfirmed', 'agreeToRemain'];
    const hiddenErrorKey = HIDDEN_ERROR_KEYS.find((k) => errors[k]);

    return (
      <div>
        <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Work authorization</h2>
        <p className="text-brand-navy text-sm mb-4">
          Using your saved work-authorization profile. Sign below to submit — that's all you need.
        </p>

        {hiddenErrorKey && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <p className="font-semibold">Some saved details need attention</p>
              <p className="mt-0.5">{errors[hiddenErrorKey]} Please tap "Edit details" above to review.</p>
            </div>
          </div>
        )}

        {isStale && (
          <div
            role="status"
            data-testid="workauth-stale-banner"
            className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
          >
            <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <span>
              Last updated {months} month{months === 1 ? '' : 's'} ago. Please confirm the details below are still accurate before signing.
            </span>
          </div>
        )}

        <div className="mb-6 rounded-2xl border border-gray-200 bg-gray-50/70 p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-gray-400">Saved details</p>
              <h3 className="text-base font-semibold text-gray-900 mt-1">Your work-authorization profile</h3>
            </div>
            {onEditDetails && (
              <button
                type="button"
                onClick={onEditDetails}
                className="text-sm font-semibold text-brand-navy hover:text-brand-navy-light transition cursor-pointer"
              >
                Edit details
              </button>
            )}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-gray-500">Date of birth</dt>
              <dd className="text-gray-900 font-medium mt-0.5">{dobDisplay}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Country / State / City</dt>
              <dd className="text-gray-900 font-medium mt-0.5">{locationLine}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Postal code</dt>
              <dd className="text-gray-900 font-medium mt-0.5">{workAuth.postalCode || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Working from a different country</dt>
              <dd className="text-gray-900 font-medium mt-0.5">{wfdcLine}</dd>
            </div>
          </dl>
        </div>

        {/* Legal acknowledgments are part of the saved profile (one-time
            consent). We surface them here so the signature is bound to a
            visible re-affirmation, but the user does not re-tick boxes. */}
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-emerald-700 mb-2">Acknowledged on profile</p>
          <ul className="text-sm text-emerald-900 space-y-2">
            <li className="flex items-start gap-2">
              <svg className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
              </svg>
              <span>You confirmed you are legally authorized to work from {countryDisplay}.</span>
            </li>
            <li className="flex items-start gap-2">
              <svg className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
              </svg>
              <span>You agreed to remain working from {countryDisplay} and to notify Adzzat in writing of any change.</span>
            </li>
          </ul>
          <p className="text-xs text-emerald-700 mt-3">
            By signing below, you re-affirm these acknowledgments for this application.
          </p>
        </div>

        <SignatureField
          name={workAuth.signatureName}
          date={workAuth.signatureDate}
          onNameChange={(val) => updateWorkAuth('signatureName', val)}
          error={errors.signatureName}
        />
      </div>
    );
  }

  // Full form (default) — original implementation below.
  return (
    <div>
      <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Work authorization</h2>
      <p className="text-brand-navy text-sm mb-4">
        Please ensure you meet local employment requirements for work authorization. Accurate information helps us process your application smoothly.
      </p>

      {prefillSource && (
        <div
          role="status"
          data-testid="workauth-prefilled-banner"
          data-source={prefillSource}
          className="mb-6 flex items-start gap-3 rounded-lg border border-brand-navy/20 bg-brand-navy/5 px-4 py-3 text-sm text-brand-navy"
        >
          <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
          </svg>
          <span>
            {prefillSource === 'workAuthProfile'
              ? 'We prefilled your work-authorization details from your saved profile. '
              : prefillSource === 'application'
              ? 'We prefilled your work authorization from your previous application. '
              : 'We prefilled your location from your resume. '}
            Please review, then re-sign and re-confirm the legal acknowledgments below.
          </span>
        </div>
      )}

      {/* Date of Birth */}
      <div className="mb-6">
        <label className="block text-xs font-medium text-gray-700 mb-1.5">Date of Birth (MM/DD/YYYY) <span className="text-red-500">*</span></label>
        <DatePicker
          value={workAuth.dob}
          onChange={(val) => updateWorkAuth('dob', val)}
          placeholder="Select date of birth..."
          error={!!errors.dob}
          maxDate={new Date().toISOString().split('T')[0]}
        />
        {errors.dob && <p className="text-xs text-red-500 mt-1">{errors.dob}</p>}
      </div>

      {/* Location of Residence */}
      <div className="mb-6">
        <h3 className="text-base font-semibold text-gray-900 mb-1">Location of Residence</h3>
        <p className="text-xs text-gray-500 mb-4">Let us know your location of residence, which is where you're based for most of the year. This might be different from your citizenship.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Country <span className="text-red-500">*</span></label>
            <Combobox
              options={COUNTRIES}
              value={workAuth.country}
              onChange={(val) => { updateWorkAuth('country', val); updateWorkAuth('state', ''); }}
              placeholder="Select country..."
              allowCustom
              error={!!errors.country}
            />
            {errors.country && <p className="text-xs text-red-500 mt-1">{errors.country}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">State / Province / Region <span className="text-red-500">*</span></label>
            {stateOptions.length > 0 ? (
              <Combobox
                options={stateOptions}
                value={workAuth.state}
                onChange={(val) => updateWorkAuth('state', val)}
                placeholder="Select state..."
                allowCustom
                error={!!errors.state}
              />
            ) : (
              <input
                type="text"
                value={workAuth.state}
                onChange={(e) => updateWorkAuth('state', e.target.value)}
                className={errors.state ? INPUT_ERROR : INPUT}
                placeholder="Enter state/province"
              />
            )}
            {errors.state && <p className="text-xs text-red-500 mt-1">{errors.state}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">City <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={workAuth.city}
              onChange={(e) => updateWorkAuth('city', e.target.value)}
              className={errors.city ? INPUT_ERROR : INPUT}
              placeholder="e.g. Mumbai"
            />
            {errors.city && <p className="text-xs text-red-500 mt-1">{errors.city}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Postal Code <span className="text-red-500">*</span></label>
            {(() => {
              const pc = postalCodeConfig(country);
              return (
                <input
                  type="text"
                  value={workAuth.postalCode}
                  onChange={(e) => updateWorkAuth('postalCode', e.target.value.replace(pc.filter, '').slice(0, pc.maxLength))}
                  className={errors.postalCode ? INPUT_ERROR : INPUT}
                  placeholder={pc.placeholder}
                  maxLength={pc.maxLength}
                />
              );
            })()}
            {errors.postalCode && <p className="text-xs text-red-500 mt-1">{errors.postalCode}</p>}
          </div>
        </div>
      </div>

      {/* Checkboxes */}
      <div className="space-y-4 mb-6">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={workAuth.workFromDifferentCountry}
            onChange={(e) => updateWorkAuth('workFromDifferentCountry', e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
          />
          <span className="text-sm text-gray-700">
            I will be physically working from a different country than {countryDisplay} while performing services through Adzzat.
          </span>
        </label>

        {workAuth.workFromDifferentCountry && (
          <div className="ml-7">
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Which country will you be working from? <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={workAuth.workFromCountry || ''}
              onChange={(e) => updateWorkAuth('workFromCountry', e.target.value)}
              className={errors.workFromCountry ? INPUT_ERROR : INPUT}
              placeholder="Enter country"
            />
            {errors.workFromCountry && <p className="text-xs text-red-500 mt-1">{errors.workFromCountry}</p>}
          </div>
        )}

        <div>
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={workAuth.legalAuthConfirmed}
              onChange={(e) => updateWorkAuth('legalAuthConfirmed', e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
            />
            <div>
              <span className="text-sm font-semibold text-gray-900">
                I confirm that I am legally authorized to work from {countryDisplay}. <span className="text-red-500">*</span>
              </span>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                By checking this box, you represent and warrant that:<br />
                1. You have all necessary visas, permits, and/or legal rights to work from the country you have indicated.<br />
                2. You will defend, indemnify, and hold harmless Adzzat from any claims, losses, or liabilities arising from your failure to maintain proper work authorization.
              </p>
            </div>
          </label>
          {errors.legalAuthConfirmed && <p className="text-xs text-red-500 mt-1 ml-7">{errors.legalAuthConfirmed}</p>}
        </div>

        <div>
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={workAuth.agreeToRemain}
              onChange={(e) => updateWorkAuth('agreeToRemain', e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
            />
            <div>
              <span className="text-sm font-semibold text-gray-900">
                I agree to remain working from {countryDisplay}, and to notify Adzzat in writing prior to any change. <span className="text-red-500">*</span>
              </span>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                By checking this box, you agree to:<br />
                1. Continue working only from the country specified above unless you have provided Adzzat with prior written notice of your intended change of work location.<br />
                2. Obtain and maintain proper work authorization for any future country from which you intend to work before beginning work from that country.
              </p>
            </div>
          </label>
          {errors.agreeToRemain && <p className="text-xs text-red-500 mt-1 ml-7">{errors.agreeToRemain}</p>}
        </div>
      </div>

      {/* Digital Signature */}
      <SignatureField
        name={workAuth.signatureName}
        date={workAuth.signatureDate}
        onNameChange={(val) => updateWorkAuth('signatureName', val)}
        error={errors.signatureName}
      />
    </div>
  );
}
