import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { PencilSquareIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useAppAuth } from '../../context/AuthContext';
import { listForumCategories, listForumThreads, listForumTags } from '../../api/forum';
import SEO from '../../components/SEO';
import ThreadCard from './components/ThreadCard';
import StaggerGrid from '../../components/motion/StaggerGrid';
import CategoryNav from './components/CategoryNav';
import { HotIcon, NewIcon, TopIcon } from './components/SortIcons';

// Icons animate on click: flame flares (Hot), stars twinkle (New),
// trend line draws itself (Top). See SortIcons.jsx.
const SORT_OPTIONS = [
    { id: 'hot', label: 'Hot', icon: HotIcon },
    { id: 'new', label: 'New', icon: NewIcon },
    { id: 'top', label: 'Top', icon: TopIcon },
];
const SORT_IDS = SORT_OPTIONS.map((s) => s.id);

/**
 * The forum home / category landing. One component handles both
 * /community and /community/c/:slug because the layout is identical;
 * we branch on the route param for the active category filter.
 */
export default function ForumHome() {
    const { categorySlug } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { user, getToken, signup } = useAppAuth();

    const tag = searchParams.get('tag') || '';
    const sort = SORT_IDS.includes(searchParams.get('sort')) ? searchParams.get('sort') : 'hot';

    const [categories, setCategories] = useState([]);
    const [tags, setTags] = useState([]);
    const [threads, setThreads] = useState(null); // null = loading
    const [total, setTotal] = useState(0);
    const [error, setError] = useState(null);
    // Which sort icon to animate, and a counter so repeat clicks replay it.
    // Nothing plays until the first click.
    const [iconPlay, setIconPlay] = useState({ id: null, n: 0 });

    const activeCategory = useMemo(
        () => (categorySlug ? categories.find((c) => c.slug === categorySlug) : null),
        [categories, categorySlug]
    );

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const [catRes, tagRes] = await Promise.all([listForumCategories(), listForumTags(20)]);
                if (cancelled) return;
                setCategories(catRes?.categories || []);
                setTags(tagRes?.tags || []);
            } catch (err) {
                if (!cancelled) setError(err?.response?.data?.error || 'Failed to load forum');
            }
        })();
        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            setThreads(null); // reset to the loading skeleton when filters change
            try {
                const token = user ? await getToken() : null;
                const res = await listForumThreads({ category: categorySlug, tag: tag || undefined, sort, limit: 25, token });
                if (cancelled) return;
                setThreads(res?.threads || []);
                setTotal(res?.total || 0);
            } catch (err) {
                if (!cancelled) {
                    setError(err?.response?.data?.error || 'Failed to load threads');
                    setThreads([]);
                }
            }
        })();
        return () => { cancelled = true; };
    }, [categorySlug, tag, sort, user, getToken]);

    const handleSortChange = (next) => {
        const sp = new URLSearchParams(searchParams);
        sp.set('sort', next);
        setSearchParams(sp, { replace: true });
    };

    const startThread = () => {
        if (!user) {
            // Stash the intent so App.jsx's post-auth effect routes to compose.
            sessionStorage.setItem('pending_redirect', '/community/new');
            signup();
            return;
        }
        navigate('/community/new');
    };

    const seoTitle = activeCategory ? `${activeCategory.name} — Community` : 'Adzzat Community Forum';
    const seoDescription = activeCategory
        ? activeCategory.description || `Discuss ${activeCategory.name.toLowerCase()} with the Adzzat AI talent community.`
        : "AI engineers, ML researchers, and data scientists discussing careers, technical problems, company reviews, and compensation. Anonymous-friendly where it matters.";

    return (
        <div className="bg-canvas flex-1">
            <SEO title={seoTitle} description={seoDescription} canonical={activeCategory ? `/community/c/${activeCategory.slug}` : '/community'} />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-8">
                {/* Hero */}
                <header className="mb-6">
                    <h1 className="font-display text-2xl md:text-3xl font-semibold text-ink tracking-tight">
                        {activeCategory ? activeCategory.name : 'Community'}
                    </h1>
                    <p className="mt-1.5 text-sm text-text-2 max-w-2xl">
                        {activeCategory
                            ? activeCategory.description
                            : "Where Adzzat's AI talent talks shop — careers, code, companies, and compensation."}
                    </p>
                </header>

                <div className="flex gap-6">
                    {/* Sidebar */}
                    <aside className="hidden lg:block w-60 shrink-0 space-y-5">
                        <div className="rounded-2xl border border-line bg-white shadow-soft p-3">
                            <CategoryNav categories={categories} activeSlug={categorySlug} />
                        </div>

                        {tags.length > 0 && (
                            <div className="rounded-2xl border border-line bg-white shadow-soft p-4">
                                <h2 className="text-[11px] font-bold text-text-3 uppercase tracking-wider mb-3">Popular tags</h2>
                                <div className="flex flex-wrap gap-1.5">
                                    {tags.slice(0, 12).map((t) => (
                                        <Link
                                            key={t.slug}
                                            to={{ pathname: '/community', search: `?tag=${encodeURIComponent(t.slug)}` }}
                                            className="text-[11px] px-2 py-0.5 rounded-md bg-canvas-2 text-text-2 hover:bg-navy-tint hover:text-navy-700 transition"
                                        >
                                            {t.slug}
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="rounded-2xl bg-navy-tint p-4">
                            <h2 className="text-sm font-bold text-navy-700 mb-1.5">Posting tips</h2>
                            <ul className="text-xs text-navy-700/90 space-y-1.5 leading-relaxed list-disc pl-4">
                                <li>Specific, searchable titles get better answers.</li>
                                <li>Add tags so the right experts find your thread.</li>
                                <li>Be useful, be kind — accepted answers help everyone.</li>
                            </ul>
                        </div>
                    </aside>

                    {/* Feed */}
                    <main className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <div role="tablist" aria-label="Sort threads" className="inline-flex rounded-xl bg-white border border-line p-0.5 shadow-soft">
                                {SORT_OPTIONS.map((opt) => {
                                    const Icon = opt.icon;
                                    const playing = iconPlay.id === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            role="tab"
                                            aria-selected={sort === opt.id}
                                            onClick={() => {
                                                setIconPlay((p) => ({ id: opt.id, n: p.n + 1 }));
                                                handleSortChange(opt.id);
                                            }}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-lg transition cursor-pointer ${
                                                sort === opt.id ? 'bg-brand-navy text-white shadow-soft' : 'text-text-2 hover:text-ink'
                                            }`}
                                        >
                                            {/* New key per click remounts the icon so its
                                                animation restarts from the beginning. */}
                                            <Icon key={playing ? `${opt.id}-${iconPlay.n}` : opt.id} playing={playing} className="w-4 h-4" />{' '}
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                onClick={startThread}
                                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl bg-brand-navy text-white hover:bg-brand-navy-light shadow-soft transition cursor-pointer"
                            >
                                <PencilSquareIcon className="w-[18px] h-[18px]" /> Start a thread
                            </button>
                        </div>

                        {tag && (
                            <div className="mb-4 inline-flex items-center gap-2 text-xs text-text-2 bg-white border border-line rounded-full px-3 py-1.5 shadow-soft">
                                Filtering by tag: <strong className="text-ink">#{tag}</strong>
                                <button
                                    type="button"
                                    onClick={() => { const sp = new URLSearchParams(searchParams); sp.delete('tag'); setSearchParams(sp, { replace: true }); }}
                                    aria-label="Clear tag filter"
                                    className="text-text-3 hover:text-ink cursor-pointer"
                                >
                                    <XMarkIcon className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}

                        {error && (
                            <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
                        )}

                        <StaggerGrid
                            signature={threads ? threads.map((t) => t.id).join(',') : 'loading'}
                            className="space-y-3"
                        >
                            {threads === null ? (
                                Array.from({ length: 5 }).map((_, i) => (
                                    <div key={i} className="rounded-2xl border border-line bg-white px-5 py-6 animate-pulse">
                                        <div className="h-4 bg-canvas-2 rounded w-2/3 mb-3" />
                                        <div className="h-3 bg-canvas-2 rounded w-1/3" />
                                    </div>
                                ))
                            ) : threads.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-line-2 bg-white p-10 text-center">
                                    <div className="w-12 h-12 rounded-2xl bg-navy-tint text-brand-navy flex items-center justify-center mx-auto mb-4">
                                        <PencilSquareIcon className="w-6 h-6" />
                                    </div>
                                    <p className="text-base font-semibold text-ink mb-1">No threads here yet</p>
                                    <p className="text-sm text-text-3 mb-5 max-w-sm mx-auto">Be the first to post — your question might be exactly what someone else is searching for.</p>
                                    <button type="button" onClick={startThread} className="px-4 py-2 text-sm font-semibold rounded-xl bg-brand-navy text-white hover:bg-brand-navy-light transition cursor-pointer">
                                        Start the conversation
                                    </button>
                                </div>
                            ) : (
                                threads.map((t) => <ThreadCard key={t.id} thread={t} showCategory={!categorySlug} />)
                            )}
                        </StaggerGrid>

                        {threads !== null && threads.length > 0 && total > threads.length && (
                            <p className="mt-6 text-center text-xs text-text-3">Showing {threads.length} of {total} threads</p>
                        )}

                        <div className="mt-10 pt-6 border-t border-line text-xs text-text-3">
                            Looking for the WhatsApp community?{' '}
                            <Link to="/community/whatsapp" className="text-brand-navy font-semibold hover:underline">Join here →</Link>
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
}
