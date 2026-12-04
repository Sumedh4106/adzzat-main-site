import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import SEO from '../../components/SEO';
import { listBlogs } from '../../api/blog';
import { SITE, absoluteUrl } from '../../lib/seo';
import { gsap, useGSAP } from '../../lib/gsap';
import { useMediaQuery } from '../../hooks/useViewport';
import ArticleIndex from './ArticleIndex';
import BlogClosing from './BlogClosing';
import BlogImage from './BlogImage';
import Eyebrow from './Eyebrow';
import { authorOf, formatDate, postDate, tagsOf, topicOf } from './blogFormat';
import { revealHeading, revealImage } from './blogMotion';
import { HERO_BG, RAIL_FILL, WRAP } from './blogTheme';

const LATEST = 3;

/** Topic in the site's teal small caps, then the date. */
function Meta({ post, className = '' }) {
  const date = formatDate(postDate(post), 'short');
  return (
    <p className={`flex flex-wrap items-center gap-x-2.5 text-[13px] text-text-3 ${className}`}>
      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-match-ink">{topicOf(post)}</span>
      {date && <span aria-hidden="true">·</span>}
      {date && <span className="tabular-nums">{date}</span>}
    </p>
  );
}

/** The newest post: a large photo with the story beside it. */
function Featured({ post }) {
  return (
    <article className="grid gap-8 lg:grid-cols-12 lg:gap-10">
      <Link to={`/blogs/${post.slug}`} tabIndex={-1} aria-hidden="true" className="group block lg:col-span-7">
        <div data-feature-frame className="relative aspect-[16/11] overflow-hidden rounded-2xl border border-line bg-navy-tint">
          <div data-feature-drift className="absolute inset-x-0 -top-[6%] h-[112%]">
            <div className="absolute inset-0 transition-transform duration-[1.4s] ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:scale-[1.03]">
              <BlogImage post={post} eager sizes="(min-width: 1024px) 60vw, 100vw" />
            </div>
          </div>
        </div>
      </Link>
      <div className="flex flex-col justify-end lg:col-span-5">
        <Meta post={post} />
        <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-4xl">
          <Link
            to={`/blogs/${post.slug}`}
            className="transition-colors hover:text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-navy"
          >
            {post.title}
          </Link>
        </h2>
        {post.summary && <p className="mt-4 text-lg leading-relaxed text-text-2">{post.summary}</p>}
        <div className="mt-8 flex items-center justify-between border-t border-line pt-4 text-sm text-text-2">
          <span>{authorOf(post)}</span>
          <Link
            to={`/blogs/${post.slug}`}
            tabIndex={-1}
            aria-hidden="true"
            className="group inline-flex items-center gap-1.5 font-semibold text-brand-navy transition-colors hover:text-brand-navy-light"
          >
            Read article
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function LatestCard({ post }) {
  return (
    <article>
      <Link to={`/blogs/${post.slug}`} className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-navy">
        <div data-card-frame className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-navy-tint">
          <div className="absolute inset-0 transition-transform duration-[1.2s] ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:scale-[1.04]">
            <BlogImage post={post} sizes="(min-width: 1024px) 33vw, 100vw" />
          </div>
        </div>
        <Meta post={post} className="mt-5" />
        <h3 className="mt-2.5 font-display text-xl font-semibold leading-snug tracking-tight text-ink transition-colors group-hover:text-brand-navy">
          {post.title}
        </h3>
        {post.summary && <p className="mt-2.5 line-clamp-2 text-[15px] leading-relaxed text-text-2">{post.summary}</p>}
      </Link>
    </article>
  );
}

function SectionHead({ id, title, aside }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4 border-b border-line pb-4">
      <h2 id={id}><Eyebrow>{title}</Eyebrow></h2>
      {aside && <span className="text-sm tabular-nums text-text-3">{aside}</span>}
    </div>
  );
}

/** A hero figure, styled like the stats on Eshller's List. */
function Stat({ value, label }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-1 text-xs font-semibold uppercase tracking-[0.08em] text-text-2">{label}</dt>
      <dd className="font-display text-3xl font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

export default function BlogIndex() {
  const root = useRef(null);
  const tabsRef = useRef(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTag, setActiveTag] = useState('');
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listBlogs({ limit: 60 });
        if (!cancelled) setPosts(Array.isArray(data) ? data : data?.blogs || []);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const topics = useMemo(() => {
    const counts = new Map();
    posts.forEach((p) => tagsOf(p).forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [posts]);

  const featured = activeTag ? null : posts[0];
  const latest = activeTag ? [] : posts.slice(1, 1 + LATEST);
  const archive = useMemo(
    () => (activeTag ? posts.filter((p) => tagsOf(p).includes(activeTag)) : posts.slice(1 + LATEST)),
    [posts, activeTag],
  );
  const numberOf = (p) => posts.indexOf(p) + 1;
  const updated = formatDate(postDate(posts[0]), 'short');

  // Page title: lines rise out of their masks; the intro copy follows.
  useGSAP(
    (context, contextSafe) => {
      if (reduce) return undefined;
      const stop = revealHeading(root.current.querySelector('[data-title]'), contextSafe, { delay: 0.05 });
      gsap.from('[data-intro]', { autoAlpha: 0, y: 14, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.3 });
      return stop;
    },
    { scope: root, dependencies: [reduce] },
  );

  // Once posts are in: the lead photo wipes open and then drifts with the
  // scroll; the latest covers open as they come into view.
  useGSAP(
    () => {
      if (reduce || loading) return;
      const frame = root.current.querySelector('[data-feature-frame]');
      if (frame) {
        revealImage(frame, { delay: 0.25 });
        gsap.fromTo(
          frame.querySelector('[data-feature-drift]'),
          { yPercent: -4 },
          { yPercent: 4, ease: 'none', scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true } },
        );
      }
      gsap.utils.toArray('[data-card-frame]').forEach((card, i) => {
        revealImage(card, { delay: i * 0.12, scrollTrigger: { trigger: card, start: 'top 88%', once: true } });
      });
    },
    { scope: root, dependencies: [loading, reduce] },
  );

  // The topic underline slides to the active topic.
  useGSAP(
    () => {
      const bar = tabsRef.current?.querySelector('[data-underline]');
      const on = tabsRef.current?.querySelector('[aria-pressed="true"]');
      if (!bar || !on) return;
      gsap.to(bar, { x: on.offsetLeft, width: on.offsetWidth, duration: reduce ? 0 : 0.5, ease: 'power3.out' });
    },
    { dependencies: [activeTag, topics.length, reduce] },
  );

  const pick = (tag) => {
    setActiveTag(tag);
    // Filtering from further down the page: bring the list back into view.
    const top = tabsRef.current?.getBoundingClientRect().top ?? 0;
    if (top <= 77) root.current?.querySelector('[data-results]')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: `${SITE.name} Blog`,
    url: absoluteUrl('/blogs'),
    description: 'Insights on AI training work, data quality, and building a remote AI workforce.',
  };

  const tabClass = (on) =>
    `relative h-12 shrink-0 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy ${
      on ? 'text-brand-navy' : 'text-text-2 hover:text-ink'
    }`;

  return (
    <main ref={root} className="landing landing-type min-h-screen bg-white text-ink">
      <SEO
        title="Blog — insights on AI training work"
        description="Guides and insights on AI training jobs, data quality, RLHF, and building a remote AI workforce — from the Adzzat team."
        canonical="/blogs"
        jsonLd={[jsonLd]}
      />

      {/* Hero: the same periwinkle → teal wash and drifting glows as the
          Landing and Eshller's List heroes. */}
      <header className="relative isolate overflow-hidden border-b border-line" style={{ background: HERO_BG }}>
        <div aria-hidden="true" className="gradient-drift" />
        <div className={`${WRAP} relative pb-12 pt-36 sm:pb-14 sm:pt-40`}>
          <div data-intro>
            <Eyebrow>Adzzat Blog</Eyebrow>
          </div>
          <div className="mt-6 grid items-end gap-6 lg:grid-cols-12 lg:gap-10">
            <h1
              data-title
              className="font-display text-[clamp(3.75rem,10vw,7.5rem)] font-semibold leading-[0.95] tracking-[-0.04em] text-ink lg:col-span-6"
            >
              Blog
            </h1>
            <p data-intro className="max-w-xl text-lg leading-relaxed text-text-2 lg:col-span-6 lg:pb-3">
              How AI training work is done, what labs look for, and how to get better at it. Written by the Adzzat team.
            </p>
          </div>
          {!loading && posts.length > 0 && (
            <dl data-intro className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
              <Stat value={posts.length} label={posts.length === 1 ? 'Article' : 'Articles'} />
              <Stat value={topics.length} label={topics.length === 1 ? 'Topic' : 'Topics'} />
              {updated && <Stat value={updated} label="Last updated" />}
            </dl>
          )}
        </div>
      </header>

      {topics.length > 0 && (
        <nav aria-label="Topics" className="sticky top-[76px] z-30 border-b border-line bg-white/85 backdrop-blur-md">
          <div ref={tabsRef} className={WRAP}>
            <div role="group" aria-label="Filter by topic" className="relative flex gap-7 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button type="button" aria-pressed={activeTag === ''} onClick={() => pick('')} className={tabClass(activeTag === '')}>
                All
              </button>
              {topics.map(([t, n]) => (
                <button key={t} type="button" aria-pressed={activeTag === t} onClick={() => pick(t)} className={tabClass(activeTag === t)}>
                  {t}
                  <sup className="ml-0.5 text-[10px] font-semibold tabular-nums text-match-ink">{n}</sup>
                </button>
              ))}
              <span
                data-underline
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-0 rounded-full"
                style={{ background: RAIL_FILL }}
              />
            </div>
          </div>
        </nav>
      )}

      <div data-results className={`${WRAP} scroll-mt-[125px]`}>
        {loading ? (
          <div aria-hidden="true" className="grid gap-8 pt-12 lg:grid-cols-12">
            <div className="aspect-[16/11] animate-pulse rounded-2xl bg-canvas lg:col-span-7" />
            <div className="space-y-4 self-end lg:col-span-5">
              <div className="h-4 w-1/3 animate-pulse rounded bg-canvas" />
              <div className="h-24 animate-pulse rounded-xl bg-canvas" />
            </div>
          </div>
        ) : error ? (
          <p className="py-24 text-text-2">Couldn’t load articles right now. Please try again later.</p>
        ) : posts.length === 0 ? (
          <div className="py-24">
            <p className="font-display text-3xl font-semibold tracking-tight text-brand-navy">No posts yet</p>
            <p className="mt-2 text-text-2">We’re writing the first ones. Check back soon.</p>
          </div>
        ) : (
          <>
            {featured && (
              <section aria-label="Featured article" className="pt-12 sm:pt-16">
                <Featured post={featured} />
              </section>
            )}

            {latest.length > 0 && (
              <section aria-labelledby="latest-title" className="pt-20 sm:pt-28">
                <SectionHead id="latest-title" title="Latest" />
                <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                  {latest.map((p) => <LatestCard key={p.id ?? p.slug} post={p} />)}
                </div>
              </section>
            )}

            {archive.length > 0 && (
              <section aria-labelledby="archive-title" className={activeTag ? 'pt-12 sm:pt-16' : 'pt-20 sm:pt-28'}>
                <SectionHead
                  id="archive-title"
                  title={activeTag || 'More articles'}
                  aside={`${archive.length} ${archive.length === 1 ? 'article' : 'articles'}`}
                />
                <ArticleIndex posts={archive} numberOf={numberOf} reduce={reduce} />
              </section>
            )}
          </>
        )}
      </div>

      <BlogClosing />
    </main>
  );
}
