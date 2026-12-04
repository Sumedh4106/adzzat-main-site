import DashboardHeader from '../components/DashboardHeader';
import NotificationsTab from '../tabs/NotificationsTab';
import useDashboardData from '../hooks/useDashboardData';
import { useNavigate } from 'react-router';

export default function NotificationsPage() {
  const { user, profile, notifications, unreadCount, markReadIfNeeded, loading } = useDashboardData();
  const navigate = useNavigate();

  // Unread state is now shown in the feed and cleared explicitly via the
  // "Mark all read" button (real markNotificationsRead API) rather than
  // silently on page visit — so the user can actually see what's new.

  return (
    <>
      <DashboardHeader user={user} profile={profile} unreadCount={unreadCount} onNotificationsClick={() => navigate('/notifications')} />
      <div className="p-4 md:p-8 bg-canvas flex-1">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-navy" />
          </div>
        ) : (
          <NotificationsTab notifications={notifications} unreadCount={unreadCount} onMarkAllRead={markReadIfNeeded} />
        )}
      </div>
    </>
  );
}
