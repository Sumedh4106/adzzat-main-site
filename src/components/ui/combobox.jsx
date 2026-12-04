import { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';

/**
 * Reusable searchable combobox (select + filter).
 *
 * Props:
 *  - options        {string[]}         List of selectable values
 *  - value          {string}           Currently selected value
 *  - onChange        {(val: string) => void}  Called when selection changes
 *  - placeholder    {string}           Input placeholder text
 *  - allowCustom    {boolean}          Whether to allow typing a custom value not in the list (default: false)
 *  - customLabel    {string}           Label for the "Other" option when allowCustom is true (default: "Other")
 *  - disabled       {boolean}          Disable the input
 *  - className      {string}           Additional classes for the wrapper
 *  - inputClassName {string}           Additional classes for the input element
 *  - error          {boolean}          Whether to show error styling
 *  - emptyMessage   {string}           Message when no options match (default: "No results found")
 */
export default function Combobox({
  options = [],
  value = '',
  onChange,
  placeholder = 'Search...',
  allowCustom = false,
  customLabel = 'Other',
  disabled = false,
  className,
  inputClassName,
  error = false,
  emptyMessage = 'No results found',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const isCustomValue = value && !options.includes(value);
  const displayValue = open ? query : (value || '');

  const filtered = query.trim()
    ? options.filter((opt) => opt.toLowerCase().includes(query.toLowerCase()))
    : options;

  const showCustomOption = allowCustom && query.trim() && !options.some(
    (opt) => opt.toLowerCase() === query.trim().toLowerCase()
  );

  const totalItems = filtered.length + (showCustomOption ? 1 : 0);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
        setQuery('');
        setHighlightIndex(-1);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Scroll highlighted item into view
  useEffect(() => {
    if (highlightIndex >= 0 && listRef.current) {
      const items = listRef.current.querySelectorAll('[data-combobox-item]');
      items[highlightIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightIndex]);

  const handleSelect = useCallback((val) => {
    onChange?.(val);
    setOpen(false);
    setQuery('');
    setHighlightIndex(-1);
  }, [onChange]);

  const handleInputFocus = () => {
    if (disabled) return;
    setOpen(true);
    setQuery(isCustomValue ? value : '');
  };

  const handleInputChange = (e) => {
    const v = e.target.value;
    setQuery(v);
    setHighlightIndex(-1);
    if (!open) setOpen(true);

    // If allowCustom and user is typing, update value live
    if (allowCustom) {
      onChange?.(v);
    }
  };

  const handleKeyDown = (e) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIndex >= 0 && highlightIndex < filtered.length) {
        handleSelect(filtered[highlightIndex]);
      } else if (showCustomOption && highlightIndex === filtered.length) {
        handleSelect(query.trim());
      } else if (filtered.length === 1) {
        handleSelect(filtered[0]);
      } else if (allowCustom && query.trim()) {
        handleSelect(query.trim());
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
      setHighlightIndex(-1);
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-autocomplete="list"
          value={displayValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={placeholder}
          className={cn(
            'w-full text-sm p-3 bg-white border rounded-lg outline-none transition placeholder-gray-400',
            'focus:ring-1 focus:ring-brand-navy focus:border-brand-navy',
            error
              ? 'border-red-300 focus:ring-red-400 focus:border-red-400'
              : 'border-gray-200',
            disabled && 'opacity-50 cursor-not-allowed bg-gray-50',
            inputClassName,
          )}
        />
        <svg
          className={cn(
            'absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none transition-transform',
            open && 'rotate-180',
          )}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {open && (
        <ul
          ref={listRef}
          role="listbox"
          className="absolute z-50 mt-1 w-full max-h-60 overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg py-1 text-sm"
        >
          {filtered.length === 0 && !showCustomOption && (
            <li className="px-3 py-2 text-gray-400 select-none">{emptyMessage}</li>
          )}

          {filtered.map((opt, i) => {
            const isSelected = opt === value;
            const isHighlighted = i === highlightIndex;
            return (
              <li
                key={opt}
                data-combobox-item
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightIndex(i)}
                onMouseDown={(e) => {
                  e.preventDefault(); // prevent input blur
                  handleSelect(opt);
                }}
                className={cn(
                  'px-3 py-2 cursor-pointer select-none flex items-center justify-between transition-colors',
                  isHighlighted && 'bg-brand-navy/5',
                  isSelected && !isHighlighted && 'bg-brand-navy/5',
                )}
              >
                <span className={cn(isSelected && 'font-semibold text-brand-navy')}>
                  {opt}
                </span>
                {isSelected && (
                  <svg className="w-4 h-4 text-brand-navy shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </li>
            );
          })}

          {showCustomOption && (
            <li
              data-combobox-item
              role="option"
              aria-selected={false}
              onMouseEnter={() => setHighlightIndex(filtered.length)}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(query.trim());
              }}
              className={cn(
                'px-3 py-2 cursor-pointer select-none border-t border-gray-100 text-gray-600',
                highlightIndex === filtered.length && 'bg-brand-navy/5',
              )}
            >
              <span className="text-brand-navy font-medium">{customLabel}:</span>{' '}
              <span className="text-gray-900">"{query.trim()}"</span>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
