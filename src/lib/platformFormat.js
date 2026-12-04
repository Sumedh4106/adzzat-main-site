/**
 * Pure formatting/derivation helpers for the platform revamp primitives.
 * Kept out of the component file so React Fast Refresh stays happy (a module
 * should export only components OR only helpers, not both).
 */

const LOGO_TINTS = [
  ['#EEF1F8', '#3B4F80'], ['#E5F7F0', '#0E9C73'], ['#FEF3E2', '#B4730A'],
  ['#EEF0FF', '#4b50b8'], ['#FDECEC', '#C0343A'], ['#E8F4FB', '#1E6FA8'],
  ['#F3EEFB', '#7747B0'], ['#EAF6EC', '#2F8F46'],
];

/** Deterministic [bg, fg] tint per company name. */
export function companyTint(name) {
  const n = name || 'Co';
  let h = 0;
  for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
  return LOGO_TINTS[h % LOGO_TINTS.length];
}

/** Up to two uppercase initials from a name. */
export function initials(name) {
  return (name || 'Co')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

/** Tailwind classes for the small status pill that sits beside a StageBar. */
export function stageBadgeClasses(tone) {
  switch (tone) {
    case 'match': return 'bg-match-soft text-match-ink';
    case 'warn': return 'bg-warn-soft text-amber-700';
    case 'muted': return 'bg-canvas-2 text-text-2';
    case 'navy':
    default: return 'bg-navy-tint text-navy-700';
  }
}

/**
 * Format a real job's compensation. Handles `salaryRange` free-text or
 * `salaryMin/Max` with currency + unit. Returns null when nothing is set.
 * @param {object} job
 * @returns {string|null}
 */
export function formatJobPay(job) {
  if (!job) return null;
  if (job.salaryRange) return job.salaryRange;
  const { salaryMin, salaryMax, salaryCurrency, salaryUnit } = job;
  if (salaryMin == null && salaryMax == null) return null;
  const cur = salaryCurrency === 'USD' || !salaryCurrency ? '$' : `${salaryCurrency} `;
  const unit = salaryUnit === 'HOUR' ? '/hr' : salaryUnit === 'YEAR' ? '/yr' : '';
  const fmt = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : n);
  const range = salaryMin != null && salaryMax != null
    ? `${fmt(salaryMin)}–${fmt(salaryMax)}`
    : fmt(salaryMin ?? salaryMax);
  return `${cur}${range}${unit}`;
}
