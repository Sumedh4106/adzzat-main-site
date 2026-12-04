import React from 'react';
import AdminIcon from './AdminIcon';

/**
 * AdminEmptyState — uniform "no rows / loading / error" panel for admin
 * tables. Picks the right icon + tone from `kind` so each page doesn't
 * roll its own.
 *
 * @param {{
 *   kind?: 'empty' | 'loading' | 'error',
 *   title?: string,
 *   message?: string,
 *   icon?: React.ReactNode,
 *   action?: React.ReactNode,
 * }} props
 */
export default function AdminEmptyState({ kind = 'empty', title, message, icon, action }) {
    const def = DEFAULTS[kind] || DEFAULTS.empty;
    return (
        <div className="bg-white rounded-xl border border-gray-100 px-6 py-12 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-gray-50 flex items-center justify-center text-gray-400 mb-3">
                {icon || def.icon}
            </div>
            <h3 className="text-base font-semibold text-gray-900">{title || def.title}</h3>
            {message ? <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">{message}</p> : null}
            {action ? <div className="mt-4">{action}</div> : null}
        </div>
    );
}

const DEFAULTS = {
    empty: {
        title: 'Nothing to show',
        icon: <AdminIcon name="inbox" className="w-6 h-6" />,
    },
    loading: {
        title: 'Loading…',
        icon: (
            <svg className="w-6 h-6 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
        ),
    },
    error: {
        title: 'Something went wrong',
        icon: <AdminIcon name="exclamation" className="w-6 h-6 text-red-400" />,
    },
};
