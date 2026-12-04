import { Link } from 'react-router';
import BlogImage from './BlogImage';
import { authorOf, formatDate, pad, postDate, topicOf } from './blogFormat';
import { ROW_FILL } from './blogTheme';

/**
 * The article index: one hairline row per post (number, title, topic,
 * author, date). Hover fills the row with the hero gradient (sweeping in
 * from the left) and nudges the title; there is no cover-photo preview.
 * On touch screens below lg each row carries a small thumbnail instead.
 */
export default function ArticleIndex({ posts, numberOf }) {
  return (
    <div className="relative">
      <ol className="border-t border-line">
        {posts.map((post) => (
          <li key={post.id ?? post.slug}>
            <Link
              to={`/blogs/${post.slug}`}
              className="group relative isolate grid grid-cols-[2.25rem_1fr_auto] items-baseline gap-x-4 border-b border-line px-3 py-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy sm:py-7 lg:grid-cols-12 lg:gap-x-6"
            >
              {/* The Landing roles list's hover: the hero gradient sweeps in. */}
              <span aria-hidden="true" className="row-sweep absolute inset-0 -z-10" style={{ background: ROW_FILL }} />
              <span className="font-display text-sm font-semibold tabular-nums text-match-ink lg:col-span-1">{pad(numberOf(post))}</span>
              <div className="min-w-0 lg:col-span-5">
                <h3 className="font-display text-xl font-semibold leading-snug tracking-tight text-ink transition-[color,translate] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 group-hover:text-brand-navy motion-reduce:group-hover:translate-x-0 sm:text-[1.4rem]">
                  {post.title}
                </h3>
                <p className="mt-2 text-[13px] text-text-2 lg:hidden">
                  {topicOf(post)} · {formatDate(postDate(post), 'short')}
                </p>
              </div>
              <span className="hidden text-sm text-text-2 lg:col-span-2 lg:block">{topicOf(post)}</span>
              <span className="hidden text-sm text-text-2 lg:col-span-2 lg:block">{authorOf(post)}</span>
              <span className="hidden whitespace-nowrap text-right text-sm tabular-nums text-text-2 lg:col-span-2 lg:block">
                {formatDate(postDate(post), 'short')}
              </span>
              {/* Touch screens: a small cover thumbnail (no hover there). */}
              <span aria-hidden="true" className="relative hidden aspect-[4/3] w-20 self-center overflow-hidden rounded-lg bg-navy-tint [@media(hover:none)]:block lg:hidden">
                <BlogImage post={post} sizes="80px" />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
