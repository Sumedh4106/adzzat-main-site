import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '@/components/ui/toast';
import {
    AdminShell, AdminPageHeader, AdminAuthGate, AdminStatsBar, AdminEmptyState,
    AdminCommandPalette, AdminToolbarButton, AdminTable, AdminTH, AdminTR, AdminTD,
    AdminIcon, AdminDrawer, useAdminAuth, adminConfirm,
} from '@/components/admin';
import { formatAdminDate, formatAdminError, isUnauthorized } from '../../lib/admin';
import { api } from '../../api/client';
import {
    adminListVerifications, adminGetVerification, adminFetchVerificationDocument,
    adminRecordVerificationDecision, adminReferExpert, adminRevokeReferral, adminListReferrals,
    adminCreatePartnerClient, adminListPartnerClients, adminRotatePartnerClientSecret,
    adminDeletePartnerClient,
} from '../../api/adminVerifications';

const STATUS_TABS = [
    { value: 'pending', label: 'Pending' },
    { value: 'resubmit_requested', label: 'Resubmit' },
    { value: 'decided', label: 'Decided' },
    { value: '', label: 'All' },
];

const DECISIONS = ['PASSED', 'FAILED', 'RESUBMIT', 'REVIEW', 'EXPIRED'];

const STATUS_TONE = {
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    decided: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    resubmit_requested: 'bg-blue-50 text-blue-700 border-blue-200',
};

const DECISION_TONE = {
    PASSED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    FAILED: 'bg-red-50 text-red-700 border-red-200',
    RESUBMIT: 'bg-blue-50 text-blue-700 border-blue-200',
    REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
    EXPIRED: 'bg-gray-100 text-gray-600 border-gray-200',
};

function Pill({ text, toneMap }) {
    const tone = toneMap[text] || 'bg-gray-100 text-gray-600 border-gray-200';
    return <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium border ${tone}`}>{text}</span>;
}

// Inline viewer for one uploaded document: fetches the bytes with the
// admin key (plain <img src> can't carry the header) and renders an
// image or embedded PDF.
function DocumentViewer({ adminKey, submissionId, kind, label }) {
    const [doc, setDoc] = useState(null);
    const [error, setError] = useState(null);
    const urlRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await adminFetchVerificationDocument(adminKey, submissionId, kind);
                if (cancelled) { URL.revokeObjectURL(res.url); return; }
                urlRef.current = res.url;
                setDoc(res);
            } catch (err) {
                if (!cancelled) setError(formatAdminError(err));
            }
        })();
        return () => {
            cancelled = true;
            if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        };
    }, [adminKey, submissionId, kind]);

    return (
        <div className="rounded-lg border border-gray-200 overflow-hidden bg-gray-50">
            <div className="px-3 py-1.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-200 bg-white">{label}</div>
            {error && <div className="p-3 text-xs text-red-600">{error}</div>}
            {!doc && !error && <div className="p-3 text-xs text-gray-400">Loading…</div>}
            {doc && (doc.contentType.includes('pdf')
                ? <iframe title={label} src={doc.url} className="w-full h-72 bg-white" />
                : <img src={doc.url} alt={label} className="w-full max-h-72 object-contain bg-white" />
            )}
        </div>
    );
}

// Per-type decision recorder (ID / ADDRESS).
function DecisionPanel({ type, existing, onRecord, saving }) {
    const [decision, setDecision] = useState('PASSED');
    const [reasonCodes, setReasonCodes] = useState('');
    const [notes, setNotes] = useState('');

    return (
        <div className="rounded-lg border border-gray-200 p-3 space-y-2 bg-white">
            <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700">{type === 'ID' ? 'Identity (ID)' : 'Address (ADDRESS)'}</span>
                {existing
                    ? <Pill text={existing.decision} toneMap={DECISION_TONE} />
                    : <span className="text-[11px] text-gray-400">no decision yet</span>}
            </div>
            {existing?.completedAt && (
                <p className="text-[11px] text-gray-400">decided {formatAdminDate(existing.completedAt)}{existing.decidedBy ? ` by ${existing.decidedBy}` : ''}</p>
            )}
            <div className="flex gap-2">
                <select
                    value={decision}
                    onChange={(e) => setDecision(e.target.value)}
                    className="flex-1 px-2 py-1.5 rounded-md border border-gray-200 text-xs focus:border-brand-navy outline-none"
                >
                    {DECISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <button
                    type="button"
                    disabled={saving}
                    onClick={() => onRecord(type, { decision, reasonCodes: reasonCodes.split(',').map(s => s.trim()).filter(Boolean), notes })}
                    className="px-3 py-1.5 rounded-md bg-brand-navy text-white text-xs font-semibold hover:bg-brand-navy-light transition cursor-pointer disabled:opacity-50"
                >
                    Record
                </button>
            </div>
            <input
                value={reasonCodes}
                onChange={(e) => setReasonCodes(e.target.value)}
                placeholder="Reason codes (comma-separated, e.g. document_illegible)"
                className="w-full px-2 py-1.5 rounded-md border border-gray-200 text-xs focus:border-brand-navy outline-none"
            />
            <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes (visible to applicant on resubmit)"
                className="w-full px-2 py-1.5 rounded-md border border-gray-200 text-xs focus:border-brand-navy outline-none"
            />
        </div>
    );
}

// Referral panel (contract v0.2): mark the expert as referred to
// Meridial, hand the admin the shared opportunity link plus the exact
// Adzzat email the expert must sign up with. Referral is what makes the
// expert visible to Meridial's by-email lookup; revoking hides them again.
export function ReferPanel({ adminKey, userId, bothPassed, toast, prefill }) {
    const { handleApiError } = useAdminAuth();
    const [opportunityId, setOpportunityId] = useState(prefill?.opportunityId || '');
    const [requirementSetId, setRequirementSetId] = useState(prefill?.requirementSetId || '');
    const [busy, setBusy] = useState(false);
    const [referral, setReferral] = useState(null); // active referral row or null
    const [shareInfo, setShareInfo] = useState(null); // { link, email }, survives drawer reopen via refresh()

    const refresh = useCallback(async () => {
        try {
            const data = await adminListReferrals(adminKey, userId);
            const active = (data.referrals || []).find((r) => !r.revokedAt) || null;
            setReferral(active);
            // The list rebuilds link + email server-side, so the share
            // instructions stay available after closing/reopening the drawer.
            setShareInfo(active && active.link ? { link: active.link, email: active.email } : null);
        } catch (err) {
            if (isUnauthorized(err)) { handleApiError(err); return; }
            // other errors non-fatal: panel falls back to the refer form
        }
    }, [adminKey, userId, handleApiError]);

    useEffect(() => { refresh(); }, [refresh]);

    const refer = async () => {
        setBusy(true);
        try {
            const res = await adminReferExpert(adminKey, userId, {
                opportunityId: opportunityId.trim(),
                requirementSetId: requirementSetId.trim(),
            });
            setShareInfo(res);
            toast.success('Expert referred to Meridial.');
            refresh();
        } catch (err) {
            toast.error(formatAdminError(err));
        } finally {
            setBusy(false);
        }
    };

    const revoke = async () => {
        const confirmed = await adminConfirm({
            title: 'Revoke referral?',
            message: "Meridial's lookups for this expert will return not-found from now on. You can re-refer later.",
            confirmLabel: 'Revoke',
            tone: 'danger',
        });
        if (!confirmed) return;
        setBusy(true);
        try {
            await adminRevokeReferral(adminKey, userId);
            setShareInfo(null);
            toast.success('Referral revoked.');
            refresh();
        } catch (err) {
            toast.error(formatAdminError(err));
        } finally {
            setBusy(false);
        }
    };

    const copyInstructions = (link, email) => {
        const text = `Here is your Meridial opportunity link: ${link}\n\nImportant: sign up using this exact email address: ${email} — otherwise your Adzzat verification cannot be reused and you will be asked to verify again.`;
        navigator.clipboard.writeText(text);
        toast.success('Instructions copied — paste into your message to the expert.');
    };

    return (
        <div className="rounded-lg border border-gray-200 p-3 space-y-2 bg-white">
            <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700">Meridial referral</span>
                {referral
                    ? <span className="text-[11px] px-1.5 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">referred {formatAdminDate(referral.referredAt)}</span>
                    : !bothPassed && <span className="text-[11px] text-amber-600">requires PASSED on ID + ADDRESS</span>}
            </div>

            {!referral && (
                <>
                    <div className="grid grid-cols-2 gap-2">
                        <input value={opportunityId} onChange={(e) => setOpportunityId(e.target.value)} placeholder="opportunityId (oppo_invi_…)"
                            className="px-2 py-1.5 rounded-md border border-gray-200 text-xs focus:border-brand-navy outline-none" />
                        <input value={requirementSetId} onChange={(e) => setRequirementSetId(e.target.value)} placeholder="requirementSetId (ereq_invi_…)"
                            className="px-2 py-1.5 rounded-md border border-gray-200 text-xs focus:border-brand-navy outline-none" />
                    </div>
                    <button
                        type="button"
                        disabled={!bothPassed || busy || !opportunityId.trim() || !requirementSetId.trim()}
                        onClick={refer}
                        className="px-3 py-1.5 rounded-md bg-brand-navy text-white text-xs font-semibold hover:bg-brand-navy-light transition cursor-pointer disabled:opacity-40"
                    >
                        {busy ? 'Referring…' : 'Refer to Meridial'}
                    </button>
                </>
            )}

            {referral && (
                <div className="space-y-2">
                    {shareInfo && (
                        <div className="p-2 rounded-md bg-emerald-50 border border-emerald-200 space-y-1">
                            <p className="text-[11px] text-emerald-800 break-all font-mono">{shareInfo.link}</p>
                            <p className="text-[11px] text-emerald-800">
                                Expert must sign up with: <span className="font-mono font-semibold">{shareInfo.email}</span>
                            </p>
                            <button
                                type="button"
                                onClick={() => copyInstructions(shareInfo.link, shareInfo.email)}
                                className="text-[11px] font-semibold text-emerald-700 underline cursor-pointer"
                            >
                                Copy message for expert
                            </button>
                        </div>
                    )}
                    <p className="text-[11px] text-gray-500">
                        Meridial can look up this expert by their Adzzat email{shareInfo ? '' : ' (share details unavailable — check the referral record)'}. Remind them to sign up with that exact email.
                    </p>
                    <button type="button" disabled={busy} onClick={revoke}
                        className="text-[11px] font-semibold text-red-600 underline cursor-pointer disabled:opacity-40">
                        Revoke referral
                    </button>
                </div>
            )}
        </div>
    );
}

// downloadCredentialsJSON emits a Google-client_secret.json-style file so
// the partner can configure their integration without hand-assembling
// endpoints. Built client-side only — the secret never round-trips again.
function downloadCredentialsJSON(reveal, clients) {
    const meta = clients.find((c) => c.clientId === reveal.clientId) || {};
    const apiBase = (api.defaults.baseURL || window.location.origin).replace(/\/$/, '');
    const payload = {
        adzzat_partner_api: {
            client_id: reveal.clientId,
            client_secret: reveal.clientSecret,
            grant_type: 'client_credentials',
            scope: reveal.scope || meta.scope || 'verification:read',
            sandbox: reveal.sandbox ?? meta.sandbox ?? false,
            token_endpoint: `${apiBase}/oauth/token`,
            verification_by_token_endpoint: `${apiBase}/api/v1/experts/by-token/{externalRef}/verification`,
            verification_by_expert_id_endpoint: `${apiBase}/api/v1/experts/{adzzatExpertId}/verification`,
            token_type: 'Bearer',
            issued_at: new Date().toISOString(),
        },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `adzzat-partner-client_${reveal.clientId}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

// Partner OAuth clients admin: list / create / rotate. Secrets render
// exactly once after create/rotate.
function PartnerClientsDrawer({ adminKey, open, onClose, toast }) {
    const [clients, setClients] = useState([]);
    const [clientId, setClientId] = useState('');
    const [name, setName] = useState('');
    const [sandbox, setSandbox] = useState(false);
    const [secretReveal, setSecretReveal] = useState(null);
    const [busy, setBusy] = useState(false);

    const refresh = useCallback(async () => {
        try {
            const data = await adminListPartnerClients(adminKey);
            setClients(data.clients || []);
        } catch (err) {
            toast.error(formatAdminError(err));
        }
    }, [adminKey, toast]);

    useEffect(() => { if (open) refresh(); }, [open, refresh]);

    const create = async () => {
        setBusy(true);
        try {
            const res = await adminCreatePartnerClient(adminKey, { clientId: clientId.trim(), name: name.trim(), sandbox });
            setSecretReveal(res);
            setClientId(''); setName(''); setSandbox(false);
            refresh();
        } catch (err) {
            toast.error(formatAdminError(err));
        } finally {
            setBusy(false);
        }
    };

    const remove = async (id) => {
        const confirmed = await adminConfirm({
            title: `Delete client "${id}"?`,
            message: 'The partner immediately loses the ability to request new access tokens. Tokens already issued expire within an hour. This cannot be undone.',
            confirmLabel: 'Delete client',
            tone: 'danger',
        });
        if (!confirmed) return;
        setBusy(true);
        try {
            await adminDeletePartnerClient(adminKey, id);
            if (secretReveal?.clientId === id) setSecretReveal(null);
            toast.success(`Client ${id} deleted`);
            refresh();
        } catch (err) {
            toast.error(formatAdminError(err));
        } finally {
            setBusy(false);
        }
    };

    const rotate = async (id) => {
        setBusy(true);
        try {
            const res = await adminRotatePartnerClientSecret(adminKey, id);
            setSecretReveal(res);
            toast.success('Secret rotated — previous secret keeps working until the next rotation.');
        } catch (err) {
            toast.error(formatAdminError(err));
        } finally {
            setBusy(false);
        }
    };

    return (
        <AdminDrawer open={open} title="Partner API clients" onClose={onClose}>
            <div className="p-6 space-y-4">
                <p className="text-xs text-gray-500">
                    OAuth client-credentials for the Meridial Verification Fetch API.
                    Sandbox clients only ever see fixture data.
                </p>
                {secretReveal && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
                        <p className="text-xs font-bold text-amber-800">Save these credentials now — the secret is shown exactly once.</p>
                        <p className="text-[11px] font-mono break-all text-amber-900">client_id: {secretReveal.clientId}</p>
                        <p className="text-[11px] font-mono break-all text-amber-900">client_secret: {secretReveal.clientSecret}</p>
                        <div className="flex items-center gap-3 pt-1">
                            <button type="button" className="text-[11px] font-semibold underline cursor-pointer text-amber-700"
                                onClick={() => downloadCredentialsJSON(secretReveal, clients)}>
                                Download JSON
                            </button>
                            <button type="button" className="text-[11px] font-semibold underline cursor-pointer text-amber-700"
                                onClick={() => { navigator.clipboard.writeText(secretReveal.clientSecret); toast.success('Secret copied'); }}>
                                Copy secret
                            </button>
                        </div>
                    </div>
                )}
                <div className="space-y-2 p-3 rounded-lg border border-gray-200">
                    <p className="text-xs font-bold text-gray-700">New client</p>
                    <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="client id (e.g. meridial-prod)"
                        className="w-full px-2 py-1.5 rounded-md border border-gray-200 text-xs focus:border-brand-navy outline-none" />
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="display name"
                        className="w-full px-2 py-1.5 rounded-md border border-gray-200 text-xs focus:border-brand-navy outline-none" />
                    <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                        <input type="checkbox" checked={sandbox} onChange={(e) => setSandbox(e.target.checked)} className="accent-brand-navy" />
                        Sandbox client (fixtures only, never real data)
                    </label>
                    <button type="button" disabled={busy || !clientId.trim()} onClick={create}
                        className="px-3 py-1.5 rounded-md bg-brand-navy text-white text-xs font-semibold hover:bg-brand-navy-light transition cursor-pointer disabled:opacity-40">
                        Create client
                    </button>
                </div>
                <div className="space-y-2">
                    {clients.map((c) => (
                        <div key={c.clientId} className="flex items-center justify-between p-2 rounded-lg border border-gray-200">
                            <div>
                                <p className="text-xs font-semibold text-gray-800">{c.clientId} {c.sandbox && <span className="text-[10px] text-amber-600">(sandbox)</span>}</p>
                                <p className="text-[11px] text-gray-400">{c.name || '—'} · created {formatAdminDate(c.createdAt)}</p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                                <button type="button" disabled={busy} onClick={() => rotate(c.clientId)}
                                    className="text-[11px] font-semibold text-brand-navy underline cursor-pointer disabled:opacity-40">
                                    Rotate secret
                                </button>
                                <button type="button" disabled={busy} onClick={() => remove(c.clientId)}
                                    className="text-[11px] font-semibold text-red-600 underline cursor-pointer disabled:opacity-40">
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))}
                    {clients.length === 0 && <p className="text-xs text-gray-400">No clients yet.</p>}
                </div>
            </div>
        </AdminDrawer>
    );
}

export default function AdminVerifications() {
    const navigate = useNavigate();
    const toast = useToast();
    const { adminKey, isAuthenticated, setKey, signOut, handleApiError } = useAdminAuth();

    const [statusFilter, setStatusFilter] = useState('pending');
    const [rows, setRows] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [reviewing, setReviewing] = useState(null); // { submission, decisions }
    const [saving, setSaving] = useState(false);
    const [showClients, setShowClients] = useState(false);

    const fetchQueue = useCallback(async () => {
        if (!adminKey) return;
        setLoading(true);
        try {
            const data = await adminListVerifications(adminKey, { status: statusFilter, limit: 50 });
            setRows(data.submissions || []);
            setTotal(data.total || 0);
        } catch (err) {
            if (isUnauthorized(err)) { handleApiError(err); return; }
            toast.error(formatAdminError(err));
        } finally {
            setLoading(false);
        }
    }, [adminKey, statusFilter, handleApiError, toast]);

    useEffect(() => { if (isAuthenticated) fetchQueue(); }, [isAuthenticated, fetchQueue]);

    const openReview = async (row) => {
        try {
            const data = await adminGetVerification(adminKey, row.id);
            setReviewing(data);
        } catch (err) {
            toast.error(formatAdminError(err));
        }
    };

    const recordDecision = async (type, payload) => {
        setSaving(true);
        try {
            await adminRecordVerificationDecision(adminKey, reviewing.submission.id, { type, ...payload });
            toast.success(`${type} → ${payload.decision} recorded`);
            const data = await adminGetVerification(adminKey, reviewing.submission.id);
            setReviewing(data);
            fetchQueue();
        } catch (err) {
            toast.error(formatAdminError(err));
        } finally {
            setSaving(false);
        }
    };

    if (!isAuthenticated) {
        return (
            <AdminAuthGate
                title="Admin · Verifications"
                subtitle="Enter your admin key to review identity verifications."
                onAuthenticate={async (key) => {
                    const res = await adminListVerifications(key, { limit: 1 });
                    if (!res || typeof res !== 'object') throw new Error('Invalid response from server.');
                    setKey(key);
                }}
            />
        );
    }

    const decisionsByType = {};
    (reviewing?.decisions || []).forEach((d) => { decisionsByType[d.type] = d; });
    const bothPassed = decisionsByType.ID?.decision === 'PASSED' && decisionsByType.ADDRESS?.decision === 'PASSED';

    return (
        <AdminShell>
            <AdminPageHeader
                title="Identity Verifications"
                subtitle={`${total.toLocaleString()} submission${total === 1 ? '' : 's'} · review queue for verification-required jobs · feeds the Meridial partner API`}
                icon={<AdminIcon name="check" />}
                breadcrumbs={[{ label: 'Admin' }, { label: 'Verifications' }]}
                actions={
                    <>
                        <AdminToolbarButton variant="ghost" size="sm" onClick={() => triggerCmdK()} title="Command palette (⌘K)">⌘K</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/admin/jobs')}>Jobs</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/admin/companies')}>Companies</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/ranker')}>Ranker</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/judge')}>Judge</AdminToolbarButton>
                        <AdminToolbarButton variant="primary" onClick={() => setShowClients(true)} icon={<AdminIcon name="bolt" />}>Partner clients</AdminToolbarButton>
                        <AdminToolbarButton variant="ghost" size="sm" onClick={() => { signOut(); }}>Sign out</AdminToolbarButton>
                    </>
                }
            />

            <AdminStatsBar stats={[
                { label: 'In queue', value: total, hint: statusFilter || 'all statuses', tone: 'warning', icon: <AdminIcon name="clipboard" /> },
                { label: 'On this page', value: rows.length, hint: 'max 50', tone: 'info', icon: <AdminIcon name="document" /> },
            ]} />

            <div className="flex gap-1 mb-4">
                {STATUS_TABS.map((t) => (
                    <button
                        key={t.value}
                        type="button"
                        onClick={() => setStatusFilter(t.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${statusFilter === t.value ? 'bg-brand-navy text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {rows.length === 0 && !loading ? (
                <AdminEmptyState
                    icon={<AdminIcon name="check" />}
                    title="Queue is clear"
                    message={statusFilter ? `No ${statusFilter.replace('_', ' ')} submissions.` : 'No verification submissions yet.'}
                />
            ) : (
                <AdminTable>
                    <thead>
                        <tr>
                            <AdminTH>Applicant</AdminTH>
                            <AdminTH>Job</AdminTH>
                            <AdminTH>Documents</AdminTH>
                            <AdminTH>Submitted</AdminTH>
                            <AdminTH>Status</AdminTH>
                            <AdminTH>&nbsp;</AdminTH>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <AdminTR key={r.id}>
                                <AdminTD>
                                    <p className="font-medium text-gray-900">{r.legalFirstName} {r.legalLastName}</p>
                                    <p className="text-[11px] text-gray-400">{r.email || r.displayName}</p>
                                </AdminTD>
                                <AdminTD>{r.jobTitle || `#${r.jobId}`}</AdminTD>
                                <AdminTD>
                                    <span className="text-[11px] text-gray-500">{r.idDocumentType} · {r.addressDocumentType} · selfie</span>
                                </AdminTD>
                                <AdminTD>{formatAdminDate(r.createdAt)}</AdminTD>
                                <AdminTD><Pill text={r.status} toneMap={STATUS_TONE} /></AdminTD>
                                <AdminTD>
                                    <AdminToolbarButton variant="secondary" size="sm" onClick={() => openReview(r)}>Review</AdminToolbarButton>
                                </AdminTD>
                            </AdminTR>
                        ))}
                    </tbody>
                </AdminTable>
            )}

            {reviewing && (
                <AdminDrawer
                    open
                    title={`${reviewing.submission.legalFirstName} ${reviewing.submission.legalLastName}`}
                    onClose={() => setReviewing(null)}
                >
                    <div className="p-6 space-y-4">
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-600">
                            <span className="text-gray-400">DOB</span><span>{reviewing.submission.dateOfBirth}</span>
                            <span className="text-gray-400">Address</span>
                            <span>{[reviewing.submission.city, reviewing.submission.state, reviewing.submission.country, reviewing.submission.postalCode].filter(Boolean).join(', ')}</span>
                            <span className="text-gray-400">Consent</span>
                            <span>{reviewing.submission.consentConfirmed ? `✓ ${formatAdminDate(reviewing.submission.consentedAt)}` : '✗ missing'}</span>
                            <span className="text-gray-400">Status</span>
                            <span><Pill text={reviewing.submission.status} toneMap={STATUS_TONE} /></span>
                        </div>

                        <DocumentViewer adminKey={adminKey} submissionId={reviewing.submission.id} kind="id" label={`Government ID — ${reviewing.submission.idDocumentType}`} />
                        <DocumentViewer adminKey={adminKey} submissionId={reviewing.submission.id} kind="selfie" label="Selfie" />
                        <DocumentViewer adminKey={adminKey} submissionId={reviewing.submission.id} kind="address" label={`Proof of address — ${reviewing.submission.addressDocumentType}`} />

                        <DecisionPanel type="ID" existing={decisionsByType.ID} onRecord={recordDecision} saving={saving} />
                        <DecisionPanel type="ADDRESS" existing={decisionsByType.ADDRESS} onRecord={recordDecision} saving={saving} />

                        <ReferPanel
                            key={reviewing.submission.id}
                            adminKey={adminKey}
                            userId={reviewing.submission.userId}
                            bothPassed={bothPassed}
                            toast={toast}
                            prefill={reviewing.job}
                        />
                    </div>
                </AdminDrawer>
            )}

            <PartnerClientsDrawer adminKey={adminKey} open={showClients} onClose={() => setShowClients(false)} toast={toast} />

            <AdminCommandPalette
                actions={[
                    { id: 'clients', group: 'Actions', label: 'Partner API clients', hint: 'Create / rotate Meridial credentials', icon: <AdminIcon name="bolt" />, onSelect: () => setShowClients(true) },
                    { id: 'refresh', group: 'Actions', label: 'Refresh queue', icon: <AdminIcon name="refresh" />, onSelect: () => fetchQueue() },
                    { id: 'jobs', group: 'Navigate', label: 'Go to Jobs', hint: '/admin/jobs', icon: <AdminIcon name="briefcase" />, onSelect: () => navigate('/admin/jobs') },
                    { id: 'companies', group: 'Navigate', label: 'Go to Companies', hint: '/admin/companies', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/admin/companies') },
                    { id: 'ranker', group: 'Navigate', label: 'Go to Ranker', hint: '/superadmin/ranker', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/ranker') },
                    { id: 'judge', group: 'Navigate', label: 'Go to Judge', hint: '/superadmin/judge', icon: <AdminIcon name="sparkles" />, onSelect: () => navigate('/superadmin/judge') },
                    { id: 'analytics', group: 'Navigate', label: 'Go to Analytics', hint: '/superadmin/analytics', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/analytics') },
                    { id: 'filter-pending', group: 'Filter', label: 'Show pending', icon: <AdminIcon name="clipboard" />, onSelect: () => setStatusFilter('pending') },
                    { id: 'filter-resubmit', group: 'Filter', label: 'Show resubmit requested', icon: <AdminIcon name="refresh" />, onSelect: () => setStatusFilter('resubmit_requested') },
                    { id: 'filter-decided', group: 'Filter', label: 'Show decided', icon: <AdminIcon name="check" />, onSelect: () => setStatusFilter('decided') },
                    { id: 'logout', group: 'Account', label: 'Sign out', icon: <AdminIcon name="logout" />, onSelect: () => { signOut(); } },
                ]}
            />
        </AdminShell>
    );
}

function triggerCmdK() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true, bubbles: true }));
}
