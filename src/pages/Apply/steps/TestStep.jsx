import { useState } from 'react';
import { api } from '../../../api/client';

const MAX_TEXT_ANSWER = 5000;

function formatDocSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Assessment step for jobs with an attached test. Shown as a gate between
 * the wizard and the final submit (same pattern as VerificationStep).
 * Renders the sanitized question set from the public job payload — the
 * server never sends correct answers to applicants, computes the score
 * itself, and keeps the first submitted attempt.
 *
 * @param {object} props
 * @param {string} props.jobId
 * @param {Array} props.questions - [{ id, type: 'mcq'|'text', prompt, required, options }]
 * @param {object|null} props.referenceDoc - { name, sizeBytes } when the admin attached a PDF
 * @param {object} props.initialAnswers - { [qid]: { selectedIndex } | { text } }
 * @param {boolean} props.submitting
 * @param {(answers: object) => void} props.onContinue
 * @param {() => void} props.onBack
 */
export default function TestStep({ jobId, questions, referenceDoc, initialAnswers, submitting, onContinue, onBack }) {
  const [answers, setAnswers] = useState(() => ({ ...(initialAnswers || {}) }));
  const [errors, setErrors] = useState({});

  const setAnswer = (qid, answer) => {
    setAnswers((prev) => ({ ...prev, [qid]: answer }));
    setErrors((prev) => ({ ...prev, [qid]: null }));
  };

  const handleContinue = () => {
    const e = {};
    for (const q of questions) {
      const a = answers[q.id];
      if (q.type === 'mcq') {
        if (q.required && !Number.isInteger(a?.selectedIndex)) e[q.id] = 'Select an option.';
      } else {
        const text = (a?.text || '').trim();
        if (q.required && !text) e[q.id] = 'An answer is required.';
        if (text.length > MAX_TEXT_ANSWER) e[q.id] = `Keep your answer under ${MAX_TEXT_ANSWER} characters.`;
      }
    }
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    // Strip empty optional answers so the payload only carries real input.
    const cleaned = {};
    for (const q of questions) {
      const a = answers[q.id];
      if (!a) continue;
      if (q.type === 'mcq' && Number.isInteger(a.selectedIndex)) {
        cleaned[q.id] = { selectedIndex: a.selectedIndex };
      } else if (q.type === 'text' && (a.text || '').trim()) {
        cleaned[q.id] = { text: a.text.trim() };
      }
    }
    onContinue(cleaned);
  };

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-900 mb-1">Assessment</h2>
      <p className="text-sm text-gray-500 mb-4">
        This role includes a short assessment as part of the application.
      </p>

      <div className="mb-6 p-3 bg-amber-50 border border-amber-100 rounded-lg text-xs text-amber-800">
        You get <span className="font-semibold">one attempt</span> — answers are final once you submit
        your application and can&apos;t be changed by re-applying. Results are reviewed by the hiring
        team and won&apos;t be shown to you.
      </div>

      {referenceDoc && (
        <div className="mb-6 flex items-center justify-between gap-3 p-3 bg-brand-navy/5 border border-brand-navy/10 rounded-lg">
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-800 truncate">📄 {referenceDoc.name || 'Reference document'}</p>
            <p className="text-xs text-gray-500">
              Please refer to this document before giving the test.
              {referenceDoc.sizeBytes > 0 && ` (PDF, ${formatDocSize(referenceDoc.sizeBytes)})`}
            </p>
          </div>
          <a
            href={`${api.defaults.baseURL || ''}/api/v1/public/jobs/${encodeURIComponent(jobId)}/test-doc`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 px-4 py-2 text-xs font-bold text-white bg-brand-navy hover:bg-brand-navy-light rounded-lg transition shadow-sm"
          >
            Download PDF
          </a>
        </div>
      )}

      <div className="space-y-6">
        {questions.map((q, qi) => (
          <div key={q.id}>
            <p className="text-sm font-medium text-gray-800 mb-2">
              {qi + 1}. {q.prompt}
              {q.required ? <span className="text-red-500 ml-0.5">*</span> : <span className="text-gray-400 text-xs ml-1.5">(optional)</span>}
            </p>

            {q.type === 'mcq' ? (
              <div className="space-y-1.5">
                {q.options.map((opt, oi) => (
                  <label
                    key={oi}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border cursor-pointer transition text-sm ${
                      answers[q.id]?.selectedIndex === oi
                        ? 'border-brand-navy bg-brand-navy/5 text-gray-900'
                        : 'border-gray-200 hover:border-gray-300 text-gray-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`test-${q.id}`}
                      checked={answers[q.id]?.selectedIndex === oi}
                      onChange={() => setAnswer(q.id, { selectedIndex: oi })}
                      className="h-4 w-4 border-gray-300 text-brand-navy focus:ring-brand-navy/20"
                    />
                    {opt}
                  </label>
                ))}
              </div>
            ) : (
              <div>
                <textarea
                  value={answers[q.id]?.text || ''}
                  onChange={(e) => setAnswer(q.id, { text: e.target.value })}
                  maxLength={MAX_TEXT_ANSWER}
                  rows={4}
                  placeholder="Type your answer…"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm resize-y"
                />
                <p className="mt-1 text-[11px] text-gray-400 text-right">
                  {(answers[q.id]?.text || '').length}/{MAX_TEXT_ANSWER}
                </p>
              </div>
            )}

            {errors[q.id] && <p className="mt-1.5 text-xs text-red-500">{errors[q.id]}</p>}
          </div>
        ))}
      </div>

      <div className="mt-8 flex justify-between items-center">
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleContinue}
          disabled={submitting}
          className="px-8 py-2.5 text-sm font-bold text-white bg-brand-navy hover:bg-brand-navy-light rounded-lg transition shadow-sm cursor-pointer disabled:opacity-60"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
