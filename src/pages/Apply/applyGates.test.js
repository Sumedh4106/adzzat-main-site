import { describe, it, expect } from 'vitest';
import { nextApplyGate, submitLabelForGate } from './applyGates';

const base = { hasTest: false, hasTestAnswers: false, hasAgreement: false, hasSignature: false, verificationRequired: false, verificationSubmitted: false };

describe('nextApplyGate', () => {
    it('submits when nothing is required', () => {
        expect(nextApplyGate(base)).toBe('submit');
    });
    it('runs test → agreement → verification → submit in order', () => {
        const all = { ...base, hasTest: true, hasAgreement: true, verificationRequired: true };
        expect(nextApplyGate(all)).toBe('test');
        expect(nextApplyGate({ ...all, hasTestAnswers: true })).toBe('agreement');
        expect(nextApplyGate({ ...all, hasTestAnswers: true, hasSignature: true })).toBe('verification');
        expect(nextApplyGate({ ...all, hasTestAnswers: true, hasSignature: true, verificationSubmitted: true })).toBe('submit');
    });
    it('goes straight to the agreement when there is no test', () => {
        expect(nextApplyGate({ ...base, hasAgreement: true })).toBe('agreement');
        expect(nextApplyGate({ ...base, hasAgreement: true, hasSignature: true })).toBe('submit');
    });
    it('skips the agreement when it is not required even if a stale signature exists', () => {
        expect(nextApplyGate({ ...base, hasSignature: true, verificationRequired: true })).toBe('verification');
    });
    it('does not re-run a satisfied verification', () => {
        expect(nextApplyGate({ ...base, verificationRequired: true, verificationSubmitted: true })).toBe('submit');
    });
});

describe('submitLabelForGate', () => {
    it('labels the primary button by the next gate', () => {
        expect(submitLabelForGate('test')).toBe('Start Assessment');
        expect(submitLabelForGate('agreement')).toBe('Review Agreement');
        expect(submitLabelForGate('verification')).toBe('Submit Application');
        expect(submitLabelForGate('submit')).toBe('Submit Application');
    });
});
