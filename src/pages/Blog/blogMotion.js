import { gsap, SplitText } from '../../lib/gsap';

/**
 * Masked line reveal for a page heading. Call inside a useGSAP callback with
 * its `contextSafe`, so the split and the tween are reverted with the
 * component. The heading is hidden until the web fonts are ready (line breaks
 * depend on them), then its lines rise out of their masks. Returns a cleanup
 * that stops a reveal still waiting on the fonts.
 */
export function revealHeading(el, contextSafe, { delay = 0 } = {}) {
  if (!el) return () => {};
  let alive = true;
  gsap.set(el, { autoAlpha: 0 });
  const run = contextSafe(() => {
    if (!alive) return;
    try {
      const split = SplitText.create(el, { type: 'lines', mask: 'lines' });
      // Tight display leading would let the masks clip descenders (g, y, p):
      // give each mask room below, then hand back the plain text when done.
      gsap.set(split.masks, { paddingBottom: '0.16em', marginBottom: '-0.16em' });
      gsap.set(el, { autoAlpha: 1 });
      gsap.from(split.lines, {
        yPercent: 108,
        duration: 1.2,
        stagger: 0.09,
        ease: 'expo.out',
        delay,
        onComplete: () => split.revert(),
      });
    } catch {
      gsap.set(el, { autoAlpha: 1 });
    }
  });
  const fontsReady = typeof document !== 'undefined' && document.fonts?.ready ? document.fonts.ready : Promise.resolve();
  fontsReady.then(run, run);
  return () => { alive = false; };
}

/** Image wipe: the frame opens from the bottom while the photo settles. */
export function revealImage(frame, { delay = 0, scrollTrigger } = {}) {
  if (!frame) return;
  const img = frame.querySelector('img, [data-img]');
  const tl = gsap.timeline({ delay, scrollTrigger });
  tl.fromTo(frame, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut' });
  if (img) tl.fromTo(img, { scale: 1.18 }, { scale: 1, duration: 1.8, ease: 'expo.out' }, 0.15);
}
