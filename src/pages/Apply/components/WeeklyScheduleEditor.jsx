const DAYS = [
  { key: 'sun', label: 'Su', full: 'Sunday' },
  { key: 'mon', label: 'Mo', full: 'Monday' },
  { key: 'tue', label: 'Tu', full: 'Tuesday' },
  { key: 'wed', label: 'We', full: 'Wednesday' },
  { key: 'thu', label: 'Th', full: 'Thursday' },
  { key: 'fri', label: 'Fr', full: 'Friday' },
  { key: 'sat', label: 'Sa', full: 'Saturday' },
];

const TIME_OPTIONS = [];
for (let h = 0; h < 24; h++) {
  for (const m of ['00', '30']) {
    const hour = String(h).padStart(2, '0');
    TIME_OPTIONS.push(`${hour}:${m}`);
  }
}

function formatTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'pm' : 'am';
  const h12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${h12}:${m}${ampm}`;
}

export default function WeeklyScheduleEditor({ schedule, onToggleDay, onUpdateDay, error }) {
  return (
    <div>
      <h3 className="text-base font-semibold text-gray-900 mb-1 flex items-center gap-2">
        <svg className="w-5 h-5 text-brand-navy" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        Working hours
      </h3>
      <p className="text-xs text-gray-500 mb-4">Select when you are typically available to work.</p>

      <div className="space-y-2">
        {DAYS.map(({ key, label, full }) => {
          const day = schedule[key];
          const isAvailable = day?.available;

          return (
            <div key={key} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onToggleDay(key)}
                className={`w-9 h-9 rounded-full text-sm font-bold flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                  isAvailable
                    ? 'bg-brand-navy text-white shadow-sm'
                    : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                }`}
                aria-label={`${full}: ${isAvailable ? 'Available' : 'Unavailable'}`}
              >
                {label}
              </button>

              {isAvailable ? (
                <div className="flex items-center gap-2 flex-1">
                  <select
                    value={day.start}
                    onChange={(e) => onUpdateDay(key, 'start', e.target.value)}
                    aria-label={`${full} start time`}
                    className="text-sm px-2 py-1.5 border border-gray-200 rounded-lg bg-white focus:ring-1 focus:ring-brand-navy outline-none"
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={t} value={t}>{formatTime(t)}</option>
                    ))}
                  </select>
                  <span className="text-gray-400">—</span>
                  <select
                    value={day.end}
                    onChange={(e) => onUpdateDay(key, 'end', e.target.value)}
                    aria-label={`${full} end time`}
                    className="text-sm px-2 py-1.5 border border-gray-200 rounded-lg bg-white focus:ring-1 focus:ring-brand-navy outline-none"
                  >
                    {TIME_OPTIONS.filter((t) => t > day.start).map((t) => (
                      <option key={t} value={t}>{formatTime(t)}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onToggleDay(key)}
                    className="p-1 text-gray-400 hover:text-red-500 transition cursor-pointer"
                    title="Mark unavailable"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              ) : (
                <span className="text-sm text-gray-400 flex items-center gap-1.5">
                  Unavailable
                  <button
                    type="button"
                    onClick={() => onToggleDay(key)}
                    className="p-1 text-gray-400 hover:text-brand-navy transition cursor-pointer"
                    title="Add hours"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                  </button>
                </span>
              )}
            </div>
          );
        })}
      </div>

      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </div>
  );
}
