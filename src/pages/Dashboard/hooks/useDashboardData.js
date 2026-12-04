import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useAppAuth } from '../../../context/AuthContext';
import {
  getReferralStats,
  getNotifications,
  markNotificationsRead,
  getProfile,
  getResumeFile,
  getReferredUsersList,
  getReferralLeaderboard,
} from '../../../api/adzzat';
import { getMyApplications } from '../../../api/applications';
import { parsePhoneForDisplay } from '../../../utils/profileForm';

export default function useDashboardData() {
  const { user, getToken, isComplete: isOnboardingComplete } = useAppAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [profile, setProfile] = useState(null);
  const [referredUsers, setReferredUsers] = useState([]);
  const [leaderboard, setLeaderboard] = useState(null);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [retryTrigger, setRetryTrigger] = useState(0);
  const [resumeBlobUrl, setResumeBlobUrl] = useState(null);

  const [editForm, setEditForm] = useState({
    displayName: '',
    designation: '',
    phoneCountryCode: '+91',
    phoneNumber: '',
    linkedinUrl: '',
    noLinkedin: false,
    githubUrl: '',
  });

  // Load all data
  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    (async () => {
      try {
        let token;
        try {
          token = await getToken();
        } catch {
          setLoading(false);
          navigate('/');
          return;
        }

        if (!token) {
          setLoading(false);
          navigate('/');
          return;
        }

        const [resStats, resNotifs, resProfile, resReferred, resLeaderboard, resApps] = await Promise.all([
          getReferralStats(token).catch(() => null),
          getNotifications(token).catch(() => []),
          getProfile(token).catch(() => null),
          getReferredUsersList(token).catch(() => []),
          getReferralLeaderboard(token, { limit: 5 }).catch(() => null),
          getMyApplications(token).catch(() => []),
        ]);
        if (cancelled) return;
        setStats(resStats);
        setNotifications(resNotifs);
        setProfile(resProfile);
        setReferredUsers(resReferred);
        setLeaderboard(resLeaderboard);
        setApplications(Array.isArray(resApps) ? resApps : []);
        if (resProfile) {
          const { countryCode, number } = parsePhoneForDisplay(resProfile.phoneNumber || '');
          setEditForm({
            displayName:
              resProfile.displayName != null && String(resProfile.displayName).trim() !== ''
                ? String(resProfile.displayName).trim()
                : user?.name || '',
            designation: resProfile.designation || '',
            phoneCountryCode: countryCode,
            phoneNumber: number,
            linkedinUrl: resProfile.linkedinUrl != null ? String(resProfile.linkedinUrl) : '',
            noLinkedin: !!(resProfile.noLinkedin && !resProfile.linkedinUrl),
            githubUrl: resProfile.githubUrl != null ? String(resProfile.githubUrl) : '',
          });
        }
      } catch (err) {
        if (!cancelled) {
          void err;
          setLoadError(err?.message || 'Failed to load data. Please try again.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user, retryTrigger, getToken, navigate]);

  // Resume blob
  useEffect(() => {
    if (!profile?.resumeUrl) {
      setResumeBlobUrl(null);
      return;
    }
    let revoked = false;
    (async () => {
      try {
        const token = await getToken();
        const blob = await getResumeFile(token);
        if (!revoked) setResumeBlobUrl(URL.createObjectURL(blob));
      } catch {
        if (!revoked) setResumeBlobUrl(null);
      }
    })();
    return () => {
      revoked = true;
      setResumeBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [profile?.resumeUrl, getToken]);

  // Notifications
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markReadIfNeeded = useCallback(async () => {
    if (notifications.some((n) => !n.isRead)) {
      try {
        const token = await getToken();
        await markNotificationsRead(token);
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      } catch { /* silent */ }
    }
  }, [notifications, getToken]);

  const retry = () => {
    setLoadError(null);
    setLoading(true);
    setRetryTrigger((c) => c + 1);
  };

  return {
    user,
    stats,
    notifications,
    profile,
    setProfile,
    referredUsers,
    leaderboard,
    applications,
    loading,
    loadError,
    resumeBlobUrl,
    editForm,
    setEditForm,
    unreadCount,
    markReadIfNeeded,
    retry,
    isOnboardingComplete,
    getToken,
  };
}
