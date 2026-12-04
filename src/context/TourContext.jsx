import { createContext, useContext, useState, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { markTourSeen } from '../api/adzzat';
import { useAppAuth } from './AuthContext';

const TourContext = createContext();

// Route on which the tour's steps can actually resolve their targets.
// The first step targets [data-tour="welcome"] which only exists on
// Dashboard's OverviewTab, so we force navigation there before starting.
const TOUR_HOME_ROUTE = '/home';

export function TourProvider({ children }) {
  const { getToken } = useAppAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [tourActive, setTourActive] = useState(false);
  // runId increments every time startTour is invoked. GuidedTour keys its
  // Joyride instance on this so it remounts cleanly on each re-run —
  // otherwise Joyride's internal stepIndex can cache the last step and
  // a "restart" silently does nothing.
  const [runId, setRunId] = useState(0);
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const startTour = useCallback(() => {
    // Tour targets live on Dashboard. If we're anywhere else, hop there
    // first and defer activation by a tick so the DOM has the targets.
    const needsNav = location.pathname !== TOUR_HOME_ROUTE;
    if (needsNav) {
      navigate(TOUR_HOME_ROUTE);
    }
    const activate = () => {
      setRunId((n) => n + 1);
      setTourActive(true);
    };
    if (needsNav) {
      // Wait for the route change + render before firing Joyride.
      setTimeout(activate, 150);
    } else {
      activate();
    }

    // Mark as seen so auto-start on first login doesn't double-trigger.
    localStorage.setItem('adzzat_has_seen_tour', 'true');
    getTokenRef.current()
      .then((token) => markTourSeen(token))
      .catch(() => {});
  }, [navigate, location.pathname]);

  const dismissTour = useCallback(() => {
    setTourActive(false);
  }, []);

  return (
    <TourContext.Provider value={{ tourActive, runId, startTour, dismissTour }}>
      {children}
    </TourContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTour = () => {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used within TourProvider');
  return ctx;
};
