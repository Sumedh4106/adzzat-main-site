import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useJobApplicationStatus } from './useJobApplicationStatus';

const { mockGetApplication, mockGetToken, mockUser } = vi.hoisted(() => ({
    mockGetApplication: vi.fn(),
    mockGetToken: vi.fn(() => Promise.resolve('test-token')),
    mockUser: { current: { email: 'u@test' } },
}));

vi.mock('../api/applications', () => ({ getApplication: mockGetApplication }));
vi.mock('../context/AuthContext', () => ({
    useAppAuth: () => ({ user: mockUser.current, getToken: mockGetToken }),
}));

describe('useJobApplicationStatus', () => {
    beforeEach(() => {
        mockGetApplication.mockReset();
        mockGetToken.mockClear();
        mockUser.current = { email: 'u@test' };
        sessionStorage.clear();
    });

    it('hits getApplication for EXTERNAL jobs (Adzzat tracks 4 steps before redirect)', async () => {
        mockGetApplication.mockResolvedValueOnce({ id: 99, jobId: '1', status: 'submitted' });
        const { result } = renderHook(() => useJobApplicationStatus('1', { isInternal: false }));
        await waitFor(() => expect(result.current.hasApplied).toBe(true));
        expect(mockGetApplication).toHaveBeenCalledWith('test-token', '1');
        expect(result.current.progressCompleted).toBe(4);
    });

    it('hits getApplication for INTERNAL jobs', async () => {
        mockGetApplication.mockResolvedValueOnce({ id: 99, jobId: '2', status: 'submitted' });
        const { result } = renderHook(() => useJobApplicationStatus('2', { isInternal: true }));
        await waitFor(() => expect(result.current.hasApplied).toBe(true));
        expect(mockGetApplication).toHaveBeenCalledWith('test-token', '2');
    });

    it('reports "Not started" / progress 0 when the user has not applied', async () => {
        mockGetApplication.mockRejectedValueOnce({ response: { status: 404 } });
        const { result } = renderHook(() => useJobApplicationStatus('3', { isInternal: false }));
        // No throw — the seed state stays "Not started".
        await waitFor(() => expect(mockGetApplication).toHaveBeenCalled());
        expect(result.current.hasApplied).toBe(false);
        expect(result.current.progressCompleted).toBe(0);
        expect(result.current.status).toBe('Not started');
    });

    it('skips network when no jobId', () => {
        renderHook(() => useJobApplicationStatus(null, { isInternal: false }));
        expect(mockGetApplication).not.toHaveBeenCalled();
    });

    it('skips network when unauthenticated', () => {
        mockUser.current = null;
        renderHook(() => useJobApplicationStatus('5', { isInternal: false }));
        expect(mockGetApplication).not.toHaveBeenCalled();
    });
});
