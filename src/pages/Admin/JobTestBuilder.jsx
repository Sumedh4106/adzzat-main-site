import React, { useRef, useState } from 'react';
import { EMPTY_TEST_CONFIG, validateTestConfigDraft } from './jobTestConfig';
import { adminGenerateRubric, adminUploadTestDoc } from '../../api/adminJobs';

// Question builder for the optional per-job assessment test. Value shape
// mirrors the BE test config: { enabled, questions: [{ id, type, prompt,
// required, options, correctIndex }] }. The answer key set here is only
// ever readable through admin endpoints — applicants receive a sanitized
// projection with no correctIndex.

const MAX_QUESTIONS = 25;
const MAX_OPTIONS = 8;

function newQuestionId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return `q_${crypto.randomUUID().slice(0, 8)}`;
    }
    return `q_${Math.random().toString(36).slice(2, 10)}`;
}

function makeQuestion(type) {
    return {
        id: newQuestionId(),
        type,
        prompt: '',
        required: true,
        options: type === 'mcq' ? ['', ''] : [],
        correctIndex: null,
        referenceAnswer: '',
        rubric: [],
    };
}

const MAX_RUBRIC_POINTS = 12;
const MAX_DOC_BYTES = 10 * 1024 * 1024;

function formatDocSize(bytes) {
    if (!bytes || bytes <= 0) return '';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Optional reference document for the whole test. Uploaded immediately
 * (same upload-then-save flow as job logos); the returned storage ref is
 * embedded in the config and persisted when the job form is saved.
 * Applicants see only the name/size and download through a job-scoped
 * endpoint — the ref never reaches them.
 */
function ReferenceDocUploader({ config, adminKey, onChange }) {
    const inputRef = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const doc = config.referenceDoc;

    const pickFile = async (e) => {
        const file = e.target.files?.[0];
        // Allow re-selecting the same file after a failure.
        e.target.value = '';
        if (!file) return;
        setError('');
        if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
            setError('Only PDF files are allowed.');
            return;
        }
        if (file.size > MAX_DOC_BYTES) {
            setError('The document must be 10 MB or smaller.');
            return;
        }
        setUploading(true);
        try {
            const res = await adminUploadTestDoc(adminKey, file);
            if (!res?.ref) {
                setError('Upload failed — please try again.');
                return;
            }
            onChange({ ...config, referenceDoc: { ref: res.ref, name: res.name || file.name, sizeBytes: res.sizeBytes || file.size } });
        } catch (err) {
            setError(err.response?.data?.error || 'Upload failed — please try again.');
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="rounded-lg border border-gray-200 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
                    Reference document <span className="text-gray-400 normal-case font-normal">(optional)</span>
                </span>
                {!doc && (
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={uploading}
                        className="px-2.5 py-1.5 rounded-md border border-gray-200 text-[11px] font-medium text-gray-700 hover:border-brand-navy hover:text-brand-navy transition disabled:opacity-40"
                    >
                        {uploading ? 'Uploading…' : '⬆ Upload PDF'}
                    </button>
                )}
            </div>
            <input ref={inputRef} type="file" accept="application/pdf,.pdf" onChange={pickFile} className="hidden" />

            {doc ? (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-md bg-gray-50 border border-gray-100 px-2.5 py-2">
                    <span className="text-xs text-gray-700 truncate">
                        📄 {doc.name}
                        {doc.sizeBytes > 0 && <span className="text-gray-400 ml-1.5">{formatDocSize(doc.sizeBytes)}</span>}
                    </span>
                    <button
                        type="button"
                        onClick={() => onChange({ ...config, referenceDoc: null })}
                        className="text-[11px] text-red-500 hover:text-red-700 font-medium shrink-0"
                    >
                        Remove
                    </button>
                </div>
            ) : (
                <p className="mt-1.5 text-[11px] text-gray-400">
                    A PDF applicants can download while taking the test — e.g. a brief or excerpt the
                    questions refer to. Visible only inside the assessment step of this job&apos;s apply flow.
                </p>
            )}
            {error && <p className="mt-1.5 text-[11px] text-red-600">{error}</p>}
        </div>
    );
}

/**
 * Rubric editor for one written question. The saved points are exactly
 * what the grader marks against — and how many there are IS the
 * question's weight — so they are editable by hand; the AI draft is a
 * starting point, never applied without the admin saving the job.
 */
function RubricEditor({ question, adminKey, onChange }) {
    const rubric = question.rubric || [];
    const [drafting, setDrafting] = useState(false);
    const [draftError, setDraftError] = useState('');

    const setRubric = (next) => onChange({ ...question, rubric: next });

    const draftFromReference = async () => {
        setDraftError('');
        setDrafting(true);
        try {
            const res = await adminGenerateRubric(adminKey, {
                prompt: question.prompt,
                referenceAnswer: question.referenceAnswer,
            });
            const points = (res?.points || []).filter(Boolean);
            if (!points.length) {
                setDraftError('No points came back — write them manually.');
                return;
            }
            // Append rather than replace so hand-written points survive.
            setRubric([...rubric.filter(p => p.trim()), ...points].slice(0, MAX_RUBRIC_POINTS));
        } catch {
            setDraftError('Drafting failed — write the points manually or retry.');
        } finally {
            setDrafting(false);
        }
    };

    return (
        <div className="rounded-md border border-gray-200 bg-white p-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wide font-semibold text-gray-500">
                    Marking rubric {rubric.length > 0 && <span className="text-gray-400 normal-case">· {rubric.length} point{rubric.length > 1 ? 's' : ''} = this question&apos;s weight</span>}
                </span>
                <button
                    type="button"
                    onClick={draftFromReference}
                    disabled={drafting || !question.referenceAnswer?.trim()}
                    title={question.referenceAnswer?.trim() ? 'Draft points from the reference answer' : 'Write a reference answer first, or add points manually'}
                    className="px-2 py-1 rounded-md border border-gray-200 text-[11px] font-medium text-gray-700 hover:border-brand-navy hover:text-brand-navy transition disabled:opacity-40"
                >
                    {drafting ? 'Drafting…' : '✦ Draft with AI'}
                </button>
            </div>

            {rubric.map((point, pi) => (
                <div key={pi} className="flex items-start gap-2">
                    <span className="text-[11px] text-gray-400 pt-1.5 w-4 shrink-0">{pi + 1}.</span>
                    <textarea
                        value={point}
                        onChange={(e) => setRubric(rubric.map((p, i) => (i === pi ? e.target.value : p)))}
                        maxLength={300}
                        rows={1}
                        placeholder="One thing the answer must contain…"
                        className="flex-1 px-2 py-1.5 rounded-md border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-xs resize-y"
                    />
                    <button
                        type="button"
                        onClick={() => setRubric(rubric.filter((_, i) => i !== pi))}
                        className="text-gray-400 hover:text-red-500 text-sm leading-none px-1 pt-1.5"
                        aria-label={`Remove rubric point ${pi + 1}`}
                    >
                        ×
                    </button>
                </div>
            ))}

            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => setRubric([...rubric, ''])}
                    disabled={rubric.length >= MAX_RUBRIC_POINTS}
                    className="text-[11px] text-brand-navy hover:underline font-medium disabled:text-gray-300 disabled:no-underline"
                >
                    + Add point
                </button>
                <span className="text-[11px] text-gray-400">{rubric.length}/{MAX_RUBRIC_POINTS}</span>
            </div>

            {draftError && <p className="text-[11px] text-red-600">{draftError}</p>}
            <p className="text-[11px] text-gray-400">
                {rubric.length > 0
                    ? 'Answers are marked against these exact points — same rubric for every candidate, so scores stay comparable.'
                    : 'No rubric: the AI will infer points from the reference answer at grading time, which can vary slightly between runs.'}
            </p>
        </div>
    );
}

function QuestionCard({ question, index, adminKey, onChange, onRemove }) {
    const update = (patch) => onChange({ ...question, ...patch });

    const updateOption = (oi, value) => {
        const options = question.options.map((o, i) => (i === oi ? value : o));
        update({ options });
    };

    const addOption = () => {
        if (question.options.length >= MAX_OPTIONS) return;
        update({ options: [...question.options, ''] });
    };

    const removeOption = (oi) => {
        const options = question.options.filter((_, i) => i !== oi);
        let correctIndex = question.correctIndex;
        if (correctIndex === oi) correctIndex = null;
        else if (Number.isInteger(correctIndex) && correctIndex > oi) correctIndex -= 1;
        update({ options, correctIndex });
    };

    return (
        <div className="rounded-lg border border-gray-200 bg-white p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wide pt-1.5">
                    Q{index + 1}
                    <span className={`px-1.5 py-0.5 rounded font-medium normal-case ${question.type === 'mcq' ? 'bg-blue-50 text-blue-700' : 'bg-purple-50 text-purple-700'}`}>
                        {question.type === 'mcq' ? 'Multiple choice' : 'Written'}
                    </span>
                </span>
                <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={question.required}
                            onChange={(e) => update({ required: e.target.checked })}
                            className="h-3.5 w-3.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy/20"
                        />
                        Required
                    </label>
                    <button
                        type="button"
                        onClick={onRemove}
                        className="text-[11px] text-red-500 hover:text-red-700 font-medium"
                    >
                        Remove
                    </button>
                </div>
            </div>

            <textarea
                value={question.prompt}
                onChange={(e) => update({ prompt: e.target.value })}
                maxLength={500}
                rows={2}
                placeholder={question.type === 'mcq' ? 'Question prompt…' : 'Written question prompt…'}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm resize-none"
            />

            {question.type === 'text' && (
                <div className="space-y-2">
                    <div>
                        <textarea
                            value={question.referenceAnswer || ''}
                            onChange={(e) => update({ referenceAnswer: e.target.value })}
                            maxLength={4000}
                            rows={3}
                            placeholder="Reference answer (optional) — the model answer this question is drafted from. Never shown to applicants."
                            className="w-full px-3 py-2 rounded-lg border border-dashed border-gray-300 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-xs resize-y bg-gray-50/50"
                        />
                        {!question.referenceAnswer?.trim() && (question.rubric || []).length === 0 && (
                            <p className="mt-0.5 text-[11px] text-gray-400">
                                No reference answer and no rubric — this question will be manually reviewed only.
                            </p>
                        )}
                    </div>
                    <RubricEditor question={question} adminKey={adminKey} onChange={onChange} />
                </div>
            )}

            {question.type === 'mcq' && (
                <div className="space-y-1.5">
                    {question.options.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                            <input
                                type="radio"
                                name={`correct-${question.id}`}
                                checked={question.correctIndex === oi}
                                onChange={() => update({ correctIndex: oi })}
                                title="Mark as the correct answer"
                                className="h-3.5 w-3.5 border-gray-300 text-brand-navy focus:ring-brand-navy/20"
                            />
                            <input
                                type="text"
                                value={opt}
                                maxLength={200}
                                onChange={(e) => updateOption(oi, e.target.value)}
                                placeholder={`Option ${oi + 1}`}
                                className="flex-1 px-2.5 py-1.5 rounded-md border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-xs"
                            />
                            {question.options.length > 2 && (
                                <button
                                    type="button"
                                    onClick={() => removeOption(oi)}
                                    className="text-gray-400 hover:text-red-500 text-sm leading-none px-1"
                                    aria-label={`Remove option ${oi + 1}`}
                                >
                                    ×
                                </button>
                            )}
                        </div>
                    ))}
                    <div className="flex items-center justify-between pt-0.5">
                        <button
                            type="button"
                            onClick={addOption}
                            disabled={question.options.length >= MAX_OPTIONS}
                            className="text-[11px] text-brand-navy hover:underline font-medium disabled:text-gray-300 disabled:no-underline"
                        >
                            + Add option
                        </button>
                        <span className="text-[11px] text-gray-400">
                            {Number.isInteger(question.correctIndex)
                                ? 'Correct answer marked — auto-graded'
                                : 'No correct answer marked — collected, not graded'}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function JobTestBuilder({ value, adminKey, onChange }) {
    const config = value || EMPTY_TEST_CONFIG;

    const setQuestions = (questions) => onChange({ ...config, questions });

    const addQuestion = (type) => {
        if (config.questions.length >= MAX_QUESTIONS) return;
        setQuestions([...config.questions, makeQuestion(type)]);
    };

    const draftError = validateTestConfigDraft(config);

    return (
        <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3">
            <label className="flex items-start gap-2 cursor-pointer">
                <input
                    type="checkbox"
                    checked={config.enabled}
                    onChange={(e) => onChange({ ...config, enabled: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-navy focus:ring-brand-navy/20"
                />
                <span className="text-xs text-gray-700">
                    <span className="font-medium">Include assessment test</span>
                    <span className="block text-[11px] text-gray-500 mt-0.5">
                        Applicants answer these questions as the final step of the apply flow. MCQs with a marked
                        correct answer are auto-graded server-side; written answers are for manual review. One
                        attempt per applicant — the score is an unproctored signal, not a gate.
                    </span>
                </span>
            </label>

            {config.enabled && (
                <div className="mt-3 space-y-2">
                    <ReferenceDocUploader config={config} adminKey={adminKey} onChange={onChange} />
                    {config.questions.map((q, i) => (
                        <QuestionCard
                            key={q.id}
                            question={q}
                            index={i}
                            adminKey={adminKey}
                            onChange={(next) => setQuestions(config.questions.map(cq => (cq.id === q.id ? next : cq)))}
                            onRemove={() => setQuestions(config.questions.filter(cq => cq.id !== q.id))}
                        />
                    ))}

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => addQuestion('mcq')}
                            disabled={config.questions.length >= MAX_QUESTIONS}
                            className="px-2.5 py-1.5 rounded-md border border-gray-200 bg-white text-[11px] font-medium text-gray-700 hover:border-brand-navy hover:text-brand-navy transition disabled:opacity-40"
                        >
                            + Multiple choice
                        </button>
                        <button
                            type="button"
                            onClick={() => addQuestion('text')}
                            disabled={config.questions.length >= MAX_QUESTIONS}
                            className="px-2.5 py-1.5 rounded-md border border-gray-200 bg-white text-[11px] font-medium text-gray-700 hover:border-brand-navy hover:text-brand-navy transition disabled:opacity-40"
                        >
                            + Written question
                        </button>
                        <span className="ml-auto text-[11px] text-gray-400">{config.questions.length}/{MAX_QUESTIONS}</span>
                    </div>

                    {draftError && (
                        <p className="text-[11px] text-yellow-700">{draftError}</p>
                    )}
                </div>
            )}
        </div>
    );
}
