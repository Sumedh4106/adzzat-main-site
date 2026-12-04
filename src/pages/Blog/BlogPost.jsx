import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeftIcon, CheckIcon, LinkIcon } from '@heroicons/react/24/outline';
import SEO from '../../components/SEO';
import { getBlogBySlug, listBlogs } from '../../api/blog';
import { sanitizeBlogHtml } from '../../lib/sanitizeBlogHtml';
import { readingTime } from '../../lib/blog/readingTime';
import { extractToc } from '../../lib/blog/toc';
import { buildBlogPostSchema, buildBlogBreadcrumbSchema } from '../../lib/blogSchema';
import { gsap, useGSAP } from '../../lib/gsap';
import { useMediaQuery } from '../../hooks/useViewport';
import ArticleIndex from './ArticleIndex';
import BlogClosing from './BlogClosing';
import BlogImage from './BlogImage';
import Eyebrow from './Eyebrow';
import { authorOf, formatDate, postDate, tagsOf, topicOf } from './blogFormat';
import { revealHeading, revealImage } from './blogMotion';
import { HERO_BG, RAIL_FILL, WRAP } from './blogTheme';

function LoadingState() {
  return (
    <main className="grid min-h-screen place-items-center bg-white pt-36">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-navy/20 border-t-brand-navy" />
    </main>
  );
}

function NotFound() {
  return (
    <main className="landing landing-type min-h-screen bg-white">
      <SEO title="Post not found" noindex />
      <div className={`${WRAP} pb-24 pt-40`}>
        <Eyebrow>Adzzat Blog</Eyebrow>
        <p className="mt-5 font-display text-4xl font-semibold tracking-tight text-brand-navy sm:text-5xl">Post not found</p>
        <p className="mt-3 text-lg text-text-2">This post may have been moved or unpublished.</p>
        <Link
          to="/blogs"
          className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-brand-navy px-7 text-sm font-bold text-white transition hover:bg-brand-navy-light"
        >
          <ArrowLeftIcon aria-hidden="true" className="h-4 w-4" /> Back to the blog
        </Link>
      </div>
    </main>
  );
}

function MetaItem({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-text-2">{label}</dt>
      <dd className="mt-1.5 text-[15px] font-semibold text-ink">{children}</dd>
    </div>
  );
}

function CopyLink() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked (permissions / insecure context): nothing to do.
    }
  };
  const Icon = copied ? CheckIcon : LinkIcon;
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-2 text-sm font-semibold text-brand-navy transition-colors hover:text-brand-navy-light cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
    </button>
  );
}

function BlogPostView({ slug }) {
  const root = useRef(null);
  const articleRef = useRef(null);
  const [post, setPost] = useState(undefined); // undefined=loading, null=not found (true 404)
  const [error, setError] = useState(false); // a fetch/network/5xx failure (NOT a 404)
  const [attempt, setAttempt] = useState(0);
  const [activeId, setActiveId] = useState('');
  const [more, setMore] = useState([]);
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // getBlogBySlug resolves null only on a real 404; other failures throw.
        const data = await getBlogBySlug(slug);
        if (!cancelled) setPost(data);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => { cancelled = true; };
  }, [slug, attempt]);

  // Other posts for "More from the blog". Optional: a failure hides it.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listBlogs({ limit: 4 });
        const list = Array.isArray(data) ? data : data?.blogs || [];
        if (!cancelled) setMore(list.filter((p) => p.slug !== slug).slice(0, 3));
      } catch {
        // Leave it empty.
      }
    })();
    return () => { cancelled = true; };
  }, [slug]);

  // Retry is an event handler (not an effect), so resetting to the loading
  // state synchronously here is fine.
  const retry = () => {
    setError(false);
    setPost(undefined);
    setAttempt((a) => a + 1);
  };

  const html = useMemo(() => (post?.bodyHtml ? sanitizeBlogHtml(post.bodyHtml) : ''), [post]);
  const toc = useMemo(() => extractToc(html), [html]);
  // Reading time is derived from the rendered HTML (readingTime strips tags) so
  // it works even though the public API no longer returns the raw markdown.
  const rt = useMemo(() => (html ? readingTime(html) : null), [html]);
  // The contents rail lists the h2 sections, and only when there are 3+.
  const sections = useMemo(() => toc.filter((t) => t.level === 2), [toc]);
  const hasToc = sections.length >= 3;

  // Scrollspy — highlight the contents entry for the section in view.
  useEffect(() => {
    if (!sections.length || !articleRef.current || typeof IntersectionObserver === 'undefined') return undefined;
    const headings = sections
      .map((t) => articleRef.current.querySelector(`#${CSS.escape(t.id)}`))
      .filter(Boolean);
    if (!headings.length) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-96px 0px -70% 0px', threshold: 0 },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [sections]);

  const ready = Boolean(post);

  // Opening: the title's lines rise, the details follow and the cover wipes
  // open. While reading, a hairline under the header tracks progress and the
  // cover drifts slightly behind the scroll.
  useGSAP(
    (context, contextSafe) => {
      if (!ready) return undefined;
      const bar = root.current.querySelector('[data-progress]');
      if (bar && articleRef.current) {
        gsap.fromTo(bar, { scaleX: 0 }, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: articleRef.current, start: 'top 75%', end: 'bottom 55%', scrub: true },
        });
      }
      if (reduce) return undefined;
      const stop = revealHeading(root.current.querySelector('[data-title]'), contextSafe, { delay: 0.05 });
      gsap.from('[data-rise]', { autoAlpha: 0, y: 14, duration: 0.9, ease: 'power3.out', stagger: 0.07, delay: 0.4 });
      const frame = root.current.querySelector('[data-cover]');
      if (frame) {
        revealImage(frame, { delay: 0.35 });
        gsap.fromTo(
          frame.querySelector('[data-cover-drift]'),
          { yPercent: 0 },
          { yPercent: 6, ease: 'none', scrollTrigger: { trigger: frame, start: 'top top+=76', end: 'bottom top', scrub: true } },
        );
      }
      return stop;
    },
    { scope: root, dependencies: [ready, reduce] },
  );

  if (error) return <LoadError onRetry={retry} />;
  if (post === undefined) return <LoadingState />;
  if (post === null) return <NotFound />;

  const dateStr = formatDate(postDate(post));
  const tags = tagsOf(post);

  return (
    <main ref={root} className="journal-article landing landing-type min-h-screen bg-white text-ink">
      <SEO
        title={post.title}
        description={post.summary || `${post.title} — from the Adzzat blog.`}
        image={post.coverImageUrl || undefined}
        canonical={`/blogs/${post.slug}`}
        ogType="article"
        jsonLd={[buildBlogPostSchema(post), buildBlogBreadcrumbSchema(post)].filter(Boolean)}
      />

      {/* Reading progress, in the site's periwinkle → teal. */}
      <div aria-hidden="true" className="fixed inset-x-0 top-[76px] z-40 h-[2px]">
        <div data-progress className="h-full origin-left" style={{ transform: 'scaleX(0)', background: RAIL_FILL }} />
      </div>

      {/* Header on the same wash as the other public heroes; the cover
          photo below rises into it. */}
      <header className="relative isolate overflow-hidden" style={{ background: HERO_BG }}>
        <div aria-hidden="true" className="gradient-drift" />
        <div className={`${WRAP} relative pb-36 pt-32 sm:pb-44 sm:pt-36`}>
          <nav aria-label="Breadcrumb" className="flex items-center gap-4 text-sm">
            <Link
              to="/blogs"
              className="group inline-flex items-center gap-2 font-semibold text-brand-navy transition-colors hover:text-brand-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
            >
              <ArrowLeftIcon aria-hidden="true" className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              Blog
            </Link>
            <span aria-hidden="true" className="h-px w-7 bg-match" />
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-text-2">{topicOf(post)}</span>
          </nav>

          <h1
            data-title
            className="mt-8 max-w-[20ch] font-display text-[clamp(2.4rem,5.2vw,4.5rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-ink"
          >
            {post.title}
          </h1>

          <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-10">
            {post.summary && (
              <p data-rise className="text-lg leading-relaxed text-text-2 sm:text-xl lg:col-span-7">{post.summary}</p>
            )}
            <dl data-rise className="grid grid-cols-2 gap-x-6 gap-y-5 self-end lg:col-span-5">
              <MetaItem label="Written by">{authorOf(post)}</MetaItem>
              {dateStr && <MetaItem label="Published">{dateStr}</MetaItem>}
              {rt && <MetaItem label="Reading time">{rt.text}</MetaItem>}
              {tags.length > 0 && <MetaItem label="Topics">{tags.join(', ')}</MetaItem>}
            </dl>
          </div>
        </div>
      </header>

      <figure className={`${WRAP} relative -mt-24 sm:-mt-32`}>
        <div data-cover className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-line bg-navy-tint shadow-pop sm:aspect-[2/1]">
          <div data-cover-drift className="absolute inset-x-0 top-0 h-[108%]">
            <BlogImage post={post} eager sizes="100vw" />
          </div>
        </div>
      </figure>

      <div className={`${WRAP} grid gap-12 pt-16 sm:pt-20 lg:grid-cols-12`}>
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-[120px]">
            {hasToc && (
              <>
                <Eyebrow>Contents</Eyebrow>
                <ol className="mt-5 space-y-0.5">
                  {sections.map((item, i) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className={`flex gap-3 rounded-lg py-1.5 text-sm leading-snug transition-colors ${
                          activeId === item.id ? 'font-semibold text-brand-navy' : 'text-text-2 hover:text-ink'
                        }`}
                      >
                        <span className="w-5 shrink-0 font-display font-semibold tabular-nums text-match-ink">{String(i + 1).padStart(2, '0')}</span>
                        <span>{item.text}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <div className={hasToc ? 'mt-8 border-t border-line pt-5' : ''}>
              <CopyLink />
            </div>
          </div>
        </aside>

        <article ref={articleRef} className="min-w-0 lg:col-span-8 lg:col-start-5">
          <div className="blog-prose max-w-[680px]" dangerouslySetInnerHTML={{ __html: html }} />
          <div className="mt-16 flex max-w-[680px] items-center justify-between border-t border-line pt-5 text-sm text-text-2">
            <span>{authorOf(post)}{dateStr && `, ${dateStr}`}</span>
            <span className="lg:hidden"><CopyLink /></span>
          </div>
        </article>
      </div>

      {more.length > 0 && (
        <section aria-labelledby="more-title" className={`${WRAP} pt-24 sm:pt-28`}>
          <div className="mb-8 flex items-end justify-between gap-4 border-b border-line pb-4">
            <h2 id="more-title"><Eyebrow>More from the blog</Eyebrow></h2>
            <Link to="/blogs" className="text-sm font-semibold text-brand-navy transition-colors hover:text-brand-navy-light">
              All articles
            </Link>
          </div>
          <ArticleIndex posts={more} numberOf={(p) => more.indexOf(p) + 1} reduce={reduce} />
        </section>
      )}

      <BlogClosing />
    </main>
  );
}

function LoadError({ onRetry }) {
  // A transient fetch/server failure — NOT a 404, so we don't render noindex
  // (the post may well exist; this is our problem, not a missing page).
  return (
    <main className="landing landing-type min-h-screen bg-white">
      <SEO title="Couldn’t load this post" />
      <div className={`${WRAP} pb-24 pt-40`}>
        <Eyebrow>Adzzat Blog</Eyebrow>
        <p className="mt-5 font-display text-4xl font-semibold tracking-tight text-brand-navy sm:text-5xl">Something went wrong</p>
        <p className="mt-3 text-lg text-text-2">We couldn’t load this post right now. Please try again.</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="h-12 rounded-xl bg-brand-navy px-7 text-sm font-bold text-white transition hover:bg-brand-navy-light cursor-pointer"
          >
            Try again
          </button>
          <Link to="/blogs" className="inline-flex h-12 items-center rounded-xl border border-line-2 bg-white px-7 text-sm font-bold text-ink transition hover:bg-canvas-2">
            Back to the blog
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function BlogPost() {
  const { slug } = useParams();
  // Remount on slug change so per-post state resets cleanly (no
  // setState-in-effect) when navigating between posts.
  return <BlogPostView key={slug} slug={slug} />;
}
