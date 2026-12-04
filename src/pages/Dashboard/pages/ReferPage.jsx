import DashboardHeader from '../components/DashboardHeader';
import ReferTab from '../tabs/ReferTab';
import useDashboardData from '../hooks/useDashboardData';
import { useNavigate } from 'react-router';

export default function ReferPage() {
  const { user, profile, stats, referredUsers, leaderboard, unreadCount, loading } = useDashboardData();
  const navigate = useNavigate();

  return (
    <>
      <DashboardHeader user={user} profile={profile} unreadCount={unreadCount} onNotificationsClick={() => navigate('/notifications')} />
      <div className="p-4 md:p-8 bg-canvas flex-1">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-navy" />
          </div>
        ) : (
          <ReferTab stats={stats} referredUsers={referredUsers} leaderboard={leaderboard} />
        )}
      </div>
    </>
  );
}
