import { useEffect, useRef, useState } from 'react';
import HeroGlobeSvg, { StatChip } from '../HeroGlobe';

/* ── Interactive hero globe ─────────────────────────────────────────────
   React side of the WebGL globe (scene in ./globe/createGlobeScene.js,
   loaded on demand with three.js, so the landing's first paint never
   waits on it). This component owns the canvas, sizing, visibility and
   input, and places the stat chips around the stage in the DOM.

   Drag spins the globe (with inertia), the cursor lights up the dots under
   it, a click sends arcs out from that spot, and the whole scene tilts a
   little toward the pointer. Without WebGL 2 (or if the context is lost)
   it falls back to the original SVG globe.

   `settled` = the hero headline has finished typing. The chips glide out
   once both that and the globe's own intro are done. `compact` is the
   phone/tablet version: smaller, lighter, no chips (the stats strip under
   the hero carries the numbers there). */

// The canvas overhangs the stage by this share on every side, so the halo,
// arcs and orbit ring never clip at the canvas edge.
const CANVAS_BLEED = 0.2;
// Globe diameter as a share of the stage.
const GLOBE_OF_STAGE = 0.76;
// Chip spots in stage % (the globe sits at the centre).
const CHIP_SPOTS = {
  Roles: { x: 69, y: 11 },
  Datasets: { x: 12, y: 45 },
  Partners: { x: 85, y: 79 },
};
const STAGE_CENTER = { x: 50, y: 50 };

const matches = (q) =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
const prefersReducedMotion = () => matches('(prefers-reduced-motion: reduce)');
const hasFinePointer = () => matches('(pointer: fine)');
const canUseWebGL2 = () => typeof window !== 'undefined' && typeof window.WebGL2RenderingContext !== 'undefined';

export default function HeroGlobe3D({ stats = [], settled = true, spinMs = 1400, compact = false }) {
  const [reduced] = useState(prefersReducedMotion);
  const [fine] = useState(hasFinePointer);
  const [mode, setMode] = useState(() => (canUseWebGL2() ? 'webgl' : 'svg'));
  const [introDone, setIntroDone] = useState(reduced);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (mode !== 'webgl') return undefined;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return undefined;

    let api = null;
    let disposed = false;
    let dragging = false;
    const cleanups = [];
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8;
    const tier = compact || !fine || cores <= 4 ? 'low' : 'high';

    import('./globe/createGlobeScene')
      .then(({ createGlobeScene }) => {
        if (disposed) return;
        try {
          api = createGlobeScene(canvas, {
            tier,
            reducedMotion: reduced,
            globeFraction: GLOBE_OF_STAGE / (1 + 2 * CANVAS_BLEED),
            onIntroDone: () => setIntroDone(true),
            onHoverChange: (hovering) => {
              if (!dragging) stage.style.cursor = hovering ? 'grab' : '';
            },
            onContextLost: () => setMode('svg'),
          });
        } catch {
          setMode('svg');
          return;
        }

        const size = () => {
          const r = canvas.getBoundingClientRect();
          api.resize(r.width, r.height);
        };
        size();
        const ro = new ResizeObserver(size);
        ro.observe(canvas);
        cleanups.push(() => ro.disconnect());

        // Render only while the stage is on screen and the tab is visible.
        let onScreen = false;
        const sync = () => api.setActive(onScreen && document.visibilityState === 'visible');
        const io = new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting;
          sync();
        });
        io.observe(stage);
        document.addEventListener('visibilitychange', sync);
        cleanups.push(() => {
          io.disconnect();
          document.removeEventListener('visibilitychange', sync);
        });

        // Scrolling the hero away turns the globe a little further.
        const onScroll = () => api.setScroll(window.scrollY / Math.max(1, window.innerHeight));
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        cleanups.push(() => window.removeEventListener('scroll', onScroll));

        const onMove = (e) => api.pointerMove(e.clientX, e.clientY, e.pointerType === 'mouse');
        const onDown = (e) => {
          if (e.button !== 0) return;
          if (!api.pointerDown(e.clientX, e.clientY)) return;
          dragging = true;
          stage.style.cursor = 'grabbing';
          stage.setPointerCapture?.(e.pointerId);
          if (e.pointerType === 'mouse') e.preventDefault();
        };
        const onUp = (e) => {
          if (!dragging) return;
          dragging = false;
          api.pointerUp(e.clientX, e.clientY);
          stage.style.cursor = '';
        };
        const onLeavePage = () => api.pointerLeave();
        window.addEventListener('pointermove', onMove, { passive: true });
        stage.addEventListener('pointerdown', onDown);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        document.documentElement.addEventListener('mouseleave', onLeavePage);
        cleanups.push(() => {
          window.removeEventListener('pointermove', onMove);
          stage.removeEventListener('pointerdown', onDown);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          document.documentElement.removeEventListener('mouseleave', onLeavePage);
          stage.style.cursor = '';
        });
      })
      .catch(() => {
        if (!disposed) setMode('svg');
      });

    return () => {
      disposed = true;
      cleanups.forEach((fn) => fn());
      api?.dispose();
    };
  }, [mode, reduced, fine, compact]);

  if (mode === 'svg') {
    return <HeroGlobeSvg stats={compact ? [] : stats} settled={settled} spinMs={spinMs} />;
  }

  const chipsShown = introDone && settled;

  return (
    // aria-hidden: decorative. The same numbers are in the stats strip on
    // small screens and are read out there.
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative w-full max-w-[580px] aspect-square [container-type:size] select-none"
      style={{ touchAction: 'pan-y' }}
    >
      {/* Soft contact shadow under the globe */}
      <div
        className="absolute z-0 rounded-[50%]"
        style={{
          left: '25%',
          width: '50%',
          top: '86%',
          height: '8%',
          background: 'radial-gradient(closest-side, rgba(40,56,110,0.22), rgba(40,56,110,0))',
        }}
      />

      <canvas
        ref={canvasRef}
        className="absolute z-10 block pointer-events-none"
        style={{ inset: `-${CANVAS_BLEED * 100}%`, width: `${100 + CANVAS_BLEED * 200}%`, height: `${100 + CANVAS_BLEED * 200}%` }}
      />

      {!compact &&
        stats.map((s, i) => (
          <StatChip
            key={s.label}
            value={s.value}
            label={s.label}
            index={i}
            shown={chipsShown}
            animate={!reduced}
            center={CHIP_SPOTS[s.label]}
            origin={STAGE_CENTER}
          />
        ))}

      <p
        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-[3%] z-40 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.2em] text-text-2/80 transition-opacity duration-700 ${
          chipsShown ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Clicks only send arcs when motion is allowed. */}
        {!fine ? 'Swipe to spin' : reduced ? 'Drag to spin' : 'Drag to spin · Click to connect'}
      </p>
    </div>
  );
}
