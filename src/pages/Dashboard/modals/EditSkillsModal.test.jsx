import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock the API layer so we can assert exactly which endpoint the modal hits.
const { saveSkills, getProfile, updateProfile } = vi.hoisted(() => ({
  saveSkills: vi.fn(),
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
}));
vi.mock('../../../api/adzzat', () => ({ saveSkills, getProfile, updateProfile }));

// PostHog is optional analytics — stub it.
vi.mock('@posthog/react', () => ({ usePostHog: () => ({ capture: vi.fn() }) }));

// Combobox has heavy UI internals irrelevant to this test; render a no-op.
// The modal pre-fills skills from the `profile` prop, so we never need to type.
vi.mock('@/components/ui/combobox', () => ({ default: () => null }));

import EditSkillsModal from './EditSkillsModal';

describe('EditSkillsModal — save flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderModal(overrides = {}) {
    const setProfile = vi.fn();
    const onClose = vi.fn();
    const getToken = vi.fn().mockResolvedValue('tok');
    // NOTE: intentionally NOT passing `editForm` — the modal must not depend on it.
    render(
      <EditSkillsModal
        open
        onClose={onClose}
        profile={{ skills: ['Python', 'React', 'Docker'] }}
        setProfile={setProfile}
        getToken={getToken}
        {...overrides}
      />
    );
    return { setProfile, onClose, getToken };
  }

  it('saves via the skills-only endpoint (saveSkills), not the whole-profile updateProfile', async () => {
    saveSkills.mockResolvedValueOnce({ status: 'success', count: 3 });
    const fresh = { skills: ['Python', 'React', 'Docker'], phoneNumber: '1234567890' };
    getProfile.mockResolvedValueOnce(fresh);
    const { setProfile, onClose } = renderModal();

    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(saveSkills).toHaveBeenCalledTimes(1));
    // Sends ONLY the skills array + token — no unrelated profile fields.
    expect(saveSkills).toHaveBeenCalledWith('tok', ['Python', 'React', 'Docker']);
    // The whole-profile endpoint must never be called from this modal.
    expect(updateProfile).not.toHaveBeenCalled();
    // Refreshes profile state from the server after a successful save.
    await waitFor(() => expect(setProfile).toHaveBeenCalledWith(fresh));
    expect(getProfile).toHaveBeenCalledWith('tok');
    // Closes on success.
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('surfaces the backend error message and does NOT close when the save fails', async () => {
    // 400 with a structured body → getApiErrorMessage should surface it.
    saveSkills.mockRejectedValueOnce({
      response: { status: 400, data: { error: 'skills exceeds maximum allowed entries' } },
    });
    const { setProfile, onClose } = renderModal();

    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText('skills exceeds maximum allowed entries')).toBeInTheDocument();
    expect(getProfile).not.toHaveBeenCalled();
    expect(setProfile).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
