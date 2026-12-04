import { useEffect, useRef, useState, useCallback } from 'react';
import { AdminDrawer, AdminIcon } from '../../components/admin';
import { judgeCandidateDetail, judgeJudgmentDetail } from '../../api/judge';
import { api } from '../../api/client';
import { formatAdminError, isUnauthorized } from '../../lib/admin';

/**
 * CandidateDetailDrawer — slide-in panel with everything a recruiter
 * needs to act on a candidate found via the Judge feature: contact
 * info, resume markdown + PDF download, structured profile, and the
 * full judgment ("why this score") when one exists.
 *
 * Why a drawer (not a route): you came from a ranked list and want to
 * look up details + come back. A drawer keeps the list visible in the
 * background; a route would forget your scroll position and filter
 * state. Standard admin master/detail pattern.
 *
 * Data is cached per userId in a useRef Map so reopening the same
 * candidate is instant — closing doesn't clear the cache (you might
 * tab between two candidates frequently). The cache stores the
 * combined { detail, judgment } pair keyed by userId; clearing it
 * requires a hard refresh of the parent.
 *
 * @param {{
 *   open: boolean,
 *   onClose: () => void,
 *   userId?: string,
 *   displayNameHint?: string,
 *   adminKey: string,
 *   onSignOut: () => void,
 *   target?: { jobId?: number, jdHash?: string },
 * }} props
 */
export default function CandidateDetailDrawer({
    open,
    onClose,
    userId,
    displayNameHint,
    adminKey,
    onSignOut,
    target,
}) {
    const [detail, setDetail] = useState(null);
    const [judgment, setJudgment] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [copiedField, setCopiedField] = useState(null);

    // Per-userId cache. useRef so the cache survives re-renders
    // without forcing them, and so toggling between two candidates
    // is instant. Keyed by `${userId}|${targetKey}` because the
    // judgment side differs by target — same user can have different
    // verdicts for different jobs.
    const cacheRef = useRef(new Map());

    const targetKey = target?.jobId
        ? `job:${target.jobId}`
        : target?.jdHash
            ? `jd:${target.jdHash}`
            : 'none';

    // Reset state on close so reopening doesn't flash stale data
    // before the next fetch resolves. Also runs the load when open
    // transitions to true; combined into one effect so we have a
    // single cancellation lifecycle.
    useEffect(() => {
        if (!open) {
            setDetail(null);
            setJudgment(null);
            setError(null);
            setLoading(false);
            return;
        }
        if (!userId || !adminKey) return;

        const cacheKey = `${userId}|${targetKey}`;
        const cached = cacheRef.current.get(cacheKey);
        if (cached) {
            // Cache hit — skip the round-trip entirely.
            setDetail(cached.detail);
            setJudgment(cached.judgment);
            setLoading(false);
            setError(null);
            return;
        }

        let cancelled = false;
        setLoading(true);
        setError(null);
        (async () => {
            try {
                // Fan out: detail + judgment in parallel. Judgment 404
                // (no judgment for this pair yet) returns null inside
                // judgeJudgmentDetail — no throw.
                const [d, j] = await Promise.all([
                    judgeCandidateDetail(adminKey, userId),
                    target && (target.jobId || target.jdHash)
                        ? judgeJudgmentDetail(adminKey, { ...target, userId }).catch(() => null)
                        : Promise.resolve(null),
                ]);
                if (cancelled) return;
                setDetail(d);
                setJudgment(j);
                cacheRef.current.set(cacheKey, { detail: d, judgment: j });
            } catch (err) {
                if (cancelled) return;
                setError(formatAdminError(err));
                if (isUnauthorized(err)) onSignOut();
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [open, userId, adminKey, targetKey, target, onSignOut]);

    const copy = useCallback(async (label, value) => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopiedField(label);
            setTimeout(() => setCopiedField((c) => (c === label ? null : c)), 1200);
        } catch {
            // Clipboard API can fail on insecure origins or denied
            // permissions; silently no-op rather than break the drawer.
        }
    }, []);

    return (
        <AdminDrawer
            open={open}
            onClose={onClose}
            width="xl"
            title={detail?.displayName || displayNameHint || 'Candidate'}
            subtitle={detail?.headline || (loading ? 'Loading…' : null)}
        >
            {loading && !detail ? (
                <DrawerLoading />
            ) : error ? (
                <div className="p-6">
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                        {error}
                    </div>
                </div>
            ) : detail ? (
                <div className="p-6 space-y-6">
                    <ContactCard
                        detail={detail}
                        copy={copy}
                        copiedField={copiedField}
                        adminKey={adminKey}
                    />

                    {judgment && <JudgmentPanel judgment={judgment} />}

                    <ProfileSection title="Experience" items={detail.experience} renderItem={renderExperience} />
                    <ProfileSection title="Education" items={detail.education} renderItem={renderEducation} />
                    <ProfileSection title="Skills" items={detail.skills} renderItem={renderSkillChip} flow="chips" />
                    <ProfileSection title="Certifications" items={detail.certifications} renderItem={renderCertification} />
                    <ProfileSection title="Projects" items={detail.projects} renderItem={renderProject} />
                    <ProfileSection title="Languages" items={detail.languages} renderItem={renderLanguage} flow="chips" />

                    {detail.resumeMarkdown && (
                        <details className="border border-gray-200 rounded-lg p-4 bg-gray-50/50">
                            <summary className="cursor-pointer text-sm font-bold text-gray-900">
                                Parsed resume text
                            </summary>
                            <pre className="mt-3 text-xs text-gray-700 whitespace-pre-wrap font-mono leading-relaxed max-h-96 overflow-y-auto">
                                {detail.resumeMarkdown}
                            </pre>
                        </details>
                    )}
                </div>
            ) : null}
        </AdminDrawer>
    );
}

function DrawerLoading() {
    return (
        <div className="p-6 space-y-4 animate-pulse">
            <div className="h-20 bg-gray-100 rounded-lg" />
            <div className="h-32 bg-gray-100 rounded-lg" />
            <div className="h-48 bg-gray-100 rounded-lg" />
        </div>
    );
}

function ContactCard({ detail, copy, copiedField, adminKey }) {
    const initials = (detail.displayName || '?')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join('');
    const loc = detail.location || {};
    const locStr = [loc.city, loc.state, loc.country].filter(Boolean).join(', ');
    return (
        <section className="border border-gray-200 rounded-xl p-4 bg-white">
            <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-brand-navy/10 text-brand-navy flex items-center justify-center font-bold text-lg shrink-0">
                    {initials || '?'}
                </div>
                <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-bold text-gray-900 truncate">
                        {detail.displayName || '(no name)'}
                    </h3>
                    {detail.headline && (
                        <p className="text-sm text-gray-600 truncate">{detail.headline}</p>
                    )}
                    {locStr && (
                        <p className="text-xs text-gray-500 mt-0.5">{locStr}</p>
                    )}
                    <p className="text-[10px] font-mono text-gray-400 mt-1 truncate">{detail.userId}</p>
                </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ContactRow
                    label="Phone"
                    value={detail.phone}
                    copy={copy}
                    copied={copiedField === 'phone'}
                    icon="phone"
                />
                <ContactRow
                    label="LinkedIn"
                    value={detail.linkedinUrl}
                    copy={copy}
                    copied={copiedField === 'linkedin'}
                    openHref={detail.linkedinUrl}
                    icon="linkedin"
                />
                <ContactRow
                    label="GitHub"
                    value={detail.githubUrl}
                    copy={copy}
                    copied={copiedField === 'github'}
                    openHref={detail.githubUrl}
                    icon="github"
                />
                {detail.resumeAvailable && (
                    <ResumeDownloadRow userId={detail.userId} adminKey={adminKey} />
                )}
            </div>
        </section>
    );
}

function ContactRow({ label, value, copy, copied, openHref, icon }) {
    if (!value) {
        return (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 text-xs text-gray-400">
                <AdminIcon name={icon || 'chevron-right'} className="w-3.5 h-3.5" />
                <span className="flex-1">{label}</span>
                <span className="italic">not provided</span>
            </div>
        );
    }
    return (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-gray-200 text-xs">
            <AdminIcon name={icon || 'chevron-right'} className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-gray-500 shrink-0">{label}</span>
            <span className="flex-1 truncate text-gray-900 font-mono">{value}</span>
            <button
                type="button"
                onClick={() => copy(label.toLowerCase(), value)}
                className="text-gray-500 hover:text-gray-900 px-1 py-0.5 rounded hover:bg-gray-100"
                aria-label={`Copy ${label}`}
            >
                {copied ? 'Copied!' : 'Copy'}
            </button>
            {openHref && (
                <a
                    href={openHref}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-brand-navy hover:underline px-1 py-0.5"
                    aria-label={`Open ${label}`}
                >
                    Open
                </a>
            )}
        </div>
    );
}

// Resume download needs the X-Admin-Key header — a plain <a href>
// won't carry it. Use the shared axios instance so the request goes
// through the same base URL + interceptors as everything else; ask
// for a blob response and trigger a synthetic download.
function ResumeDownloadRow({ userId, adminKey }) {
    const [busy, setBusy] = useState(false);
    const onClick = async () => {
        setBusy(true);
        try {
            const response = await api.get(
                `/api/v1/admin/users/${encodeURIComponent(userId)}/resume`,
                {
                    headers: { 'X-Admin-Key': adminKey },
                    responseType: 'blob',
                },
            );
            // Guard against a 2xx-with-JSON-body response (rare, but a
            // misconfigured proxy / WAF could wrap a downstream error
            // as 200 JSON). Without this check the user would save a
            // file named resume-<id>.pdf containing JSON text.
            const contentType = response.headers?.['content-type'] || response.data?.type || '';
            if (!contentType.includes('pdf') && !contentType.includes('octet-stream')) {
                throw new Error(`unexpected content-type: ${contentType || 'unknown'}`);
            }
            const url = URL.createObjectURL(response.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `resume-${userId}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } catch {
            window.alert('Could not download resume. The file may be missing or expired.');
        } finally {
            setBusy(false);
        }
    };
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={busy}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-brand-navy text-white text-xs font-semibold hover:bg-brand-navy-light disabled:opacity-60"
        >
            <AdminIcon name="download" className="w-3.5 h-3.5" />
            {busy ? 'Downloading…' : 'Download resume PDF'}
        </button>
    );
}

function JudgmentPanel({ judgment }) {
    const verdictStyles = {
        StrongHire: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        Hire: 'bg-green-100 text-green-800 border-green-200',
        LeanNo: 'bg-amber-100 text-amber-800 border-amber-200',
        NoHire: 'bg-red-100 text-red-800 border-red-200',
        Unknown: 'bg-gray-100 text-gray-800 border-gray-200',
    };
    const verdictCls = verdictStyles[judgment.verdict] || verdictStyles.Unknown;
    return (
        <section className="border border-gray-200 rounded-xl p-4 bg-white">
            <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-gray-900">Why this score?</h4>
                <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${verdictCls}`}>
                        {judgment.verdict}
                    </span>
                    <span className="text-2xl font-bold text-gray-900">{Math.round(judgment.score ?? 0)}</span>
                    <span className="text-xs text-gray-400">/ 100</span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                {judgment.strengths?.length > 0 && (
                    <Bullets title="Strengths" items={judgment.strengths} tone="positive" />
                )}
                {judgment.gaps?.length > 0 && (
                    <Bullets title="Gaps" items={judgment.gaps} tone="negative" />
                )}
            </div>

            {judgment.reasoning?.length > 0 && (
                <Bullets title="Reasoning" items={judgment.reasoning} tone="neutral" />
            )}

            {judgment.axisResults?.length > 0 && (
                <div className="mt-3">
                    <h5 className="text-xs font-bold uppercase text-gray-500 mb-2 tracking-wide">Axis breakdown</h5>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {judgment.axisResults.map((a, i) => (
                            <div key={`${i}-${a.axis}`} className="border border-gray-200 rounded-lg p-2 bg-gray-50/50">
                                <div className="text-[10px] uppercase font-bold text-gray-500 tracking-wide">{a.axis}</div>
                                <div className="text-lg font-bold text-gray-900">{Math.round(a.score ?? 0)}</div>
                                <div className="text-[10px] text-gray-500">{a.verdict}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {judgment.critiques?.length > 0 && (
                <div className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200">
                    <div className="text-xs font-bold uppercase text-amber-800 mb-1">Critic flagged</div>
                    <ul className="text-xs text-amber-900 space-y-0.5">
                        {judgment.critiques.map((c, i) => <li key={`${i}-${c.slice(0, 16)}`}>• {c}</li>)}
                    </ul>
                </div>
            )}
        </section>
    );
}

function Bullets({ title, items, tone }) {
    const toneCls = tone === 'positive'
        ? 'border-emerald-200 bg-emerald-50/40'
        : tone === 'negative'
            ? 'border-red-200 bg-red-50/40'
            : 'border-gray-200 bg-white';
    return (
        <div className={`border rounded-lg p-3 ${toneCls}`}>
            <div className="text-[10px] uppercase font-bold text-gray-700 mb-1 tracking-wide">{title}</div>
            <ul className="text-xs text-gray-800 space-y-0.5">
                {items.map((it, i) => <li key={`${i}-${(it || '').slice(0, 16)}`}>• {it}</li>)}
            </ul>
        </div>
    );
}

function ProfileSection({ title, items, renderItem, flow }) {
    if (!items || items.length === 0) return null;
    const defaultOpen = title === 'Experience' || title === 'Skills';
    return (
        <details className="border border-gray-200 rounded-lg p-4 bg-white" open={defaultOpen}>
            <summary className="cursor-pointer text-sm font-bold text-gray-900 flex items-center justify-between">
                <span>{title}</span>
                <span className="text-xs font-normal text-gray-500">({items.length})</span>
            </summary>
            <div className={flow === 'chips' ? 'mt-3 flex flex-wrap gap-1.5' : 'mt-3 space-y-3'}>
                {items.map((item, i) => renderItem(item, i))}
            </div>
        </details>
    );
}

// ── Render helpers — best-effort projections of the JSONB payloads ──

function renderExperience(exp, i) {
    return (
        <div key={`${i}-${exp.company || exp.title || ''}`} className="text-sm">
            <div className="font-semibold text-gray-900">
                {exp.title || '(role)'}
                {exp.company ? <span className="text-gray-500 font-normal"> @ {exp.company}</span> : null}
            </div>
            <div className="text-xs text-gray-500">
                {[exp.startDate || exp.start, exp.endDate || exp.end || 'Present'].filter(Boolean).join(' – ')}
                {exp.location ? ` · ${exp.location}` : ''}
            </div>
            {exp.description && <p className="text-xs text-gray-700 mt-1 whitespace-pre-wrap">{exp.description}</p>}
            {Array.isArray(exp.highlights) && exp.highlights.length > 0 && (
                <ul className="text-xs text-gray-700 mt-1 space-y-0.5">
                    {exp.highlights.map((h, j) => <li key={j}>• {h}</li>)}
                </ul>
            )}
        </div>
    );
}

function renderEducation(edu, i) {
    return (
        <div key={`${i}-${edu.school || edu.degree || ''}`} className="text-sm">
            <div className="font-semibold text-gray-900">{edu.school || edu.college || '(institution)'}</div>
            <div className="text-xs text-gray-500">
                {[edu.degree, edu.field || edu.major].filter(Boolean).join(' · ')}
            </div>
            <div className="text-[10px] text-gray-400">
                {[edu.startDate || edu.start, edu.endDate || edu.end].filter(Boolean).join(' – ')}
            </div>
        </div>
    );
}

function renderCertification(cert, i) {
    return (
        <div key={`${i}-${cert.name || ''}`} className="text-sm">
            <div className="font-semibold text-gray-900">{cert.name}</div>
            <div className="text-xs text-gray-500">{cert.issuer || ''} {cert.date ? `· ${cert.date}` : ''}</div>
        </div>
    );
}

function renderProject(proj, i) {
    return (
        <div key={`${i}-${proj.name || ''}`} className="text-sm">
            <div className="font-semibold text-gray-900">{proj.name || '(project)'}</div>
            {proj.description && <p className="text-xs text-gray-700">{proj.description}</p>}
            {proj.url && (
                <a href={proj.url} target="_blank" rel="noreferrer noopener" className="text-xs text-brand-navy hover:underline">
                    {proj.url}
                </a>
            )}
        </div>
    );
}

function renderLanguage(lang, i) {
    const label = typeof lang === 'string' ? lang : `${lang.name || ''}${lang.level ? ` (${lang.level})` : ''}`;
    return (
        <span key={`${i}-${label}`} className="inline-flex items-center px-2 py-1 rounded-full bg-gray-100 text-gray-700 text-xs">
            {label}
        </span>
    );
}

function renderSkillChip(skill, i) {
    const label = typeof skill === 'string' ? skill : (skill?.name || '');
    if (!label) return null;
    return (
        <span key={`${i}-${label}`} className="inline-flex items-center px-2 py-1 rounded-full bg-brand-navy/10 text-brand-navy text-xs font-medium">
            {label}
        </span>
    );
}
