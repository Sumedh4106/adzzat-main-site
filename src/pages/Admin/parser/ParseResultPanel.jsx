// Renders a parse-test API response. Two modes:
//  - single column when only regex OR rich is present
//  - side-by-side diff when both are present (Phase 3 enhancement)
//
// Highlights mismatches on overlapping fields (email, phone, skills) so the
// admin can spot prompt regressions at a glance.

function isEqualField(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) return false;
        const sa = [...a].sort();
        const sb = [...b].sort();
        return sa.every((v, i) => v === sb[i]);
    }
    return (a ?? '') === (b ?? '');
}

function FieldRow({ label, regexValue, richValue, showDiff }) {
    const mismatch = showDiff && !isEqualField(regexValue, richValue);
    const cell = (v) => {
        if (v == null || v === '') return <span className="text-gray-400">—</span>;
        if (Array.isArray(v)) return v.length === 0 ? <span className="text-gray-400">[]</span> : v.join(', ');
        if (typeof v === 'object') return <code className="text-xs">{JSON.stringify(v)}</code>;
        return String(v);
    };
    return (
        <div className={`grid ${showDiff ? 'grid-cols-3' : 'grid-cols-2'} gap-3 py-2 border-b border-gray-100 text-sm`}>
            <div className="font-medium text-gray-500">{label}</div>
            <div className={`text-gray-900 ${mismatch ? 'bg-amber-50 px-2 -mx-2 rounded' : ''}`}>{cell(regexValue)}</div>
            {showDiff && (
                <div className={`text-gray-900 ${mismatch ? 'bg-amber-50 px-2 -mx-2 rounded' : ''}`}>{cell(richValue)}</div>
            )}
        </div>
    );
}

export default function ParseResultPanel({ result }) {
    if (!result) return null;
    const regex = result.regex || null;
    const rich = result.rich || null;
    const showDiff = Boolean(regex && rich);

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                <span className="px-2 py-0.5 bg-gray-100 rounded">text length: {result.textLength ?? 0} chars</span>
                <span className="px-2 py-0.5 bg-gray-100 rounded">duration: {result.durationMs ?? 0} ms</span>
                {regex && <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded">regex</span>}
                {rich && <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded">rich (LLM)</span>}
            </div>

            {(regex || rich) && (
                <section className="bg-white border border-gray-200 rounded-xl p-4">
                    <div className={`grid ${showDiff ? 'grid-cols-3' : 'grid-cols-2'} gap-3 pb-2 border-b-2 border-gray-200 text-xs uppercase tracking-wide font-semibold text-gray-500`}>
                        <div>field</div>
                        <div>regex</div>
                        {showDiff && <div>rich (LLM)</div>}
                    </div>
                    <FieldRow label="Name" regexValue={regex?.Name ?? regex?.name} richValue={rich?.name} showDiff={showDiff} />
                    <FieldRow label="Email" regexValue={regex?.Email ?? regex?.email} richValue={rich?.email} showDiff={showDiff} />
                    <FieldRow label="Phone" regexValue={regex?.Phone ?? regex?.phone} richValue={rich?.phone} showDiff={showDiff} />
                    <FieldRow label="LinkedIn" regexValue={regex?.URLs?.linkedin} richValue={rich?.linkedinUrl} showDiff={showDiff} />
                    <FieldRow label="GitHub" regexValue={regex?.URLs?.github} richValue={rich?.githubUrl} showDiff={showDiff} />
                    <FieldRow label="Portfolio" regexValue={regex?.URLs?.portfolio} richValue={rich?.portfolioUrl} showDiff={showDiff} />
                    <FieldRow label="Skills (headline)" regexValue={regex?.Skills ?? regex?.skills} richValue={rich?.skills} showDiff={showDiff} />
                    <FieldRow label="Tools (concrete)" regexValue={regex?.Skills ?? regex?.skills} richValue={rich?.tools} showDiff={showDiff} />
                    <FieldRow label="College" regexValue={regex?.College ?? regex?.college} richValue={rich?.education?.[0]?.college} showDiff={showDiff} />
                    <FieldRow label="Degree" regexValue={regex?.Degree ?? regex?.degree} richValue={rich?.education?.[0]?.degree} showDiff={showDiff} />
                    <FieldRow label="Major" regexValue={null} richValue={rich?.education?.[0]?.major} showDiff={showDiff} />
                    <FieldRow label="CGPA" regexValue={regex?.CGPA ?? regex?.cgpa} richValue={rich?.education?.[0]?.cgpa} showDiff={showDiff} />
                    <FieldRow label="Experience entries" regexValue={null} richValue={rich?.experience?.length ?? 0} showDiff={showDiff} />
                    <FieldRow label="Summary" regexValue={null} richValue={rich?.summary ? rich.summary.slice(0, 80) + (rich.summary.length > 80 ? '…' : '') : ''} showDiff={showDiff} />
                </section>
            )}

            <details className="bg-gray-50 border border-gray-200 rounded-xl overflow-hidden">
                <summary className="px-4 py-3 cursor-pointer text-sm font-semibold text-gray-700 hover:bg-gray-100">
                    Raw JSON
                </summary>
                <pre className="px-4 pb-4 pt-1 text-xs overflow-auto max-h-[60vh] text-gray-800">{JSON.stringify(result, null, 2)}</pre>
            </details>
        </div>
    );
}
