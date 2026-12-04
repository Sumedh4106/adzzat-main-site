/** Section label in the site's style: a short teal rule and small caps. */
export default function Eyebrow({ children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-text-2 ${className}`}>
      <span aria-hidden="true" className="h-px w-7 bg-match" />
      {children}
    </span>
  );
}
