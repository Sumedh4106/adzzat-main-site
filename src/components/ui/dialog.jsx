import { useState, useEffect, useRef, useCallback, useId } from 'react';

/**
 * Accessible modal shell: backdrop + centered panel with `role="dialog"`,
 * `aria-modal`, a labelled title, initial focus, a Tab focus-trap, and
 * Escape / backdrop-click to close. Render arbitrary content as children
 * (e.g. a form); ConfirmDialog is the canned confirm/cancel variant, this
 * is the general-purpose one for custom dialog bodies.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {string} props.title - accessible dialog label (rendered as the heading)
 * @param {React.ReactNode} [props.description]
 * @param {boolean} [props.busy] - when true, Escape / backdrop dismissal is disabled
 * @param {string} [props.maxWidth] - tailwind max-w utility (default max-w-md)
 * @param {React.ReactNode} props.children
 */
export default function Dialog({ open, onClose, title, description, busy = false, maxWidth = 'max-w-md', children }) {
  const [visible, setVisible] = useState(false);
  const dialogRef = useRef(null);
  const titleId = useId();

  // Enter transition: flip `visible` on the next frame after opening; reset it
  // in cleanup when closing (cleanup callbacks may setState; the effect body
  // must not, per react-hooks/set-state-in-effect).
  useEffect(() => {
    if (!open) return undefined;
    const id = requestAnimationFrame(() => setVisible(true));
    return () => { cancelAnimationFrame(id); setVisible(false); };
  }, [open]);

  const getFocusable = useCallback(() => {
    if (!dialogRef.current) return [];
    return Array.from(
      dialogRef.current.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]):not([disabled])'
      )
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      const f = getFocusable();
      if (f.length > 0) f[0].focus();
    });

    const handler = (e) => {
      if (e.key === 'Escape' && !busy) { onClose?.(); return; }
      if (e.key === 'Tab') {
        const f = getFocusable();
        if (f.length === 0) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, busy, onClose, getFocusable]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}
      role="presentation"
      onClick={() => { if (!busy) onClose?.(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`bg-white rounded-2xl shadow-2xl w-full ${maxWidth} p-5 md:p-6 transition-all duration-200 ${visible ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id={titleId} className="font-display text-lg font-semibold text-ink">{title}</h3>
        {description && <p className="text-sm text-text-2 mt-1">{description}</p>}
        {children}
      </div>
    </div>
  );
}
