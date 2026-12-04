/**
 * Maps a real application `status` to a 4-step pipeline so the Dashboard can
 * render a progress StageBar + status badge. The backend has no explicit
 * step/total field — this derives one deterministically from `status`
 * (applied | under_review | interview | offered | rejected | withdrawn).
 */

export const APPLICATION_STAGES = ['Applied', 'Under review', 'Interview', 'Decision'];

/** Tones map to the platform tokens (navy / warn / match / muted). */
const STATUS_STAGE = {
  applied:      { step: 1, label: 'Applied',      tone: 'navy' },
  under_review: { step: 2, label: 'Under review',  tone: 'warn' },
  interview:    { step: 3, label: 'Interview',     tone: 'navy' },
  offered:      { step: 4, label: 'Offered',       tone: 'match' },
  rejected:     { step: 4, label: 'Not selected',  tone: 'muted' },
  withdrawn:    { step: 0, label: 'Withdrawn',      tone: 'muted' },
};

/**
 * @param {string} status
 * @returns {{ step: number, total: number, label: string, tone: 'navy'|'warn'|'match'|'muted' }}
 */
export function applicationStage(status) {
  const s = STATUS_STAGE[status] || STATUS_STAGE.applied;
  return { ...s, total: APPLICATION_STAGES.length };
}
