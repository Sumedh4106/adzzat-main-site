import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditCertificationsModal from './EditCertificationsModal';
import { saveCertifications, getProfile } from '../../../api/adzzat';

vi.mock('../../../api/adzzat', () => ({
    saveCertifications: vi.fn(),
    getProfile: vi.fn(),
}));

describe('EditCertificationsModal', () => {
    const noop = () => { };
    beforeEach(() => {
        saveCertifications.mockReset();
        getProfile.mockReset();
    });

    function renderModal(profile = { certifications: [] }) {
        const setProfile = vi.fn();
        const getToken = vi.fn().mockResolvedValue('tok');
        render(<EditCertificationsModal open onClose={noop} profile={profile} setProfile={setProfile} getToken={getToken} />);
        return { setProfile };
    }

    it('renders title and an initial empty row', () => {
        renderModal();
        expect(screen.getByText(/edit certifications/i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/AWS Solutions Architect/i)).toBeInTheDocument();
    });

    it('prefills from profile', () => {
        renderModal({
            certifications: [{ name: 'AWS SAA', issuer: 'Amazon', issueDate: '2024-05', credentialUrl: 'https://example.com' }],
        });
        expect(screen.getByDisplayValue('AWS SAA')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Amazon')).toBeInTheDocument();
    });

    it('saves valid entries and refreshes profile', async () => {
        saveCertifications.mockResolvedValue({ status: 'success', count: 1 });
        getProfile.mockResolvedValue({ certifications: [{ name: 'X', issuer: 'Y' }] });
        const { setProfile } = renderModal({ certifications: [{ name: 'X', issuer: 'Y', issueDate: '', expiryDate: '', credentialUrl: '' }] });

        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(saveCertifications).toHaveBeenCalledWith(
            'tok',
            [{ name: 'X', issuer: 'Y', issueDate: '', expiryDate: '', credentialUrl: '' }]
        ));
        await waitFor(() => expect(setProfile).toHaveBeenCalled());
    });

    it('rejects unsafe credentialUrl (e.g. javascript:)', async () => {
        renderModal({ certifications: [{ name: 'X', issuer: 'Y', credentialUrl: 'javascript:alert(1)' }] });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
        await waitFor(() => expect(screen.getByText(/must start with http/i)).toBeInTheDocument());
        expect(saveCertifications).not.toHaveBeenCalled();
    });

    it('strips empty rows (no name) on save', async () => {
        saveCertifications.mockResolvedValue({ status: 'success', count: 0 });
        getProfile.mockResolvedValue({ certifications: [] });
        renderModal({ certifications: [] });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
        await waitFor(() => expect(saveCertifications).toHaveBeenCalledWith('tok', []));
    });
});
