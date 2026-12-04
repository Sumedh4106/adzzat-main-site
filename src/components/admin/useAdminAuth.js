import { createContext, useContext } from 'react';

/** The admin-key session, provided by <AdminAuthProvider> (AdminAuthContext.jsx). */
export const AdminAuthCtx = createContext(null);

export function useAdminAuth() {
    const ctx = useContext(AdminAuthCtx);
    if (!ctx) {
        throw new Error('useAdminAuth must be called inside <AdminAuthProvider>');
    }
    return ctx;
}
