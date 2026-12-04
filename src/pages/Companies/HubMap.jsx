import { useRef, useState } from 'react';
import { gsap, useGSAP } from '../../lib/gsap';
import { isLand } from '../../components/landing/globe/landMask';

/* Equirectangular crop that holds every hub (SF → Seoul) with a margin. */
const LON_MIN = -135;
const LON_MAX = 150;
const LAT_MAX = 72;
const LAT_MIN = -46;
const ASPECT = (LON_MAX - LON_MIN) / (LAT_MAX - LAT_MIN);
const DOT_SPACING_PX = 6;
const TOP_HUBS = 8;
const LABEL_MIN = 7; // hubs with at least this many companies are always labelled

/* Marker diameter grows with the log of the count, so the Bay Area reads as
   the biggest hub without swallowing Los Angeles or Seattle next to it. */
const markerSize = (count) => Math.round(10 + Math.log2(count) * 3.4);

const project = (lat, lon) => ({ x: (lon - LON_MIN) / (LON_MAX - LON_MIN), y: (LAT_MAX - lat) / (LAT_MAX - LAT_MIN) });

const SETTLED = 'rgba(129,156,224,0.62)'; // periwinkle
const FRONT = [0.35, 0.6, 0.9].map((a) => `rgba(15,148,135,${a})`); // teal leading edge

/** Land dots for a canvas `width` CSS px wide: [x, y, u] with u = 0..1 west → east. */
function buildDots(width) {
  const pxPerDeg = width / (LON_MAX - LON_MIN);
  const step = Math.max(0.75, DOT_SPACING_PX / pxPerDeg);
  const dots = [];
  for (let lat = LAT_MAX - step / 2; lat > LAT_MIN; lat -= step) {
    for (let lon = LON_MIN + step / 2; lon < LON_MAX; lon += step) {
      if (!isLand(lat, lon)) continue;
      const p = project(lat, lon);
      dots.push(p.x * width, p.y * (width / ASPECT), p.x);
    }
  }
  return { dots, radius: Math.max(0.9, step * pxPerDeg * 0.3) };
}

/** Paint the map with the sweep at `progress` (0 = empty, 1 = complete). */
function paint(ctx, { dots, radius }, progress, width, height) {
  ctx.clearRect(0, 0, width, height);
  const front = progress * 1.2 - 0.08;
  const settled = new Path2D();
  const edges = [new Path2D(), new Path2D(), new Path2D()];
  for (let i = 0; i < dots.length; i += 3) {
    const t = (front - dots[i + 2]) / 0.12;
    if (t <= 0) continue;
    const x = dots[i];
    const y = dots[i + 1];
    if (t >= 1) {
      settled.moveTo(x + radius, y);
      settled.arc(x, y, radius, 0, Math.PI * 2);
    } else {
      const bucket = t < 0.33 ? 2 : t < 0.66 ? 1 : 0;
      const r = radius * (1 + (1 - t) * 0.6);
      edges[bucket].moveTo(x + r, y);
      edges[bucket].arc(x, y, r, 0, Math.PI * 2);
    }
  }
  ctx.fillStyle = SETTLED;
  ctx.fill(settled);
  edges.forEach((path, i) => {
    ctx.fillStyle = FRONT[i];
    ctx.fill(path);
  });
}

/**
 * "Where they build": a dot-matrix world (same land data as the landing
 * globe) that sweeps in west → east as the section scrolls through, with
 * a marker per hub that pops up as the sweep reaches it. Markers and the
 * ranked list both filter the directory to that hub.
 */
export default function HubMap({ hubs, total, activeHub, onPick, reduce }) {
  const root = useRef(null);
  const stage = useRef(null);
  const canvas = useRef(null);
  const [hovered, setHovered] = useState(null);
  const [showAll, setShowAll] = useState(false);
  // `hubs` arrives most-companies-first, so smaller markers render later
  // and sit on top of bigger neighbours.
  const mapped = hubs.filter((h) => h.lat !== null);
  const placed = mapped.map((h) => ({ id: h.id, ...project(h.lat, h.lon), r: markerSize(h.count) / 2 }));
  const unplaced = hubs.filter((h) => h.lat === null).reduce((n, h) => n + h.count, 0);
  const max = Math.max(...mapped.map((h) => h.count));
  const lead = mapped[0];
  // Only the toggle grows the list: expanding it as a side effect of picking
  // a hub would shift the page while it scrolls to the directory.
  const expanded = showAll;
  const ranked = expanded ? mapped : mapped.slice(0, TOP_HUBS);

  // Pointer targeting is "magnetic": the stage picks the marker whose centre
  // is nearest the pointer (within reach of its edge), so dense clusters like
  // the US East Coast stay usable even where the dots overlap. The marker
  // buttons themselves serve keyboard and screen-reader users.
  const nearestHub = (e) => {
    const box = stage.current.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    let best = null;
    let bestDist = Infinity;
    for (const m of placed) {
      const d = Math.hypot(m.x * box.width - x, m.y * box.height - y);
      if (d < bestDist && d <= m.r + 10) {
        best = m.id;
        bestDist = d;
      }
    }
    return best;
  };
  const pointing = placed.some((m) => m.id === hovered);
  // While one marker is hovered or focused, only its label shows.
  const spotlight = pointing ? hovered : null;

  useGSAP(
    () => {
      const el = canvas.current;
      const ctx = el?.getContext('2d');
      if (!ctx) return undefined;
      const state = { progress: reduce ? 1 : 0, layer: null, w: 0, h: 0 };

      const draw = () => state.layer && paint(ctx, state.layer, state.progress, state.w, state.h);
      const resize = () => {
        const w = stage.current.clientWidth;
        if (!w || w === state.w) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        state.w = w;
        state.h = w / ASPECT;
        el.width = Math.round(w * dpr);
        el.height = Math.round(state.h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        state.layer = buildDots(w);
        draw();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(stage.current);

      if (!reduce) {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: stage.current, start: 'top 88%', end: 'bottom 55%', scrub: 0.8 },
        });
        tl.to(state, { progress: 1, duration: 1, ease: 'none', onUpdate: draw }, 0);
        gsap.utils.toArray('[data-hub-dot]', root.current).forEach((dot) => {
          tl.fromTo(dot, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.1, ease: 'back.out(2.4)' }, Math.max(0, Number(dot.dataset.u) * 0.82 - 0.02));
        });
        tl.fromTo('[data-bar]', { scaleX: 0 }, { scaleX: 1, duration: 0.45, stagger: 0.035, ease: 'power3.out' }, 0.1);
      }

      return () => ro.disconnect();
    },
    { scope: root, dependencies: [reduce] }
  );

  return (
    <section ref={root} aria-labelledby="hubs-title" className="relative border-b border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-text-2">
            <span aria-hidden="true" className="h-px w-8 bg-[#0F9487]" />
            Where they build
          </p>
          <h2 id="hubs-title" className="mt-4 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            <span className="text-brand-navy">Bay Area first,</span> <span className="text-text-3">then {mapped.length - 1} more hubs from Lagos to Seoul</span>
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-text-2">
            {lead.count} of {total} companies are based in the {lead.label}. These are home bases; many teams also work from
            other cities{unplaced > 0 && `, and ${unplaced} are remote or don't name one`}. Pick a place to see who's there.
          </p>

          <ol id="hub-ranking" className="mt-7 space-y-0.5">
            {ranked.map((h) => {
              const on = activeHub === h.id;
              return (
                <li key={h.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => onPick(h.id)}
                    onPointerEnter={() => setHovered(h.id)}
                    onPointerLeave={() => setHovered(null)}
                    onFocus={() => setHovered(h.id)}
                    onBlur={() => setHovered(null)}
                    className={`grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-navy ${
                      on ? 'bg-navy-tint' : 'hover:bg-canvas'
                    }`}
                  >
                    <span className={`text-sm font-semibold ${on ? 'text-brand-navy' : 'text-ink'}`}>{h.label}</span>
                    <span className="text-sm font-semibold tabular-nums text-text-2">{h.count}</span>
                    <span aria-hidden="true" className="col-span-2 block h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
                      <span
                        data-bar
                        className="block h-full origin-left rounded-full"
                        style={{ width: `${(h.count / max) * 100}%`, background: 'linear-gradient(90deg, #819CE0 0%, #0F9487 100%)' }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {mapped.length > TOP_HUBS && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls="hub-ranking"
              onClick={() => setShowAll((v) => !v)}
              className="mt-2 ml-3 text-[13px] font-semibold text-brand-navy underline-offset-4 hover:text-ink hover:underline cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
            >
              {expanded ? 'Show the top 8' : `Show all ${mapped.length} places`}
            </button>
          )}
        </div>

        <div className="lg:col-span-8 lg:pt-10">
          <div
            className="relative overflow-hidden rounded-3xl border border-line p-3 sm:p-6"
            style={{ background: 'linear-gradient(180deg, rgba(129,156,224,0.14) 0%, rgba(129,156,224,0.05) 60%, rgba(15,148,135,0.08) 100%)' }}
          >
            <div
              ref={stage}
              className="relative w-full"
              style={{ aspectRatio: String(ASPECT), cursor: pointing ? 'pointer' : undefined }}
              onPointerMove={(e) => setHovered(nearestHub(e))}
              onPointerLeave={() => setHovered(null)}
              onClick={(e) => {
                const id = nearestHub(e);
                if (id) onPick(id);
              }}
            >
              <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
              {mapped.map((h) => {
                const p = project(h.lat, h.lon);
                const size = markerSize(h.count);
                const on = activeHub === h.id;
                const lit = on || hovered === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${h.label}: ${h.count} ${h.count === 1 ? 'company' : 'companies'}. Show in directory`}
                    onClick={(e) => {
                      // Pointer clicks are handled by the stage; this is the keyboard path.
                      e.stopPropagation();
                      onPick(h.id);
                    }}
                    onFocus={() => setHovered(h.id)}
                    onBlur={() => setHovered(null)}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-navy"
                    style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: size, height: size, zIndex: lit ? 3 : undefined }}
                  >
                    <span data-hub-dot data-u={p.x} className="absolute inset-0 block">
                      <span aria-hidden="true" className="hub-pulse pointer-events-none absolute inset-0 rounded-full bg-[#0F9487]/40" />
                      <span
                        aria-hidden="true"
                        className={`absolute inset-0 rounded-full ring-[3px] transition-[background-color,box-shadow] duration-300 ${
                          lit ? 'bg-brand-navy ring-white shadow-[0_0_0_6px_rgba(59,79,128,0.18)]' : 'bg-[#0F9487] ring-white/80'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}

              {/* Labels sit in their own layer above every marker, so a small
                  neighbour never covers a big hub's name. Big hubs are always
                  labelled (not on phones); the rest show on hover or focus. */}
              {mapped.map((h) => {
                const p = project(h.lat, h.lon);
                const size = markerSize(h.count);
                const lit = activeHub === h.id || hovered === h.id;
                const always = h.count >= LABEL_MIN;
                const shift = p.x < 0.12 ? `${-size / 2}px` : p.x > 0.88 ? `calc(-100% + ${size / 2}px)` : '-50%';
                return (
                  <span
                    key={h.id}
                    data-hub-dot
                    data-u={p.x}
                    aria-hidden="true"
                    className="pointer-events-none absolute"
                    style={{ left: `${p.x * 100}%`, top: `calc(${p.y * 100}% + ${size / 2 + 6}px)`, zIndex: lit ? 5 : 4 }}
                  >
                    <span
                      className={`block whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm transition-opacity duration-200 ${
                        lit || (always && !spotlight) ? 'opacity-100' : 'opacity-0'
                      } ${always && !lit ? 'max-sm:opacity-0' : ''}`}
                      style={{ transform: `translateX(${shift})` }}
                    >
                      {h.label} · {h.count}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
