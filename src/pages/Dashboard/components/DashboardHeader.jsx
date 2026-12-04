import { useNavigate, useLocation } from 'react-router';
import { useTour } from '../../../context/TourContext';
import { BellIcon } from '@heroicons/react/24/outline';
import GlobalSearch from './GlobalSearch';

/* Per-route title + subtitle shown in the topbar (platform revamp). */
const TITLES = {
  '/home': ['Dashboard', 'Your matches, applications, and profile at a glance'],
  '/profile': ['Profile', 'Your skills, experience, and resume — the inputs behind every match'],
  '/refer': ['Referrals', 'Invite experts to Adzzat and track their progress'],
  '/notifications': ['Alerts', 'Updates on your applications and matches'],
  '/settings': ['Settings', 'Manage your account, preferences, and privacy'],
};

export default function DashboardHeader({ unreadCount, onNotificationsClick }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { startTour } = useTour();

  const [title, subtitle] = TITLES[location.pathname] || TITLES['/home'];

  return (
    <header className="h-16 md:h-[68px] border-b border-line px-4 md:px-7 flex items-center gap-4 bg-white sticky top-0 z-10 shrink-0">
      {/* Mobile logo */}
      <div className="md:hidden flex items-center cursor-pointer" onClick={() => navigate('/')}>
        <img src="/adzzat-logo-full.png" alt="Adzzat" className="h-7 object-contain" />
      </div>

      {/* Title block (desktop) */}
      <div className="hidden md:block min-w-0 shrink-0">
        <h1 className="font-display text-xl font-semibold text-ink leading-tight truncate">{title}</h1>
        <p className="text-xs text-text-3 truncate">{subtitle}</p>
      </div>

      <div className="flex-1" />

      {/* Federated live search (roles + discussions) */}
      <GlobalSearch />

      <button
        onClick={startTour}
        title="Take the tour"
        aria-label="Take the tour"
        data-tour="tour-trigger"
        className="inline-flex items-center gap-2 h-10 px-3 md:px-4 rounded-xl border border-brand-navy/20 bg-white text-brand-navy hover:bg-brand-navy/5 transition cursor-pointer text-sm font-semibold"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a6.01 6.01 0 0 0 1.5-.189m-1.5.189a6.01 6.01 0 0 1-1.5-.189m3.75 7.478a12.06 12.06 0 0 1-4.5 0m3.75 2.383a14.406 14.406 0 0 1-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 1 0-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" />
        </svg>
        <span className="hidden sm:inline">Take the tour</span>
      </button>

      <button
        onClick={onNotificationsClick}
        title="Alerts"
        aria-label="Notifications"
        className="w-10 h-10 rounded-xl bg-canvas flex items-center justify-center text-text-2 hover:bg-canvas-2 hover:text-ink transition relative cursor-pointer"
      >
        <BellIcon className="w-5 h-5" />
        {!!unreadCount && <span className="absolute top-2 right-2.5 w-2 h-2 bg-match rounded-full ring-2 ring-white" />}
      </button>
    </header>
  );
}
