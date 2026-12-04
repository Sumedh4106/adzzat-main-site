import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, Database, Handshake } from '@phosphor-icons/react';

/* ── Hero globe ─────────────────────────────────────────────────────────
   Decorative landing illustration: a large dotted glass globe, a tilted
   orbit ring, and three stat chips. On load the globe
   spins while the headline types, settles on Europe/Africa, then the chips
   pop out of it.

   The globe is plain SVG computed once at module load — no map library,
   no network request. LAND_MASK is a 144 × 72 bitmap (2.5° cells, row 0 =
   88.75°N, col 0 = 178.75°W, LSB-first) generated from Natural Earth
   land-110m via world-atlas. Each land cell becomes a dot under an
   orthographic projection centred on Europe/Africa. */

const LAND_MASK =
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPCf//8HAAAAAAAAAAAAAAAAyPzz//8A4AAAAAADAAAAAACAlAnw//8AAAAAB4AfAAAAAADAAywA/P8AAABgAP4fAAEAAQIAPvYH+H8AAABguP//7x8A4P//K9wc+B8AgH+g1///////z////z98+AMC4L/8////////AP///684+AAB8P7///////9/wP///wMGcAAAfP7//////38fgAf+/wd+AAAAfP7//////wEBAAH4/x9+AABAKP//////f8ABAADw/3//AQCw+P///////8AAAADg////AwDA/////////wAAAADA//8vBwDA/////////wAAAADA//8/AACA/6/v////fwAAAADA//8PAACA1wf3////PwIAAADA//8HAADwYW/P////DwEAAACA//8DAADwQPnP//9/BAEAAACA//8DAAAAD+D/////yAAAAAAA/v8BAADgD8D/////IAAAAAAA+n8AAADwf9f/////AQAAAAAA/IMAAADw///3////AQAAAAAA8IEAAAD8/7/P////AAAAAAAA4AEAAAD8/79/+P9/AQAAAAAAwBEAAAD+/3//8OcHAAAAAAAAwBsYAAD8/39/4MMLAAAAAAAAAB4AAAD+//8e4IEHAQAAAAAAAHAAAAD+//8HwIAPAwAAAAAAAAAUAAD8//8JwIAGAAAAAAAAAID+AAD4//8PAIAABAAAAAAAAAD+AQDw/f8PAAEBAAAAAAAAAAD+DwAA8P8HAIBhAAAAAAAAAAD/DwAA8P8DAABzAAAAAAAAAAD/PwAA8P8BAABzMQAAAAAAAAD//wEA8P8AAAACwQMAAAAAAAD//wMA4P8AAAAEgAcAAAAAAAD//wMA4P8AAACABQEAAAAAAAD+/wEA4P8AAAAAAAAAAAAAAAD+/wAA4P8IAAAAMAAAAAAAAAD4/wAA4P8MAAAAfgIAAAAAAADw/wAA4D8MAAAA/gcAAAAAAADw/wAA4D8GAADA/w8AAAAAAADwPwAAwD8GAADg/w8AAAAAAADwHwAAwB8AAADg/x8AAAAAAAD4DwAAgB8AAADA/x8AAAAAAAD4DwAAgA8AAADA/x8AAAAAAAD4BwAAgAMAAADAwx8AAAAAAAD4AQAAAAAAAAAAAA8AAAAAAAD4AAAAAAAAAAAAAARAAAAAAAA8AAAAAAAAAAAAAAQgAAAAAAA4AAAAAAAAAAAAAAAQAAAAAAAcAAAAAAAAAAAAAAAIAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAMAQAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAABAAAAAAABgAAAiAAAAAAAAAAAgAAAAACD+j////x8AAAAAAAB8AACg////5/////8PAACAgP/9AAD+//////////8HAMD///8PAMD///////////8BgPz///8BcPz///////////8HAPz///8fAP7///////////8AAPj///////////////////8P////////////////////////////////////////////////';

const STEP = 2.5;
const COLS = 360 / STEP;
const ROWS = 180 / STEP;
const R = 100; // globe radius in SVG units (viewBox -100..100)
const DOT_R = 1.25;
const CENTER_LON = 18; // resting view: centred on Europe / Africa
const CENTER_LAT = 16;
const SPIN_DEG = 180; // how far the globe turns before settling

const rad = (d) => (d * Math.PI) / 180;
const sinLat0 = Math.sin(rad(CENTER_LAT));
const cosLat0 = Math.cos(rad(CENTER_LAT));

// Land points, decoded once: [sinφ, cosφ, lon]. Columns are thinned toward
// the poles so the dots stay evenly spaced on the sphere.
const LAND_POINTS = (() => {
  const bits = Uint8Array.from(atob(LAND_MASK), (c) => c.charCodeAt(0));
  const pts = [];
  for (let r = 0; r < ROWS; r++) {
    const lat = 90 - STEP / 2 - r * STEP;
    const skip = Math.max(1, Math.round(1 / Math.cos(rad(lat))));
    for (let c = 0; c < COLS; c += skip) {
      const i = r * COLS + c;
      if (bits[i >> 3] & (1 << (i & 7))) {
        pts.push([Math.sin(rad(lat)), Math.cos(rad(lat)), -180 + STEP / 2 + c * STEP]);
      }
    }
  }
  return pts;
})();

const circle = (x, y, r) =>
  `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${(2 * r).toFixed(2)} 0a${r} ${r} 0 1 0 ${(-2 * r).toFixed(2)} 0`;

// Orthographic projection of every land point for a given centre longitude,
// bucketed by depth (4 paths) so the limb fades without one node per dot.
function buildDotLayers(centerLon) {
  const buckets = [[], [], [], []];
  for (const [sinφ, cosφ, lon] of LAND_POINTS) {
    const dλ = rad(lon - centerLon);
    const cosdλ = Math.cos(dλ);
    const z = sinLat0 * sinφ + cosLat0 * cosφ * cosdλ;
    if (z <= 0.04) continue;
    const x = cosφ * Math.sin(dλ) * R;
    const y = -(cosLat0 * sinφ - sinLat0 * cosφ * cosdλ) * R;
    buckets[Math.min(3, Math.floor(z * 4))].push(circle(x, y, DOT_R * (0.7 + 0.3 * z)));
  }
  return buckets.map((d) => d.join(''));
}

const REST_LAYERS = buildDotLayers(CENTER_LON);
const DOT_OPACITY = [0.4, 0.68, 0.88, 1];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);

/* Spins from CENTER_LON − SPIN_DEG to CENTER_LON over `spinMs`, easing out
   so it glides to a stop. Dots are redrawn by writing the path `d`
   attributes directly each frame (no React re-render per frame). */
function Globe({ spin, spinMs, onSettle }) {
  const pathRefs = useRef([]);
  const initialLayers = useMemo(
    () => (spin ? buildDotLayers(CENTER_LON - SPIN_DEG) : REST_LAYERS),
    [spin]
  );

  useEffect(() => {
    if (!spin) return undefined;
    let raf = 0;
    let start = 0;
    const frame = (now) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / spinMs);
      const layers = t < 1 ? buildDotLayers(CENTER_LON - SPIN_DEG * (1 - easeOutQuad(t))) : REST_LAYERS;
      layers.forEach((d, i) => pathRefs.current[i]?.setAttribute('d', d));
      if (t < 1) raf = requestAnimationFrame(frame);
      else onSettle();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [spin, spinMs, onSettle]);

  // Translucent glass sphere (the card shows through) with a very soft blue
  // gradient; no specular glare and no colour tint.
  return (
    <svg viewBox="-102 -102 204 204" className="w-full h-full overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        {/* Soft blue sphere: light toward the upper left, a gentle
            periwinkle deepening toward the rim. */}
        <radialGradient id="hgl-sphere" cx="38%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#E6EDFD" stopOpacity="0.62" />
          <stop offset="45%" stopColor="#BFCDF3" stopOpacity="0.72" />
          <stop offset="80%" stopColor="#97ACE4" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#8199DA" stopOpacity="0.9" />
        </radialGradient>
        {/* Light haze across the lower half, as on glass. */}
        <linearGradient id="hgl-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.2" />
        </linearGradient>
      </defs>

      <circle r={R} fill="url(#hgl-sphere)" />
      <circle r={R} fill="url(#hgl-haze)" />
      {initialLayers.map((d, i) => (
        <path
          key={i}
          ref={(el) => { pathRefs.current[i] = el; }}
          d={d}
          fill="#FFFFFF"
          fillOpacity={DOT_OPACITY[i]}
        />
      ))}
      <circle r={R - 0.4} fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="0.8" />
    </svg>
  );
}

const STAT_ICONS = { Roles: User, Datasets: Database, Partners: Handshake };

// Orbit ellipse in stage space (0–100), centred on the globe. The globe
// fills 76% of the stage; the orbit runs just past it on both sides.
const ORBIT = { cx: 52, cy: 50, rx: 48, ry: 16, tilt: -15 };
const GLOBE_SIZE = 76; // % of the stage

// Chip centres in stage % (the stage is a square), each resting on the
// globe's rim. Their entrance offset uses container units (cqw/cqh).
const CHIP_CENTERS = {
  Roles: { x: 70, y: 13 },
  Datasets: { x: 16, y: 44 },
  Partners: { x: 82, y: 77 },
};

/* Exported for the WebGL globe (HeroGlobe3D), which places the same chips
   around its own stage: `center` overrides the chip's spot (stage %), and
   `origin` is the point (stage %) the chip glides out from. */
export function StatChip({ value, label, index, shown, animate, center, origin }) {
  const Icon = STAT_ICONS[label] ?? User;
  const { x, y } = center ?? CHIP_CENTERS[label] ?? { x: 50, y: 50 };
  const { x: ox, y: oy } = origin ?? { x: ORBIT.cx, y: ORBIT.cy };
  // Start a short way in toward the globe (18% of the distance), slightly
  // small and blurred, then glide out — no overshoot.
  const dx = (ox - x) * 0.18;
  const dy = (oy - y) * 0.18;
  const delay = index * 220;
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
  return (
    <div
      className="absolute z-40 flex items-center gap-2.5 px-4 py-3 rounded-2xl border border-white/80 bg-white/55 backdrop-blur-xl shadow-[0_10px_30px_-12px_rgba(40,56,110,0.3),inset_0_1px_0_rgba(255,255,255,0.9)]"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        opacity: shown ? 1 : 0,
        filter: shown ? 'blur(0px)' : 'blur(6px)',
        transform: shown
          ? 'translate(-50%, -50%) scale(1)'
          : `translate(-50%, -50%) translate(${dx}cqw, ${dy}cqh) scale(0.94)`,
        transition: animate
          ? `transform 1100ms ${ease} ${delay}ms, opacity 900ms ${ease} ${delay}ms, filter 900ms ${ease} ${delay}ms`
          : 'none',
      }}
    >
      <Icon size={20} weight="regular" className="text-ink shrink-0" />
      <span className="text-[15px] leading-none whitespace-nowrap text-ink">
        <span className="font-semibold tabular-nums">{value}</span>{' '}
        <span className="font-medium">{label}</span>
      </span>
    </div>
  );
}

function Orbit({ part }) {
  const { cx, cy, rx, ry, tilt } = ORBIT;
  // Back half = the arc over the top (hidden behind the globe);
  // front half = the arc under the bottom (drawn over the globe).
  const d =
    part === 'back'
      ? `M${cx - rx} ${cy} A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`
      : `M${cx - rx} ${cy} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}`;
  return (
    <svg
      viewBox="0 0 100 100"
      className={`absolute inset-0 w-full h-full overflow-visible pointer-events-none ${part === 'back' ? 'z-10' : 'z-30'}`}
      aria-hidden="true"
      focusable="false"
    >
      <g transform={`rotate(${tilt} ${cx} ${cy})`}>
        <path
          d={d}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={part === 'back' ? 0.6 : 0.95}
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </svg>
  );
}

/* `settled` = the hero headline has finished typing; `spinMs` = how long
   that typing takes, so the globe comes to rest as the last letter lands.
   Chips pop out once both have happened. Reduced motion: no spin, no pop. */
export default function HeroGlobe({ stats = [], settled = true, spinMs = 1400 }) {
  const [reduced] = useState(prefersReducedMotion);
  const [spinDone, setSpinDone] = useState(reduced);
  const handleSettle = useCallback(() => setSpinDone(true), []);
  const chipsShown = spinDone && settled;

  return (
    // aria-hidden: purely decorative. On mobile, where this is hidden, the
    // stats strip under the hero announces the same numbers.
    <div aria-hidden="true" className="relative w-full max-w-[540px] aspect-square [container-type:size]">
      {/* Soft contact shadow under the globe */}
      <div
        className="absolute z-0 rounded-[50%]"
        style={{
          left: `${ORBIT.cx - GLOBE_SIZE * 0.36}%`,
          width: `${GLOBE_SIZE * 0.72}%`,
          top: `${ORBIT.cy + GLOBE_SIZE / 2 - 3}%`,
          height: '8%',
          background: 'radial-gradient(closest-side, rgba(40,56,110,0.22), rgba(40,56,110,0))',
        }}
      />

      <Orbit part="back" />

      {/* Globe, centred on the orbit */}
      <div
        className="absolute z-20"
        style={{
          width: `${GLOBE_SIZE}%`,
          height: `${GLOBE_SIZE}%`,
          left: `${ORBIT.cx - GLOBE_SIZE / 2}%`,
          top: `${ORBIT.cy - GLOBE_SIZE / 2}%`,
        }}
      >
        <Globe spin={!reduced} spinMs={spinMs} onSettle={handleSettle} />
      </div>


      <Orbit part="front" />

      {stats.map((s, i) => (
        <StatChip key={s.label} value={s.value} label={s.label} index={i} shown={chipsShown} animate={!reduced} />
      ))}
    </div>
  );
}
