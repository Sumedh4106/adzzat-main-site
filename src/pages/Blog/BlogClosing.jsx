import { Link } from 'react-router';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import Eyebrow from './Eyebrow';
import { CTA_TEXT_BG, WRAP } from './blogTheme';

/**
 * End of a blog page, built like the Landing page's closing call to action:
 * a navy → teal heading and the site's primary navy button.
 */
export default function BlogClosing() {
  return (
    <section aria-label="Open roles" className="border-t border-line">
      <div className={`${WRAP} grid items-end gap-8 py-20 sm:py-28 lg:grid-cols-12`}>
        <div className="lg:col-span-8">
          <Eyebrow>Put it into practice</Eyebrow>
          <h2
            className="mt-5 bg-clip-text pb-1 font-display text-4xl font-semibold leading-[1.04] tracking-tight text-transparent sm:text-5xl lg:text-6xl"
            style={{ backgroundImage: CTA_TEXT_BG, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            Browse open AI training roles
          </h2>
        </div>
        <div className="lg:col-span-4 lg:text-right">
          <Link
            to="/explore"
            className="group inline-flex h-12 items-center gap-2 rounded-xl bg-brand-navy px-7 text-sm font-bold text-white transition hover:bg-brand-navy-light hover:shadow-[0_14px_30px_-14px_rgba(59,79,128,0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
          >
            Explore roles
            <ArrowRightIcon aria-hidden="true" className="h-[18px] w-[18px] transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
