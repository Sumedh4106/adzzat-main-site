import React, { useState, useMemo } from 'react';
import { adminBulkValidateJobs, adminBulkCreateJobs, adminDownloadBulkJobsTemplate } from '../../api/adminCompanies';
import { adminConfirm } from '../../components/admin';

/**
 * BulkJobUploadModal — paste/upload a JSON manifest, validate, then commit.
 * Enforces: validate-before-apply, row count cap, body cap, default
 * status=draft for safety.
 */
export default function BulkJobUploadModal({ adminKey, onClose, onSuccess }) {
    const [rawText, setRawText] = useState('');
    const [parsed, setParsed] = useState(null);
    const [parseErr, setParseErr] = useState(null);
    const [validateResult, setValidateResult] = useState(null);
    const [applyResult, setApplyResult] = useState(null);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState(0);
    const [statusFilter, setStatusFilter] = useState('all');

    const handleFile = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => setRawText(String(reader.result));
        reader.readAsText(file);
    };

    const handleParse = () => {
        try {
            const obj = JSON.parse(rawText);
            if (!obj || !Array.isArray(obj.jobs)) {
                setParseErr('manifest must be { "jobs": [...] }');
                setParsed(null);
                return;
            }
            setParsed(obj);
            setParseErr(null);
            setValidateResult(null);
            setApplyResult(null);
        } catch (err) {
            setParseErr(err.message);
            setParsed(null);
        }
    };

    const handleValidate = async () => {
        if (!parsed) return;
        setBusy(true);
        setProgress(0);
        try {
            const result = await adminBulkValidateJobs(adminKey, parsed, (e) => {
                if (e.total) setProgress(Math.round((e.loaded * 100) / e.total));
            });
            setValidateResult(result);
        } catch (err) {
            const msg = err?.response?.data?.error || err.message;
            setValidateResult({ error: msg });
        } finally {
            setBusy(false);
        }
    };

    const handleApply = async () => {
        if (!parsed || !validateResult || validateResult.error) return;
        const ok = await adminConfirm({
            title: `Insert up to ${parsed.jobs.length} jobs?`,
            message: 'This commits all rows that passed validation. There is no undo for inserted rows — you would have to close them individually.',
            confirmLabel: 'Insert',
        });
        if (!ok) return;
        setBusy(true);
        setProgress(0);
        try {
            const result = await adminBulkCreateJobs(adminKey, parsed, (e) => {
                if (e.total) setProgress(Math.round((e.loaded * 100) / e.total));
            });
            setApplyResult(result);
            if (onSuccess) onSuccess(result);
        } catch (err) {
            const msg = err?.response?.data?.error || err.message;
            setApplyResult({ error: msg });
        } finally {
            setBusy(false);
        }
    };

    const downloadTemplate = async () => {
        try {
            await adminDownloadBulkJobsTemplate(adminKey);
        } catch (err) {
            console.error('template download failed', err);
        }
    };

    const downloadErrorReport = () => {
        const result = applyResult || validateResult;
        if (!result?.rows) return;
        const errors = result.rows.filter((r) => r.status === 'error' || r.status === 'candidate');
        const csv = [
            ['index', 'status', 'externalId', 'title', 'companySlug', 'errors'].join(','),
            ...errors.map((r) =>
                [r.index, r.status, r.externalId || '', JSON.stringify(r.title || ''), r.companySlug || '', JSON.stringify((r.errors || []).join('; '))].join(','),
            ),
        ].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bulk-jobs-errors.csv';
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    };

    const filteredRows = useMemo(() => {
        const r = applyResult?.rows || validateResult?.rows || [];
        if (statusFilter === 'all') return r;
        return r.filter((row) => row.status === statusFilter);
    }, [statusFilter, applyResult, validateResult]);

    const summary = applyResult || validateResult;

    return (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden">
                <div className="px-6 py-4 border-b flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold">Bulk Upload Jobs</h2>
                        <p className="text-xs text-gray-500 mt-0.5">Paste a JSON manifest or upload a file. Validate first; apply only after a successful dry-run.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={downloadTemplate} className="px-3 py-1.5 text-xs text-blue-600 border border-blue-200 rounded hover:bg-blue-50">Download template</button>
                        <button onClick={onClose} className="px-3 py-1.5 text-xs text-gray-600 border border-gray-200 rounded hover:bg-gray-50">Close</button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Upload .json file</label>
                            <input type="file" accept="application/json" onChange={handleFile} className="block w-full text-sm" />
                        </div>
                        <div className="text-right">
                            <button onClick={handleParse} disabled={!rawText} className="px-3 py-1.5 text-sm bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-50">Parse manifest</button>
                        </div>
                    </div>

                    <textarea
                        value={rawText}
                        onChange={(e) => setRawText(e.target.value)}
                        placeholder='{ "version": 1, "options": {"strict": true, "createCompaniesFromName": true}, "jobs": [...] }'
                        rows={8}
                        className="w-full font-mono text-xs border border-gray-300 rounded p-2"
                    />

                    {parseErr ? <div className="text-sm text-red-700 bg-red-50 p-2 rounded">JSON parse error: {parseErr}</div> : null}

                    {parsed ? (
                        <div className="bg-gray-50 p-3 rounded text-xs space-y-1">
                            <div><b>Detected:</b> {parsed.jobs.length} job rows · createCompaniesFromName={String(!!parsed.options?.createCompaniesFromName)} · strict={String(!!parsed.options?.strict)}</div>
                            <div className="flex gap-2 mt-2">
                                <button onClick={handleValidate} disabled={busy} className="px-3 py-1.5 text-sm bg-yellow-500 text-white rounded hover:bg-yellow-600 disabled:opacity-50">
                                    {busy ? `Validating… ${progress}%` : 'Validate (dry-run)'}
                                </button>
                                <button onClick={handleApply} disabled={busy || !validateResult || !!validateResult.error} className="px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50">
                                    {busy ? `Applying… ${progress}%` : 'Apply (insert)'}
                                </button>
                            </div>
                        </div>
                    ) : null}

                    {summary ? (
                        <div className="border rounded-lg overflow-hidden">
                            <div className="bg-gray-50 px-4 py-2 text-sm flex items-center gap-4 flex-wrap">
                                <b>{summary.mode} report</b>
                                {summary.error ? <span className="text-red-700">Error: {summary.error}</span> : (
                                    <>
                                        <span>{summary.total} total</span>
                                        <span className="text-green-700">{summary.inserted} inserted/ok</span>
                                        <span className="text-yellow-700">{summary.skipped} skipped</span>
                                        <span className="text-orange-700">{summary.needsConfirm} needs confirm</span>
                                        <span className="text-red-700">{summary.errors} errors</span>
                                        <span className="text-gray-500">{summary.durationMs}ms</span>
                                    </>
                                )}
                                {summary.rows ? (
                                    <button onClick={downloadErrorReport} className="ml-auto text-xs text-blue-600 hover:underline">Download error CSV</button>
                                ) : null}
                            </div>
                            {summary.rows ? (
                                <>
                                    <div className="px-4 py-1 border-b bg-white text-xs flex gap-2">
                                        {['all', 'ok', 'inserted', 'skipped', 'error', 'candidate'].map((s) => (
                                            <button key={s} onClick={() => setStatusFilter(s)} className={`px-2 py-0.5 rounded ${statusFilter === s ? 'bg-blue-100 text-blue-700' : 'text-gray-500 hover:bg-gray-100'}`}>
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="max-h-72 overflow-y-auto">
                                        <table className="min-w-full text-xs">
                                            <thead className="bg-gray-50 text-gray-600 sticky top-0">
                                                <tr>
                                                    <th className="text-left px-3 py-1.5">#</th>
                                                    <th className="text-left px-3 py-1.5">status</th>
                                                    <th className="text-left px-3 py-1.5">title</th>
                                                    <th className="text-left px-3 py-1.5">company</th>
                                                    <th className="text-left px-3 py-1.5">job id</th>
                                                    <th className="text-left px-3 py-1.5">error / reason</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredRows.map((r) => (
                                                    <tr key={r.index} className={`${rowClass(r.status)} border-b border-gray-100`}>
                                                        <td className="px-3 py-1">{r.index}</td>
                                                        <td className="px-3 py-1 font-medium">{r.status}</td>
                                                        <td className="px-3 py-1">{r.title}</td>
                                                        <td className="px-3 py-1">{r.companySlug || ''}</td>
                                                        <td className="px-3 py-1">{r.jobId || ''}</td>
                                                        <td className="px-3 py-1 text-red-700">{(r.errors || []).join('; ') || r.reason}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

function rowClass(status) {
    switch (status) {
        case 'ok':
        case 'inserted':
            return 'bg-green-50';
        case 'skipped':
            return 'bg-yellow-50';
        case 'error':
            return 'bg-red-50';
        case 'candidate':
            return 'bg-orange-50';
        default:
            return '';
    }
}
