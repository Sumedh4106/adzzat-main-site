import { api, withRetry } from './client';

let onUnauthorized = null;
export function setUnauthorizedHandler(handler) {
    onUnauthorized = handler;
}

api.interceptors.response.use(
    (res) => res,
    (err) => {
        const status = err.response?.status;
        // Admin endpoints authenticate via a per-request X-Admin-Key header,
        // not via the user JWT. A 401/403 from /api/v1/admin/* just means the
        // passcode is wrong — routing it through the global logout kicks the
        // user out of the whole app instead of letting AdminJobs show
        // "Invalid Passcode". Skip the handler for admin routes.
        const url = err.config?.url || '';
        const isAdminRoute = url.includes('/api/v1/admin/');
        if ((status === 401 || status === 403) && !isAdminRoute && typeof onUnauthorized === 'function') {
            onUnauthorized(err);
        }
        return Promise.reject(err);
    }
);
/**
 * Exchanges a Google OAuth authorization code for a Google access token
 * via the backend. Previously the FE did this inline using
 * VITE_GOOGLE_CLIENT_SECRET — but that secret is extractable from any
 * deployed bundle, so we moved the exchange to BE alongside LinkedIn.
 * @param {string} code – Authorization code from the Google redirect
 * @param {string} redirectUri – Must match the redirect_uri used in /authorize
 * @returns {{ access_token: string, expires_in?: number }}
 */
export async function exchangeGoogleCode(code, redirectUri) {
    return withRetry(async () => {
        const res = await api.post('/api/v1/auth/oauth/google/exchange', { code, redirect_uri: redirectUri }, {
            headers: { 'Content-Type': 'application/json' }
        });
        return res.data;
    });
}

/**
 * Exchanges a LinkedIn OAuth code for a LinkedIn access token via backend (LinkedIn token endpoint blocks CORS).
 * Frontend then uses the token to fetch profile and call checkUser, same flow as Google.
 * @param {string} code – Authorization code from LinkedIn redirect
 * @param {string} redirectUri – Must match the redirect_uri used in the authorization request
 * @returns {{ access_token, expires_in }}
 */
export async function exchangeLinkedInCode(code, redirectUri) {
    return withRetry(async () => {
        const res = await api.post('/api/v1/auth/oauth/linkedin/exchange', { code, redirect_uri: redirectUri }, {
            headers: { 'Content-Type': 'application/json' }
        });
        return res.data;
    });
}

/**
 * Fetches LinkedIn userinfo via backend (LinkedIn userinfo endpoint blocks CORS in the browser).
 * @param {string} accessToken – LinkedIn access token from exchangeLinkedInCode
 * @returns {{ sub, email, name, picture?, ... }} – LinkedIn userinfo object
 */
export async function getLinkedInUserinfo(accessToken) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/auth/oauth/linkedin/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        return res.data;
    });
}

/**
 * Calls the backend to check whether the signed-in user is new or existing.
 * @param {string} token – JWT (api_token from checkUser or refresh)
 * @param {string} referred_by – Optional referral code
 * @param {object} userProfile – Optional { email, name, id, provider } for OAuth user
 * @returns {{ isExisting: boolean }}
 */
export async function checkUser(token, referred_by = null, userProfile = null) {
    return withRetry(async () => {
        const payload = {};
        if (referred_by) payload.referred_by = referred_by;
        if (userProfile) {
            payload.email = userProfile.email;
            payload.name = userProfile.name;
            payload.provider_id = userProfile.id;
            payload.provider = userProfile.provider;
        }
        const res = await api.post('/api/v1/user/check', payload, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            }
        });

        return {
            isExisting: res.data.isExisting,
            api_token: res.data.token || res.data.api_token,
            expires_at: res.data.expires_at ?? null
        };
    });
}

/**
 * Refreshes the current JWT. Call when token is about to expire or expired (backend accepts valid tokens only).
 * @param {string} token – current Bearer token
 * @param {{ remember_me?: boolean }} options – optional; remember_me for longer-lived token
 * @returns {{ token: string, expires_at: number }}
 */
export async function refreshToken(token, options = {}) {
    const res = await api.post('/api/v1/auth/refresh', { remember_me: !!options.remember_me }, {
        headers: { Authorization: `Bearer ${token}` }
    });
    return { token: res.data.token, expires_at: res.data.expires_at };
}

/**
 * Sign in with email and password.
 * @param {{ email: string, password: string, remember_me?: boolean }} payload
 * @returns {{ token: string, expires_at: number }}
 */
export async function login(payload) {
    const res = await api.post('/api/v1/auth/login', {
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        remember_me: !!payload.remember_me
    });
    return { token: res.data.token, expires_at: res.data.expires_at };
}

/**
 * Sends a 6-digit OTP to the given email for first-time sign-up verification.
 * @param {string} email
 * @returns {{ status: string }}
 */
export async function sendOtp(email) {
    const res = await api.post('/api/v1/auth/email/send-otp', { email: email.trim().toLowerCase() });
    return res.data;
}

/**
 * Sends a password-reset code to the given email (existing password accounts only).
 * @param {string} email
 * @returns {{ status: string }}
 */
export async function forgotPassword(email) {
    const res = await api.post('/api/v1/auth/forgot-password', { email: email.trim().toLowerCase() });
    return res.data;
}

/**
 * Resets password using the code sent to email.
 * @param {{ email: string, otp: string, new_password: string }}
 * @returns {{ status: string }}
 */
export async function resetPassword(payload) {
    const res = await api.post('/api/v1/auth/reset-password', {
        email: payload.email.trim().toLowerCase(),
        otp: payload.otp.trim(),
        new_password: payload.new_password
    });
    return res.data;
}

/**
 * Verifies OTP and creates account with password (sign-up only; existing accounts must use login).
 * @param {{ email: string, otp: string, password: string, display_name?: string, referred_by?: string, remember_me?: boolean }} payload
 * @returns {{ isExisting: boolean, api_token: string, token: string, expires_at: number }}
 */
export async function verifyOtp(payload) {
    const res = await api.post('/api/v1/auth/email/verify-otp', {
        email: payload.email.trim().toLowerCase(),
        otp: payload.otp.trim(),
        password: payload.password || undefined,
        display_name: payload.display_name?.trim() || undefined,
        referred_by: payload.referred_by?.trim() || undefined,
        remember_me: !!payload.remember_me
    });
    return {
        isExisting: res.data.isExisting,
        api_token: res.data.api_token || res.data.token,
        token: res.data.token || res.data.api_token,
        expires_at: res.data.expires_at
    };
}

/**
 * Backend health check – useful for connectivity verification.
 * @returns {{ status: string }}
 */
export async function healthCheck() {
    const res = await api.get('/health');
    return res.data;
}

/**
 * Fetches the current user's resume file as a blob (authenticated).
 * Use for viewing/download; resume URL in profile is no longer publicly accessible.
 */
export async function getResumeFile(token) {
    const res = await api.get('/api/v1/user/resume', {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
    });
    return res.data;
}

export async function uploadResume(token, file) {
    const formData = new FormData();
    formData.append('resume', file);
    return withRetry(async () => {
        const res = await api.post('/api/v1/user/resume', formData, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'multipart/form-data'
            },
        });
        return res.data;
    });
}

/**
 * Fetches parsed/extracted resume data for the current user.
 * Returns { parsed: { name, email, phone, skills, urls, ... } } or { parsed: null }.
 */
export async function getResumeParsed(token) {
    const res = await api.get('/api/v1/user/resume/parsed', {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

/**
 * Updates the user's profile with education and experience arrays.
 */
export async function updateProfile(token, profileData) {
    return withRetry(async () => {
        const res = await api.post('/api/v1/user/profile', profileData, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data;
    });
}

export async function getProfile(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/profile', {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data;
    });
}

/**
 * Fetches the user's persisted work-authorisation profile (stable
 * fields like DOB / address). Returns `{profile, updatedAt}` where
 * `profile` is null on first-time users — callers should branch on
 * that to choose between the full Apply work-auth form and the
 * condensed review-and-sign step.
 *
 * @param {string} token
 * @returns {Promise<{ profile: object|null, updatedAt: string|null }>}
 */
export async function getWorkAuthProfile(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/work-auth', {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data;
    });
}

/**
 * Fetches the user's persisted availability profile (hours per week,
 * timezone, weekly schedule). Same first-time-vs-returning shape as
 * getWorkAuthProfile.
 *
 * @param {string} token
 * @returns {Promise<{ profile: object|null, updatedAt: string|null }>}
 */
export async function getAvailabilityProfile(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/availability', {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data;
    });
}

/**
 * Saves the user's persisted availability profile.
 *
 * @param {string} token
 * @param {object} profile  {hoursPerWeek, timezone, startAvailability, weeklySchedule?}
 */
export async function updateAvailabilityProfile(token, profile) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/availability', profile, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

/**
 * Saves the user's persisted work-authorisation profile. The BE
 * validator rejects per-application signature fields. Legal
 * acknowledgments (legalAuthConfirmed, agreeToRemain) DO belong on
 * the profile and must be true.
 *
 * @param {string} token
 * @param {object} profile  {dob, country, state, city, postalCode, workFromDifferentCountry, workFromCountry?}
 */
export async function updateWorkAuthProfile(token, profile) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/work-auth', profile, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

/**
 * Fetches referral stats for the logged in user
 * @param {string} token 
 * @returns {{ referralCode: string, count: number }}
 */
export async function getReferralStats(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/referrals', {
            headers: { Authorization: `Bearer ${token}` }
        });
        return res.data;
    });
}

/**
 * Fetches the list of referred users
 * @param {string} token 
 * @returns {Array<{name: string, joinedAt: string, status: string}>}
 */
export async function getReferredUsersList(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/referrals/list', {
            headers: { Authorization: `Bearer ${token}` }
        });
        return res.data;
    });
}

/**
 * Fetches the referral leaderboard (confirmed joins). Used in Dashboard refer section.
 * @param {string} token
 * @param {{ limit?: number }} [opts] optional limit (default 20, max 100)
 * @returns {{ entries: Array<{ rank: number, name: string, confirmCount: number }>, myRank?: number, myConfirmCount: number }}
 */
export async function getReferralLeaderboard(token, opts = {}) {
    return withRetry(async () => {
        const params = opts.limit != null ? { limit: opts.limit } : {};
        const res = await api.get('/api/v1/user/referrals/leaderboard', {
            headers: { Authorization: `Bearer ${token}` },
            params
        });
        return res.data;
    });
}

/**
 * Fetches notifications
 * @param {string} token 
 */
export async function getNotifications(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/notifications?limit=20&offset=0', {
            headers: { Authorization: `Bearer ${token}` }
        });
        return Array.isArray(res.data) ? res.data : [];
    });
}

export async function markNotificationsRead(token) {
    return withRetry(async () => {
        const res = await api.patch('/api/v1/user/notifications/read', {}, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return res.data;
    });
}

/**
 * Permanently deletes the current user's account and all associated data.
 * @param {string} token
 */
export async function deleteAccount(token) {
    const res = await api.post('/api/v1/user/account/delete', {}, {
        headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
}

/**
 * Updates basic profile fields (name, designation, phone, linkedin, github) without wiping education/experience lists.
 * @param {string} token 
 * @param {object} profileData 
 * @param {object} currentProfile - The existing full profile object from getProfile() to preserve arrays
 */
export async function updateBasicProfile(token, profileData, currentProfile) {
    return withRetry(async () => {
        const displayName = (profileData.displayName != null && String(profileData.displayName).trim() !== '')
            ? String(profileData.displayName).trim()
            : (currentProfile?.displayName != null ? String(currentProfile.displayName) : '');
        const noLinkedin = !!profileData.noLinkedin;
        const linkedinUrlRaw = noLinkedin ? '' : (profileData.linkedinUrl != null ? String(profileData.linkedinUrl) : '').trim();
        const linkedinUrl = linkedinUrlRaw || (noLinkedin ? '' : (currentProfile?.linkedinUrl != null ? String(currentProfile.linkedinUrl) : '')) || '';
        const githubUrl = (profileData.githubUrl != null ? String(profileData.githubUrl) : '').trim();

        const phoneRaw = (profileData.phoneNumber != null ? String(profileData.phoneNumber) : '').trim();
        const phoneNumber = phoneRaw || (currentProfile?.phoneNumber != null ? String(currentProfile.phoneNumber) : '') || '';

        const payload = {
            educationList: currentProfile?.educationList || [],
            experienceList: currentProfile?.experienceList || [],
            skills: currentProfile?.skills ?? [],
            referredBy: currentProfile?.referredBy ?? '',
            designation: (profileData.designation != null ? String(profileData.designation) : '') || '',
            phoneNumber,
            linkedinUrl,
            noLinkedin,
            githubUrl,
            displayName
        };

        const res = await api.post('/api/v1/user/profile', payload, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            }
        });
        return res.data;
    });
}

/**
 * Saves partial onboarding state to the backend
 * @param {string} token 
 * @param {object} payload - Contains onboardingStatus, educationList, experienceList, skills, designation
 */
export async function syncOnboarding(token, payload) {
    return withRetry(async () => {
        const res = await api.post('/api/v1/user/onboarding/sync', payload, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data;
    });
}

/**
 * Updates the user's WhatsApp consent preference.
 * @param {string} token
 * @param {boolean} consent
 * @returns {object}
 */
export async function markTourSeen(token) {
    return withRetry(async () => {
        const res = await api.patch('/api/v1/user/tour-seen', {}, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data;
    });
}

/**
 * Persist the current user's languages list.
 * @param {string} token
 * @param {Array<{name: string, proficiency: string}>} languages
 */
export async function saveLanguages(token, languages) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/languages', { languages: languages || [] }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

/**
 * saveSkills — persists ONLY the skills list via the field-level endpoint,
 * so a skills edit is never blocked by unrelated profile validation (phone,
 * LinkedIn, ...). Mirrors saveLanguages / savePreferences.
 * @param {string} token
 * @param {string[]} skills
 */
export async function saveSkills(token, skills) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/skills', { skills: skills || [] }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

/**
 * Persist the current user's certifications list.
 * @param {string} token
 * @param {Array<{name:string,issuer:string,issueDate?:string,expiryDate?:string,credentialUrl?:string}>} certifications
 */
export async function saveCertifications(token, certifications) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/certifications', { certifications: certifications || [] }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

/**
 * Persist the current user's job-search preferences.
 * @param {string} token
 * @param {{jobTypes:string[], remotePref?:string, minSalary?:number, currency?:string, willingToRelocate?:boolean, hoursPerWeek?:number}} preferences
 */
export async function savePreferences(token, preferences) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/preferences', { preferences: preferences || {} }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

/**
 * Persist the current user's projects list.
 * @param {string} token
 * @param {Array<{name:string, description?:string, url?:string, skills?:string[]}>} projects
 */
export async function saveProjects(token, projects) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/projects', { projects: projects || [] }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

/**
 * Persist the current user's canonical location.
 * @param {string} token
 * @param {{country?:string, state?:string, city?:string, postalCode?:string, timezone?:string}} location
 */
export async function saveLocation(token, location) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/location', { location: location || {} }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

/**
 * Persist the current user's publications list.
 * @param {string} token
 * @param {Array<{title:string, venue?:string, date?:string, url?:string}>} publications
 */
export async function savePublications(token, publications) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/publications', { publications: publications || [] }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        return res.data;
    });
}

export async function updateWhatsappConsent(token, consent) {
    return withRetry(async () => {
        const res = await api.put('/api/v1/user/whatsapp-consent', { whatsappConsent: consent }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            }
        });
        return res.data;
    });
}

/**
 * Checks whether the user's profile is complete and lists any missing fields.
 * @param {string} token
 * @returns {{ complete: boolean, missingFields: string[] }}
 */
export async function checkProfileCompleteness(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/profile/completeness', {
            headers: { Authorization: `Bearer ${token}` },
        });
        return { complete: !!res.data.complete, missingFields: res.data.missingFields ?? [] };
    });
}

/**
 * Saves a job by ID (adds to user's saved jobs list).
 * @param {string} token
 * @param {number|string} jobId
 * @returns {{ status: string }}
 */
export async function saveJob(token, jobId) {
    return withRetry(async () => {
        const res = await api.post(`/api/v1/user/saved-jobs/${jobId}`, {}, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data;
    });
}

/**
 * Unsaves a job by ID (removes from user's saved jobs list).
 * @param {string} token
 * @param {number|string} jobId
 * @returns {{ status: string }}
 */
export async function unsaveJob(token, jobId) {
    return withRetry(async () => {
        const res = await api.delete(`/api/v1/user/saved-jobs/${jobId}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data;
    });
}

/**
 * Fetches the full list of saved jobs (complete job objects).
 * @param {string} token
 * @returns {Array<object>}
 */
export async function getSavedJobs(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/saved-jobs', {
            headers: { Authorization: `Bearer ${token}` },
        });
        return Array.isArray(res.data) ? res.data : [];
    });
}

/**
 * Fetches only the IDs of saved jobs.
 * @param {string} token
 * @returns {Array<number>}
 */
export async function getSavedJobIDs(token) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/user/saved-jobs/ids', {
            headers: { Authorization: `Bearer ${token}` },
        });
        return Array.isArray(res.data) ? res.data : [];
    });
}
