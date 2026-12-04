import axios from 'axios';

const API_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 1;
const RETRY_DELAY_MS = 1_000;

// In dev we leave baseURL empty so requests stay same-origin and
// pass through Vite's `/api` proxy (configured in vite.config.js to
// forward to localhost:8080). Direct cross-origin calls to
// http://localhost:8080 would force a CORS preflight that the BE
// rejects unless CORS_ORIGIN is explicitly set — and forgetting that
// env var is exactly the kind of papercut that makes onboarding
// painful. The proxy makes it work out of the box.
//
// In prod, VITE_API_BASE_URL is the canonical setting (set by the
// CI/CD pipeline to the BE host). The empty fallback there is intentional —
// when FE and BE are co-hosted under one domain, axios will issue
// same-origin requests and the platform handles routing.
const baseURL = import.meta.env.VITE_API_BASE_URL || '';

export const api = axios.create({
    baseURL,
    timeout: API_TIMEOUT_MS,
    headers: { 'Accept': 'application/json, text/plain, */*' }
});

export async function withRetry(fn, retries = MAX_RETRIES) {
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            return await fn();
        } catch (err) {
            const isRetryable = !err.response && (err.code === 'ECONNABORTED' || err.code === 'ERR_NETWORK');
            if (!isRetryable || attempt === retries) throw err;
            await new Promise(r => setTimeout(r, RETRY_DELAY_MS));
        }
    }
}
