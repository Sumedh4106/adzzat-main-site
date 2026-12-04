import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ChevronUpIcon, ChevronDownIcon, ArrowLeftIcon, CheckBadgeIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { useAppAuth } from '../../context/AuthContext';
import {
    getForumThread,
    listForumPosts,
    createForumPost,
    setForumVote,
    deleteForumThread,
    deleteForumPost,
    acceptForumAnswer,
    reportForumContent,
} from '../../api/forum';
import SEO from '../../components/SEO';
import { relativeTime } from '../../lib/relativeTime';
import { buildThreadSchema, buildThreadBreadcrumbSchema } from '../../lib/forumSchema';
import { sanitizeForumHtml } from '../../lib/sanitizeHtml';
import { useToast } from '@/components/ui/toast';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import Dialog from '@/components/ui/dialog';

const REPORT_REASONS = ['Spam', 'Harassment', 'Off-topic', 'Misinformation', 'Other'];

/**
 * Single-thread view — the page that gets indexed and ranked. Shows
 * the thread body, vote rail, replies (sorted accepted-answer first
 * then by votes), and an inline compose box for signed-in users.
 *
 * URL pattern is /community/t/:id-:slug. We extract the numeric prefix
 * before the first dash; the slug exists for SEO and is stripped here.
 */
export default function ThreadPage() {
    const { idSlug } = useParams();
    const navigate = useNavigate();
    const { user, getToken, signup } = useAppAuth();

    const threadId = idSlug ? parseInt(idSlug.split('-')[0], 10) : null;

    const toast = useToast();
    const [thread, setThread] = useState(null); // null = loading
    const [posts, setPosts] = useState([]);
    const [error, setError] = useState(null);
    const [composeBody, setComposeBody] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [composeError, setComposeError] = useState(null);
    // Delete confirmation + report dialogs replace native confirm()/prompt()/
    // alert(), matching the toast + ConfirmDialog pattern used elsewhere.
    const [confirmDel, setConfirmDel] = useState(null); // { kind, id } | null
    const [deleting, setDeleting] = useState(false);
    const [reportTarget, setReportTarget] = useState(null); // { kind, id } | null
    const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
    const [reportDetails, setReportDetails] = useState('');
    const [reporting, setReporting] = useState(false);

    const reload = useCallback(async () => {
        if (!Number.isFinite(threadId)) return;
        try {
            const token = user ? await getToken() : null;
            const [t, postsRes] = await Promise.all([
                getForumThread(threadId, token),
                listForumPosts(threadId, token),
            ]);
            setThread(t);
            setPosts(postsRes?.posts || []);
        } catch (err) {
            if (err?.response?.status === 404) setThread({ notFound: true });
            else setError(err?.response?.data?.error || 'Failed to load thread');
        }
    }, [threadId, user, getToken]);

    useEffect(() => { reload(); }, [reload]);

    const handleVote = async (targetType, targetId, currentVote, value) => {
        if (!user) { signup(); return; }
        const next = currentVote === value ? 0 : value; // toggle clears
        try {
            const token = await getToken();
            const res = await setForumVote(token, { targetType, targetId, value: next });
            if (targetType === 'thread') {
                setThread((prev) => prev ? { ...prev, voteCount: res.voteCount, userVote: next } : prev);
            } else {
                setPosts((prev) => prev.map((p) => p.id === targetId ? { ...p, voteCount: res.voteCount, userVote: next } : p));
            }
        } catch (err) {
            setError(err?.response?.data?.error || 'Vote failed — please try again');
        }
    };

    const handleSubmitReply = async (e) => {
        e.preventDefault();
        const body = composeBody.trim();
        if (!body) return;
        if (!user) { signup(); return; }
        setSubmitting(true);
        setComposeError(null);
        try {
            const token = await getToken();
            await createForumPost(token, threadId, { bodyMd: body });
            setComposeBody('');
            await reload();
        } catch (err) {
            setComposeError(err?.response?.data?.error || 'Failed to post reply');
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDeleteNow = async () => {
        if (!confirmDel) return;
        const { kind, id } = confirmDel;
        setDeleting(true);
        try {
            const token = await getToken();
            if (kind === 'thread') { await deleteForumThread(token, id); navigate('/community'); }
            else { await deleteForumPost(token, id); await reload(); }
            setConfirmDel(null);
        } catch (err) {
            setError(err?.response?.data?.error || 'Delete failed');
        } finally {
            setDeleting(false);
        }
    };

    const handleAccept = async (postId) => {
        try {
            const token = await getToken();
            await acceptForumAnswer(token, postId);
            await reload();
        } catch (err) {
            setError(err?.response?.data?.error || 'Failed to accept answer');
        }
    };

    const openReport = (kind, id) => {
        if (!user) { signup(); return; }
        setReportReason(REPORT_REASONS[0]);
        setReportDetails('');
        setReportTarget({ kind, id });
    };

    const submitReport = async () => {
        if (!reportTarget) return;
        setReporting(true);
        try {
            const token = await getToken();
            await reportForumContent(token, {
                targetType: reportTarget.kind,
                targetId: reportTarget.id,
                reason: reportReason.toLowerCase().slice(0, 80),
                details: reportDetails.trim().slice(0, 500),
            });
            setReportTarget(null);
            toast.success('Thanks — a moderator will review.');
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Report failed. Please try again.');
        } finally {
            setReporting(false);
        }
    };

    if (!Number.isFinite(threadId)) {
        return (
            <div className="bg-canvas flex-1 flex items-center justify-center py-20">
                <p className="text-sm text-text-2">Invalid thread URL.</p>
            </div>
        );
    }

    if (thread === null) {
        return (
            <div className="bg-canvas flex-1">
                <SEO title="Loading thread…" canonical={`/community/t/${idSlug}`} />
                <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
                    <div className="rounded-2xl border border-line bg-white p-6 animate-pulse">
                        <div className="h-6 bg-canvas-2 rounded w-3/4 mb-3" />
                        <div className="h-4 bg-canvas-2 rounded w-1/2 mb-6" />
                        <div className="h-3 bg-canvas-2 rounded w-full mb-2" />
                        <div className="h-3 bg-canvas-2 rounded w-5/6 mb-2" />
                        <div className="h-3 bg-canvas-2 rounded w-2/3" />
                    </div>
                </div>
            </div>
        );
    }

    if (thread.notFound) {
        return (
            <div className="bg-canvas flex-1">
                <SEO title="Thread not found" canonical={`/community/t/${idSlug}`} noindex />
                <div className="max-w-lg mx-auto px-4 sm:px-6 py-16 text-center">
                    <h1 className="font-display text-2xl font-bold text-ink mb-2">Thread not found</h1>
                    <p className="text-sm text-text-3 mb-6">It may have been deleted or never existed.</p>
                    <Link to="/community" className="inline-block px-4 py-2 rounded-xl bg-brand-navy text-white text-sm font-semibold">Back to community</Link>
                </div>
            </div>
        );
    }

    const canEditThread = user && thread.authorId && thread.authorDisplay !== 'Anonymous';
    const author = thread.authorDisplay || 'Anonymous';
    const threadInits = author === 'Anonymous' ? '?' : author.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

    const threadSchema = buildThreadSchema(thread, posts);
    const threadBreadcrumb = buildThreadBreadcrumbSchema(thread);
    const jsonLd = [threadSchema, threadBreadcrumb].filter(Boolean);

    return (
        <div className="bg-canvas flex-1">
            <SEO
                title={thread.title}
                description={(thread.bodyMd || '').slice(0, 200) || `Discussion: ${thread.title}`}
                canonical={`/community/t/${thread.id}-${thread.slug || 'thread'}`}
                ogType="article"
                jsonLd={jsonLd}
            />

            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 md:py-8">
                <Link to="/community" className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-3 hover:text-brand-navy transition mb-4">
                    <ArrowLeftIcon className="w-3.5 h-3.5" /> Community
                </Link>

                {error && (
                    <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
                )}

                {/* Thread */}
                <article className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6 mb-6">
                    <div className="flex items-start gap-4">
                        <VoteRail voteCount={thread.voteCount} userVote={thread.userVote} onVote={(v) => handleVote('thread', thread.id, thread.userVote, v)} />
                        <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                                {thread.categorySlug && (
                                    <Link to={`/community/c/${thread.categorySlug}`} className="inline-flex items-center px-2 py-0.5 rounded-full bg-navy-tint text-navy-700 text-[11px] font-bold hover:bg-navy-tint-2 transition">
                                        {thread.categorySlug}
                                    </Link>
                                )}
                                {thread.isLocked && <span className="inline-flex items-center gap-1 text-warn text-[11px] font-bold"><LockClosedIcon className="w-3.5 h-3.5" /> Locked</span>}
                            </div>
                            <h1 className="font-display text-2xl font-semibold text-ink break-words">{thread.title}</h1>
                            <div className="mt-2 flex items-center gap-2 text-xs text-text-3">
                                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold ${author === 'Anonymous' ? 'bg-canvas-2 text-text-3' : 'bg-gradient-to-br from-brand-navy to-ink text-white'}`}>{threadInits}</span>
                                <strong className="text-text-2 font-semibold">{author}</strong>
                                <span aria-hidden="true">·</span>
                                <time dateTime={thread.createdAt}>{relativeTime(thread.createdAt)}</time>
                                <span aria-hidden="true">·</span>
                                <span>{thread.viewCount} views</span>
                            </div>
                            {Array.isArray(thread.tags) && thread.tags.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                    {thread.tags.map((tag) => (
                                        <Link key={tag} to={`/community?tag=${encodeURIComponent(tag)}`} className="text-[11px] px-2 py-0.5 rounded-md bg-canvas-2 text-text-2 hover:bg-navy-tint hover:text-navy-700 transition">{tag}</Link>
                                    ))}
                                </div>
                            )}

                            <div className="prose prose-sm max-w-none text-gray-800 mt-4" dangerouslySetInnerHTML={{ __html: sanitizeForumHtml(thread.bodyHtml) }} />

                            <div className="mt-4 pt-3 border-t border-line flex flex-wrap gap-3 text-xs">
                                {canEditThread && thread.authorId && (
                                    <button type="button" onClick={() => setConfirmDel({ kind: 'thread', id: thread.id })} className="font-semibold text-text-3 hover:text-rose-600 transition cursor-pointer">Delete</button>
                                )}
                                <button type="button" onClick={() => openReport('thread', thread.id)} className="font-semibold text-text-3 hover:text-warn transition cursor-pointer">Report</button>
                            </div>
                        </div>
                    </div>
                </article>

                <h2 className="font-display text-base font-semibold text-ink mb-3">
                    {thread.replyCount === 0 ? 'No replies yet' : `${thread.replyCount} ${thread.replyCount === 1 ? 'reply' : 'replies'}`}
                </h2>

                <div className="space-y-3">
                    {posts.map((p) => {
                        const pAuthor = p.authorDisplay || 'Anonymous';
                        const pInits = pAuthor === 'Anonymous' ? '?' : pAuthor.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
                        return (
                            <article key={p.id} className={`rounded-2xl border p-5 ${p.isAcceptedAnswer ? 'border-match bg-match-soft/40' : 'border-line bg-white shadow-soft'}`}>
                                <div className="flex items-start gap-4">
                                    <VoteRail voteCount={p.voteCount} userVote={p.userVote} onVote={(v) => handleVote('post', p.id, p.userVote, v)} />
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 text-xs text-text-3 mb-2 flex-wrap">
                                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold ${pAuthor === 'Anonymous' ? 'bg-canvas-2 text-text-3' : 'bg-gradient-to-br from-brand-navy to-ink text-white'}`}>{pInits}</span>
                                            <strong className="text-text-2 font-semibold">{pAuthor}</strong>
                                            <span aria-hidden="true">·</span>
                                            <time dateTime={p.createdAt}>{relativeTime(p.createdAt)}</time>
                                            {p.isAcceptedAnswer && (
                                                <span className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-full bg-match text-white text-[10px] font-bold uppercase tracking-wide">
                                                    <CheckBadgeIcon className="w-3 h-3" /> Accepted
                                                </span>
                                            )}
                                        </div>
                                        <div className="prose prose-sm max-w-none text-gray-800" dangerouslySetInnerHTML={{ __html: sanitizeForumHtml(p.bodyHtml) }} />
                                        <div className="mt-3 pt-3 border-t border-line flex flex-wrap gap-3 text-xs">
                                            {user && thread.isQuestion && !thread.isAnonymous && !p.isAcceptedAnswer && thread.authorId === user.id && (
                                                <button type="button" onClick={() => handleAccept(p.id)} className="font-semibold text-match-strong hover:underline cursor-pointer">Accept as answer</button>
                                            )}
                                            {user && p.authorId === user.id && (
                                                <button type="button" onClick={() => setConfirmDel({ kind: 'post', id: p.id })} className="font-semibold text-text-3 hover:text-rose-600 transition cursor-pointer">Delete</button>
                                            )}
                                            <button type="button" onClick={() => openReport('post', p.id)} className="font-semibold text-text-3 hover:text-warn transition cursor-pointer">Report</button>
                                        </div>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>

                {!thread.isLocked ? (
                    <form onSubmit={handleSubmitReply} className="mt-8 rounded-2xl border border-line bg-white shadow-soft p-5">
                        <label className="block text-sm font-semibold text-ink mb-2">Reply</label>
                        <textarea
                            value={composeBody}
                            onChange={(e) => setComposeBody(e.target.value)}
                            placeholder={user ? 'Markdown supported. Be useful, be kind.' : 'Sign in to reply.'}
                            disabled={!user || submitting}
                            rows={4}
                            maxLength={16384}
                            className="w-full text-sm p-3 bg-white border border-line rounded-xl focus:ring-1 focus:ring-brand-navy focus:border-brand-navy outline-none transition"
                        />
                        {composeError && <p role="alert" className="mt-2 text-xs text-rose-600">{composeError}</p>}
                        <div className="mt-3 flex items-center justify-between">
                            <span className="text-[11px] text-text-3">{composeBody.length}/16384</span>
                            {user ? (
                                <button type="submit" disabled={submitting || !composeBody.trim()} className="px-4 py-2 text-sm font-bold rounded-xl bg-brand-navy text-white hover:bg-brand-navy-light transition disabled:opacity-50 cursor-pointer">
                                    {submitting ? 'Posting…' : 'Post reply'}
                                </button>
                            ) : (
                                <button type="button" onClick={() => signup()} className="px-4 py-2 text-sm font-bold rounded-xl bg-brand-navy text-white hover:bg-brand-navy-light transition cursor-pointer">Sign up to reply</button>
                            )}
                        </div>
                    </form>
                ) : (
                    <p className="mt-8 text-center text-sm text-text-3">This thread is locked.</p>
                )}
            </div>

            {/* Delete confirmation — replaces window.confirm() */}
            <ConfirmDialog
                open={!!confirmDel}
                title={confirmDel?.kind === 'thread' ? 'Delete this thread?' : 'Delete this reply?'}
                description="This cannot be undone."
                confirmLabel="Delete"
                variant="danger"
                loading={deleting}
                onConfirm={confirmDeleteNow}
                onCancel={() => setConfirmDel(null)}
            />

            {/* Report dialog — accessible Dialog shell (role/aria/focus-trap/Esc) */}
            <Dialog
                open={!!reportTarget}
                onClose={() => setReportTarget(null)}
                busy={reporting}
                title={`Report this ${reportTarget?.kind || 'post'}`}
                description="Tell us what's wrong — a moderator will review."
            >
                <label className="block text-xs font-bold uppercase tracking-wider text-text-3 mb-1.5 mt-4">Reason</label>
                <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full text-sm p-2.5 bg-white border border-line rounded-xl focus:ring-1 focus:ring-brand-navy focus:border-brand-navy outline-none transition mb-4">
                    {REPORT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <label className="block text-xs font-bold uppercase tracking-wider text-text-3 mb-1.5">Details <span className="normal-case font-medium text-text-3">(optional)</span></label>
                <textarea value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} rows={3} maxLength={500} placeholder="Add any context that helps moderation." className="w-full text-sm p-3 bg-white border border-line rounded-xl focus:ring-1 focus:ring-brand-navy focus:border-brand-navy outline-none transition" />
                <div className="mt-4 flex items-center justify-end gap-3">
                    <button type="button" onClick={() => setReportTarget(null)} disabled={reporting} className="text-sm font-semibold text-text-3 hover:text-ink transition cursor-pointer disabled:opacity-50">Cancel</button>
                    <button type="button" onClick={submitReport} disabled={reporting} className="px-4 py-2 text-sm font-bold rounded-xl bg-brand-navy text-white hover:bg-brand-navy-light transition disabled:opacity-50 cursor-pointer">
                        {reporting ? 'Reporting…' : 'Submit report'}
                    </button>
                </div>
            </Dialog>
        </div>
    );
}

/**
 * Vertical vote rail — up chevron, count, down chevron. Highlights the
 * caller's current vote. Idempotent toggle is handled by the parent.
 */
function VoteRail({ voteCount, userVote, onVote }) {
    return (
        <div className="flex flex-col items-center w-10 shrink-0">
            <button
                type="button"
                aria-label="Upvote"
                onClick={() => onVote(1)}
                className={`p-1.5 rounded-lg transition cursor-pointer ${userVote === 1 ? 'bg-match-soft text-match-strong' : 'text-text-3 hover:bg-canvas-2 hover:text-ink'}`}
            >
                <ChevronUpIcon className="w-5 h-5" />
            </button>
            <span className="font-display font-bold text-ink text-sm my-0.5 tabular-nums">{voteCount}</span>
            <button
                type="button"
                aria-label="Downvote"
                onClick={() => onVote(-1)}
                className={`p-1.5 rounded-lg transition cursor-pointer ${userVote === -1 ? 'bg-rose-50 text-rose-500' : 'text-text-3 hover:bg-canvas-2 hover:text-ink'}`}
            >
                <ChevronDownIcon className="w-5 h-5" />
            </button>
        </div>
    );
}
