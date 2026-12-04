import { Link } from 'react-router';

/**
 * Marketing footer for the public landing + share pages.
 *
 * Every link here MUST resolve to a real destination — placeholder
 * `href="#"` links erode trust on a launching product. If a section
 * doesn't have content yet, the rule is to delete the link, not stub
 * it. We had 8 dummy links before; trimmed to the ones that work today
 * plus the brand block.
 *
 * Privacy and Terms route to in-app stub pages whose copy is currently
 * a launch baseline. The legal review pass post-launch should swap in
 * lawyer-reviewed text without changing routes — funnel attribution and
 * SEO links survive.
 */

// Text link with an underline that draws in from the left on hover.
const LINK_CLASS =
  'inline-block bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat pb-0.5 text-text-2 transition-[background-size,color] duration-300 ease-out hover:bg-[length:100%_1px] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy';

const SITE_LINKS = [
  { to: '/explore', label: 'Explore Jobs' },
  // Datasets page temporarily hidden (route commented out in App.jsx).
  // { to: '/datasets', label: 'Datasets' },
  { to: '/list', label: "Eshller's List" },
  { to: '/community', label: 'Community' },
  // Hidden for now — may bring back later: { to: '/blogs', label: 'Blog' },
  { href: 'mailto:contact@adzzat.com', label: 'Contact' },
  // Hidden for now — may bring back later: { to: '/careers', label: 'Careers at Adzzat' },
];

const LEGAL_LINKS = [
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/terms', label: 'Terms of Service' },
];

function FooterLink({ link }) {
  return link.to ? (
    <Link to={link.to} className={LINK_CLASS}>{link.label}</Link>
  ) : (
    <a href={link.href} className={LINK_CLASS}>{link.label}</a>
  );
}

export default function Footer() {
  return (
    <footer className="landing-type w-full border-t border-line bg-canvas">
      <div className="mx-auto w-full max-w-[1320px] px-5 pb-8 pt-16 sm:px-8 sm:pt-20 lg:px-12">
        <div className="grid gap-12 md:grid-cols-12 md:gap-8">
          {/* Brand block: the same transparent mark as the navbar, with the
              promise set large enough to read as the page's sign-off. */}
          <div className="md:col-span-7">
            <img
              src="/Adzzat.png"
              alt="Adzzat"
              width="160"
              height="64"
              loading="lazy"
              decoding="async"
              className="-ml-1 h-12 w-auto object-contain"
            />
            <p className="mt-8 max-w-[16ch] font-display text-[clamp(1.75rem,3.2vw,2.6rem)] font-medium leading-[1.06] tracking-[-0.035em] text-ink">
              Apply once. We'll match you to the rest.
            </p>
          </div>

          <nav aria-label="Footer" className="md:col-span-4 md:col-start-9 md:pt-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-text-3">Adzzat</h2>
            <ul className="mt-5 grid grid-cols-2 gap-x-8 gap-y-3.5 text-sm">
              {SITE_LINKS.map((link) => (
                <li key={link.label}><FooterLink link={link} /></li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-16 flex flex-col gap-4 border-t border-line pt-6 text-xs text-text-3 sm:mt-20 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Adzzat Inc. All rights reserved.</p>
          <ul className="flex gap-6">
            {LEGAL_LINKS.map((link) => (
              <li key={link.label}><FooterLink link={link} /></li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
