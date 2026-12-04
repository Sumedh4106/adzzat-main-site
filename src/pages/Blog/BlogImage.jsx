import { useState } from 'react';
import { topicOf } from './blogFormat';

/**
 * A post's cover photo, filling its (sized) parent. Posts without a cover,
 * or whose image fails, get a quiet panel with the post's topic instead.
 * Always decorative: the title sits next to it.
 */
export default function BlogImage({ post, eager = false, sizes = '(min-width: 1024px) 50vw, 100vw', className = '' }) {
  const [failed, setFailed] = useState(false);

  if (post?.coverImageUrl && !failed) {
    return (
      <img
        src={post.coverImageUrl}
        alt=""
        sizes={sizes}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed(true)}
        className={`absolute inset-0 h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div data-img aria-hidden="true" className={`absolute inset-0 flex items-end bg-navy-tint p-[6%] ${className}`}>
      <span className="font-display text-[clamp(1.25rem,3vw,2.5rem)] font-medium leading-none tracking-[-0.03em] text-brand-navy/60">
        {topicOf(post)}
      </span>
    </div>
  );
}
