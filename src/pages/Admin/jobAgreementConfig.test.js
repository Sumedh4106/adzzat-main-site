import { describe, it, expect } from 'vitest';
import {
    EMPTY_AGREEMENT_CONFIG,
    buildAgreementConfigPayload,
    validateAgreementConfigDraft,
    agreementConfigFromJob,
} from './jobAgreementConfig';

describe('buildAgreementConfigPayload', () => {
    it('returns null when disabled', () => {
        expect(buildAgreementConfigPayload({ ...EMPTY_AGREEMENT_CONFIG, contentMd: '# x' })).toBeNull();
        expect(buildAgreementConfigPayload(null)).toBeNull();
    });

    it('returns null when enabled but content is blank', () => {
        expect(buildAgreementConfigPayload({ enabled: true, title: 'NDA', contentMd: '   ' })).toBeNull();
    });

    it('trims title and content when enabled', () => {
        expect(buildAgreementConfigPayload({ enabled: true, title: '  NDA ', contentMd: '  # Terms\n\nbody  ' }))
            .toEqual({ enabled: true, title: 'NDA', contentMd: '# Terms\n\nbody' });
    });
});

describe('validateAgreementConfigDraft', () => {
    it('is silent when disabled', () => {
        expect(validateAgreementConfigDraft(EMPTY_AGREEMENT_CONFIG)).toBeNull();
    });
    it('flags an enabled agreement with no content', () => {
        expect(validateAgreementConfigDraft({ enabled: true, title: '', contentMd: '' })).toMatch(/content/i);
    });
    it('passes an enabled agreement with content', () => {
        expect(validateAgreementConfigDraft({ enabled: true, title: '', contentMd: '# x' })).toBeNull();
    });
});

describe('agreementConfigFromJob', () => {
    it('prefills from adminAgreementConfig', () => {
        expect(agreementConfigFromJob({ adminAgreementConfig: { enabled: true, title: 'NDA', contentMd: '# T' } }))
            .toEqual({ enabled: true, title: 'NDA', contentMd: '# T' });
    });
    it('falls back to the empty config', () => {
        expect(agreementConfigFromJob({})).toEqual(EMPTY_AGREEMENT_CONFIG);
        expect(agreementConfigFromJob({ adminAgreementConfig: null })).toEqual(EMPTY_AGREEMENT_CONFIG);
    });
});
