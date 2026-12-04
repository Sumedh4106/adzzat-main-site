const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(val) {
  if (!val) return '';
  const d = new Date(val + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return val;
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export default function SignatureField({ name, date, onNameChange, error }) {
  return (
    <div className="mt-8 pt-6 border-t border-gray-200">
      <h3 className="text-base font-semibold text-gray-900 mb-1">Digital signature</h3>
      <p className="text-xs text-gray-500 mb-4">Please provide your digital signature to confirm your agreement.</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Full name <span className="text-red-500">*</span></label>
          <input
            type="text"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            className={`w-full text-sm p-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400 ${error ? 'border-red-300' : 'border-gray-200'}`}
            placeholder="Your full name"
          />
          {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Signature</label>
          <div className="w-full text-sm p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-500 italic font-serif text-lg min-h-[44px] flex items-center">
            {name || <span className="text-gray-300 not-italic font-sans text-sm">Your name appears here</span>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Date</label>
          <div className="w-full text-sm p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-600 min-h-[44px] flex items-center">
            {formatDate(date)}
          </div>
        </div>
      </div>
    </div>
  );
}
