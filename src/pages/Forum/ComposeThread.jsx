import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { useAppAuth } from '../../context/AuthContext';
import { listForumCategories, createForumThread } from '../../api/forum';
import SEO from '../../components/SEO';

const TITLE_MAX = 200;
const BODY_MAX = 32 * 1024;
const INPUT = 'w-full text-sm p-2.5 bg-white border border-line rounded-xl focus:ring-1 focus:ring-brand-navy focus:border-brand-navy outline-none transition';

/**
 * New-thread compose form. Auth-gated by the route layer; we still
 * defensively redirect if the auth context resolves to anonymous.
 *
 * Pre-selects a category from ?category=<slug> when present so a
 * "Start a thread" button on a category page lands the user with the
 * right scope already chosen.
 */
export default function ComposeThread() {
    const { user, isLoaded, getToken } = useAppAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [categories, setCategories] = useState([]);
    const [categorySlug, setCategorySlug] = useState(searchParams.get('category') || '');
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [tagsInput, setTagsInput] = useState('');
    const [isAnonymous, setIsAnonymous] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (isLoaded && !user) navigate('/community');
    }, [isLoaded, user, navigate]);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await listForumCategories();
                if (cancelled) return;
                const cats = res?.categories || [];
                setCategories(cats);
                if (!categorySlug && cats.length > 0) setCategorySlug(cats[0].slug);
            } catch (err) {
                if (!cancelled) setError(err?.response?.data?.error || 'Failed to load categories');
            }
        })();
        return () => { cancelled = true; };
    }, [categorySlug]);

    const activeCategory = categories.find((c) => c.slug === categorySlug);
    const allowAnonymous = activeCategory?.isAnonymousDefault === true;

    const handleSubmit = async (e) => {
        e.preventDefault();
        const trimTitle = title.trim();
        const trimBody = body.trim();
        if (!categorySlug) { setError('Pick a category'); return; }
        if (!trimTitle || trimTitle.length > TITLE_MAX) { setError(`Title is required and must be under ${TITLE_MAX} chars`); return; }
        if (!trimBody || trimBody.length > BODY_MAX) { setError('Body is required and must be under 32 KiB'); return; }
        const tags = tagsInput.split(',').map((t) => t.trim().toLowerCase()).filter((t) => t.length > 0);
        if (tags.length > 5) { setError('Maximum 5 tags'); return; }
        setSubmitting(true);
        setError(null);
        try {
            const token = await getToken();
            const created = await createForumThread(token, {
                categorySlug, title: trimTitle, bodyMd: trimBody,
                isAnonymous: allowAnonymous && isAnonymous, tags,
            });
            navigate(`/community/t/${created.id}-${created.slug || 'thread'}`);
        } catch (err) {
            setError(err?.response?.data?.error || 'Failed to post thread');
            setSubmitting(false);
        }
    };

    return (
        <div className="bg-canvas flex-1">
            <SEO title="New thread" canonical="/community/new" noindex />
            <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 md:py-8">
                <Link to="/community" className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-3 hover:text-brand-navy transition mb-4">
                    <ArrowLeftIcon className="w-3.5 h-3.5" /> Community
                </Link>

                <h1 className="font-display text-2xl font-semibold text-ink mb-6">Start a thread</h1>

                <form onSubmit={handleSubmit} className="space-y-5 bg-white rounded-2xl border border-line shadow-soft p-5 md:p-6">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-text-3 mb-1.5">Category</label>
                        <select
                            value={categorySlug}
                            onChange={(e) => { setCategorySlug(e.target.value); setIsAnonymous(false); }}
                            className={INPUT}
                            required
                        >
                            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
                        </select>
                        {activeCategory && <p className="text-[11px] text-text-3 mt-1.5">{activeCategory.description}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-text-3 mb-1.5">Title</label>
                        <input
                            type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX}
                            placeholder="Be specific. Search-engine-friendly titles win." className={INPUT} required
                        />
                        <span className="text-[11px] text-text-3">{title.length}/{TITLE_MAX}</span>
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-text-3 mb-1.5">Body (markdown)</label>
                        <textarea
                            value={body} onChange={(e) => setBody(e.target.value)} rows={10} maxLength={BODY_MAX}
                            placeholder="Markdown supported — code fences, links, lists, tables. **bold**, *italic*, `inline code`."
                            className={`${INPUT} font-mono`} required
                        />
                        <span className="text-[11px] text-text-3">{body.length}/{BODY_MAX}</span>
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-text-3 mb-1.5">
                            Tags <span className="normal-case text-text-3 font-medium">(comma-separated, lowercase, max 5)</span>
                        </label>
                        <input
                            type="text" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)}
                            placeholder="pytorch, transformers, interview-prep" className={INPUT}
                        />
                    </div>

                    {allowAnonymous && (
                        <label className="flex items-start gap-2 cursor-pointer select-none">
                            <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} className="w-4 h-4 mt-0.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy" />
                            <span className="text-sm text-text-2">
                                Post anonymously
                                <span className="block text-[11px] text-text-3 mt-0.5">Your identity is stored for moderation only and never shown publicly.</span>
                            </span>
                        </label>
                    )}

                    {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
                        <Link to="/community" className="text-sm font-semibold text-text-3 hover:text-ink transition">Cancel</Link>
                        <button type="submit" disabled={submitting} className="px-5 py-2 text-sm font-bold rounded-xl bg-brand-navy text-white hover:bg-brand-navy-light transition disabled:opacity-50 cursor-pointer">
                            {submitting ? 'Posting…' : 'Post thread'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
