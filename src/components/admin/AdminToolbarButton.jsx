import React from 'react';

/**
 * AdminToolbarButton — uniform pill button used in admin page headers
 * and toolbars. `variant` picks the colour treatment, `size` tunes the
 * padding so the button matches input field heights.
 *
 * @param {{
 *   children: React.ReactNode,
 *   onClick?: () => void,
 *   variant?: 'primary' | 'secondary' | 'ghost' | 'danger',
 *   size?: 'sm' | 'md',
 *   disabled?: boolean,
 *   icon?: React.ReactNode,
 *   type?: string,
 *   className?: string,
 *   title?: string,
 *   ariaLabel?: string,
 * }} props
 */
export default function AdminToolbarButton({
    children,
    onClick,
    variant = 'secondary',
    size = 'md',
    disabled = false,
    icon,
    type = 'button',
    className = '',
    title,
    ariaLabel,
}) {
    const sizeCls = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm';
    const variants = {
        primary: 'bg-brand-navy text-white border border-brand-navy hover:bg-brand-navy-light',
        secondary: 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 hover:border-gray-300',
        ghost: 'bg-transparent text-gray-600 hover:bg-gray-100 border border-transparent',
        danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
    };
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            title={title}
            aria-label={ariaLabel || title}
            className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${sizeCls} ${variants[variant]} ${className}`}
        >
            {icon ? <span className="shrink-0">{icon}</span> : null}
            {children}
        </button>
    );
}
