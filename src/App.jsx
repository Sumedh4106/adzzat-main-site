import { Routes, Route, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { useEffect, useRef, lazy, Suspense, Component } from 'react';
import { useAppAuth } from './context/AuthContext';
import { recordReferralClick } from './api/referral';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AdzzatSignIn from './components/auth/AdzzatSignIn';
import SignupQuestionnaire from './components/auth/SignupQuestionnaire';
import AuthCallback from './pages/AuthCallback/AuthCallback';
import { captureExceptionWithContext } from './lib/sentry';
import { useMetaPixelPageViews } from './hooks/useMetaPixelPageViews';

class ErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // Forward to Sentry (no-op in dev when VITE_SENTRY_DSN is unset) so
    // production crashes are visible without waiting for a user to report.
    // We also keep console.error for local-dev visibility.
    captureExceptionWithContext(error, { componentStack: errorInfo?.componentStack });
    console.error('[ErrorBoundary]', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 p-4">
          <h1 className="text-xl font-semibold text-gray-900">Something went wrong</h1>
          <p className="text-gray-600">Please refresh the page or try again later.</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const MAX_REFERRAL_CODE_LEN = 64;

function ReferralCapture() {
  const { code } = useParams();
  const trimmed = code ? String(code).trim().toUpperCase() : '';
  const valid = trimmed.length > 0 && trimmed.length <= MAX_REFERRAL_CODE_LEN;
  useEffect(() => {
    if (valid) localStorage.setItem('referral_code', trimmed);
  }, [valid, trimmed]);
  if (!valid) return <Navigate to="/" replace />;
  return <Navigate to={`/?ref=${encodeURIComponent(trimmed)}`} replace />;
}


const Landing = lazy(() => import('./pages/Landing/Landing'));
const Dashboard = lazy(() => import('./pages/Dashboard/Dashboard'));
const Profile = lazy(() => import('./pages/Profile/Profile'));
const Settings = lazy(() => import('./pages/Settings/Settings'));
const Navbar = lazy(() => import('./pages/Navbar/Navbar'));
const Footer = lazy(() => import('./pages/Footer/Footer'));
const Success = lazy(() => import('./pages/Success/Success'));
const CommunityWhatsapp = lazy(() => import('./pages/Community/CommunityWhatsapp'));
const ForumHome = lazy(() => import('./pages/Forum/ForumHome'));
const ThreadPage = lazy(() => import('./pages/Forum/ThreadPage'));
const ComposeThread = lazy(() => import('./pages/Forum/ComposeThread'));
const AdminAnalytics = lazy(() => import('./pages/Admin/AdminAnalytics'));
const AdminRanker = lazy(() => import('./pages/Admin/AdminRanker'));
const AdminJudge = lazy(() => import('./pages/Admin/AdminJudge'));
const AdminJobs = lazy(() => import('./pages/Admin/AdminJobs'));
const AdminCompanies = lazy(() => import('./pages/Admin/AdminCompanies'));
import { AdminAuthProvider, AdminConfirmProvider } from './components/admin';
const AdminResumeParser = lazy(() => import('./pages/Admin/AdminResumeParser'));
const AdminBlogs = lazy(() => import('./pages/Admin/AdminBlogs'));
const AdminVerifications = lazy(() => import('./pages/Admin/AdminVerifications'));
const BlogIndex = lazy(() => import('./pages/Blog/BlogIndex'));
const BlogPost = lazy(() => import('./pages/Blog/BlogPost'));
const Careers = lazy(() => import('./pages/Careers/Careers'));
// Datasets surface temporarily hidden — see route below.
// const Datasets = lazy(() => import('./pages/Datasets/Datasets'));
const AdzzatList = lazy(() => import('./pages/AdzzatList/AdzzatList'));
const Explore = lazy(() => import('./pages/Explore/Explore'));
const Companies = lazy(() => import('./pages/Companies/Companies'));
const Apply = lazy(() => import('./pages/Apply/Apply'));
const ApplyThanks = lazy(() => import('./pages/Apply/ApplyThanks'));
const JobDetails = lazy(() => import('./pages/JobDetails/JobDetails'));
const DashboardLayout = lazy(() => import('./components/layout/DashboardLayout'));

// Dashboard sub-pages
const ReferPage = lazy(() => import('./pages/Dashboard/pages/ReferPage'));
const NotificationsPage = lazy(() => import('./pages/Dashboard/pages/NotificationsPage'));
const ProfilePage = lazy(() => import('./pages/Dashboard/pages/ProfilePage'));

// Legal pages
const Privacy = lazy(() => import('./pages/Legal/Privacy'));
const Terms = lazy(() => import('./pages/Legal/Terms'));

function App() {
  const { user, isNewUser, isComplete, authModal, closeAuthModal, signup, login, isLoaded } = useAppAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const didOpenSignupForRef = useRef(false);

  // Meta Pixel PageView on client-side navigation. PostHog handles its
  // own SPA pageviews via `defaults: '2026-01-30'`; fbq does not.
  useMetaPixelPageViews();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      const trimmed = String(ref).trim().toUpperCase();
      if (trimmed.length > 0 && trimmed.length <= MAX_REFERRAL_CODE_LEN) {
        localStorage.setItem('referral_code', trimmed);
        let visitorId = localStorage.getItem('visitor_id');
        if (!visitorId) {
          visitorId = crypto.randomUUID();
          localStorage.setItem('visitor_id', visitorId);
        }
        recordReferralClick(trimmed, visitorId).catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    const ref = searchParams.get('ref');
    if (!ref || !isLoaded || user || didOpenSignupForRef.current) return;
    const trimmed = String(ref).trim().toUpperCase();
    if (trimmed.length > 0 && trimmed.length <= MAX_REFERRAL_CODE_LEN) {
      didOpenSignupForRef.current = true;
      signup();
    }
  }, [searchParams, isLoaded, user, signup]);

  // Deep-linkable sign-in: /?signin=1 opens the sign-in modal once
  // (and strips the param so a back-button doesn't re-open it).
  // AuthCallback's error screen sends users here on retry so they
  // land directly on the auth picker, not the marketing hero.
  const didOpenSignInFromQueryRef = useRef(false);
  useEffect(() => {
    if (didOpenSignInFromQueryRef.current) return;
    if (!isLoaded || user) return;
    if (searchParams.get('signin') !== '1') return;
    didOpenSignInFromQueryRef.current = true;
    login();
    const sp = new URLSearchParams(searchParams);
    sp.delete('signin');
    navigate({ pathname: window.location.pathname, search: sp.toString() ? `?${sp.toString()}` : '' }, { replace: true });
  }, [searchParams, isLoaded, user, login, navigate]);

  useEffect(() => {
    if (user && authModal) {
      closeAuthModal();
      const pendingJob = sessionStorage.getItem('pending_apply_job');
      // Generic post-auth redirect — set by any page that wants the
      // user to land on a specific route after completing signup
      // (e.g. ForumHome's "Start a thread" CTA → /community/new).
      const pendingRedirect = sessionStorage.getItem('pending_redirect');
      if (pendingJob) {
        sessionStorage.removeItem('pending_apply_job');
        navigate(`/apply/${encodeURIComponent(pendingJob)}`);
      } else if (pendingRedirect) {
        sessionStorage.removeItem('pending_redirect');
        navigate(pendingRedirect);
      } else if (isNewUser || isComplete === false) {
        navigate('/explore');
      } else {
        navigate('/home');
      }
    }
  }, [user, isNewUser, isComplete, authModal, navigate, closeAuthModal]);

  return (
    <>
      <ErrorBoundary>
        <AdminAuthProvider>
        <AdminConfirmProvider />
        <Suspense fallback={<div className="flex h-screen w-screen items-center justify-center"><div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div></div>}>
          <Routes>
            <Route
              path="/"
              element={
                <>
                  <Navbar />
                  <Landing />
                  <Footer />
                </>
              }
            />
            {/* Public blog — Navbar + Footer chrome like the Landing page.
                Index + per-post; both are crawlable marketing surfaces. */}
            <Route
              path="/blogs"
              element={<><Navbar /><BlogIndex /><Footer /></>}
            />
            <Route
              path="/blogs/:slug"
              element={<><Navbar /><BlogPost /><Footer /></>}
            />
            <Route
              path="/careers"
              element={<><Navbar /><Careers /><Footer /></>}
            />
            {/* Public datasets surface — marketing chrome like the Landing
                page; it is a crawlable page, not a dashboard tab.
                Temporarily hidden (nav/footer/landing links + sitemap
                entry commented out alongside). Re-enable by uncommenting
                this route and the lazy import above. */}
            {/* <Route
              path="/datasets"
              element={<><Navbar /><Datasets /><Footer /></>}
            /> */}
            {/* The Adzzat List — public RL envs/evals/data research
                snapshot. Marketing chrome; data is a static JSON so the
                page is crawlable with zero BE involvement. */}
            <Route
              path="/list"
              element={<><Navbar /><AdzzatList /><Footer /></>}
            />

            {/* Legal pages — public, no chrome (own back-to-home link) */}
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />

            {/* Pages with shared sidebar layout. The forum routes
                (/community*) live INSIDE this layout block so they
                feel like tab switches in the dashboard rail rather
                than full-page navigations — same treatment as
                /explore and /profile. */}
            <Route element={<DashboardLayout />}>
              <Route path="/explore" element={<Explore />} />
              {/* Companies directory — public, like Explore. */}
              <Route path="/companies" element={<Companies />} />
              <Route path="/jobs/:jobId" element={<JobDetails />} />
              <Route path="/community" element={<ForumHome />} />
              <Route path="/community/c/:categorySlug" element={<ForumHome />} />
              <Route path="/community/t/:idSlug" element={<ThreadPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/home" element={<Dashboard />} />
                <Route path="/refer" element={<ReferPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/community/new" element={<ComposeThread />} />
              </Route>
            </Route>

            {/* Redirect old /dashboard to /home */}
            <Route path="/dashboard" element={<Navigate to="/home" replace />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/onboarding" element={<Profile />} />
              <Route path="/superadmin/analytics" element={<AdminAnalytics />} />
              <Route path="/superadmin/ranker" element={<AdminRanker />} />
              <Route path="/superadmin/judge" element={<AdminJudge />} />
              <Route path="/superadmin/jobs" element={<AdminJobs />} />
              <Route path="/superadmin/companies" element={<AdminCompanies />} />
              <Route path="/admin/companies" element={<AdminCompanies />} />
              <Route path="/admin/jobs" element={<AdminJobs />} />
              <Route path="/superadmin/resume-parser" element={<AdminResumeParser />} />
              <Route path="/superadmin/blogs" element={<AdminBlogs />} />
              <Route path="/superadmin/verifications" element={<AdminVerifications />} />
              <Route path="/success" element={<Success />} />
              <Route path="/apply/:jobId" element={<Apply />} />
              <Route path="/apply/:jobId/thanks" element={<ApplyThanks />} />
            </Route>
            <Route path="/auth/callback" element={<AuthCallback />} />
            {/* Forum routes live inside the DashboardLayout block above
                so the sidebar persists across navigation. The only
                /community/* route NOT in the dashboard layout is the
                WhatsApp join flow, which is its own focused dialog
                surface and intentionally chrome-less. */}
            <Route path="/community/whatsapp" element={<CommunityWhatsapp />} />
            <Route path="/r/:code" element={<ReferralCapture />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </AdminAuthProvider>
      </ErrorBoundary>

      {authModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/60 backdrop-blur-md p-4"
          onClick={closeAuthModal}
        >
          {/* Two cards: "About you" questionnaire on the left, sign-in on the
              right (lg+). Below lg they stack with sign-in first, and the
              whole modal scrolls if it is taller than the screen. */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-in-up w-full max-w-[480px] lg:max-w-[1080px] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain no-scrollbar rounded-4xl grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_480px] gap-4 lg:gap-5 lg:items-stretch"
          >
            <div className="lg:order-2">
              {authModal === 'signIn' ? (
                <AdzzatSignIn />
              ) : (
                <AdzzatSignIn initialMode="signUp" />
              )}
            </div>
            <div className="lg:order-1">
              <SignupQuestionnaire />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
