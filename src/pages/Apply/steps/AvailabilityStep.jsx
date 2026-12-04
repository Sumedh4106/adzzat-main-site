import Combobox from '@/components/ui/combobox';
import WeeklyScheduleEditor from '../components/WeeklyScheduleEditor';

const START_OPTIONS = [
  'Immediately',
  'Within 1 week',
  'Within 2 weeks',
  'Within 1 month',
  'Within 2 months',
  'More than 2 months',
];

// Build timezone list from Intl API
const TIMEZONE_OPTIONS = (() => {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    // Fallback for older browsers
    return [
      'Asia/Kolkata', 'America/New_York', 'America/Chicago', 'America/Denver',
      'America/Los_Angeles', 'America/Phoenix', 'America/Anchorage',
      'America/Toronto', 'America/Vancouver', 'America/Mexico_City',
      'America/Argentina/Buenos_Aires', 'America/Bogota', 'America/Sao_Paulo',
      'Pacific/Honolulu', 'Pacific/Auckland', 'Pacific/Fiji',
      'Europe/London', 'Europe/Berlin', 'Europe/Paris', 'Europe/Madrid',
      'Europe/Rome', 'Europe/Amsterdam', 'Europe/Moscow',
      'Asia/Dubai', 'Asia/Karachi', 'Asia/Dhaka', 'Asia/Bangkok',
      'Asia/Hong_Kong', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Seoul',
      'Asia/Singapore', 'Asia/Jakarta',
      'Africa/Cairo', 'Africa/Lagos', 'Africa/Johannesburg',
      'Australia/Sydney', 'Australia/Melbourne', 'Australia/Perth',
    ];
  }
})();

const INPUT = 'w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400';
const INPUT_ERROR = 'w-full text-sm p-3 bg-white border border-red-300 rounded-lg outline-none focus:ring-1 focus:ring-red-400 focus:border-red-400 transition placeholder-gray-400';

const DAY_LABELS = {
  sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat',
};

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
 * AvailabilityStep — `mode='full'` shows the editable form;
 * `mode='condensed'` shows a read-only summary of the user's saved
 * availability profile (hours, timezone, weekly schedule). Per the
 * latest UX direction, when both work-auth and availability profiles
 * exist the user only re-enters the digital signature.
 */
export default function AvailabilityStep({
  availability,
  updateAvailability,
  updateScheduleDay,
  toggleDayAvailability,
  errors,
  mode = 'full',
  profileUpdatedAt = null,
  onEditDetails = null,
}) {
  if (mode === 'condensed') {
    const months = monthsSince(profileUpdatedAt);
    const isStale = typeof months === 'number' && months >= STALE_PROFILE_MONTHS;
    const availableDays = Object.entries(availability.weeklySchedule || {})
      .filter(([, v]) => v?.available)
      .map(([k]) => DAY_LABELS[k] || k);

    return (
      <div>
        <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Availability</h2>
        <p className="text-brand-navy text-sm mb-4">
          Using your saved availability. You can adjust it any time from your profile settings.
        </p>

        {isStale && (
          <div
            role="status"
            data-testid="availability-stale-banner"
            className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
          >
            <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <span>
              Last updated {months} month{months === 1 ? '' : 's'} ago. Confirm your availability is still accurate before submitting.
            </span>
          </div>
        )}

        <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-gray-400">Saved availability</p>
              <h3 className="text-base font-semibold text-gray-900 mt-1">Your typical schedule</h3>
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
              <dt className="text-xs text-gray-500">Available to start</dt>
              <dd className="text-gray-900 font-medium mt-0.5">{availability.startAvailability || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Hours per week</dt>
              <dd className="text-gray-900 font-medium mt-0.5">{availability.hoursPerWeek || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-gray-500">Timezone</dt>
              <dd className="text-gray-900 font-medium mt-0.5">{availability.timezone || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-gray-500">Working days</dt>
              <dd className="text-gray-900 font-medium mt-0.5">
                {availableDays.length > 0 ? availableDays.join(', ') : 'No days selected'}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Availability</h2>
      <p className="text-brand-navy text-sm mb-8">
        Please confirm your typical work hours so we can plan and match you with the right opportunities.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">
            Availability to start <span className="text-red-500">*</span>
          </label>
          <p className="text-xs text-gray-500 mb-2">How soon you could begin a new role if offered</p>
          <Combobox
            options={START_OPTIONS}
            value={availability.startAvailability}
            onChange={(val) => updateAvailability('startAvailability', val)}
            placeholder="Select..."
            error={!!errors.startAvailability}
          />
          {errors.startAvailability && <p className="text-xs text-red-500 mt-1">{errors.startAvailability}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">
            Preferred time commitment <span className="text-red-500">*</span>
          </label>
          <p className="text-xs text-gray-500 mb-2">Ideal number of hours you'd like to work each week</p>
          <input
            type="number"
            min="1"
            max="80"
            value={availability.hoursPerWeek}
            onChange={(e) => updateAvailability('hoursPerWeek', e.target.value === '' ? '' : Number(e.target.value))}
            className={errors.hoursPerWeek ? INPUT_ERROR : INPUT}
            placeholder="Ex: 40"
          />
          {errors.hoursPerWeek && <p className="text-xs text-red-500 mt-1">{errors.hoursPerWeek}</p>}
        </div>
      </div>

      <div className="mb-8">
        <label className="block text-xs font-medium text-gray-700 mb-1.5">
          Timezone <span className="text-red-500">*</span>
        </label>
        <p className="text-xs text-gray-500 mb-2">Select the time zone you primarily work from. This will be used to interpret your weekly availability hours.</p>
        <Combobox
          options={TIMEZONE_OPTIONS}
          value={availability.timezone}
          onChange={(val) => updateAvailability('timezone', val)}
          placeholder="Search timezone..."
          error={!!errors.timezone}
          emptyMessage="No timezone found"
        />
        {errors.timezone && <p className="text-xs text-red-500 mt-1">{errors.timezone}</p>}
      </div>

      <WeeklyScheduleEditor
        schedule={availability.weeklySchedule}
        onToggleDay={toggleDayAvailability}
        onUpdateDay={updateScheduleDay}
        error={errors.weeklySchedule}
      />

      <p className="mt-6 text-xs text-gray-400">
        Please confirm your availability to proceed. You'll be able to change it later in settings.
      </p>
    </div>
  );
}
