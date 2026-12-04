import { useState } from 'react';
import { companyTint, initials } from '../../lib/platformFormat';
import { logoUrl } from './companyData';

/**
 * A company's site icon on a white tile. When the site has no usable icon
 * (the favicon service answers with a tiny placeholder, or nothing), it
 * shows the house monogram tile instead. Decorative: the company name is
 * always printed next to it.
 */
export default function CompanyLogo({ company, size = 40, radius, className = '' }) {
  const [fallback, setFallback] = useState(false);
  const r = radius ?? Math.round(size * 0.28);

  if (fallback) {
    const [bg, fg] = companyTint(company.name);
    return (
      <span
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center font-display font-bold select-none ${className}`}
        style={{ width: size, height: size, borderRadius: r, background: bg, color: fg, fontSize: size * 0.36, letterSpacing: '-0.02em' }}
      >
        {initials(company.name)}
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-white border border-line ${className}`}
      style={{ width: size, height: size, borderRadius: r }}
    >
      <img
        src={logoUrl(company.site)}
        alt=""
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        loading="lazy"
        decoding="async"
        draggable="false"
        referrerPolicy="no-referrer"
        className="object-contain"
        style={{ width: '62%', height: '62%' }}
        onLoad={(e) => {
          if (e.currentTarget.naturalWidth < 32) setFallback(true);
        }}
        onError={() => setFallback(true)}
      />
    </span>
  );
}
