/* ── Landing hero globe: WebGL scene ─────────────────────────────────────
   "Talent, connected": the continents are thousands of points of light
   (people), and arcs travel between them (matches) in the emerald "match"
   colour. Plain three.js, no React: HeroGlobe3D.jsx owns the canvas, sizing,
   visibility and input, and calls into the small API returned here.

   Layers, back to front: soft halo → depth-only occluder → glass sphere →
   land dots → graticule (construction lines) → arcs → orbit ring. The
   occluder writes depth just under the surface, so anything on the far
   side of the globe (dots, arcs, the back of the ring) is hidden for free.

   All shaders write sRGB brand colours straight to the canvas (no tone
   mapping, no colour-space conversion), so the globe matches the CSS. */

import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { isLand } from './landMask';

/* ── Tuning knobs ── */

// Idle spin after the intro. Set to 0 for a globe that rests once loaded
// (it still responds to drag, hover and click).
export const AUTO_ROTATE_DEG_PER_SEC = 2.4;
const INTRO_MS = 2000; // dots gather, guide lines draw, ring draws
const INTRO_SPIN_DEG = 150; // how far the globe turns while it assembles
const SCROLL_SPIN_DEG = 55; // extra turn as the hero scrolls away
const CENTER_LON = 18; // resting view: Europe / Africa
const CENTER_LAT = 16;
const FOV = 30;
const PITCH_LIMIT_DEG = 32; // how far a vertical drag can tilt the globe
const ARC_TAIL = 0.42; // length of an arc's bright head, as a share of the arc
const RING = { radius: 1.27, tiltX: 19.5, tiltZ: -15 };

const TIERS = {
  high: { samples: 60000, maxDpr: 2, antialias: true, autoArcs: 8, arcEveryMs: 800 },
  low: { samples: 26000, maxDpr: 1.5, antialias: false, autoArcs: 4, arcEveryMs: 1500 },
};
const ARC_POOL = 16;
const RIPPLE_COUNT = 4;

/* ── Brand colours, sRGB 0–1 ── */

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return new Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const WHITE = rgb('#FFFFFF');
const EMERALD = rgb('#12B886'); // --color-match: the match signal
const EMERALD_DEEP = rgb('#0E9C73'); // --color-match-strong: arc heads
const EMERALD_TINT = WHITE.clone().lerp(EMERALD, 0.45); // arc trails
const HALO = rgb('#E6EDFD');
// Sphere ramp: the same four stops as the original SVG globe.
const SPHERE = [rgb('#E6EDFD'), rgb('#BFCDF3'), rgb('#97ACE4'), rgb('#8199DA')];

const rad = (d) => (d * Math.PI) / 180;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const damp = (from, to, lambda, dt) => from + (to - from) * (1 - Math.exp(-lambda * dt));

// Small seeded PRNG so the dot field and arcs look the same on every load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── Geometry ── */

// Evenly spaced points on the sphere (Fibonacci lattice), kept where the
// land mask says land. Convention: (lat, lon) → (cosφ·sinλ, sinφ, cosφ·cosλ).
function buildLandPoints(samples, rand) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const pos = [];
  const seed = [];
  const scatter = [];
  for (let i = 0; i < samples; i++) {
    const y = 1 - (2 * (i + 0.5)) / samples;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (Math.atan2(x, z) * 180) / Math.PI;
    if (!isLand(lat, lon)) continue;
    pos.push(x, y, z);
    seed.push(rand());
    const u = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    scatter.push(Math.cos(a) * s, u, Math.sin(a) * s);
  }
  return {
    positions: new Float32Array(pos),
    seeds: new Float32Array(seed),
    scatter: new Float32Array(scatter),
    count: seed.length,
  };
}

// Latitude/longitude guide circles, as line segments carrying their
// position along the circle (aT, for the draw-on) and arc length (aDash).
function buildGraticule() {
  const SEG = 192;
  const R = 1.004;
  const pos = [];
  const t = [];
  const dash = [];
  const addCircle = (at, length) => {
    for (let i = 0; i < SEG; i++) {
      const a = i / SEG;
      const b = (i + 1) / SEG;
      pos.push(...at(a), ...at(b));
      t.push(a, b);
      dash.push(a * length, b * length);
    }
  };
  for (const lat of [-60, -30, 0, 30, 60]) {
    const c = Math.cos(rad(lat));
    const s = Math.sin(rad(lat));
    addCircle((u) => {
      const l = u * Math.PI * 2;
      return [c * Math.sin(l) * R, s * R, c * Math.cos(l) * R];
    }, Math.PI * 2 * c);
  }
  for (let lon = 0; lon < 180; lon += 30) {
    const l = rad(lon);
    addCircle((u) => {
      const p = u * Math.PI * 2;
      return [Math.cos(p) * Math.sin(l) * R, Math.sin(p) * R, Math.cos(p) * Math.cos(l) * R];
    }, Math.PI * 2);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('aT', new BufferAttribute(new Float32Array(t), 1));
  geo.setAttribute('aDash', new BufferAttribute(new Float32Array(dash), 1));
  return geo;
}

// A flat strip of (seg + 1) × 2 vertices. The vertex shader bends it along
// a curve and gives it a constant on-screen width, so one geometry serves
// every arc and the ring.
function buildRibbon(seg) {
  const n = (seg + 1) * 2;
  const t = new Float32Array(n);
  const side = new Float32Array(n);
  for (let i = 0; i <= seg; i++) {
    t[2 * i] = t[2 * i + 1] = i / seg;
    side[2 * i] = -1;
    side[2 * i + 1] = 1;
  }
  const index = [];
  for (let i = 0; i < seg; i++) {
    const a = 2 * i;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aT', new BufferAttribute(t, 1));
  geo.setAttribute('aSide', new BufferAttribute(side, 1));
  geo.setIndex(index);
  return geo;
}

/* ── Shaders ── */

const SPHERE_VERT = /* glsl */ `
  varying vec3 vN;
  void main() {
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Recreates the original SVG radial gradient (light toward the upper left,
// deepening periwinkle toward the rim), plus a white fresnel rim, a light
// haze on the lower half and a faint key-light sheen.
const SPHERE_FRAG = /* glsl */ `
  uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
  uniform float uOpacity;
  varying vec3 vN;
  void main() {
    vec3 n = normalize(vN);
    float t = clamp(length(n.xy - vec2(-0.245, 0.326)) / 1.47, 0.0, 1.0);
    vec3 c; float a;
    if (t < 0.45) { float k = t / 0.45; c = mix(uC0, uC1, k); a = mix(0.62, 0.72, k); }
    else if (t < 0.8) { float k = (t - 0.45) / 0.35; c = mix(uC1, uC2, k); a = mix(0.72, 0.82, k); }
    else { float k = (t - 0.8) / 0.2; c = mix(uC2, uC3, k); a = mix(0.82, 0.9, k); }
    float fres = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.6);
    c = mix(c, vec3(1.0), fres * 0.4);
    c = mix(c, vec3(1.0), smoothstep(0.1, -0.95, n.y) * 0.16);
    vec3 L = normalize(vec3(-0.5, 0.55, 0.65));
    c += pow(max(dot(n, L), 0.0), 14.0) * 0.2;
    gl_FragColor = vec4(min(c, vec3(1.0)), a * uOpacity);
  }
`;

const DOTS_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uIntro;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uCamDist;
  uniform vec4 uPointer;
  uniform vec4 uRipples[${RIPPLE_COUNT}];
  attribute float aSeed;
  attribute vec3 aScatter;
  varying float vAlpha;
  varying float vLens;
  varying float vRing;

  void main() {
    // Intro: each dot glides in from a loose cloud onto its continent.
    float k = clamp(uIntro * 1.45 - aSeed * 0.45, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - k, 3.0);
    vec3 start = normalize(position + aScatter * 0.85) * (1.3 + aSeed * 0.75);
    vec3 p = mix(start, position, e);

    // Pointer lens: dots near the cursor swell and lift.
    float lens = (1.0 - smoothstep(0.0, 0.3, distance(position, uPointer.xyz))) * uPointer.w;

    // Ripples: a ring of light spreading from where an arc lands.
    float ring = 0.0;
    for (int i = 0; i < ${RIPPLE_COUNT}; i++) {
      vec4 r = uRipples[i];
      if (r.w < 0.0) continue;
      float ang = acos(clamp(dot(position, r.xyz), -1.0, 1.0));
      float band = exp(-pow((ang - 0.04 - r.w * 0.8) * 18.0, 2.0));
      ring += band * (1.0 - smoothstep(0.5, 1.5, r.w));
    }

    p *= 1.0 + (lens * 0.045 + ring * 0.018) * e;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float facing = normalize(normalMatrix * position).z;
    float limb = smoothstep(-0.02, 0.38, facing);
    float twinkle = 0.93 + 0.07 * sin(uTime * 1.2 + aSeed * 40.0);
    vAlpha = mix(0.55, limb, e) * smoothstep(0.0, 0.12, uIntro) * twinkle;
    vLens = lens;
    vRing = clamp(ring, 0.0, 1.0);

    float size = uSize * (0.72 + 0.38 * max(facing, 0.0)) * (1.0 + lens * 1.25 + ring * 0.9);
    gl_PointSize = size * uPixelRatio * ((uCamDist - 1.0) / -mv.z);
  }
`;

const DOTS_FRAG = /* glsl */ `
  uniform vec3 uGlowColor;
  varying float vAlpha;
  varying float vLens;
  varying float vRing;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.3, d);
    if (a <= 0.0) discard;
    vec3 col = mix(vec3(1.0), uGlowColor, vRing * 0.55 + vLens * 0.22);
    gl_FragColor = vec4(col, a * clamp(vAlpha * (1.0 + vLens * 0.4 + vRing * 0.3), 0.0, 1.0));
  }
`;

const GRATICULE_VERT = /* glsl */ `
  attribute float aT;
  attribute float aDash;
  varying float vT;
  varying float vDash;
  varying float vFacing;
  void main() {
    vT = aT;
    vDash = aDash;
    vFacing = normalize(normalMatrix * position).z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GRATICULE_FRAG = /* glsl */ `
  uniform float uDraw;
  uniform float uAlpha;
  varying float vT;
  varying float vDash;
  varying float vFacing;
  void main() {
    if (vT > uDraw) discard;
    if (fract(vDash * 16.0) > 0.55) discard;
    gl_FragColor = vec4(1.0, 1.0, 1.0, uAlpha * smoothstep(0.0, 0.3, vFacing));
  }
`;

// Shared by arcs and the ring (RING defined): bend the ribbon along the
// curve and offset each side in screen space by a fixed pixel width.
const RIBBON_VERT = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  uniform float uH;
  uniform float uRadius;
  uniform float uWidth;
  uniform vec2 uRes;
  attribute float aT;
  attribute float aSide;
  varying float vT;
  varying float vSide;
  varying float vFront;
  const float PI = 3.141592653589793;

  vec3 curve(float t) {
  #ifdef RING
    float a = t * 2.0 * PI;
    return vec3(cos(a), 0.0, sin(a)) * uRadius;
  #else
    float c = clamp(dot(uA, uB), -0.9995, 0.9995);
    float w = acos(c);
    vec3 p = (sin((1.0 - t) * w) * uA + sin(t * w) * uB) / sin(w);
    return p * (1.0 + uH * sin(PI * t));
  #endif
  }

  void main() {
    float t = aT;
    float tb = t + 0.003;
    float sgn = 1.0;
    if (tb > 1.0) { tb = t - 0.003; sgn = -1.0; }
    vec3 here = curve(t);
    vec4 c0 = projectionMatrix * modelViewMatrix * vec4(here, 1.0);
    vec4 c1 = projectionMatrix * modelViewMatrix * vec4(curve(tb), 1.0);
    vec2 s0 = (c0.xy / c0.w) * uRes * 0.5;
    vec2 s1 = (c1.xy / c1.w) * uRes * 0.5;
    vec2 d = s1 - s0;
    float len = length(d);
    vec2 dir = len > 1e-5 ? (d / len) * sgn : vec2(1.0, 0.0);
    vec2 nrm = vec2(-dir.y, dir.x);
  #ifdef RING
    float w = uWidth;
    vFront = here.z / uRadius;
  #else
    float w = uWidth * (0.35 + 0.65 * sin(PI * t));
    vFront = 1.0;
  #endif
    c0.xy += nrm * aSide * w * c0.w / (uRes * 0.5);
    vT = t;
    vSide = aSide;
    gl_Position = c0;
  }
`;

const RIBBON_FRAG = /* glsl */ `
  uniform float uHead;
  uniform float uTail;
  uniform float uFade;
  uniform float uDraw;
  uniform float uOpacity;
  uniform vec3 uColA;
  uniform vec3 uColB;
  varying float vT;
  varying float vSide;
  varying float vFront;
  void main() {
    float edge = 1.0 - smoothstep(0.3, 1.0, abs(vSide));
  #ifdef RING
    if (vT > uDraw) discard;
    float a = mix(0.5, 0.95, smoothstep(-1.0, 1.0, vFront)) * uOpacity;
    gl_FragColor = vec4(uColA, a * edge);
  #else
    if (vT > uHead) discard;
    float k = smoothstep(uHead - uTail, uHead, vT);
    vec3 col = mix(uColA, uColB, k);
    gl_FragColor = vec4(col, mix(0.42, 1.0, k) * uFade * uOpacity * edge);
  #endif
  }
`;

const HALO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HALO_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSize;
  varying vec2 vUv;
  void main() {
    float r = length((vUv - 0.5) * uSize);
    float a = (1.0 - smoothstep(1.0, uSize * 0.5, r)) * smoothstep(0.92, 1.03, r);
    gl_FragColor = vec4(uColor, a * a * uOpacity);
  }
`;

/* ── Scene ── */

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{
 *   tier?: 'high' | 'low',
 *   reducedMotion?: boolean,
 *   globeFraction?: number,   // globe radius ÷ half the canvas's smaller side
 *   onIntroDone?: () => void,
 *   onHoverChange?: (hovering: boolean) => void,
 *   onContextLost?: () => void,
 * }} options
 */
export function createGlobeScene(canvas, options = {}) {
  const tier = TIERS[options.tier] ?? TIERS.high;
  const reduced = Boolean(options.reducedMotion);
  const globeFraction = options.globeFraction ?? 0.56;
  const rand = mulberry32(20260412);

  const renderer = new WebGLRenderer({
    canvas,
    antialias: tier.antialias,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NoToneMapping;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.set(0, 0, 5);

  const rig = new Group(); // pointer tilt
  const globe = new Group(); // spin + drag
  scene.add(rig);
  rig.add(globe);

  // Halo: a soft periwinkle-white glow just outside the rim.
  const haloSize = 3.1;
  const haloMat = new ShaderMaterial({
    vertexShader: HALO_VERT,
    fragmentShader: HALO_FRAG,
    uniforms: { uColor: { value: HALO }, uOpacity: { value: 0 }, uSize: { value: haloSize } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const halo = new Mesh(new PlaneGeometry(haloSize, haloSize), haloMat);
  halo.renderOrder = -1;
  rig.add(halo);

  // Depth-only occluder just under the surface.
  const occluder = new Mesh(new SphereGeometry(0.985, 64, 48), new MeshBasicMaterial({ colorWrite: false }));
  occluder.renderOrder = 0;
  globe.add(occluder);

  const sphereMat = new ShaderMaterial({
    vertexShader: SPHERE_VERT,
    fragmentShader: SPHERE_FRAG,
    uniforms: {
      uC0: { value: SPHERE[0] },
      uC1: { value: SPHERE[1] },
      uC2: { value: SPHERE[2] },
      uC3: { value: SPHERE[3] },
      uOpacity: { value: reduced ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
  });
  const sphere = new Mesh(new SphereGeometry(1, 96, 72), sphereMat);
  sphere.renderOrder = 1;
  globe.add(sphere);

  // Land dots.
  const land = buildLandPoints(tier.samples, rand);
  const dotsGeo = new BufferGeometry();
  dotsGeo.setAttribute('position', new BufferAttribute(land.positions, 3));
  dotsGeo.setAttribute('aSeed', new BufferAttribute(land.seeds, 1));
  dotsGeo.setAttribute('aScatter', new BufferAttribute(land.scatter, 3));
  const ripples = Array.from({ length: RIPPLE_COUNT }, () => new Vector4(0, 0, 1, -1));
  const dotsMat = new ShaderMaterial({
    vertexShader: DOTS_VERT,
    fragmentShader: DOTS_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uIntro: { value: reduced ? 1 : 0 },
      uSize: { value: 2.4 },
      uPixelRatio: { value: 1 },
      uCamDist: { value: 5 },
      uPointer: { value: new Vector4(0, 0, 1, 0) },
      uRipples: { value: ripples },
      uGlowColor: { value: EMERALD },
    },
    transparent: true,
    depthWrite: false,
  });
  const dots = new Points(dotsGeo, dotsMat);
  dots.renderOrder = 2;
  dots.frustumCulled = false;
  globe.add(dots);

  // Graticule: the globe's own construction lines, drawn on during the
  // intro and then left as a faint guide.
  const gratMat = new ShaderMaterial({
    vertexShader: GRATICULE_VERT,
    fragmentShader: GRATICULE_FRAG,
    uniforms: { uDraw: { value: reduced ? 1 : 0 }, uAlpha: { value: reduced ? 0.14 : 0.6 } },
    transparent: true,
    depthWrite: false,
  });
  const graticule = new LineSegments(buildGraticule(), gratMat);
  graticule.renderOrder = 3;
  globe.add(graticule);

  // Arcs: one shared ribbon, one material per pooled arc.
  const ribbon = buildRibbon(96);
  const arcWidth = { value: 1.8 };
  const ribbonRes = { value: new Vector2(1, 1) };
  const arcs = Array.from({ length: ARC_POOL }, () => {
    const uniforms = {
      uA: { value: new Vector3(0, 0, 1) },
      uB: { value: new Vector3(1, 0, 0) },
      uH: { value: 0.1 },
      uRadius: { value: 1 },
      uWidth: arcWidth,
      uRes: ribbonRes,
      uHead: { value: 0 },
      uTail: { value: ARC_TAIL },
      uFade: { value: 1 },
      uDraw: { value: 1 },
      uOpacity: { value: 1 },
      uColA: { value: EMERALD_TINT },
      uColB: { value: EMERALD_DEEP },
    };
    const mat = new ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      uniforms,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new Mesh(ribbon, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 4;
    globe.add(mesh);
    return { mesh, uniforms, active: false, auto: false, t0: 0, dur: 1, hold: 0, fade: 0.8, landed: false };
  });

  // Orbit ring, fixed in the rig (it doesn't spin with the globe).
  const ringUniforms = {
    uA: { value: new Vector3() },
    uB: { value: new Vector3() },
    uH: { value: 0 },
    uRadius: { value: RING.radius },
    uWidth: { value: 1.2 },
    uRes: ribbonRes,
    uHead: { value: 1 },
    uTail: { value: 1 },
    uFade: { value: 1 },
    uDraw: { value: reduced ? 1 : 0 },
    uOpacity: { value: 1 },
    uColA: { value: WHITE },
    uColB: { value: WHITE },
  };
  const ringMat = new ShaderMaterial({
    vertexShader: RIBBON_VERT,
    fragmentShader: RIBBON_FRAG,
    uniforms: ringUniforms,
    defines: { RING: '' },
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const ring = new Mesh(buildRibbon(256), ringMat);
  ring.frustumCulled = false;
  ring.renderOrder = 5;
  const ringPivot = new Group();
  ringPivot.rotation.set(rad(RING.tiltX), 0, rad(RING.tiltZ), 'ZXY');
  ringPivot.add(ring);
  rig.add(ringPivot);

  /* ── State ── */

  const basePitch = rad(CENTER_LAT);
  const baseYaw = -rad(CENTER_LON);
  const st = {
    clock: 0,
    intro: reduced ? 1 : 0,
    introDone: false,
    yaw: baseYaw,
    pitch: basePitch,
    yawVel: 0,
    scroll: 0,
    scrollYaw: 0,
    tiltX: 0,
    tiltY: 0,
    tiltTargetX: 0,
    tiltTargetY: 0,
    hoverTarget: 0,
    hovering: false,
    dragging: false,
    downX: 0,
    downY: 0,
    downT: 0,
    lastX: 0,
    lastY: 0,
    lastT: 0,
    moved: 0,
    spawnIn: 0,
    rippleIdx: 0,
    rippleT0: new Float32Array(RIPPLE_COUNT).fill(-1),
    globeDiameterPx: 400,
    allowed: false,
  };
  const pointerTarget = new Vector3(0, 0, 1);
  const _v = new Vector3();
  const _w = new Vector3();
  const _f = new Vector3();
  const _inv = new Matrix4();

  const applyRotation = () => {
    const introSpin = reduced ? 0 : -rad(INTRO_SPIN_DEG) * (1 - easeOutCubic(st.intro));
    globe.rotation.set(st.pitch, st.yaw + st.scrollYaw + introSpin, 0, 'XYZ');
    rig.rotation.set(st.tiltY, st.tiltX, 0);
  };

  /* ── Arcs & ripples ── */

  const landDir = (i, out) =>
    out.set(land.positions[i * 3], land.positions[i * 3 + 1], land.positions[i * 3 + 2]);

  // How directly a globe-space direction faces the camera right now.
  const facing = (dir) => _f.copy(dir).transformDirection(globe.matrixWorld).z;

  const addRipple = (dir) => {
    if (reduced) return;
    const i = st.rippleIdx++ % RIPPLE_COUNT;
    ripples[i].set(dir.x, dir.y, dir.z, 0);
    st.rippleT0[i] = st.clock;
  };

  const freeArc = () => arcs.find((a) => !a.active);

  const launchArc = (from, to, { auto = false, delay = 0, isStatic = false } = {}) => {
    const arc = freeArc();
    if (!arc) return;
    const ang = Math.acos(Math.min(1, Math.max(-1, from.dot(to))));
    arc.uniforms.uA.value.copy(from);
    arc.uniforms.uB.value.copy(to);
    arc.uniforms.uH.value = 0.05 + 0.24 * (ang / Math.PI);
    arc.active = true;
    arc.auto = auto;
    arc.landed = isStatic;
    arc.t0 = st.clock + delay;
    arc.dur = 1.5 + ang * 0.7;
    arc.hold = 0.5;
    arc.fade = 0.9;
    arc.isStatic = isStatic;
    arc.uniforms.uHead.value = isStatic ? 1 : 0;
    arc.uniforms.uTail.value = isStatic ? 1 : ARC_TAIL;
    arc.uniforms.uFade.value = isStatic ? 0.75 : 1;
    arc.mesh.visible = true;
  };

  // A random land point facing the viewer, and a partner 30–105° away.
  const pickPair = (fromDir) => {
    const from = new Vector3();
    if (fromDir) from.copy(fromDir);
    else {
      let best = -2;
      for (let n = 0; n < 40; n++) {
        landDir(Math.floor(rand() * land.count), _v);
        const f = facing(_v);
        if (f > best) {
          best = f;
          from.copy(_v);
        }
        if (f > 0.45) break;
      }
    }
    const to = new Vector3();
    for (let n = 0; n < 60; n++) {
      landDir(Math.floor(rand() * land.count), to);
      const ang = Math.acos(Math.min(1, Math.max(-1, from.dot(to))));
      if (ang > rad(30) && ang < rad(105) && facing(to) > -0.15) return [from, to];
    }
    return null;
  };

  const updateArcs = () => {
    for (const arc of arcs) {
      if (!arc.active || arc.isStatic) continue;
      const age = st.clock - arc.t0;
      if (age < 0) {
        arc.mesh.visible = false;
        continue;
      }
      arc.mesh.visible = true;
      const travel = clamp01(age / arc.dur);
      const head = easeInOutCubic(travel) * (1 + ARC_TAIL);
      arc.uniforms.uHead.value = head;
      if (!arc.landed && head >= 1) {
        arc.landed = true;
        addRipple(arc.uniforms.uB.value);
      }
      const fadeStart = arc.dur + arc.hold;
      arc.uniforms.uFade.value = age < fadeStart ? 1 : 1 - clamp01((age - fadeStart) / arc.fade);
      if (age > fadeStart + arc.fade) {
        arc.active = false;
        arc.mesh.visible = false;
      }
    }
  };

  const updateRipples = () => {
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      if (st.rippleT0[i] < 0) continue;
      const age = st.clock - st.rippleT0[i];
      if (age > 1.6) {
        st.rippleT0[i] = -1;
        ripples[i].w = -1;
      } else ripples[i].w = age;
    }
  };

  // Snap a clicked point to the nearest land dot (if one is close), then
  // fan arcs out from it to other continents.
  const burst = (dir) => {
    let bestI = -1;
    let bestD = 0.22;
    for (let i = 0; i < land.count; i += 3) {
      const dx = land.positions[i * 3] - dir.x;
      const dy = land.positions[i * 3 + 1] - dir.y;
      const dz = land.positions[i * 3 + 2] - dir.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD * bestD) {
        bestD = Math.sqrt(d);
        bestI = i;
      }
    }
    const origin = bestI >= 0 ? landDir(bestI, new Vector3()) : dir.clone();
    addRipple(origin);
    for (let n = 0; n < 5; n++) {
      const pair = pickPair(origin);
      if (pair) launchArc(pair[0], pair[1], { delay: n * 0.09 });
    }
  };

  /* ── Input ── */

  // Ray from the camera through a canvas pixel; returns the hit direction
  // in globe space, or null if the ray misses the sphere.
  const hitTest = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return null;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    _v.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
    const o = camera.position;
    const b = o.dot(_v);
    const disc = b * b - (o.lengthSq() - 1);
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    _w.copy(o).addScaledVector(_v, t);
    scene.updateMatrixWorld();
    _inv.copy(globe.matrixWorld).invert();
    return _w.applyMatrix4(_inv).normalize();
  };

  const setHovering = (h) => {
    if (h === st.hovering) return;
    st.hovering = h;
    options.onHoverChange?.(h);
  };

  /* ── Loop ── */

  let raf = 0;
  let last = 0;

  const isIdle = () =>
    !st.dragging &&
    Math.abs(st.yawVel) < 1e-4 &&
    Math.abs(dotsMat.uniforms.uPointer.value.w - st.hoverTarget) < 0.01 &&
    Math.abs(st.tiltX - st.tiltTargetX) < 1e-4 &&
    Math.abs(st.tiltY - st.tiltTargetY) < 1e-4;

  const update = (dt) => {
    st.clock += dt;

    if (!reduced && st.intro < 1) {
      st.intro = clamp01(st.intro + (dt * 1000) / INTRO_MS);
      const u = st.intro;
      dotsMat.uniforms.uIntro.value = u;
      sphereMat.uniforms.uOpacity.value = smooth(0, 0.4, u);
      gratMat.uniforms.uDraw.value = easeOutCubic(clamp01(u / 0.6));
      gratMat.uniforms.uAlpha.value = u < 0.6 ? 0.6 : 0.6 - 0.46 * smooth(0.6, 1, u);
      ringUniforms.uDraw.value = easeOutCubic(clamp01((u - 0.2) / 0.6));
    }
    haloMat.uniforms.uOpacity.value = 0.55 * (reduced ? 1 : smooth(0.15, 0.85, st.intro));
    if (st.intro >= 1 && !st.introDone) {
      st.introDone = true;
      options.onIntroDone?.();
    }

    // Spin: drag inertia, then a slow idle drift that fades in after the intro.
    if (!st.dragging) {
      st.yaw += st.yawVel * dt;
      st.yawVel *= Math.exp(-2.4 * dt);
      if (Math.abs(st.yawVel) < 1e-4) st.yawVel = 0;
      st.pitch = damp(st.pitch, basePitch, 0.9, dt);
      if (!reduced && st.introDone) {
        const ramp = smooth(0, 1.5, st.clock - INTRO_MS / 1000);
        st.yaw += rad(AUTO_ROTATE_DEG_PER_SEC) * ramp * dt;
      }
    }
    if (!reduced) st.scrollYaw = damp(st.scrollYaw, st.scroll * rad(SCROLL_SPIN_DEG), 6, dt);
    st.tiltX = damp(st.tiltX, st.tiltTargetX, 3, dt);
    st.tiltY = damp(st.tiltY, st.tiltTargetY, 3, dt);
    applyRotation();
    scene.updateMatrixWorld();

    // Pointer lens follows the cursor across the surface.
    const ptr = dotsMat.uniforms.uPointer.value;
    _v.set(ptr.x, ptr.y, ptr.z).lerp(pointerTarget, 1 - Math.exp(-14 * dt)).normalize();
    ptr.set(_v.x, _v.y, _v.z, damp(ptr.w, st.hoverTarget, 7, dt));
    dotsMat.uniforms.uTime.value = st.clock;

    if (!reduced) {
      if (st.intro > 0.9) {
        st.spawnIn -= dt * 1000;
        const live = arcs.reduce((n, a) => n + (a.active && a.auto ? 1 : 0), 0);
        if (st.spawnIn <= 0 && live < tier.autoArcs) {
          const pair = pickPair();
          if (pair) launchArc(pair[0], pair[1], { auto: true });
          st.spawnIn = tier.arcEveryMs * (0.6 + rand() * 0.8);
        }
      }
      updateArcs();
      updateRipples();
    }
  };

  const frame = (ts) => {
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 1 / 60;
    last = ts;
    update(dt);
    renderer.render(scene, camera);
    if (reduced && isIdle()) {
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  const kick = () => {
    if (!st.allowed || raf) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };

  const renderOnce = () => {
    applyRotation();
    renderer.render(scene, camera);
  };

  // Reduced motion: a still network, with a few arcs drawn in full.
  if (reduced) {
    applyRotation();
    scene.updateMatrixWorld();
    for (let n = 0; n < 6; n++) {
      const pair = pickPair();
      if (pair) launchArc(pair[0], pair[1], { isStatic: true });
    }
  }

  const onContextLost = (e) => {
    e.preventDefault();
    options.onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  /* ── Public API ── */

  return {
    /** Size the drawing buffer to the canvas's CSS box. */
    resize(width, height) {
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, tier.maxDpr);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const gv = (globeFraction * Math.min(width, height)) / height;
      const dist = 1 / Math.sin(Math.atan(gv * Math.tan(rad(FOV / 2))));
      camera.position.set(0, 0, dist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      const radiusPx = (gv * height) / 2;
      st.globeDiameterPx = radiusPx * 2;
      dotsMat.uniforms.uPixelRatio.value = dpr;
      dotsMat.uniforms.uCamDist.value = dist;
      dotsMat.uniforms.uSize.value = Math.min(3.4, Math.max(1.4, radiusPx * 0.0102));
      ribbonRes.value.set(width * dpr, height * dpr);
      arcWidth.value = 1.45 * dpr;
      ringUniforms.uWidth.value = 0.65 * dpr;
      if (reduced) renderOnce();
    },

    /** Run while visible; pause when off-screen or the tab is hidden. */
    setActive(active) {
      st.allowed = active;
      if (!active && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (active && !reduced) kick();
      else if (active) renderOnce();
    },

    /** Hero scroll progress, 0 at the top → 1 once the hero has left. */
    setScroll(progress) {
      st.scroll = clamp01(progress);
    },

    /** Pointer anywhere on the page: tilt toward it, hover the surface, drag. */
    pointerMove(clientX, clientY, isFinePointer) {
      // Reduced motion: no parallax tilt; the globe moves only when dragged.
      if (isFinePointer && !reduced) {
        st.tiltTargetX = Math.max(-1, Math.min(1, (clientX / window.innerWidth) * 2 - 1)) * 0.16;
        st.tiltTargetY = Math.max(-1, Math.min(1, (clientY / window.innerHeight) * 2 - 1)) * 0.1;
      }
      if (st.dragging) {
        const now = performance.now();
        const dx = clientX - st.lastX;
        const dy = clientY - st.lastY;
        const perPx = Math.PI / Math.max(200, st.globeDiameterPx);
        st.yaw += dx * perPx;
        st.pitch = Math.max(
          basePitch - rad(PITCH_LIMIT_DEG),
          Math.min(basePitch + rad(PITCH_LIMIT_DEG), st.pitch + dy * perPx * 0.7)
        );
        const dtSec = Math.max(1 / 240, (now - st.lastT) / 1000);
        st.yawVel = st.yawVel * 0.6 + ((dx * perPx) / dtSec) * 0.4;
        st.moved += Math.abs(dx) + Math.abs(dy);
        st.lastX = clientX;
        st.lastY = clientY;
        st.lastT = now;
      }
      const hit = isFinePointer || st.dragging ? hitTest(clientX, clientY) : null;
      if (hit) pointerTarget.copy(hit);
      st.hoverTarget = hit && isFinePointer ? 1 : 0;
      setHovering(Boolean(hit));
      kick();
    },

    /** Returns true if the press landed on the globe (so a drag started). */
    pointerDown(clientX, clientY) {
      const hit = hitTest(clientX, clientY);
      if (!hit) return false;
      pointerTarget.copy(hit);
      st.dragging = true;
      st.downX = st.lastX = clientX;
      st.downY = st.lastY = clientY;
      st.downT = st.lastT = performance.now();
      st.moved = 0;
      st.yawVel = 0;
      kick();
      return true;
    },

    pointerUp(clientX, clientY) {
      if (!st.dragging) return;
      st.dragging = false;
      const quick = performance.now() - st.downT < 350;
      if (st.moved < 6 && quick) {
        st.yawVel = 0;
        const hit = hitTest(clientX, clientY);
        if (hit && !reduced) burst(hit.clone());
      } else {
        // Reduced motion: the globe stops where the drag ends (no coasting).
        st.yawVel = reduced ? 0 : Math.max(-5, Math.min(5, st.yawVel));
      }
      kick();
    },

    pointerLeave() {
      st.tiltTargetX = 0;
      st.tiltTargetY = 0;
      st.hoverTarget = 0;
      setHovering(false);
      kick();
    },

    dispose() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      canvas.removeEventListener('webglcontextlost', onContextLost);
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
      ribbon.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
