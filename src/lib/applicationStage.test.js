import { describe, it, expect } from 'vitest';
import { applicationStage, APPLICATION_STAGES } from './applicationStage';

describe('applicationStage', () => {
  it('maps each known status to the right step/label/tone', () => {
    expect(applicationStage('applied')).toMatchObject({ step: 1, label: 'Applied', tone: 'navy', total: 4 });
    expect(applicationStage('under_review')).toMatchObject({ step: 2, label: 'Under review', tone: 'warn' });
    expect(applicationStage('interview')).toMatchObject({ step: 3, label: 'Interview', tone: 'navy' });
    expect(applicationStage('offered')).toMatchObject({ step: 4, label: 'Offered', tone: 'match' });
    expect(applicationStage('rejected')).toMatchObject({ step: 4, label: 'Not selected', tone: 'muted' });
    expect(applicationStage('withdrawn')).toMatchObject({ step: 0, label: 'Withdrawn', tone: 'muted' });
  });

  it('falls back to "applied" for unknown/missing statuses', () => {
    expect(applicationStage('something-else')).toMatchObject({ step: 1, label: 'Applied' });
    expect(applicationStage(undefined)).toMatchObject({ step: 1, label: 'Applied' });
  });

  it('always reports total = number of stages', () => {
    expect(applicationStage('applied').total).toBe(APPLICATION_STAGES.length);
  });
});
