import { useState, useRef, useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseMonthValue(val) {
  if (!val) return { year: null, month: null };
  const [y, m] = val.split('-');
  const year = parseInt(y, 10);
  const month = parseInt(m, 10);
  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) return { year: null, month: null };
  return { year, month };
}

function formatMonthValue(year, month) {
  if (!year || !month) return '';
  return `${year}-${String(month).padStart(2, '0')}`;
}

function formatDisplay(val) {
  if (!val) return '';
  const { year, month } = parseMonthValue(val);
  if (!year || !month) return val;
  return `${MONTH_SHORT[month - 1]} ${year}`;
}

/**
 * Custom month picker matching Adzzat design system.
 * Value format: "YYYY-MM" (same as <input type="month">)
 */
export default function MonthPicker({
  value = '',
  onChange,
  placeholder = 'Select month...',
  disabled = false,
  error = false,
  className,
}) {
  const [open, setOpen] = useState(false);
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const minViewYear = currentYear - 50;
  const { year: selectedYear, month: selectedMonth } = parseMonthValue(value);
  const [viewYear, setViewYear] = useState(selectedYear || currentYear);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (open && selectedYear) setViewYear(selectedYear);
  }, [open, selectedYear]);

  const handleSelect = (month) => {
    onChange?.(formatMonthValue(viewYear, month));
    setOpen(false);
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
        <svg
          className={cn('w-4 h-4 text-gray-400 shrink-0 transition-transform', open && 'rotate-180')}
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg p-3">
          {/* Year navigation */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewYear((y) => Math.max(y - 1, minViewYear))}
              disabled={viewYear <= minViewYear}
              className={cn('p-1.5 rounded-md transition', viewYear <= minViewYear ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100 cursor-pointer')}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
            </button>
            <span className="text-sm font-semibold text-gray-900">{viewYear}</span>
            <button
              type="button"
              onClick={() => setViewYear((y) => Math.min(y + 1, currentYear))}
              disabled={viewYear >= currentYear}
              className={cn('p-1.5 rounded-md transition', viewYear >= currentYear ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100 cursor-pointer')}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>

          {/* Month grid */}
          <div className="grid grid-cols-3 gap-1">
            {MONTHS.map((name, i) => {
              const monthNum = i + 1;
              const isSelected = selectedYear === viewYear && selectedMonth === monthNum;
              const isFuture = viewYear > currentYear || (viewYear === currentYear && monthNum > new Date().getMonth() + 1);
              return (
                <button
                  key={name}
                  type="button"
                  disabled={isFuture}
                  onClick={() => handleSelect(monthNum)}
                  className={cn(
                    'px-2 py-2 rounded-md text-xs font-medium transition cursor-pointer',
                    isSelected
                      ? 'bg-brand-navy text-white shadow-sm'
                      : isFuture
                        ? 'text-gray-300 cursor-not-allowed'
                        : 'text-gray-700 hover:bg-brand-navy/5 hover:text-brand-navy',
                  )}
                >
                  {MONTH_SHORT[i]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
