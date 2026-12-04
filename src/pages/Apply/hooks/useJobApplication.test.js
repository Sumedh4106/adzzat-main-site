import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import useJobApplication from './useJobApplication';

describe('useJobApplication — applyReusedWorkAuth', () => {
    it('exposes applyReusedWorkAuth and workAuthPrefillSource:null by default', () => {
        const { result } = renderHook(() => useJobApplication());
        expect(typeof result.current.applyReusedWorkAuth).toBe('function');
        expect(result.current.workAuthPrefillSource).toBeNull();
    });

    it('merges reused fields and records the source', () => {
        const { result } = renderHook(() => useJobApplication());

        act(() => {
            result.current.applyReusedWorkAuth({
                country: 'United States',
                state: 'California',
                city: 'San Francisco',
                postalCode: '94103',
                legalAuthConfirmed: true,
                agreeToRemain: true,
            }, 'application');
        });

        expect(result.current.workAuth.country).toBe('United States');
        expect(result.current.workAuth.state).toBe('California');
        expect(result.current.workAuth.city).toBe('San Francisco');
        expect(result.current.workAuth.postalCode).toBe('94103');
        // Legal acknowledgments must never be reused — force false.
        expect(result.current.workAuth.legalAuthConfirmed).toBe(false);
        expect(result.current.workAuth.agreeToRemain).toBe(false);
        // Signature name must never be reused.
        expect(result.current.workAuth.signatureName).toBe('');
        expect(result.current.workAuthPrefillSource).toBe('application');
    });

    it('records source="profile" when called with profile source', () => {
        const { result } = renderHook(() => useJobApplication());
        act(() => {
            result.current.applyReusedWorkAuth({ country: 'India' }, 'profile');
        });
        expect(result.current.workAuthPrefillSource).toBe('profile');
    });

    it('defaults source to "application" when omitted (back-compat)', () => {
        const { result } = renderHook(() => useJobApplication());
        act(() => {
            result.current.applyReusedWorkAuth({ country: 'India' });
        });
        expect(result.current.workAuthPrefillSource).toBe('application');
    });

    it('is a no-op when reused is null', () => {
        const { result } = renderHook(() => useJobApplication());
        const before = { ...result.current.workAuth };
        act(() => { result.current.applyReusedWorkAuth(null); });
        expect(result.current.workAuth).toEqual(before);
        expect(result.current.workAuthPrefillSource).toBeNull();
    });
});
