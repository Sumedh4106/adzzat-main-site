<wizard-report>
# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into the Adzzat Aggregator frontend. PostHog is initialized in `src/main.jsx` using environment variables, and the app is wrapped with `PostHogProvider` and `PostHogErrorBoundary` for automatic error capture and React context access. User identification is performed on every login and sign-up path (email OTP, password, Google OAuth, LinkedIn OAuth), and `posthog.reset()` is called on logout. Eleven business-critical events are tracked across 7 files covering the full user journey: sign-up/login, the job application funnel, referral sharing, profile completion, and job engagement.

| Event | Description | File |
|---|---|---|
| `user_signed_up` | New user account created via email OTP or OAuth | `src/context/AuthContext.jsx`, `src/pages/AuthCallback/AuthCallback.jsx` |
| `user_logged_in` | Existing user logs in via email OTP, password, or OAuth | `src/context/AuthContext.jsx`, `src/pages/AuthCallback/AuthCallback.jsx` |
| `user_logged_out` | User logs out; PostHog identity reset | `src/context/AuthContext.jsx` |
| `job_details_viewed` | User opens job details sheet in Explore (top of apply funnel) | `src/pages/Explore/Explore.jsx` |
| `job_saved` | User saves a job to their saved jobs list | `src/pages/Explore/Explore.jsx` |
| `apply_step_completed` | User advances a step in the job application flow | `src/pages/Apply/Apply.jsx` |
| `onboarding_completed` | First-time user completes onboarding embedded in the apply flow | `src/pages/Apply/Apply.jsx` |
| `job_application_submitted` | User successfully submits a job application | `src/pages/Apply/Apply.jsx` |
| `referral_link_copied` | User copies their referral link to clipboard | `src/pages/Dashboard/tabs/ReferTab.jsx` |
| `resume_uploaded` | User uploads a new resume from the dashboard | `src/pages/Dashboard/modals/UploadResumeModal.jsx` |
| `skills_updated` | User saves changes to their skills list | `src/pages/Dashboard/modals/EditSkillsModal.jsx` |

## Next steps

We've built some insights and a dashboard for you to keep an eye on user behavior, based on the events we just instrumented:

- **Dashboard — Analytics basics**: https://eu.posthog.com/project/170847/dashboard/656312
- **Job Application Funnel** (job_details_viewed → apply_step_completed → job_application_submitted): https://eu.posthog.com/project/170847/insights/OyY3mWvD
- **User Sign-ups vs Logins** (daily trend): https://eu.posthog.com/project/170847/insights/iNLTaBGQ
- **Job Engagement: Views, Saves & Applications** (weekly trend): https://eu.posthog.com/project/170847/insights/oS17AFkq
- **Referral Link Copies** (weekly bar chart): https://eu.posthog.com/project/170847/insights/lwlkl0Ti
- **Profile Completion Actions** (resume uploads, skills updates, onboarding): https://eu.posthog.com/project/170847/insights/PHFInnEg

### Agent skill

We've left an agent skill folder in your project at `.claude/skills/integration-react-react-router-7-declarative/`. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.

</wizard-report>
