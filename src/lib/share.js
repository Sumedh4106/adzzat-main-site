// Build the clean `<frontend-origin>/jobs/:id` URL users copy to share.
// Defaults to window.location.origin so the URL matches whatever domain
// the user is on (staging, prod, custom domain — all handled automatically).
//
// OG crawler previews (LinkedIn / WhatsApp / Slack) for this URL will be
// generic until a Linked Backend is configured on Azure Static Web Apps
// to proxy /share/* to the Aggregator-BE /share/jobs/:id endpoint. That's
// a later enhancement; v1 prioritizes a clean shareable URL over rich
// social previews.
export function buildShareUrl(jobId, baseUrl) {
    const explicitBase = typeof baseUrl === 'string' ? baseUrl : null;
    const windowBase = typeof window !== 'undefined' ? window.location?.origin : '';
    const base = (explicitBase ?? windowBase ?? '').replace(/\/+$/, '');
    return `${base}/jobs/${encodeURIComponent(String(jobId))}`;
}

// Copy `text` to the clipboard. Prefer the modern async API (secure-context
// only — HTTPS and localhost both qualify). Falls back to a hidden textarea
// + document.execCommand('copy') for older browsers and non-secure contexts.
// Returns true on success, false on failure — caller surfaces a toast.
export async function copyToClipboard(text) {
    if (!text) return false;
    try {
        if (navigator?.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Fall through to the legacy path below.
    }
    return copyViaLegacyExecCommand(text);
}

function copyViaLegacyExecCommand(text) {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch {
        ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
}
