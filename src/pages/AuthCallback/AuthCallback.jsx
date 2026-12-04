import { useEffect, useState, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { useAppAuth } from '../../context/AuthContext';
import { checkUser, getProfile, exchangeGoogleCode, exchangeLinkedInCode, getLinkedInUserinfo } from '../../api/adzzat';
import { track, identify, sha256Hex } from '../../lib/analytics';
import { EVENTS } from '../../lib/analytics-events';
import { parseAuthError } from '../../lib/authErrors';

/**
 * Keys we touch in localStorage during a successful OAuth handshake.
 * Centralised so the failure-path cleanup never drifts from the
 * happy path.
 */
const AUTH_STORAGE_KEYS = [
    'adzzat_token',
    'adzzat_refresh_token',
    'adzzat_token_expires_at',
    'adzzat_user',
    'adzzat_is_new',
    'adzzat_is_complete',
];

/**
 * Reset every artefact of a partially-completed sign-in. Called in
 * the catch block so a 409 / 429 / network failure never leaves a
 * half-set localStorage that makes the user look authenticated to the
 * rest of the app while actually being broken.
 *
 * @param {(u: unknown) => void} setUser
 * @param {(t: string|null) => void} setToken
 */
function clearPartialAuth(setUser, setToken) {
    for (const key of AUTH_STORAGE_KEYS) {
        try { localStorage.removeItem(key); } catch { /* private mode */ }
    }
    try { setUser(null); } catch { /* state setter racing unmount */ }
    try { setToken(null); } catch { /* state setter racing unmount */ }
}

/**
 * After a `provider_conflict` error we want to send the user back to
 * the page they originated from with a small hint so the login modal
 * can highlight the right options. The hint is read by
 * AuthContext / SignIn components — implementation detail there is
 * fine; we just persist it here.
 */
function rememberProviderConflictForLanding(attemptedProvider) {
    try {
        sessionStorage.setItem('adzzat_auth_hint', JSON.stringify({
            kind: 'provider_conflict',
            attemptedProvider,
            at: Date.now(),
        }));
    } catch { /* storage unavailable */ }
}

export default function AuthCallback() {
    const navigate = useNavigate();
    const location = useLocation();
    const { setIsNewUser, setIsComplete, setUser, setToken } = useAppAuth();
    const [error, setError] = useState(null); // ParsedAuthError or null
    const hasProcessed = useRef(false);

    useEffect(() => {
        if (hasProcessed.current) return;

        const params = new URLSearchParams(location.search);
        const code = params.get('code');
        const stateParam = params.get('state');

        if (!code || !stateParam) {
            setError({ kind: 'generic', message: 'Missing authorization code or state.', recoverable: false });
            return;
        }
        if (stateParam.length > 2048) {
            setError({ kind: 'generic', message: 'Invalid state parameter.', recoverable: false });
            return;
        }
        hasProcessed.current = true;

        let stateObj;
        try {
            stateObj = JSON.parse(atob(stateParam));
        } catch {
            setError({ kind: 'generic', message: 'Invalid state parameter.', recoverable: false });
            return;
        }

        // CSRF protection: validate the nonce from the state against
        // sessionStorage. If this fails we don't even start the
        // exchange — never trust the OAuth callback alone.
        const storedNonce = sessionStorage.getItem('oauth_csrf_nonce');
        sessionStorage.removeItem('oauth_csrf_nonce');
        if (!storedNonce || !stateObj.nonce || storedNonce !== stateObj.nonce) {
            setError({
                kind: 'generic',
                message: 'Your sign-in session expired or was tampered with. Please try again.',
                recoverable: true,
            });
            return;
        }

        const handleOAuth = async () => {
            try {
                let userProfile = null;
                let tokenData = null;

                if (stateObj.provider === 'google') {
                    const redirectUri = window.location.origin + '/auth/callback';
                    tokenData = await exchangeGoogleCode(code, redirectUri);
                    if (!tokenData?.access_token) throw new Error('Failed to exchange Google token');

                    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                        headers: { 'Authorization': `Bearer ${tokenData.access_token}` }
                    });
                    if (!profileRes.ok) throw new Error('Failed to fetch Google profile');
                    const googleUser = await profileRes.json();
                    userProfile = {
                        id: googleUser.id,
                        email: googleUser.email,
                        name: googleUser.name,
                        picture: googleUser.picture,
                        provider: 'google'
                    };
                } else if (stateObj.provider === 'linkedin') {
                    const redirectUri = window.location.origin + '/auth/callback';
                    tokenData = await exchangeLinkedInCode(code, redirectUri);
                    if (!tokenData?.access_token) throw new Error('Failed to exchange LinkedIn token');

                    const linkedInUser = await getLinkedInUserinfo(tokenData.access_token);
                    userProfile = {
                        id: linkedInUser.sub,
                        email: linkedInUser.email,
                        name: linkedInUser.name,
                        picture: linkedInUser.picture || null,
                        provider: 'linkedin'
                    };
                }
                if (!userProfile) throw new Error('Unknown Provider');

                // CRITICAL: do NOT persist the OAuth tokens to
                // localStorage until checkUser succeeds. Earlier code
                // stored them up-front and then on a 409/network
                // failure left orphan auth state behind that made the
                // user look "logged in" with a useless Google access
                // token. We now stage everything in memory and commit
                // only after the BE check returns 2xx.
                const referred_by = localStorage.getItem('referral_code');
                const dbStatus = await checkUser(tokenData.access_token, referred_by, userProfile);

                // ── Past here we know the BE accepted the sign-in.
                //    Safe to commit auth state to localStorage.
                if (dbStatus.api_token) {
                    localStorage.setItem('adzzat_token', dbStatus.api_token);
                } else {
                    // Fall back to the provider access token only when
                    // the BE explicitly didn't issue one (legacy code path).
                    localStorage.setItem('adzzat_token', tokenData.access_token);
                }
                if (dbStatus.expires_at != null) {
                    localStorage.setItem('adzzat_token_expires_at', String(dbStatus.expires_at * 1000));
                } else if (tokenData.expires_in) {
                    localStorage.setItem('adzzat_token_expires_at', String(Date.now() + tokenData.expires_in * 1000));
                }
                if (tokenData.refresh_token) {
                    localStorage.setItem('adzzat_refresh_token', tokenData.refresh_token);
                }
                localStorage.setItem('adzzat_user', JSON.stringify(userProfile));
                setUser(userProfile);
                setToken(dbStatus.api_token || tokenData.access_token);

                const isNew = !dbStatus.isExisting;

                let isUserOnboardingComplete = false;
                if (!isNew && dbStatus.api_token) {
                    try {
                        const profileData = await getProfile(dbStatus.api_token);
                        if (profileData?.onboardingStatus?.isComplete) {
                            isUserOnboardingComplete = true;
                        }
                    } catch {
                        // profile fetch failed — default to incomplete onboarding
                    }
                }

                setIsComplete(isUserOnboardingComplete);
                localStorage.setItem('adzzat_is_complete', isUserOnboardingComplete ? 'true' : 'false');
                setIsNewUser(isNew);
                localStorage.setItem('adzzat_is_new', isNew ? 'true' : 'false');

                const distinctId = `${userProfile.provider}|${userProfile.id}`;
                const emailHash = await sha256Hex(userProfile.email || '');
                identify(distinctId, {
                    signup_provider: userProfile.provider,
                    email_hash: emailHash,
                });
                track(isNew ? EVENTS.SIGNUP_COMPLETED : EVENTS.LOGIN_COMPLETED, {
                    provider: userProfile.provider,
                    is_new_user: isNew,
                });

                const pendingJob = sessionStorage.getItem('pending_apply_job');
                if (pendingJob) {
                    sessionStorage.removeItem('pending_apply_job');
                    navigate(`/apply/${encodeURIComponent(pendingJob)}`, { replace: true });
                } else if (isNew || !isUserOnboardingComplete) {
                    navigate('/explore', { replace: true });
                } else {
                    const safePath = (stateObj.path && typeof stateObj.path === 'string' && stateObj.path.startsWith('/') && !stateObj.path.startsWith('//')) ? stateObj.path : '/home';
                    navigate(safePath === '/' || safePath === '/login' ? '/home' : safePath, { replace: true });
                }

            } catch (e) {
                // Always clean up any half-committed state before
                // surfacing the error. Safe to call even when nothing
                // was committed (idempotent).
                clearPartialAuth(setUser, setToken);

                const parsed = parseAuthError(e);

                // For provider conflicts, hint the landing page so
                // the login picker can nudge the user toward the
                // right method. We don't (and can't) tell which
                // provider they originally used — the BE deliberately
                // doesn't disclose it to defeat enumeration.
                if (parsed.kind === 'provider_conflict') {
                    rememberProviderConflictForLanding(stateObj.provider || 'unknown');
                }

                track(EVENTS.LOGIN_FAILED ?? 'login_failed', {
                    provider: stateObj.provider || 'unknown',
                    error_kind: parsed.kind,
                    status: parsed.status || 0,
                });
                setError(parsed);
            }
        };

        handleOAuth();
    }, [location.search, navigate, setIsNewUser, setIsComplete, setUser, setToken]);

    if (!error) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 flex-col gap-4">
                <div className="w-10 h-10 border-4 border-brand-navy/30 border-t-brand-navy rounded-full animate-spin" />
                <p className="text-gray-500 font-medium">Completing authentication&hellip;</p>
            </div>
        );
    }

    return <AuthErrorScreen error={error} navigate={navigate} attemptedProvider={extractAttemptedProvider(location.search)} />;
}

/**
 * Render the right error UI for a parsed auth error. Each variant
 * has tailored copy + action buttons so users always know what to
 * do next, instead of the old "Authentication Failed → Return Home"
 * dead end.
 */
function AuthErrorScreen({ error, navigate, attemptedProvider }) {
    const variant = ERROR_VARIANTS[error.kind] || ERROR_VARIANTS.generic;
    const Icon = variant.icon;

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-10">
            <div className="w-full max-w-md text-center p-8 bg-white rounded-2xl shadow-sm border border-gray-100">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-5 ${variant.iconBg}`}>
                    <Icon className={`w-6 h-6 ${variant.iconColor}`} />
                </div>
                <h2 className="text-xl font-semibold text-gray-900 mb-2">{variant.heading}</h2>
                <p className="text-sm text-gray-600 leading-relaxed mb-6">{error.message}</p>

                {error.kind === 'provider_conflict' && attemptedProvider ? (
                    <p className="text-xs text-gray-400 mb-6">
                        You tried signing in with{' '}
                        <strong className="text-gray-600 capitalize">{attemptedProvider}</strong>. Try the
                        method you used originally — email & password, or another social provider.
                    </p>
                ) : null}

                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                    <button
                        type="button"
                        onClick={() => navigate(variant.primaryHref || '/')}
                        className="px-5 py-2.5 text-sm font-semibold text-white bg-brand-navy hover:bg-brand-navy-light rounded-lg transition cursor-pointer"
                    >
                        {variant.primaryLabel}
                    </button>
                    {variant.secondaryLabel ? (
                        <button
                            type="button"
                            onClick={() => navigate(variant.secondaryHref || '/')}
                            className="px-5 py-2.5 text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg transition cursor-pointer"
                        >
                            {variant.secondaryLabel}
                        </button>
                    ) : null}
                </div>

                <p className="mt-6 text-xs text-gray-400">
                    Need help?{' '}
                    <a href="mailto:contact@adzzat.com" className="text-brand-navy hover:underline">
                        contact@adzzat.com
                    </a>
                </p>
            </div>
        </div>
    );
}

// Pull the provider name from the encoded state param without
// re-running JSON.parse + atob in the render path. Best-effort —
// returns null if the state is malformed.
function extractAttemptedProvider(search) {
    try {
        const stateParam = new URLSearchParams(search).get('state');
        if (!stateParam) return null;
        const obj = JSON.parse(atob(stateParam));
        return obj && typeof obj.provider === 'string' ? obj.provider : null;
    } catch {
        return null;
    }
}

// ─── Variant copy + icons ────────────────────────────────────────────

function IconLock({ className = '' }) {
    return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c-1.105 0-2 .895-2 2v3h4v-3c0-1.105-.895-2-2-2zM6 11V7a6 6 0 1112 0v4M5 11h14a1 1 0 011 1v9a1 1 0 01-1 1H5a1 1 0 01-1-1v-9a1 1 0 011-1z" />
        </svg>
    );
}
function IconClock({ className = '' }) {
    return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    );
}
function IconWifi({ className = '' }) {
    return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12.55a11 11 0 0114.08 0M1.42 9a16 16 0 0121.16 0M8.53 16.11a6 6 0 016.95 0M12 20h.01" />
        </svg>
    );
}
const ERROR_VARIANTS = {
    provider_conflict: {
        heading: 'Use your original sign-in method',
        icon: IconLock,
        iconBg: 'bg-amber-100',
        iconColor: 'text-amber-600',
        primaryLabel: 'Try a different method',
        primaryHref: '/?signin=1',
        secondaryLabel: 'Cancel',
        secondaryHref: '/',
    },
    rate_limited: {
        heading: 'Too many attempts',
        icon: IconClock,
        iconBg: 'bg-orange-100',
        iconColor: 'text-orange-600',
        primaryLabel: 'Try again shortly',
        primaryHref: '/',
    },
    network: {
        heading: 'Sign-in timed out',
        icon: IconWifi,
        iconBg: 'bg-gray-100',
        iconColor: 'text-gray-600',
        primaryLabel: 'Try again',
        primaryHref: '/?signin=1',
    },
    cors: {
        heading: 'Couldn\'t reach the sign-in service',
        icon: IconWifi,
        iconBg: 'bg-gray-100',
        iconColor: 'text-gray-600',
        primaryLabel: 'Try again',
        primaryHref: '/?signin=1',
        secondaryLabel: 'Return Home',
        secondaryHref: '/',
    },
    generic: {
        heading: 'We couldn\'t complete sign-in',
        icon: ExclamationTriangleIcon,
        iconBg: 'bg-red-100',
        iconColor: 'text-red-500',
        primaryLabel: 'Try again',
        primaryHref: '/?signin=1',
        secondaryLabel: 'Return Home',
        secondaryHref: '/',
    },
};
