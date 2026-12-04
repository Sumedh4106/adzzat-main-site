import AutoFillBadge from '../../../components/ui/AutoFillBadge';

const INPUT = 'w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400';
const INPUT_ERROR = 'w-full text-sm p-3 bg-white border border-red-300 rounded-lg outline-none focus:ring-1 focus:ring-red-400 focus:border-red-400 transition placeholder-gray-400';

export default function OnboardingAboutStep({ form, updateForm, errors, userEmail, autoFilledFields }) {
  return (
    <div>
      <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">About You</h2>
      <p className="text-sm text-gray-500 mb-2">This helps us create your expert profile.</p>
      <p className="text-gray-400 mb-8 border-b border-gray-100 pb-6 text-xs">Fields marked * are required.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">First Name <span className="text-red-500">*</span> <AutoFillBadge visible={autoFilledFields?.has('firstName')} /></label>
          <input type="text" value={form.firstName} onChange={(e) => updateForm('firstName', e.target.value)} className={errors.firstName ? INPUT_ERROR : INPUT} placeholder="John" />
          {errors.firstName && <p className="text-xs text-red-500 mt-1">{errors.firstName}</p>}
        </div>
        <div>
          <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">Last Name <span className="text-red-500">*</span> <AutoFillBadge visible={autoFilledFields?.has('lastName')} /></label>
          <input type="text" value={form.lastName} onChange={(e) => updateForm('lastName', e.target.value)} className={errors.lastName ? INPUT_ERROR : INPUT} placeholder="Doe" />
          {errors.lastName && <p className="text-xs text-red-500 mt-1">{errors.lastName}</p>}
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Email Address</label>
          <input disabled type="text" value={userEmail || ''} className="w-full text-sm p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-400 outline-none" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Designation <span className="text-gray-400 font-normal">(optional)</span></label>
          <input type="text" value={form.designation} onChange={(e) => updateForm('designation', e.target.value)} className={INPUT} placeholder="e.g. AI Specialist" />
        </div>
        <div className="md:col-span-2">
          <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">Phone number <span className="text-red-500">*</span> <AutoFillBadge visible={autoFilledFields?.has('phoneNumber')} /></label>
          <div className="flex gap-2">
            <input
              type="text"
              value={form.phoneCountryCode}
              onChange={(e) => { const raw = e.target.value; const v = raw.startsWith('+') ? raw : '+' + raw.replace(/[^0-9]/g, ''); if (/^\+\d{0,4}$/.test(v)) updateForm('phoneCountryCode', v); }}
              className="w-16 text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy transition placeholder-gray-400 text-center"
              placeholder="+91"
              maxLength={5}
            />
            <input
              type="tel"
              inputMode="numeric"
              value={form.phoneNumber}
              onChange={(e) => updateForm('phoneNumber', e.target.value.replace(/\D/g, '').slice(0, 15))}
              className={`flex-1 text-sm p-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-brand-navy transition placeholder-gray-400 ${errors.phoneNumber ? 'border-red-300' : 'border-gray-200'}`}
              placeholder="Phone number"
              maxLength={15}
            />
          </div>
          {errors.phoneNumber && <p className="text-xs text-red-500 mt-1">{errors.phoneNumber}</p>}
        </div>
      </div>
    </div>
  );
}
