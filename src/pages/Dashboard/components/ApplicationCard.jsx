import { useState } from 'react';
import { useNavigate } from 'react-router';
import { applicationStage } from '../../../lib/applicationStage';
import { stageBadgeClasses } from '../../../lib/platformFormat';
import { StageBar } from '../../../components/platform/primitives';

function relativeTime(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function ApplicationCard({ application }) {
  const navigate = useNavigate();
  const stage = applicationStage(application.status);
  // Fall back to the letter avatar only when no logoUrl exists OR the hosted
  // image 404s (Azure blob deleted, CDN outage, etc.). The initial is never
  // the primary — applicants should recognise the company visually first.
  const logoUrl = application.logoUrl || application.logo_url || '';
  // Track the URL that failed (rather than a boolean) so a new logoUrl retries
  // cleanly without a reset effect — once a card hits onError it stays on the
  // letter avatar only for that specific URL.
  const [failedUrl, setFailedUrl] = useState(null);
  const showLogo = Boolean(logoUrl) && failedUrl !== logoUrl;
  const initial = application.company ? application.company.charAt(0).toUpperCase() : 'J';

  // The whole card is the click target. When there's a job to open we expose
  // it to the keyboard/AT as a button (focusable + Enter/Space), since a bare
  // onClick <div> is invisible to keyboard and screen-reader users.
  const openable = Boolean(application.jobId);
  const open = () => { if (openable) navigate(`/jobs/${application.jobId}`); };

  return (
    <div
      role={openable ? 'button' : undefined}
      tabIndex={openable ? 0 : undefined}
      aria-label={openable ? `View ${application.jobTitle || 'application'}` : undefined}
      onClick={open}
      onKeyDown={(e) => { if (openable && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(); } }}
      className={`bg-white border border-line rounded-2xl p-4 hover:border-line-2 hover:shadow-soft-lg transition group ${openable ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy' : ''}`}
    >
      <div className="flex items-start gap-3">
        {/* Company logo — real image when we have one, initial avatar only as a fallback. */}
        {showLogo ? (
          <img
            src={logoUrl}
            alt={`${application.company || 'Company'} logo`}
            onError={() => setFailedUrl(logoUrl)}
            className="w-11 h-11 rounded-xl object-contain border border-line bg-white shrink-0"
          />
        ) : (
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-brand-navy/10 to-brand-navy/5 flex items-center justify-center text-brand-navy font-display font-bold text-sm shrink-0">
            {initial}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-ink line-clamp-2">{application.jobTitle || 'Untitled Role'}</h4>
              <p className="text-xs text-text-3 mt-0.5">
                {application.company || 'Company'}
                {application.appliedAt && <span> · Applied {relativeTime(application.appliedAt)}</span>}
              </p>
            </div>

            {/* Status badge derived from the real application status */}
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${stageBadgeClasses(stage.tone)}`}>
              {stage.label}
            </span>
          </div>

          {/* Pipeline progress — derived from status, not a backend field */}
          {stage.step > 0 && <StageBar step={stage.step} total={stage.total} tone={stage.tone} />}
        </div>
      </div>
    </div>
  );
}
