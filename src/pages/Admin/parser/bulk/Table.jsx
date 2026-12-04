import { DOMAIN_COLORS, STATUS } from './constants';

function StatusPill({ status }) {
    const cls =
        status === STATUS.DONE ? 'bg-emerald-50 text-emerald-700' :
        status === STATUS.ERROR ? 'bg-red-50 text-red-700' :
        status === STATUS.RUNNING ? 'bg-blue-50 text-blue-700' :
        'bg-gray-100 text-gray-600';
    return <span className={`text-xs px-2 py-0.5 rounded ${cls}`}>{status}</span>;
}

function DomainBadge({ domain }) {
    if (!domain) return <span className="text-gray-400 text-xs">—</span>;
    const color = DOMAIN_COLORS[domain] || '#6B7280';
    return (
        <span
            className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium text-white"
            style={{ backgroundColor: color }}
        >
            {domain}
        </span>
    );
}

function ScoreCell({ score, top10pct }) {
    if (!score) return <span className="text-gray-400 text-xs">—</span>;
    const cls =
        score >= 80 ? 'text-green-700 bg-green-50 border-green-200' :
        score >= 60 ? 'text-blue-700 bg-blue-50 border-blue-200' :
        score >= 40 ? 'text-yellow-700 bg-yellow-50 border-yellow-200' :
        'text-red-700 bg-red-50 border-red-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${cls}`}>
            {score.toFixed(1)}{top10pct && <span className="ml-1 text-amber-500">★</span>}
        </span>
    );
}

function PromoteCell({ row, onPromote, busy, scoringEnabled }) {
    if (row.status !== STATUS.DONE) return null;
    if (row.promoted) {
        const tag = row.promoted.created ? 'added' : 'exists';
        const cls = row.promoted.created ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-50 text-gray-600 border-gray-200';
        return <span className={`inline-flex items-center text-xs px-2 py-1 rounded border ${cls}`}>{tag}</span>;
    }
    const canPromote = !!(row.summary?.email);
    return (
        <button
            type="button"
            disabled={!canPromote || busy}
            title={!canPromote ? 'Email required to promote' : (!scoringEnabled ? 'Will be added without a score; reprocess in Ranker if needed' : 'Add to user DB and rank')}
            onClick={() => onPromote(row)}
            className="text-xs px-2 py-1 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
        >
            {busy ? '…' : 'Add to DB'}
        </button>
    );
}

export default function Table({
    rows,
    selectedIndex,
    onSelect,
    onPromote,
    promotingIndices,
    scoringEnabled,
}) {
    if (!rows.length) {
        return (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-gray-500 text-sm">
                No results match the current filters.
            </div>
        );
    }
    return (
        <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                    <th className="px-3 py-2 text-left">File</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-left">Name</th>
                    <th className="px-3 py-2 text-left">Domain</th>
                    <th className="px-3 py-2 text-right">Score</th>
                    <th className="px-3 py-2 text-right">Skill match</th>
                    <th className="px-3 py-2 text-right">Yrs exp</th>
                    <th className="px-3 py-2 text-right">CGPA</th>
                    <th className="px-3 py-2 text-left">Detail</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => {
                    const i = row.originalIndex;
                    const s = row.summary || {};
                    const top10 = !!s.scores?.find((x) => x.is_top_10_pct && (!row.activeDomain || x.domain === row.activeDomain));
                    return (
                        <tr key={i} className={`border-t border-gray-100 ${selectedIndex === i ? 'bg-blue-50/40' : ''}`}>
                            <td className="px-3 py-2 truncate max-w-xs" title={row.file?.name}>{row.file?.name}</td>
                            <td className="px-3 py-2"><StatusPill status={row.status} /></td>
                            <td className="px-3 py-2 truncate max-w-xs" title={s.name || ''}>{s.name || <span className="text-gray-400">—</span>}</td>
                            <td className="px-3 py-2"><DomainBadge domain={s.topDomain} /></td>
                            <td className="px-3 py-2 text-right"><ScoreCell score={row.displayScore} top10pct={top10} /></td>
                            <td className="px-3 py-2 text-right">
                                {row.skillMatchCount > 0
                                    ? <span className="text-xs px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">{row.skillMatchCount}</span>
                                    : <span className="text-gray-400 text-xs">—</span>}
                            </td>
                            <td className="px-3 py-2 text-right text-gray-700">{s.yearsExperience ? s.yearsExperience.toFixed(1) : <span className="text-gray-400">—</span>}</td>
                            <td className="px-3 py-2 text-right text-gray-700">{s.cgpa != null ? Number(s.cgpa).toFixed(2) : <span className="text-gray-400">—</span>}</td>
                            <td className="px-3 py-2 text-gray-600 truncate max-w-md text-xs">
                                {row.error || (row.result ? `${row.result.textLength ?? 0} chars · ${row.result.durationMs ?? 0} ms` : '')}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                                {row.status === STATUS.DONE && row.result && (
                                    <button
                                        type="button"
                                        onClick={() => onSelect(selectedIndex === i ? null : i)}
                                        className="text-xs px-2 py-1 border border-gray-300 rounded hover:bg-gray-50 mr-1"
                                    >
                                        {selectedIndex === i ? 'Hide' : 'View'}
                                    </button>
                                )}
                                <PromoteCell
                                    row={row}
                                    onPromote={onPromote}
                                    busy={!!promotingIndices?.has?.(i)}
                                    scoringEnabled={scoringEnabled}
                                />
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}
