// Pure decision for the apply flow's gate ladder. The wizard collects
// details → work auth → availability; before the final submit a job may
// additionally require, in this order: an assessment, a signed
// agreement, and identity verification. Each handler in Apply.jsx asks
// this function what comes next so the ordering lives in one place.

/**
 * @param {object} s
 * @param {boolean} s.hasTest - job has an enabled assessment
 * @param {boolean} s.hasTestAnswers - answers already collected this session
 * @param {boolean} s.hasAgreement - job has an enabled signed agreement
 * @param {boolean} s.hasSignature - signature already collected this session
 * @param {boolean} s.verificationRequired
 * @param {boolean} s.verificationSubmitted
 * @returns {'test'|'agreement'|'verification'|'submit'}
 */
export function nextApplyGate({ hasTest, hasTestAnswers, hasAgreement, hasSignature, verificationRequired, verificationSubmitted }) {
    if (hasTest && !hasTestAnswers) return 'test';
    if (hasAgreement && !hasSignature) return 'agreement';
    if (verificationRequired && !verificationSubmitted) return 'verification';
    return 'submit';
}

// Label the wizard's primary button honestly: the click starts the next
// gate, not the submit. Verification renders its own screen, so from the
// wizard's point of view that click is still "submit".
export function submitLabelForGate(gate) {
    if (gate === 'test') return 'Start Assessment';
    if (gate === 'agreement') return 'Review Agreement';
    return 'Submit Application';
}
