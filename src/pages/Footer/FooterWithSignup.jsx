/*
 * ALTERNATIVE FOOTER (kept for the team's decision; not currently used).
 *
 * Sumedh's footer: brand on the left, the Adzzat links centred on the page,
 * and a "Stay in the loop" email sign-up on the right. The site currently
 * uses the redesigned footer in Footer.jsx.
 *
 * To switch to this one, in src/App.jsx change
 *   const Footer = lazy(() => import('./pages/Footer/Footer'));
 * to
 *   const Footer = lazy(() => import('./pages/Footer/FooterWithSignup'));
 *
 * Note: the email box only shows a thank-you message; it is not wired to a
 * newsletter API yet.
 */
import { useState } from 'react';
import { Link } from 'react-router';

/**
 * Marketing footer for the public landing + share pages.
 *
 * Every link here MUST resolve to a real destination — placeholder
 * `href="#"` links erode trust on a launching product. If a section
 * doesn't have content yet, the rule is to delete the link, not stub
 * it. We had 8 dummy links before; trimmed to 4 that work today
 * (Explore, Contact, Privacy, Terms) plus the brand block.
 *
 * Privacy and Terms route to in-app stub pages whose copy is currently
 * a launch baseline. The legal review pass post-launch should swap in
 * lawyer-reviewed text without changing routes — funnel attribution and
 * SEO links survive.
 */
export default function Footer() {
  return (
    <footer className="landing-type w-full bg-canvas border-t border-line py-12 flex flex-col items-center">
      {/* Three tracks on desktop: brand | Adzzat links | email sign-up.
          The equal outer tracks keep the links column centred on the page.
          Tablet: brand + links, sign-up full width below. Mobile: stacked. */}
      {/* max-w-7xl lets the sign-up column reach further right; xl:pl-16
          keeps the brand block where it was (lined up with the page
          content above), and the links stay centred. */}
      <div className="w-full max-w-7xl px-6 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-10 md:gap-16">
        {/* Brand block — logo + tagline + copyright. */}
        <div className="space-y-4 xl:pl-16">
          <div className="flex items-center">
            {/* Same transparent mark as the navbar (/Adzzat.png) — the old
                adzzat-logo-full.png had a baked-in white background block.
                Below the fold, so defer fetch + decode. */}
            <img
              src="/Adzzat.png"
              alt="Adzzat"
              width="160"
              height="64"
              loading="lazy"
              decoding="async"
              className="h-14 w-auto object-contain"
            />
          </div>
          <p className="text-text-2 text-sm max-w-md">
            Apply once. We'll match you to the rest.
          </p>
          <div className="text-text-2 text-xs mt-8">
            © {new Date().getFullYear()} Adzzat Inc. All rights reserved.
          </div>
        </div>

        <div className="flex flex-col space-y-3 md:justify-self-center">
          <h2 className="font-display text-ink font-semibold mb-2">Adzzat</h2>
          <Link
            to="/explore"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Explore Jobs
          </Link>
          {/* Datasets page temporarily hidden (route commented out in App.jsx). */}
          {/* <Link
            to="/datasets"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Datasets
          </Link> */}
          <Link
            to="/list"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Eshller's List
          </Link>
          <Link
            to="/community"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Community
          </Link>
{/* Hidden for now — may bring back later.
          <Link
            to="/blogs"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Blog
          </Link>
*/}
          <a
            href="mailto:contact@adzzat.com"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Contact
          </a>
          <Link
            to="/privacy"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Terms of Service
          </Link>
{/* Hidden for now — may bring back later.
          <Link
            to="/careers"
            className="text-text-2 hover:text-ink text-sm transition-colors"
          >
            Careers at Adzzat
          </Link>
*/}
        </div>

        {/* Email sign-up — fills the right-hand space. The heading matches
            the "Adzzat" column heading so both columns start on one line. */}
        <div className="w-full md:col-span-2 lg:col-span-1 lg:justify-self-end lg:max-w-sm">
          <h2 className="font-display text-ink font-semibold">Stay in the loop</h2>
          <p className="mt-2 text-sm text-text-2">New AI roles and datasets, straight to your inbox.</p>
          <EmailSignup />
        </div>
      </div>
    </footer>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Underlined email field with a flush Subscribe block, in Adzzat's navy
   tint.

   NOTE: there is no newsletter endpoint in the backend yet, so a valid
   address only shows the confirmation message; it is not stored or sent
   anywhere. Wire `handleSubmit` to the real API before launch. */
function EmailSignup() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | invalid | done

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setStatus('invalid');
      return;
    }
    setStatus('done');
  };

  if (status === 'done') {
    return (
      <p className="pt-4 text-sm text-match-ink font-medium" role="status">
        Thanks — we'll keep you posted on new roles.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="pt-3 max-w-md">
      <div className="flex items-stretch">
        <label htmlFor="footer-email" className="sr-only">
          Email address
        </label>
        <input
          id="footer-email"
          type="email"
          autoComplete="email"
          placeholder="email@company.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status === 'invalid') setStatus('idle');
          }}
          aria-invalid={status === 'invalid'}
          aria-describedby="footer-email-note"
          className="min-w-0 flex-1 h-12 bg-transparent border-b border-line-2 px-0 text-[15px] text-ink placeholder:text-text-3 outline-none transition-colors focus:border-brand-navy"
        />
        <button
          type="submit"
          className="shrink-0 h-12 px-6 sm:px-7 bg-navy-tint-2 text-brand-navy text-sm font-semibold hover:bg-[#d4dbee] transition-colors cursor-pointer"
        >
          Subscribe
        </button>
      </div>
      <p id="footer-email-note" className={`mt-3 text-xs leading-relaxed ${status === 'invalid' ? 'text-rose' : 'text-text-2'}`}>
        {status === 'invalid'
          ? 'Please enter a valid email address.'
          : 'By subscribing you agree to receive updates from Adzzat. Unsubscribe anytime.'}
      </p>
    </form>
  );
}
