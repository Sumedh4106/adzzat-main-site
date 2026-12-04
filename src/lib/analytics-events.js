/**
 * Frozen catalogue of every analytics event Adzzat captures. Keeping the
 * names in one place prevents typos that would corrupt funnels (PostHog
 * treats "signup_completed" and "signup_complete" as different events).
 *
 * Naming convention:
 *   - snake_case
 *   - past tense for actions ("signed_up" not "signs_up")
 *   - object_verb shape where possible ("job_card_clicked" not "click_job_card")
 *
 * If you need to rename an event after launch, prefer ADD-then-deprecate
 * (emit both for ~30 days, then drop the old one) rather than rename in
 * place — historical funnels survive that way.
 */
export const EVENTS = Object.freeze({
    // Anonymous → signup funnel
    LANDING_VIEWED: 'landing_viewed',
    LANDING_CTA_CLICKED: 'landing_cta_clicked',
    SIGNUP_STARTED: 'signup_started',
    SIGNUP_COMPLETED: 'signup_completed',
    LOGIN_COMPLETED: 'login_completed',
    // LOGIN_FAILED fires when an OAuth callback or password login
    // hits a 4xx/5xx/network error. Properties: provider,
    // error_kind (provider_conflict|rate_limited|network|cors|generic),
    // status. Used to alarm on cross-provider conflict spikes
    // (potential brand confusion or attempted account takeover).
    LOGIN_FAILED: 'login_failed',
    LOGGED_OUT: 'logged_out',

    // Onboarding funnel
    RESUME_UPLOAD_STARTED: 'resume_upload_started',
    RESUME_UPLOADED: 'resume_uploaded',
    RESUME_PARSE_COMPLETED: 'resume_parse_completed',
    PROFILE_FIELD_UPDATED: 'profile_field_updated',
    // Work-auth profile lifecycle. WORK_AUTH_PROFILE_LOADED fires on
    // every Apply mount so we can measure how often we hit condensed
    // mode vs full form. WORK_AUTH_PROFILE_EDITED fires from the
    // Profile-page modal save path.
    WORK_AUTH_PROFILE_LOADED: 'work_auth_profile_loaded',
    WORK_AUTH_PROFILE_EDITED: 'work_auth_profile_edited',
    ONBOARDING_COMPLETED: 'onboarding_completed',

    // Discovery funnel
    EXPLORE_PAGE_VIEWED: 'explore_page_viewed',
    JOB_FILTER_APPLIED: 'job_filter_applied',
    JOB_SEARCH_SUBMITTED: 'job_search_submitted',
    JOB_CARD_VIEWED: 'job_card_viewed',
    JOB_CARD_CLICKED: 'job_card_clicked',
    JOB_DETAIL_VIEWED: 'job_detail_viewed',
    JOB_SAVED: 'job_saved',
    JOB_UNSAVED: 'job_unsaved',
    // Datasets surface. DATASETS_PAGE_VIEWED measures how much of the
    // landing traffic the "plus datasets" positioning actually pulls;
    // DATASETS_REQUEST_CLICKED is the only conversion on that page until
    // a browsable catalogue exists.
    DATASETS_PAGE_VIEWED: 'datasets_page_viewed',
    DATASETS_REQUEST_CLICKED: 'datasets_request_clicked',

    // Eshller's List (/list) — the public RL-environments/evals/data
    // research snapshot. OUTBOUND_CLICKED carries {tab, kind, name} so we
    // can see which providers/assets readers actually chase down;
    // PROVIDER_CTA_CLICKED is the supplier-intake conversion.
    LIST_PAGE_VIEWED: 'list_page_viewed',
    LIST_TAB_CHANGED: 'list_tab_changed',
    LIST_OUTBOUND_CLICKED: 'list_outbound_clicked',
    LIST_PROVIDER_CTA_CLICKED: 'list_provider_cta_clicked',
    // "Can't find it?" custom sourcing and provider claim flows.
    LIST_CUSTOM_REQUEST_CLICKED: 'list_custom_request_clicked',
    LIST_CLAIM_CLICKED: 'list_claim_clicked',

    // Apply funnel — the conversion machine; invest in this taxonomy
    APPLY_STARTED: 'apply_started',
    APPLY_STEP_VIEWED: 'apply_step_viewed',
    APPLY_STEP_COMPLETED: 'apply_step_completed',
    APPLY_STEP_VALIDATION_FAILED: 'apply_step_validation_failed',
    APPLY_SUBMITTED: 'apply_submitted',
    APPLY_REDIRECTED_EXTERNAL: 'apply_redirected_external',
    APPLY_ABANDONED: 'apply_abandoned',

    // Engagement & retention
    DASHBOARD_VIEWED: 'dashboard_viewed',
    APPLICATIONS_LIST_VIEWED: 'applications_list_viewed',
    REFERRAL_LINK_COPIED: 'referral_link_copied',
    REFERRAL_SHARED: 'referral_shared',
});

/**
 * Apply-flow steps — frozen so the same numeric index is recorded
 * across every event that references the step. Reordering this list
 * after launch corrupts the funnel.
 */
export const APPLY_STEPS = Object.freeze({
    RESUME: { name: 'resume', index: 1 },
    ROLE_FIT: { name: 'role_fit', index: 2 },
    AVAILABILITY: { name: 'availability', index: 3 },
    WORK_AUTH: { name: 'work_auth', index: 4 },
});
