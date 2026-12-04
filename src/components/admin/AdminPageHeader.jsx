import React from 'react';

/**
 * AdminPageHeader — uniform top of page: breadcrumb (optional), title +
 * subtitle on the left, action buttons on the right.
 *
 * @param {{
 *   title: string,
 *   subtitle?: string,
 *   icon?: React.ReactNode,
 *   actions?: React.ReactNode,
 *   breadcrumbs?: { label: string, href?: string }[],
 * }} props
 */
export default function AdminPageHeader({ title, subtitle, icon, actions, breadcrumbs }) {
    return (
        <header className="mb-6">
            {breadcrumbs && breadcrumbs.length > 0 ? (
                <nav className="flex items-center gap-1 text-xs text-gray-500 mb-2" aria-label="breadcrumb">
                    {breadcrumbs.map((crumb, i) => (
                        <React.Fragment key={i}>
                            {i > 0 ? <span className="text-gray-300">/</span> : null}
                            {crumb.href ? (
                                <a href={crumb.href} className="hover:text-brand-navy">{crumb.label}</a>
                            ) : (
                                <span>{crumb.label}</span>
                            )}
                        </React.Fragment>
                    ))}
                </nav>
            ) : null}
            <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                    {icon ? (
                        <div className="w-10 h-10 bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center text-brand-navy">
                            {icon}
                        </div>
                    ) : null}
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 leading-tight">{title}</h1>
                        {subtitle ? <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p> : null}
                    </div>
                </div>
                {actions ? <div className="flex items-center gap-2 flex-wrap">{actions}</div> : null}
            </div>
        </header>
    );
}
