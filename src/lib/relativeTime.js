/**
 * Lightweight relative-time formatter — no date-fns/dayjs dependency.
 * Outputs "just now", "5m ago", "3h ago", "2d ago", or a locale date
 * for anything older than 30 days. Shared by the forum surfaces.
 *
 * @param {string} iso
 * @returns {string}
 */
export function relativeTime(iso) {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const seconds = Math.floor((Date.now() - t) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
