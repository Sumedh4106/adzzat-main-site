import { Link } from 'react-router';
import { relativeTime } from '../../../lib/relativeTime';

/**
 * Scannable thread row for the community feed. Follows the Q&A/forum
 * convention (Stack Overflow / Discourse): a compact left stat column
 * (votes + replies) for at-a-glance signal, then a strong title, an
 * author + meta line with a small avatar, the category, and tags.
 * Replies are tinted emerald when a discussion is active so the eye
 * can pick active threads out of the list quickly.
 *
 * @param {object} props
 * @param {object} props.thread - shape returned by GET /api/v1/forum/threads
 * @param {boolean} [props.showCategory] - render category chip
 */
export default function ThreadCard({ thread, showCategory = true }) {
    const path = `/community/t/${thread.id}-${thread.slug || 'thread'}`;
    const author = thread.authorDisplay || 'Anonymous';
    const isAnon = author === 'Anonymous';
    const inits = isAnon ? '?' : author.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    const hasReplies = thread.replyCount > 0;

    // Hover: the same cursor-following periwinkle → teal glow as the
    // Explore and Companies cards (.company-card + .job-card-glow in
    // index.css), plus the Explore cards' lift, border and shadow. The lift
    // eases via `translate`, which is what Tailwind's translate-y sets.
    return (
        <article
            onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
                e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
            }}
            className="company-card job-card-glow isolate group relative rounded-2xl border border-line bg-white shadow-soft transition-[translate,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-brand-navy/35 hover:shadow-[0_14px_32px_-16px_rgba(22,30,54,0.28)] motion-reduce:hover:translate-y-0"
        >
            <div className="flex gap-4 p-4 md:p-5">
                {/* Stat column — at-a-glance signal (hidden on the smallest screens) */}
                <div className="hidden sm:flex flex-col items-center gap-1 shrink-0 w-16 pt-0.5">
                    <Stat value={thread.voteCount ?? 0} label="votes" />
                    <Stat value={thread.replyCount ?? 0} label={thread.replyCount === 1 ? 'reply' : 'replies'} active={hasReplies} />
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        {thread.isPinned && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-warn">
                                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M16 9V4h1a1 1 0 0 0 0-2H7a1 1 0 0 0 0 2h1v5l-2 2v2h5v6l1 1 1-1v-6h5v-2l-2-2Z" /></svg>
                                Pinned
                            </span>
                        )}
                        {showCategory && thread.categorySlug && (
                            <Link
                                to={`/community/c/${thread.categorySlug}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center px-2 py-0.5 rounded-full bg-navy-tint text-navy-700 text-[11px] font-bold hover:bg-navy-tint-2 transition"
                            >
                                {thread.categorySlug}
                            </Link>
                        )}
                    </div>

                    <Link to={path} className="block">
                        <h3 className="text-[17px] leading-snug font-semibold tracking-[-0.015em] text-ink group-hover:text-brand-navy transition-colors line-clamp-2">
                            {thread.title}
                        </h3>
                    </Link>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-text-3">
                        <span className="inline-flex items-center gap-1.5">
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold ${isAnon ? 'bg-canvas-2 text-text-3' : 'bg-gradient-to-br from-brand-navy to-ink text-white'}`}>{inits}</span>
                            <strong className="text-text-2 font-semibold">{author}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={thread.createdAt} title={new Date(thread.createdAt).toLocaleString()}>{relativeTime(thread.createdAt)}</time>
                        {/* On mobile the stat column is hidden — surface the counts inline instead. */}
                        <span className="sm:hidden" aria-hidden="true">·</span>
                        <span className="sm:hidden">{thread.replyCount} {thread.replyCount === 1 ? 'reply' : 'replies'}</span>
                        {thread.viewCount > 0 && (
                            <>
                                <span aria-hidden="true">·</span>
                                <span>{thread.viewCount} views</span>
                            </>
                        )}
                    </div>

                    {Array.isArray(thread.tags) && thread.tags.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {thread.tags.slice(0, 5).map((tag) => (
                                <Link
                                    key={tag}
                                    to={`/community?tag=${encodeURIComponent(tag)}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-[11px] px-2 py-0.5 rounded-md bg-canvas-2 text-text-2 hover:bg-navy-tint hover:text-navy-700 transition"
                                >
                                    {tag}
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </article>
    );
}

function Stat({ value, label, active }) {
    return (
        <div className={`w-full rounded-lg py-1.5 text-center ${active ? 'bg-match-soft' : ''}`}>
            <div className={`font-display text-[17px] font-semibold tabular-nums leading-none tracking-[-0.02em] ${active ? 'text-match-ink' : 'text-ink'}`}>{value}</div>
            <div className={`mt-1 text-[10px] font-medium ${active ? 'text-match-strong' : 'text-text-3'}`}>{label}</div>
        </div>
    );
}
