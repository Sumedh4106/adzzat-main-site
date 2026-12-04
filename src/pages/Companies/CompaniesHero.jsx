import { Fragment, useRef } from 'react';
import { ArrowDownIcon } from '@heroicons/react/24/outline';
import { gsap, useGSAP } from '../../lib/gsap';
import CompanyLogo from './CompanyLogo';
import { STATS } from './companyData';

// Same periwinkle → teal wash as the landing hero.
const HERO_BG = 'linear-gradient(180deg, rgba(129,156,224,0.50) 0%, rgba(129,156,224,0.30) 55%, rgba(15,148,135,0.20) 100%)';

const HEADING = [
  { text: 'The companies behind', tone: 'text-ink' },
  { text: "frontier AI's training data", tone: 'text-brand-navy/55' },
];

// The logo rows show the first companies in featured order; the full list
// is in the directory below.
const MARQUEE_COUNT = 60;

// Constant drift speed of the logo rows, in pixels per second: slow enough
// to read every name as it passes, fast enough to feel alive.
const MARQUEE_SPEED = 38;

const COUNTERS = [
  { value: STATS.companies, label: 'Companies' },
  { value: STATS.hubs, label: 'Cities' },
  { value: STATS.benchmarks, label: 'Public benchmarks' },
];

/**
 * Directory hero. On load the heading rises word by word, the counters run
 * up and the logo rows fade in already moving. The two rows loop in
 * opposite directions at one constant, readable speed (MARQUEE_SPEED); the
 * flow never reacts to scrolling. Clicking a logo opens that company's
 * detail panel.
 */
export default function CompaniesHero({ companies, onPick, onBrowse, reduce }) {
  const root = useRef(null);
  const lead = companies.slice(0, MARQUEE_COUNT);
  const rows = [lead.filter((_, i) => i % 2 === 0), lead.filter((_, i) => i % 2 === 1)];

  useGSAP(
    () => {
      if (reduce) return undefined;
      const el = root.current;

      const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
      intro
        .from('[data-word]', { yPercent: 115, duration: 1.2, stagger: 0.055 })
        .from('[data-rise]', { y: 20, opacity: 0, duration: 1, stagger: 0.08 }, 0.35)
        .from('[data-marquee]', { y: 28, opacity: 0, duration: 1.2, stagger: 0.12 }, 0.55);
      el.querySelectorAll('[data-count]').forEach((node) => {
        const counter = { v: 0 };
        intro.to(
          counter,
          {
            v: Number(node.dataset.count),
            duration: 1.8,
            ease: 'power3.out',
            onUpdate: () => {
              node.textContent = String(Math.round(counter.v));
            },
          },
          0.45
        );
      });

      // Endless rows at one constant, readable speed. xPercent -50 moves
      // exactly one copy of the items, so the loop has no visible seam.
      // Speed is in pixels per second (not a fixed duration), so both rows
      // glide at the same pace whatever their length. Nothing else touches
      // them: no scroll boost, no direction flips, no hover slow-down.
      const loops = gsap.utils.toArray('[data-track]', el).map((track) => {
        const forward = track.dataset.dir === '1';
        const tween = gsap.fromTo(
          track,
          { xPercent: forward ? -50 : 0 },
          { xPercent: forward ? 0 : -50, duration: 1, ease: 'none', repeat: -1 }
        );
        return { track, tween };
      });
      // Size the loop from the row's real width; redo it once web fonts have
      // settled (chip widths change slightly), keeping the current position.
      const pace = () =>
        loops.forEach(({ track, tween }) => {
          const oneCopy = track.scrollWidth / 2;
          if (oneCopy > 0) tween.duration(oneCopy / MARQUEE_SPEED);
        });
      pace();
      document.fonts?.ready.then(pace);

      // As the hero scrolls away, the copy drifts up and fades a little.
      gsap.to('[data-hero-copy]', {
        yPercent: -14,
        opacity: 0.25,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true },
      });

      return undefined;
    },
    { scope: root, dependencies: [reduce] }
  );

  return (
    <section ref={root} aria-labelledby="companies-title" className="relative overflow-hidden border-b border-line" style={{ background: HERO_BG }}>

      <div data-hero-copy className="relative mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20 lg:pt-24">
        <p data-rise className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-text-2">
          <span aria-hidden="true" className="h-px w-8 bg-[#0F9487]" />
          Companies
        </p>

        <h1 id="companies-title" className="mt-6 max-w-4xl font-display text-[2.6rem] font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-[4.4rem]">
          {HEADING.map((line) => (
            <span key={line.text} className={`block ${line.tone}`}>
              {/* Each word rises out of its own mask; plain spaces between
                  the masks keep normal line wrapping. */}
              {line.text.split(' ').map((word, i) => (
                <Fragment key={`${word}-${i}`}>
                  {i > 0 && ' '}
                  <span className="inline-block overflow-hidden pb-[0.1em] -mb-[0.1em] align-bottom">
                    <span data-word className="inline-block">
                      {word}
                    </span>
                  </span>
                </Fragment>
              ))}
            </span>
          ))}
        </h1>

        <p data-rise className="mt-6 max-w-xl text-lg leading-relaxed text-text-2">
          The startups and data vendors selling RL environments, evals, human and training data to the labs: what they
          sell, where they're based and the benchmarks they've published.
        </p>

        <div data-rise className="mt-9 flex flex-wrap items-end gap-x-10 gap-y-6">
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            {COUNTERS.map((c) => (
              <div key={c.label} className="min-w-[6.5rem] border-l border-ink/15 pl-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-text-2">{c.label}</dt>
                <dd data-count={c.value} className="mt-1 font-display text-4xl font-semibold tabular-nums tracking-tight text-ink">
                  {c.value}
                </dd>
              </div>
            ))}
          </dl>
          <button
            type="button"
            onClick={onBrowse}
            className="group inline-flex h-11 items-center gap-2 rounded-full bg-brand-navy px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(59,79,128,0.8)] transition-colors hover:bg-brand-navy-light cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
          >
            Browse the directory
            <ArrowDownIcon aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
          </button>
        </div>
      </div>

      {/* Logo rows. Decorative shortcuts (every company is in the directory
          below), so they stay out of the tab order and the a11y tree. */}
      <div aria-hidden="true" className="relative mt-12 space-y-3 pb-8 sm:mt-14 sm:pb-10">
        {rows.map((row, r) => (
          <div
            key={r}
            data-marquee
            className={`relative [mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)] ${
              reduce ? 'overflow-x-auto px-[7%] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'overflow-hidden'
            }`}
          >
            {/* Two copies of the row make the loop seamless; with reduced
                motion the row is still and simply scrolls sideways. */}
            <div data-track data-dir={r === 0 ? '-1' : '1'} className="flex w-max">
              {(reduce ? row : [...row, ...row]).map((c, i) => (
                <button
                  key={`${c.id}-${i}`}
                  type="button"
                  tabIndex={-1}
                  onClick={() => onPick(c.id)}
                  className="mr-3 inline-flex shrink-0 items-center gap-2.5 rounded-full border border-white/70 bg-white/65 py-1.5 pl-1.5 pr-4 text-sm font-semibold text-ink shadow-[0_6px_18px_-12px_rgba(22,30,54,0.35)] backdrop-blur-sm transition-[background-color,translate] duration-300 hover:-translate-y-0.5 hover:bg-white cursor-pointer"
                >
                  <CompanyLogo company={c} size={28} radius={999} />
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
