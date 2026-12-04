import { useEffect, useRef } from 'react';
import { motion as Motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';

/* Landing motion helpers. One easing signature everywhere: a long, soft
   ease-out (same curve as the hero chips and step cards). Every helper
   renders plain, complete content when the visitor prefers reduced motion. */

const LANDING_EASE = [0.22, 1, 0.36, 1];

/* Section heading that rises out of a mask the first time it scrolls into
   view. The heading element itself stays a real <h2>; only an inner span
   moves. `innerClassName` / `innerStyle` style the moving span (for
   gradient text, which has to sit on the element that moves). */
export function RevealHeading({
  as = 'h2',
  id,
  className = '',
  innerClassName = '',
  innerStyle,
  delay = 0,
  children,
}) {
  const Tag = as;
  const reduce = useReducedMotion();
  if (reduce) {
    return (
      <Tag id={id} className={className}>
        <span className={`block ${innerClassName}`} style={innerStyle}>{children}</span>
      </Tag>
    );
  }
  // The mask (which never moves) is what gets watched for view: the moving
  // span starts clipped out of it, and a fully clipped element never counts
  // as "in view", so a tall multi-line heading would otherwise never rise.
  return (
    <Tag id={id} className={className}>
      <Motion.span
        className="block overflow-hidden pb-[0.14em] -mb-[0.14em]"
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      >
        <Motion.span
          className={`block ${innerClassName}`}
          style={innerStyle}
          variants={{
            hidden: { y: '105%' },
            shown: { y: '0%', transition: { duration: 0.95, ease: LANDING_EASE, delay } },
          }}
        >
          {children}
        </Motion.span>
      </Motion.span>
    </Tag>
  );
}

/* Paragraph whose words brighten from faint to full as it scrolls through
   the viewport, so the statement reads at the visitor's own pace. The
   whole sentence is always in the DOM as ordinary text.

   Timing: the reveal starts when the paragraph's top reaches 90% of the
   screen (it has just come into view) and finishes when `fitRef`'s
   bottom reaches the bottom of the screen, i.e. the moment that whole
   section fits on screen. Without `fitRef` the paragraph itself is used.
   Measured in page pixels, so it holds on any screen size; a minimum span
   keeps it from rushing on short sections. The scroll position is passed
   through a soft spring so wheel steps glide instead of jumping. */
export function ScrollWords({ text, className = '', fitRef }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const span = useRef({ start: 0, end: 1 });
  const { scrollY } = useScroll();

  useEffect(() => {
    const measure = () => {
      const p = ref.current;
      const fit = fitRef?.current ?? p;
      if (!p || !fit) return;
      const vh = window.innerHeight;
      const y = window.scrollY;
      const start = p.getBoundingClientRect().top + y - vh * 0.9;
      const end = fit.getBoundingClientRect().bottom + y - vh;
      // Short sections: begin a little earlier rather than finish late, so
      // the sentence is always complete by the time the section fits.
      span.current = { start: Math.min(start, end - vh * 0.3), end };
    };
    measure();
    window.addEventListener('resize', measure);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(document.body);
    return () => {
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [fitRef]);

  const raw = useTransform(scrollY, (y) => {
    const { start, end } = span.current;
    return Math.min(1, Math.max(0, (y - start) / (end - start)));
  });
  const progress = useSpring(raw, { stiffness: 140, damping: 30, mass: 0.35, restDelta: 0.0005 });
  const words = text.split(' ');

  if (reduce) {
    return (
      <p ref={ref} className={className}>
        {text}
      </p>
    );
  }
  return (
    <p ref={ref} className={className}>
      {words.map((word, i) => (
        <ScrollWord key={`${word}-${i}`} progress={progress} from={i / words.length} to={(i + 1) / words.length}>
          {word}
        </ScrollWord>
      ))}
    </p>
  );
}

function ScrollWord({ progress, from, to, children }) {
  const opacity = useTransform(progress, [from, to], [0.24, 1]);
  return (
    <>
      <Motion.span style={{ opacity }}>{children}</Motion.span>{' '}
    </>
  );
}

/* Wraps a primary CTA so it eases a little toward the cursor while hovered.
   Mouse only; touch and reduced motion get the plain button. */
export function Magnetic({ children, strength = 0.28, className = '' }) {
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 240, damping: 18, mass: 0.5 });
  const y = useSpring(0, { stiffness: 240, damping: 18, mass: 0.5 });

  const onMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <Motion.span
      className={`inline-flex ${className}`}
      style={{ x, y }}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
      {children}
    </Motion.span>
  );
}
