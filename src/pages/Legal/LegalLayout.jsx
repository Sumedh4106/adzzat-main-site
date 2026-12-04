import { Link } from 'react-router';

/**
 * Shared chrome for /privacy and /terms — narrow centred column,
 * back-to-home link, last-updated date in the header. Keeps the legal
 * pages visually distinct from the marketing surfaces so the user
 * understands they're reading policy, not pitch copy.
 */
export default function LegalLayout({ title, lastUpdated, children }) {
    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
                <Link
                    to="/"
                    className="text-xs text-gray-500 hover:text-brand-navy transition inline-flex items-center gap-1 mb-6"
                >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                    Back to home
                </Link>

                <header className="mb-8 pb-6 border-b border-gray-200">
                    <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
                    {lastUpdated ? (
                        <p className="text-xs text-gray-500 mt-2">
                            Last updated: {lastUpdated}
                        </p>
                    ) : null}
                </header>

                {/*
                  We use a vanilla div + utility classes for typography
                  rather than @tailwindcss/typography to keep the bundle
                  small. Markup inside `children` should be plain JSX
                  with these tag classes:
                    h2 → text-xl font-semibold mt-8 mb-3 text-gray-900
                    h3 → text-base font-semibold mt-6 mb-2 text-gray-900
                    p  → text-sm leading-relaxed text-gray-700 mb-4
                    ul → list-disc pl-6 text-sm text-gray-700 mb-4 space-y-1
                  Helpers below do this for the common cases.
                */}
                <article className="legal-content">{children}</article>

                <footer className="mt-12 pt-6 border-t border-gray-200 text-xs text-gray-500">
                    Questions about this page? Email{' '}
                    <a
                        href="mailto:contact@adzzat.com"
                        className="text-brand-navy hover:underline"
                    >
                        contact@adzzat.com
                    </a>
                    .
                </footer>
            </div>
        </div>
    );
}

/** Section heading helper (h2) used inside legal content blocks. */
export function H2({ children }) {
    return <h2 className="text-xl font-semibold mt-8 mb-3 text-gray-900">{children}</h2>;
}

/** Sub-section heading helper (h3). */
export function H3({ children }) {
    return <h3 className="text-base font-semibold mt-6 mb-2 text-gray-900">{children}</h3>;
}

/** Paragraph helper. */
export function P({ children }) {
    return <p className="text-sm leading-relaxed text-gray-700 mb-4">{children}</p>;
}

/** Bulleted list helper. Pass <li>…</li> children. */
export function UL({ children }) {
    return <ul className="list-disc pl-6 text-sm text-gray-700 mb-4 space-y-1">{children}</ul>;
}
