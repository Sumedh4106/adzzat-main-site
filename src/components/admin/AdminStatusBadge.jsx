import React from 'react';

const STATUS_STYLES = {
    // Job statuses
    active: 'bg-green-50 text-green-700 border-green-200',
    draft: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    closed: 'bg-gray-100 text-gray-500 border-gray-200',
    // Company statuses
    pending_review: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    suspended: 'bg-red-50 text-red-700 border-red-200',
    merged: 'bg-purple-50 text-purple-700 border-purple-200',
    // Generic
    error: 'bg-red-50 text-red-700 border-red-200',
    success: 'bg-green-50 text-green-700 border-green-200',
    info: 'bg-blue-50 text-blue-700 border-blue-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    neutral: 'bg-gray-100 text-gray-600 border-gray-200',
};

const STATUS_LABELS = {
    pending_review: 'Pending Review',
    active: 'Active',
    draft: 'Draft',
    closed: 'Closed',
    suspended: 'Suspended',
    merged: 'Merged',
};

/**
 * AdminStatusBadge — uniform colored pill for any status string.
 * Falls back to "neutral" styling for unknown values so the badge never
 * disappears on a typo.
 *
 * @param {{status: string, label?: string, className?: string, dot?: boolean}} props
 */
export default function AdminStatusBadge({ status, label, className = '', dot = false }) {
    const key = (status || 'neutral').toLowerCase();
    const style = STATUS_STYLES[key] || STATUS_STYLES.neutral;
    const text = label || STATUS_LABELS[key] || status;
    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold border ${style} ${className}`}
        >
            {dot ? <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" /> : null}
            {text}
        </span>
    );
}
