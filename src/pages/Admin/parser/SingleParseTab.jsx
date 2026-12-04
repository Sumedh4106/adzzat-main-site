import { useState } from 'react';
import { adminParseTestResume } from '../../../api/adminJobs';
import ParseResultPanel from './ParseResultPanel';

const MODES = [
    { value: 'regex', label: 'Quick (free)' },
    { value: 'rich', label: 'AI extract' },
    { value: 'both', label: 'Both — compare' },
];

export default function SingleParseTab({ adminKey }) {
    const [file, setFile] = useState(null);
    const [mode, setMode] = useState('regex');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!file) return;
        setLoading(true);
        setError(null);
        setResult(null);
        try {
            const data = await adminParseTestResume(adminKey, file, { mode });
            setResult(data);
        } catch (err) {
            const msg = err?.response?.data?.error || err?.message || 'Parse failed';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const onDrop = (e) => {
        e.preventDefault();
        const dropped = e.dataTransfer?.files?.[0];
        if (dropped && dropped.type === 'application/pdf') setFile(dropped);
    };

    return (
        <div className="space-y-6">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div
                    onDrop={onDrop}
                    onDragOver={(e) => e.preventDefault()}
                    className="border-2 border-dashed border-gray-300 rounded-xl p-6 bg-white text-center"
                >
                    <input
                        id="single-resume"
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                        className="hidden"
                    />
                    <label htmlFor="single-resume" className="cursor-pointer inline-block">
                        <div className="text-sm text-gray-700">
                            {file ? (
                                <span className="font-medium">{file.name} <span className="text-gray-400">({Math.round(file.size / 1024)} KB)</span></span>
                            ) : (
                                <span>Drop a PDF here or <span className="text-brand-navy font-semibold">click to choose</span></span>
                            )}
                        </div>
                    </label>
                </div>

                <fieldset className="flex flex-wrap gap-2">
                    {MODES.map((m) => (
                        <label
                            key={m.value}
                            className={`px-3 py-2 rounded-lg border text-sm cursor-pointer ${mode === m.value ? 'bg-brand-navy text-white border-brand-navy' : 'bg-white text-gray-700 border-gray-300'}`}
                        >
                            <input
                                type="radio"
                                name="mode"
                                value={m.value}
                                checked={mode === m.value}
                                onChange={(e) => setMode(e.target.value)}
                                className="sr-only"
                            />
                            {m.label}
                        </label>
                    ))}
                </fieldset>

                <button
                    type="submit"
                    disabled={!file || loading}
                    className="px-5 py-2.5 bg-[#1C2033] text-white rounded-xl text-sm font-semibold disabled:opacity-50"
                >
                    {loading ? 'Parsing…' : 'Run parser'}
                </button>
            </form>

            {error && (
                <div className="p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg text-sm">{error}</div>
            )}

            {result && <ParseResultPanel result={result} />}
        </div>
    );
}
