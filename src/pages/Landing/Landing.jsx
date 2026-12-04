import { useAppAuth } from "../../context/AuthContext";
import { useNavigate, Link } from "react-router";
import { useEffect, useRef, useState } from "react";
import { motion as Motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { track } from "../../lib/analytics";
import { EVENTS } from "../../lib/analytics-events";
import { ArrowRightIcon, ArrowUpRightIcon } from "@heroicons/react/24/outline";
import { Check, ImageSquare, Microphone, Robot, Stack, TextAa, VideoCamera, Waveform } from "@phosphor-icons/react";
import SEO from "../../components/SEO";
import HeroGlobe3D from "../../components/landing/HeroGlobe3D";
import { Magnetic, RevealHeading, ScrollWords } from "../../components/landing/motion";
import { useMediaQuery } from "../../hooks/useViewport";
import { listPublicJobs } from "../../api/jobs";
import { formatJobPay } from "../../lib/platformFormat";
import AgentConnect from "../../components/agent/AgentConnect";
import {
  ADZZAT_LABS_URL,
  DATASET_HEADLINE,
  DATASET_MODALITIES,
  DATASET_PROVIDER_NOTE,
  DATASET_SUBHEAD,
} from "../../lib/datasets";

// Landing-page FAQ. Answers double as Schema.org FAQPage entries — when
// approved by Google, the SERP shows the question under our result with
// a click-to-expand answer. Keep answers short (~280 chars) and the visible
// text identical to the schema (Google penalizes mismatched/hidden FAQs).
const LANDING_FAQ = [
  {
    q: 'What kind of AI roles can I find on Adzzat?',
    a: 'Adzzat curates remote roles for AI engineers, machine-learning researchers, data scientists, applied scientists, and ML platform engineers — across foundation models, applied AI, robotics, and AI ops.',
  },
  {
    q: 'Are Adzzat jobs remote?',
    a: 'Most roles on Adzzat are fully remote and globally open. Some include a preferred timezone or hybrid option; each posting states the work-location requirements clearly.',
  },
  {
    q: 'Is Adzzat free for job seekers?',
    a: 'Yes. Browsing roles, applying, and using the AI-talent matching is free for candidates. Adzzat earns from companies hiring through the platform.',
  },
  {
    q: 'How does the application process work?',
    a: 'Sign up once, complete a short profile (work auth, availability, resume), and you can apply to any role in under 30 seconds. We re-use your saved details across applications so you never re-fill them.',
  },
  {
    q: 'How are roles vetted?',
    a: 'Each company on Adzzat is reviewed for legitimacy and active hiring intent. We surface verified-employer badges on the listing so candidates can prioritize trusted teams.',
  },
  {
    q: 'What is Adzzat?',
    a: 'The leading aggregator for remote AI training jobs and off-the-shelf datasets from providers worldwide.',
  },
  {
    q: 'Who lists jobs on Adzzat?',
    a: 'AI labs, research organizations, and companies looking for training talent.',
  },
  {
    q: 'What datasets are available?',
    a: 'Text, image, video, audio, speech, multimodal, and robotics data from providers across domains.',
  },
];

const LANDING_FAQ_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: LANDING_FAQ.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
};

// Trust stats — the three numbers behind the positioning line: roles we
// aggregate, datasets we aggregate, partners supplying both.
const HERO_STATS = [
  { value: '10k+', label: 'Roles' },
  { value: '50k+', label: 'Datasets' },
  { value: '450+', label: 'Partners' },
];

// How-it-works — maps to the real product loop (profile → match → apply).
const STEPS = [
  { title: 'Build your profile once', desc: 'Add your skills, experience, resume, and availability a single time — no re-filling forms for every role.' },
  { title: 'Get matched to roles', desc: 'We surface remote AI roles that fit your skills, each with a match score so you can prioritise the best fits.' },
  { title: 'Apply in seconds', desc: 'Your saved details autofill every application, so you can apply to top AI labs in a single click.' },
];

const LANDING_JOB_COUNT = 6;
const LANDING_FETCH_LIMIT = 10;
const HERO_HEADING_TEXT = 'Where talent fuels AI';
const HERO_HEADING_LIGHT_TEXT = 'Where talent';
const HERO_TYPE_SPEED_MS = 60;
const HERO_TYPE_START_DELAY_MS = 250;
// When the last character lands (first char at the start delay, then one
// per tick). The SVG fallback globe spins for exactly this long.
const HERO_TYPE_DURATION_MS =
  HERO_TYPE_START_DELAY_MS + (HERO_HEADING_TEXT.length - 1) * HERO_TYPE_SPEED_MS;

/* Brand gradients, unchanged from the design. */
// Hero: periwinkle (#819CE0) → teal (#0F9487) wash.
const HERO_BG = "linear-gradient(180deg, rgba(129,156,224,0.50) 0%, rgba(129,156,224,0.30) 55%, rgba(15,148,135,0.20) 100%)";
// Stats strip under the hero (mobile/tablet): subtle all-teal wash.
const STATS_BG = "linear-gradient(180deg, rgba(15,148,135,0.18) 0%, rgba(15,148,135,0.14) 50%, rgba(15,148,135,0.20) 100%)";
// Positioning band: solid navy → teal at 30%.
const BAND_BG = "linear-gradient(180deg, #3B4F80 0%, rgba(15,148,135,0.30) 100%)";
// Final CTA heading: navy → teal text.
const CTA_TEXT_BG = "linear-gradient(180deg, #3B4F80 0%, #0F9487 100%)";
// Hover washes: a soft version of the hero gradient.
const STEP_FILL = 'linear-gradient(180deg, rgba(129,156,224,0.30) 0%, rgba(129,156,224,0.18) 55%, rgba(15,148,135,0.14) 100%)';
const ROW_FILL = 'linear-gradient(90deg, rgba(129,156,224,0.20) 0%, rgba(129,156,224,0.10) 45%, rgba(15,148,135,0.10) 80%, rgba(15,148,135,0) 100%)';
const RAIL_FILL = 'linear-gradient(180deg, #819CE0 0%, #0F9487 100%)';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Landing() {
  const { user, isLoaded, isComplete } = useAppAuth();
  const navigate = useNavigate();
  const [latestJobs, setLatestJobs] = useState(null); // null = loading
  // Reduced motion: the headline starts complete instead of typing.
  const [skipTyping] = useState(prefersReducedMotion);
  const [displayedHeroHeading, setDisplayedHeroHeading] = useState(skipTyping ? HERO_HEADING_TEXT : '');
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    track(EVENTS.LANDING_VIEWED, {
      referrer: document.referrer ? new URL(document.referrer).host : '',
      utm_source: params.get('utm_source') || '',
      utm_medium: params.get('utm_medium') || '',
      utm_campaign: params.get('utm_campaign') || '',
      ref_present: !!params.get('ref'),
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { jobs } = await listPublicJobs({ limit: LANDING_FETCH_LIMIT, offset: 0 });
        if (cancelled) return;
        setLatestJobs(Array.isArray(jobs) ? jobs.slice(0, LANDING_JOB_COUNT) : []);
      } catch {
        if (!cancelled) setLatestJobs([]);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (skipTyping) return undefined;

    let timeoutId;
    let currentIndex = 0;

    const typeNextCharacter = () => {
      currentIndex += 1;
      setDisplayedHeroHeading(HERO_HEADING_TEXT.slice(0, currentIndex));

      if (currentIndex < HERO_HEADING_TEXT.length) {
        timeoutId = window.setTimeout(typeNextCharacter, HERO_TYPE_SPEED_MS);
      }
    };

    const startTimer = window.setTimeout(typeNextCharacter, HERO_TYPE_START_DELAY_MS);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(timeoutId);
    };
  }, [skipTyping]);

  const navigateWithCta = (path, cta) => {
    track(EVENTS.LANDING_CTA_CLICKED, { cta, target_path: path });
    navigate(path);
  };

  const headingDone = displayedHeroHeading === HERO_HEADING_TEXT;
  const [datasetLead, datasetRest] = splitHeadline(DATASET_HEADLINE, ' aggregated');

  return (
    <main className="landing relative bg-white text-ink selection:bg-match-soft selection:text-match-ink">
      <SEO
        title="Remote AI training jobs and off-the-shelf datasets"
        description="The leading aggregator for remote AI training jobs, plus off-the-shelf text, image, video, audio, speech, multimodal, and robotics datasets from providers worldwide."
        canonical="/"
        jsonLd={[LANDING_FAQ_JSONLD]}
      />

      {/* ── Hero + stats — fills the viewport on landing ──
          Two stacked gradient regions per the design: the hero carries a
          periwinkle (#819CE0) → teal (#0F9487) wash; the stats strip at the
          bottom (phones/tablets) carries a subtle all-teal wash. */}
      <div className="relative border-b border-line overflow-hidden min-h-screen flex flex-col">
        <section className="relative isolate flex-1 flex items-center" style={{ background: HERO_BG }}>
          {/* Slowly drifting glows behind everything (.gradient-drift). */}
          <div aria-hidden="true" className="gradient-drift" />

          <div className="relative w-full mx-auto max-w-6xl px-6 lg:px-8 pt-32 sm:pt-36 pb-12">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left: eyebrow → headline → copy → CTA, stacked. Sits above
                  the globe canvas, whose bleed (halo, intro dot cloud) can
                  reach into this column. */}
              <div className="relative z-20 lg:col-span-7">
                <Eyebrow>AI talent network</Eyebrow>

                <h1
                  className="mt-7 font-display text-[2.75rem] leading-[1.0] sm:text-6xl lg:text-[4.75rem] xl:text-[5.25rem] lg:leading-[0.95] tracking-tight text-ink"
                  aria-label="Where talent fuels AI"
                >
                  <HeroHeadingText displayedText={displayedHeroHeading} />
                </h1>

                <p className="mt-7 text-lg text-text-2 leading-relaxed max-w-md">
                  The leading aggregator for remote AI training jobs. Plus
                  off-the-shelf datasets from providers worldwide.
                </p>

                <div className="mt-8 flex flex-col sm:flex-row gap-3 min-h-[52px]">
                  {!isLoaded ? (
                    <div className="h-12 w-[140px] flex items-center" role="status" aria-live="polite" aria-label="Loading actions">
                      <div className="w-5 h-5 border-2 border-brand-navy/30 border-t-brand-navy rounded-full animate-spin" />
                    </div>
                  ) : user ? (
                    <>
                      <CtaPrimary onClick={() => navigateWithCta("/home", "go_to_dashboard")}>Go to dashboard</CtaPrimary>
                      <CtaSecondary onClick={() => navigateWithCta("/explore", "explore_jobs_authed")}>Explore jobs</CtaSecondary>
                      {!isComplete && (
                        <CtaSecondary onClick={() => navigateWithCta("/onboarding", "finish_setup")}>Finish setup</CtaSecondary>
                      )}
                    </>
                  ) : (
                    <>
                      <CtaPrimary onClick={() => navigateWithCta("/explore", "start_working")}>Start working</CtaPrimary>
                      {/* Was a second "Explore roles" button pointing at the
                          same /explore route; the two sides of the product
                          (jobs, datasets) now get one CTA each. */}
                      {/* Datasets page temporarily hidden (route commented out in App.jsx). */}
                      {/* <CtaSecondary onClick={() => navigateWithCta("/datasets", "browse_datasets_hero")}>Browse datasets</CtaSecondary> */}
                    </>
                  )}
                </div>

                {/* Use Adzzat from an AI assistant (setup steps in a dialog). */}
                <AgentConnect className="mt-6 max-w-xl" />
              </div>

              {/* Right: interactive globe with orbit ring + stat chips
                  (decorative). Phones/tablets get a compact globe under
                  the copy, without chips: the stats strip below carries
                  the numbers there. */}
              <div className="lg:col-span-5 flex justify-center lg:justify-end lg:-mr-4 xl:-mr-10">
                {isDesktop ? (
                  <HeroGlobe3D stats={HERO_STATS} settled={headingDone} spinMs={HERO_TYPE_DURATION_MS} />
                ) : (
                  <div className="w-full max-w-[340px] sm:max-w-[400px]">
                    <HeroGlobe3D compact settled={headingDone} spinMs={HERO_TYPE_DURATION_MS} />
                  </div>
                )}
              </div>
            </div>
          </div>

          <ScrollCue />
        </section>

        {/* ── Trust stats — anchored to the bottom of the full-height hero ──
            Mobile/tablet only: from lg up the same numbers sit on the hero
            globe as chips, so showing them here too would repeat them. */}
        <section className="relative shrink-0 lg:hidden" style={{ background: STATS_BG }}>
          <div className="mx-auto max-w-6xl px-6 lg:px-8 grid grid-cols-3 divide-x divide-line/70 border-t border-line/60">
            {HERO_STATS.map((s) => (
              <div key={s.label} className="pt-7 pb-10 sm:pt-9 sm:pb-14 px-2 sm:px-6 text-center">
                <div className="font-display text-3xl sm:text-4xl font-semibold text-brand-navy tabular-nums">{s.value}</div>
                <div className="mt-1.5 text-sm font-medium text-text-2">{s.label}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <HowItWorks />

      {/* ── Open roles (curated index) ── */}
      <section className="relative border-b border-line">
        <div className="mx-auto max-w-6xl px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>Open roles</Eyebrow>
              <RevealHeading className="font-display mt-4 text-3xl sm:text-4xl font-semibold text-brand-navy tracking-tight">
                Latest AI engineering roles
              </RevealHeading>
            </div>
            <Link to="/explore" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-brand-navy transition rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-navy">
              View all roles <ArrowRightIcon className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          {latestJobs?.length > 0 && (
            <div aria-hidden="true" className="mt-10 hidden sm:grid grid-cols-[1.5rem_minmax(0,1fr)_auto_1rem] gap-6 px-3 pb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-text-3">
              <span>No.</span>
              <span>Role</span>
              <span className="text-right">Pay</span>
              <span />
            </div>
          )}

          <div className={`${latestJobs?.length > 0 ? 'sm:mt-0' : ''} mt-10 border-t border-line`}>
            {latestJobs === null
              ? Array.from({ length: LANDING_JOB_COUNT }).map((_, i) => (
                  <div key={`sk-${i}`} className="flex items-center gap-4 py-5 border-b border-line animate-pulse" aria-hidden="true">
                    <div className="hidden sm:block h-4 w-6 bg-canvas-2 rounded" />
                    <div className="flex-1"><div className="h-4 w-2/5 bg-canvas-2 rounded mb-2" /><div className="h-3 w-1/4 bg-canvas-2 rounded" /></div>
                    <div className="h-4 w-16 bg-canvas-2 rounded" />
                  </div>
                ))
              : latestJobs.length > 0
              ? latestJobs.map((job, i) => {
                  const pay = formatJobPay(job) || job.salaryRange;
                  const company = job.companyRef?.name || job.company || 'Adzzat partner';
                  return (
                    <Link
                      key={job.id}
                      to={`/jobs/${job.id}`}
                      onClick={() => track(EVENTS.LANDING_CTA_CLICKED, { cta: "latest_jobs_row", target_path: `/jobs/${job.id}` })}
                      className="group relative isolate flex items-center gap-4 sm:gap-6 px-3 py-5 border-b border-line no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
                    >
                      <span aria-hidden="true" className="row-sweep absolute inset-0 -z-10" style={{ background: ROW_FILL }} />
                      <span className="hidden sm:block font-display text-sm font-semibold text-match-ink tabular-nums w-6 shrink-0">{String(i + 1).padStart(2, '0')}</span>
                      <div className="min-w-0 flex-1 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 motion-reduce:group-hover:translate-x-0">
                        <h3 className="font-display text-base sm:text-lg font-semibold text-ink group-hover:text-brand-navy transition truncate">{job.title}</h3>
                        <p className="text-sm text-text-2 truncate mt-0.5">{company}{job.location ? ` · ${job.location}` : ''}</p>
                      </div>
                      {pay && <span className="hidden sm:block font-display text-sm font-semibold text-ink whitespace-nowrap">{pay}</span>}
                      <ArrowUpRightIcon className="w-4 h-4 text-text-3 group-hover:text-match-ink group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition shrink-0" />
                    </Link>
                  );
                })
              : (
                <Link to="/explore" className="group relative isolate flex items-center justify-between gap-4 px-3 py-6 border-b border-line no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy">
                  <span aria-hidden="true" className="row-sweep absolute inset-0 -z-10" style={{ background: ROW_FILL }} />
                  <div className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 motion-reduce:group-hover:translate-x-0">
                    <h3 className="font-display text-lg font-semibold text-ink group-hover:text-brand-navy transition">New roles drop daily</h3>
                    <p className="text-sm text-text-2 mt-0.5">Curated AI engineering opportunities — visit Explore for the live feed.</p>
                  </div>
                  <ArrowRightIcon className="w-5 h-5 text-text-2 group-hover:text-match-ink group-hover:translate-x-0.5 transition shrink-0" />
                </Link>
              )}
          </div>
        </div>
      </section>

      {/* ── Datasets (second half of the aggregator: jobs + data) ──
          Sits after Open roles so the jobs surface stays the primary
          conversion path and datasets read as the "plus" in the hero
          line. The third-party-provider note is not optional garnish:
          Adzzat aggregates other providers' data, and custom collection
          is a separate business (Adzzat Labs). */}
      <ScrollPinnedChips>
        {(chips) => (
        <div className="w-full mx-auto max-w-6xl px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-5">
            <Eyebrow>Datasets</Eyebrow>
            <RevealHeading className="font-display mt-4 text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-tight leading-[1.08]">
              <span className="text-brand-navy">{datasetLead}</span>
              {datasetRest && <span className="text-text-3">{datasetRest}</span>}
            </RevealHeading>
          </div>
          <div className="lg:col-span-7 lg:col-start-6 lg:pt-10">
            <p className="text-xl text-text-2 leading-relaxed max-w-xl">{DATASET_SUBHEAD}</p>

            {chips(DATASET_MODALITIES)}

            {/* Datasets page temporarily hidden (route commented out in App.jsx). */}
            {/* <div className="mt-9">
              <button
                onClick={() => navigateWithCta("/datasets", "browse_datasets_section")}
                className="inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navy-light transition cursor-pointer"
              >
                Browse datasets <ArrowRightIcon className="w-[18px] h-[18px]" />
              </button>
            </div> */}

            <p className="mt-6 text-sm text-text-3 max-w-xl">
              {DATASET_PROVIDER_NOTE} Looking for custom data?{' '}
              <a
                href={ADZZAT_LABS_URL}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-brand-navy hover:text-brand-navy-light transition underline-offset-4 hover:underline rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
              >
                Visit adzzatlabs.com
              </a>
            </p>
          </div>
        </div>
        )}
      </ScrollPinnedChips>

      <PositioningBand />

      {/* ── FAQ (two-column ruled accordion) ── */}
      <section className="relative border-b border-line">
        <div className="mx-auto max-w-6xl px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-8 lg:gap-12" aria-labelledby="landing-faq-heading">
          <div className="lg:col-span-4">
            <Eyebrow>FAQ</Eyebrow>
            <RevealHeading id="landing-faq-heading" className="font-display mt-4 text-3xl sm:text-4xl font-semibold tracking-tight">
              <span className="text-brand-navy">Questions,</span> <span className="text-text-3">answered</span>
            </RevealHeading>
          </div>
          <div className="lg:col-span-8 border-t border-line">
            {LANDING_FAQ.map(({ q, a }) => (
              <details key={q} className="faq-item group border-b border-line [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between gap-6 py-5 list-none rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy">
                  <span className="font-display text-base sm:text-lg font-semibold text-ink transition-colors group-hover:text-brand-navy">{q}</span>
                  <span
                    aria-hidden="true"
                    className="relative h-4 w-4 shrink-0 text-text-2 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-45 group-open:text-brand-navy"
                  >
                    <span className="absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 rounded bg-current" />
                    <span className="absolute top-0 bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 rounded bg-current" />
                  </span>
                </summary>
                <p className="pb-5 -mt-1 text-text-2 leading-relaxed max-w-2xl">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA (flat, confident) ── */}
      <section className="relative border-b border-line">
        <div className="mx-auto max-w-6xl px-6 lg:px-8 py-20 sm:py-28 grid lg:grid-cols-12 gap-8 items-end">
          <RevealHeading
            className="lg:col-span-8 font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.02]"
            innerClassName="bg-clip-text text-transparent"
            innerStyle={{
              backgroundImage: CTA_TEXT_BG,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Ready to find your<br className="hidden sm:block" /> next AI role?
          </RevealHeading>
          <div className="lg:col-span-4 lg:text-right">
            <Magnetic>
              <button
                onClick={() => navigateWithCta("/explore", "cta_band_start")}
                className="group inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navy-light hover:shadow-[0_14px_30px_-14px_rgba(59,79,128,0.7)] transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
              >
                Start working <ArrowRightIcon className="w-[18px] h-[18px] transition-transform group-hover:translate-x-0.5" />
              </button>
            </Magnetic>
            <p className="mt-3 text-sm text-text-2">Free for candidates, always.</p>
{/* Hidden for now — may bring back later.
            <Link
              to="/careers"
              onClick={() => track(EVENTS.LANDING_CTA_CLICKED, { cta: "final_cta_careers", target_path: "/careers" })}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-navy hover:text-brand-navy-light transition"
            >
              Careers at Adzzat <ArrowUpRightIcon className="w-4 h-4" />
            </Link>
*/}
          </div>
        </div>
      </section>
    </main>
  );
}

/* ── Bits ── */

// Split a headline into a strong lead and a muted continuation at `marker`
// (copy unchanged; only the colour changes). No marker → one tone.
function splitHeadline(text, marker) {
  const i = text.indexOf(marker);
  return i > 0 ? [text.slice(0, i), text.slice(i)] : [text, ''];
}

function Eyebrow({ children }) {
  return (
    <span className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-text-2">
      <span aria-hidden="true" className="h-px w-7 bg-match" />
      {children}
    </span>
  );
}

function ScrollCue() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-7 hidden lg:block">
      <div className="mx-auto max-w-6xl px-8 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-text-2/80">
        <span className="scroll-cue-line relative block h-px w-10 overflow-hidden bg-ink/15" />
        Scroll
      </div>
    </div>
  );
}

function HeroHeadingText({ displayedText }) {
  const lightText = displayedText.slice(0, HERO_HEADING_LIGHT_TEXT.length);
  const strongText = displayedText.slice(HERO_HEADING_LIGHT_TEXT.length).trimStart();
  const hasAccentPeriod = strongText.endsWith('.');
  const strongTextWithoutPeriod = hasAccentPeriod ? strongText.slice(0, -1) : strongText;
  const hasVisibleStrongText = strongText.length > 0;
  const reservedStrongLine = HERO_HEADING_TEXT.slice(HERO_HEADING_LIGHT_TEXT.length).trimStart();
  // Once the full heading is typed the caret fades out instead of blinking
  // on forever. It stays in the DOM (invisible) so nothing shifts.
  const isComplete = displayedText === HERO_HEADING_TEXT;
  const cursor = (
    <span
      className={`ml-0.5 inline-block h-[0.9em] w-[2px] bg-primary align-baseline ${
        isComplete ? 'opacity-0 transition-opacity duration-700 ease-out' : 'motion-safe:animate-pulse'
      }`}
    />
  );

  return (
    <span aria-hidden="true">
      <span className="relative inline-block font-normal">
        {lightText}
        {!hasVisibleStrongText && (
          <span className="absolute left-full top-[0.08em] ml-0.5 h-[0.9em] w-[2px] bg-primary motion-safe:animate-pulse" />
        )}
      </span>
      <br className="hidden sm:block" />{' '}
      <span className="relative hidden font-bold sm:inline-block">
        <span className="invisible">{reservedStrongLine}</span>
        {strongText && (
          <span className="absolute left-0 top-0 whitespace-nowrap">
            {strongTextWithoutPeriod}
            {hasAccentPeriod && <span className="text-match-ink">.</span>}
            {hasVisibleStrongText && cursor}
          </span>
        )}
      </span>
      <span className="sm:hidden">
        {strongText && (
          <>
            {' '}
            <span className="font-bold">
              {strongTextWithoutPeriod}
              {hasAccentPeriod && <span className="text-match-ink">.</span>}
            </span>
          </>
        )}
        {hasVisibleStrongText && cursor}
      </span>
    </span>
  );
}

/* ── How it works ──
   Heading vertically centred on the left. On the right, the three steps
   sit on a rail that fills periwinkle → teal as the section scrolls
   through the viewport; the step nearest the reading line becomes active
   (its number turns emerald and its little product preview plays). Hover
   still opens the soft gradient card. Reduced motion: rail full, all
   previews in their finished state. */
function HowItWorks() {
  const listRef = useRef(null);
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start 0.75', 'end 0.55'] });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    setActive(Math.min(STEPS.length - 1, Math.max(0, Math.floor(v * STEPS.length))));
  });

  return (
    <section className="relative border-b border-line">
      <div className="w-full mx-auto max-w-6xl px-6 lg:px-8 py-16 sm:py-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 lg:items-center">
          <div className="lg:col-span-4">
            <Eyebrow>How it works</Eyebrow>
            <RevealHeading className="font-display mt-4 text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
              <span className="text-brand-navy">From profile to offer,</span>{' '}
              <span className="text-text-3">without the busywork</span>
            </RevealHeading>
            <p aria-hidden="true" className="mt-6 hidden lg:block font-display text-sm font-semibold tabular-nums text-text-3">
              <span className="text-match-ink">{String(active + 1).padStart(2, '0')}</span>
              <span className="mx-1.5">/</span>
              {String(STEPS.length).padStart(2, '0')}
            </p>
          </div>
          <div ref={listRef} className="relative lg:col-span-8 pl-4 sm:pl-6">
            <span aria-hidden="true" className="absolute left-0 top-3 bottom-3 w-px bg-line" />
            <Motion.span
              aria-hidden="true"
              className="absolute left-0 top-3 bottom-3 w-px origin-top"
              style={{ background: RAIL_FILL, scaleY: reduce ? 1 : scrollYProgress }}
            />
            {STEPS.map((step, i) => (
              <div key={step.title}>
                {i > 0 && <div aria-hidden="true" className="mx-5 sm:mx-6 h-px bg-line" />}
                <StepRow index={i} title={step.title} desc={step.desc} active={reduce || i <= active} current={i === active} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* One "How it works" step. On hover a soft version of the hero's
   periwinkle → teal wash opens from the row's horizontal centre line out
   to its top and bottom edges (clip-path reveal, so the gradient never
   stretches). Text stays dark on the wash.

   The card is inset 6px from the row's top and bottom, so it always sits
   between the divider lines. The "pop" is a scale about the card's centre
   (≈2px of growth, well inside that gap) plus a soft shadow and a 2px lift
   of the content, so nothing crosses a divider.
   `active` plays the step's preview; `current` marks the step in view. */
const STEP_EASE = 'ease-[cubic-bezier(0.22,1,0.36,1)]';
const STEP_PREVIEWS = [ProfilePreview, MatchPreview, ApplyPreview];

function StepRow({ index, title, desc, active, current }) {
  const Preview = STEP_PREVIEWS[index];
  return (
    <div data-on={active ? 'true' : 'false'} className="group relative px-5 sm:px-6 py-6 sm:py-7">
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 inset-y-1.5 transition-[scale] duration-500 ${STEP_EASE} group-hover:scale-[1.015] motion-reduce:group-hover:scale-100`}
      >
        {/* Shadow: its own layer so the clip-path reveal can't cut it off */}
        <span
          className={`absolute inset-0 rounded-2xl opacity-0 shadow-[0_10px_24px_-16px_rgba(40,56,110,0.4)] transition-opacity duration-500 ${STEP_EASE} group-hover:opacity-100`}
        />
        <span
          className={`absolute inset-0 rounded-2xl [clip-path:inset(50%_0_50%_0)] group-hover:[clip-path:inset(0_0_0_0)] transition-[clip-path] duration-500 ${STEP_EASE}`}
          style={{ background: STEP_FILL }}
        />
      </span>
      <div className={`relative transition-[translate] duration-500 ${STEP_EASE} group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-y-0 grid grid-cols-[2.5rem_1fr] sm:grid-cols-[3.5rem_1fr] lg:grid-cols-[3.5rem_1fr_12.5rem] gap-x-4 lg:gap-x-6 gap-y-2 items-center`}>
        <span
          className={`self-start font-display text-xl sm:text-2xl font-semibold tabular-nums transition-colors duration-500 ${
            current || active ? 'text-match-ink' : 'text-text-3'
          }`}
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <div>
          <h3 className="font-display text-lg font-semibold text-brand-navy">{title}</h3>
          <p className="mt-1.5 max-w-md text-text-2 leading-relaxed transition-colors duration-500 group-hover:text-ink/85">{desc}</p>
        </div>
        {Preview && (
          <div aria-hidden="true" className="hidden lg:block">
            <Preview />
          </div>
        )}
      </div>
    </div>
  );
}

/* Step previews: tiny, illustrative product fragments (not data). Each
   plays when its row is active or hovered, via the row's data-on flag. */
const PREVIEW_CARD = 'rounded-xl border border-line bg-white/85 p-3 shadow-soft backdrop-blur-sm transition-[translate,box-shadow] duration-500 group-hover:-translate-y-0.5 group-hover:shadow-soft-lg';
const PLAY = `duration-700 ${STEP_EASE} motion-reduce:transition-none`;

function ProfilePreview() {
  return (
    <div className={PREVIEW_CARD}>
      <div className="flex items-center gap-2.5">
        <span className="h-7 w-7 shrink-0 rounded-full" style={{ background: 'linear-gradient(135deg, #819CE0 0%, #0F9487 100%)' }} />
        <div className="flex-1 space-y-1.5">
          <span className="block h-1.5 w-3/4 rounded-full bg-ink/15" />
          <span className="block h-1.5 overflow-hidden rounded-full bg-ink/10">
            <span className={`block h-full w-full origin-left scale-x-[0.3] rounded-full bg-brand-navy/55 transition-transform ${PLAY} group-hover:scale-x-100 group-data-[on=true]:scale-x-100`} />
          </span>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {['Python', 'PyTorch', 'LLMs'].map((tag, i) => (
          <span
            key={tag}
            className={`rounded-full bg-navy-tint px-2 py-0.5 text-[10px] font-semibold text-brand-navy opacity-40 transition-opacity ${PLAY} group-hover:opacity-100 group-data-[on=true]:opacity-100`}
            style={{ transitionDelay: `${150 + i * 90}ms` }}
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

function MatchPreview() {
  return (
    <div className={`${PREVIEW_CARD} flex items-center gap-3`}>
      <svg viewBox="0 0 36 36" className="h-10 w-10 shrink-0 -rotate-90">
        <circle cx="18" cy="18" r="15" fill="none" stroke="#E6E9EF" strokeWidth="3.5" />
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke="#12B886"
          strokeWidth="3.5"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray="100"
          className={`[stroke-dashoffset:88] transition-[stroke-dashoffset] ${PLAY} duration-1000 group-hover:[stroke-dashoffset:8] group-data-[on=true]:[stroke-dashoffset:8]`}
        />
      </svg>
      <div className="min-w-0">
        <span className="block text-[13px] font-semibold text-ink">92% match</span>
        <span className="block truncate text-[11px] text-text-3">ML Engineer · Remote</span>
      </div>
    </div>
  );
}

function ApplyPreview() {
  return (
    <div className={PREVIEW_CARD}>
      <span className="block h-1.5 w-2/3 rounded-full bg-ink/15" />
      <span className="mt-1.5 block h-1.5 w-1/3 rounded-full bg-ink/10" />
      <span className="mt-3 relative block h-8 overflow-hidden rounded-lg text-[12px] font-bold text-white">
        <span className={`absolute inset-0 flex items-center justify-center bg-brand-navy transition-transform ${PLAY} group-hover:-translate-y-full group-data-[on=true]:-translate-y-full`}>
          Apply
        </span>
        <span className={`absolute inset-0 flex items-center justify-center gap-1 bg-match-strong translate-y-full transition-transform ${PLAY} group-hover:translate-y-0 group-data-[on=true]:translate-y-0`}>
          <Check size={13} weight="bold" /> Applied
        </span>
      </span>
    </div>
  );
}

/* ── Positioning band ──
   Navy → teal band (design gradient). The statement brightens word by word
   as it scrolls through, and a faint wireframe globe — the hero's motif —
   turns slowly with the scroll behind it. */
function PositioningBand() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const rotate = useTransform(scrollYProgress, [0, 1], [-28, 28]);

  return (
    <section ref={ref} data-nav-dark="0.6" className="relative isolate overflow-hidden lg:min-h-[85vh] lg:flex lg:items-center" style={{ background: BAND_BG }}>
      {/* Drifting glows; data-nav-dark turns the header white over this band. */}
      <div aria-hidden="true" className="gradient-drift gradient-drift--dark" />
      <Motion.svg
        aria-hidden="true"
        viewBox="-50 -50 100 100"
        className="pointer-events-none absolute right-[-18rem] top-1/2 -translate-y-1/2 h-[44rem] w-[44rem] text-white/[0.14] sm:right-[-12rem]"
        style={{ rotate: reduce ? 0 : rotate }}
      >
        <WireGlobe />
      </Motion.svg>
      <div className="relative w-full mx-auto max-w-6xl px-6 lg:px-8 py-24">
        {/* Reveal runs from the moment the statement comes into view until
            the whole band fits on screen, so the sentence is complete
            exactly when the section is fully visible. */}
        <ScrollWords
          fitRef={ref}
          className="font-display text-3xl sm:text-4xl lg:text-[3.5rem] lg:leading-[1.12] font-medium text-white max-w-5xl tracking-tight"
          text="The people building frontier AI shouldn't have to chase job boards. Adzzat is where they find their next role — and where the labs find them."
        />
      </div>
    </section>
  );
}

// Orthographic wireframe: outline, meridians every 30°, parallels every 30°.
function WireGlobe() {
  const R = 48;
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke">
      <circle r={R} />
      {[30, 60].map((deg) => (
        <ellipse key={`m${deg}`} rx={R * Math.cos((deg * Math.PI) / 180)} ry={R} vectorEffect="non-scaling-stroke" />
      ))}
      <line x1="0" y1={-R} x2="0" y2={R} vectorEffect="non-scaling-stroke" />
      {[-60, -30, 0, 30, 60].map((deg) => {
        const y = R * Math.sin((deg * Math.PI) / 180);
        const half = R * Math.cos((deg * Math.PI) / 180);
        return <line key={`p${deg}`} x1={-half} y1={y} x2={half} y2={y} strokeDasharray={deg === 0 ? undefined : '2 3'} vectorEffect="non-scaling-stroke" />;
      })}
    </g>
  );
}

/* Datasets section, pinned while the visitor scrolls. The section sticks
   to the viewport for an extra PIN_EXTRA_VH of scrolling. Scrolling it
   into place *triggers* the modality chips, which then glide in from the
   right edge of the screen one after another on a fixed clock, so the
   speed is the same however fast or slow the visitor scrolls.

   The slide plays once per page load: after that the chips stay put,
   whether the visitor scrolls back up or leaves and returns to this page
   inside the app. Only a full refresh plays it again.

   Only transform + opacity animate, as CSS transitions written straight to
   the DOM (GPU-composited, no React re-render, no layout). overflow-x: clip
   keeps parked chips from adding a horizontal scrollbar without breaking
   position: sticky.

   Reduced motion: no pin, chips sit in place. */
const PIN_EXTRA_VH = 75; // scroll distance the section stays pinned for
const CHIP_TRIGGER = 0.15; // play once the section's top is within this × vh of the top
const CHIP_DURATION_MS = 1500; // each chip's slide
const CHIP_STAGGER_MS = 120; // gap between chips
const CHIP_EASE = 'cubic-bezier(0.25, 1, 0.5, 1)'; // long, gentle ease-out

const MODALITY_ICONS = {
  Text: TextAa,
  Image: ImageSquare,
  Video: VideoCamera,
  Audio: Waveform,
  Speech: Microphone,
  Multimodal: Stack,
  Robotics: Robot,
};

// Module-level, so it survives in-app navigation and resets only on refresh.
let chipsHavePlayed = false;

const canAnimateChips = () =>
  typeof window !== 'undefined' &&
  !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function ScrollPinnedChips({ children }) {
  const [animate] = useState(canAnimateChips);
  const trackRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const track = trackRef.current;
    const list = listRef.current;
    if (!animate || !track || !list) return undefined;

    const chips = Array.from(list.children);
    let played = false;

    const finish = (instant) => {
      played = true;
      chipsHavePlayed = true;
      play(instant);
      window.removeEventListener('scroll', check);
    };

    // Park every chip just past the right edge of the screen, instantly.
    const park = () => {
      const listLeft = list.getBoundingClientRect().left;
      const vw = document.documentElement.clientWidth;
      chips.forEach((li) => {
        const dx = vw - (listLeft + li.offsetLeft) + 24;
        li.style.transition = 'none';
        li.style.transform = `translate3d(${dx.toFixed(1)}px,0,0)`;
        li.style.opacity = '0';
      });
    };

    // Slide them home on a fixed clock, staggered left to right.
    const play = (instant) => {
      void list.offsetWidth; // commit the parked spot first so the slide always starts from it
      chips.forEach((li, i) => {
        const delay = i * CHIP_STAGGER_MS;
        li.style.transition = instant
          ? 'none'
          : `transform ${CHIP_DURATION_MS}ms ${CHIP_EASE} ${delay}ms, opacity 700ms ease-out ${delay}ms`;
        li.style.transform = 'translate3d(0,0,0)';
        li.style.opacity = '1';
      });
    };

    function check() {
      if (!played && track.getBoundingClientRect().top <= window.innerHeight * CHIP_TRIGGER) {
        finish(false);
      }
    }

    // Keep the parked spot right if the layout changes before it plays.
    const relayout = () => {
      if (!played) park();
    };

    // Already played this page load, or landing at/past the section
    // (reload mid-page, anchor): show the chips in place, no slide.
    if (chipsHavePlayed || track.getBoundingClientRect().top <= window.innerHeight * CHIP_TRIGGER) {
      finish(true);
      return undefined;
    }

    park();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', relayout);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(relayout) : null;
    ro?.observe(list);

    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', relayout);
      ro?.disconnect();
    };
  }, [animate]);

  // Chip hover lifts via the `translate` property, so it composes with the
  // slide-in, which writes `transform` inline.
  const renderChips = (items) => (
    <ul ref={listRef} className="relative mt-10 flex flex-wrap gap-3" aria-label="Dataset modalities">
      {items.map((modality) => {
        const Icon = MODALITY_ICONS[modality];
        return (
          <li
            key={modality}
            className={`group inline-flex items-center gap-3 rounded-full border border-line-2 bg-white py-2.5 pl-2.5 pr-5 text-[15px] font-semibold tracking-[-0.01em] text-ink shadow-soft transition-[translate,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-brand-navy/30 hover:shadow-soft-lg sm:text-base ${
              animate ? 'opacity-0 will-change-transform' : ''
            }`}
          >
            {Icon && (
              <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-navy-tint text-brand-navy transition-colors duration-300 group-hover:bg-match-soft group-hover:text-match-ink">
                <Icon size={16} weight="bold" />
              </span>
            )}
            {modality}
          </li>
        );
      })}
    </ul>
  );

  if (!animate) {
    return (
      <section className="relative border-b border-line">
        {children(renderChips)}
      </section>
    );
  }

  return (
    <div ref={trackRef} className="relative border-b border-line" style={{ height: `calc(100svh + ${PIN_EXTRA_VH}vh)` }}>
      {/* pt clears the fixed 76px nav so the content centres in what's visible */}
      <section className="sticky top-0 h-svh pt-[76px] flex items-center overflow-x-clip">
        {children(renderChips)}
      </section>
    </div>
  );
}

function CtaPrimary({ onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navy-light hover:shadow-[0_14px_30px_-14px_rgba(59,79,128,0.7)] transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
    >
      {children}
      <ArrowRightIcon className="w-[18px] h-[18px] transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

function CtaSecondary({ onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-white text-ink border border-line-2 text-sm font-bold hover:bg-canvas-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
    >
      {children}
    </button>
  );
}
