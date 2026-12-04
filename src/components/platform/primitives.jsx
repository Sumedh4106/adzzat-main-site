/**
 * Shared visual primitives for the platform revamp (Dashboard / Profile /
 * Referrals / Alerts / Settings). Ported from the Claude Design prototype's
 * `ui.jsx` into Tailwind + React. Pure presentational — they take real data
 * as props and never fetch.
 */
import { useState } from 'react';
import { companyTint, initials } from '../../lib/platformFormat';

/* ── Company mark ─────────────────────────────────────────────────── */

/**
 * Company logo — renders the real `logoUrl` when present (falling back to a
 * coloured initials tile if it's missing or 404s). Tracks the *failed URL*
 * rather than a boolean so a new `logoUrl` retries cleanly without an effect.
 */
export function CompanyMark({ name, logoUrl, size = 44, radius = 12 }) {
  const [bg, fg] = companyTint(name);
  const [failedUrl, setFailedUrl] = useState(null);
  const showImg = Boolean(logoUrl) && failedUrl !== logoUrl;

  if (showImg) {
    return (
      <img
        src={logoUrl}
        alt={`${name || 'Company'} logo`}
        onError={() => setFailedUrl(logoUrl)}
        className="object-contain bg-white border border-gray-200 shrink-0"
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }
  return (
    <span
      className="flex items-center justify-center shrink-0 font-display font-bold"
      style={{
        width: size, height: size, borderRadius: radius,
        background: bg, color: fg, fontSize: size * 0.34, letterSpacing: '-.02em',
      }}
    >
      {initials(name)}
    </span>
  );
}

/* ── Match ring ───────────────────────────────────────────────────── */

/** Circular skill-match ring with the score in the centre. */
export function MatchRing({ score = 0, size = 46, stroke = 4.5, label = true }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (score / 100) * c;
  const color = score >= 70 ? 'var(--color-match)' : score >= 40 ? 'var(--color-warn)' : 'var(--color-text-3)';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`${score}% match`}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={off} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset .7s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-display font-bold text-ink" style={{ fontSize: size * 0.3 }}>{score}</span>
        {label && <span className="font-bold text-text-3" style={{ fontSize: size * 0.155, marginTop: 1 }}>MATCH</span>}
      </div>
    </div>
  );
}

/* ── Strength ring (profile completeness) ─────────────────────────── */

export function StrengthRing({ value = 0, size = 96, stroke = 9 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (value / 100) * c;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-brand-navy)" strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={off} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-display font-bold text-ink" style={{ fontSize: size * 0.25 }}>{value}%</span>
      </div>
    </div>
  );
}

/* ── Stage bar (application progress) ─────────────────────────────── */

const TONE_COLOR = {
  navy: 'var(--color-brand-navy)',
  warn: 'var(--color-warn)',
  match: 'var(--color-match)',
  muted: 'var(--color-line-2)',
};

export function StageBar({ step = 0, total = 4, tone = 'navy' }) {
  return (
    <div className="flex gap-1 mt-2">
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className="h-1 flex-1 rounded-full transition-colors"
          style={{ background: i < step ? TONE_COLOR[tone] || TONE_COLOR.navy : 'var(--color-line)' }}
        />
      ))}
    </div>
  );
}

/* ── Stat tile ────────────────────────────────────────────────────── */

export function StatTile({ icon, value, label, delta }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 md:p-5 shadow-soft">
      {icon && (
        <div className="w-9 h-9 rounded-xl bg-navy-tint text-brand-navy flex items-center justify-center mb-3">
          {icon}
        </div>
      )}
      <div className="font-display text-2xl md:text-3xl font-bold text-ink tabular-nums leading-none">{value}</div>
      <div className="text-sm font-semibold text-text-2 mt-1.5">{label}</div>
      {delta && <div className="text-xs text-text-3 mt-0.5">{delta}</div>}
    </div>
  );
}

/* ── Panel (titled card) ──────────────────────────────────────────── */

export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-line bg-white shadow-soft ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between px-5 md:px-6 pt-5 pb-3">
          {title && <h3 className="font-display text-base font-semibold text-ink">{title}</h3>}
          {action}
        </div>
      )}
      <div className="px-5 md:px-6 pb-5 md:pb-6">{children}</div>
    </section>
  );
}

/* ── Chip / Toggle (filters & settings) ───────────────────────────── */

export function Chip({ active, children, onClick, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
        active
          ? 'bg-ink border-ink text-white'
          : 'bg-white border-line-2 text-text-2 hover:border-brand-navy hover:text-ink'
      }`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Toggle({ on, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        on ? 'bg-brand-navy' : 'bg-gray-200'
      }`}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
    </button>
  );
}
