import { useState, useRef, useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseDate(val) {
  if (!val) return null;
  const d = new Date(val + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplay(val) {
  const d = parseDate(val);
  if (!d) return '';
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year, month) {
  return new Date(year, month, 1).getDay();
}

/**
 * Custom calendar date picker matching Adzzat design system.
 * Value format: "YYYY-MM-DD"
 */
export default function DatePicker({
  value = '',
  onChange,
  placeholder = 'Select date...',
  disabled = false,
  error = false,
  maxDate,
  className,
}) {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const parsed = parseDate(value);
  const today = new Date();
  const maxParsed = maxDate ? parseDate(maxDate) : null;
  const maxYear = maxParsed ? maxParsed.getFullYear() : today.getFullYear();
  const minYear = maxYear - 120;

  const [viewYear, setViewYear] = useState(parsed?.getFullYear() || today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.getMonth() ?? today.getMonth());
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Sync the calendar view to the selected date only when the popover opens
  // (or the selected date actually changes). Depending on `parsed` directly
  // would fire on every render — parseDate() returns a fresh Date each time
  // — and stomp user-driven viewMonth/viewYear changes, locking them to the
  // originally-selected month after the first pick.
  useEffect(() => {
    if (!open) return;
    const d = parseDate(value);
    if (d) {
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
    if (wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      setDropUp(rect.bottom + 300 > window.innerHeight);
    }
  }, [open, value]);

  const calendarDays = useMemo(() => {
    const daysInMonth = getDaysInMonth(viewYear, viewMonth);
    const firstDay = getFirstDayOfWeek(viewYear, viewMonth);
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
    if (prevY < minYear) return;
    if (viewMonth === 0) { setViewMonth(11); setViewYear(prevY); }
    else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    const nextM = viewMonth === 11 ? 0 : viewMonth + 1;
    const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
    if (nextY > maxYear) return;
    if (maxParsed && new Date(nextY, nextM, 1) > maxParsed) return;
    setViewMonth(nextM);
    if (viewMonth === 11) setViewYear(nextY);
  };

  const handleSelect = (day) => {
    const d = new Date(viewYear, viewMonth, day);
    onChange?.(formatISO(d));
    setOpen(false);
  };

  const isSelected = (day) => {
    if (!parsed || !day) return false;
    return parsed.getFullYear() === viewYear && parsed.getMonth() === viewMonth && parsed.getDate() === day;
  };

  const isDisabled = (day) => {
    if (!day) return true;
    if (maxParsed) {
      const d = new Date(viewYear, viewMonth, day);
      return d > maxParsed;
    }
    return false;
  };

  const isToday = (day) => {
    if (!day) return false;
    return today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === day;
  };

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className={cn(
          'w-full text-sm p-3 bg-white border rounded-lg outline-none transition flex items-center justify-between gap-2 text-left',
          'focus:ring-1 focus:ring-brand-navy focus:border-brand-navy',
          error ? 'border-red-300' : 'border-gray-200',
          disabled && 'opacity-50 cursor-not-allowed bg-gray-50',
          !disabled && 'cursor-pointer hover:border-gray-300',
        )}
      >
        <span className={value ? 'text-gray-900' : 'text-gray-400'}>
          {value ? formatDisplay(value) : placeholder}
        </span>
        <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </button>

      {open && (
        <div className={cn('absolute z-50 bg-white border border-gray-200 rounded-xl shadow-lg p-3 w-[280px]', dropUp ? 'bottom-full mb-1' : 'mt-1')}>
          {/* Month/Year navigation */}
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={prevMonth} className="p-1.5 rounded-md hover:bg-gray-100 text-gray-500 transition cursor-pointer">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
            </button>
            <div className="flex items-center gap-1">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="text-sm font-semibold text-gray-900 bg-transparent border-none outline-none cursor-pointer hover:text-brand-navy transition appearance-none pr-0"
                style={{ backgroundImage: 'none' }}
              >
                {MONTH_FULL.map((m, i) => (
                  <option key={m} value={i}>{m}</option>
                ))}
              </select>
              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="text-sm font-semibold text-gray-900 bg-transparent border-none outline-none cursor-pointer hover:text-brand-navy transition appearance-none"
                style={{ backgroundImage: 'none' }}
              >
                {Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <button type="button" onClick={nextMonth} className="p-1.5 rounded-md hover:bg-gray-100 text-gray-500 transition cursor-pointer">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1">
            {DAY_LABELS.map((d) => (
              <div key={d} className="text-center text-[10px] font-semibold text-gray-400 py-1">{d}</div>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7">
            {calendarDays.map((day, i) => (
              <button
                key={i}
                type="button"
                disabled={isDisabled(day)}
                onClick={() => day && !isDisabled(day) && handleSelect(day)}
                className={cn(
                  'w-9 h-9 rounded-lg text-xs font-medium flex items-center justify-center transition',
                  !day && 'invisible',
                  day && isSelected(day) && 'bg-brand-navy text-white shadow-sm',
                  day && !isSelected(day) && isToday(day) && 'ring-1 ring-brand-navy/30 text-brand-navy font-bold',
                  day && !isSelected(day) && !isToday(day) && !isDisabled(day) && 'text-gray-700 hover:bg-brand-navy/5 cursor-pointer',
                  day && isDisabled(day) && 'text-gray-300 cursor-not-allowed',
                )}
              >
                {day}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
