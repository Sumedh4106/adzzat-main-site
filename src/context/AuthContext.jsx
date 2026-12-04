import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { refreshToken, setUnauthorizedHandler, getProfile } from '../api/adzzat';
import { track, reset as resetAnalytics } from '../lib/analytics';
import { EVENTS } from '../lib/analytics-events';

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        try {
            const stored = localStorage.getItem('adzzat_user');
            return stored ? JSON.parse(stored) : null;
        } catch { return null; }
    });
    const [isLoaded, _setIsLoaded] = useState(true);
    const [authModal, setAuthModal] = useState(null);
    const [isNewUser, setIsNewUser] = useState(() => {
        const stored = localStorage.getItem('adzzat_is_new');
        return stored !== null ? stored === 'true' : null;
    });
    const [isComplete, setIsComplete] = useState(() => {
        const stored = localStorage.getItem('adzzat_is_complete');
        return stored !== null ? stored === 'true' : null;
    });
    const [_token, setToken] = useState(() => localStorage.getItem('adzzat_token') || null);
    const [rememberMe, setRememberMe] = useState(() => localStorage.getItem('adzzat_remember_me') === 'true');

    const REFRESH_BUFFER_MS = 2 * 60 * 1000;

    const getNowRef = useRef(() => Date.now());
    const refreshInFlightRef = useRef(null);
    const getToken = useCallback(async () => {
        let t = localStorage.getItem('adzzat_token');
        if (!t) throw new Error("No token available");
        const expiresAt = localStorage.getItem('adzzat_token_expires_at');
        const expiresAtMs = expiresAt ? parseInt(expiresAt, 10) : 0;
        const remember = localStorage.getItem('adzzat_remember_me') === 'true';
        if (expiresAtMs && getNowRef.current() >= expiresAtMs - REFRESH_BUFFER_MS) {
            // Deduplicate concurrent refresh calls — all callers share one in-flight promise
            if (!refreshInFlightRef.current) {
                refreshInFlightRef.current = refreshToken(t, { remember_me: remember })
                    .then(({ token: newToken, expires_at }) => {
                        localStorage.setItem('adzzat_token', newToken);
                        localStorage.setItem('adzzat_token_expires_at', String(expires_at * 1000));
                        setToken(newToken);
                        return newToken;
                    })
                    .catch(() => {
                        logoutRef.current?.();
                        throw new Error("Token expired");
                    })
                    .finally(() => { refreshInFlightRef.current = null; });
            }
            return refreshInFlightRef.current;
        }
        return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const login = () => setAuthModal('signIn');
    const signup = () => setAuthModal('signUp');
    const closeAuthModal = () => setAuthModal(null);

    // Memoized: the 401 handler registers this once and must stay stable.
    const logout = useCallback(() => {
        track(EVENTS.LOGGED_OUT);
        resetAnalytics();
        localStorage.removeItem('adzzat_token');
        localStorage.removeItem('adzzat_user');
        localStorage.removeItem('adzzat_refresh_token');
        localStorage.removeItem('adzzat_token_expires_at');
        localStorage.removeItem('adzzat_is_new');
        localStorage.removeItem('adzzat_is_complete');
        localStorage.removeItem('adzzat_remember_me');
        localStorage.removeItem('referral_code');
        localStorage.removeItem('adzzat_has_seen_tour');
        sessionStorage.removeItem('pending_apply_job');
        sessionStorage.removeItem('success_whatsapp_link');
        sessionStorage.removeItem('oauth_csrf_nonce');
        setUser(null);
        setToken(null);
        setIsNewUser(null);
        setIsComplete(null);
        window.location.href = '/';
    }, []);

    const logoutRef = useRef(logout);
    useEffect(() => {
        logoutRef.current = logout;
        setUnauthorizedHandler(() => { logoutRef.current?.(); });
        return () => setUnauthorizedHandler(null);
    }, [logout]);

    const loginWithEmailOtp = async (verifyResult, { email, displayName, rememberMe: remember } = {}) => {
        const { token: apiToken, expires_at, isExisting } = verifyResult;
        if (!apiToken || !email) return;
        localStorage.setItem('adzzat_token', apiToken);
        localStorage.setItem('adzzat_token_expires_at', String(expires_at * 1000));
        if (remember) {
            localStorage.setItem('adzzat_remember_me', 'true');
            setRememberMe(true);
        } else {
            localStorage.removeItem('adzzat_remember_me');
            setRememberMe(false);
        }
        const userProfile = { email, name: displayName || email, provider: 'email' };
        localStorage.setItem('adzzat_user', JSON.stringify(userProfile));
        setUser(userProfile);
        setToken(apiToken);
        setIsNewUser(!isExisting);
        let isUserOnboardingComplete = false;
        try {
            const profileData = await getProfile(apiToken);
            if (profileData?.onboardingStatus?.isComplete) isUserOnboardingComplete = true;
        } catch { /* ignore */ }
        setIsComplete(isUserOnboardingComplete);
        localStorage.setItem('adzzat_is_complete', isUserOnboardingComplete ? 'true' : 'false');
        localStorage.setItem('adzzat_is_new', (!isExisting).toString());
        posthog.identify(email, { name: displayName || email, provider: 'email' });
        if (!isExisting) {
            posthog.capture('user_signed_up', { provider: 'email' });
        } else {
            posthog.capture('user_logged_in', { provider: 'email' });
        }
        setAuthModal(null);
    };

    const loginWithPassword = async (loginResult, { email, rememberMe: remember } = {}) => {
        const { token: apiToken, expires_at } = loginResult;
        if (!apiToken || !email) return;
        localStorage.setItem('adzzat_token', apiToken);
        localStorage.setItem('adzzat_token_expires_at', String(expires_at * 1000));
        if (remember) {
            localStorage.setItem('adzzat_remember_me', 'true');
            setRememberMe(true);
        } else {
            localStorage.removeItem('adzzat_remember_me');
            setRememberMe(false);
        }
        const userProfile = { email, name: email, provider: 'email' };
        localStorage.setItem('adzzat_user', JSON.stringify(userProfile));
        setUser(userProfile);
        setToken(apiToken);
        setIsNewUser(false);
        let isUserOnboardingComplete = false;
        try {
            const profileData = await getProfile(apiToken);
            if (profileData?.onboardingStatus?.isComplete) isUserOnboardingComplete = true;
        } catch { /* ignore */ }
        setIsComplete(isUserOnboardingComplete);
        localStorage.setItem('adzzat_is_complete', isUserOnboardingComplete ? 'true' : 'false');
        localStorage.setItem('adzzat_is_new', 'false');
        posthog.identify(email, { name: email, provider: 'email' });
        posthog.capture('user_logged_in', { provider: 'email' });
        setAuthModal(null);
    };

    const generateOAuthNonce = () => {
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    };

    const loginWithGoogle = () => {
        const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
        const redirectUri = window.location.origin + '/auth/callback';
        const scope = 'openid email profile';
        const nonce = generateOAuthNonce();
        sessionStorage.setItem('oauth_csrf_nonce', nonce);
        const rawState = JSON.stringify({ provider: 'google', path: window.location.pathname, nonce });
        const state = btoa(rawState);

        const qs = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope,
            state,
            access_type: 'offline', // to get refresh token
            prompt: 'consent'
        });

        window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${qs.toString()}`;
    };

    const loginWithLinkedIn = () => {
        const clientId = import.meta.env.VITE_LINKEDIN_CLIENT_ID;
        const redirectUri = window.location.origin + '/auth/callback';
        const scope = 'openid profile email';
        const nonce = generateOAuthNonce();
        sessionStorage.setItem('oauth_csrf_nonce', nonce);
        const rawState = JSON.stringify({ provider: 'linkedin', path: window.location.pathname, nonce });
        const state = btoa(rawState);

        const qs = new URLSearchParams({
            response_type: 'code',
            client_id: clientId,
            redirect_uri: redirectUri,
            state,
            scope
        });

        window.location.href = `https://www.linkedin.com/oauth/v2/authorization?${qs.toString()}`;
    };

    const completeOnboarding = () => {
        setIsNewUser(false);
        setIsComplete(true);
        localStorage.setItem('adzzat_is_new', 'false');
        localStorage.setItem('adzzat_is_complete', 'true');
    };

    return (
        <AuthContext.Provider value={{
            user,
            isLoaded,
            isNewUser,
            login,
            signup,
            logout,
            authModal,
            closeAuthModal,
            completeOnboarding,
            getToken,
            loginWithGoogle,
            isComplete,
            setIsComplete,
            loginWithLinkedIn,
            loginWithEmailOtp,
            loginWithPassword,
            rememberMe,
            setRememberMe,
            setIsNewUser,
            setUser,
            setToken
        }}>
            {children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAppAuth = () => {
    return useContext(AuthContext);
};
