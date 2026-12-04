import React from 'react';

/**
 * AdminStatsBar — uniform metric tiles row at the top of admin pages.
 * Cards collapse to 2 cols on mobile, 4 on desktop.
 *
 * @param {{stats: Array<{label: string, value: React.ReactNode, hint?: string, icon?: React.ReactNode, tone?: 'default'|'success'|'warning'|'danger'|'info'}>}} props
 */
export default function AdminStatsBar({ stats }) {
    if (!stats || stats.length === 0) return null;
    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            {stats.map((s, i) => (
                <div
                    key={i}
                    className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm hover:shadow transition"
                >
                    <div className="flex items-center gap-2 mb-1.5">
                        {s.icon ? (
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${toneIconClasses(s.tone)}`}>
                                {s.icon}
                            </div>
                        ) : null}
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">{s.label}</span>
                    </div>
                    <div className="text-2xl font-bold text-gray-900 leading-tight">{s.value}</div>
                    {s.hint ? <div className="text-xs text-gray-400 mt-0.5">{s.hint}</div> : null}
                </div>
            ))}
        </div>
    );
}

function toneIconClasses(tone) {
    switch (tone) {
        case 'success': return 'bg-green-50 text-green-600';
        case 'warning': return 'bg-yellow-50 text-yellow-600';
        case 'danger': return 'bg-red-50 text-red-600';
        case 'info': return 'bg-blue-50 text-blue-600';
        default: return 'bg-brand-navy/10 text-brand-navy';
    }
}
