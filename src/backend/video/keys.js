import { easeFn, mixColor, normalEase } from './eases.js';
import { bendOf, hasBends, pathAt } from './paths.js';
import {
  LENS_SHAPES,
  LINE_SHAPES,
  ROUND_SHAPES,
  SHADE_SHAPES,
  SHAPE_LABEL,
  STROKE_SHAPES,
  shapeSize,
} from './shapes.js';

/* A video edit's named looks and keyframes, without drawing (frame.js
   draws; ops.js and the server read and set them): how clips come in and
   go out, move while they show, the transitions between scenes, where
   words sit, and keyframes eased between. */

// How a clip comes in or goes out, and its stacked animations: anims.js.
export { ANIMS, animsFor } from './anims.js';
// A clip's slow move while it shows (`motion`, by `amount`): the camera
// closing in, pulling back or drifting.
export const MOTIONS = [
  ['in', 'Close in'],
  ['out', 'Pull back'],
  ['left', 'Drift left'],
  ['right', 'Drift right'],
  ['up', 'Drift up'],
  ['down', 'Drift down'],
];
// From one scene to the next (`trans` on the one coming in).
export const TRANSITIONS = [
  ['dissolve', 'Dissolve'],
  ['black', 'Dip to black'],
  ['white', 'Dip to white'],
  ['push-left', 'Push left'],
  ['push-right', 'Push right'],
  ['push-up', 'Push up'],
  ['push-down', 'Push down'],
  ['slide', 'Slide over'],
  ['wipe', 'Wipe'],
  ['zoom', 'Zoom through'],
  ['blur', 'Blur'],
  ['flash', 'Flash'],
  ['whip', 'Whip pan'],
  ['iris', 'Iris'],
  ['streak', 'Light streak'],
  ['glow', 'Dip to glow'],
];
export const TRANS_DUR = 0.6;
// What keyframes can change: where a clip is, its size, turn, opacity,
// blur and tilt in 3D (its pose, frame.js poseAt; tilt.js), and looks of
// its own drawn from the clip (keyedAt): words' colour, size and letter
// spacing, a shape's size, fill, line and corners, a picture's or a
// video's corners.
export const POSE_KEYS = [
  'x',
  'y',
  'scale',
  'rot',
  'opacity',
  'blur',
  'rx',
  'ry',
];
export const FIELD_KEYS = [
  'color',
  'size',
  'ls',
  'w',
  'h',
  'fill',
  'stroke',
  'sw',
  'rad',
];
// Where a tilted clip's depth of field is sharp (tilt.js): its own pixels
// across and down from its middle, so it can follow what's in it (words
// as they're typed).
export const FOCUS_KEYS = ['focx', 'focy'];
// What part of its picture a video or a picture shows, as shares of it from
// its left, top, right and bottom (frame.js cropOf), always keyed together.
export const CROP_KEYS = ['cropl', 'cropt', 'cropr', 'cropb'];
export const KEYABLE = [...POSE_KEYS, ...FIELD_KEYS, ...FOCUS_KEYS];
export const KEY_BASE = {
  x: 0,
  y: 0,
  scale: 1,
  rot: 0,
  opacity: 1,
  blur: 0,
  rx: 0,
  ry: 0,
  focx: 0,
  focy: 0,
  vol: 1,
  speed: 1,
  color: '#ffffff',
  size: 96,
  ls: 0,
  sw: 10,
  rad: 0,
};
// A keyed look's bounds as it's drawn (a curve past its mark can't make
// words a negative size).
const FIELD_BOUNDS = {
  size: [1, 2000],
  w: [1, 20000],
  h: [1, 20000],
  sw: [0, 400],
  rad: [0, 4000],
};
// A sound's volume has keyframes too (mix.js), on the timeline's line
// over its waves and the inspector's Volume.
export const SOUND_KEYS = ['vol'];
// So has a video's or a sound's speed: a speed ramp (speedMap.js), on the
// timeline's speed line and the inspector's Speed. Not an HTML scene (its
// layers are read at one speed: sceneLayers.js), nor a freeze frame (one
// frame: freeze.js), nor a camera lifted out of a recording or that
// recording: the two keep one speed (lift.js).
const ramps = (c) =>
  (c.kind === 'audio' ||
    (c.kind === 'video' &&
      !!c.asset &&
      !c.html &&
      !Number.isFinite(c.freeze))) &&
  !c.lift &&
  !c.lifted;
// Eases by name; a keyframe may also have a curve or a spring (eases.js).
export const KEY_EASES = [
  ['smooth', 'Smooth'],
  ['linear', 'Linear'],
  ['in', 'Ease in'],
  ['out', 'Ease out'],
  ['hold', 'Hold'],
];
// Words' corners and edges: a 3 × 3 grid, a margin in from the frame's.
export const TEXT_POS = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
// Keyframes this near each other are at one time (a frame at 60 fps).
export const NEAR = 1 / 60;

/** What clip `c` can have keyframes of. */
export function keyableFor(c) {
  if (c.kind === 'audio')
    return [...SOUND_KEYS, ...(ramps(c) ? ['speed'] : [])];
  // A group: where it puts its layers, their size, turn, opacity and blur.
  if (c.kind === 'group') return [...POSE_KEYS, ...FOCUS_KEYS];
  const heard = c.kind === 'video' && !c.html && !c.rec;
  if (c.kind === 'text')
    return [...POSE_KEYS, ...FOCUS_KEYS, 'color', 'size', 'ls'];
  if (c.kind === 'shape') {
    const kind = SHAPE_LABEL[c.shape] ? c.shape : 'rect';
    const line = LINE_SHAPES.includes(kind),
      lens = LENS_SHAPES.includes(kind),
      stroked = STROKE_SHAPES.includes(kind);
    return [
      ...POSE_KEYS,
      ...FOCUS_KEYS,
      'w',
      ...(line ? [] : ['h']),
      ...(!lens && !stroked ? ['fill'] : []),
      ...(kind !== 'mark' && !SHADE_SHAPES.includes(kind)
        ? ['stroke', 'sw']
        : []),
      ...(ROUND_SHAPES.includes(kind) ? ['rad'] : []),
    ];
  }
  // A recording's camera keeps its own shape (record.js).
  return [
    ...POSE_KEYS,
    ...FOCUS_KEYS,
    ...(c.rec ? [] : ['rad']),
    ...(heard ? SOUND_KEYS : []),
    ...(ramps(c) ? ['speed'] : []),
  ];
}

/** Clip `c`'s own value of `prop` (without keyframes): what it's drawn
    with when it's set to nothing. */
export function baseOf(c, prop) {
  if (c[prop] != null) return c[prop];
  if (c.kind === 'shape' && (prop === 'w' || prop === 'h'))
    return shapeSize(c)[prop];
  if (prop === 'fill') return c.shape === 'mark' ? '#ffd60a66' : null;
  if (prop === 'stroke')
    return c.kind === 'shape' && STROKE_SHAPES.includes(c.shape)
      ? '#ff453a'
      : null;
  // A rounded box's corners before they were set (frame.js maskPath).
  if (prop === 'rad' && c.kind !== 'shape' && c.mask === 'round') return 24;
  return KEY_BASE[prop] ?? null;
}

/** Value `a` a share `p` of the way to `b`: numbers, or colours through
    OKLab (eases.js); anything else changes at the end. */
const mix = (a, b, p) =>
  typeof a === 'number' && typeof b === 'number'
    ? a + (b - a) * p
    : typeof a === 'string' && typeof b === 'string'
      ? mixColor(a, b, p)
      : p >= 1
        ? b
        : a;

/** Clip `c`'s value of `prop` at `lt` seconds into it: its keyframes
    (`keys[prop]`: [[t, value, ease]], t from the clip's start, the ease
    to the next one: a name, a curve or a spring, eases.js) if it has
    any, else its own. At a keyframe's own time it's that keyframe's
    value, so a hold lasts up to the next keyframe, not onto it. */
export function valueAt(c, prop, lt) {
  const list = c.keys?.[prop];
  if (!list?.length) return baseOf(c, prop);
  // Where it is along a curved path (paths.js): both axes at once.
  if ((prop === 'x' || prop === 'y') && hasBends(c)) {
    const [x, y] = pathAt(
      c.keys.x || [[0, baseOf(c, 'x')]],
      c.keys.y || [[0, baseOf(c, 'y')]],
      lt,
    );
    return prop === 'x' ? x : y;
  }
  let lo = 0,
    hi = list.length - 1;
  if (lt <= list[0][0]) return list[0][1];
  if (!(lt < list[hi][0])) return list[hi][1];
  // Find the last key at or before lt. Read the keys themselves: the
  // editor can change times, values and eases in place between frames.
  while (hi > lo + 1) {
    const mid = (lo + hi) >>> 1;
    if (list[mid][0] <= lt) lo = mid;
    else hi = mid;
  }
  const a = list[lo],
    b = list[hi];
  if (a[2] === 'hold') return a[1];
  const p = (lt - a[0]) / (b[0] - a[0]);
  return mix(a[1], b[1], easeFn(a[2])(p));
}

/** Clip `c` as it's drawn `lt` seconds into it: its keyed looks
    (FIELD_KEYS) at their values then, or the clip itself when it has
    none. */
export function keyedAt(c, lt) {
  if (!c.keys) return c;
  let out = null;
  for (const p of FIELD_KEYS) {
    if (!c.keys[p]?.length) continue;
    out ||= { ...c };
    const v = valueAt(c, p, lt);
    out[p] =
      FIELD_BOUNDS[p] && typeof v === 'number'
        ? clamp(v, ...FIELD_BOUNDS[p])
        : v;
  }
  if (c.keys.cropl?.length) {
    out ||= { ...c };
    out.crop = CROP_KEYS.map((p) => valueAt(c, p, lt));
  }
  if (!out) return c;
  // Corners keyed on a picture or a video: in a rounded box (frame.js).
  if (c.keys.rad?.length && c.kind !== 'shape' && c.mask !== 'circle')
    out.mask = 'round';
  return out;
}

/** Clip `c` with `prop` set to `v` at `lt` seconds into it: a keyframe
    there when it's animated (has keyframes of `prop`), and with
    auto-keyframing on (`auto`) its first ones, the value it had kept at
    the clip's start and `v` at `lt`; else just its value. */
export function setKeyed(c, prop, lt, v, auto = false) {
  if (c.keys?.[prop]?.length) return withKey(c, prop, lt, v);
  if (!auto) return { ...c, [prop]: v };
  const was = valueAt(c, prop, lt);
  const x =
    lt > NEAR && was != null && was !== v ? withKey(c, prop, 0, was) : c;
  return withKey(x, prop, lt, v);
}
/** Clip `c` with keyframe `prop` at `lt` set to `value` (one added, or the
    one there changed), sorted. */
export function withKey(c, prop, lt, value, near = NEAR) {
  const list = (c.keys?.[prop] || []).slice();
  const i = list.findIndex(([t]) => Math.abs(t - lt) <= near);
  if (i >= 0) list[i] = [list[i][0], value, ...list[i].slice(2)];
  else list.push([Math.max(0, lt), value]);
  list.sort((a, b) => a[0] - b[0]);
  return { ...c, keys: { ...c.keys, [prop]: list } };
}
/** Clip `c` without its keyframe of `prop` near `lt` (or all of them). */
export function withoutKey(c, prop, lt, near = NEAR) {
  let list = (c.keys?.[prop] || []).filter(
    ([t]) => lt != null && Math.abs(t - lt) > near,
  );
  // Those left only past its ends (kept by a split, to ease from), none
  // of them seen: as good as none (the clip had jumped to one of them).
  if (c.dur > 0 && list.every(([t]) => t < -near || t > c.dur + near))
    list = [];
  const keys = { ...c.keys };
  if (list.length) keys[prop] = list;
  else delete keys[prop];
  // Without keyframes, it keeps the value it had there.
  const out = { ...c, keys: Object.keys(keys).length ? keys : undefined };
  if (!list.length && lt != null) out[prop] = valueAt(c, prop, lt);
  return out;
}
/** Whether clip `c` has a keyframe of `prop` at `lt`. */
export const keyAt = (c, prop, lt, near = NEAR) =>
  !!c.keys?.[prop]?.some(([t]) => Math.abs(t - lt) <= near);

const ALL_OF_IT = [0, 0, 1, 1];
const allOf = (k) => k.every((v, i) => v === ALL_OF_IT[i]);
/** What part of its picture clip `c` shows `lt` seconds into it, as CROP_KEYS
    has it: [left, top, right, bottom]. */
export const cropAt = (c, lt) =>
  c.keys?.cropl?.length
    ? CROP_KEYS.map((p) => valueAt(c, p, lt))
    : c.crop || ALL_OF_IT;
/** Clip `c` showing `k` at `lt`, all four together, as setKeyed: a keyframe
    there when its crop is animated, and with auto-keyframing on (`auto`) its
    first ones; else just its crop. */
export function setCropAt(c, lt, k, auto = false) {
  const put = (x, t, v) =>
    CROP_KEYS.reduce((y, p, i) => withKey(y, p, t, v[i]), x);
  if (c.keys?.cropl?.length) return put(c, lt, k);
  if (!auto) return { ...c, crop: allOf(k) ? undefined : k };
  const was = cropAt(c, lt);
  return put(
    lt > NEAR && was.some((v, i) => v !== k[i]) ? put(c, 0, was) : c,
    lt,
    k,
  );
}
/** Clip `c` with a crop keyframe at `lt`, or without the one there: its last
    one gone, it keeps the crop it had there. */
export function toggleCropKey(c, lt) {
  const k = cropAt(c, lt);
  if (!keyAt(c, 'cropl', lt))
    return CROP_KEYS.reduce((y, p, i) => withKey(y, p, lt, k[i]), c);
  const x = CROP_KEYS.reduce((y, p) => withoutKey(y, p, lt), c);
  for (const p of CROP_KEYS) delete x[p];
  return x.keys?.cropl?.length ? x : { ...x, crop: allOf(k) ? undefined : k };
}
/** What takes clip `c` back to all of its picture, keyframes and all. */
export function noCrop(c) {
  const keys = { ...c.keys };
  for (const p of CROP_KEYS) delete keys[p];
  return { crop: undefined, keys: Object.keys(keys).length ? keys : undefined };
}

/** The times of clip `c`'s keyframes (of `props`, else of all it has),
    within it, each once. */
export function keyTimes(c, props) {
  if (!c.keys) return [];
  const out = [];
  for (const p of props || Object.keys(c.keys))
    for (const [t] of c.keys[p] || [])
      if (
        t >= -1e-3 &&
        t <= c.dur + 1e-3 &&
        !out.some((o) => Math.abs(o - t) <= NEAR)
      )
        out.push(t);
  return out.sort((a, b) => a - b);
}

/** How clip `c`'s keyframes at `lt` ease to their next ones: the ease
    they share ('smooth' when it's left out), 'mixed' when they differ,
    or null with none there (or only last ones, with nothing to ease to). */
export function easeAt(c, lt) {
  const seen = new Set();
  for (const list of Object.values(c.keys || {})) {
    const i = list.findIndex(([t]) => Math.abs(t - lt) <= NEAR);
    if (i >= 0 && i < list.length - 1) seen.add(list[i][2] || 'smooth');
  }
  return seen.size > 1 ? 'mixed' : seen.size ? [...seen][0] : null;
}

/** Clip `c` with every keyframe at `lt` easing to its next one by `ease`
    (a name, a curve or a spring; 'smooth' is kept as nothing). */
export function withEase(c, lt, ease) {
  if (!c.keys) return c;
  const e = ease === 'smooth' ? null : normalEase(ease);
  // (A position key's bends stay: paths.js.)
  const keys = Object.fromEntries(
    Object.entries(c.keys).map(([p, list]) => [
      p,
      list.map((k) =>
        Math.abs(k[0] - lt) <= NEAR
          ? bendOf(k)
            ? [k[0], k[1], e, k[3]]
            : e
              ? [k[0], k[1], e]
              : [k[0], k[1]]
          : k,
      ),
    ]),
  );
  return { ...c, keys };
}

/** Clip `c` with its keyframes at `from` moved to `to` (seconds into it,
    within it), each taking the place of one already there. */
export function moveKeys(c, from, to) {
  if (!c.keys) return c;
  const at = clamp(to, 0, c.dur);
  const keys = {};
  for (const [p, list] of Object.entries(c.keys)) {
    const moving = list.find(([t]) => Math.abs(t - from) <= NEAR);
    keys[p] = moving
      ? [
          ...list.filter(
            ([t]) => Math.abs(t - from) > NEAR && Math.abs(t - at) > NEAR,
          ),
          [Math.round(at * 1000) / 1000, ...moving.slice(1)],
        ].sort((a, b) => a[0] - b[0])
      : list;
  }
  return { ...c, keys };
}

/** A keyframe's value as it's kept: a number, or a colour as written. */
export function keptValue(v) {
  if (typeof v === 'number')
    return Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null;
  return typeof v === 'string' && v && v.length <= 40 ? v : null;
}
