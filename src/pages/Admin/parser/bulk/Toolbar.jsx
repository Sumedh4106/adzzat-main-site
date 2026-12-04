import { DOMAINS, SORT_OPTIONS } from './constants';

// Filter / sort / shortlist toolbar for the bulk parser triage view.
// Pure presentational — owns no state. Parent passes `filters` and a
// per-key updater so URL persistence (or other side-effects) stay in
// the orchestrator.
export default function Toolbar({ filters, onChange, onResetFilters, scoringEnabled }) {
    const set = (key) => (e) => {
        const v = e?.target?.type === 'checkbox' ? e.target.checked : e?.target?.value ?? e;
        onChange({ ...filters, [key]: v });
    };

    return (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="block">
                    <span className="block text-xs font-semibold text-gray-600 mb-1">Domain</span>
                    <select
                        value={filters.domain}
                        onChange={set('domain')}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    >
                        {DOMAINS.map((d) => (
                            <option key={d.value} value={d.value}>{d.label}</option>
                        ))}
                    </select>
                </label>

                <label className="block">
                    <span className="block text-xs font-semibold text-gray-600 mb-1">
                        Min score {scoringEnabled ? '' : <span className="text-amber-600 font-normal">(needs AI extract + score)</span>}
                    </span>
                    <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={filters.minScore}
                        onChange={set('minScore')}
                        placeholder="e.g. 60"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                </label>

                <label className="block">
                    <span className="block text-xs font-semibold text-gray-600 mb-1">Sort by</span>
                    <select
                        value={filters.sort}
                        onChange={set('sort')}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    >
                        {SORT_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                    </select>
                </label>

                <label className="block md:col-span-2">
                    <span className="block text-xs font-semibold text-gray-600 mb-1">Search (file / name / email / college)</span>
                    <input
                        type="text"
                        value={filters.search}
                        onChange={set('search')}
                        placeholder="e.g. iit, gmail.com, alice"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                </label>

                <label className="block">
                    <span className="block text-xs font-semibold text-gray-600 mb-1">Top N (after filter)</span>
                    <input
                        type="number"
                        min="0"
                        step="1"
                        value={filters.topN}
                        onChange={set('topN')}
                        placeholder="e.g. 10"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                </label>
            </div>

            <details className="border border-gray-200 rounded-lg">
                <summary className="px-3 py-2 cursor-pointer text-sm font-semibold text-gray-700 hover:bg-gray-50">
                    Skill / JD match (optional)
                </summary>
                <div className="px-3 pb-3 pt-1 space-y-2">
                    <label className="block">
                        <span className="block text-xs text-gray-500 mb-1">
                            Comma-separated skills the role needs. Empty = compare candidates within the domain only.
                        </span>
                        <textarea
                            rows={2}
                            value={filters.skillMatch}
                            onChange={set('skillMatch')}
                            placeholder="Python, FastAPI, Postgres, Docker, AWS"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono"
                        />
                    </label>
                </div>
            </details>

            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-700 pt-1">
                <label className="inline-flex items-center gap-2">
                    <input type="checkbox" checked={!!filters.top10Pct} onChange={set('top10Pct')} />
                    <span>Top 10% only (per domain)</span>
                </label>
                <button
                    type="button"
                    onClick={onResetFilters}
                    className="text-xs px-2 py-1 border border-gray-300 rounded hover:bg-gray-50 ml-auto"
                >
                    Reset filters
                </button>
            </div>
        </div>
    );
}
