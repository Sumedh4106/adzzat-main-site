import { useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowRightIcon, ArrowUpRightIcon } from '@heroicons/react/24/outline';
import SEO from '../../components/SEO';
import { track } from '../../lib/analytics';
import { EVENTS } from '../../lib/analytics-events';
import { SITE } from '../../lib/seo';
import {
    ADZZAT_LABS_URL,
    DATASET_HEADLINE,
    DATASET_MODALITIES,
    DATASET_PROVIDER_NOTE,
    DATASET_SUBHEAD,
} from '../../lib/datasets';

/**
 * Public datasets surface — the "plus datasets" half of the landing-page
 * positioning.
 *
 * There is no dataset catalogue in the product yet: no BE endpoints, no
 * inventory, no provider records. So this page does the one thing it can
 * do honestly today — state what modalities the network covers, name the
 * third-party-provider relationship, and route demand to a real inbox
 * instead of a dead "browse" grid. Every link resolves (same rule as the
 * marketing Footer); nothing here pretends to be a live index.
 *
 * When the catalogue lands, this file becomes the index page and the
 * request block below becomes the empty/no-match state.
 */

const DATASET_REQUEST_SUBJECT = 'Dataset request';

const REQUEST_CHECKLIST = [
    'Modality and task — what the data has to teach.',
    'Volume and languages or locales you need covered.',
    'Licensing and provenance constraints for your use case.',
];

export default function Datasets() {
    useEffect(() => {
        track(EVENTS.DATASETS_PAGE_VIEWED, {});
    }, []);

    const mailtoHref = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent(DATASET_REQUEST_SUBJECT)}`;

    return (
        <main className="landing landing-type bg-white text-ink selection:bg-match-soft selection:text-match-ink">
            <SEO
                title="Off-the-shelf AI training datasets"
                description={`${DATASET_SUBHEAD} Text, image, video, audio, speech, multimodal, and robotics data aggregated from providers across domains.`}
                canonical="/datasets"
            />

            {/* ── Hero ── mirrors the landing hero's periwinkle → teal wash so
                the two public surfaces read as one site. */}
            <section
                className="relative border-b border-line overflow-hidden"
                style={{ background: 'linear-gradient(180deg, rgba(129,156,224,0.50) 0%, rgba(129,156,224,0.30) 55%, rgba(15,148,135,0.20) 100%)' }}
            >
                {/* pt-40/44 clears the fixed navbar pill with the same
                    breathing room as the Careers hero. */}
                <div className="mx-auto max-w-6xl px-6 lg:px-8 pt-40 sm:pt-44 pb-16 sm:pb-24">
                    <Eyebrow>Datasets</Eyebrow>
                    <h1 className="font-display mt-6 max-w-4xl text-[2.25rem] leading-[1.08] sm:text-5xl lg:text-6xl lg:leading-[1.05] font-semibold tracking-tight text-ink">
                        {DATASET_HEADLINE}
                    </h1>
                    <p className="mt-6 max-w-xl text-lg leading-relaxed text-text-2">{DATASET_SUBHEAD}</p>
                </div>
            </section>

            {/* ── Modalities ── */}
            <section className="border-b border-line">
                <div className="mx-auto max-w-6xl px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-8 lg:gap-12">
                    <div className="lg:col-span-4">
                        <Eyebrow>Coverage</Eyebrow>
                        <h2 className="font-display mt-4 text-3xl sm:text-4xl font-semibold text-brand-navy tracking-tight leading-tight">
                            Every modality the network covers
                        </h2>
                    </div>
                    <div className="lg:col-span-8 border-t border-line">
                        <ul>
                            {DATASET_MODALITIES.map((modality, i) => (
                                <li
                                    key={modality}
                                    className="grid grid-cols-[2.5rem_1fr] sm:grid-cols-[3.5rem_1fr] gap-x-4 items-baseline py-6 border-b border-line"
                                >
                                    <span className="font-display text-lg sm:text-xl font-semibold text-match-ink tabular-nums">
                                        {String(i + 1).padStart(2, '0')}
                                    </span>
                                    <h3 className="font-display text-lg font-semibold text-brand-navy">{modality}</h3>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-6 text-sm text-text-3 max-w-xl">
                            {DATASET_PROVIDER_NOTE} Looking for custom data?{' '}
                            <a
                                href={ADZZAT_LABS_URL}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-brand-navy hover:text-brand-navy-light transition"
                            >
                                Visit adzzatlabs.com
                            </a>
                        </p>
                    </div>
                </div>
            </section>

            {/* ── Request a dataset ── the working path until the catalogue
                is browsable end-to-end. */}
            <section className="border-b border-line">
                <div className="mx-auto max-w-6xl px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-8 lg:gap-12">
                    <div className="lg:col-span-4">
                        <Eyebrow>Get access</Eyebrow>
                        <h2 className="font-display mt-4 text-3xl sm:text-4xl font-semibold text-brand-navy tracking-tight leading-tight">
                            Tell us what you need
                        </h2>
                    </div>
                    <div className="lg:col-span-8">
                        <p className="max-w-xl text-lg leading-relaxed text-text-2">
                            The catalogue is rolling out provider by provider. Send us the shape of the
                            data you are after and we will point you at the providers that already have it.
                        </p>
                        <ul className="mt-8 border-t border-line max-w-xl">
                            {REQUEST_CHECKLIST.map((item) => (
                                <li key={item} className="border-b border-line py-4 text-text-2 leading-relaxed">
                                    {item}
                                </li>
                            ))}
                        </ul>
                        <a
                            href={mailtoHref}
                            onClick={() => track(EVENTS.DATASETS_REQUEST_CLICKED, { channel: 'email' })}
                            className="mt-9 inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navy-light transition no-underline"
                        >
                            Request a dataset <ArrowUpRightIcon className="w-[18px] h-[18px]" />
                        </a>
                        <p className="mt-3 text-sm text-text-2">
                            Or email <span className="font-semibold text-ink">{SITE.contactEmail}</span> directly.
                        </p>
                    </div>
                </div>
            </section>

            {/* ── Cross-link back to the jobs half of the aggregator ── */}
            <section className="border-b border-line">
                <div className="mx-auto max-w-6xl px-6 lg:px-8 py-16 sm:py-20 grid lg:grid-cols-12 gap-8 items-end">
                    <h2 className="lg:col-span-8 font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-brand-navy">
                        Hiring the people who build the training data?
                    </h2>
                    <div className="lg:col-span-4 lg:text-right">
                        <Link
                            to="/explore"
                            className="inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-white text-ink border border-line-2 text-sm font-bold hover:bg-canvas-2 transition no-underline"
                        >
                            Explore remote AI roles <ArrowRightIcon className="w-[18px] h-[18px]" />
                        </Link>
                    </div>
                </div>
            </section>
        </main>
    );
}

function Eyebrow({ children }) {
    return (
        <span className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-text-2">
            <span aria-hidden="true" className="h-px w-7 bg-match" />
            {children}
        </span>
    );
}
