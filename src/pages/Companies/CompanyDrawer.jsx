import { useEffect, useRef } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, ArrowTopRightOnSquareIcon, MapPinIcon, TrophyIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { gsap, useGSAP } from '../../lib/gsap';
import CompanyLogo from './CompanyLogo';
import { cityLabel, wsdProfileUrl } from './companyData';

const isWide = () => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 640px)').matches;

/**
 * Company detail panel: a side sheet on desktop, a bottom sheet on phones.
 * Built on a native <dialog> (focus is trapped, Esc closes, content behind
 * is inert). GSAP slides it in and out; ← / → step through the companies
 * the directory is currently showing.
 */
export default function CompanyDrawer({ company, position, total, onClose, onStep, reduce }) {
  const dialogRef = useRef(null);
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const bodyRef = useRef(null);
  const closing = useRef(false);
  const lastStep = useRef(0);
  const open = Boolean(company);

  // Open: show the dialog, lock page scroll, slide the panel in.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog || dialog.open) return undefined;
    closing.current = false;
    dialog.showModal();
    // Lock page scroll; keep the scrollbar's gutter so nothing shifts sideways.
    const root = document.documentElement;
    const prev = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter };
    root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
    if (!reduce) {
      const wide = isWide();
      gsap.fromTo(overlayRef.current, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' });
      gsap.fromTo(
        panelRef.current,
        wide ? { xPercent: 100, yPercent: 0 } : { yPercent: 100, xPercent: 0 },
        { xPercent: 0, yPercent: 0, duration: 0.6, ease: 'expo.out' }
      );
    }
    return () => {
      root.style.overflow = prev.overflow;
      root.style.scrollbarGutter = prev.gutter;
    };
  }, [open, reduce]);

  // Stepping to another company: slide the body over from that side.
  useGSAP(
    () => {
      if (!company || reduce || !lastStep.current) return;
      gsap.fromTo(bodyRef.current, { opacity: 0, x: lastStep.current * 28 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out' });
      lastStep.current = 0;
    },
    { dependencies: [company?.id, reduce] }
  );

  const requestClose = () => {
    const dialog = dialogRef.current;
    if (!dialog || closing.current) return;
    closing.current = true;
    const finish = () => dialog.open && dialog.close();
    if (reduce) {
      finish();
      return;
    }
    const wide = isWide();
    gsap.to(overlayRef.current, { opacity: 0, duration: 0.3, ease: 'power2.in' });
    gsap.to(panelRef.current, { ...(wide ? { xPercent: 100 } : { yPercent: 100 }), duration: 0.4, ease: 'power3.in', onComplete: finish });
  };

  const step = (dir) => {
    lastStep.current = dir;
    onStep(dir);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="company-drawer-title"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' && total > 1) step(1);
        else if (e.key === 'ArrowLeft' && total > 1) step(-1);
      }}
      className="m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-transparent"
    >
      <div ref={overlayRef} className="fixed inset-0 bg-ink/35 backdrop-blur-[3px]" onClick={requestClose} aria-hidden="true" />

      {company && (
        <div
          ref={panelRef}
          className="fixed inset-x-0 bottom-0 flex max-h-[88svh] flex-col rounded-t-3xl bg-white shadow-[0_-20px_60px_-20px_rgba(22,30,54,0.45)] sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[min(500px,100vw)] sm:rounded-none sm:rounded-l-3xl"
        >
          {/* Gradient header wash, same periwinkle → teal as the landing hero */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-44 rounded-t-3xl sm:rounded-tl-3xl sm:rounded-tr-none"
            style={{ background: 'linear-gradient(180deg, rgba(129,156,224,0.30) 0%, rgba(129,156,224,0.12) 55%, rgba(15,148,135,0) 100%)' }}
          />

          <div className="relative flex items-center justify-between px-6 pt-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-text-2 tabular-nums">
              {total > 0 ? `${position + 1} / ${total}` : ''}
            </p>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-text-2 shadow-[0_1px_3px_rgba(22,30,54,0.12)] hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>

          <div ref={bodyRef} className="relative flex-1 overflow-y-auto px-6 pb-6 pt-4">
            <div className="flex items-center gap-4">
              <CompanyLogo company={company} size={60} />
              <div className="min-w-0">
                <h2 id="company-drawer-title" className="font-display text-2xl font-semibold tracking-tight text-ink">
                  {company.name}
                </h2>
                <a
                  href={company.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-text-2 hover:text-brand-navy rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
                >
                  {company.site}
                  <ArrowTopRightOnSquareIcon aria-hidden="true" className="h-3.5 w-3.5" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </div>
            </div>

            <p className="mt-6 text-[15px] leading-relaxed text-text-2">{company.description}</p>

            <dl className="mt-7 divide-y divide-line border-y border-line">
              <Row label="Focus">
                <ul className="flex flex-wrap gap-1.5">
                  {company.domains.map((d) => (
                    <li key={d} className="rounded-full bg-navy-tint px-2.5 py-1 text-xs font-semibold text-brand-navy">
                      {d}
                    </li>
                  ))}
                </ul>
              </Row>
              <Row label="Location">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <MapPinIcon aria-hidden="true" className="h-4 w-4 text-text-3" />
                  {cityLabel(company.location)}
                </p>
                {company.otherLocations.length > 0 && (
                  <p className="mt-1 text-sm text-text-2">Also {company.otherLocations.map(cityLabel).join(', ')}</p>
                )}
              </Row>
              <Row label="Benchmark">
                {company.benchmarks.length ? (
                  <ul className="space-y-1.5">
                    {company.benchmarks.map((b) => (
                      <li key={b.name}>
                        {b.url ? (
                          <a
                            href={b.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex items-center gap-1.5 rounded-full bg-match-soft px-3 py-1 text-sm font-semibold text-match-ink hover:bg-match/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-match-strong"
                          >
                            <TrophyIcon aria-hidden="true" className="h-4 w-4" />
                            {b.name}
                            <ArrowTopRightOnSquareIcon aria-hidden="true" className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" />
                            <span className="sr-only">(opens in a new tab)</span>
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-match-soft px-3 py-1 text-sm font-semibold text-match-ink">
                            <TrophyIcon aria-hidden="true" className="h-4 w-4" />
                            {b.name}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-text-3">None published yet</p>
                )}
              </Row>
              <Row label="Sells">
                <ul className="flex flex-wrap gap-1.5">
                  {company.offerings.map((o) => (
                    <li key={o} className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink">
                      {o}
                    </li>
                  ))}
                </ul>
              </Row>
              {company.acquiredBy && (
                <Row label="Status">
                  <p className="text-sm font-semibold text-ink">Acquired by {company.acquiredBy}</p>
                </Row>
              )}
            </dl>

            {company.wsd && (
              <p className="mt-5 text-xs leading-relaxed text-text-3">
                Each fact on this company's{' '}
                <a
                  href={wsdProfileUrl(company.wsd)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-text-2 underline-offset-2 hover:text-brand-navy hover:underline rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
                >
                  Who Sells Data profile
                  <ArrowTopRightOnSquareIcon aria-hidden="true" className="h-3 w-3" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>{' '}
                is sourced and dated.
              </p>
            )}
          </div>

          <div className="relative flex items-center gap-2 border-t border-line px-6 py-4">
            <a
              href={company.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand-navy px-5 text-sm font-semibold text-white hover:bg-brand-navy-light transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
            >
              Visit {company.name}
              <ArrowTopRightOnSquareIcon aria-hidden="true" className="h-4 w-4" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            <StepButton label="Previous company" disabled={total < 2} onClick={() => step(-1)} icon={ArrowLeftIcon} />
            <StepButton label="Next company" disabled={total < 2} onClick={() => step(1)} icon={ArrowRightIcon} />
          </div>
        </div>
      )}
    </dialog>
  );
}

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-4 py-4">
      <dt className="pt-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-text-3">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function StepButton({ label, disabled, onClick, icon }) {
  const Icon = icon;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-text-2 hover:border-line-2 hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
