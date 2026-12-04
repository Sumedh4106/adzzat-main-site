import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditPreferencesModal from './EditPreferencesModal';
import { savePreferences, getProfile } from '../../../api/adzzat';

vi.mock('../../../api/adzzat', () => ({
    savePreferences: vi.fn(),
    getProfile: vi.fn(),
}));

describe('EditPreferencesModal', () => {
    beforeEach(() => {
        savePreferences.mockReset();
        getProfile.mockReset();
    });

    function renderModal(profile = {}) {
        const setProfile = vi.fn();
        const getToken = vi.fn().mockResolvedValue('tok');
        render(<EditPreferencesModal open onClose={() => { }} profile={profile} setProfile={setProfile} getToken={getToken} />);
        return { setProfile };
    }

    it('renders defaults when profile has no preferences', () => {
        renderModal({ preferences: undefined });
        expect(screen.getByText(/edit preferences/i)).toBeInTheDocument();
        // Job-type toggle buttons render
        expect(screen.getByRole('button', { name: 'FullTime' })).toBeInTheDocument();
    });

    it('toggles a job type chip on click', () => {
        renderModal({ preferences: { jobTypes: [] } });
        const btn = screen.getByRole('button', { name: 'Contract' });
        expect(btn).toHaveAttribute('aria-pressed', 'false');
        fireEvent.click(btn);
        expect(btn).toHaveAttribute('aria-pressed', 'true');
    });

    it('saves preferences and refreshes profile', async () => {
        savePreferences.mockResolvedValue({ status: 'success' });
        getProfile.mockResolvedValue({ preferences: { jobTypes: ['FullTime'] } });
        const { setProfile } = renderModal({
            preferences: { jobTypes: ['FullTime'], remotePref: 'Remote', minSalary: 1000, currency: 'USD', willingToRelocate: false, hoursPerWeek: 40 },
        });

        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(savePreferences).toHaveBeenCalledWith('tok', expect.objectContaining({
            jobTypes: ['FullTime'],
            remotePref: 'Remote',
            minSalary: 1000,
            currency: 'USD',
            hoursPerWeek: 40,
        })));
        await waitFor(() => expect(setProfile).toHaveBeenCalled());
    });

    it('clamps hoursPerWeek input to 0–168 via UI', () => {
        renderModal({ preferences: { hoursPerWeek: 0 } });
        const inputs = screen.getAllByRole('spinbutton');
        const hoursInput = inputs.find((i) => i.getAttribute('max') === '168');
        expect(hoursInput).toBeDefined();
        fireEvent.change(hoursInput, { target: { value: '999' } });
        expect(Number(hoursInput.value)).toBeLessThanOrEqual(168);
    });
});
