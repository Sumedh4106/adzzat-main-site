import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditProjectsModal from './EditProjectsModal';
import { saveProjects, getProfile } from '../../../api/adzzat';

vi.mock('../../../api/adzzat', () => ({
    saveProjects: vi.fn(),
    getProfile: vi.fn(),
}));

describe('EditProjectsModal', () => {
    beforeEach(() => {
        saveProjects.mockReset();
        getProfile.mockReset();
    });

    function renderModal(profile = { projects: [] }) {
        const setProfile = vi.fn();
        const getToken = vi.fn().mockResolvedValue('tok');
        render(<EditProjectsModal open onClose={() => { }} profile={profile} setProfile={setProfile} getToken={getToken} />);
        return { setProfile };
    }

    it('renders title and initial empty row', () => {
        renderModal();
        expect(screen.getByText(/edit projects/i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/portfolio website/i)).toBeInTheDocument();
    });

    it('prefills from profile and joins skills array to comma string', () => {
        renderModal({ projects: [{ name: 'X', description: 'd', url: 'https://x', skills: ['React', 'TS'] }] });
        expect(screen.getByDisplayValue('X')).toBeInTheDocument();
        expect(screen.getByDisplayValue('React, TS')).toBeInTheDocument();
    });

    it('saves with skills parsed from comma-separated text', async () => {
        saveProjects.mockResolvedValue({ status: 'success' });
        getProfile.mockResolvedValue({ projects: [] });
        renderModal({ projects: [{ name: 'Foo', description: '', url: '', skills: ['go', 'react'] }] });

        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(saveProjects).toHaveBeenCalledWith(
            'tok',
            expect.arrayContaining([expect.objectContaining({ name: 'Foo', skills: ['go', 'react'] })])
        ));
    });

    it('rejects javascript: URL', async () => {
        renderModal({ projects: [{ name: 'X', url: 'javascript:alert(1)', skills: [] }] });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
        await waitFor(() => expect(screen.getByText(/must start with http/i)).toBeInTheDocument());
        expect(saveProjects).not.toHaveBeenCalled();
    });

    it('strips rows without a name', async () => {
        saveProjects.mockResolvedValue({ status: 'success' });
        getProfile.mockResolvedValue({ projects: [] });
        renderModal({ projects: [] });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
        await waitFor(() => expect(saveProjects).toHaveBeenCalledWith('tok', []));
    });
});
