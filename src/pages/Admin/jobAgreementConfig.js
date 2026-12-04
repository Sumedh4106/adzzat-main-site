// Shared helpers for the per-job signed agreement (NDA / contract) config.
// Value shape mirrors the BE: { enabled, title, contentMd }. The markdown
// is rendered for the applicant right after the assessment gate and
// signed with a typed name + date, like the work-authorization step.

export const EMPTY_AGREEMENT_CONFIG = { enabled: false, title: '', contentMd: '' };

export const MAX_AGREEMENT_TITLE = 200;
export const MAX_AGREEMENT_CONTENT = 100 * 1024;

// Trims into the exact BE payload, or null when the agreement should be
// cleared (disabled, or enabled with nothing to sign).
export function buildAgreementConfigPayload(config) {
    if (!config?.enabled) return null;
    const contentMd = (config.contentMd || '').trim();
    if (!contentMd) return null;
    return { enabled: true, title: (config.title || '').trim(), contentMd };
}

export function validateAgreementConfigDraft(config) {
    if (!config?.enabled) return null;
    if (!(config.contentMd || '').trim()) return 'Paste the agreement content (markdown) or untick the agreement.';
    if ((config.title || '').length > MAX_AGREEMENT_TITLE) return `Keep the title under ${MAX_AGREEMENT_TITLE} characters.`;
    if (config.contentMd.length > MAX_AGREEMENT_CONTENT) return 'The agreement is too long (max 100 KB of markdown).';
    return null;
}

// Edit-mode prefill from the admin list endpoint's adminAgreementConfig.
export function agreementConfigFromJob(job) {
    const raw = job?.adminAgreementConfig;
    if (!raw || typeof raw !== 'object') return EMPTY_AGREEMENT_CONFIG;
    return {
        enabled: Boolean(raw.enabled),
        title: raw.title || '',
        contentMd: raw.contentMd || '',
    };
}
