import { useState } from 'react';
import {
  LinkIcon, ShareIcon, EnvelopeIcon, ChatBubbleLeftRightIcon, UsersIcon,
  CheckIcon, PaperAirplaneIcon, UserPlusIcon, CheckBadgeIcon,
} from '@heroicons/react/24/outline';
import { track, sha256Hex } from '../../../lib/analytics';
import { EVENTS } from '../../../lib/analytics-events';

/* How-it-works steps — static, no monetary claims (Adzzat has no $ bonus). */
const STEPS = [
  { icon: ShareIcon, title: 'Share your link', desc: 'Send your unique link or code to experts in your network.' },
  { icon: UserPlusIcon, title: 'They join & apply', desc: 'Your invite signs up and applies to roles on Adzzat.' },
  { icon: CheckBadgeIcon, title: 'They get hired', desc: 'Track their progress from signed up to confirmed.' },
];

export default function ReferTab({ stats, referredUsers, leaderboard }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const baseUrl = import.meta.env.VITE_APP_URL || window.location.origin;
  const referralCode = stats?.referralCode || '';
  const referralUrl = referralCode ? `${baseUrl}/r/${encodeURIComponent(referralCode)}` : '';

  const handleCopy = async () => {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      const refCodeHash = referralCode ? await sha256Hex(referralCode) : '';
      track(EVENTS.REFERRAL_LINK_COPIED, { ref_code_hash: refCodeHash });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(true);
    }
  };

  const shareEmail = () => {
    track(EVENTS.REFERRAL_SHARED, { channel: 'email' });
    const subject = encodeURIComponent('Join me on Adzzat');
    const body = encodeURIComponent(`I'm using Adzzat to find expert work. Sign up with my link: ${referralUrl}`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };
  const shareNative = async () => {
    track(EVENTS.REFERRAL_SHARED, { channel: 'native' });
    try {
      if (navigator.share) await navigator.share({ title: 'Join me on Adzzat', url: referralUrl });
      else await navigator.clipboard.writeText(referralUrl);
    } catch { /* cancelled */ }
  };

  const clickCount = stats?.clickCount || 0;
  const confirmCount = stats?.confirmCount || 0;
  const conversion = clickCount > 0 ? Math.round((confirmCount / clickCount) * 100) : 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in-up">
      {/* Hero */}
      <div className="rounded-2xl p-6 md:p-8 text-white shadow-soft-lg" style={{ background: 'linear-gradient(150deg, var(--color-ink), var(--color-navy-700))' }}>
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">Refer &amp; grow</span>
        <h2 className="font-display text-2xl md:text-3xl font-semibold mt-2 max-w-xl leading-tight">
          Invite experts you rate to Adzzat
        </h2>
        <p className="text-sm text-white/75 mt-2 max-w-xl leading-relaxed">
          Share your link with people in your network. Track them from signed up to hired — there's no cap on how many you can refer.
        </p>

        <div className="flex flex-col sm:flex-row gap-2.5 mt-5 max-w-xl">
          <div className="flex-1 flex items-center gap-2.5 h-12 px-4 rounded-xl bg-white/10 border border-white/20 min-w-0">
            <LinkIcon className="w-[18px] h-[18px] text-white/60 shrink-0" />
            <span className="text-sm font-medium text-white truncate">{referralUrl || 'Loading…'}</span>
          </div>
          <button
            onClick={handleCopy}
            disabled={!referralUrl}
            className={`inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl font-bold text-sm transition cursor-pointer shrink-0 ${
              copied ? 'bg-match text-white' : copyError ? 'bg-rose-100 text-rose-700' : 'bg-white text-ink hover:bg-white/90'
            }`}
          >
            {copied ? <CheckIcon className="w-[18px] h-[18px]" /> : <ShareIcon className="w-[18px] h-[18px]" />}
            {copied ? 'Copied' : copyError ? 'Failed' : 'Copy link'}
          </button>
        </div>

        <div className="flex items-center gap-3 mt-4 flex-wrap">
          <span className="text-xs font-semibold text-white/55">Share via</span>
          <button onClick={shareEmail} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition cursor-pointer"><EnvelopeIcon className="w-4 h-4" /> Email</button>
          <button onClick={shareNative} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition cursor-pointer"><ChatBubbleLeftRightIcon className="w-4 h-4" /> Message</button>
          {referralCode && (
            <span className="text-xs text-white/60">Code <span className="font-bold text-white bg-white/15 px-1.5 py-0.5 rounded ml-1">{referralCode}</span></span>
          )}
        </div>
      </div>

      {/* Stat tiles — real referral counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <RefStat icon={<PaperAirplaneIcon className="w-5 h-5" />} value={clickCount} label="Invite clicks" />
        <RefStat icon={<UserPlusIcon className="w-5 h-5" />} value={stats?.intentCount || 0} label="Join attempts" />
        <RefStat icon={<CheckBadgeIcon className="w-5 h-5" />} value={confirmCount} label="Confirmed joins" accent />
        <RefStat icon={<UsersIcon className="w-5 h-5" />} value={`${conversion}%`} label="Conversion" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        {/* Activity */}
        <div className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-ink">Referral activity</h3>
            <span className="text-xs font-semibold text-text-3">{referredUsers?.length || 0} people</span>
          </div>
          {referredUsers?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-text-3 border-b border-line">
                    <th className="text-left py-2 font-bold">Person</th>
                    <th className="text-left py-2 font-bold">Joined</th>
                    <th className="text-right py-2 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {referredUsers.map((r, i) => {
                    const confirmed = r.status === 'Confirmed';
                    return (
                      <tr key={i}>
                        <td className="py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-full bg-navy-tint text-navy-700 font-display font-bold text-xs flex items-center justify-center shrink-0">
                              {(r.name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                            </span>
                            <span className="font-semibold text-ink truncate">{r.name}</span>
                          </div>
                        </td>
                        <td className="py-3 text-text-3">{r.joinedAt ? new Date(r.joinedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}</td>
                        <td className="py-3 text-right">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${confirmed ? 'bg-match-soft text-match-ink' : 'bg-warn-soft text-amber-700'}`}>
                            {confirmed ? 'Confirmed' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-10">
              <div className="w-12 h-12 rounded-2xl bg-navy-tint text-brand-navy flex items-center justify-center mx-auto mb-3"><UsersIcon className="w-6 h-6" /></div>
              <p className="font-semibold text-ink">No referrals yet</p>
              <p className="text-sm text-text-3 mt-1">Share your link to start building your network.</p>
            </div>
          )}

          {/* Leaderboard (real) */}
          {leaderboard && (leaderboard.entries?.length > 0 || leaderboard.myRank != null) && (
            <div className="mt-8 pt-6 border-t border-line">
              <h3 className="font-display text-base font-semibold text-ink mb-1">Leaderboard</h3>
              <p className="text-xs text-text-3 mb-3">Ranked by confirmed joins</p>
              {leaderboard.myRank != null && (
                <div className="mb-3 px-4 py-2.5 bg-navy-tint border border-navy-tint-2 rounded-xl text-sm">
                  <span className="font-bold text-navy-700">You're #{leaderboard.myRank}</span>
                  <span className="text-text-2"> with {leaderboard.myConfirmCount} confirmed join{leaderboard.myConfirmCount !== 1 ? 's' : ''}</span>
                </div>
              )}
              {leaderboard.entries?.length > 0 && (
                <div className="space-y-1">
                  {leaderboard.entries.slice(0, 5).map((e) => {
                    const isYou = leaderboard.myRank != null && e.rank === leaderboard.myRank;
                    return (
                      <div key={e.rank} className={`flex items-center gap-3 px-3 py-2 rounded-lg ${isYou ? 'bg-navy-tint' : ''}`}>
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${isYou ? 'bg-navy-tint-2 text-navy-700' : 'bg-canvas-2 text-text-2'}`}>{e.rank}</span>
                        <span className="flex-1 text-sm font-semibold text-ink truncate">{e.name}{isYou ? ' (you)' : ''}</span>
                        <span className="text-sm font-bold text-match-strong">{e.confirmCount}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* How it works + tip */}
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-line bg-white shadow-soft p-5 md:p-6">
            <h3 className="font-display text-base font-semibold text-ink mb-4">How it works</h3>
            <div className="space-y-4">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                return (
                  <div key={i} className="flex gap-3">
                    <span className="w-9 h-9 rounded-xl bg-navy-tint text-brand-navy flex items-center justify-center shrink-0"><Icon className="w-[18px] h-[18px]" /></span>
                    <div>
                      <div className="text-sm font-semibold text-ink">{s.title}</div>
                      <div className="text-xs text-text-2 mt-0.5 leading-relaxed">{s.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-2xl bg-navy-tint p-5">
            <div className="flex items-center gap-2 mb-1.5">
              <CheckBadgeIcon className="w-[18px] h-[18px] text-brand-navy" />
              <span className="text-sm font-bold text-navy-700">Tip</span>
            </div>
            <p className="text-sm text-navy-700 leading-relaxed">
              Referrals with a complete profile are far more likely to get hired — encourage them to finish theirs.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function RefStat({ icon, value, label, accent }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 md:p-5 shadow-soft">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${accent ? 'bg-match-soft text-match-strong' : 'bg-navy-tint text-brand-navy'}`}>{icon}</div>
      <div className="font-display text-2xl md:text-3xl font-bold text-ink tabular-nums leading-none">{value}</div>
      <div className="text-sm font-semibold text-text-2 mt-1.5">{label}</div>
    </div>
  );
}
