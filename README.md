# adzzat-main-site

The Adzzat website front end (React 19 + Vite 7 + Tailwind CSS 4). This is
the complete current version, with Sumedh's design work and the merged
updates from the team.

## Run it locally

```
npm install
npm run dev        # normal dev server (needs the backend API on :8080 for data)
npm run dev:mock   # dev server with built-in sample data (no backend needed)
```

Then open http://localhost:5173.

- **Sample-data mode** (`npm run dev:mock`) fills Explore, the dashboard,
  profile, Community and the Blog with made-up data, and has a local test
  account for signing in. Its email and password are in `MOCK_LOGIN` in
  `scripts/dev-mock-api.mjs`. That account only works in local sample-data
  mode, and the sample data never ships in a production build.
- **Settings:** create an `.env` file with the `VITE_*` sign-in and analytics
  IDs (Google and LinkedIn client IDs, PostHog, Meta Pixel, community link).
  It isn't committed, matching `.gitignore`.
- **Production build:** `npm run build`.
- **Tests:** `npm test` (unit), `npm run test:e2e` (Playwright).

## Things to decide or finish before launch

- **Footer:** the site uses the redesigned footer (`src/pages/Footer/Footer.jsx`).
  Sumedh's alternative, with centred links and a "Stay in the loop" email
  sign-up, is kept in `src/pages/Footer/FooterWithSignup.jsx`. A note at the
  top of that file explains the one-line switch in `src/App.jsx`.
- **Email sign-up** (in the alternative footer) only shows a thank-you message.
  It isn't connected to a newsletter API yet.
- **Sign-in pop-up questionnaire** answers are saved in the visitor's browser
  only (localStorage `adzzat_signup_profile`), not sent to the backend yet.
- **"Connect Adzzat to your agent"** shows "access opens soon" until
  `VITE_AGENT_MCP_URL` is set.
- **Deploy workflow** (`.github/workflows/azure-static-web-apps-*.yml`) needs
  Adzzat's Azure Static Web Apps deploy key as a repository secret. Without
  it, the deploy run on each push to `main` fails harmlessly.

## Removed from this version

These aren't part of the current website:

- Two old built copies of the site (`31a2f8ca-…-api.zip` / `-app.zip`) and an
  old `build_error.txt` log.
- Unused source files:
  - `components/landing/frame.jsx` (page grid lines, since removed)
  - `components/background-pattern1.jsx`
  - `components/shadcnblocks/pattern-placeholder.jsx`
  - `components/ui/badge.jsx` and `components/ui/badge-variants.js`
  - `components/ui/button.jsx` and `components/ui/button-variants.js`
  - `components/ui/interactive-hover-button.jsx`
  - `components/ui/select.jsx`
  - `components/uitripled/native-typewriter-shadcnui.jsx`
  - `pages/Dashboard/components/DashboardSidebar.jsx`
- An unused `canHover` helper in `src/pages/Blog/blogMotion.js`.

## Checks on this version

- 729 / 729 unit tests pass.
- The production build (`vite build`) succeeds.
- Lint shows only errors that were already in the original code. None are in
  files changed for this version.
