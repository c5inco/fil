import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Icon, useUI } from '../ui.jsx';
import * as E from './edit.js';
import {
  boxOf,
  drawFrame,
  focusAt,
  fromGroup,
  groupBox,
  inBox,
  placeOf,
  poseAt,
  shotBox,
  shotsAt,
  toGroup,
  valueAt,
} from './frame.js';
import { matteFor, mattesOf, planOf } from './trackMattes.js';
import { useTimelineEnabled } from './timelineEnabled.js';
import { inv3, isTilted, mapPoint, shotTilt, tiltCss } from './tilt.js';
import { inEnd } from './anims.js';
import { isRound, pathPoints, roundPoint, withPoints } from './paths.js';
import * as C from './captions.js';
import * as CH from './chapterMarks.js';
import { LINE_SHAPES, LENS_SHAPES } from './shapes.js';
import { toRecord } from './record.js';
import { LiftBox } from './LiftCamera.jsx';
import { leaveField } from './typing.js';
import { follow } from './follow.js';
import { boxAround, sizedAbout, turnedAbout } from './many.js';
import { SIDE, anchorOf, scaleFor, scaled, sized } from './resize.js';
import TimeField from './TimeField.jsx';
import Levels from './Levels.jsx';
import {
  canFull,
  drawSize,
  enterFull,
  fullNow,
  leaveFull,
  onFull,
} from './fullScreen.js';
import { bytes } from '../../data/fileSizes.js';
import SlipPeek from './SlipPeek.jsx';

/* The video editor's stage (VideoEditor.jsx): the frame as it plays,
   drawn by the player, and over it the clip picked, to move (drag it),
   size (its corners) and turn (the handle above it). Sized as Figma
   sizes a layer (resize.js), the corner opposite the one dragged stays
   where it is (⌥: its middle; ⇧ keeps a shape's shape); a shape's sides
   size it too, and a line's or arrow's ends are dragged where they go.
   It snaps to the frame's middle lines. A clip with
   position keyframes shows its motion path (paths.js): its points dragged
   where it goes then, a double-click rounding or sharpening one (or, on
   the line, adding one), a rounded one's handles bending it; with the
   path pen on, a line drawn is where it goes from the playhead to its end.
   A layer of a group is picked as its group (moved, sized and turned as
   one); a double-click picks the layer. ⇧-click picks several, which
   move, size and turn together as Figma's layers do (many.js): the box
   around them has corners and a turn handle, and a press anywhere in it
   moves them. The caption showing
   is picked with a click and dragged up or down to move every caption.
   With the pen on (Insert's Draw), dragging draws. Inserts dropped on the
   frame go where they're dropped. A right-click on what's drawn opens its
   clip's menu (`clipMenu`, the timeline's too). Under it, the transport: play,
   the time, loop. In View (`view`) it's only played: a click plays or pauses,
   and a bar under it scrubs, in its chapters' parts as YouTube's is
   (chapterMarks.js); the chapter playing is named by the time, a menu of them
   all. Beside the play controls, the level meters (Levels.jsx) and, while lanes
   are soloed (`solo` of them), a Solo mark that hears them all again. Full
   screen (its button, F: `fullRef` toggles it) the picture alone on black,
   drawn as sharp as the screen (fullScreen.js drawSize) and as the export draws
   it, a click playing or pausing, and over it the controls (play, the time, the
   bar, back) while the pointer moves. */

const GAP = 28;
const SNAP_PX = 6;
// Full screen, the controls fade this long after the pointer stops (ms).
const STILL_MS = 2000;
const PEN_COLORS = [
  '#ff453a',
  '#ffd60a',
  '#30d158',
  '#0a84ff',
  '#ffffff',
  '#111111',
];
const PEN_WIDTHS = [6, 10, 16];
// Handles: a shape's corners and sides; a line's two ends.
const BOX_H = ['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l'];
const CORNER_H = ['tl', 'tr', 'bl', 'br'];
// Where each handle is on a box, as a share of its size from its middle.
const AT_H = { ...SIDE, p0: [-1, 0], p1: [1, 0], rot: [0, -1] };
let measurer = null;
/** A canvas context for measuring words. */
export const measure = () =>
  (measurer ||= document.createElement('canvas').getContext('2d'));
/** A media clip's file size, from the player's video or the store. */
const dimsFor = (player, store) => (c) => {
  if (!c.asset) return null;
  if (c.kind === 'image') return store.imageNow(c.asset);
  const v = player.videos.get(c.id);
  if (v?.videoWidth) return { w: v.videoWidth, h: v.videoHeight };
  const m = store.metaNow(E.mediaOf(c), 'video');
  return m?.w ? m : null;
};
/** Clips `ids` of edit `edit` as they show at `t` (or, not showing then,
    a moment into themselves): each one's box in its own frame (not as its
    group places it), where its middle rests before its offset (`spot`),
    and how its group places it then (`group`). */
export function restOf(edit, ids, t, player, store) {
  const F = E.frameOf(edit.ratio);
  const dims = dimsFor(player, store);
  const out = new Map();
  for (const id of ids) {
    const c = E.clipOf(edit, id);
    if (!c || c.kind === 'audio' || c.kind === 'group') continue;
    const at =
      t >= c.at && t < E.endOf(c)
        ? t
        : Math.min(E.endOf(c) - 1e-3, c.at + Math.min(c.dur / 2, 1));
    const shot = shotsAt(edit, at).find((x) => x.clip.id === id);
    if (!shot) continue;
    const box = boxOf(shot, F, { dims, measure: measure() });
    out.set(id, {
      box,
      spot: [box.cx - shot.pose.x, box.cy - shot.pose.y],
      group: shot.group || null,
    });
  }
  return out;
}
// Whether a group places its layers as they are (no move, size or turn).
const still = (gr) =>
  !gr ||
  (Math.abs(gr.x) < 0.01 &&
    Math.abs(gr.y) < 0.01 &&
    Math.abs(gr.s - 1) < 1e-4 &&
    Math.abs(gr.rot) < 0.01);
// Box `b` on the frame as it is in the frame of a group placed `gr`
// (boxInGroup undone).
const boxFromGroup = (b, gr) => {
  if (!gr) return b;
  const [cx, cy] = fromGroup(gr, b.cx, b.cy);
  return {
    cx,
    cy,
    w: b.w / (gr.s || 1e-6),
    h: b.h / (gr.s || 1e-6),
    rot: (b.rot || 0) - gr.rot,
  };
};
/** Clips `ids` of edit `edit` as they're drawn at `t` (or, not showing
    then, a moment into themselves): each one's box on the frame, in its
    groups (a group's around its layers). */
export function boxesOf(edit, ids, t, player, store) {
  const F = E.frameOf(edit.ratio);
  const opts = { dims: dimsFor(player, store), measure: measure() };
  const out = new Map();
  for (const id of ids) {
    const c = E.clipOf(edit, id);
    if (!c || c.kind === 'audio') continue;
    const at =
      t >= c.at && t < E.endOf(c)
        ? t
        : Math.min(E.endOf(c) - 1e-3, c.at + Math.min(c.dur / 2, 1));
    const shots = shotsAt(edit, at);
    const s = c.kind === 'group' ? null : shots.find((x) => x.clip.id === id);
    const b =
      c.kind === 'group'
        ? groupBox(shots, c, F, opts)
        : s && shotBox(s, F, opts);
    if (b) out.set(id, b);
  }
  return out;
}

export default function Stage({
  edit,
  player,
  sel,
  ops,
  clock,
  playing,
  rate = 1,
  store,
  tick,
  loop,
  setLoop,
  cues = [],
  pen,
  nameOf,
  clipMenu,
  over,
  view = false,
  marks,
  autoKey,
  pathPen,
  saveFrame,
  framing = false,
  lifting = null,
  solo = 0,
  setLoud = null,
  fullRef = null,
  peek = null,
}) {
  const { openMenu } = useUI();
  const wrap = useRef(null);
  const canvas = useRef(null);
  const screen = useRef(null);
  const gpu = useTimelineEnabled();
  const mid = useRef(null);
  // Shown full screen.
  const [full, setFull] = useState(false);
  // In View: whether the press under way began on the frame itself, not
  // on the comments' layer (placing a pin, drawing a mark).
  const onFrame = useRef(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [guides, setGuides] = useState(null);
  const [stroke, setStroke] = useState(null);
  const t = useSyncExternalStore(clock.sub, clock.get);
  const F = E.frameOf(edit.ratio);
  // The frame, as large as fits (full screen, edge to edge).
  const gap = full ? 0 : GAP;
  const k = size.w
    ? Math.min((size.w - gap * 2) / F.w, (size.h - gap * 2) / F.h)
    : 0;
  const bw = Math.max(1, Math.round(F.w * k)),
    bh = Math.max(1, Math.round(F.h * k));

  useLayoutEffect(() => {
    const el = wrap.current;
    const ro = new ResizeObserver(() =>
      setSize({ w: el.clientWidth, h: el.clientHeight }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Drawn sharp: the screen's pixels, no more than the frame's own (full
  // screen, as many as the screen has up to the playback limit).
  useLayoutEffect(() => {
    const cv = canvas.current;
    if (!cv || !k) return;
    const px = drawSize(
      F,
      bw,
      window.devicePixelRatio || 1,
      full,
      !!screen.current,
    );
    if (cv.width !== px.w || cv.height !== px.h) {
      cv.width = px.w;
      cv.height = px.h;
    }
    player.attach(cv, screen.current);
  }, [bw, bh, F.w, F.h, player, k, full, gpu]);
  useEffect(() => () => player.attach(null), [player]);

  // Full screen: whether it's this stage, and drawn as the export is then.
  useEffect(
    () => onFull(() => setFull(!!mid.current && fullNow() === mid.current)),
    [],
  );
  useEffect(() => {
    player.bare = full;
    if (!player.playing) player.draw();
  }, [full, player]);
  const toggleFull = () => (full ? leaveFull() : enterFull(mid.current));
  // Its controls while the pointer moves, gone (with the pointer) once
  // it's been still a while as it plays (data-still: set here, not by
  // React, so the moves draw nothing).
  const stillFor = useRef(0);
  const wake = () => {
    const el = mid.current;
    if (!el || !full) return;
    delete el.dataset.still;
    clearTimeout(stillFor.current);
    stillFor.current = setTimeout(() => {
      if (player.playing && !el.querySelector('.ve-fullbar:hover'))
        el.dataset.still = '';
    }, STILL_MS);
  };
  useEffect(() => {
    if (full) wake();
    else if (mid.current) delete mid.current.dataset.still;
    return () => clearTimeout(stillFor.current);
  }, [full, playing]);

  // The clip picked, where it is now.
  const one = sel.length === 1 ? E.clipOf(edit, sel[0]) : null;
  const line = one?.kind === 'shape' && LINE_SHAPES.includes(one.shape);
  // The clip picked, while it's still coming in at the playhead (a pop, a
  // draw on, B-roll fading in): shown as it will be once in, so what was
  // just added is seen. (Not a matte: it isn't drawn, trackMattes.js.)
  const inT =
    one && one.kind !== 'group'
      ? inEnd(one, one.kind === 'text' ? [...String(one.text || '')].length : 1)
      : 0;
  const ghost =
    !playing &&
    one &&
    inT > 0 &&
    (one.kind === 'text' ||
      one.kind === 'image' ||
      one.kind === 'video' ||
      (one.kind === 'shape' && !LENS_SHAPES.includes(one.shape))) &&
    t >= one.at - 1e-3 &&
    t < one.at + inT &&
    !E.trackOf(edit, one.track)?.hide &&
    !matteFor(edit, one.id)
      ? one
      : null;
  const dims = dimsFor(player, store);
  const opts = { dims, measure: measure() };
  const shots = useMemo(() => shotsAt(edit, t), [edit, t]);
  // Its box (as it shows once in, while it's coming in); a group's, around
  // its layers showing.
  const shot =
    one && one.kind !== 'audio' && one.kind !== 'group'
      ? (ghost
          ? shotsAt(edit, Math.min(one.at + inT + 1e-3, E.endOf(one) - 1e-3))
          : shots
        ).find((s) => s.clip.id === one.id)
      : null;
  const box =
    one?.kind === 'group'
      ? groupBox(shots, one, F, opts)
      : shot
        ? shotBox(shot, F, opts)
        : null;
  // Several picked: each one's box as it shows now (none when it doesn't),
  // and the box around those that can move, sized and turned as one.
  const boxes =
    sel.length > 1
      ? sel.map((id) => {
          const c = E.clipOf(edit, id);
          const s =
            c && c.kind !== 'group' && shots.find((x) => x.clip.id === id);
          return [
            c,
            c?.kind === 'group'
              ? groupBox(shots, c, F, opts)
              : s
                ? shotBox(s, F, opts)
                : null,
          ];
        })
      : [];
  const many = boxAround(
    boxes
      .filter(([c]) => c && !E.trackOf(edit, c.track)?.lock)
      .map(([, b]) => b),
  );
  // Whether frame point (x, y) is on box `b` of shot `s` (null: a group's),
  // as it's seen tilted in 3D (tilt.js): the point taken back through
  // its tilt first.
  const onBox = (b, x, y, s) => {
    if (!b) return false;
    const P = s
      ? null
      : one?.kind === 'group'
        ? poseAt(one, Math.min(Math.max(t, one.at), E.endOf(one) - 1e-4), F)
        : null;
    const H = s
      ? shotTilt(s, F, [b.cx, b.cy])
      : P
        ? shotTilt({ pose: P }, F, [b.cx, b.cy])
        : null;
    const back = H && inv3(H);
    const q = back && mapPoint(back, x, y);
    return inBox(b, ...(q || [x, y]));
  };
  // The picked clip's tilt, for its outline.
  const tiltOf =
    one?.kind === 'group'
      ? poseAt(one, Math.min(Math.max(t, one.at), E.endOf(one) - 1e-4), F)
      : shot?.pose;
  // Tilted, its handles sit where its corners are seen (as its outline is
  // turned, tiltCss) and are dragged on it as it's seen.
  const seenH =
    box && isTilted(tiltOf)
      ? shotTilt({ pose: tiltOf }, F, [box.cx, box.cy])
      : null;
  // Handle `h` on box `b` (frame pixels, turned as it is; the turn handle
  // `up` frame pixels above it), where it's seen.
  const handleAt = (b, h, up) => {
    const [sx, sy] = AT_H[h];
    const u = (sx * b.w) / 2,
      v = (sy * b.h) / 2 - (h === 'rot' ? up : 0);
    const a = ((b.rot || 0) * Math.PI) / 180;
    return mapPoint(
      seenH,
      b.cx + u * Math.cos(a) - v * Math.sin(a),
      b.cy + u * Math.sin(a) + v * Math.cos(a),
    );
  };
  // Tilted with a depth of field: where it's sharp, seen on the frame (a
  // target to drag), with its tilt and middle.
  const focus = (() => {
    if (!one || playing || !(one.dof > 0) || !isTilted(tiltOf)) return null;
    const s = one.kind === 'group' ? { clip: one, pose: tiltOf } : shot;
    const mid =
      one.kind === 'group'
        ? [
            F.w / 2 + (one.px || 0) + tiltOf.x,
            F.h / 2 + (one.py || 0) + tiltOf.y,
          ]
        : box && [box.cx, box.cy];
    const H = s && mid && shotTilt(s, F, mid);
    const at = H && mapPoint(H, ...(focusAt(s, mid) || mid));
    return at ? { s, mid, H, at } : null;
  })();
  // A layer of a group is picked as its outermost group, as Figma picks:
  // with something in a group picked (a group entered), as what it is in
  // that group (itself, or the group in it that it's in).
  const target = (c) => {
    if (!c) return c;
    const chain = [c, ...E.groupsOf(edit, c)];
    const entered = one ? E.groupsOf(edit, one) : [];
    const k = chain.findIndex((x) => entered.some((g) => g.id === x.id));
    return k > 0 ? chain[k - 1] : chain.at(-1);
  };
  // What's a matte now (trackMattes.js) isn't drawn, so isn't pressed on
  // the frame (but for the one picked, where it is).
  const plan = useMemo(() => planOf(edit, shots), [edit, shots]);
  const isMatte = !!one && !!matteFor(edit, one.id);
  // The motion path of the clip picked (paths.js): where its middle rests
  // before its offset, and how its group places it.
  const pathOf = useMemo(() => {
    if (
      !one ||
      one.kind === 'audio' ||
      !(one.keys?.x?.length || one.keys?.y?.length || pathPen)
    )
      return null;
    if (one.kind === 'group')
      return {
        anchor: [F.w / 2 + (one.px || 0), F.h / 2 + (one.py || 0)],
        gr: null,
      };
    const r = restOf(edit, [one.id], t, player, store).get(one.id);
    return r ? { anchor: r.spot, gr: r.group } : null;
  }, [one, edit, t, pathPen, tick]);
  // The caption showing, its box, and whether captions are picked.
  const cap = C.capOf(edit);
  const cue = cap?.on ? C.cueAt(cues, t) : null;
  const capBox = cue ? C.cueBox(measure(), cue, C.styleAt(cap, t), F) : null;
  const capOn =
    sel.length === 1 && (sel[0] === 'cap' || sel[0].startsWith('cap:'));

  // What's under a point on the frame: the clip drawn on top there.
  const pick = (fx, fy) => {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      if (s.pose.op < 0.05 || plan?.hide.has(s)) continue;
      if (E.trackOf(edit, s.clip.track)?.lock) continue;
      const b = shotBox(s, F, opts);
      if (onBox(b, fx, fy, s)) return E.clipOf(edit, s.clip.id) || s.clip;
    }
    return null;
  };
  const toFrame = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [
      ((e.clientX - r.left) / r.width) * F.w,
      ((e.clientY - r.top) / r.height) * F.h,
    ];
  };

  // The pen: a stroke follows the pointer, and goes in the drawing when
  // it's let go.
  const draw = (e) => {
    e.preventDefault();
    if (playing) player.pause();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const pts = [toFrame(e)];
    setStroke(pts.slice());
    const move = (ev) => {
      const q = toFrame(ev);
      const last = pts.at(-1);
      // A point every few frame pixels, enough for a smooth line.
      if (
        Math.hypot(q[0] - last[0], q[1] - last[1]) < 3 / Math.max(k, 0.2) ||
        pts.length >= E.PEN_PTS
      )
        return;
      pts.push(q);
      setStroke(pts.slice());
    };
    // (Let go outside the window, the stroke ends there: follow.js.)
    follow(el, move, () => {
      setStroke(null);
      if (pts.length > 1)
        ops.penStroke(
          pts.map(([x, y]) => [
            Math.round(x * 10) / 10,
            Math.round(y * 10) / 10,
          ]),
        );
    });
  };

  // The path pen: a line drawn is where the clip picked goes, from the
  // playhead to its end (VideoEditor.jsx drawPath). Begun on the clip, it
  // starts where the clip is.
  const drawPath = (e) => {
    e.preventDefault();
    if (playing) player.pause();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const pts = [toFrame(e)];
    const onIt = onBox(box, pts[0][0], pts[0][1], shot);
    setStroke(pts.slice());
    const move = (ev) => {
      const q = toFrame(ev);
      const last = pts.at(-1);
      if (
        Math.hypot(q[0] - last[0], q[1] - last[1]) < 3 / Math.max(k, 0.2) ||
        pts.length >= E.PEN_PTS
      )
        return;
      pts.push(q);
      setStroke(pts.slice());
    };
    follow(el, move, () => {
      setStroke(null);
      if (pts.length < 2 || !pathOf || !one) return;
      const { anchor, gr } = pathOf;
      let offs = pts.map(([x, y]) => {
        const [X, Y] = gr ? fromGroup(gr, x, y) : [x, y];
        return [X - anchor[0], Y - anchor[1]];
      });
      if (onIt) {
        const lt = Math.max(0, Math.min(one.dur, t - one.at));
        const dx = valueAt(one, 'x', lt) - offs[0][0],
          dy = valueAt(one, 'y', lt) - offs[0][1];
        offs = offs.map(([x, y]) => [x + dx, y + dy]);
      }
      ops.drawPath(one.id, offs, 6 / Math.max(k, 0.2));
    });
  };

  // A camera's box being set on the clip picked (LiftCamera.jsx).
  const liftOn =
    lifting?.box && one?.id === lifting.id && shot ? lifting : null;
  const onDown = (e) => {
    if (e.button !== 0 || !k) return;
    leaveField();
    // (The box takes its own presses, and nothing else is picked meanwhile.)
    if (lifting?.box) return;
    if (pen && !e.target.closest('.ve-penbar')) {
      if (e.target.closest('.ve-frame')) draw(e);
      return;
    }
    if (pathPen && one && !e.target.closest('.ve-penbar')) {
      if (e.target.closest('.ve-frame')) drawPath(e);
      return;
    }
    const handle = e.target.closest('[data-h]')?.dataset.h;
    let [fx, fy] = toFrame(e);
    // The caption, over everything: picked, and dragged up or down.
    if (!handle && capBox && inBox(capBox, fx, fy)) {
      ops.select(['cap:' + cue.id]);
      if (playing) return;
      e.preventDefault();
      const el = e.currentTarget;
      el.setPointerCapture(e.pointerId);
      // (Its place for this stretch of time, when it has one.)
      const place = C.placeAt(cap, t);
      const i = place ? cap.places.indexOf(place) : -1;
      const y0 = (place ? place.y : C.styleOf(cap).y) || 0;
      const merge = 'stage-cap-' + Date.now();
      const move = (ev) => {
        const [, my] = toFrame(ev);
        if (Math.abs(my - fy) * k < 3) return;
        const y = Math.round(y0 + my - fy);
        ops.capSet(
          (c) => (i >= 0 ? C.setPlace(c, i, { y }) : C.withStyle(c, { y })),
          { merge },
        );
      };
      follow(el, move, () => {});
      return;
    }
    // Several picked: their box's corners size them and its handle turns
    // them; pressed anywhere in it (but ⇧), they move.
    if (many && (handle || (!e.shiftKey && inBox(many, fx, fy)))) {
      if (!playing) (handle ? sizeMany : moveMany)(e, fx, fy, handle);
      return;
    }
    // A group picked is pressed anywhere in its box (between its layers
    // too), and a matte picked where it is (it isn't drawn).
    let c =
      handle ||
      (one?.kind === 'group' && onBox(box, fx, fy) && !e.shiftKey) ||
      (isMatte && onBox(box, fx, fy, shot) && !e.shiftKey)
        ? one
        : pick(fx, fy);
    if (!c) {
      if (
        (e.target === wrap.current || e.target === canvas.current) &&
        !e.shiftKey
      )
        ops.select([]);
      return;
    }
    // (⌘: the layer itself, however deep in groups, as Figma's.)
    if (!handle && c !== one && !(e.metaKey || e.ctrlKey)) c = target(c);
    // ⇧: picked along with what's picked, or let go of.
    if (!handle && e.shiftKey) {
      const clips = sel.filter((id) => E.clipOf(edit, id));
      ops.select(
        clips.includes(c.id)
          ? clips.filter((id) => id !== c.id)
          : [...clips, c.id],
      );
      return;
    }
    // Several picked, one of them pressed: they move together.
    if (!handle && sel.length > 1 && sel.includes(c.id)) {
      if (!playing) moveMany(e, fx, fy);
      return;
    }
    if (!handle && !(sel.length === 1 && sel[0] === c.id)) ops.select([c.id]);
    if (playing) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    // A group: its box around its layers. A layer in a group that's moved,
    // sized or turned: dragged in the group's own frame.
    const isG = c.kind === 'group';
    // (By a handle, as it's shown: once in, while it's still coming in.)
    const s0 = isG
      ? {
          clip: c,
          pose: poseAt(c, Math.max(c.at, Math.min(t, E.endOf(c) - 1e-4)), F),
        }
      : (handle && shot?.clip.id === c.id && shot) ||
        shotsAt(edit, t).find((s) => s.clip.id === c.id);
    if (!s0) return;
    // (A group in a group: in the frame of the group it's in.)
    const up = isG && c.grp ? placeOf(edit, c.grp, t) : null;
    const gr = isG
      ? still(up)
        ? null
        : up
      : !still(s0.group)
        ? s0.group
        : null;
    const gb = isG ? groupBox(shotsAt(edit, t), c, F, opts) : null;
    const b0 = isG ? gb && boxFromGroup(gb, gr) : boxOf(s0, F, opts);
    if (!b0) return;
    // The depth of field's focus, dragged: where it's sharp, taken back
    // through the tilt onto the clip, its own pixels from its middle.
    if (handle === 'focus' && focus) {
      const undo = inv3(focus.H);
      const untwist = ([u, v], rot, s) => {
        const a = (-(rot || 0) * Math.PI) / 180;
        return [
          (u * Math.cos(a) - v * Math.sin(a)) / (s || 1),
          (u * Math.sin(a) + v * Math.cos(a)) / (s || 1),
        ];
      };
      const merge = 'stage-focus-' + Date.now();
      follow(
        el,
        (ev) => {
          const q = undo && mapPoint(undo, ...toFrame(ev));
          if (!q) return;
          let o = [q[0] - focus.mid[0], q[1] - focus.mid[1]];
          if (focus.s.group) o = untwist(o, focus.s.group.rot, focus.s.group.s);
          o = untwist(o, focus.s.pose.rot, focus.s.pose.s);
          ops.setProps(
            c.id,
            { focx: Math.round(o[0]), focy: Math.round(o[1]) },
            { merge },
          );
        },
        () => {},
      );
      return;
    }
    // A tilted clip's handle: the pointer taken back through its tilt
    // onto it, flat.
    const back = handle && seenH && inv3(seenH);
    const local = (x, y) => {
      const q = (back && mapPoint(back, x, y)) || [x, y];
      return gr ? fromGroup(gr, q[0], q[1]) : q;
    };
    [fx, fy] = local(fx, fy);
    const lt = t - c.at;
    const start = {
      x: valueAt(c, 'x', lt),
      y: valueAt(c, 'y', lt),
      scale: valueAt(c, 'scale', lt),
      rot: valueAt(c, 'rot', lt),
    };
    // The part of the box that's the clip's own offset (not its motion's).
    const off = { x: b0.cx - s0.pose.x, y: b0.cy - s0.pose.y };
    // Tilted, sized so what stays is seen where it was (not in a group
    // that's moved, sized or turned).
    const tiltH = handle && !gr ? seenH : null;
    let moved = false;
    const merge = 'stage-' + (handle || 'move') + '-' + Date.now();
    const move = (ev) => {
      const [mx, my] = local(...toFrame(ev));
      if (!moved && Math.hypot(mx - fx, my - fy) * k < 3) return;
      moved = true;
      if (!handle) {
        let nx = start.x + (mx - fx),
          ny = start.y + (my - fy);
        // (Not in a group that's moved, sized or turned.)
        const tol = gr ? -1 : SNAP_PX / k;
        const g = {};
        // The box's middle on the frame's middle lines.
        const cx = off.x + (s0.pose.x - start.x) + nx,
          cy = off.y + (s0.pose.y - start.y) + ny;
        if (!ev.metaKey && Math.abs(cx - F.w / 2) < tol) {
          nx += F.w / 2 - cx;
          g.v = true;
        }
        if (!ev.metaKey && Math.abs(cy - F.h / 2) < tol) {
          ny += F.h / 2 - cy;
          g.h = true;
        }
        setGuides(g.v || g.h ? g : null);
        ops.setProps(c.id, { x: Math.round(nx), y: Math.round(ny) }, { merge });
      } else if (handle === 'rot') {
        const a0 = Math.atan2(fy - b0.cy, fx - b0.cx),
          a1 = Math.atan2(my - b0.cy, mx - b0.cx);
        let rot = start.rot + ((a1 - a0) * 180) / Math.PI;
        if (ev.shiftKey) rot = Math.round(rot / 15) * 15;
        ops.setProps(c.id, { rot: Math.round(rot * 10) / 10 }, { merge });
      } else if (handle === 'p0' || handle === 'p1') {
        // A line's end where the pointer is, the other end staying.
        const a = (b0.rot * Math.PI) / 180;
        const hw = b0.w / 2;
        const ends = [
          [b0.cx - Math.cos(a) * hw, b0.cy - Math.sin(a) * hw],
          [b0.cx + Math.cos(a) * hw, b0.cy + Math.sin(a) * hw],
        ];
        const keep = ends[handle === 'p0' ? 1 : 0];
        let ang =
          handle === 'p1'
            ? Math.atan2(my - keep[1], mx - keep[0])
            : Math.atan2(keep[1] - my, keep[0] - mx);
        if (ev.shiftKey)
          ang = (Math.round((ang * 180) / Math.PI / 15) * 15 * Math.PI) / 180;
        const len = Math.max(20, Math.hypot(mx - keep[0], my - keep[1]));
        const dir = handle === 'p1' ? 1 : -1;
        const mid = [
          keep[0] + (dir * Math.cos(ang) * len) / 2,
          keep[1] + (dir * Math.sin(ang) * len) / 2,
        ];
        ops.setProps(
          c.id,
          {
            x: Math.round(start.x + mid[0] - b0.cx),
            y: Math.round(start.y + mid[1] - b0.cy),
            rot: Math.round(((ang * 180) / Math.PI) * 10) / 10,
            w: Math.round(len / (s0.pose.s || 1)),
          },
          { merge },
        );
      } else if (c.kind === 'shape') {
        // A side or corner where the pointer is, the opposite one staying
        // (⇧ keeps its shape; ⌥ sizes it about its middle).
        const s = s0.pose.s || 1;
        ops.setProps(
          c.id,
          sized({
            box: b0,
            h: handle,
            from: [fx, fy],
            to: [mx, my],
            mid: ev.altKey,
            keep: ev.shiftKey,
            start,
            s,
            tilt: tiltH,
          }),
          { merge },
        );
      } else {
        // A corner where the pointer is, the opposite one staying (⌥: its
        // middle); one size, so its shape is kept. A group grows about its
        // own point.
        const pivot = isG
          ? [
              F.w / 2 + (c.px || 0) + s0.pose.x,
              F.h / 2 + (c.py || 0) + s0.pose.y,
            ]
          : [b0.cx, b0.cy];
        const p = scaled({
          box: b0,
          h: handle,
          from: [fx, fy],
          to: [mx, my],
          mid: ev.altKey,
          start,
          pivot,
          tilt: tiltH,
        });
        // (Its place left alone when it doesn't move, keyframes and all.)
        ops.setProps(
          c.id,
          Math.abs(p.x - start.x) < 0.05 && Math.abs(p.y - start.y) < 0.05
            ? { scale: p.scale }
            : p,
          { merge },
        );
      }
    };
    // (Let go outside the window, it stops following: follow.js.)
    follow(el, move, () => setGuides(null));
  };

  // Several picked: each moved as far as the pointer (in its own frame,
  // when its group moves, sizes or turns it), one undo step.
  const moveMany = (e, fx, fy) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const rest = restOf(edit, sel, t, player, store);
    const from = sel
      .map((id) => E.clipOf(edit, id))
      .filter((c) => c && c.kind !== 'audio' && !E.trackOf(edit, c.track)?.lock)
      .map((c) => {
        const lt = Math.max(0, Math.min(c.dur, t - c.at));
        // (A group: in the frame of the group it's in, when it is.)
        return {
          id: c.id,
          x: valueAt(c, 'x', lt),
          y: valueAt(c, 'y', lt),
          gr:
            c.kind === 'group'
              ? c.grp
                ? placeOf(edit, c.grp, t)
                : null
              : rest.get(c.id)?.group,
        };
      });
    let moved = false;
    const merge = 'stage-many-' + Date.now();
    follow(
      el,
      (ev) => {
        const [mx, my] = toFrame(ev);
        if (!moved && Math.hypot(mx - fx, my - fy) * k < 3) return;
        moved = true;
        ops.setPropsMany(
          from.map((f) => {
            let dx = mx - fx,
              dy = my - fy;
            if (f.gr && !still(f.gr)) {
              const [ax, ay] = fromGroup(f.gr, fx, fy),
                [bx, by] = fromGroup(f.gr, mx, my);
              [dx, dy] = [bx - ax, by - ay];
            }
            return [f.id, { x: Math.round(f.x + dx), y: Math.round(f.y + dy) }];
          }),
          { merge },
        );
      },
      () => {},
    );
  };

  // Several picked, by their box's corner (`handle`) or its turn handle:
  // each sized about the box's opposite corner (⌥: its middle) or turned
  // about its middle (in its own frame, when its group moves, sizes or
  // turns it), one undo step.
  const sizeMany = (e, fx, fy, handle) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const b0 = many;
    const rest = restOf(edit, sel, t, player, store);
    const list = sel
      .map((id) => E.clipOf(edit, id))
      .filter((c) => c && c.kind !== 'audio' && !E.trackOf(edit, c.track)?.lock)
      .map((c) => {
        const lt = Math.max(0, Math.min(c.dur, t - c.at));
        const x = valueAt(c, 'x', lt),
          y = valueAt(c, 'y', lt);
        const r = c.kind === 'group' ? null : rest.get(c.id);
        if (c.kind !== 'group' && !r) return null;
        const up =
          c.kind === 'group' && c.grp ? placeOf(edit, c.grp, t) : r?.group;
        const gr = up && !still(up) ? up : null;
        // Where its middle rests before its offset (a group's: its own).
        const spot = r
          ? r.spot
          : [F.w / 2 + (c.px || 0), F.h / 2 + (c.py || 0)];
        return {
          id: c.id,
          x,
          y,
          scale: valueAt(c, 'scale', lt),
          rot: valueAt(c, 'rot', lt),
          mid: [spot[0] + x, spot[1] + y],
          at: gr ? fromGroup(gr, b0.cx, b0.cy) : [b0.cx, b0.cy],
          gr,
        };
      })
      .filter(Boolean);
    let moved = false;
    const merge = 'stage-many-' + handle + '-' + Date.now();
    follow(
      el,
      (ev) => {
        const [mx, my] = toFrame(ev);
        if (!moved && Math.hypot(mx - fx, my - fy) * k < 3) return;
        moved = true;
        if (handle === 'rot') {
          let deg =
            ((Math.atan2(my - b0.cy, mx - b0.cx) -
              Math.atan2(fy - b0.cy, fx - b0.cx)) *
              180) /
            Math.PI;
          if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
          ops.setPropsMany(turnedAbout(list, deg), { merge });
        } else {
          const f = scaleFor(b0, handle, [fx, fy], [mx, my], ev.altKey);
          const keep = anchorOf(b0, handle, ev.altKey);
          for (const c of list) c.at = c.gr ? fromGroup(c.gr, ...keep) : keep;
          ops.setPropsMany(sizedAbout(list, f), { merge });
        }
      },
      () => {},
    );
  };

  // The menu of the clip right-clicked: the one picked when it's under the
  // pointer, else the one drawn on top there.
  const onMenu = (e) => {
    if (pen || !k || !clipMenu) return;
    const [fx, fy] = toFrame(e);
    const c = one && onBox(box, fx, fy, shot) ? one : target(pick(fx, fy));
    if (!c) return;
    e.preventDefault();
    clipMenu(c.id, { x: e.clientX, y: e.clientY });
  };

  // An insert dropped on the frame: a graphic, shape or words where it's
  // dropped, the rest at the playhead.
  const onDropFrame = (e) => {
    const trans = e.dataTransfer.getData('application/x-fil-trans');
    if (trans) {
      e.preventDefault();
      return ops.transitionAt(trans);
    }
    let item = null;
    try {
      item = JSON.parse(e.dataTransfer.getData('application/x-fil-clip'));
    } catch {
      return;
    }
    if (!item) return;
    e.preventDefault();
    const r = canvas.current?.getBoundingClientRect();
    const inside =
      r &&
      e.clientX >= r.left &&
      e.clientX <= r.right &&
      e.clientY >= r.top &&
      e.clientY <= r.bottom;
    const placed =
      inside &&
      (item.kind === 'shape' ||
        item.kind === 'text' ||
        (item.ov && item.kind === 'image' && item.set?.fit === 'contain'));
    if (!placed) return ops.insert(item);
    const [fx, fy] = toFrame(e);
    // Words go about where they're dropped (from the middle, not their spot).
    if (item.kind === 'text') item.set = { ...item.set, pos: 'c' };
    ops.insert(item, { x: fx - F.w / 2, y: fy - F.h / 2 });
  };

  // Files still on their way, for the clips in view.
  const [coming, setComing] = useState(0);
  useEffect(() => store.hearProgress(() => setComing((n) => n + 1)), [store]);
  const loading = useMemo(() => {
    const ids = new Set(
      shots.filter((s) => s.clip.asset).map((s) => E.mediaOf(s.clip)),
    );
    let n = 0,
      got = 0,
      scenes = 0,
      streaming = 0;
    for (const id of ids) {
      const st = store.status(id);
      if (!st || st.state === 'loading') {
        n++;
        got += st?.got || 0;
        // An HTML scene being drawn rather than a file downloading.
        if (E.isSceneId(id)) scenes++;
        // One that plays as it comes (media.js playable).
        if (store.playable?.(id)) streaming++;
      }
    }
    return n
      ? {
          n,
          pct: Math.round((got / n) * 100),
          scenes: scenes === n,
          streaming: streaming === n,
        }
      : null;
  }, [shots, store, tick, coming]);
  // What couldn't be had: { n, scenes, stale, why } (media.js failures).
  const failed = useMemo(
    () => store.failures(edit.clips.filter((c) => c.asset).map(E.mediaOf)),
    [edit, store, tick],
  );

  const len = E.lengthOf(edit);
  const fps = edit.fps || 30;
  const ratio = E.RATIOS.find((r) => r[0] === edit.ratio);
  // F, ⌘K: full screen or back (none while there's nothing to play).
  if (fullRef) fullRef.current = len > 0 && canFull() ? toggleFull : null;
  // Its chapters, in View and full screen: the bar's parts, and the one
  // playing.
  const chapters = useMemo(
    () => (view || full ? CH.chaptersOf(edit) : []),
    [view, full, edit],
  );
  const chapter = chapters.length ? CH.chapterAt(chapters, t) : null;
  return (
    <div
      className={'ve-mid' + (full ? ' is-full' : '')}
      ref={mid}
      onPointerMove={full ? wake : undefined}
    >
      <div
        className={
          'dz-stage ve-stage' + (pen || (pathPen && one) ? ' is-pen' : '')
        }
        ref={wrap}
        {...(full
          ? // Full screen, it's only played: a click plays or pauses.
            {
              onClick: (e) =>
                !e.target.closest('button') && len && player.toggle(),
            }
          : view
            ? // A click on the frame plays or pauses; not one that placed a
              // comment's pin or drew on it, judged where it began (once the
              // pin is down the layer lets the pointer through, so the click
              // ends on the frame).
              {
                onPointerDownCapture: (e) =>
                  (onFrame.current =
                    !!e.target.closest('.ve-frame') &&
                    !e.target.closest('.lv-ic-layer')),
                onClick: (e) => {
                  const began = onFrame.current;
                  onFrame.current = false;
                  if (
                    began &&
                    e.target.closest('.ve-frame') &&
                    !e.target.closest('.lv-ic-layer') &&
                    len
                  )
                    player.toggle();
                },
              }
            : {
                onPointerDown: onDown,
                onContextMenu: onMenu,
                onDoubleClick: (e) => {
                  if (pen || pathPen || e.target.closest('.ve-path')) return;
                  // In a group: what's in it under the pointer (its layer, or
                  // the group in it that's in), a level at a time.
                  if (one?.kind === 'group') {
                    const c = pick(...toFrame(e));
                    const chain = c ? [c, ...E.groupsOf(edit, c)] : [];
                    const i = chain.findIndex((x) => x.id === one.id);
                    if (i > 0) ops.select([chain[i - 1].id]);
                    return;
                  }
                  if ((one?.kind === 'text' && box) || capOn) ops.focusText();
                },
                onDragOver: (e) => {
                  if (
                    !e.dataTransfer.types.includes('application/x-fil-clip') &&
                    !e.dataTransfer.types.includes('application/x-fil-trans')
                  )
                    return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'copy';
                },
                onDrop: onDropFrame,
              })}
      >
        <div
          className={'ve-frame' + (autoKey ? ' is-autokey' : '')}
          style={{ width: bw, height: bh }}
        >
          <canvas ref={canvas} style={{ width: bw, height: bh }} />
          {gpu && (
            <canvas
              ref={screen}
              className="ve-video-plane"
              hidden
              style={{ backgroundColor: edit.bg || '#000' }}
            />
          )}
          {/* A clip slipping or a cut rolling: the frames it'll have (SlipPeek.jsx). */}
          {peek && <SlipPeek peek={peek} store={store} fps={fps} />}
          {ghost && (
            <Ghost
              clip={ghost}
              edit={edit}
              t={t}
              at={ghost.at + inT + 1e-3}
              store={store}
              player={player}
              tick={tick}
              w={bw}
              h={bh}
            />
          )}
          {!playing &&
            !pen &&
            boxes.map(
              ([c, b]) =>
                b && (
                  <i
                    key={c.id}
                    className="ve-sel is-many"
                    style={{
                      left: b.cx * k,
                      top: b.cy * k,
                      width: Math.max(2, b.w * k),
                      height: Math.max(2, b.h * k),
                      transform: `translate(-50%, -50%) rotate(${b.rot || 0}deg)`,
                    }}
                  />
                ),
            )}
          {many && !playing && !pen && (
            <div
              className="ve-sel is-box"
              style={{
                left: many.cx * k,
                top: many.cy * k,
                width: Math.max(2, many.w * k),
                height: Math.max(2, many.h * k),
                transform: `translate(-50%, -50%) rotate(${many.rot}deg)`,
              }}
            >
              {CORNER_H.map((h) => (
                <i key={h} className={'ve-h ' + h} data-h={h} />
              ))}
              <i
                className="ve-h rot"
                data-h="rot"
                data-tip="Turn (⇧ in steps of 15°)"
              />
            </div>
          )}
          {box && !playing && !pen && !liftOn && !peek && (
            <div
              className={'ve-sel k-' + one.kind + (line ? ' is-line' : '')}
              style={{
                left: box.cx * k,
                top: box.cy * k,
                width: Math.max(2, box.w * k),
                height: Math.max(2, box.h * k),
                transform: `translate(-50%, -50%)${tiltCss(tiltOf, F, k, [box.cx, box.cy])} rotate(${box.rot || 0}deg)`,
              }}
            >
              {!seenH &&
                (line
                  ? ['p0', 'p1']
                  : one.kind === 'shape'
                    ? BOX_H
                    : CORNER_H
                ).map((h) => (
                  <i
                    key={h}
                    className={'ve-h ' + h}
                    data-h={h}
                    data-tip={
                      line ? 'Drag the end (⇧ in steps of 15°)' : undefined
                    }
                  />
                ))}
              {!seenH && !line && (
                <i
                  className="ve-h rot"
                  data-h="rot"
                  data-tip="Turn (⇧ in steps of 15°)"
                />
              )}
              {(one.kind === 'image' ||
                one.kind === 'video' ||
                one.kind === 'group') &&
                nameOf && (
                  <span className="ve-sel-tag">
                    <Icon
                      name={
                        one.kind === 'group'
                          ? 'group'
                          : one.html
                            ? 'wand'
                            : one.kind === 'image'
                              ? 'image'
                              : 'film'
                      }
                    />
                    <span>{nameOf(one)}</span>
                  </span>
                )}
            </div>
          )}
          {seenH && !playing && !pen && !peek && (
            <div className="ve-seen-h">
              {[
                ...(line
                  ? ['p0', 'p1']
                  : one.kind === 'shape'
                    ? BOX_H
                    : CORNER_H),
                ...(line ? [] : ['rot']),
              ].map((h) => {
                const q = handleAt(box, h, 22 / k);
                return (
                  q && (
                    <i
                      key={h}
                      className={'ve-h is-seen ' + h}
                      data-h={h}
                      data-tip={
                        h === 'rot' || line
                          ? line
                            ? 'Drag the end (⇧ in steps of 15°)'
                            : 'Turn (⇧ in steps of 15°)'
                          : undefined
                      }
                      style={{ left: q[0] * k, top: q[1] * k }}
                    />
                  )
                );
              })}
            </div>
          )}
          {focus && !pen && (
            <i
              className="ve-focus"
              data-h="focus"
              data-tip="Depth focus"
              style={{ left: focus.at[0] * k, top: focus.at[1] * k }}
            />
          )}
          {box && !playing && !pen && toRecord(one) && ops.record && (
            // A placeholder picked: its Record, under it (over it, near the
            // frame's foot).
            <button
              type="button"
              className="ve-rec-go"
              style={{
                left: box.cx * k,
                top:
                  (box.cy + box.h / 2) * k + 44 > bh
                    ? (box.cy - box.h / 2) * k - 10
                    : (box.cy + box.h / 2) * k + 10,
                transform: `translate(-50%, ${(box.cy + box.h / 2) * k + 44 > bh ? '-100%' : '0'})`,
              }}
              data-tip={
                one.rec === 'screen'
                  ? 'Pick a tab, window or screen and record into this clip'
                  : 'Pick a camera and record into this clip'
              }
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => ops.record(one.id)}
            >
              <i className="ve-rec-dot" />
              Record
            </button>
          )}
          {stroke && (
            <svg
              className="ve-stroke"
              width={bw}
              height={bh}
              viewBox={`0 0 ${F.w} ${F.h}`}
              aria-hidden="true"
            >
              <polyline
                points={stroke.map((q) => q.join(',')).join(' ')}
                style={{ stroke: pen?.stroke, strokeWidth: pen?.sw }}
              />
            </svg>
          )}
          {capOn && capBox && !playing && (
            <div
              className="ve-sel k-cap"
              style={{
                left: capBox.cx * k,
                top: capBox.cy * k,
                width: capBox.w * k,
                height: capBox.h * k,
                transform: 'translate(-50%, -50%)',
              }}
            />
          )}
          {pathOf &&
            !playing &&
            !pen &&
            (one.keys?.x?.length || one.keys?.y?.length) && (
              <PathEdit
                c={one}
                k={k}
                t={t}
                anchor={pathOf.anchor}
                gr={pathOf.gr}
                ops={ops}
                w={bw}
                h={bh}
              />
            )}
          {guides?.v && <i className="ve-guide v" />}
          {guides?.h && <i className="ve-guide h" />}
          {liftOn && !playing && (
            <LiftBox
              shot={shot}
              F={F}
              k={k}
              d={dims(one) || { w: (one.ar || 16 / 9) * 1000, h: 1000 }}
              lifting={liftOn}
              ops={ops}
            />
          )}
          {!pen && over?.(bw, bh, t, playing)}
        </div>
        {pen && (
          <div className="ve-penbar" role="toolbar" aria-label="Pen">
            <Icon name="pen-tool" />
            <span className="ve-penbar-l">Draw on the frame</span>
            <span className="ve-penbar-sep" />
            {PEN_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                className={'ve-pen-c' + (pen.stroke === col ? ' on' : '')}
                style={{ '--c': col }}
                aria-label={`Colour ${col}`}
                aria-pressed={pen.stroke === col}
                onClick={() => ops.setPen({ ...pen, stroke: col })}
              />
            ))}
            <span className="ve-penbar-sep" />
            {PEN_WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                className={'ve-pen-w' + (pen.sw === w ? ' on' : '')}
                aria-label={`${w} px`}
                aria-pressed={pen.sw === w}
                data-tip={['Thin', 'Medium', 'Thick'][PEN_WIDTHS.indexOf(w)]}
                onClick={() => ops.setPen({ ...pen, sw: w })}
              >
                <i style={{ height: Math.round(w / 3) + 1 }} />
              </button>
            ))}
            <span className="ve-penbar-sep" />
            <button
              type="button"
              className="btn btn-sm ve-pen-done"
              data-key="Esc"
              onClick={() => ops.setPen(null)}
            >
              Done
            </button>
          </div>
        )}
        {pathPen && one && (
          <div className="ve-penbar" role="toolbar" aria-label="Path pen">
            <Icon name="spline" />
            <span className="ve-penbar-l">
              Draw where{' '}
              {one.kind === 'text'
                ? 'the words go'
                : one.kind === 'group'
                  ? 'the group goes'
                  : 'it goes'}
              , from{' '}
              {E.timecode(
                Math.max(one.at, Math.min(t, E.endOf(one))),
                edit.fps || 30,
              )}{' '}
              to its end
            </span>
            <span className="ve-penbar-sep" />
            <button
              type="button"
              className="btn btn-sm ve-pen-done"
              data-key="Esc"
              onClick={() => ops.setPathPen(null)}
            >
              Cancel
            </button>
          </div>
        )}
        {!edit.clips.length && (
          <div className="ve-empty">
            <Icon name="clapper" />
            <b>
              {view ? 'Nothing in this video yet' : 'Your video starts here'}
            </b>
            <span>
              {view
                ? 'Choose Edit to add videos, pictures, sounds and words.'
                : 'Drag videos, pictures, sounds and words from the left onto the timeline, or select them on the canvas and choose Add to video editor.'}
            </span>
          </div>
        )}
        {(loading || failed) && (
          <span
            className={
              've-loading' + (failed && !loading && !failed.stale ? ' bad' : '')
            }
            onPointerDown={(e) => e.stopPropagation()}
          >
            {loading ? (
              <>
                <span className="spin" />
                {loading.scenes
                  ? 'Drawing'
                  : loading.streaming
                    ? 'Downloading'
                    : 'Loading'}{' '}
                {loading.n === 1
                  ? loading.scenes
                    ? 'a scene'
                    : 'a file'
                  : `${loading.n} ${loading.scenes ? 'scenes' : 'files'}`}
                {loading.pct > 0 && ` · ${loading.pct}%`}
              </>
            ) : failed.stale ? (
              <>
                <Icon name="rotate-cw" />
                Fil was updated: reload to draw{' '}
                {failed.n === 1 ? 'this scene' : 'these scenes'}
                <button
                  type="button"
                  className="ve-loading-act"
                  onClick={() => ops.reload()}
                >
                  Reload
                </button>
              </>
            ) : (
              <>
                <Icon name="warn" />
                {/* Which they are and why, each picked to go to its clip. */}
                <button
                  type="button"
                  className="ve-loading-what"
                  aria-haspopup="menu"
                  onClick={(e) =>
                    openMenu(
                      e.currentTarget,
                      failed.list.map(({ id, why }) => {
                        const c = edit.clips.find(
                          (x) => x.asset && E.mediaOf(x) === id,
                        );
                        const size = store.asset?.(id)?.size_bytes;
                        return {
                          v: id,
                          icon: c?.kind === 'image' ? 'image' : 'film',
                          label: `${(c && nameOf?.(c)) || c?.name || store.asset?.(id)?.name || 'A file'}${size > 0 ? ` · ${bytes(size)}` : ''}`,
                          sub: why,
                        };
                      }),
                      (id) => {
                        const c = edit.clips.find(
                          (x) => x.asset && E.mediaOf(x) === id,
                        );
                        if (!c) return;
                        ops.select([c.id]);
                        ops.seek(c.at);
                      },
                    )
                  }
                >
                  {failed.dark
                    ? failed.n === 1
                      ? 'A see-through video shows on black here'
                      : `${failed.n} see-through videos show on black here`
                    : failed.playing
                      ? failed.n === 1
                        ? 'A file can’t play here'
                        : `${failed.n} files can’t play here`
                      : failed.n === 1
                        ? failed.scenes
                          ? 'A scene couldn’t be drawn'
                          : 'A file couldn’t be loaded'
                        : `${failed.n} ${failed.scenes ? 'scenes couldn’t be drawn' : 'files couldn’t be loaded'}`}
                  <Icon name="chev-d" />
                </button>
                {!failed.playing && (
                  <button
                    type="button"
                    className="ve-loading-act"
                    onClick={() => store.retry()}
                  >
                    Try again
                  </button>
                )}
              </>
            )}
          </span>
        )}
      </div>
      {view && (
        <Scrub t={t} len={len} ops={ops} marks={marks} chapters={chapters} />
      )}
      <div className="ve-transport">
        <button
          type="button"
          className="icon-btn"
          aria-label="To the start"
          data-tip="To the start"
          data-key="Home"
          onClick={() => ops.seek(0)}
        >
          <Icon name="skip-back" />
        </button>
        <button
          type="button"
          className="ve-play"
          aria-label={playing ? 'Pause' : 'Play'}
          data-tip={playing ? 'Pause' : 'Play'}
          data-key="Space"
          disabled={!len}
          onClick={() => player.toggle()}
        >
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        {/* Shuttled (J, L): how fast, and which way. */}
        {playing && rate !== 1 && (
          <span
            className={'ve-rate' + (rate < 0 ? ' back' : '')}
            aria-live="polite"
          >
            <Icon name={rate < 0 ? 'chev-l' : 'chev-r'} />
            {Math.abs(rate)}×
          </span>
        )}
        <button
          type="button"
          className="icon-btn"
          aria-label="To the end"
          data-tip="To the end"
          data-key="End"
          onClick={() => ops.seek(len)}
        >
          <Icon name="skip-fwd" />
        </button>
        <span className="ve-time">
          <TimeField t={t} fps={fps} len={len} seek={ops.seek} />
          <span> / {E.timecode(len, fps)}</span>
        </span>
        {chapter && (
          <button
            type="button"
            className="ve-chap-btn"
            aria-label={`Chapter: ${CH.chapterName(chapter)}`}
            onClick={(e) =>
              openMenu(
                e.currentTarget,
                [
                  { h: 'Chapters' },
                  ...chapters.map((c) => ({
                    v: c.id,
                    label: CH.chapterName(c),
                    kbd: CH.youtubeTime(c.at),
                    on: c.id === chapter.id,
                  })),
                ],
                (id) => {
                  const c = chapters.find((x) => x.id === id);
                  if (c) ops.seek(c.at);
                },
              )
            }
          >
            <span className="ve-chap-dot" aria-hidden="true" />
            <span className="ve-chap-name">{CH.chapterName(chapter)}</span>
            <Icon name="chev-r" />
          </button>
        )}
        <button
          type="button"
          className={'icon-btn' + (loop ? ' on' : '')}
          aria-pressed={loop}
          aria-label="Loop"
          data-tip={loop ? 'Looping' : 'Loop'}
          data-key="⌘L"
          onClick={() => setLoop(!loop)}
        >
          <Icon name="loop" />
        </button>
        {saveFrame && (
          <button
            type="button"
            className="icon-btn"
            aria-label="Save frame as picture"
            data-tip="Save frame as picture"
            disabled={framing || !len}
            onClick={saveFrame}
          >
            {framing ? (
              <span className="spin" aria-hidden="true" />
            ) : (
              <Icon name="camera" />
            )}
          </button>
        )}
        {canFull() && (
          <button
            type="button"
            className="icon-btn"
            aria-label="Full screen"
            data-tip="Full screen"
            data-key="F"
            disabled={!len}
            onClick={toggleFull}
          >
            <Icon name="maximize" />
          </button>
        )}
        <span className="sp" />
        {/* Lanes heard alone: clicked, all of them again. */}
        {solo > 0 && (
          <button
            type="button"
            className="ve-solo-mark"
            aria-label="Clear solo"
            data-tip="Clear solo"
            onClick={() => ops.unsolo?.()}
          >
            Solo
            <Icon name="x" />
          </button>
        )}
        {!view && (
          <Levels
            player={player}
            playing={playing}
            loud={edit.loud}
            setLoud={setLoud}
          />
        )}
        {!view && (
          <button
            type="button"
            className="btn btn-sm btn-plain ve-shape"
            data-tip="The video’s shape"
            onClick={(e) =>
              openMenu(
                e.currentTarget,
                [
                  { h: 'Shape' },
                  ...E.RATIOS.map(([v, label]) => ({
                    v,
                    label: `${v}  ${label}`,
                    on: v === edit.ratio,
                  })),
                  { sep: true },
                  {
                    label: 'Make a copy in',
                    items: E.RATIOS.filter(([v]) => v !== edit.ratio).map(
                      ([v, label]) => ({
                        v: 'copy ' + v,
                        label: `${v}  ${label}`,
                      }),
                    ),
                  },
                ],
                (v) =>
                  v.startsWith('copy ')
                    ? ops.shapeCopy(v.slice(5))
                    : ops.setRatio(v),
              )
            }
          >
            {edit.ratio}
            <span className="ve-shape-name"> · {ratio?.[1]}</span>
            <Icon name="chev-d" className="i chev" />
          </button>
        )}
      </div>
      {full && (
        <div className="ve-fullbar">
          <Scrub t={t} len={len} ops={ops} chapters={chapters} />
          <div className="ve-fullbar-row">
            <button
              type="button"
              className="ve-full-btn"
              aria-label={playing ? 'Pause' : 'Play'}
              disabled={!len}
              onClick={() => player.toggle()}
            >
              <Icon name={playing ? 'pause' : 'play'} />
            </button>
            <span className="ve-full-time">
              {E.timecode(t, fps)}
              <span> / {E.timecode(len, fps)}</span>
            </span>
            {chapter && (
              <span className="ve-full-chap">{CH.chapterName(chapter)}</span>
            )}
            <span className="sp" />
            {solo > 0 && (
              <button
                type="button"
                className="ve-solo-mark"
                aria-label="Clear solo"
                onClick={() => ops.unsolo?.()}
              >
                Solo
                <Icon name="x" />
              </button>
            )}
            <button
              type="button"
              className="ve-full-btn"
              aria-label="Exit full screen"
              onClick={() => leaveFull()}
            >
              <Icon name="minimize" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Under the frame in View: where it's playing (`t` of `len` seconds), a
    press or drag there going to that moment, and what `marks` puts on it
    at theirs (`marks(at)`, `at(seconds)` its left). With `chapters`
    (chaptersOf) it's in their parts, a gap between each, the one under the
    pointer taller; the pointer's moment shows above it, with its chapter's
    name. */
function Scrub({ t, len, ops, marks, chapters = [] }) {
  const [hover, setHover] = useState(null); // { x, w, s }: px across the bar, its width, seconds
  const at = (s) => `${len ? Math.min(100, Math.max(0, (s / len) * 100)) : 0}%`;
  const share = (s) => (len ? Math.min(1, Math.max(0, s / len)) : 0);
  const seek = (e, el) => {
    const r = el.getBoundingClientRect();
    ops.seek(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * len);
  };
  const point = (e) => {
    if (!len || e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(r.width, Math.max(0, e.clientX - r.left));
    setHover({ x, w: r.width, s: (x / r.width) * len });
  };
  const parts = chapters.length > 1 ? chapters : null;
  const over = hover && parts ? CH.chapterAt(parts, hover.s) : null;
  return (
    <div className="ve-scrub">
      <div
        className={'ve-scrub-rail' + (parts ? ' has-parts' : '')}
        role="presentation"
        onPointerMove={point}
        onPointerLeave={() => setHover(null)}
        onPointerDown={(e) => {
          if (e.button || !len) return;
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          const resume = ops.hold();
          seek(e, el);
          follow(el, (ev) => seek(ev, el), resume);
        }}
      >
        {parts ? (
          parts.map((c, i) => (
            <i
              key={c.id}
              className={'ve-scrub-part' + (over === c ? ' on' : '')}
              style={{
                left: at(c.at),
                width: `calc(${share(c.end - c.at) * 100}% - ${i + 1 < parts.length ? 2 : 0}px)`,
              }}
            >
              <i
                className="ve-scrub-fill"
                style={{
                  width: `${c.end > c.at ? Math.min(100, Math.max(0, ((t - c.at) / (c.end - c.at)) * 100)) : 0}%`,
                }}
              />
            </i>
          ))
        ) : (
          <i className="ve-scrub-fill" style={{ width: at(t) }} />
        )}
        <i className="ve-scrub-head" style={{ left: at(t) }} />
      </div>
      {len > 0 && marks?.(at)}
      {hover && (
        <span
          className="ve-scrub-tip"
          style={{ left: Math.min(hover.w - 70, Math.max(70, hover.x)) }}
          aria-hidden="true"
        >
          {over && <b>{CH.chapterName(over)}</b>}
          <span>{CH.youtubeTime(hover.s)}</span>
        </span>
      )}
    </div>
  );
}

/** Clip `clip` drawn over the frame as it shows once it's come in, at
    `at` (a video: its frame at the playhead, from the player's video, or
    its filmstrip until that's there; drawn again as the player's frame
    is), placed by its group as the group is then. */
function Ghost({ clip, edit, t, at: done, store, player, tick, w, h }) {
  const ref = useRef(null);
  const paint = useRef(null);
  paint.current = () => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    const at = Math.max(t, done ?? clip.at + (clip.anInDur ?? 0.5) + 1e-3);
    // (With the groups it's in, and what it's seen through: trackMattes.js.)
    const mattes = mattesOf(edit).mattes;
    const by = new Set([
      ...E.groupsOf(edit, clip).map((g) => g.id),
      ...E.withMembers(
        edit,
        [...mattes].filter(([, of]) => of.includes(clip.id)).map(([m]) => m),
      ),
    ]);
    const solo = {
      ...edit,
      bg: 'transparent',
      cap: undefined,
      clips: edit.clips.flatMap((c) =>
        c.id === clip.id
          ? [{ ...clip, anIn: undefined }]
          : by.has(c.id)
            ? [c]
            : [],
      ),
    };
    // (As the stage draws: a look still being made, what CSS can of it.)
    const media = Object.assign(
      (c) =>
        c.kind === 'image'
          ? store.imageNow(c.asset)
          : player.media(c, E.sourceTime(c, Math.max(t, c.at))),
      { live: true },
    );
    drawFrame(ctx, solo, Math.min(at, clip.at + clip.dur - 1e-3), {
      W: cv.width,
      H: cv.height,
      media,
      marks: true,
    });
  };
  useLayoutEffect(() => paint.current(), [clip, edit, t, store, tick, w, h]);
  useEffect(() => player.onPausedDraw(() => paint.current()), [player]);
  return (
    <canvas
      ref={ref}
      className="ve-ghost"
      style={{ width: w, height: h }}
      aria-hidden="true"
    />
  );
}

/** Clip `c`'s motion path over the frame (`k` screen pixels a frame
    pixel; `anchor` where its middle rests before its offset; `gr` how its
    group places it): the line it goes along, a dot every tenth of a second
    (close together where it's slow), its points (the one at the playhead,
    `t`, marked, with its handles when it's rounded). A point dragged moves its
    keyframe there; pressed, the playhead goes to it; pressed twice, it's
    rounded or sharp. A handle dragged bends the path (the other mirrored,
    unless ⌥). The line pressed twice gets a point there. */
function PathEdit({ c, k, t, anchor, gr, ops, w, h }) {
  const last = useRef(null);
  const pos = (u) => [valueAt(c, 'x', u), valueAt(c, 'y', u)];
  const pts = pathPoints(c, pos);
  if (pts.length < 2) return null;
  const scr = (x, y) => {
    let X = anchor[0] + x,
      Y = anchor[1] + y;
    if (gr) [X, Y] = toGroup(gr, X, Y);
    return [X * k, Y * k];
  };
  // A move on the screen as one in the clip's own frame.
  const back = (dx, dy) => {
    if (!gr) return [dx / k, dy / k];
    const a = (-gr.rot * Math.PI) / 180,
      s = gr.s || 1e-6;
    return [
      (dx * Math.cos(a) - dy * Math.sin(a)) / k / s,
      (dx * Math.sin(a) + dy * Math.cos(a)) / k / s,
    ];
  };
  const t0 = pts[0].t,
    t1 = pts.at(-1).t;
  const n = Math.min(480, Math.max(16, Math.ceil((t1 - t0) * 60)));
  const line = Array.from({ length: n + 1 }, (_, i) =>
    scr(...pos(t0 + ((t1 - t0) * i) / n)),
  );
  const ticks = [];
  for (
    let u = Math.ceil(t0 * 10) / 10;
    u < t1 - 1e-3 && ticks.length < 300;
    u += 0.1
  )
    ticks.push(scr(...pos(u)));
  const lt = t - c.at;
  // Pressed twice within 400 ms, the same `what`: a double-click (the
  // press holds the pointer, so the page's dblclick may go elsewhere).
  const twice = (e, what) => {
    const again =
      last.current &&
      last.current.what === what &&
      e.timeStamp - last.current.at < 400;
    last.current = again ? null : { what, at: e.timeStamp };
    return again;
  };
  const drag = (e, at, done) => {
    e.stopPropagation();
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const x0 = e.clientX,
      y0 = e.clientY;
    let moved = false;
    follow(
      el,
      (ev) => {
        if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return;
        moved = true;
        const next = at(...back(ev.clientX - x0, ev.clientY - y0), ev);
        ops.patchDraft(c.id, { keys: withPoints(c, next).keys });
      },
      () => (moved ? ops.commitDraft() : done?.()),
    );
  };
  const onPoint = (e, i) => {
    if (e.button !== 0) return;
    if (twice(e, 'p' + i)) {
      e.stopPropagation();
      e.preventDefault();
      return ops.patch(c.id, {
        keys: withPoints(c, roundPoint(pts, i, !isRound(pts[i]))).keys,
      });
    }
    drag(
      e,
      (dx, dy) =>
        pts.map((p, j) =>
          j === i
            ? { ...p, x: Math.round(p.x + dx), y: Math.round(p.y + dy) }
            : p,
        ),
      () => ops.seek(c.at + pts[i].t),
    );
  };
  const onHandle = (e, i, side) => {
    if (e.button !== 0) return;
    const other = side === 'out' ? 'in' : 'out';
    drag(e, (dx, dy, ev) =>
      pts.map((p, j) => {
        if (j !== i) return p;
        const hv = [p[side][0] + dx, p[side][1] + dy];
        return {
          ...p,
          [side]: hv,
          ...(ev.altKey ? {} : { [other]: [-hv[0], -hv[1]] }),
        };
      }),
    );
  };
  const onLine = (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    if (!twice(e, 'line')) return;
    // The time of the line's nearest part to the pointer.
    const r = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    const px = e.clientX - r.left,
      py = e.clientY - r.top;
    let best = 0;
    line.forEach(([x, y], i) => {
      if (
        Math.hypot(x - px, y - py) <
        Math.hypot(line[best][0] - px, line[best][1] - py)
      )
        best = i;
    });
    const u = Math.round((t0 + ((t1 - t0) * best) / n) * 100) / 100;
    if (pts.some((p) => Math.abs(p.t - u) < 0.05)) return;
    const [x, y] = pos(u);
    let next = [
      ...pts,
      { t: u, x: Math.round(x), y: Math.round(y), out: null, in: null },
    ].sort((a, b) => a.t - b.t);
    const i = next.findIndex((p) => p.t === u);
    if (isRound(next[i - 1]) || isRound(next[i + 1]))
      next = roundPoint(next, i);
    ops.patch(c.id, { keys: withPoints(c, next).keys });
    ops.seek(c.at + u);
  };
  return (
    <svg className="ve-path" width={w} height={h} aria-hidden="true">
      <polyline
        className="ve-path-hit"
        points={line.map((q) => q.join(',')).join(' ')}
        onPointerDown={onLine}
      />
      <polyline
        className="ve-path-line"
        points={line.map((q) => q.join(',')).join(' ')}
      />
      {ticks.map(([x, y], i) => (
        <circle key={'t' + i} className="ve-path-tick" cx={x} cy={y} r={2} />
      ))}
      {pts.map((p, i) => {
        // (Only the point at the playhead's: pressed, the playhead goes to it.)
        if (!isRound(p) || Math.abs(p.t - lt) > 1 / 60) return null;
        const [x, y] = scr(p.x, p.y);
        return ['in', 'out'].map((side) => {
          const [hx, hy] = scr(p.x + p[side][0], p.y + p[side][1]);
          return (
            <g key={side + i}>
              <line className="ve-path-arm" x1={x} y1={y} x2={hx} y2={hy} />
              <circle
                className="ve-path-hd"
                cx={hx}
                cy={hy}
                r={4}
                onPointerDown={(e) => onHandle(e, i, side)}
              />
            </g>
          );
        });
      })}
      {pts.map((p, i) => {
        const [x, y] = scr(p.x, p.y);
        return (
          <circle
            key={'p' + i}
            className={
              've-path-pt' +
              (Math.abs(p.t - lt) <= 1 / 60 ? ' on' : '') +
              (isRound(p) ? ' is-round' : '')
            }
            cx={x}
            cy={y}
            r={5.5}
            onPointerDown={(e) => onPoint(e, i)}
          />
        );
      })}
    </svg>
  );
}
