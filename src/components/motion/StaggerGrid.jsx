import { useRef } from 'react';
import { gsap, useGSAP } from '../../lib/gsap';

/**
 * A grid whose items settle in with a short stagger each time the set of
 * items changes (first load, a new page, a new filter). Items are the
 * grid's direct children; animate wrappers, not elements that carry their
 * own CSS transform/opacity transitions. Skipped under reduced motion.
 *
 * `signature` is any string that changes when the visible items change,
 * e.g. their ids joined.
 */
export default function StaggerGrid({ signature, className = '', children }) {
  const ref = useRef(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || !el.children.length) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from(el.children, {
          y: 18,
          autoAlpha: 0,
          duration: 0.7,
          ease: 'expo.out',
          stagger: { each: 0.045, amount: 0.5 },
          clearProps: 'transform,opacity,visibility',
        });
      });
    },
    { scope: ref, dependencies: [signature], revertOnUpdate: true },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
