import { curveFn, normalCurve } from '../model3d/curves.js';

/* How a keyframe eases to the next one (keys.js): a named ease, a curve
   of one's own as CSS writes it ('cubic-bezier(0.33, 1, 0.68, 1)',
   model3d/curves.js, shared with the 3D editor), or a spring as Figma
   writes one ('spring(300, 20, 1)': stiffness, damping, mass). A spring
   runs its whole course, from its push to where it's still, in the time
   between the two keyframes. And colours, eased through OKLab so a
   change from blue to yellow doesn't go grey half way. */

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const smooth = (p) => 0.5 - Math.cos(Math.PI * p) / 2;
const NAMED = {
  smooth,
  linear: (p) => p,
  in: (p) => p * p * p,
  out: (p) => 1 - (1 - p) ** 3,
  hold: () => 0,
};

// Springs as Figma names them: [stiffness, damping, mass].
export const SPRINGS = {
  gentle: { label: 'Gentle', s: [100, 15, 1] },
  quick: { label: 'Quick', s: [300, 20, 1] },
  bouncy: { label: 'Bouncy', s: [600, 15, 1] },
  slow: { label: 'Slow', s: [80, 20, 1] },
};
// What each of a spring's three numbers may be.
export const SPRING_LIMITS = [
  [1, 1000],
  [1, 100],
  [0.1, 10],
];
const NUM = '(-?(?:\\d+\\.?\\d*|\\.\\d+))';
const SPRING_RE = new RegExp(
  `^spring\\(\\s*${NUM}\\s*,\\s*${NUM}\\s*,\\s*${NUM}\\s*\\)$`,
  'i',
);
const r2 = (n) => Math.round(n * 100) / 100;

/** Spring `s`'s numbers [stiffness, damping, mass], kept in bounds; null
    when it isn't a spring (a string as written, or three numbers). */
export function parseSpring(s) {
  let n = null;
  if (Array.isArray(s) && s.length === 3) n = s.map(Number);
  else if (typeof s === 'string' && s.length <= 80) {
    const m = SPRING_RE.exec(s.trim());
    if (m) n = m.slice(1).map(Number);
  }
  return n && n.every(Number.isFinite)
    ? n.map((v, i) => r2(clamp(v, ...SPRING_LIMITS[i])))
    : null;
}
/** Numbers `s` as a spring string. */
export const springString = (s) => `spring(${parseSpring(s).join(', ')})`;

/** Where a spring is `t` seconds after its push, from 0 to its rest at 1. */
function springAt([k, c, m]) {
  const w0 = Math.sqrt(k / m);
  const z = c / (2 * Math.sqrt(k * m));
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z);
    return {
      at: (t) =>
        1 -
        Math.exp(-z * w0 * t) *
          (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t)),
      rate: z * w0,
    };
  }
  if (z === 1)
    return { at: (t) => 1 - Math.exp(-w0 * t) * (1 + w0 * t), rate: w0 / 2 };
  const s = w0 * Math.sqrt(z * z - 1),
    r1 = -z * w0 + s,
    r2 = -z * w0 - s;
  return {
    at: (t) => 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1),
    rate: -r1,
  };
}
// How close to its rest a spring is when it's still.
const REST = 0.001;
const SAMPLES = 256;
/** How long spring `s` takes from its push until it's still, in seconds. */
export function springLength(s) {
  const { at, rate } = springAt(s);
  // Well past still (its slowest part decayed many times over), then back
  // to the last moment it was still moving.
  const far = Math.min(60, Math.log(50 / REST) / Math.max(rate, 1e-3));
  const n = 1200;
  for (let i = n; i >= 0; i--)
    if (Math.abs(1 - at((far * i) / n)) > REST)
      return Math.max(0.05, (far * Math.min(n, i + 1)) / n);
  return 0.05;
}
const springs = new Map();
/** Spring string `s` as a function of time (0–1), else null: its course
    from push to still, fitted to that time. */
export function springFn(s) {
  if (typeof s !== 'string' || !s.startsWith('spring')) return null;
  let fn = springs.get(s);
  if (fn === undefined) {
    const n = parseSpring(s);
    fn = null;
    if (n) {
      const { at } = springAt(n);
      const len = springLength(n);
      const table = Float64Array.from({ length: SAMPLES + 1 }, (_, i) =>
        i === SAMPLES ? 1 : at((len * i) / SAMPLES),
      );
      fn = (p) => {
        if (p <= 0) return 0;
        if (p >= 1) return 1;
        const x = p * SAMPLES,
          i = Math.floor(x);
        return table[i] + (table[i + 1] - table[i]) * (x - i);
      };
    }
    if (springs.size > 200) springs.clear();
    springs.set(s, fn);
  }
  return fn;
}

/** Ease `e` (a name, a curve or a spring) as a function of time (0–1). */
export const easeFn = (e) =>
  (e && (NAMED[e] || curveFn(e) || springFn(e))) || smooth;

/** Ease `e` written the one way it's kept, else null: a name, 'spring'
    or a spring's name (gentle, quick, bouncy, slow) for that spring, a
    curve or a spring as written. */
export function normalEase(e) {
  if (typeof e !== 'string') return null;
  const v = e.trim();
  if (NAMED[v]) return v;
  const name = v.toLowerCase();
  if (name === 'spring') return springString(SPRINGS.quick.s);
  if (SPRINGS[name]) return springString(SPRINGS[name].s);
  if (name.startsWith('spring'))
    return parseSpring(v) ? springString(parseSpring(v)) : null;
  return normalCurve(v);
}

/* Colours. */
const NAMES = {
  white: '#ffffff',
  black: '#000000',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  orange: '#ffa500',
  purple: '#800080',
  pink: '#ffc0cb',
  grey: '#808080',
  gray: '#808080',
  transparent: '#00000000',
};
/** CSS colour `s` as [r, g, b, a] (0–1), else null (a colour this can't
    read: it changes at the next keyframe rather than easing). */
export function rgbaOf(s) {
  if (typeof s !== 'string') return null;
  let v = s.trim().toLowerCase();
  v = NAMES[v] || v;
  let m = /^#([0-9a-f]{3,8})$/.exec(v);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4)
      h = [...h].map((ch) => ch + ch).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
    return [n(0), n(2), n(4), h.length === 8 ? n(6) : 1];
  }
  m = /^rgba?\(([^)]+)\)$/.exec(v);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3) return null;
    const ch = (x) =>
      x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x) / 255;
    const a =
      p[3] == null
        ? 1
        : p[3].endsWith('%')
          ? parseFloat(p[3]) / 100
          : parseFloat(p[3]);
    const out = [ch(p[0]), ch(p[1]), ch(p[2]), a];
    return out.every(Number.isFinite) ? out.map((x) => clamp(x, 0, 1)) : null;
  }
  return null;
}
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
/** Colour [r, g, b] (0–1) in OKLab, where mixColor mixes. */
export function toLab([r, g, b]) {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function fromLab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => clamp(gam(c), 0, 1));
}
const hex2 = (x) =>
  Math.round(clamp(x, 0, 1) * 255)
    .toString(16)
    .padStart(2, '0');
/** [r, g, b, a] as '#rrggbb', or '#rrggbbaa' when it's see-through. */
export const hexOf = ([r, g, b, a = 1]) =>
  '#' + hex2(r) + hex2(g) + hex2(b) + (a < 0.998 ? hex2(a) : '');
/** Colour `a` a share `p` of the way to `b` (past either end for a curve
    that overshoots, held at the colours' bounds); one it can't read
    changes at the end. */
export function mixColor(a, b, p) {
  const x = rgbaOf(a),
    y = rgbaOf(b);
  if (!x || !y) return p >= 1 ? b : a;
  const q = clamp(p, -0.5, 1.5);
  // An end that's see-through takes the other's colour, so it fades rather
  // than going through black.
  const from = x[3] < 0.002 ? [...y.slice(0, 3), 0] : x;
  const to = y[3] < 0.002 ? [...x.slice(0, 3), 0] : y;
  const la = toLab(from),
    lb = toLab(to);
  const rgb = fromLab(la.map((v, i) => v + (lb[i] - v) * q));
  return hexOf([...rgb, clamp(from[3] + (to[3] - from[3]) * q, 0, 1)]);
}
