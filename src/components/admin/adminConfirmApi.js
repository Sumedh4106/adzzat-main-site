/**
 * adminConfirm — promise-based replacement for `window.confirm(...)`.
 * The dialog itself is <AdminConfirmProvider /> (AdminConfirm.jsx); it
 * registers here while mounted. Kept apart from the component so fast
 * refresh can hot-swap the dialog.
 *
 * Usage:
 *   import { adminConfirm } from '@/components/admin';
 *   if (!(await adminConfirm({ title: 'Delete?', tone: 'danger' }))) return;
 */

let resolver = null;
let dialog = null;

export function adminConfirm(props) {
    return new Promise((resolve) => {
        if (!dialog) {
            // Fallback to native confirm if provider isn't mounted.
            resolve(window.confirm(`${props.title || ''}\n\n${props.message || ''}`));
            return;
        }
        resolver = resolve;
        dialog.open(props);
    });
}

/** The provider registers `{ open(props) }` while mounted; returns the unregister function. */
export function registerAdminConfirm(handlers) {
    dialog = handlers;
    return () => {
        dialog = null;
    };
}

/** The provider reports the user's answer when the dialog closes. */
export function settleAdminConfirm(result) {
    if (resolver) resolver(result);
    resolver = null;
}
