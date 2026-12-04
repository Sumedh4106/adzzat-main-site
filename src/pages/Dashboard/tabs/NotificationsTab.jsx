import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router';
import {
  BellIcon, BriefcaseIcon, SparklesIcon, UsersIcon, UserIcon,
  DocumentTextIcon, CheckIcon,
} from '@heroicons/react/24/outline';
import { Chip } from '../../../components/platform/primitives';

function relativeTime(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Bucket a notification's createdAt into Today / This week / Earlier. */
function dateGroup(dateStr) {
  if (!dateStr) return 'Earlier';
  const days = (Date.now() - new Date(dateStr).getTime()) / 86400000;
  if (days < 1) return 'Today';
  if (days < 7) return 'This week';
  return 'Earlier';
}

/** Pick an icon + tint from the notification's text/type (best-effort, real-data driven). */
function visualFor(n) {
  const hay = `${n.type || ''} ${n.message || ''}`.toLowerCase();
  if (hay.includes('interview')) return { Icon: BriefcaseIcon, cls: 'bg-navy-tint text-brand-navy' };
  if (hay.includes('referral') || hay.includes('referred') || hay.includes('code used')) return { Icon: UsersIcon, cls: 'bg-[#EEF0FF] text-[#4b50b8]' };
  if (hay.includes('match') || hay.includes('role') || hay.includes('job')) return { Icon: SparklesIcon, cls: 'bg-match-soft text-match-strong' };
  if (hay.includes('review') || hay.includes('application') || hay.includes('applied')) return { Icon: DocumentTextIcon, cls: 'bg-warn-soft text-amber-700' };
  if (hay.includes('profile')) return { Icon: UserIcon, cls: 'bg-navy-tint text-brand-navy' };
  return { Icon: BellIcon, cls: 'bg-canvas-2 text-text-2' };
}

/** Infer a safe CTA only when the destination is unambiguous; else none. */
function ctaFor(n, navigate) {
  const hay = `${n.type || ''} ${n.message || ''}`.toLowerCase();
  if (hay.includes('referral') || hay.includes('referred')) return { label: 'View referrals', go: () => navigate('/refer') };
  if (hay.includes('match') || hay.includes('role') || hay.includes('job')) return { label: 'See matches', go: () => navigate('/explore') };
  if (hay.includes('profile')) return { label: 'View profile', go: () => navigate('/profile') };
  if (hay.includes('application') || hay.includes('interview') || hay.includes('review') || hay.includes('applied')) return { label: 'View applications', go: () => navigate('/home') };
  return null;
}

const FILTERS = ['All', 'Unread'];
const GROUP_ORDER = ['Today', 'This week', 'Earlier'];

export default function NotificationsTab({ notifications, unreadCount = 0, onMarkAllRead }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('All');

  const list = useMemo(
    () => (notifications || []).filter((n) => (filter === 'Unread' ? !n.isRead : true)),
    [notifications, filter]
  );

  const groups = useMemo(() => {
    const map = {};
    list.forEach((n) => { const g = dateGroup(n.createdAt); (map[g] = map[g] || []).push(n); });
    return GROUP_ORDER.filter((g) => map[g]).map((g) => [g, map[g]]);
  }, [list]);

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in-up">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          {FILTERS.map((f) => (
            <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
              {f}
              {f === 'Unread' && unreadCount > 0 && (
                <span className="ml-1 text-[10px] font-bold bg-match text-white rounded-full px-1.5 py-px">{unreadCount}</span>
              )}
            </Chip>
          ))}
        </div>
        <button
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-2 bg-white text-sm font-semibold text-ink hover:bg-canvas-2 transition cursor-pointer disabled:opacity-40 disabled:cursor-default"
        >
          <CheckIcon className="w-4 h-4" /> Mark all read
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white shadow-soft py-14 text-center">
          <div className="w-14 h-14 rounded-2xl bg-navy-tint text-brand-navy flex items-center justify-center mx-auto mb-4"><BellIcon className="w-7 h-7" /></div>
          <div className="font-display text-lg text-ink">You're all caught up</div>
          <p className="text-sm text-text-3 mt-1">{filter === 'Unread' ? 'No unread alerts.' : 'No alerts at this time.'}</p>
        </div>
      ) : (
        groups.map(([group, items]) => (
          <div key={group} className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-text-3 px-1">{group}</div>
            <div className="rounded-2xl border border-line bg-white shadow-soft overflow-hidden divide-y divide-line">
              {items.map((n) => {
                const { Icon, cls } = visualFor(n);
                const cta = ctaFor(n, navigate);
                const unread = !n.isRead;
                return (
                  <div key={n.id} className={`flex gap-3.5 p-4 transition ${unread ? 'bg-navy-tint/40' : 'hover:bg-canvas-2/60'}`}>
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cls}`}><Icon className="w-[19px] h-[19px]" /></span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm text-ink leading-snug">
                          {unread && <span className="inline-block w-1.5 h-1.5 rounded-full bg-match mr-1.5 align-middle" />}
                          {n.message}
                        </p>
                        <span className="text-xs text-text-3 shrink-0 whitespace-nowrap">{relativeTime(n.createdAt)}</span>
                      </div>
                      {cta && (
                        <button onClick={cta.go} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-navy hover:text-brand-navy-light transition cursor-pointer">
                          {cta.label}
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
