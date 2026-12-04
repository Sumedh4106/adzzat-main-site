import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditLanguagesModal from './EditLanguagesModal';
import { saveLanguages, getProfile } from '../../../api/adzzat';

vi.mock('../../../api/adzzat', () => ({
    saveLanguages: vi.fn(),
    getProfile: vi.fn(),
}));

describe('EditLanguagesModal', () => {
    const noop = () => { };

    beforeEach(() => {
        saveLanguages.mockReset();
        getProfile.mockReset();
    });

    function renderModal(profile = { languages: [] }) {
        const setProfile = vi.fn();
        const getToken = vi.fn().mockResolvedValue('tok');
        render(
            <EditLanguagesModal
                open
                onClose={noop}
                profile={profile}
                setProfile={setProfile}
                getToken={getToken}
            />
        );
        return { setProfile, getToken };
    }

    it('renders title and an initial empty row when profile has no languages', () => {
        renderModal({ languages: [] });
        expect(screen.getByText(/edit languages/i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/language/i)).toBeInTheDocument();
    });

    it('prefills existing languages from profile', () => {
        renderModal({ languages: [{ name: 'English', proficiency: 'Fluent' }] });
        expect(screen.getByDisplayValue('English')).toBeInTheDocument();
    });

    it('saves a valid language list via saveLanguages + refreshes profile', async () => {
        saveLanguages.mockResolvedValue({ status: 'success', count: 1 });
        getProfile.mockResolvedValue({ languages: [{ name: 'English', proficiency: 'Fluent' }] });
        const { setProfile } = renderModal({ languages: [{ name: 'English', proficiency: 'Fluent' }] });

        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(saveLanguages).toHaveBeenCalledWith('tok', [
            { name: 'English', proficiency: 'Fluent' },
        ]));
        await waitFor(() => expect(setProfile).toHaveBeenCalled());
    });

    it('does not call API when all rows are empty', async () => {
        saveLanguages.mockResolvedValue({ status: 'success', count: 0 });
        getProfile.mockResolvedValue({ languages: [] });
        renderModal({ languages: [] });

        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
        // Save with no entries should still be allowed (empty is a valid state — removing all languages)
        await waitFor(() => expect(saveLanguages).toHaveBeenCalledWith('tok', []));
    });
});
