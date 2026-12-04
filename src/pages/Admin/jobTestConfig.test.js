import { describe, it, expect } from 'vitest';
import { buildTestConfigPayload, EMPTY_TEST_CONFIG } from './jobTestConfig';

const question = { id: 'q1', type: 'text', prompt: 'Why?', required: true, options: [], rubric: [] };

describe('buildTestConfigPayload referenceDoc', () => {
    it('includes a fully-formed reference doc', () => {
        const payload = buildTestConfigPayload({
            enabled: true,
            questions: [question],
            referenceDoc: { ref: 'mongo:abc', name: 'brief.pdf', sizeBytes: 2048 },
        });
        expect(payload.referenceDoc).toEqual({ ref: 'mongo:abc', name: 'brief.pdf', sizeBytes: 2048 });
    });

    it('omits the doc when there is no storage ref', () => {
        const payload = buildTestConfigPayload({
            enabled: true,
            questions: [question],
            referenceDoc: { ref: '', name: 'brief.pdf' },
        });
        expect(payload.referenceDoc).toBeUndefined();
    });

    it('omits the doc when null', () => {
        const payload = buildTestConfigPayload({ enabled: true, questions: [question], referenceDoc: null });
        expect(payload.referenceDoc).toBeUndefined();
    });

    it('returns null (no test) for a disabled config even with a doc', () => {
        const payload = buildTestConfigPayload({
            ...EMPTY_TEST_CONFIG,
            referenceDoc: { ref: 'mongo:abc', name: 'brief.pdf' },
        });
        expect(payload).toBeNull();
    });
});
