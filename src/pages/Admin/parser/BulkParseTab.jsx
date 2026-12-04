import { useMemo, useState } from 'react';
import { adminParseTestResume, adminPromoteResume } from '../../../api/adminJobs';
import { createLimiter } from '../../../utils/concurrencyLimit';
import ParseResultPanel from './ParseResultPanel';
import Toolbar from './bulk/Toolbar';
import Table from './bulk/Table';
import ScoreBreakdownPanel from './bulk/ScoreBreakdownPanel';
import { useBulkFilters } from './bulk/useBulkFilters';
import { buildStatusRows, buildShortlistRows, downloadCsv, timestampSlug } from './bulk/Shortlist';
import { CONCURRENCY, COST_PER_CALL_USD, STATUS } from './bulk/constants';

const DEFAULT_FILTERS = Object.freeze({
    domain: '',
    minScore: '',
    topN: '',
    top10Pct: false,
    search: '',
    skillMatch: '',
    sort: 'score-desc',
});

function fmtUSD(n) { return `$${n.toFixed(4)}`; }

export default function BulkParseTab({ adminKey }) {
    const [files, setFiles] = useState([]);
    const [mode, setMode] = useState('rich');
    const [scoreEnabled, setScoreEnabled] = useState(true);
    const [confirming, setConfirming] = useState(false);
    const [items, setItems] = useState([]); // {file, status, result?, error?, promoted?}
    const [running, setRunning] = useState(false);
    const [selectedRow, setSelectedRow] = useState(null);
    const [filters, setFilters] = useState(DEFAULT_FILTERS);
    const [batchStartedAt, setBatchStartedAt] = useState(null); // unix seconds
    // Tracks every row currently mid-promote. A single-int lock would let
    // a fast double-click on different rows clobber each other's spinner
    // because the first call's `finally` clears the second row's lock.
    // A Set keeps each row's lock independent.
    const [promotingIndices, setPromotingIndices] = useState(() => new Set());

    const totalCost = useMemo(
        () => (COST_PER_CALL_USD[mode] || 0) * files.length,
        [mode, files.length],
    );

    const scoringOn = scoreEnabled && (mode === 'rich' || mode === 'both');

    const onPick = (e) => {
        const list = Array.from(e.target.files || []).filter(
            (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
        );
        setFiles(list);
        setItems([]);
        setBatchStartedAt(null);
    };

    const beginRun = () => {
        if (files.length === 0) return;
        if (mode !== 'regex' && totalCost >= 1.0) {
            setConfirming(true);
            return;
        }
        actuallyRun();
    };

    const actuallyRun = async () => {
        setConfirming(false);
        setRunning(true);
        setBatchStartedAt(Math.floor(Date.now() / 1000));
        const initial = files.map((f) => ({ file: f, status: STATUS.QUEUED, result: null, error: null, promoted: null }));
        setItems(initial);
        const limit = createLimiter(CONCURRENCY);
        await Promise.all(
            initial.map((it, idx) => limit(async () => {
                setItems((prev) => prev.map((p, i) => i === idx ? { ...p, status: STATUS.RUNNING } : p));
                try {
                    const data = await adminParseTestResume(adminKey, it.file, {
                        mode,
                        score: scoringOn,
                    });
                    setItems((prev) => prev.map((p, i) => i === idx ? { ...p, status: STATUS.DONE, result: data } : p));
                } catch (err) {
                    const msg = err?.response?.data?.error || err?.message || 'failed';
                    setItems((prev) => prev.map((p, i) => i === idx ? { ...p, status: STATUS.ERROR, error: msg } : p));
                }
            })),
        );
        setRunning(false);
    };

    const onPromote = async (row) => {
        const i = row.originalIndex;
        setPromotingIndices((prev) => {
            if (prev.has(i)) return prev; // already in flight, ignore re-click
            const next = new Set(prev);
            next.add(i);
            return next;
        });
        try {
            const res = await adminPromoteResume(adminKey, {
                rich: row.result?.rich || null,
                regex: row.result?.regex || null,
                displayName: row.summary?.name || '',
            });
            setItems((prev) => prev.map((p, idx) => idx === i ? { ...p, promoted: res } : p));
        } catch (err) {
            const msg = err?.response?.data?.error || err?.message || 'promote failed';
            setItems((prev) => prev.map((p, idx) => idx === i ? { ...p, promoted: { error: msg } } : p));
        } finally {
            // Only clear this row's lock — never blanket-clear the set.
            setPromotingIndices((prev) => {
                if (!prev.has(i)) return prev;
                const next = new Set(prev);
                next.delete(i);
                return next;
            });
        }
    };

    const filteredRows = useBulkFilters(items, filters);

    const stats = useMemo(() => {
        const counts = { queued: 0, running: 0, done: 0, error: 0, promoted: 0 };
        for (const it of items) {
            counts[it.status] = (counts[it.status] || 0) + 1;
            if (it.promoted?.userId) counts.promoted += 1;
        }
        return counts;
    }, [items]);

    const exportStatus = () => downloadCsv(`parse-status-${timestampSlug()}.csv`, buildStatusRows(items));
    const exportShortlist = () => downloadCsv(`shortlist-${timestampSlug()}.csv`, buildShortlistRows(filteredRows));

    const rankerHref = batchStartedAt
        ? `/superadmin/ranker?since=${batchStartedAt}`
        : '/superadmin/ranker';

    return (
        <div className="space-y-6">
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Pick PDFs (or a folder)</label>
                    <input
                        type="file"
                        multiple
                        accept="application/pdf,.pdf"
                        onChange={onPick}
                        webkitdirectory=""
                        directory=""
                        className="block w-full text-sm"
                    />
                    <p className="text-xs text-gray-500 mt-1">{files.length} PDF{files.length === 1 ? '' : 's'} selected</p>
                </div>
                <div className="flex flex-wrap items-end gap-4">
                    <label className="block">
                        <span className="block text-sm font-semibold text-gray-700 mb-1">Mode</span>
                        <select
                            value={mode}
                            onChange={(e) => setMode(e.target.value)}
                            className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                        >
                            <option value="regex">Quick (free)</option>
                            <option value="rich">AI extract</option>
                            <option value="both">Both — compare</option>
                        </select>
                    </label>
                    <label className="inline-flex items-center gap-2 text-sm pb-2">
                        <input
                            type="checkbox"
                            checked={scoreEnabled}
                            onChange={(e) => setScoreEnabled(e.target.checked)}
                            disabled={mode === 'regex'}
                        />
                        <span>Classify + score (needs AI extract)</span>
                    </label>
                </div>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="text-sm text-gray-600">
                        Estimated cost: <span className="font-semibold text-gray-900">{fmtUSD(totalCost)}</span>
                        {mode !== 'regex' && (
                            <span className="text-xs text-gray-400 ml-2">~{fmtUSD(COST_PER_CALL_USD[mode])}/call · {CONCURRENCY} parallel</span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={beginRun}
                        disabled={files.length === 0 || running}
                        className="px-5 py-2.5 bg-[#1C2033] text-white rounded-xl text-sm font-semibold disabled:opacity-50"
                    >
                        {running ? `Running… (${stats.done + stats.error}/${items.length})` : `Run on ${files.length} file${files.length === 1 ? '' : 's'}`}
                    </button>
                </div>
            </div>

            {confirming && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
                        <h2 className="text-lg font-bold text-gray-900">Confirm spend</h2>
                        <p className="text-sm text-gray-600">
                            About to call the LLM <b>{files.length}</b> times in <b>{mode}</b> mode{scoringOn ? ' (with scoring)' : ''}.
                            Estimated cost: <b>{fmtUSD(totalCost)}</b>.
                        </p>
                        <div className="flex gap-2 justify-end">
                            <button onClick={() => setConfirming(false)} className="px-4 py-2 text-sm rounded-lg border border-gray-300">Cancel</button>
                            <button onClick={actuallyRun} className="px-4 py-2 text-sm rounded-lg bg-[#1C2033] text-white font-semibold">Confirm</button>
                        </div>
                    </div>
                </div>
            )}

            {items.length > 0 && (
                <>
                    <Toolbar
                        filters={filters}
                        onChange={setFilters}
                        onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                        scoringEnabled={scoringOn}
                    />

                    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between gap-3 flex-wrap">
                            <div className="text-sm text-gray-600">
                                <span className="font-semibold text-gray-900">{stats.done}</span> done ·{' '}
                                <span className="font-semibold text-red-600">{stats.error}</span> errors ·{' '}
                                <span className="font-semibold text-blue-600">{stats.running}</span> running ·{' '}
                                <span>{stats.queued}</span> queued
                                {stats.promoted > 0 && <> · <span className="font-semibold text-emerald-700">{stats.promoted}</span> added to DB</>}
                                <span className="ml-3 text-xs text-gray-400">{filteredRows.filter((r) => r.status === STATUS.DONE).length} shown after filters</span>
                            </div>
                            <div className="flex items-center gap-2">
                                {stats.promoted > 0 && (
                                    <a
                                        href={rankerHref}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-sm px-3 py-1.5 border border-emerald-300 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100"
                                    >
                                        View this batch in Ranker →
                                    </a>
                                )}
                                <button
                                    type="button"
                                    onClick={exportShortlist}
                                    disabled={running}
                                    className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-50"
                                >
                                    Export shortlist
                                </button>
                                <button
                                    type="button"
                                    onClick={exportStatus}
                                    disabled={running}
                                    className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-50"
                                    title="Parser QA CSV: filename, status, duration, errors"
                                >
                                    Export QA status
                                </button>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <Table
                                rows={filteredRows}
                                selectedIndex={selectedRow}
                                onSelect={setSelectedRow}
                                onPromote={onPromote}
                                promotingIndices={promotingIndices}
                                scoringEnabled={scoringOn}
                            />
                        </div>
                    </div>
                </>
            )}

            {selectedRow != null && items[selectedRow]?.result && (
                <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-900 truncate" title={items[selectedRow].file?.name}>
                            {items[selectedRow].file?.name}
                        </h3>
                        <button
                            type="button"
                            onClick={() => setSelectedRow(null)}
                            className="text-xs px-2 py-1 border border-gray-300 rounded hover:bg-gray-50"
                            aria-label="Close result"
                        >
                            Close
                        </button>
                    </div>
                    <ScoreBreakdownPanel result={items[selectedRow].result} />
                    <ParseResultPanel result={items[selectedRow].result} />
                </div>
            )}
        </div>
    );
}
