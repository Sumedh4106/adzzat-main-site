import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditLocationModal from './EditLocationModal';
import { saveLocation, getProfile } from '../../../api/adzzat';

vi.mock('../../../api/adzzat', () => ({
    saveLocation: vi.fn(),
    getProfile: vi.fn(),
}));

describe('EditLocationModal', () => {
    beforeEach(() => {
        saveLocation.mockReset();
        getProfile.mockReset();
    });

    function renderModal(profile = {}) {
        const setProfile = vi.fn();
        const getToken = vi.fn().mockResolvedValue('tok');
        render(<EditLocationModal open onClose={() => { }} profile={profile} setProfile={setProfile} getToken={getToken} />);
        return { setProfile };
    }

    it('renders inputs with empty defaults', () => {
        renderModal();
        expect(screen.getByPlaceholderText(/e\.g\. India/i)).toHaveValue('');
    });

    it('prefills from profile.location', () => {
        renderModal({ location: { country: 'India', city: 'Mumbai', timezone: 'Asia/Kolkata' } });
        expect(screen.getByDisplayValue('India')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Mumbai')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Asia/Kolkata')).toBeInTheDocument();
    });

    it('saves trimmed + truncated fields', async () => {
        saveLocation.mockResolvedValue({ status: 'success' });
        getProfile.mockResolvedValue({ location: {} });
        renderModal({ location: { country: '  India  ', city: 'Mumbai' } });

        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(saveLocation).toHaveBeenCalledWith('tok', expect.objectContaining({
            country: 'India',
            city: 'Mumbai',
        })));
    });

    it('Detect button populates timezone from Intl', () => {
        renderModal({ location: { timezone: '' } });
        fireEvent.click(screen.getByRole('button', { name: /^detect$/i }));
        const tzInput = screen.getByPlaceholderText(/Asia\/Kolkata/i);
        expect(tzInput.value.length).toBeGreaterThan(0);
    });
});
