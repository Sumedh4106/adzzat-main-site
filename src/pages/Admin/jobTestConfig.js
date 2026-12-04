// Shared helpers for the per-job assessment test config. Value shape
// mirrors the BE: { enabled, questions: [{ id, type, prompt, required,
// options, correctIndex }] }.

export const EMPTY_TEST_CONFIG = { enabled: false, questions: [], referenceDoc: null };

// Strips empty questions/options and nulls into the exact BE payload, or
// null when the test should be cleared entirely.
export function buildTestConfigPayload(config) {
    if (!config) return null;
    const questions = (config.questions || [])
        .map(q => {
            const prompt = q.prompt.trim();
            if (!prompt) return null;
            if (q.type === 'mcq') {
                // Track the key positionally while filtering blank
                // options — text-based lookup would mis-target when two
                // options share the same trimmed text.
                let correctIndex = null;
                const options = [];
                q.options.forEach((o, oi) => {
                    const trimmed = o.trim();
                    if (!trimmed) return;
                    if (oi === q.correctIndex) correctIndex = options.length;
                    options.push(trimmed);
                });
                if (options.length < 2) return null;
                return {
                    id: q.id,
                    type: 'mcq',
                    prompt,
                    required: Boolean(q.required),
                    options,
                    ...(correctIndex !== null ? { correctIndex } : {}),
                };
            }
            const referenceAnswer = (q.referenceAnswer || '').trim();
            // Rubric points are the marking criteria AND the question's
            // weight (one point each), so blanks are dropped rather than
            // silently counted.
            const rubric = (q.rubric || [])
                .map(p => (typeof p === 'string' ? p : p?.point || '').trim())
                .filter(Boolean)
                .map(point => ({ point }));
            return {
                id: q.id,
                type: 'text',
                prompt,
                required: Boolean(q.required),
                ...(referenceAnswer ? { referenceAnswer } : {}),
                ...(rubric.length ? { rubric } : {}),
            };
        })
        .filter(Boolean);
    if (!config.enabled || questions.length === 0) return null;
    // Optional reference document uploaded via adminUploadTestDoc. Only a
    // fully-formed entry (with the storage ref) is worth sending.
    const doc = config.referenceDoc;
    return {
        enabled: true,
        questions,
        ...(doc?.ref ? { referenceDoc: { ref: doc.ref, name: doc.name || '', sizeBytes: doc.sizeBytes || 0 } } : {}),
    };
}

export function validateTestConfigDraft(config) {
    if (!config?.enabled) return null;
    const usable = buildTestConfigPayload(config);
    if (!usable) return 'Add at least one complete question (prompt filled; MCQs need 2+ options).';
    return null;
}
