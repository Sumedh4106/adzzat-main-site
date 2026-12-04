import { useState, useEffect, useRef, useMemo } from 'react';
import useDashboardData from './hooks/useDashboardData';
import DashboardHeader from './components/DashboardHeader';
import OverviewTab from './tabs/OverviewTab';
import EditEducationModal from './modals/EditEducationModal';
import EditExperienceModal from './modals/EditExperienceModal';
import EditSkillsModal from './modals/EditSkillsModal';
import UploadResumeModal from './modals/UploadResumeModal';
import GuidedTour from '../../components/tour/GuidedTour';
import { useTour } from '../../context/TourContext';
import { useNavigate } from 'react-router';
import { track } from '../../lib/analytics';
import { EVENTS } from '../../lib/analytics-events';
import { profileChecklist } from '../../lib/profileStrength';

export default function Dashboard() {
  const data = useDashboardData();
  const {
    user, stats, profile, setProfile, applications,
    loading, loadError, resumeBlobUrl, editForm,
    unreadCount, retry, isOnboardingComplete, getToken,
  } = data;
  const navigate = useNavigate();
  const { startTour } = useTour();
  const tourTriggered = useRef(false);

  const [editModal, setEditModal] = useState(null);

  // The tour's "Important Tasks" step points at the dashboard's Next steps
  // card, which only lists items while the profile checklist is incomplete.
  const hasTaskCards = useMemo(
    () => Boolean(profile) && profileChecklist(profile).strength < 100,
    [profile]
  );

  // Fire dashboard_viewed once when the user lands on the page (after
  // initial data loads, so we don't double-count loading-state renders).
  // Skipped if profile fails to load — no point logging engagement that
  // never finished.
  const dashboardViewedRef = useRef(false);
  useEffect(() => {
    if (loading || !profile || dashboardViewedRef.current) return;
    dashboardViewedRef.current = true;
    track(EVENTS.DASHBOARD_VIEWED, {
      tab: 'overview',
      has_resume: !!profile.resumeUrl,
      onboarding_complete: !!isOnboardingComplete,
      applications_count: Array.isArray(applications) ? applications.length : 0,
    });
  }, [loading, profile, isOnboardingComplete, applications]);

  // Trigger guided tour for first-time users after data loads
  useEffect(() => {
    if (loading || !profile || tourTriggered.current) return;
    const seenLocally = localStorage.getItem('adzzat_has_seen_tour') === 'true';
    if (!seenLocally && !profile.hasSeenTour && isOnboardingComplete) {
      tourTriggered.current = true;
      localStorage.setItem('adzzat_has_seen_tour', 'true');
      const timer = setTimeout(() => startTour(), 500);
      return () => clearTimeout(timer);
    }
  }, [loading, profile, isOnboardingComplete, startTour]);

  return (
    <>
      <DashboardHeader
        user={user}
        profile={profile}
        unreadCount={unreadCount}
        onNotificationsClick={() => navigate('/notifications')}
      />

      <div className="p-4 md:p-8 bg-canvas flex-1">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-navy" />
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center justify-center gap-4 py-16">
            <p className="text-gray-600">{loadError}</p>
            <button type="button" onClick={retry} className="rounded-lg bg-brand-navy px-4 py-2 text-white hover:bg-brand-navy-light transition cursor-pointer">
              Retry
            </button>
          </div>
        ) : (
          <OverviewTab
            user={user}
            profile={profile}
            stats={stats}
            applications={applications}
            isOnboardingComplete={isOnboardingComplete}
            resumeBlobUrl={resumeBlobUrl}
            onOpenModal={setEditModal}
            onTabChange={(tab) => navigate(`/${tab}`)}
            getToken={getToken}
          />
        )}
      </div>

      <GuidedTour showTaskCards={hasTaskCards} />

      {/* Edit Modals */}
      <EditEducationModal open={editModal === 'education'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} editForm={editForm} getToken={getToken} />
      <EditExperienceModal open={editModal === 'experience'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} editForm={editForm} getToken={getToken} />
      <EditSkillsModal open={editModal === 'skills'} onClose={() => setEditModal(null)} profile={profile} setProfile={setProfile} editForm={editForm} getToken={getToken} />
      <UploadResumeModal open={editModal === 'resume'} onClose={() => setEditModal(null)} setProfile={setProfile} getToken={getToken} />
    </>
  );
}
