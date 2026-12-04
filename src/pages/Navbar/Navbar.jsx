import { useAppAuth } from '../../context/AuthContext';
import { Link, useLocation, useNavigate } from 'react-router';
import { useState, useRef, useEffect } from 'react';
import { motion as Motion, useReducedMotion, useScroll } from 'framer-motion';
import { useScrolledPast } from '../../hooks/useViewport';

// Centre links. `to` = in-app route, `href` = external page.
const NAV_LINKS = [
    { to: '/explore', label: 'Explore' },
    // Datasets page temporarily hidden (route commented out in App.jsx).
    // { to: '/datasets', label: 'Datasets' },
    { to: '/list', label: "Eshller's List" },
    // Hidden for now — may bring back later.
    // { to: '/careers', label: 'Careers' },
    { to: '/community', label: 'Community' },
    { to: '/blogs', label: 'Blog' },
    { href: 'https://www.adzzatlabs.com/enterprise-data', label: 'Data Monetization' },
];

const NAV_LINK_CLASS =
    'relative rounded-full px-3 py-2 text-text-2 hover:text-ink aria-[current=page]:text-ink font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy';

// True when `pathname` is the link's route or a page inside it.
const isActive = (pathname, to) => pathname === to || pathname.startsWith(`${to}/`);

export default function Navbar() {
    const { user, login, logout, isLoaded, isComplete } = useAppAuth();
    const navigate = useNavigate();
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const dropdownRef = useRef(null);
    const [hoveredLink, setHoveredLink] = useState(null);
    const reduce = useReducedMotion();

    // On the landing page the bar is clear over the hero until the page
    // scrolls, and a hairline at its bottom edge tracks scroll progress.
    const { pathname } = useLocation();
    const onLanding = pathname === '/';
    const scrolled = useScrolledPast(12);
    const { scrollYProgress } = useScroll();

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // The bar is mostly see-through, so its dark text would vanish over a
    // dark section. Any section marked `data-nav-dark` flips the bar to
    // light text while it sits behind the bar's vertical midpoint. The
    // attribute's value (0–1, default 1) limits this to the section's top
    // fraction, for sections that fade from dark to light.
    const [onDark, setOnDark] = useState(false);
    useEffect(() => {
        let frame = 0;
        const update = () => {
            frame = 0;
            const probeY = 38; // half the 76px bar
            const dark = Array.from(document.querySelectorAll('[data-nav-dark]')).some((el) => {
                const r = el.getBoundingClientRect();
                const frac = Number.parseFloat(el.getAttribute('data-nav-dark')) || 1;
                return r.top <= probeY && r.top + r.height * frac >= probeY;
            });
            setOnDark(dark);
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
            if (frame) cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <nav className={`landing-type fixed top-0 left-0 right-0 z-50 glass-nav${onLanding && !scrolled ? ' glass-nav--clear' : ''}${onDark ? ' glass-nav--dark' : ''}`}>
            {/* Edge-to-edge frosted-glass bar, flush with the top, left and
                right of the viewport. A 3-column grid (1fr auto 1fr) keeps
                the link group centred on the page no matter how wide the
                logo or the right-hand actions are. */}
            <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-center w-full h-[76px] px-5 sm:px-8 lg:px-12">

                <Link to="/" className="flex items-center justify-self-start shrink-0 cursor-pointer group">
                    {/* fetchpriority=high + width/height hints help the
                        browser reserve layout for the logo on first
                        paint, eliminating CLS and pulling LCP earlier
                        when the logo is the largest above-fold paint. */}
                    <img
                        src="/Adzzat.png"
                        alt="Adzzat Logo"
                        width="160"
                        height="64"
                        fetchPriority="high"
                        decoding="async"
                        className="nav-logo object-contain h-14 w-auto transform group-hover:scale-105 transition-transform duration-300"
                    />
                </Link>

                {/* Center nav — visible on tablet+ so the Landing page
                    has a clear path to the two main public surfaces.
                    Hidden on mobile to keep the pill-shaped header
                    from overflowing; mobile users get the same links
                    via the Footer column. */}
                {/* Spacing matches the earlier gap-8/10/12 once each link's
                    px-3 is counted. A soft pill glides to whichever link is
                    hovered or focused. */}
                <div
                    className="nav-links hidden sm:flex items-center justify-self-center gap-2 md:gap-4 lg:gap-6 text-[15px] tracking-[-0.005em]"
                    onMouseLeave={() => setHoveredLink(null)}
                >
                    {NAV_LINKS.map((link) => {
                        const pill = hoveredLink === link.label && (
                            <Motion.span
                                layoutId="nav-hover-pill"
                                aria-hidden="true"
                                className="absolute inset-0 rounded-full bg-ink/[0.06]"
                                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                            />
                        );
                        const handlers = {
                            onMouseEnter: () => setHoveredLink(link.label),
                            onFocus: () => setHoveredLink(link.label),
                            onBlur: () => setHoveredLink(null),
                        };
                        const active = link.to && isActive(pathname, link.to);
                        return link.to ? (
                            <Link
                                key={link.label}
                                to={link.to}
                                aria-current={active ? 'page' : undefined}
                                className={NAV_LINK_CLASS}
                                {...handlers}
                            >
                                {pill}
                                <span className="relative">{link.label}</span>
                                {/* Current section: a short ink rule under the label. */}
                                {active && (
                                    <span aria-hidden="true" className="absolute inset-x-3 -bottom-0.5 h-px bg-ink" />
                                )}
                            </Link>
                        ) : (
                            <a key={link.label} href={link.href} className={NAV_LINK_CLASS} {...handlers}>
                                {pill}
                                <span className="relative">{link.label}</span>
                            </a>
                        );
                    })}
                </div>

                <div className="flex items-center justify-self-end space-x-4 min-w-[80px] justify-end">
                    {!isLoaded ? (
                        <div className="w-8 h-8 rounded-full border-2 border-brand-navy/20 border-t-brand-navy animate-spin"></div>
                    ) : user ? (
                        <div className="flex items-center" ref={dropdownRef}>
                            <div className="relative">
                                <button
                                    onClick={() => setDropdownOpen(!dropdownOpen)}
                                    className="w-10 h-10 rounded-full bg-brand-navy text-white font-bold flex items-center justify-center hover:bg-brand-navy-light transition cursor-pointer overflow-hidden border-2 border-transparent hover:border-gray-200"
                                >
                                    {user?.picture ? (
                                        <img src={user.picture} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                        user?.name ? user.name.charAt(0).toUpperCase() : 'U'
                                    )}
                                </button>

                                {dropdownOpen && (
                                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-pop border border-line py-1.5 z-50">
                                        <div className="px-4 py-3 border-b border-line">
                                            <p className="text-sm font-bold text-ink truncate">{user?.name}</p>
                                            <p className="text-xs text-text-3 truncate">{user?.email}</p>
                                        </div>
                                        <button
                                            onClick={() => { setDropdownOpen(false); navigate('/home'); }}
                                            className="w-full text-left px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-canvas-2 hover:text-ink flex items-center gap-2 cursor-pointer transition"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
                                            Dashboard
                                        </button>
                                        {!isComplete && (
                                            <button
                                                onClick={() => { setDropdownOpen(false); navigate('/profile'); }}
                                                className="w-full text-left px-4 py-2 text-sm text-brand-navy font-semibold hover:bg-brand-navy/5 flex items-center gap-2 cursor-pointer transition"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                                                Complete Onboarding
                                            </button>
                                        )}
                                        <button
                                            onClick={() => { setDropdownOpen(false); logout(); }}
                                            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer transition"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                                            Sign out
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={() => login()}
                            className="nav-cta h-11 px-6 text-sm font-semibold text-white bg-brand-navy rounded-full hover:bg-brand-navy-light active:scale-[0.97] transition-[background-color,transform] duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
                        >
                            Log in
                        </button>
                    )}
                </div>
            </div>
            {onLanding && !reduce && (
                <Motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left"
                    style={{ scaleX: scrollYProgress, background: 'linear-gradient(90deg, #819CE0 0%, #0F9487 100%)' }}
                />
            )}
        </nav>
    );
}
