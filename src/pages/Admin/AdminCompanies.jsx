import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import {
    adminListCompanies,
    adminCreateCompany,
    adminUpdateCompany,
    adminDeleteCompany,
    adminVerifyCompany,
    adminUploadCompanyLogo,
    adminListAliases,
    adminAddAlias,
    adminRemoveAlias,
} from '../../api/adminCompanies';
import {
    AdminShell,
    AdminPageHeader,
    AdminAuthGate,
    AdminStatusBadge,
    AdminStatsBar,
    AdminSearchBar,
    AdminEmptyState,
    AdminCommandPalette,
    AdminToolbarButton,
    AdminTable,
    AdminTH,
    AdminTR,
    AdminTD,
    AdminIcon,
    adminConfirm,
    useAdminAuth,
} from '../../components/admin';
import { formatAdminError, isUnauthorized } from '../../lib/admin';

const STATUS_TABS = [
    { value: '', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'pending_review', label: 'Pending review' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'merged', label: 'Merged' },
];
const SIZE_BANDS = ['', '1-10', '11-50', '51-200', '201-500', '501-1000', '1001-5000', '5001-10000', '10001+'];
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export default function AdminCompanies() {
    const navigate = useNavigate();
    const { adminKey, setKey, signOut, handleApiError } = useAdminAuth();
    const [companies, setCompanies] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [statusFilter, setStatusFilter] = useState('');
    const [search, setSearch] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);
    const [page, setPage] = useState(0);
    const limit = 25;

    const fetchData = useCallback(async () => {
        if (!adminKey) return;
        setLoading(true);
        setError(null);
        try {
            const params = { limit, offset: page * limit };
            if (statusFilter) params.status = statusFilter;
            if (search) params.q = search;
            const result = await adminListCompanies(adminKey, params);
            setCompanies(result.companies || []);
            setTotal(result.total || 0);
        } catch (err) {
            handleApiError(err);
            setError(isUnauthorized(err) ? 'Session expired — please re-enter your admin key.' : formatAdminError(err));
        } finally {
            setLoading(false);
        }
    }, [adminKey, page, statusFilter, search, handleApiError]);

    useEffect(() => { fetchData(); }, [fetchData]);

    if (!adminKey) {
        return (
            <AdminAuthGate
                title="Admin · Companies"
                subtitle="Enter your admin key to manage companies."
                onAuthenticate={async (key) => {
                    // Verify the key works by hitting the list endpoint with limit=1.
                    await adminListCompanies(key, { limit: 1 });
                    setKey(key);
                }}
            />
        );
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));

    // Stats are computed from the current page since the BE doesn't yet
    // expose a dedicated counts endpoint. The "visible" hint clarifies.
    const stats = useMemo(() => {
        const byStatus = companies.reduce((acc, c) => {
            acc[c.status] = (acc[c.status] || 0) + 1;
            return acc;
        }, {});
        const verified = companies.filter((c) => !!c.verifiedAt).length;
        return [
            { label: 'Total', value: total, hint: companies.length === total ? 'All loaded' : `${companies.length} on this page`, tone: 'default', icon: <AdminIcon name="building" /> },
            { label: 'Active', value: byStatus.active || 0, hint: 'visible', tone: 'success', icon: <AdminIcon name="check" /> },
            { label: 'Pending', value: byStatus.pending_review || 0, hint: 'awaiting verify', tone: 'warning', icon: <AdminIcon name="clock" /> },
            { label: 'Verified', value: verified, hint: `${total > 0 ? Math.round((verified / Math.max(companies.length, 1)) * 100) : 0}% of visible`, tone: 'info', icon: <AdminIcon name="shield-check" /> },
        ];
    }, [companies, total]);

    const commandActions = useMemo(() => [
        { id: 'new-company', group: 'Actions', label: 'New company', hint: 'Create a new company entity', icon: <AdminIcon name="plus" />, onSelect: () => { setEditing(null); setShowForm(true); } },
        { id: 'go-jobs', group: 'Navigate', label: 'Go to Jobs', hint: '/admin/jobs', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/admin/jobs') },
        { id: 'go-blog', group: 'Navigate', label: 'Go to Blog', hint: '/superadmin/blogs', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/blogs') },
        { id: 'go-analytics', group: 'Navigate', label: 'Go to Analytics', hint: '/superadmin/analytics', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/analytics') },
        { id: 'go-ranker', group: 'Navigate', label: 'Go to Ranker', hint: '/superadmin/ranker', icon: <AdminIcon name="arrow-right" />, onSelect: () => navigate('/superadmin/ranker') },
        { id: 'go-resume-parser', group: 'Navigate', label: 'Go to Resume parser', hint: '/superadmin/resume-parser', icon: <AdminIcon name="document" />, onSelect: () => navigate('/superadmin/resume-parser') },
        { id: 'go-judge', group: 'Navigate', label: 'Go to Judge', hint: '/superadmin/judge', icon: <AdminIcon name="sparkles" />, onSelect: () => navigate('/superadmin/judge') },
        { id: 'go-verifications', group: 'Navigate', label: 'Go to Verifications', hint: '/superadmin/verifications', icon: <AdminIcon name="check" />, onSelect: () => navigate('/superadmin/verifications') },
        { id: 'pending-review', group: 'Filter', label: 'Show pending review', hint: 'Companies awaiting verify', icon: <AdminIcon name="clock" />, onSelect: () => { setStatusFilter('pending_review'); setPage(0); } },
        { id: 'all', group: 'Filter', label: 'Show all companies', hint: 'Reset filters', icon: <AdminIcon name="check" />, onSelect: () => { setStatusFilter(''); setSearch(''); setPage(0); } },
        { id: 'logout', group: 'Account', label: 'Sign out', hint: 'Clear admin key from this session', icon: <AdminIcon name="logout" />, onSelect: () => { signOut(); } },
    ], [navigate]);

    const commandFetcher = async (q) => {
        try {
            const r = await adminListCompanies(adminKey, { q, limit: 5 });
            return (r.companies || []).map((c) => ({
                id: `c-${c.id}`,
                group: 'Companies',
                label: c.name,
                hint: `${c.slug} · ${c.status}${c.verifiedAt ? ' · ✓' : ''}`,
                icon: c.logoUrl ? <img src={c.logoUrl} alt="" className="w-4 h-4 rounded object-contain" /> : <AdminIcon name="building" />,
                onSelect: () => { setEditing(c); setShowForm(true); },
            }));
        } catch {
            return [];
        }
    };

    return (
        <AdminShell>
            <AdminPageHeader
                title="Companies"
                subtitle="Single source of truth for company identity, logos, aliases and audit history."
                icon={<AdminIcon name="building" />}
                breadcrumbs={[{ label: 'Admin', href: '#' }, { label: 'Companies' }]}
                actions={
                    <>
                        <AdminToolbarButton variant="ghost" size="sm" onClick={() => triggerCommandPalette()} title="Command palette (⌘K)">⌘K</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/admin/jobs')} icon={<AdminIcon name="arrow-right" />}>Jobs</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/blogs')}>Blog</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/ranker')}>Ranker</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/resume-parser')}>Resume parser</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/judge')}>Judge</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/verifications')}>Verifications</AdminToolbarButton>
                        <AdminToolbarButton variant="secondary" onClick={() => { signOut(); }}>Sign out</AdminToolbarButton>
                        <AdminToolbarButton variant="primary" onClick={() => { setEditing(null); setShowForm(true); }} icon={<AdminIcon name="plus" />}>New company</AdminToolbarButton>
                    </>
                }
            />

            <AdminStatsBar stats={stats} />

            <AdminSearchBar
                query={search}
                onQueryChange={(q) => { setSearch(q); setPage(0); }}
                placeholder="Search by name, slug, or normalized name…"
                statusOptions={STATUS_TABS}
                activeStatus={statusFilter}
                onStatusChange={(s) => { setStatusFilter(s); setPage(0); }}
                resultCount={total}
            />

            {error ? (
                <div className="bg-red-50 border border-red-100 text-red-700 text-sm p-3 rounded-lg mb-4">{error}</div>
            ) : null}

            {loading ? (
                <AdminEmptyState kind="loading" />
            ) : companies.length === 0 ? (
                <AdminEmptyState
                    title="No companies yet"
                    message={search || statusFilter ? 'Try removing filters.' : 'Click "New company" to add the first one.'}
                    action={
                        !search && !statusFilter ? (
                            <AdminToolbarButton variant="primary" onClick={() => { setEditing(null); setShowForm(true); }}>Create company</AdminToolbarButton>
                        ) : null
                    }
                />
            ) : (
                <AdminTable>
                    <thead className="bg-gray-50">
                        <tr>
                            <AdminTH>Logo</AdminTH>
                            <AdminTH>Name</AdminTH>
                            <AdminTH>Slug</AdminTH>
                            <AdminTH>Status</AdminTH>
                            <AdminTH>Verified</AdminTH>
                            <AdminTH>Industry</AdminTH>
                            <AdminTH className="text-right">Jobs</AdminTH>
                            <AdminTH className="text-right">Actions</AdminTH>
                        </tr>
                    </thead>
                    <tbody>
                        {companies.map((c) => (
                            <AdminTR key={c.id}>
                                <AdminTD>
                                    {c.logoUrl ? (
                                        <img src={c.logoUrl} alt={c.name} className="h-8 w-8 object-contain rounded border border-gray-100" />
                                    ) : (
                                        <div className="h-8 w-8 rounded bg-gray-100 flex items-center justify-center text-xs font-semibold text-gray-500">
                                            {(c.name || '?').charAt(0).toUpperCase()}
                                        </div>
                                    )}
                                </AdminTD>
                                <AdminTD className="font-medium text-gray-900">{c.name}</AdminTD>
                                <AdminTD className="text-gray-500 font-mono text-xs">{c.slug}</AdminTD>
                                <AdminTD><AdminStatusBadge status={c.status} dot /></AdminTD>
                                <AdminTD>
                                    {c.verifiedAt ? <span className="text-green-600 font-bold">✓</span> : <span className="text-gray-300">—</span>}
                                </AdminTD>
                                <AdminTD className="text-gray-500">{c.industry || '—'}</AdminTD>
                                <AdminTD align="right">
                                    <span className="inline-flex items-baseline gap-1">
                                        <span className="font-semibold text-gray-900 tabular-nums">{(c.jobCount ?? 0).toLocaleString()}</span>
                                        {c.activeJobCount > 0 ? (
                                            <span className="text-[11px] text-green-600 tabular-nums">· {c.activeJobCount} active</span>
                                        ) : null}
                                    </span>
                                </AdminTD>
                                <AdminTD align="right">
                                    <div className="inline-flex items-center gap-1">
                                        <AdminToolbarButton variant="ghost" size="sm" onClick={() => { setEditing(c); setShowForm(true); }}>Edit</AdminToolbarButton>
                                        {!c.verifiedAt && c.status !== 'merged' ? (
                                            <AdminToolbarButton variant="ghost" size="sm" onClick={async () => {
                                                try { await adminVerifyCompany(adminKey, c.id); fetchData(); }
                                                catch (err) { setError(err?.response?.data?.error || err.message); }
                                            }}>Verify</AdminToolbarButton>
                                        ) : null}
                                        <AdminToolbarButton variant="ghost" size="sm" onClick={async () => {
                                            const ok = await adminConfirm({
                                                title: `Delete ${c.name}?`,
                                                message: 'Soft-delete only — refuses if any active jobs reference this company.',
                                                tone: 'danger',
                                                confirmLabel: 'Delete',
                                            });
                                            if (!ok) return;
                                            try { await adminDeleteCompany(adminKey, c.id); fetchData(); }
                                            catch (err) { setError(formatAdminError(err)); }
                                        }}>Delete</AdminToolbarButton>
                                    </div>
                                </AdminTD>
                            </AdminTR>
                        ))}
                    </tbody>
                </AdminTable>
            )}

            <Pagination page={page} totalPages={totalPages} total={total} onPrev={() => setPage((p) => Math.max(0, p - 1))} onNext={() => setPage((p) => p + 1)} />

            {showForm ? (
                <CompanyFormModal
                    adminKey={adminKey}
                    company={editing}
                    onClose={() => setShowForm(false)}
                    onSaved={() => { setShowForm(false); fetchData(); }}
                />
            ) : null}

            <AdminCommandPalette actions={commandActions} fetcher={commandFetcher} />
        </AdminShell>
    );
}

function triggerCommandPalette() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true, bubbles: true }));
}

function Pagination({ page, totalPages, total, onPrev, onNext }) {
    return (
        <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
            <div>Total: {total.toLocaleString()}</div>
            <div className="flex items-center gap-2">
                <AdminToolbarButton variant="secondary" size="sm" disabled={page === 0} onClick={onPrev}>← Prev</AdminToolbarButton>
                <span className="px-2">Page {page + 1} / {totalPages}</span>
                <AdminToolbarButton variant="secondary" size="sm" disabled={page + 1 >= totalPages} onClick={onNext}>Next →</AdminToolbarButton>
            </div>
        </div>
    );
}

// --- Company form modal ---

function CompanyFormModal({ adminKey, company, onClose, onSaved }) {
    const isEdit = !!company;
    const [form, setForm] = useState(() => ({
        slug: company?.slug || '',
        name: company?.name || '',
        website: company?.website || '',
        description: company?.description || '',
        hqCountry: company?.hqCountry || '',
        hqCity: company?.hqCity || '',
        industry: company?.industry || '',
        employeeSizeBand: company?.employeeSizeBand || '',
        foundedYear: company?.foundedYear ?? '',
        status: company?.status || 'pending_review',
    }));
    const [logoFile, setLogoFile] = useState(null);
    const [logoUploading, setLogoUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState(null);
    const [aliases, setAliases] = useState([]);
    const [newAlias, setNewAlias] = useState('');

    useEffect(() => {
        if (!company?.id) return;
        adminListAliases(adminKey, company.id).then(setAliases).catch(console.error);
    }, [adminKey, company?.id]);

    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const handleLogo = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!LOGO_TYPES.includes(file.type)) { setErr('logo must be PNG/JPEG/WebP'); return; }
        if (file.size > LOGO_MAX_BYTES) { setErr('logo must be ≤ 2MB'); return; }
        setLogoFile(file);
        setErr(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setErr(null);
        try {
            const payload = {
                slug: form.slug || undefined,
                name: form.name,
                website: form.website,
                description: form.description,
                hqCountry: form.hqCountry,
                hqCity: form.hqCity,
                industry: form.industry,
                employeeSizeBand: form.employeeSizeBand,
                foundedYear: form.foundedYear === '' ? null : Number(form.foundedYear),
                status: form.status,
            };
            let saved;
            if (isEdit) {
                saved = await adminUpdateCompany(adminKey, company.id, payload, company.updatedAt);
            } else {
                saved = await adminCreateCompany(adminKey, payload);
            }
            if (logoFile && saved?.id) {
                setLogoUploading(true);
                await adminUploadCompanyLogo(adminKey, saved.id, logoFile);
            }
            onSaved();
        } catch (e) {
            setErr(e?.response?.data?.error || e.message);
        } finally {
            setSaving(false);
            setLogoUploading(false);
        }
    };

    const handleAddAlias = async () => {
        if (!newAlias.trim() || !company?.id) return;
        try {
            await adminAddAlias(adminKey, company.id, newAlias.trim());
            setNewAlias('');
            setAliases(await adminListAliases(adminKey, company.id));
        } catch (e) {
            setErr(e?.response?.data?.error || e.message);
        }
    };
    const handleRemoveAlias = async (id) => {
        try {
            await adminRemoveAlias(adminKey, id);
            setAliases(await adminListAliases(adminKey, company.id));
        } catch (e) {
            setErr(e?.response?.data?.error || e.message);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-gray-100">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white z-10">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">{isEdit ? `Edit ${company.name}` : 'New company'}</h2>
                        <p className="text-xs text-gray-500 mt-0.5">{isEdit ? `slug: ${company.slug}` : 'Status defaults to pending_review until verified.'}</p>
                    </div>
                    <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
                </div>

                <div className="p-6 space-y-4">
                    {err ? <div className="bg-red-50 border border-red-100 text-red-700 text-sm p-3 rounded-lg">{err}</div> : null}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormField label="Name *" required>
                            <input value={form.name} onChange={(e) => set('name', e.target.value)} required className={inputCls} />
                        </FormField>
                        <FormField label="Slug" hint="auto-generated from name if blank">
                            <input value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="acme" className={inputCls} />
                        </FormField>
                        <FormField label="Website">
                            <input value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://acme.com" className={inputCls} />
                        </FormField>
                        <FormField label="Industry">
                            <input value={form.industry} onChange={(e) => set('industry', e.target.value)} placeholder="Software" className={inputCls} />
                        </FormField>
                        <FormField label="HQ country" hint="ISO-2 or ISO-3">
                            <input value={form.hqCountry} onChange={(e) => set('hqCountry', e.target.value.toUpperCase())} placeholder="US" maxLength={3} className={inputCls} />
                        </FormField>
                        <FormField label="HQ city">
                            <input value={form.hqCity} onChange={(e) => set('hqCity', e.target.value)} placeholder="San Francisco" className={inputCls} />
                        </FormField>
                        <FormField label="Employee size">
                            <select value={form.employeeSizeBand} onChange={(e) => set('employeeSizeBand', e.target.value)} className={inputCls}>
                                {SIZE_BANDS.map((s) => <option key={s} value={s}>{s || '—'}</option>)}
                            </select>
                        </FormField>
                        <FormField label="Founded year">
                            <input type="number" min={1700} max={2100} value={form.foundedYear} onChange={(e) => set('foundedYear', e.target.value)} className={inputCls} />
                        </FormField>
                        <FormField label="Status">
                            <select value={form.status} onChange={(e) => set('status', e.target.value)} className={inputCls}>
                                <option value="pending_review">pending_review</option>
                                <option value="active">active</option>
                                <option value="suspended">suspended</option>
                            </select>
                        </FormField>
                    </div>

                    <FormField label="Description">
                        <textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={3} className={inputCls} />
                    </FormField>

                    <FormField label="Logo" hint="PNG / JPEG / WebP, ≤ 2 MB. Used on every job for this company.">
                        <div className="flex items-center gap-3">
                            {company?.logoUrl ? <img src={company.logoUrl} alt="" className="h-12 w-12 rounded border border-gray-100 object-contain" /> : null}
                            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogo} className="text-sm" />
                        </div>
                    </FormField>

                    {isEdit ? (
                        <div className="border border-gray-100 rounded-lg p-3">
                            <div className="text-sm font-medium text-gray-700 mb-2">Aliases</div>
                            <p className="text-xs text-gray-500 mb-2">Names that should auto-resolve to this company (e.g. "Acme Corporation", "ACME Inc").</p>
                            <div className="flex gap-2 mb-2">
                                <input value={newAlias} onChange={(e) => setNewAlias(e.target.value)} placeholder='e.g. "Acme Corporation"' className={`${inputCls} flex-1`} />
                                <AdminToolbarButton type="button" variant="secondary" onClick={handleAddAlias}>Add</AdminToolbarButton>
                            </div>
                            <div className="space-y-1">
                                {aliases.map((a) => (
                                    <div key={a.id} className="flex items-center justify-between text-xs bg-gray-50 px-2 py-1 rounded">
                                        <span><b>{a.alias}</b> · <span className="text-gray-500 font-mono">{a.normalized}</span></span>
                                        <button type="button" onClick={() => handleRemoveAlias(a.id)} className="text-red-600 hover:underline">Remove</button>
                                    </div>
                                ))}
                                {aliases.length === 0 ? <div className="text-xs text-gray-400">No aliases yet.</div> : null}
                            </div>
                        </div>
                    ) : null}
                </div>

                <div className="px-6 py-3 border-t border-gray-100 flex justify-end gap-2 sticky bottom-0 bg-white">
                    <AdminToolbarButton type="button" variant="secondary" onClick={onClose}>Cancel</AdminToolbarButton>
                    <AdminToolbarButton type="submit" variant="primary" disabled={saving || logoUploading}>
                        {saving ? 'Saving…' : logoUploading ? 'Uploading logo…' : isEdit ? 'Update company' : 'Create company'}
                    </AdminToolbarButton>
                </div>
            </form>
        </div>
    );
}

const inputCls = 'w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm';

function FormField({ label, hint, required, children }) {
    return (
        <label className="block">
            <span className="block text-xs font-medium text-gray-700 mb-1">
                {label}{required ? null : null}
                {hint ? <span className="ml-1 text-gray-400 font-normal">· {hint}</span> : null}
            </span>
            {children}
        </label>
    );
}

