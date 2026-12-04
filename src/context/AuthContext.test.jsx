import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { AuthProvider, useAppAuth } from './AuthContext';

const TestComponent = () => {
    const { user, isLoaded, isNewUser, getToken, logout } = useAppAuth();
    return (
        <div>
            <div data-testid="isLoaded">{String(isLoaded)}</div>
            <div data-testid="user">{user ? user.name : 'none'}</div>
            <div data-testid="isNewUser">{String(isNewUser)}</div>
            <button data-testid="getToken" onClick={() => getToken().then(() => {}, () => {})}>GetToken</button>
            <button data-testid="logout" onClick={logout}>Logout</button>
        </div>
    );
};

describe('AuthContext', () => {
    const originalLocation = window.location;

    const makeStorage = () => {
        const store = new Map();
        return {
            getItem: (key) => (store.has(key) ? store.get(key) : null),
            setItem: (key, value) => {
                store.set(String(key), String(value));
            },
            removeItem: (key) => {
                store.delete(String(key));
            },
            clear: () => {
                store.clear();
            },
        };
    };

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('localStorage', makeStorage());
        vi.stubGlobal('sessionStorage', makeStorage());
    });

    afterEach(() => {
        window.location = originalLocation;
        vi.unstubAllGlobals();
    });

    it('provides default values when no user in localStorage', () => {
        render(
            <AuthProvider>
                <TestComponent />
            </AuthProvider>
        );

        expect(screen.getByTestId('isLoaded')).toHaveTextContent('true');
        expect(screen.getByTestId('user')).toHaveTextContent('none');
        expect(screen.getByTestId('isNewUser')).toHaveTextContent('null');
    });

    it('restores user and isNewUser from localStorage', () => {
        localStorage.setItem('adzzat_user', JSON.stringify({ name: 'Test User', email: 'test@example.com' }));
        localStorage.setItem('adzzat_token', 'fake-jwt');
        localStorage.setItem('adzzat_is_new', 'false');

        render(
            <AuthProvider>
                <TestComponent />
            </AuthProvider>
        );

        expect(screen.getByTestId('user')).toHaveTextContent('Test User');
        expect(screen.getByTestId('isNewUser')).toHaveTextContent('false');
    });

    it('getToken returns stored token when not expired', async () => {
        localStorage.setItem('adzzat_token', 'stored-jwt');
        // Expiry well in the future so getToken does not try to refresh (buffer is 2 min)
        localStorage.setItem('adzzat_token_expires_at', String(Date.now() + 10 * 60 * 1000));

        let resolvedToken = null;
        const Resolver = () => {
            const { getToken } = useAppAuth();
            return (
                <button
                    data-testid="resolve"
                    onClick={async () => {
                        resolvedToken = await getToken();
                    }}
                >
                    Resolve
                </button>
            );
        };

        await act(async () => {
            render(
                <AuthProvider>
                    <Resolver />
                </AuthProvider>
            );
        });

        await act(async () => {
            screen.getByTestId('resolve').click();
            await new Promise((r) => setTimeout(r, 20));
        });

        expect(resolvedToken).toBe('stored-jwt');
    });

    it('logout clears localStorage and resets state', async () => {
        localStorage.setItem('adzzat_user', JSON.stringify({ name: 'User' }));
        localStorage.setItem('adzzat_token', 'jwt');
        localStorage.setItem('adzzat_is_new', 'true');
        localStorage.setItem('adzzat_is_complete', 'false');

        render(
            <AuthProvider>
                <TestComponent />
            </AuthProvider>
        );

        expect(screen.getByTestId('user')).toHaveTextContent('User');

        await act(async () => {
            screen.getByTestId('logout').click();
        });

        expect(localStorage.getItem('adzzat_token')).toBeNull();
        expect(localStorage.getItem('adzzat_user')).toBeNull();
        expect(localStorage.getItem('adzzat_is_new')).toBeNull();
        expect(localStorage.getItem('adzzat_is_complete')).toBeNull();
    });
});
