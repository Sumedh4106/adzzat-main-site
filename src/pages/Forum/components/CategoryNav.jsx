import { Link, useLocation } from 'react-router';

/**
 * Sidebar category navigation. Used on every forum surface so users
 * can jump between categories without going back to the home feed.
 * "All discussions" points back to /community (no filter).
 *
 * @param {object} props
 * @param {Array<object>} props.categories
 * @param {string} [props.activeSlug]
 */
export default function CategoryNav({ categories = [], activeSlug }) {
    const location = useLocation();
    const search = location.search || '';

    return (
        <nav className="space-y-0.5" aria-label="Forum categories">
            <Link
                to={{ pathname: '/community', search: '' }}
                className={`block px-3 py-2 rounded-xl text-sm font-semibold transition ${activeSlug ? 'text-text-2 hover:bg-canvas-2 hover:text-ink' : 'bg-navy-tint text-navy-700'}`}
            >
                All discussions
            </Link>
            {categories.map((c) => {
                const isActive = activeSlug === c.slug;
                return (
                    <Link
                        key={c.id}
                        to={{ pathname: `/community/c/${c.slug}`, search }}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm transition ${isActive ? 'bg-navy-tint text-navy-700 font-semibold' : 'text-text-2 hover:bg-canvas-2 hover:text-ink'}`}
                    >
                        <span className="truncate">{c.name}</span>
                        {c.threadCount > 0 && (
                            <span className={`text-[11px] font-semibold tabular-nums shrink-0 ${isActive ? 'text-navy-700' : 'text-text-3'}`}>{c.threadCount}</span>
                        )}
                    </Link>
                );
            })}
        </nav>
    );
}
