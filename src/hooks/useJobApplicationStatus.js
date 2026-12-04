import { useEffect, useState } from 'react';
import { getApplication } from '../api/applications';
import { useAppAuth } from '../context/AuthContext';
import { addAppliedId, loadAppliedIds } from '../utils/appliedIds';

/**
 * useJobApplicationStatus — auth-aware hook for "has the current user
 * applied to this job?". Single source of truth used by the Explore
 * side panel and the standalone /jobs/:id page.
 *
 * Adzzat owns 4 application steps (Resume → Role-fit → Availability →
 * Work authorization) for EVERY job — both internal and external. The
 * external redirect happens AFTER step 4, so the hook tracks progress
 * the same way regardless of `isInternal`. The argument is kept for
 * call-site clarity but is not used to gate the network call.
 *
 * Returns { status, progressCompleted, hasApplied, isLoading }.
 *
 * @param {string|number|null|undefined} jobId
 * @param {{ isInternal?: boolean }} [_options] — currently ignored; see above
 */
// eslint-disable-next-line no-unused-vars
export function useJobApplicationStatus(jobId, _options = {}) {
    const { user, getToken } = useAppAuth();
    const [state, setState] = useState(() => seedFromCache(jobId));

    useEffect(() => {
        // Reset state when jobId changes so a stale "applied" flag from
        // job A doesn't bleed into job B.
        setState(seedFromCache(jobId));
        if (!jobId || !user) return;

        let cancelled = false;
        setState((prev) => ({ ...prev, isLoading: true }));
        (async () => {
            const token = await getToken().catch(() => null);
            if (!token) {
                if (!cancelled) setState((prev) => ({ ...prev, isLoading: false }));
                return;
            }
            try {
                const app = await getApplication(token, jobId);
                if (cancelled) return;
                if (app && app.id) {
                    addAppliedId(jobId);
                    setState({
                        status: humanStatus(app.status),
                        progressCompleted: 4,
                        hasApplied: true,
                        isLoading: false,
                    });
                } else {
                    setState((prev) => ({ ...prev, isLoading: false }));
                }
            } catch {
                // 404 / network errors mean "not applied yet" — keep
                // the seeded state but clear the loading flag so the
                // UI can stop showing a spinner.
                if (!cancelled) setState((prev) => ({ ...prev, isLoading: false }));
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [jobId, user, getToken]);

    return state;
}

function seedFromCache(jobId) {
    if (!jobId) {
        return { status: 'Not started', progressCompleted: 0, hasApplied: false, isLoading: false };
    }
    const applied = loadAppliedIds().has(String(jobId));
    return {
        status: applied ? 'Applied' : 'Not started',
        progressCompleted: applied ? 4 : 0,
        hasApplied: applied,
        isLoading: false,
    };
}

function humanStatus(s) {
    if (!s) return 'Applied';
    return String(s)
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}
