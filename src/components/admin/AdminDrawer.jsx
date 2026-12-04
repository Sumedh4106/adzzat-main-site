import React, { useEffect } from 'react';
import AdminIcon from './AdminIcon';

/**
 * AdminDrawer — slide-in side panel anchored to the right edge of the
 * viewport. Used for master/detail flows in the admin area (e.g. job →
 * applicants list) so the user always sees a clear "this opened" visual
 * cue rather than a panel quietly appearing somewhere off-screen.
 *
 * Behaviour:
 *   - Slides in from the right with a backdrop overlay.
 *   - Esc closes.
 *   - Clicking the backdrop closes (set dismissOnBackdrop={false} for
 *     destructive flows).
 *   - body scroll is locked while open.
 *   - On viewports below sm: takes the full screen (mobile-first).
 *
 * @param {{
 *   open: boolean,
 *   onClose: () => void,
 *   title?: React.ReactNode,
 *   subtitle?: React.ReactNode,
 *   width?: 'md' | 'lg' | 'xl' | '2xl',
 *   children?: React.ReactNode,
 *   footer?: React.ReactNode,
 *   dismissOnBackdrop?: boolean,
 * }} props
 */
export default function AdminDrawer({
    open,
    onClose,
    title,
    subtitle,
    width = 'xl',
    children,
    footer,
    dismissOnBackdrop = true,
}) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose && onClose();
        };
        document.addEventListener('keydown', onKey);
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prevOverflow;
        };
    }, [open, onClose]);

    const widthClass = {
        md: 'sm:max-w-md',
        lg: 'sm:max-w-2xl',
        xl: 'sm:max-w-3xl',
        '2xl': 'sm:max-w-5xl',
    }[width] || 'sm:max-w-3xl';

    return (
        <>
            {/* Backdrop */}
            <div
                className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                onClick={() => dismissOnBackdrop && onClose && onClose()}
                aria-hidden="true"
            />
            {/* Panel */}
            <aside
                role="dialog"
                aria-modal="true"
                aria-label={typeof title === 'string' ? title : 'Drawer'}
                className={`fixed inset-y-0 right-0 z-50 w-full ${widthClass} bg-white shadow-2xl transform transition-transform duration-200 ease-out flex flex-col ${open ? 'translate-x-0' : 'translate-x-full pointer-events-none'}`}
            >
                <header className="flex items-start gap-3 px-6 py-4 border-b border-gray-100 bg-white">
                    <div className="flex-1 min-w-0">
                        {typeof title === 'string' ? (
                            <h2 className="text-base font-bold text-gray-900 truncate">{title}</h2>
                        ) : title}
                        {subtitle ? (
                            typeof subtitle === 'string'
                                ? <p className="text-xs text-gray-500 mt-0.5 truncate">{subtitle}</p>
                                : <div className="text-xs text-gray-500 mt-0.5">{subtitle}</div>
                        ) : null}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="shrink-0 w-8 h-8 rounded-md flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                        aria-label="Close"
                    >
                        <AdminIcon name="x" className="w-4 h-4" />
                    </button>
                </header>

                <div className="flex-1 overflow-y-auto">
                    {children}
                </div>

                {footer ? (
                    <footer className="px-6 py-3 border-t border-gray-100 bg-gray-50">{footer}</footer>
                ) : null}
            </aside>
        </>
    );
}
