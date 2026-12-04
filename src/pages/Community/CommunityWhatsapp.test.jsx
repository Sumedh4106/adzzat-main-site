import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import CommunityWhatsapp from './CommunityWhatsapp';

// Mock everything the component pulls in so the test stays focused
// on the join-flow branching, not on auth/profile/referral wiring.
vi.mock('../../api/referral', () => ({
    recordReferralClick: vi.fn().mockResolvedValue({}),
    recordJoinIntent: vi.fn().mockResolvedValue({}),
    confirmJoin: vi.fn().mockResolvedValue({}),
}));
vi.mock('../../api/adzzat', () => ({
    getProfile: vi.fn().mockResolvedValue({ onboardingStatus: { isComplete: true } }),
    syncOnboarding: vi.fn().mockResolvedValue({}),
}));
vi.mock('../../context/AuthContext', () => ({
    useAppAuth: () => ({
        user: null,
        isLoaded: true,
        getToken: vi.fn().mockResolvedValue('test-token'),
        completeOnboarding: vi.fn(),
    }),
}));
vi.mock('../../components/SEO', () => ({
    default: () => null,
}));

// Browser storage doesn't expose .clear() in this test env (the
// vitest setup uses a custom localStorage shim — see
// AuthContext.test.jsx for the pattern). Stub a minimal Map-backed
// implementation so each test starts with a clean slate.
const makeStorage = () => {
    const store = new Map();
    return {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => { store.set(String(key), String(value)); },
        removeItem: (key) => { store.delete(String(key)); },
        clear: () => { store.clear(); },
    };
};

// Capture the WhatsApp window.open call so we can assert it fired.
function setupWindowOpenSpy() {
    const open = vi.fn();
    const original = window.open;
    window.open = open;
    return {
        spy: open,
        restore: () => { window.open = original; },
    };
}

describe('CommunityWhatsapp — direct join (no referral)', () => {
    let openSpy;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('localStorage', makeStorage());
        vi.stubGlobal('sessionStorage', makeStorage());
        // crypto.randomUUID is used to seed visitor_id on mount.
        if (!globalThis.crypto?.randomUUID) {
            vi.stubGlobal('crypto', { randomUUID: () => 'test-visitor-uuid' });
        }
        openSpy = setupWindowOpenSpy();
    });

    afterEach(() => {
        openSpy.restore();
        vi.unstubAllGlobals();
    });

    it('a user with no refCode can still click Join and reach the success step', async () => {
        render(
            <MemoryRouter initialEntries={['/community/whatsapp']}>
                <CommunityWhatsapp />
            </MemoryRouter>
        );

        // The button renders on step 1 with the visible label.
        const joinButton = await screen.findByRole('button', { name: /Join WhatsApp Community/i });
        fireEvent.click(joinButton);

        // The OLD behaviour was: error banner "Please wait a moment for
        // the page to load, then try again." appears and step never
        // advances. Confirm we no longer show that banner.
        await waitFor(() => {
            expect(screen.queryByText(/please wait a moment for the page to load/i)).toBeNull();
        });

        // window.open MUST be called with the WhatsApp link, no opener leak.
        expect(openSpy.spy).toHaveBeenCalledTimes(1);
        const [url, target, features] = openSpy.spy.mock.calls[0];
        expect(url).toMatch(/^https:\/\/chat\.whatsapp\.com\//);
        expect(target).toBe('_blank');
        expect(features).toContain('noopener');
        expect(features).toContain('noreferrer');

        // The user lands on step 3 (success) — not the referral
        // confirmation step (step 2) since there's nothing to credit.
        expect(await screen.findByText(/welcome to the adzzat community/i)).toBeInTheDocument();
    });

    it('a referred user (refCode in localStorage) goes through the confirmation step', async () => {
        localStorage.setItem('referral_code', 'TESTCODE');
        const referralApi = await import('../../api/referral');

        render(
            <MemoryRouter initialEntries={['/community/whatsapp']}>
                <CommunityWhatsapp />
            </MemoryRouter>
        );

        const joinButton = await screen.findByRole('button', { name: /Join WhatsApp Community/i });
        fireEvent.click(joinButton);

        // Referral path: recordJoinIntent must be called and the
        // user moves to step 2 (confirm) — NOT skipped to step 3.
        await waitFor(() => {
            expect(referralApi.recordJoinIntent).toHaveBeenCalledWith('TESTCODE', expect.any(String));
        });
        expect(await screen.findByText(/did you join\?/i)).toBeInTheDocument();
        expect(openSpy.spy).toHaveBeenCalledTimes(1);
    });
});
