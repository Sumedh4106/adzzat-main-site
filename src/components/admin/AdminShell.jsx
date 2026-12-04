import React from 'react';

/**
 * AdminShell — uniform page wrapper for every admin page.
 * Sets the brand background, max-width container, and consistent padding
 * so AdminJobs, AdminCompanies, AdminAnalytics, AdminRanker all line up.
 *
 * @param {{children: React.ReactNode, maxWidth?: string}} props
 */
export default function AdminShell({ children, maxWidth = 'max-w-7xl' }) {
    return (
        <div className="min-h-screen bg-[#F8F9FB] selection:bg-brand-navy selection:text-white">
            <div className={`${maxWidth} mx-auto px-4 sm:px-6 py-6 sm:py-8`}>{children}</div>
        </div>
    );
}
