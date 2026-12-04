import { DOMAIN_COLORS } from './constants';

function Bar({ label, score, max, color }) {
    const pct = max > 0 ? (score / max) * 100 : 0;
    return (
        <div className="flex items-center gap-3 text-xs">
            <span className="w-24 text-gray-500">{label}</span>
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
            </div>
            <span className="w-14 text-right font-semibold text-gray-700">
                {score.toFixed(1)}<span className="text-gray-400 font-normal">/{max}</span>
            </span>
        </div>
    );
}

function Reasoning({ reasons }) {
    if (!reasons?.length) return null;
    return (
        <ul className="mt-1 space-y-0.5">
            {reasons.map((r, i) => (
                <li key={i} className="text-xs text-gray-600 flex gap-1.5">
                    <span className="text-gray-400">→</span>
                    <span>{r}</span>
                </li>
            ))}
        </ul>
    );
}

// Drilldown for the in-memory scoring output produced by score=true. Keeps
// the shape identical to AdminRanker's drilldown so admins recognise it.
export default function ScoreBreakdownPanel({ result }) {
    const scores = result?.scores;
    if (!scores?.length) return null;
    const sorted = [...scores].sort((a, b) => (b.total_score ?? 0) - (a.total_score ?? 0));
    return (
        <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-900">Per-domain score</h4>
            {sorted.map((s) => {
                const bd = s.score_breakdown || {};
                const color = DOMAIN_COLORS[s.domain] || '#6B7280';
                return (
                    <div key={s.domain} className="p-3 bg-gray-50 rounded-lg space-y-2">
                        <div className="flex items-center justify-between">
                            <span
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium text-white"
                                style={{ backgroundColor: color }}
                            >
                                {s.domain}
                            </span>
                            <span className="text-sm font-bold text-gray-900">
                                {(s.total_score ?? 0).toFixed(1)}<span className="text-gray-400 font-normal">/100</span>
                            </span>
                        </div>
                        <Bar label="Academic" score={bd.academic?.total ?? s.academic_score ?? 0} max={30} color="#3B82F6" />
                        <Bar label="Practical" score={bd.practical?.total ?? s.practical_score ?? 0} max={30} color="#10B981" />
                        <Bar label="Relevance" score={bd.relevance?.total ?? s.relevance_score ?? 0} max={20} color="#8B5CF6" />
                        <Bar label="Soft skills" score={bd.soft_skills?.total ?? s.soft_skills_score ?? 0} max={20} color="#F59E0B" />
                        {bd.relevance?.matched_skills?.length > 0 && (
                            <div className="text-xs text-gray-600">
                                Matched: <span className="text-gray-800">{bd.relevance.matched_skills.join(', ')}</span>
                            </div>
                        )}
                        {bd.academic?.reasoning && <Reasoning reasons={bd.academic.reasoning} />}
                        {bd.practical?.reasoning && <Reasoning reasons={bd.practical.reasoning} />}
                        {bd.relevance?.reasoning && <Reasoning reasons={bd.relevance.reasoning} />}
                    </div>
                );
            })}
        </div>
    );
}
