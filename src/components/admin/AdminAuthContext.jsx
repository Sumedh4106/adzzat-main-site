import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { readAdminKey, writeAdminKey, clearAdminKey, isUnauthorized } from '../../lib/admin';
import { AdminAuthCtx } from './useAdminAuth';

/**
 * AdminAuthContext — single source of truth for the admin-key session.
 * Replaces the per-page `sessionStorage.getItem('jobs_admin_key' / 'ranker_admin_key' / 'adminKey')`
 * dance that forced admins to log in 3 times across pages.
 *
 * Mount <AdminAuthProvider> once near the app root (or wrap the admin
 * route subtree). Any admin component then calls `useAdminAuth()` to
 * read the current key, sign in, sign out, or react to a 401
 * (`useAdminAuth` lives in useAdminAuth.js).
 */

export function AdminAuthProvider({ children }) {
    const [adminKey, setAdminKey] = useState(() => readAdminKey());

    // Keep tabs in sync — one tab signs in, others pick it up.
    useEffect(() => {
        const onStorage = () => setAdminKey(readAdminKey());
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    const setKey = useCallback((key) => {
        writeAdminKey(key);
        setAdminKey(key || '');
    }, []);

    const signOut = useCallback(() => {
        clearAdminKey();
        setAdminKey('');
    }, []);

    /**
     * handleApiError — wrap around any catch block. If the error is a
     * 401/403 we automatically clear the session so the AdminAuthGate
     * shows on next render. Returns the original error so callers can
     * still toast / log it.
     */
    const handleApiError = useCallback((err) => {
        if (isUnauthorized(err)) {
            clearAdminKey();
            setAdminKey('');
        }
        return err;
    }, []);

    const value = useMemo(
        () => ({ adminKey, isAuthenticated: !!adminKey, setKey, signOut, handleApiError }),
        [adminKey, setKey, signOut, handleApiError],
    );

    return <AdminAuthCtx.Provider value={value}>{children}</AdminAuthCtx.Provider>;
}
