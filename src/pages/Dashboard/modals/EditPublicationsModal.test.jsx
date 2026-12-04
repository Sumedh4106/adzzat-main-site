import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditPublicationsModal from './EditPublicationsModal';
import { savePublications, getProfile } from '../../../api/adzzat';

vi.mock('../../../api/adzzat', () => ({
    savePublications: vi.fn(),
    getProfile: vi.fn(),
}));

describe('EditPublicationsModal', () => {
    beforeEach(() => {
        savePublications.mockReset();
        getProfile.mockReset();
    });

    function renderModal(profile = { publications: [] }) {
        const setProfile = vi.fn();
        const getToken = vi.fn().mockResolvedValue('tok');
        render(<EditPublicationsModal open onClose={() => { }} profile={profile} setProfile={setProfile} getToken={getToken} />);
        return { setProfile };
    }

    it('renders title and empty row', () => {
        renderModal();
        expect(screen.getByText(/edit publications/i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/A Novel Approach/i)).toBeInTheDocument();
    });

    it('prefills from profile', () => {
        renderModal({ publications: [{ title: 'Paper X', venue: 'ACM', date: '2024-05', url: 'https://x' }] });
        expect(screen.getByDisplayValue('Paper X')).toBeInTheDocument();
        expect(screen.getByDisplayValue('ACM')).toBeInTheDocument();
    });

    it('saves valid publication and refreshes profile', async () => {
        savePublications.mockResolvedValue({ status: 'success' });
        getProfile.mockResolvedValue({ publications: [{ title: 'P', venue: 'V', date: '', url: '' }] });
        const { setProfile } = renderModal({ publications: [{ title: 'P', venue: 'V', date: '', url: '' }] });

        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(savePublications).toHaveBeenCalledWith('tok',
            expect.arrayContaining([expect.objectContaining({ title: 'P', venue: 'V' })])));
        await waitFor(() => expect(setProfile).toHaveBeenCalled());
    });

    it('rejects unsafe URL', async () => {
        renderModal({ publications: [{ title: 'X', url: 'javascript:alert(1)' }] });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
        await waitFor(() => expect(screen.getByText(/must start with http/i)).toBeInTheDocument());
        expect(savePublications).not.toHaveBeenCalled();
    });
});
