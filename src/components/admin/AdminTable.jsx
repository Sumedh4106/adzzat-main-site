import React from 'react';
import AdminIcon from './AdminIcon';

/**
 * AdminTable — wrapper that gives every admin table the same border /
 * shadow / hover / sticky-header look. Pass children as raw JSX
 * (<thead>, <tbody>, etc.) — the wrapper just adds the chrome.
 *
 * @param {{children: React.ReactNode, dense?: boolean, className?: string}} props
 */
export default function AdminTable({ children, dense = false, className = '' }) {
    return (
        <div className={`bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden ${className}`}>
            <div className="overflow-x-auto">
                <table className={`min-w-full ${dense ? 'text-xs' : 'text-sm'}`}>{children}</table>
            </div>
        </div>
    );
}

/**
 * AdminTH — uniform table header cell with sort affordance.
 */
export function AdminTH({ children, sortable = false, active = false, direction = 'desc', onClick, className = '' }) {
    return (
        <th
            scope="col"
            onClick={sortable ? onClick : undefined}
            className={`px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500 ${sortable ? 'cursor-pointer select-none hover:text-gray-700' : ''} ${className}`}
        >
            <span className="inline-flex items-center gap-1">
                {children}
                {sortable ? (
                    <AdminIcon
                        name={direction === 'asc' ? 'chevron-up' : 'chevron-down'}
                        className={`w-3 h-3 ${active ? 'text-brand-navy' : 'text-gray-300'}`}
                    />
                ) : null}
            </span>
        </th>
    );
}

export function AdminTR({ children, hover = true, className = '', onClick }) {
    return (
        <tr
            onClick={onClick}
            className={`border-t border-gray-100 ${hover ? 'hover:bg-gray-50/80' : ''} ${onClick ? 'cursor-pointer' : ''} ${className}`}
        >
            {children}
        </tr>
    );
}

export function AdminTD({ children, className = '', truncate = false, align = 'left' }) {
    const alignCls = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : '';
    return (
        <td className={`px-4 py-2.5 text-gray-700 ${truncate ? 'max-w-[240px] truncate' : ''} ${alignCls} ${className}`}>
            {children}
        </td>
    );
}
