import { cutsOf, endOf, frameOf, groupsOf, isFreeze, trackOf } from './edit.js';
import { fileAt, playsOn } from './speedMap.js';
import {
  addLook,
  animLook,
  animsOf,
  countText,
  orderOf,
  wipeBox,
  wipeRect,
  wipesBoth,
} from './anims.js';
import { headingAt } from './paths.js';
import { drawCaptions, capOf, capFont, styleOf } from './captions.js';
import { LENS_SHAPES, drawShape, shapeSize } from './shapes.js';
import {
  NO_CANVAS_FILTER,
  drawFiltered,
  filterSteps,
  giveCanvas,
  layerCanvas,
  takeCanvas,
} from '../canvasFilter.js';
import { drawScreen, hasFx, isBackground, isScreen } from './screenFx.js';
import { cssOf, hasPixels, pixelList, reachOf } from '../effects.js';
import {
  FILL_PASSES,
  LUMA_PASSES,
  canPixels,
  fxCopy,
  fxPixels,
  lookPasses,
  pixelsNow,
} from '../fxRender.js';
import { depthAt, drawTilted, isTilted, perspOf, shotTilt } from './tilt.js';
import { cutBlur, cutBack, cutLayer } from './cutout.js';
import { drawBack, hasBack } from './fitBack.js';
import { liftedFrame } from './liftFill.js';
import { lumaOf, planOf } from './trackMattes.js';
import { personsOver } from './behind.js';

/* A video edit's frame at a time (edit.js): which clips show, where, how
   big, turned and faded, as each comes in, moves and goes out (its
   stacked animations, anims.js, words' by line, word or letter), along
   its path (paths.js), in its groups (edit.js), tilted in 3D (tilt.js),
   seen through a matte (trackMattes.js), behind a person (behind.js), and
   the transitions between scenes. The editor's stage and the exported
   video both draw it with drawFrame, so what plays is what's made. */

export {
  ANIMS,
  MOTIONS,
  TRANSITIONS,
  TRANS_DUR,
  KEYABLE,
  KEY_BASE,
  KEY_EASES,
  TEXT_POS,
  animsFor,
  valueAt,
  withKey,
  withoutKey,
  keyAt,
  keyableFor,
  keyTimes,
  setKeyed,
} from './keys.js';
import { CROP_KEYS, keyTimes, valueAt, keyedAt, TRANS_DUR } from './keys.js';
const MARGIN = 0.07;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const smooth = (p) => 0.5 - Math.cos(Math.PI * p) / 2;

/** Where clip `c` is drawn at `t` on the timeline, before any transition
    or group: `{ op, x, y, s, rot, blur, rx, ry, reveal, chars, count,
    draw }` (`rx`, `ry`: its tilt in 3D, tilt.js; `count`: how far its
    numbers have counted up, anims.js), offsets
    in frame pixels from the frame's middle (words: from their spot); with
    `units` (words' animations played one by one) or `layers` (a group's),
    and `lt`, its time then. */
export function poseAt(c, t, F) {
  const lt = t - c.at;
  const p = {
    op: valueAt(c, 'opacity', lt),
    x: valueAt(c, 'x', lt),
    y: valueAt(c, 'y', lt),
    s: valueAt(c, 'scale', lt),
    rot: valueAt(c, 'rot', lt),
    blur: Math.max(0, Number(valueAt(c, 'blur', lt)) || 0),
    rx: Number(valueAt(c, 'rx', lt)) || 0,
    ry: Number(valueAt(c, 'ry', lt)) || 0,
    // (Its own camera, tilt.js.)
    persp: c.persp,
    eye: c.eye,
    reveal: 1,
    chars: 1,
    count: 1,
    draw: 1,
  };
  // Where its depth of field is sharp: its own pixels from its middle.
  if (c.dof)
    p.focus = [
      Number(valueAt(c, 'focx', lt)) || 0,
      Number(valueAt(c, 'focy', lt)) || 0,
    ];
  // Turned the way it heads along its path.
  if (c.orient && (c.keys?.x?.length || c.keys?.y?.length))
    p.rot += headingAt(c, lt, (u) => [valueAt(c, 'x', u), valueAt(c, 'y', u)]);
  if (c.motion && c.kind !== 'text' && c.kind !== 'shape') {
    const a = c.amount ?? 0.1;
    const q = smooth(clamp(lt / Math.max(c.dur, 1e-3), 0, 1));
    const m = c.motion;
    if (m === 'in') p.s *= 1 + a * q;
    else if (m === 'out') p.s *= 1 + a * (1 - q);
    else {
      p.s *= 1 + a;
      if (m === 'left') p.x += (0.5 - q) * a * F.w;
      if (m === 'right') p.x += (q - 0.5) * a * F.w;
      if (m === 'up') p.y += (0.5 - q) * a * F.h;
      if (m === 'down') p.y += (q - 0.5) * a * F.h;
    }
  }
  // Its animations, stacked (anims.js): words' by line, word or letter
  // drawn one by one (drawText), a group's by layer on each of them
  // (shotsAt); the rest on the whole of it.
  for (const a of animsOf(c)) {
    // (Numbers count up all together, whatever they're played by.)
    if (a.by && c.kind === 'text' && a.by !== 'layer' && a.type !== 'count')
      (p.units ||= []).push(a);
    else if (a.by === 'layer' && c.kind === 'group') (p.layers ||= []).push(a);
    else
      addLook(
        p,
        animLook(a.by ? { ...a, by: undefined } : a, lt, c.dur),
        0.06 * F.w,
        0.05 * F.h,
      );
  }
  if (p.units || p.layers) {
    p.lt = lt;
    p.dur = c.dur;
  }
  // Typed with a caret: a bar after the letters while they're typed, then
  // blinking.
  const typed =
    c.kind === 'text' &&
    animsOf(c).find(
      (a) => a.k === 'in' && a.type === 'type' && a.caret && !a.by,
    );
  if (typed && lt >= (typed.at || 0)) {
    const done = lt - (typed.at || 0) - typed.dur;
    p.caret = done < 0 || Math.floor(done / 0.53) % 2 === 0;
  }
  return p;
}

/** The most clip `c` is ever scaled on a frame `F` (its size, keyframes,
    slow move and animations, its group's in `edit`, and how far in its
    crop is): an export decodes its video that sharp. */
export function mostScale(c, F, edit) {
  let most = 1;
  // (In a group, as its groups size it too.)
  const gs = edit && c.grp ? groupsOf(edit, c) : [];
  const at = (lt) =>
    (most = Math.max(
      most,
      gs.reduce(
        (s, g) =>
          s * (poseAt(g, clamp(c.at + lt, g.at, endOf(g) - 1e-4), F).s || 0),
        poseAt(c, c.at + lt, F).s || 0,
      ),
    ));
  for (let i = 0; i <= 48; i++) at((c.dur * i) / 48);
  for (const [t] of c.keys?.scale || []) at(clamp(t, 0, c.dur));
  // (As far in as it ever goes, its crop being keyed.)
  const crops = c.keys?.cropl?.length
    ? keyTimes(c, CROP_KEYS).map((t) => cropOf(keyedAt(c, t)))
    : [cropOf(c)];
  const least = Math.min(
    ...crops.filter(Boolean).map((k) => Math.min(k[2] - k[0], k[3] - k[1])),
    1,
  );
  return least < 1 ? most / Math.max(0.05, least) : most;
}

/** The part of its picture clip `c` shows (`crop`): [x0, y0, x1, y1] as shares
    of it, or null for all of it. */
export function cropOf(c) {
  const k = c.crop;
  if (!Array.isArray(k) || k.length !== 4 || !k.every(Number.isFinite))
    return null;
  const [x0, y0, x1, y1] = [
    clamp(k[0], 0, 1),
    clamp(k[1], 0, 1),
    clamp(k[2], 0, 1),
    clamp(k[3], 0, 1),
  ];
  return x1 - x0 > 0.01 && y1 - y0 > 0.01 ? [x0, y0, x1, y1] : null;
}
/** The size of what clip `c` shows of a `w` × `h` picture (its crop). */
export const shownOf = (c, w, h) => {
  const k = cropOf(c);
  return k ? [w * (k[2] - k[0]), h * (k[3] - k[1])] : [w, h];
};

// The edit's transitions, worked out once for each edit.
const cutCache = new WeakMap();
function transOf(edit) {
  let m = cutCache.get(edit);
  if (m) return m;
  m = { into: new Map(), outOf: new Map() };
  for (const cut of cutsOf(edit)) {
    const tr = cut.clip.trans;
    if (!tr?.type) continue;
    const d = Math.min(tr.dur ?? TRANS_DUR, cut.clip.dur, cut.from.dur);
    if (!(d > 0)) continue;
    const x = { type: tr.type, at: cut.at, d, a: cut.from, b: cut.clip };
    m.into.set(cut.clip.id, x);
    m.outOf.set(cut.from.id, x);
  }
  cutCache.set(edit, m);
  return m;
}

/* Clips over the story that meet on their lane (a camera's parts, picture
   windows, windows with a screen look, HTML layers): where their windows
   differ (full frame to a bubble, a window moving), the next starts in the
   last one's window and glides to its own (place, size, corners, turn) as
   the pictures cross-fade (GLIDE_DUR); laid out alike, they cross-fade
   (SOFT_DUR). Groups that meet on their lane cross-fade, their layers
   starting or ending with them as they do (a group's layers share lanes
   as they're free, so two meeting on one needn't be one thing moving).
   Not where one carries on in its file (a clip split in two), where
   either has an animation of its own at that end, nor into one set to cut
   (`hard`). Scenes take their transitions (transOf). */
export const GLIDE_DUR = 0.5;
export const SOFT_DUR = 0.25;
// A camera's takes are one face in two places: crossing, they swap over
// this long, at a glide's fastest or where they stand, so two faces never
// show at once.
export const TAKE_SWAP = 0.1;
const carryCache = new WeakMap();
const carries = (c) =>
  ((c.kind === 'video' || c.kind === 'image') && c.ov && !c.grp) ||
  c.kind === 'group';
// What may be see-through (an HTML layer, a person cut out, a group's
// layers): crossing, both fade, or the one under would go at the end.
const clear = (c) => !!c.html || c.cut === 'remove' || c.kind === 'group';
// Clip `b` plays on from where clip `a` ends in one file: no cut to see.
const continues = (a, b) => a.asset === b.asset && playsOn(a, b);
const ownEnd = (c, k) => animsOf(c).some((a) => a.k === k);
/** Picture or video clip `c`'s window at pose `P` on frame `F` (frame
    pixels: its middle x, y from the frame's, w × h, corners r, turn rot,
    and whether it floats with a shadow), from its file's shape: `bw` × `bh`
    as fitted when drawn, else its `ar`. A screen look's is its box as
    screenFx.js lays it out (the frame, on a background), with no mask. */
export function windowOf(c, P, F, bw, bh) {
  const look = hasFx(c);
  // (On a background of its own, its box is the frame: fitBack.js.)
  if ((look && isBackground(c.bgc)) || hasBack(c)) [bw, bh] = [F.w, F.h];
  else if (!(bw > 0 && bh > 0)) {
    const ar = c.ar > 0 ? c.ar : F.w / F.h;
    [bw, bh] = fitSize(...shownOf(c, ar * 1000, 1000), F, c.fit);
  }
  const mask = look ? null : c.mask;
  const sq = mask === 'circle';
  const w = (sq ? Math.min(bw, bh) : bw) * P.s,
    h = (sq ? Math.min(bw, bh) : bh) * P.s;
  const r = sq
    ? Math.min(w, h) / 2
    : mask === 'round'
      ? Math.min(Math.min(w, h) / 2, c.rad ?? 24)
      : 0;
  return {
    x: P.x,
    y: P.y,
    w,
    h,
    r,
    rot: P.rot || 0,
    shadow: sq || mask === 'round' ? 1 : 0,
  };
}
// Whether windows `a` and `b` differ enough to glide between.
const moved = (a, b, F) =>
  Math.hypot(a.x - b.x, a.y - b.y) > F.w * 0.01 ||
  Math.abs(a.w - b.w) > a.w * 0.03 ||
  Math.abs(a.h - b.h) > a.h * 0.03 ||
  Math.abs(a.r - b.r) > 2 ||
  Math.abs(a.rot - b.rot) > 1;
const lerp = (a, b, p) => a + (b - a) * p;
const lerpWindow = (a, b, p) => ({
  x: lerp(a.x, b.x, p),
  y: lerp(a.y, b.y, p),
  w: lerp(a.w, b.w, p),
  h: lerp(a.h, b.h, p),
  r: lerp(a.r, b.r, p),
  rot: lerp(a.rot, b.rot, p),
  shadow: lerp(a.shadow, b.shadow, p),
});
function carriesOf(edit) {
  let m = carryCache.get(edit);
  if (m) return m;
  m = { into: new Map(), outOf: new Map() };
  const F = frameOf(edit.ratio);
  const tol = 1.5 / (edit.fps || 30);
  const lanes = new Map();
  for (const c of edit.clips) {
    if (!carries(c) || trackOf(edit, c.track)?.hide) continue;
    if (!lanes.has(c.track)) lanes.set(c.track, []);
    lanes.get(c.track).push(c);
  }
  for (const list of lanes.values()) {
    list.sort((p, q) => p.at - q.at);
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1],
        b = list[i];
      if (
        Math.abs(b.at - endOf(a)) > tol ||
        b.hard ||
        continues(a, b) ||
        ownEnd(a, 'out') ||
        ownEnd(b, 'in')
      )
        continue;
      const groups = a.kind === 'group';
      if (groups !== (b.kind === 'group')) continue;
      const pa = poseAt(a, endOf(a) - 1e-4, F),
        pb = poseAt(b, b.at, F);
      // (As it is at that end: its corners and crop may have keyframes.)
      const va = groups ? null : windowOf(keyedAt(a, a.dur - 1e-4), pa, F),
        vb = groups ? null : windowOf(keyedAt(b, 0), pb, F);
      // (One tilted in 3D cross-fades. A camera still to record glides as
      // its take will, drawRecMark.)
      const glide =
        !groups && !isTilted(pa) && !isTilted(pb) && moved(va, vb, F);
      const swap = a.rec === 'cam' && b.rec === 'cam' ? TAKE_SWAP : 0;
      const d = Math.min(glide ? GLIDE_DUR : swap || SOFT_DUR, a.dur, b.dur);
      if (!(d > 0)) continue;
      const x = {
        type: glide ? 'glide' : 'dissolve',
        at: b.at,
        d,
        a,
        b,
        va,
        vb,
        both: clear(a) || clear(b),
        swap: Math.min(swap, d),
      };
      m.into.set(b.id, x);
      m.outOf.set(a.id, x);
    }
  }
  carryCache.set(edit, m);
  return m;
}
/** The cut clip `id` glides or cross-fades into from the clip before it
    on its lane (carriesOf: `{ type: 'glide' | 'dissolve', d, a, b }`), or
    null. */
export const carryInto = (edit, id) => carriesOf(edit).into.get(id) || null;

/** Each lane's place in drawing: 0 drawn first (the lowest lane). */
const ranks = new WeakMap();
function laneRank(edit) {
  let m = ranks.get(edit);
  if (!m) {
    const n = edit.tracks.length;
    ranks.set(
      edit,
      (m = new Map(edit.tracks.map((t, i) => [t.id, n - 1 - i]))),
    );
  }
  return m;
}

/* Which clips can show when, by the NEAR_S seconds, worked out once for
   each edit: a frame looks at the few that can show then, not at every clip
   of a long edit, several times a frame. */
const NEAR_S = 2;
const nearCache = new WeakMap();
function nearIndex(edit) {
  let m = nearCache.get(edit);
  if (m) return m;
  m = new Map();
  const tr = transOf(edit),
    cr = carriesOf(edit);
  const tol = 1.5 / (edit.fps || 30);
  const hidden = new Set(edit.tracks.filter((l) => l.hide).map((l) => l.id));
  const lanes = new Set(edit.tracks.map((l) => l.id));
  // (The groups a clip is in, by id once: a long edit's thousands each
  // looked theirs up in the whole edit.)
  const byId = new Map(edit.clips.map((x) => [x.id, x]));
  const groups = (c) => {
    const out = [];
    for (
      let g = byId.get(c.grp);
      g?.kind === 'group' && !out.includes(g) && out.length < 64;
      g = byId.get(g.grp)
    )
      out.push(g);
    return out;
  };
  edit.clips.forEach((c, i) => {
    if (
      c.kind === 'audio' ||
      c.kind === 'group' ||
      !lanes.has(c.track) ||
      hidden.has(c.track)
    )
      return;
    let into = tr.into.get(c.id) || cr.into.get(c.id),
      outOf = tr.outOf.get(c.id) || cr.outOf.get(c.id);
    // A group's layer starting or ending with it, as its group crosses (the
    // innermost of its groups that does).
    if (c.grp)
      for (const g of groups(c).reverse()) {
        const gi = cr.into.get(g.id),
          go = cr.outOf.get(g.id);
        if (gi && Math.abs(c.at - gi.at) <= tol) into = gi;
        if (go && Math.abs(endOf(c) - go.at) <= tol) outOf = go;
      }
    const from = into ? Math.min(c.at, into.at - into.d / 2) : c.at;
    const to = outOf ? Math.max(endOf(c), outOf.at + outOf.d / 2) : endOf(c);
    const near = { c, i, into, outOf, from, to };
    for (
      let k = Math.floor((from - 1e-3) / NEAR_S);
      k <= Math.floor((to + 1e-3) / NEAR_S);
      k++
    ) {
      if (m.has(k)) m.get(k).push(near);
      else m.set(k, [near]);
    }
  });
  nearCache.set(edit, m);
  return m;
}
/** The clips that can show at `t`, or from `t` to `to`, in the edit's order
    (`{ c, into, outOf, from, to }`, on lanes shown): those that do are
    among them. */
export function clipsNear(edit, t, to = t) {
  const m = nearIndex(edit);
  const a = Math.floor(t / NEAR_S),
    b = Math.floor(to / NEAR_S);
  if (a === b) return m.get(a) || [];
  const seen = new Set();
  for (let k = a; k <= b; k++) for (const n of m.get(k) || []) seen.add(n);
  return [...seen].sort((p, q) => p.i - q.i);
}

/** What's drawn at `t`: each clip shown, lowest lane first, with its pose
    and transition (`{ clip, pose, local, clipRect, dip }`): `local` its
    time in itself (a scene held past its end for a transition stays on
    its last frame), `clipRect` the part of the frame it may cover
    ([x0, y0, x1, y1], shares), `dip` a colour over the whole frame after
    it. */
export function shotsAt(edit, t) {
  const F = frameOf(edit.ratio);
  const rank = laneRank(edit);
  const out = [];
  const groups = new Map();
  for (const { c, into, outOf, from, to } of clipsNear(edit, t)) {
    if (t < from - 1e-6 || t >= to - 1e-6) continue;
    // Held in place before its start or past its end, during a transition.
    const held = clamp(t, c.at, endOf(c) - 1e-4);
    const pose = poseAt(c, held, F);
    // Drawn with its keyed looks (colours, corners, a shape's size) as
    // they are then.
    const shot = {
      clip: keyedAt(c, held - c.at),
      pose,
      t,
      rank: rank.get(c.track) ?? 0,
    };
    if (c.grp) inGroup(shot, edit, c, t, F, groups);
    const x =
      into && t < into.at + into.d / 2
        ? into
        : outOf && t >= outOf.at - outOf.d / 2
          ? outOf
          : null;
    if (x) cross(shot, x, t, F, rank);
    out.push(shot);
  }
  // Lowest lane first; on one lane, the earlier clip first.
  return out.sort((a, b) => a.rank - b.rank || a.clip.at - b.clip.at);
}

/* Groups (edit.js): a group's pose, keyframes and animations drawn onto
   each of its layers, about the group's middle; a group in a group is one
   of that group's layers, so each of its layers is placed by both (and
   faded, blurred and uncovered by both), the outer one last. */
const orders = new WeakMap();
/** Group `g`'s layers in reading order: left to right, then top down (as
    they rest, from their spots and places; a group in it, from its
    middle). */
export function layerOrder(edit, g) {
  let m = orders.get(edit);
  if (!m) orders.set(edit, (m = new Map()));
  let ids = m.get(g.id);
  if (ids) return ids;
  const F = frameOf(edit.ratio);
  const spot = (c) => {
    if (c.kind === 'group')
      return [(c.px || 0) + (c.x || 0), (c.py || 0) + (c.y || 0)];
    const pos = c.kind === 'text' ? c.pos || 'c' : 'c';
    const col = pos.endsWith('l') ? -1 : pos.endsWith('r') ? 1 : 0,
      row = pos.startsWith('t') ? -1 : pos.startsWith('b') ? 1 : 0;
    return [col * F.w * 0.3 + (c.x || 0), row * F.h * 0.3 + (c.y || 0)];
  };
  const list = edit.clips
    .filter((c) => c.grp === g.id && c.id !== g.id && c.kind !== 'audio')
    .map((c) => [c.id, ...spot(c)]);
  ids = list
    .sort((a, b) => (Math.abs(a[1] - b[1]) > 24 ? a[1] - b[1] : a[2] - b[2]))
    .map(([id]) => id);
  m.set(g.id, ids);
  return ids;
}
// Group `id`'s pose at `t` (once a frame: `memo`), in the groups it's in,
// or null: `p` its pose (with theirs: faded, blurred, uncovered and played
// by layer as they are), `place` where it puts its layers, all its groups'
// places in one, and `chain`, its own and each outer group's place in
// turn (`{ id, place }`).
function groupAt(edit, id, t, F, memo, depth = 0) {
  if (memo.has(id)) return memo.get(id);
  // (A ring of groups: none.)
  memo.set(id, null);
  const g = edit.clips.find((x) => x.id === id && x.kind === 'group');
  let G = null;
  if (g) {
    const p = poseAt(g, clamp(t, g.at, endOf(g) - 1e-4), F);
    const up =
      g.grp && depth < 32 ? groupAt(edit, g.grp, t, F, memo, depth + 1) : null;
    if (up) fold(p, up, g.id, F);
    const own = {
      cx: F.w / 2 + (g.px || 0),
      cy: F.h / 2 + (g.py || 0),
      x: p.x,
      y: p.y,
      s: p.s,
      rot: p.rot,
      ...(p.rx || p.ry
        ? {
            rx: p.rx,
            ry: p.ry,
            ...(g.persp ? { persp: g.persp } : {}),
            ...(g.eye ? { eye: g.eye } : {}),
          }
        : {}),
      ...(g.dof ? { dof: g.dof, focus: p.focus } : {}),
    };
    const place = up ? within(up.place, own) : own;
    G = {
      g,
      p,
      order: p.layers ? layerOrder(edit, g) : null,
      place,
      chain: [{ id: g.id, place }, ...(up?.chain || [])],
    };
  }
  memo.set(id, G);
  return G;
}
// Pose `P` of layer `id` of group `G` (groupAt's): faded, blurred,
// uncovered and drawn on as the group is, the group's by-layer animations
// played on it in its turn.
function fold(P, G, id, F) {
  const gp = G.p;
  P.op *= gp.op;
  P.blur += gp.blur;
  P.reveal = Math.min(P.reveal, gp.reveal);
  if (gp.wipe) P.wipe = wipesBoth(P.wipe, gp.wipe);
  P.chars = Math.min(P.chars, gp.chars);
  P.draw = Math.min(P.draw, gp.draw);
  if (gp.layers) {
    const n = G.order.length,
      i = Math.max(0, G.order.indexOf(id));
    for (const a of gp.layers)
      addLook(
        P,
        animLook(a, gp.lt, G.g.dur, orderOf(i, n, a.order, n), n),
        0.06 * F.w,
        0.05 * F.h,
      );
  }
}
// A group's place `own` as it's drawn in a group placed `out`: one place,
// size and turn about its own middle; a tilt in 3D of either kept in
// `tilts`, each about where its middle is drawn, the inner one first (and
// the first's in `rx`, `ry`); a depth of field, the inner one's, its focus
// where that group is (`dofAt`).
function within(out, own) {
  const [x, y] = toGroup(out, own.cx + own.x, own.cy + own.y);
  const place = {
    cx: own.cx,
    cy: own.cy,
    x: x - own.cx,
    y: y - own.cy,
    s: own.s * out.s,
    rot: own.rot + out.rot,
  };
  const tilts = [
    ...(isTilted(own)
      ? [{ rx: own.rx, ry: own.ry, persp: own.persp, eye: own.eye, m: [x, y] }]
      : []),
    ...tiltsOf(out),
  ];
  if (tilts.length)
    Object.assign(place, {
      rx: tilts[0].rx,
      ry: tilts[0].ry,
      ...(tilts[0].persp ? { persp: tilts[0].persp } : {}),
      ...(tilts[0].eye ? { eye: tilts[0].eye } : {}),
      tilts,
    });
  if (own.dof) Object.assign(place, { dof: own.dof, focus: own.focus });
  else if (out.dof)
    Object.assign(place, {
      dof: out.dof,
      focus: out.focus,
      dofAt: out.dofAt || {
        m: [out.cx + out.x, out.cy + out.y],
        s: out.s,
        rot: out.rot,
      },
    });
  return place;
}
/** Group place `gr`'s tilts in 3D (tilt.js), inner first: `{ rx, ry,
    persp, eye, m }`, `m` where its group's middle is drawn. */
export const tiltsOf = (gr) =>
  !gr
    ? []
    : gr.tilts ||
      (isTilted(gr)
        ? [
            {
              rx: gr.rx,
              ry: gr.ry,
              persp: gr.persp,
              eye: gr.eye,
              m: [gr.cx + gr.x, gr.cy + gr.y],
            },
          ]
        : []);
// Shot `shot` of clip `c` in its group: faded, blurred, uncovered and
// drawn on as its groups are, their by-layer animations played on it in
// turn, and placed as they are (`shot.group`, drawFrame; `shot.groups`,
// each group's place, its own first).
function inGroup(shot, edit, c, t, F, memo) {
  const G = groupAt(edit, c.grp, t, F, memo);
  if (!G) return;
  fold(shot.pose, G, c.id, F);
  shot.group = G.place;
  shot.groups = G.chain;
}
/** Where group `id` puts its layers at `t` (its groups' places and all, as
    shotsAt's `shot.group` is for its layers), or null. */
export const placeOf = (edit, id, t) =>
  groupAt(edit, id, t, frameOf(edit.ratio), new Map())?.place || null;
/** Frame point (x, y) in a group placed `gr` (shot.group): where it's
    drawn. */
export function toGroup(gr, x, y) {
  const a = (gr.rot * Math.PI) / 180;
  const dx = (x - gr.cx) * gr.s,
    dy = (y - gr.cy) * gr.s;
  return [
    gr.cx + gr.x + dx * Math.cos(a) - dy * Math.sin(a),
    gr.cy + gr.y + dx * Math.sin(a) + dy * Math.cos(a),
  ];
}
/** Where a point drawn at frame point (x, y) in group placed `gr` is
    in the group's own frame (toGroup undone). */
export function fromGroup(gr, x, y) {
  const a = (-gr.rot * Math.PI) / 180;
  const dx = x - gr.cx - gr.x,
    dy = y - gr.cy - gr.y;
  const s = gr.s || 1e-6;
  return [
    gr.cx + (dx * Math.cos(a) - dy * Math.sin(a)) / s,
    gr.cy + (dx * Math.sin(a) + dy * Math.cos(a)) / s,
  ];
}
/** Box `b` (boxOf's) as it's drawn in a group placed `gr`. */
export function boxInGroup(b, gr) {
  if (!gr) return b;
  const [cx, cy] = toGroup(gr, b.cx, b.cy);
  return { cx, cy, w: b.w * gr.s, h: b.h * gr.s, rot: (b.rot || 0) + gr.rot };
}
/** A shot's box on the frame as it's drawn (in its group). */
export const shotBox = (shot, F, opts) =>
  boxInGroup(boxOf(shot, F, opts), shot.group);
/** Group `g`'s box among shots `shots` (shotsAt's): around its layers
    showing (and those of the groups in it), as the group places them, or
    null when none shows. */
export function groupBox(shots, g, F, opts) {
  const own = shots.filter(
    (s) => s.pose.op > 0.01 && s.groups?.some((x) => x.id === g.id),
  );
  if (!own.length) return null;
  const gr = own[0].groups.find((x) => x.id === g.id).place;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const s of own) {
    // (Its corners as drawn, in the group's own frame.)
    const b = shotBox(s, F, opts);
    const a = ((b.rot || 0) * Math.PI) / 180;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const [x, y] = fromGroup(
        gr,
        b.cx + ((u * b.w) / 2) * Math.cos(a) - ((v * b.h) / 2) * Math.sin(a),
        b.cy + ((u * b.w) / 2) * Math.sin(a) + ((v * b.h) / 2) * Math.cos(a),
      );
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  return boxInGroup(
    { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, rot: 0 },
    gr,
  );
}

// A shot on its way through transition `x` at `t`.
function cross(shot, x, t, F, rank) {
  const c = shot.clip,
    isB = c.id === x.b.id || !!shot.groups?.some((g) => g.id === x.b.id);
  const p = smooth(clamp((t - (x.at - x.d / 2)) / x.d, 0, 1));
  // How far the pictures have crossed: with the window, but for takes.
  const q = x.swap
    ? smooth(clamp((t - (x.at - x.swap / 2)) / x.swap, 0, 1))
    : p;
  const ra = rank.get(x.a.track) ?? 0,
    rb = rank.get(x.b.track) ?? 0;
  // The one drawn later covers the other: it's the one that fades. (Where
  // either may be see-through, both do: carriesOf's `both`.)
  const bOnTop = rb > ra || (rb === ra && x.b.at >= x.a.at);
  const top = bOnTop ? isB : !isB;
  const P = shot.pose;
  const fadeTop = () => {
    if (x.both) P.op *= isB ? q : 1 - q;
    else if (top) P.op *= bOnTop ? q : 1 - q;
  };
  switch (x.type) {
    case 'dissolve':
      fadeTop();
      break;
    case 'glide':
      // Both in one window moving from the first's to the second's, the
      // one under drawing its shadow (drawMedia, placeIn); both, as both
      // fade.
      fadeTop();
      P.win = {
        a: x.va,
        b: x.vb,
        p,
        mine: isB ? 'b' : 'a',
        shadow: x.both || !top,
      };
      break;
    case 'black':
    case 'white':
    case 'glow': {
      // (Glow: through a soft blue light from the middle, drawDip.)
      const show = isB ? p >= 0.5 : p < 0.5;
      if (!show) P.op = 0;
      if (top)
        shot.dip = {
          color:
            x.type === 'black' ? '#000' : x.type === 'white' ? '#fff' : GLOW[1],
          a: 1 - Math.abs(2 * p - 1),
          ...(x.type === 'glow' ? { glow: true } : {}),
        };
      break;
    }
    case 'push-left':
    case 'push-right':
    case 'push-up':
    case 'push-down': {
      const dir = x.type.slice(5);
      const span = dir === 'left' || dir === 'right' ? F.w : F.h;
      const sign = dir === 'left' || dir === 'up' ? -1 : 1;
      const d = isB ? -sign * (1 - p) * span : sign * p * span;
      if (dir === 'left' || dir === 'right') P.x += d;
      else P.y += d;
      break;
    }
    case 'slide':
      // The new scene slides over the old; under it, the old slides away.
      if (bOnTop && isB) P.x += (1 - p) * F.w;
      if (!bOnTop && !isB) P.x -= p * F.w;
      break;
    case 'wipe':
      if (top) shot.clipRect = bOnTop ? [0, 0, p, 1] : [p, 0, 1, 1];
      break;
    case 'zoom':
      P.s *= isB ? 0.85 + 0.15 * p : 1 + 0.3 * p;
      fadeTop();
      break;
    case 'blur':
      P.blur += isB ? (1 - p) * 40 : p * 40;
      fadeTop();
      break;
    case 'flash': {
      // A cut under a quick white flash.
      if (isB ? p < 0.5 : p >= 0.5) P.op = 0;
      if (top)
        shot.dip = {
          color: '#fff',
          a: Math.max(0, 1 - Math.abs(2 * p - 1) * 1.15) ** 0.7,
        };
      break;
    }
    case 'whip': {
      // Pushed off to the left fast, blurred as it goes.
      const q = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      P.x += isB ? (1 - q) * F.w : -q * F.w;
      P.blur += Math.sin(Math.PI * p) * 46;
      break;
    }
    case 'iris':
      // The new scene in a circle opening from the middle (or the old one
      // closing, when it's drawn over the new).
      if (top) shot.clipCircle = bOnTop ? p : 1 - p;
      break;
    case 'streak': {
      // The old scene goes dark as a line of light draws across the
      // middle; the new one opens from the line, top and bottom.
      const raw = clamp((t - (x.at - x.d / 2)) / x.d, 0, 1);
      if (raw < 0.5) {
        if (isB) P.op = 0;
        else P.op *= 1 - 0.85 * smooth(raw * 2);
      } else if (isB) {
        const q = 1 - (1 - (raw - 0.5) * 2) ** 3;
        shot.clipRect = [0, 0.5 - q / 2, 1, 0.5 + q / 2];
      } else P.op = 0;
      if (isB)
        shot.streak = {
          grow: smooth(clamp(raw / 0.5, 0, 1)),
          a:
            raw < 0.5
              ? smooth(clamp(raw / 0.25, 0, 1))
              : 1 - smooth(clamp((raw - 0.5) / 0.4, 0, 1)),
          open: raw < 0.5 ? 0 : 1 - (1 - (raw - 0.5) * 2) ** 3,
        };
      break;
    }
  }
}

/** The fitted size of a `w` × `h` picture in frame `F`: covering it
    (cropped) or contained in it (with bars). */
export function fitSize(w, h, F, fit = 'cover') {
  const k =
    fit === 'contain' ? Math.min(F.w / w, F.h / h) : Math.max(F.w / w, F.h / h);
  return [w * k, h * k];
}

/* Words. */
const FONT_STACK = (f) => `"${f || 'Inter'}", "Inter", system-ui, sans-serif`;
export const fontOf = (c, size = c.size || 96) =>
  `${c.italic ? 'italic ' : ''}${c.weight || 400} ${size}px ${FONT_STACK(c.font)}`;
/** Words clip `c` laid out with `ctx` (for measuring) in frame `F`: its
    lines, each line's width, the line height, and the block's size and
    middle (frame pixels, before its pose). */
export function textLayout(ctx, c, F) {
  const size = c.size || 96;
  ctx.font = fontOf(c, size);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${c.ls || 0}px`;
  const max = (c.wrap ?? 0.84) * F.w;
  const raw = String(c.text ?? '');
  const text = c.upper ? raw.toUpperCase() : raw;
  const lines = [];
  for (const para of text.split('\n')) {
    const words = para.split(/(\s+)/);
    let line = '';
    for (const w of words) {
      const next = line + w;
      if (line.trim() && ctx.measureText(next.trimEnd()).width > max) {
        lines.push(line.trimEnd());
        line = w.trimStart();
      } else line = next;
    }
    lines.push(line.trimEnd());
  }
  const widths = lines.map((l) => ctx.measureText(l).width);
  const lh = size * (c.lh ?? 1.15);
  const pad = c.bg ? [size * 0.35, size * 0.55] : [0, 0];
  const bw = Math.max(1, ...widths) + pad[1] * 2,
    bh = lines.length * lh + pad[0] * 2;
  const pos = c.pos || 'c';
  const m = MARGIN * Math.min(F.w, F.h);
  const col = pos.endsWith('l') ? 0 : pos.endsWith('r') ? 2 : 1;
  const row = pos.startsWith('t') ? 0 : pos.startsWith('b') ? 2 : 1;
  const cx = [m + bw / 2, F.w / 2, F.w - m - bw / 2][col];
  const cy = [m + bh / 2, F.h / 2, F.h - m - bh / 2][row];
  return { lines, widths, lh, size, bw, bh, pad, cx, cy };
}

/** A shot's box on the frame (frame pixels): its middle, size and turn,
    for picking and handles. `dims(c)` gives a media clip's file size. */
export function boxOf(shot, F, { dims, measure }) {
  const c = shot.clip,
    P = shot.pose;
  if (c.kind === 'text') {
    const L = textLayout(measure, c, F);
    return {
      cx: L.cx + P.x,
      cy: L.cy + P.y,
      w: L.bw * P.s,
      h: L.bh * P.s,
      rot: P.rot,
    };
  }
  if (c.kind === 'shape') {
    const { w, h } = shapeSize(c);
    return {
      cx: F.w / 2 + P.x,
      cy: F.h / 2 + P.y,
      w: w * P.s,
      h: h * P.s,
      rot: P.rot,
    };
  }
  // A screen recording on a background fills the frame (screenFx.js).
  // (So does a picture shown whole on one of its own: fitBack.js.)
  if ((isScreen(c) && isBackground(c.bgc)) || hasBack(c))
    return {
      cx: F.w / 2 + P.x,
      cy: F.h / 2 + P.y,
      w: F.w * P.s,
      h: F.h * P.s,
      rot: P.rot,
    };
  const d = (c.asset && dims(c)) || {
    w: c.ar ? c.ar * 1000 : F.w,
    h: c.ar ? 1000 : F.h,
  };
  const [bw, bh] = fitSize(...shownOf(c, d.w, d.h), F, c.fit);
  // In a circle (a camera, record.js): the square it's seen in.
  if (c.mask === 'circle')
    return {
      cx: F.w / 2 + P.x,
      cy: F.h / 2 + P.y,
      w: Math.min(bw, bh) * P.s,
      h: Math.min(bw, bh) * P.s,
      rot: P.rot,
    };
  return {
    cx: F.w / 2 + P.x,
    cy: F.h / 2 + P.y,
    w: bw * P.s,
    h: bh * P.s,
    rot: P.rot,
  };
}
/** Whether frame point (x, y) is in box `b`. */
export function inBox(b, x, y) {
  const a = (-b.rot * Math.PI) / 180;
  const dx = x - b.cx,
    dy = y - b.cy;
  const u = dx * Math.cos(a) - dy * Math.sin(a),
    v = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(u) <= b.w / 2 && Math.abs(v) <= b.h / 2;
}

/** Draws edit `edit` at `t` on `ctx`, `W` × `H` pixels. `media(clip,
    time)` gives what a video or picture clip shows at `time` in its file
    (`{ img, w, h }`, or null while it loads); `skip` leaves clips out
    (words being typed on the stage); `marks` draws placeholders still to
    be recorded (record.js), which the export leaves out. Its captions go
    over everything. `only` (ids): draws just those clips and groups (and
    what they're seen through), on a clear frame, without captions (a
    Lottie's pictures of them). */
export function drawFrame(
  ctx,
  edit,
  t,
  { W, H, media, skip, marks, only, base },
) {
  const F = frameOf(edit.ratio);
  const k = W / F.w;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  // (Set only when it isn't: setting it takes time on every frame.)
  if (ctx.filter !== 'none') ctx.filter = 'none';
  // (Cleared first when it's see-through: it stays so on a canvas that
  // can be, as a WebM, a GIF or a Lottie is made.)
  if (seeThrough(edit.bg) || only || base?.presented) ctx.clearRect(0, 0, W, H);
  if (!only && !base?.presented) {
    ctx.fillStyle = edit.bg || '#000';
    ctx.fillRect(0, 0, W, H);
  }
  // The accelerated video stack replaces only consecutive bottom shots.
  // Titles, shapes and captions still use their normal drawing order.
  if (base?.canvas) ctx.drawImage(base.canvas, 0, 0);
  ctx.setTransform(k, 0, 0, H / F.h, 0, 0);
  if (base?.dip) drawDip(ctx, base, F);
  const shots = base ? base.overlays : shotsAt(edit, t);
  // (A Lottie makes the colour a transition dips through a layer of its
  // own: not in its pictures, `only`.)
  const o = { k, W, media, marks, fps: edit.fps, dips: !only };
  // Seen through mattes, or groups drawn as one (trackMattes.js): as
  // planned.
  const plan = planOf(edit, shots);
  const drawn = (s) =>
    !skip?.has(s.clip.id) &&
    (!only || only.has(s.clip.id) || !!s.groups?.some((g) => only.has(g.id)));
  // A person drawn again over what sits behind them (behind.js), after the
  // topmost of it: those of them drawn here.
  const over = personsOver(edit, shots);
  if (over)
    for (const [s, list] of over) {
      const kept = list.filter(
        (p) =>
          drawn(p) &&
          !plan?.hide.has(shots.find((x) => x.clip.id === p.clip.id)),
      );
      if (kept.length) over.set(s, kept);
      else over.delete(s);
    }
  if (over?.size) o.over = over;
  if (plan)
    drawPlanned(
      ctx,
      shots.filter((s) => drawn(s) && !plan.hide.has(s)),
      F,
      o,
      plan,
      null,
    );
  else
    for (const shot of shots) {
      if (!drawn(shot)) continue;
      drawSeen(ctx, shot, F, o);
      if (o.dips) drawDip(ctx, shot, F);
      if (o.over?.has(shot)) drawPersons(ctx, o.over.get(shot), F, o, null);
    }
  if (!only) drawCaptions(ctx, edit, t, F);
  ctx.restore();
}

/* Mattes and groups drawn as one (trackMattes.js). */
// Shots `list` drawn in turn as planned (planOf's `plan`): each group
// drawn as one, where its top layer is (the outermost such a shot is in,
// in group `inside`, the one they're all in, drawn as one: null for the
// frame); one seen through a matte, through it.
function drawPlanned(ctx, list, F, o, plan, inside) {
  const unitOf = (s) => {
    let u = null;
    for (const g of s.groups || []) {
      if (g.id === inside) break;
      if (plan.whole.has(g.id)) u = g.id;
    }
    return u;
  };
  const units = new Map();
  for (const s of list) {
    const u = unitOf(s);
    if (u) units.get(u)?.push(s) ?? units.set(u, [s]);
  }
  // (A person drawn again over what sits behind them, on the frame: after
  // the shot, or the group drawn as one it's in.)
  const persons = (list) => {
    if (inside || !o.over) return;
    for (const s of list)
      if (o.over.has(s)) drawPersons(ctx, o.over.get(s), F, o, plan);
  };
  for (const s of list) {
    const u = unitOf(s);
    if (u) {
      const own = units.get(u);
      if (own.at(-1) === s) {
        drawWhole(ctx, own, u, F, o, plan, inside);
        persons(own);
      }
      continue;
    }
    const m = plan.matte.get(s.clip.id);
    if (m) drawThrough(ctx, (g) => drawSeen(g, s, F, o), m, F, o, plan, inside);
    else drawSeen(ctx, s, F, o);
    if (o.dips) drawDip(ctx, s, F);
    persons([s]);
  }
}
// A person drawn again (behind.js personsOver's shots `list`), through
// their matte when they've one.
function drawPersons(ctx, list, F, o, plan) {
  for (const s of list) {
    const m = plan?.matte.get(s.clip.id);
    if (m) drawThrough(ctx, (g) => drawSeen(g, s, F, o), m, F, o, plan, null);
    else drawSeen(ctx, s, F, o);
  }
}
// Group `id`'s layers showing (shots `own`) drawn as one: with the group's
// own effects (sized and turned as it is), through its matte.
function drawWhole(ctx, own, id, F, o, plan, inside) {
  const g = plan.whole.get(id);
  const gr = own[0].groups.find((x) => x.id === id).place;
  const paint = (c) => drawPlanned(c, own, F, o, plan, id);
  const fx = g.fx?.length
    ? cssOf(g.fx, { k: o.k * Math.abs(gr.s), rot: gr.rot, pixels: false })
    : '';
  const look = fx ? (c) => drawLook(c, paint, fx, boundsOf(c, own, F)) : paint;
  const m = plan.matte.get(id);
  if (m) drawThrough(ctx, look, m, F, o, plan, inside);
  else look(ctx);
}
// Where shots `list` are drawn on frame `F` ({ x, y, w, h }, frame
// pixels), give or take what their own effects, blur and moves reach (a
// group's shadow is made only there); null where that can't be told: one
// tilted in 3D, gliding, cut by a transition or played part by part.
function boundsOf(ctx, list, F) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const s of list) {
    const P = s.pose;
    if (
      isTilted(P) ||
      isTilted(s.group) ||
      P.win ||
      P.units ||
      P.mask != null ||
      s.clipRect ||
      s.clipCircle != null ||
      (s.clip.kind === 'shape' && LENS_SHAPES.includes(s.clip.shape))
    )
      return null;
    const b = shotBox(s, F, { dims: () => null, measure: ctx });
    const r =
      (reachOf(s.clip.fx) + (P.blur || 0) * 3) *
        Math.abs((s.group?.s ?? 1) * (P.s ?? 1)) +
      Math.min(F.w, F.h) * 0.1;
    const a = ((b.rot || 0) * Math.PI) / 180;
    const hw = (Math.abs(b.w * Math.cos(a)) + Math.abs(b.h * Math.sin(a))) / 2,
      hh = (Math.abs(b.w * Math.sin(a)) + Math.abs(b.h * Math.cos(a))) / 2;
    x0 = Math.min(x0, b.cx - hw - r);
    x1 = Math.max(x1, b.cx + hw + r);
    y0 = Math.min(y0, b.cy - hh - r);
    y1 = Math.max(y1, b.cy + hh + r);
  }
  return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}
// What `paint` draws, on a canvas of its own (as large as `box`, frame
// pixels, when given; else the whole frame), put on `ctx` through CSS
// filter `css` (made by hand where a canvas has no filter).
function drawLook(ctx, paint, css, box = null) {
  const steps = filterSteps(css);
  const alone = layerCanvas(ctx, box, 0, steps);
  if (!alone) return;
  paint(alone.ctx);
  if (NO_CANVAS_FILTER) return drawFiltered(ctx, alone, steps);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.filter = css;
  ctx.drawImage(alone.canvas, alone.x, alone.y);
  ctx.restore();
  giveCanvas(alone.canvas);
}
// What `paint` draws, seen only through matte `m` (planOf's): drawn on a
// canvas of its own the frame's size, then kept only where the matte is
// drawn (Shape) or as far as it's bright (Brightness), or only where it
// isn't (Inverted). The matte is drawn as it is (a group as one, with its
// effects; what it's seen through left out), but for words' soft shadow,
// which would show what's seen through it round their letters, and the
// colour a transition dips through. In group `inside`, drawn as one, the
// matte is drawn as it is in that group (not with its effects).
function drawThrough(ctx, paint, m, F, o, plan, inside = null) {
  // Nothing there to see through: all of it inverted, else none of it.
  if (!m.shots.length) return m.inv ? paint(ctx) : undefined;
  const W = ctx.canvas.width,
    H = ctx.canvas.height;
  const T = ctx.getTransform();
  const a = takeCanvas(W, H),
    b = takeCanvas(W, H);
  const ac = a.getContext('2d'),
    bc = b.getContext('2d');
  ac.setTransform(T);
  paint(ac);
  bc.setTransform(T);
  const shots = m.shots.map((s) =>
    s.clip.kind === 'text' && s.clip.shadow !== false
      ? { ...s, clip: { ...s.clip, shadow: false } }
      : s,
  );
  drawPlanned(
    bc,
    shots,
    F,
    { ...o, dips: false, over: null },
    { hide: plan.hide, whole: plan.whole, matte: NO_MATTES },
    inside,
  );
  const k =
    m.kind === 'brightness'
      ? lumaOf(b, !!o.media?.live)
      : { img: b, sx: 0, sy: 0, sw: W, sh: H };
  ac.setTransform(1, 0, 0, 1, 0, 0);
  ac.globalAlpha = 1;
  ac.globalCompositeOperation = m.inv ? 'destination-out' : 'destination-in';
  ac.drawImage(k.img, k.sx, k.sy, k.sw, k.sh, 0, 0, W, H);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (ctx.filter !== 'none') ctx.filter = 'none';
  ctx.drawImage(a, 0, 0);
  ctx.restore();
  giveCanvas(a);
  giveCanvas(b);
}
const NO_MATTES = new Map();

/** Draws shot `shot` as drawShot does, tilted in 3D when it is: drawn
    flat on a layer of its own and laid on tilted (tilt.js), or flat where
    it can't be. `ctx`'s canvas is the frame, `o.k` of its pixels to one. */
export function drawSeen(ctx, shot, F, o) {
  const mid =
    isTilted(shot.pose) || isTilted(shot.group) ? midOf(ctx, shot, F) : null;
  const H = mid && shotTilt(shot, F, mid);
  // (Its depth of field: what's further or nearer than its middle, or its
  // focus, blurred.)
  const dof = shot.clip.dof || shot.group?.dof || 0;
  const d = perspOf(isTilted(shot.pose) ? shot.pose : shot.group, F);
  const f = H && dof ? focusAt(shot, mid) : null;
  if (
    H &&
    drawTilted(
      ctx,
      F,
      H,
      (lc, lk) => drawShot(lc, shot, F, { ...o, k: lk, W: lk * F.w }),
      { dof, d, focus: f ? depthAt(H, f[0], f[1], d) : 1 },
    )
  )
    return;
  drawShot(ctx, shot, F, o);
}

/** Where shot `shot`'s depth of field is sharp, drawn flat: its focus
    (its own pixels from its middle `mid`, midOf's, sized and turned as it
    and its group are), or its group's when the depth of field is the
    group's; null at the middle. */
export function focusAt(shot, mid) {
  const own = !!shot.clip.dof || !shot.group?.dof;
  // (The group's: about the group whose it is, an outer one's where that is.)
  const L = !own && shot.group.dofAt;
  const P = own ? shot.pose : shot.group;
  const f = P?.focus;
  if (!f || (!f[0] && !f[1])) return null;
  const turn = ([u, v], rot, s) => {
    const a = ((rot || 0) * Math.PI) / 180;
    return [
      (u * Math.cos(a) - v * Math.sin(a)) * s,
      (u * Math.sin(a) + v * Math.cos(a)) * s,
    ];
  };
  let o = L ? turn(f, L.rot, L.s ?? 1) : turn(f, P.rot, P.s ?? 1);
  if (own && shot.group) o = turn(o, shot.group.rot, shot.group.s ?? 1);
  const at = own
    ? mid
    : L
      ? L.m
      : [shot.group.cx + shot.group.x, shot.group.cy + shot.group.y];
  return [at[0] + o[0], at[1] + o[1]];
}

/** Where shot `shot`'s middle is drawn on frame `F` (in its group), what
    it tilts about: words' measured with `ctx`. */
export function midOf(ctx, shot, F) {
  const c = shot.clip,
    P = shot.pose;
  let m = [F.w / 2 + P.x, F.h / 2 + P.y];
  if (c.kind === 'text') {
    const L = textLayout(
      ctx,
      P.count < 1 ? { ...c, text: countText(c.text, P.count) } : c,
      F,
    );
    m = [L.cx + P.x, L.cy + P.y];
  }
  return shot.group ? toGroup(shot.group, m[0], m[1]) : m;
}

/** Whether background colour `bg` lets what's behind show through (its
    opacity under 100%). */
export function seeThrough(bg) {
  const v = String(bg || '')
    .trim()
    .toLowerCase();
  if (v === 'transparent') return true;
  if (/^#[0-9a-f]{8}$/.test(v)) return parseInt(v.slice(7), 16) < 255;
  if (/^#[0-9a-f]{4}$/.test(v)) return v[4] !== 'f';
  const m = v.match(/^(?:rgba|hsla)\(.*[,/]\s*([\d.]+%?)\s*\)$/);
  return (
    !!m && (m[1].endsWith('%') ? parseFloat(m[1]) < 100 : parseFloat(m[1]) < 1)
  );
}

/** Draws shot `shot` (shotsAt's) on `ctx`, set to frame `F`'s pixels (`k`
    of the canvas's to one), as drawFrame does: in its clip-to region, its
    group, faded, filtered and placed. `media(c, time)`: a picture's or a
    video's frame. */
export function drawShot(ctx, shot, F, { k = 1, W = F.w, media, marks, fps }) {
  const c = shot.clip,
    P = shot.pose;
  if (!(P.op > 0.002 && P.s > 0.001 && P.reveal > 0.001 && P.draw > 0.001))
    return;
  ctx.save();
  if (shot.clipRect) {
    const [x0, y0, x1, y1] = shot.clipRect;
    ctx.beginPath();
    ctx.rect(x0 * F.w, y0 * F.h, (x1 - x0) * F.w, (y1 - y0) * F.h);
    ctx.clip();
  }
  if (shot.clipCircle != null) {
    ctx.beginPath();
    ctx.arc(
      F.w / 2,
      F.h / 2,
      Math.max(0.01, shot.clipCircle * Math.hypot(F.w, F.h) * 0.5),
      0,
      Math.PI * 2,
    );
    ctx.clip();
  }
  // In its group: placed, sized and turned as the group is.
  const gr = shot.group;
  if (gr) {
    ctx.translate(gr.cx + gr.x, gr.cy + gr.y);
    if (gr.rot) ctx.rotate((gr.rot * Math.PI) / 180);
    if (gr.s !== 1) ctx.scale(gr.s, gr.s);
    ctx.translate(-gr.cx, -gr.cy);
  }
  ctx.globalAlpha = clamp(P.op, 0, 1);
  const card = onCard(c, media?.live);
  const filter = filterFor(c, P, k * (gr ? Math.abs(gr.s) : 1), card);
  // A canvas with no filter (Safari's): by itself on one of its own, so its
  // effects can be made by hand. (A lens shows what's under it, so it can't be.)
  const steps =
    filter &&
    NO_CANVAS_FILTER &&
    !(c.kind === 'shape' && LENS_SHAPES.includes(c.shape))
      ? filterSteps(filter)
      : null;
  if (filter && !steps) ctx.filter = filter;
  const alone = steps && layerCanvas(ctx, null, 0, steps);
  const g = alone ? alone.ctx : ctx;
  if (c.kind === 'text') drawText(g, c, P, F);
  else if (c.kind === 'shape') {
    place(g, P, F.w / 2, F.h / 2);
    if (P.mask != null) {
      const { w, h } = shapeSize(c);
      maskTo(g, P, w, h, Math.min(w, h));
    }
    // Wiped on from its side (anims.js), as far as it's uncovered.
    if (P.reveal < 1) {
      const { w, h } = shapeSize(c);
      wipeTo(g, P, -w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
    }
    drawShape(g, c, P, F, shot.t - c.at);
  } else if (!c.asset) {
    if (marks && c.rec) drawRecMark(g, c, P, F, W / F.w);
  } else {
    const lt = shot.t - c.at;
    // (A freeze frame: its one moment, throughout. freeze.js)
    const time = isFreeze(c) ? c.freeze : fileAt(c, clamp(lt, 0, c.dur));
    const m = media(c, time);
    if (m) drawMedia(g, c, P, F, m, time, fps, media, card);
  }
  if (alone) drawFiltered(ctx, alone, steps);
  ctx.restore();
}
/** The colour a transition dips shot `shot` through (black, white, a
    flash), over the whole frame. */
export function drawDip(ctx, shot, F) {
  if (shot.streak?.a > 0) drawStreak(ctx, shot.streak, F);
  if (!(shot.dip?.a > 0)) return;
  ctx.save();
  ctx.globalAlpha = clamp(shot.dip.a, 0, 1);
  if (shot.dip.glow) {
    const g = ctx.createRadialGradient(
      F.w / 2,
      F.h / 2,
      0,
      F.w / 2,
      F.h / 2,
      Math.hypot(F.w, F.h) / 2,
    );
    g.addColorStop(0, GLOW[0]);
    g.addColorStop(0.45, GLOW[1]);
    g.addColorStop(1, GLOW[2]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = shot.dip.color;
  ctx.fillRect(0, 0, F.w, F.h);
  ctx.restore();
}

// A light streak's line (transition 'streak'): `grow` how far across it's
// drawn, `a` how bright, `open` how far the new scene has opened from it
// (the line then splits to its edges, top and bottom).
const STREAK = '#6f8cff';
// A glow dip's light: its middle, halfway out, its edges.
const GLOW = ['#2f55e6', '#0f1d5c', '#03050d'];
function drawStreak(ctx, s, F) {
  ctx.save();
  ctx.globalAlpha = clamp(s.a, 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  const px = scaleOf(ctx);
  const w = F.w * (0.15 + 0.85 * s.grow);
  const lines =
    s.open > 0.002
      ? [F.h / 2 - (s.open * F.h) / 2, F.h / 2 + (s.open * F.h) / 2]
      : [F.h / 2];
  for (const y of lines) {
    const g = ctx.createLinearGradient(F.w / 2 - w / 2, 0, F.w / 2 + w / 2, 0);
    g.addColorStop(0, 'rgba(111, 140, 255, 0)');
    g.addColorStop(0.5, 'rgba(225, 233, 255, 1)');
    g.addColorStop(1, 'rgba(111, 140, 255, 0)');
    // A wide soft glow, then the bright core.
    ctx.shadowColor = STREAK;
    ctx.shadowBlur = F.h * 0.03 * px;
    ctx.fillStyle = g;
    ctx.fillRect(F.w / 2 - w / 2, y - F.h * 0.0016, w, F.h * 0.0032);
    ctx.shadowBlur = F.h * 0.008 * px;
    ctx.fillRect(F.w / 2 - w / 2, y - F.h * 0.0008, w, F.h * 0.0016);
  }
  ctx.restore();
}

function place(ctx, P, cx, cy) {
  ctx.translate(cx + P.x, cy + P.y);
  if (P.rot) ctx.rotate((P.rot * Math.PI) / 180);
  if (P.s !== 1) ctx.scale(P.s, P.s);
}
// Moving from behind its own edge (anims.js `mask`), once placed: drawn
// only in its `w` × `h` box where it settles, P.mask × `unit` more all
// round (its move taken back through its turn and size).
function maskTo(ctx, P, w, h, unit) {
  if (P.mask == null) return;
  const a = ((P.rot || 0) * Math.PI) / 180,
    s = P.s || 1;
  const mx = P.mx || 0,
    my = P.my || 0;
  const ox = (-mx * Math.cos(a) - my * Math.sin(a)) / s,
    oy = (mx * Math.sin(a) - my * Math.cos(a)) / s;
  const e = P.mask * unit;
  ctx.beginPath();
  ctx.rect(ox - w / 2 - e, oy - h / 2 - e, w + 2 * e, h + 2 * e);
  ctx.clip();
}

/** Whether clip `c`'s effects can change its pixels (effects.js): a
    picture's or a video's can, words' and shapes' can't. */
const ownPixels = (c) =>
  (c.kind === 'video' || c.kind === 'image') && !!c.asset;
// Whether clip `c`'s pixel effects are drawn on the graphics card
// (fxRender.js): on the editor's stage (`live`) only once their passes are
// made, never waited for (the first frame with a look had held the page up
// 200 to 400 ms making them), what CSS can of them till then. A look with
// none (a blur, a glow, a shadow) needs no graphics card canvas at all.
const onCard = (c, live) =>
  ownPixels(c) && hasPixels(c.fx) && (live ? pixelsNow(c.fx) : canPixels());
/** The graphics card passes edit `edit` is drawn with, to make ahead
    (fxRender.js warmPasses): its looks', a brightness matte's
    (trackMattes.js) and a lifted camera's fill (liftFill.js). */
export function passesFor(edit) {
  const looks = edit.clips
    .filter(
      (c) => (c.kind === 'video' || c.kind === 'image') && hasPixels(c.fx),
    )
    .flatMap((c) => c.fx);
  return [
    ...new Set([
      ...(looks.length ? lookPasses(looks) : []),
      ...(edit.clips.some((c) => c.tm === 'brightness') ? LUMA_PASSES : []),
      ...(edit.clips.some((c) => c.lift && !c.lift.away) ? FILL_PASSES : []),
    ]),
  ];
}
// Shot `c`'s filter on the canvas (`k` its pixels to a frame pixel): its
// blur on the way in or out, then its effects' own (effects.js: blur, drop
// shadow, glow, outline), sized and turned with it; and those of its
// colour effects CSS draws, where the graphics card doesn't (`card`, onCard).
function filterFor(c, P, k, card) {
  const blur = P.blur > 0.3 ? `blur(${(P.blur * k).toFixed(2)}px)` : '';
  const fx = c.fx?.length
    ? cssOf(c.fx, { k: k * P.s, rot: P.rot, pixels: card })
    : '';
  return blur && fx ? `${blur} ${fx}` : blur || fx;
}
// The part of a `bw` × `bh` box drawn at pose `P` that's on the frame, as
// shares of it (a vignette's edges are what shows), or null for all of it.
export function seenOf(P, F, bw, bh) {
  if (P.rot) return null;
  const w = bw * P.s,
    h = bh * P.s;
  const x0 = F.w / 2 + P.x - w / 2,
    y0 = F.h / 2 + P.y - h / 2;
  const v = [
    clamp(-x0 / w, 0, 1),
    clamp(-y0 / h, 0, 1),
    clamp((F.w - x0) / w, 0, 1),
    clamp((F.h - y0) / h, 0, 1),
  ];
  return v[2] - v[0] > 0.02 && v[3] - v[1] > 0.02 ? v : null;
}
// Each screen take's picture with its effects, kept to draw onto again.
const screens = new Map();

function drawMedia(
  ctx,
  c,
  P,
  F,
  m,
  time,
  fps,
  { matte, picture, quick, live } = {},
  card = false,
) {
  // A camera burned into it lifted out (liftFill.js): the frame with that box
  // filled, as large as it's drawn (a screen look's zooms go further in), and
  // then drawn as any frame is.
  if (c.lift && !c.lift.away) {
    const cr = cropOf(c);
    const most = hasFx(c)
      ? Infinity
      : (fitSize(...shownOf(c, m.w, m.h), F, c.fit)[0] *
          scaleOf(ctx) *
          Math.max(1, P.s || 1)) /
        (cr ? cr[2] - cr[0] : 1);
    m = liftedFrame(m, c.lift, most, !!live);
  }
  // Its pixel effects (effects.js), a new grain each frame.
  const fx = card ? pixelList(c.fx) : [];
  const seed = Math.round(time * (fps || 30));
  // A screen take, as Screen Studio draws one (screenFx.js), its window
  // with the effects. (No one to draw again over what's behind them.)
  if (hasFx(c) && c.person) return;
  if (hasFx(c) && P.reveal >= 1) {
    if (P.win) {
      // Gliding (carriesOf): its box as screenFx.js lays it out covering
      // the window between theirs, its own exactly.
      const [lw, lh] = isBackground(c.bgc)
        ? [F.w, F.h]
        : fitSize(...shownOf(c, m.w, m.h), F, c.fit);
      const own = windowOf(c, P, F, lw, lh);
      const W = lerpWindow(
        P.win.mine === 'a' ? own : P.win.a,
        P.win.mine === 'b' ? own : P.win.b,
        P.win.p,
      );
      placeIn(ctx, NO_MASK, W, 0, lw, lh, F);
    } else place(ctx, P, F.w / 2, F.h / 2);
    if (fx.length) {
      const w = Math.min(m.w, F.w * scaleOf(ctx) * 2);
      // (Its lengths about frame pixels: the window spans most of it.)
      const out = fxCopy(
        m.img,
        fx,
        { w, h: (w * m.h) / m.w, k: w / F.w, seed },
        screens.get(c.id),
      );
      if (out) {
        if (screens.size > 8) screens.clear();
        screens.set(c.id, out);
        m = { ...m, img: out };
      }
    }
    drawScreen(ctx, c, F, m, time, { fit: fitSize, fps, alpha: P.op });
    return;
  }
  const [bw, bh] = fitSize(...shownOf(c, m.w, m.h), F, c.fit);
  // On a background of its own (fitBack.js), its box is the frame.
  const backed = hasBack(c);
  const [ow, oh] = backed ? [F.w, F.h] : [bw, bh];
  // Gliding from the clip before on its lane, or into the next
  // (carriesOf): in the window between theirs, its own exactly.
  const glide = P.win;
  if (glide) {
    const own = windowOf(c, P, F, ow, oh);
    const W = lerpWindow(
      glide.mine === 'a' ? own : glide.a,
      glide.mine === 'b' ? own : glide.b,
      glide.p,
    );
    placeIn(
      ctx,
      c,
      W,
      glide.shadow && c.cut !== 'remove' ? W.shadow : 0,
      ow,
      oh,
      F,
    );
  } else {
    place(ctx, P, F.w / 2, F.h / 2);
    maskTo(ctx, P, ow, oh, Math.min(ow, oh));
    if (P.reveal < 1) wipeTo(ctx, P, -ow / 2, -oh / 2, ow, oh);
  }
  // Only its crop, when it has one (in the picture's own pixels: a video
  // may be decoded smaller than it is).
  const k = cropOf(c);
  const img = m.img;
  const iw =
      img.videoWidth ||
      img.naturalWidth ||
      img.displayWidth ||
      img.width ||
      m.w,
    ih =
      img.videoHeight ||
      img.naturalHeight ||
      img.displayHeight ||
      img.height ||
      m.h;
  let draw = (g = ctx) =>
    k
      ? g.drawImage(
          img,
          k[0] * iw,
          k[1] * ih,
          (k[2] - k[0]) * iw,
          (k[3] - k[1]) * ih,
          -bw / 2,
          -bh / 2,
          bw,
          bh,
        )
      : g.drawImage(img, -bw / 2, -bh / 2, bw, bh);
  const bare = draw;
  // (What it draws, for what's behind it to carry on from.)
  let seen = k
    ? [img, k[0] * iw, k[1] * ih, (k[2] - k[0]) * iw, (k[3] - k[1]) * ih]
    : [img, 0, 0, iw, ih];
  if (fx.length) {
    // Made as large as it's drawn here (no larger than its file), its
    // lengths in frame pixels.
    const pw = Math.max(
      1,
      Math.round(Math.min(bw * scaleOf(ctx), iw * (k ? k[2] - k[0] : 1))),
    );
    const got = fxPixels(img, fx, {
      rect: k || undefined,
      w: pw,
      h: Math.max(1, Math.round((pw * bh) / bw)),
      k: pw / bw,
      view: seenOf(P, F, bw, bh),
      seed,
    });
    if (got) {
      draw = (g = ctx) =>
        g.drawImage(
          got.img,
          got.sx,
          got.sy,
          got.sw,
          got.sh,
          -bw / 2,
          -bh / 2,
          bw,
          bh,
        );
      seen = [got.img, got.sx, got.sy, got.sw, got.sh];
    }
  }
  // (A person drawn again over what's behind them: only themselves, behind.js.)
  if (backed && !c.person) drawBack(ctx, c, F, seen, bw, bh, time);
  if (c.cut) {
    // The person cut out, or the background behind them blurred
    // (cutout.js), as large as it's drawn (no larger than its file).
    const cw = Math.max(
      2,
      Math.round(Math.min(bw * scaleOf(ctx), iw * (k ? k[2] - k[0] : 1))),
    );
    const ch = Math.max(2, Math.round((cw * bh) / bw));
    const flat = draw;
    // Finer edges made by VEED (matteCloud.js): their mask at this frame,
    // cropped as the picture is, in place of the segmenter's.
    const mm = c.kind === 'video' ? matte?.(c, time) : null;
    const mi = mm?.img;
    const mw = mi ? mi.videoWidth || mi.displayWidth || mi.width || mm.w : 0,
      mh = mi ? mi.videoHeight || mi.displayHeight || mi.height || mm.h : 0;
    const mask = mi
      ? (g, w, h) => {
          g.setTransform(w / bw, 0, 0, h / bh, w / 2, h / 2);
          if (k)
            g.drawImage(
              mi,
              k[0] * mw,
              k[1] * mh,
              (k[2] - k[0]) * mw,
              (k[3] - k[1]) * mh,
              -bw / 2,
              -bh / 2,
              bw,
              bh,
            );
          else g.drawImage(mi, -bw / 2, -bh / 2, bw, bh);
        }
      : undefined;
    const original = !k && !c.lift && cw === iw && ch === ih;
    const got = cutLayer(
      c,
      cw,
      ch,
      (g, w, h) => {
        g.setTransform(w / bw, 0, 0, h / bh, w / 2, h / 2);
        flat(g);
      },
      {
        key: `${c.asset}:${Math.round(time * 1000)}:${k || ''}`,
        blur: cutBlur(c, cw / bw),
        mask,
        prepared: original ? m.prepared : null,
        composite: original ? m.composite : null,
        picture: c.cutBg?.asset ? picture?.(c.cutBg.asset) : undefined,
        quick: !!quick?.(),
        // (Who's cut out found without its look.)
        plain: fx.length
          ? (g, w, h) => {
              g.setTransform(w / bw, 0, 0, h / bh, w / 2, h / 2);
              bare(g);
            }
          : undefined,
      },
    );
    if (got) {
      draw = () => ctx.drawImage(got, -bw / 2, -bh / 2, bw, bh);
      // (Cut out, the person floats free of a box, unless they've a backdrop
      // of their own to fill it; drawn again over what's behind them, they
      // stay in the camera's.)
      if (c.cut === 'remove' && !cutBack(c.cutBg) && !c.person) {
        draw();
        return;
      }
      // (Not yet cut out: nothing drawn again over what's behind them.)
    } else if (c.person) return;
  }
  if (!glide && (c.mask === 'circle' || c.mask === 'round')) {
    masked(ctx, c, P, bw, bh, draw, !c.person);
    return;
  }
  draw();
}
// (A screen look's box has no mask of its own.)
const NO_MASK = {};
// Placed so its `bw` × `bh` picture covers window `W` (windowOf's), about
// the window's middle, and kept to it: its corners, and a shadow under it
// `shadow` strong (a camera's bubble's).
function placeIn(ctx, c, W, shadow, bw, bh, F) {
  const sq = c.mask === 'circle';
  const s = Math.max(
    W.w / (sq ? Math.min(bw, bh) : bw),
    W.h / (sq ? Math.min(bw, bh) : bh),
  );
  place(ctx, { x: W.x, y: W.y, s, rot: W.rot }, F.w / 2, F.h / 2);
  const w = W.w / s,
    h = W.h / s,
    r = Math.min(Math.min(w, h) / 2, W.r / s);
  if (shadow > 0.01) {
    const px = scaleOf(ctx);
    const seen = Math.min(w, h);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, r);
    ctx.shadowColor = `rgba(0, 0, 0, ${(0.32 * shadow).toFixed(3)})`;
    ctx.shadowBlur = seen * 0.09 * px;
    ctx.shadowOffsetY = seen * 0.025 * px;
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, r);
  ctx.clip();
}
// The outline of a clip `bw` × `bh` seen in its mask (a camera's circle,
// or a box with corners `c.rad` frame pixels round, as it's seen at size
// `P.s`), around the middle.
function maskPath(ctx, c, P, bw, bh) {
  ctx.beginPath();
  if (c.mask === 'circle') ctx.arc(0, 0, Math.min(bw, bh) / 2, 0, Math.PI * 2);
  else
    ctx.roundRect(
      -bw / 2,
      -bh / 2,
      bw,
      bh,
      Math.min(
        Math.min(bw, bh) / 2,
        Math.max(0, (c.rad ?? 24) / Math.max(P.s, 0.01)),
      ),
    );
}
/** Pixels on `ctx`'s canvas per unit drawn now: shadows aren't scaled by
    its transform, so theirs are set in these. */
export function scaleOf(ctx) {
  const m = ctx.getTransform?.();
  return m ? Math.hypot(m.a, m.b) : 1;
}
// `draw` inside the mask, over a soft shadow under it (as a camera floats
// over the video) when `shadow`.
function masked(ctx, c, P, bw, bh, draw, shadow = true) {
  // Pixels on the canvas per unit here (shadows aren't scaled by it).
  const px = scaleOf(ctx);
  const seen = Math.min(bw, bh);
  if (shadow) {
    ctx.save();
    maskPath(ctx, c, P, bw, bh);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
    ctx.shadowBlur = seen * 0.09 * px;
    ctx.shadowOffsetY = seen * 0.025 * px;
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  maskPath(ctx, c, P, bw, bh);
  ctx.clip();
  draw();
  ctx.restore();
}

// A placeholder still to be recorded (record.js), on the stage: its shape
// dimmed, a dashed line round it, and what's to be recorded there, as its
// take will be seen (cropped to a square, a portrait or a half, as boxOf
// sizes it). `k`: canvas pixels per frame pixel.
function drawRecMark(ctx, c, P, F, k) {
  const ar = c.ar || 16 / 9;
  const [bw, bh] = fitSize(...shownOf(c, ar * 1000, 1000), F, c.fit);
  // Gliding from the clip before on its lane, or into the next
  // (carriesOf): drawn as the window between theirs, its own exactly.
  const glide = P.win;
  if (glide) {
    const own = windowOf(c, P, F, bw, bh);
    const W = lerpWindow(
      glide.mine === 'a' ? own : glide.a,
      glide.mine === 'b' ? own : glide.b,
      glide.p,
    );
    place(ctx, { x: W.x, y: W.y, s: 1, rot: W.rot }, F.w / 2, F.h / 2);
    const r = Math.min(Math.min(W.w, W.h) / 2, W.r);
    const box = (inset = 0) => (
      ctx.beginPath(),
      ctx.roundRect(
        -W.w / 2 + inset,
        -W.h / 2 + inset,
        W.w - inset * 2,
        W.h - inset * 2,
        Math.max(0, r - inset),
      )
    );
    recMark(
      ctx,
      c,
      W.w,
      W.h,
      1 / Math.max(k, 0.05),
      box,
      glide.shadow ? W.shadow : 0,
    );
    return;
  }
  place(ctx, P, F.w / 2, F.h / 2);
  const round = c.mask === 'circle' || c.mask === 'round';
  const w = c.mask === 'circle' ? Math.min(bw, bh) : bw,
    h = c.mask === 'circle' ? Math.min(bw, bh) : bh;
  const rad = Math.min(
    Math.min(bw, bh) / 2,
    (c.rad ?? 24) / Math.max(P.s, 0.01),
  );
  // Its outline (`inset` in from it): a circle, a box with its corners, or
  // a plain box.
  const box = (inset = 0) => {
    ctx.beginPath();
    if (c.mask === 'circle')
      ctx.arc(0, 0, Math.max(1, w / 2 - inset), 0, Math.PI * 2);
    else if (round)
      ctx.roundRect(
        -bw / 2 + inset,
        -bh / 2 + inset,
        bw - inset * 2,
        bh - inset * 2,
        Math.max(0, rad - inset),
      );
    else
      ctx.rect(
        -bw / 2 + inset,
        -bh / 2 + inset,
        bw - inset * 2,
        bh - inset * 2,
      );
  };
  recMark(ctx, c, w, h, 1 / Math.max(P.s * k, 0.05), box, round ? 1 : 0);
}
// A placeholder's look in its `w` × `h` outline (`box(inset)` draws it):
// dimmed, over a shadow `shadow` strong where it floats (a camera's
// bubble), a dashed line round it, and what's to be recorded there, as
// thick on screen at any size (`u`: a screen pixel).
function recMark(ctx, c, w, h, u, box, shadow) {
  if (shadow > 0.01) {
    const px = scaleOf(ctx);
    const seen = Math.min(w, h);
    ctx.save();
    box();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
    ctx.shadowBlur = seen * 0.09 * px;
    ctx.shadowOffsetY = seen * 0.025 * px;
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, shadow).toFixed(3)})`;
    ctx.fill();
    ctx.restore();
  }
  box();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, 'rgba(58, 62, 74, 0.78)');
  g.addColorStop(1, 'rgba(24, 26, 32, 0.84)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  box(6 * u);
  ctx.setLineDash([7 * u, 6 * u]);
  ctx.lineWidth = 1.6 * u;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.stroke();
  ctx.restore();
  // A webcam drawn as the icon is, and what it's for under it.
  const s = Math.min(w, h) * 0.2;
  ctx.save();
  ctx.translate(0, -s * 0.28);
  ctx.scale(s / 24, s / 24);
  ctx.translate(-12, -12);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  if (c.rec === 'screen') {
    ctx.roundRect(2, 3, 20, 14, 2);
    ctx.moveTo(8, 21);
    ctx.lineTo(16, 21);
    ctx.moveTo(12, 17);
    ctx.lineTo(12, 21);
  } else {
    ctx.arc(12, 10, 8, 0, Math.PI * 2);
    ctx.moveTo(15, 10);
    ctx.arc(12, 10, 3, 0, Math.PI * 2);
    ctx.moveTo(7, 22);
    ctx.lineTo(17, 22);
    ctx.moveTo(12, 22);
    ctx.lineTo(12, 18);
  }
  ctx.stroke();
  ctx.restore();
  const size = Math.max(10 * u, Math.min(w * 0.11, h * 0.11, 30 * u));
  ctx.font = `600 ${size}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText(c.rec === 'screen' ? 'Screen' : 'Camera', 0, s * 0.62);
  ctx.font = `500 ${size * 0.78}px "Inter", system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText('To record', 0, s * 0.62 + size * 1.25);
}

// Only what pose `P`'s wipes have uncovered of box `x`, `y`, `w`, `h`.
function wipeTo(ctx, P, x, y, w, h) {
  ctx.beginPath();
  ctx.rect(...wipeRect(P, x, y, w, h));
  ctx.clip();
}

function drawText(ctx, c, P, F) {
  // Its numbers counted up so far (anims.js).
  if (P.count < 1) c = { ...c, text: countText(c.text, P.count) };
  const L = textLayout(ctx, c, F);
  place(ctx, P, L.cx, L.cy);
  maskTo(ctx, P, L.bw, L.bh, L.lh);
  if (P.reveal < 1) wipeTo(ctx, P, -L.bw / 2, -L.bh / 2, L.bw, L.bh);
  if (c.bg) {
    const r = Math.min(L.size * 0.22, L.bh / 2);
    ctx.fillStyle = c.bg;
    ctx.beginPath();
    ctx.roundRect(-L.bw / 2, -L.bh / 2, L.bw, L.bh, r);
    ctx.fill();
  }
  ctx.font = fontOf(c, L.size);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${c.ls || 0}px`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = c.color || '#fff';
  if (!c.bg && c.shadow !== false) {
    // In the canvas's pixels (shadows aren't scaled by its transform): as
    // soft in the preview, at 720p and at 4K.
    const px = scaleOf(ctx);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = L.size * 0.25 * px;
    ctx.shadowOffsetY = L.size * 0.04 * px;
  }
  const align = c.align || 'center';
  ctx.textAlign = align;
  const inner = L.bw - L.pad[1] * 2;
  const x0 = align === 'left' ? -inner / 2 : align === 'right' ? inner / 2 : 0;
  if (P.units) return drawUnits(ctx, L, P, align, x0);
  // Typed out: only the first letters so far.
  let left = Infinity;
  if (P.chars < 1) {
    const total = L.lines.reduce((n, l) => n + [...l].length, 0);
    left = Math.floor(total * P.chars);
  }
  // Where the caret goes: after the last letter drawn.
  let end = null;
  L.lines.forEach((line, i) => {
    let s = line;
    const y = -L.bh / 2 + L.pad[0] + L.lh * (i + 0.5);
    const from =
      align === 'left'
        ? x0
        : align === 'right'
          ? x0 - L.widths[i]
          : x0 - L.widths[i] / 2;
    if (left !== Infinity) {
      const chars = [...line];
      s = chars.slice(0, Math.max(0, left)).join('');
      left -= chars.length;
      if (!s) {
        if (!end) end = [from, y];
        return;
      }
      // A line typed so far keeps its place as if whole.
      if (align !== 'left') {
        const full = L.widths[i],
          part = ctx.measureText(s).width;
        const dx = align === 'center' ? (part - full) / 2 : part - full;
        ctx.fillText(s, x0 + dx, y);
        end = [from + part, y];
        return;
      }
    }
    ctx.fillText(s, x0, y);
    end = [from + (s === line ? L.widths[i] : ctx.measureText(s).width), y];
  });
  if (P.caret && end)
    ctx.fillRect(
      end[0] + L.size * 0.06,
      end[1] - L.size * 0.52,
      Math.max(1, L.size * 0.08),
      L.size * 1.04,
    );
}

/** Words laid out `L` in their parts, as finely as `fine` ('line', 'word'
    or 'letter'), measured with `ctx` (set to their font): each part's
    words, where it starts across (`x`, from the block's middle, as a whole
    line puts it, kerning and all), its width, its line's middle (`y`), and
    which line, word and letter it is in (with those words' and lines' own
    places; a letter's `k`, its place among all the lines' characters, as
    typing counts them), and how many of each there are. */
export function partsOf(ctx, L, align, x0, fine) {
  const parts = [];
  let wi = 0,
    ci = 0,
    before = 0;
  L.lines.forEach((line, li) => {
    const y = -L.bh / 2 + L.pad[0] + L.lh * (li + 0.5);
    const w = L.widths[li];
    const left =
      align === 'left' ? x0 : align === 'right' ? x0 - w : x0 - w / 2;
    const ln = { x: left, w };
    if (fine === 'line') {
      if (line)
        parts.push({
          s: line,
          x: left,
          w,
          y,
          li,
          wi: -1,
          ci: -1,
          line: ln,
          word: ln,
        });
      return;
    }
    let pos = 0;
    for (const tok of line.split(/(\s+)/)) {
      if (!tok) continue;
      if (/^\s+$/.test(tok)) {
        pos += tok.length;
        continue;
      }
      const word = {
        x: left + ctx.measureText(line.slice(0, pos)).width,
        w: ctx.measureText(tok).width,
      };
      if (fine === 'word')
        parts.push({
          s: tok,
          x: word.x,
          w: word.w,
          y,
          li,
          wi,
          ci: -1,
          line: ln,
          word,
        });
      else {
        let off = 0;
        for (const g of tok) {
          const x = left + ctx.measureText(line.slice(0, pos + off)).width;
          parts.push({
            s: g,
            x,
            w: ctx.measureText(g).width,
            y,
            li,
            wi,
            ci: ci++,
            k: before + [...line.slice(0, pos + off)].length,
            line: ln,
            word,
          });
          off += g.length;
        }
      }
      wi++;
      pos += tok.length;
    }
    before += [...line].length;
  });
  return {
    parts,
    n: { line: L.lines.length, word: wi, letter: ci, chars: before },
  };
}
/** Words laid out `L`, played one by one (P.units: their animations by
    line, word or letter, anims.js), with `ctx` (set to their font) to
    measure: each part (partsOf's) with how its turn has it at pose `P`'s
    time, `op`, `blur`, `show` (typed out so far) and `ops`, done to it in
    order: ['clip', x, y, w, h] (wiped on) or ['move', x, y, rot, s, cx, cy]
    (moved, turned and sized about its line's, word's or letter's middle
    `cx`, `cy`, moves of 1 being 0.6 of the words' size). */
export function unitLooks(ctx, L, P, align, x0) {
  const list = P.units;
  const fine = list.some((a) => a.by === 'letter')
    ? 'letter'
    : list.some((a) => a.by === 'word')
      ? 'word'
      : 'line';
  const { parts, n } = partsOf(ctx, L, align, x0, fine);
  const move = L.size * 0.6;
  return parts.map((q) => {
    let op = 1,
      blur = 0,
      show = true;
    const ops = [];
    for (const a of list) {
      // (By letter with spaces taking turns: its place among every
      // character.)
      const sp = a.by === 'letter' && a.spaces;
      const idx =
        a.by === 'line' ? q.li : a.by === 'word' ? q.wi : sp ? q.k : q.ci;
      const cnt = (sp ? n.chars : n[a.by]) || 1;
      const m = animLook(
        a,
        P.lt,
        P.dur,
        orderOf(Math.max(0, idx), cnt, a.order, cnt),
        cnt,
      );
      if (!m) continue;
      const u = a.by === 'line' ? q.line : a.by === 'word' ? q.word : q;
      const cx = u.x + u.w / 2;
      if (m.op != null) op *= m.op;
      if (m.blur) blur += m.blur;
      if (m.chars != null && m.chars <= 0) show = false;
      if (m.reveal != null && m.reveal < 1) {
        const [x0, y0, x1, y1] = wipeBox(m.from, m.reveal);
        ops.push([
          'clip',
          u.x - 1 + (u.w + 2) * x0,
          q.y - L.lh / 2 + L.lh * y0,
          (u.w + 2) * (x1 - x0),
          L.lh * (y1 - y0),
        ]);
      }
      // (From behind its own edge: seen only where it settles.)
      if (m.mask != null && (m.dx || m.dy)) {
        const e = m.mask * L.lh;
        ops.push([
          'clip',
          u.x - 1 - e,
          q.y - L.lh / 2 - e,
          u.w + 2 + 2 * e,
          L.lh + 2 * e,
        ]);
      }
      if (m.dx || m.dy || (m.s != null && m.s !== 1) || m.rot)
        ops.push([
          'move',
          cx + (m.dx || 0) * move,
          q.y + (m.dy || 0) * move,
          m.rot || 0,
          m.s ?? 1,
          cx,
          q.y,
        ]);
    }
    return { q, op, blur, show, ops };
  });
}
// A part of words blurred by `spread` canvas pixels on a canvas with no filter.
function drawUnitBlurred(ctx, q, L, spread) {
  const steps = [{ blur: spread }];
  const alone = layerCanvas(
    ctx,
    { x: q.x, y: q.y - L.lh / 2, w: q.w, h: L.lh },
    L.size / 2,
    steps,
  );
  if (!alone) return;
  const g = alone.ctx;
  for (const k of [
    'font',
    'fillStyle',
    'textAlign',
    'textBaseline',
    'shadowColor',
    'shadowBlur',
    'shadowOffsetX',
    'shadowOffsetY',
  ])
    g[k] = ctx[k];
  if ('letterSpacing' in ctx) g.letterSpacing = ctx.letterSpacing;
  g.fillText(q.s, q.x, q.y);
  drawFiltered(ctx, alone, steps);
}
// Words played one by one (unitLooks): each part faded, moved, sized,
// turned, blurred, typed or wiped as its turn has it.
function drawUnits(ctx, L, P, align, x0) {
  const alpha = ctx.globalAlpha,
    filter = ctx.filter,
    px = scaleOf(ctx);
  ctx.textAlign = 'left';
  for (const { q, op, blur, show, ops } of unitLooks(ctx, L, P, align, x0)) {
    ctx.save();
    for (const o of ops) {
      if (o[0] === 'clip') {
        ctx.beginPath();
        ctx.rect(o[1], o[2], o[3], o[4]);
        ctx.clip();
      } else {
        const [, x, y, rot, sz, cx, cy] = o;
        ctx.translate(x, y);
        if (rot) ctx.rotate((rot * Math.PI) / 180);
        if (sz !== 1) ctx.scale(sz, sz);
        ctx.translate(-cx, -cy);
      }
    }
    if (show && op > 0.002) {
      ctx.globalAlpha = alpha * clamp(op, 0, 1);
      if (blur > 0.3 && NO_CANVAS_FILTER) drawUnitBlurred(ctx, q, L, blur * px);
      else {
        if (blur > 0.3)
          ctx.filter =
            (filter && filter !== 'none' ? filter + ' ' : '') +
            `blur(${(blur * px).toFixed(2)}px)`;
        ctx.fillText(q.s, q.x, q.y);
      }
    }
    ctx.restore();
  }
}

/** The fonts edit `edit`'s words and captions use, as FontFace load
    strings. */
export const fontsOf = (edit) => [
  ...new Set([
    ...edit.clips.filter((c) => c.kind === 'text').map((c) => fontOf(c, 48)),
    ...(capOf(edit)?.on ? [capFont(capOf(edit))] : []),
  ]),
];
/** The fonts edit `edit` sets words in, by name: its words' and its
    captions'. */
export const fontNamesOf = (edit) => [
  ...new Set([
    ...edit.clips
      .filter((c) => c.kind === 'text')
      .map((c) => c.font || 'Inter'),
    ...(capOf(edit)?.on ? [styleOf(capOf(edit)).font] : []),
  ]),
];
