/* A person cut out of a video or a picture as it plays (frame.js): its
   `cut` is 'remove' (only the person drawn, what's under the clip showing
   round them, or `cutBg`, a colour or a picture of its own behind them) or
   'blur' (the background behind them blurred). Each frame
   is looked at by MediaPipe's selfie segmenter (the landscape model, made
   for a camera's picture), run in this browser on the graphics card: its
   code and WebAssembly from jsDelivr (pinned, as faces.js loads the
   face detector), its model (250 KB) from Fil. Nothing leaves the browser,
   and it's free.

   The segmenter sees a small picture (256 × 144), so its edge is soft and
   a little off; each mask is then drawn again at up to MASK_SIDE, along
   the picture's own edges (a guided filter, refineMask), so hair and
   shoulders keep their outline. In Blur, the background is blurred
   without the person (what they cover filled from round them), so they
   leave no halo of themselves behind. Where a clip has finer edges made
   by VEED (matteCloud.js), their mask is drawn in instead (`mask`). The
   recorder shows it live from the camera (liveMask), the same way at half
   the size, which is a quarter of the work.

   It loads when a clip first needs it; until then the clip is drawn as it
   is, and whatever drew it is told once it's here (onCutReady). An export
   waits for it first (cutsReady). */

const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1';
export const MODEL = '/models/selfie_segmenter_landscape.tflite';
export const CUTS = [
  ['blur', 'Blur'],
  ['remove', 'Remove'],
];
export const CUT_IDS = CUTS.map(([v]) => v);
// How blurred a background is to start with, in frame pixels.
export const CUT_BLUR = 28;
export const cutBlur = (c, scale) =>
  c.cut === 'blur' ? Math.max(1, (c.cutBlur ?? CUT_BLUR) * scale) : 0;
// The segmenter reads frames this big at most (its model reads 256 × 144).
const SIDE = 512;
// How sure it must be that a pixel is the person: under LO not at all,
// over HI wholly, soft between (a hard edge would shimmer).
const LO = 0.35,
  HI = 0.65;
// Masks are drawn along the picture's edges this big at most; as a camera
// shows it live, this big.
const MASK_SIDE = 720;
const LIVE_SIDE = 360;
/** A clip's own backdrop behind a person cut out, as kept: { c: '#rrggbb' }, a
    colour; { c, c2 }, a gradient from the top down; { asset, name }, a
    picture; undefined when it isn't one. */
export function cutBack(v) {
  const hex = (x) =>
    typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x : null;
  if (typeof v?.asset === 'string' && v.asset)
    return {
      asset: v.asset,
      ...(v.name ? { name: String(v.name).slice(0, 60) } : {}),
    };
  if (hex(v?.c)) return { c: v.c, ...(hex(v.c2) ? { c2: v.c2 } : {}) };
  return undefined;
}

// Whether a canvas here can blur what it draws (Safari's can't, as of 27).
const CAN_FILTER =
  typeof CanvasRenderingContext2D !== 'undefined' &&
  'filter' in CanvasRenderingContext2D.prototype;

let segmenter = null,
  ready = null,
  failed = false;
const told = new Set();
/** The segmenter, loaded once (null in a test, or when it can't load). */
function load() {
  if (ready || failed || typeof self === 'undefined') return ready;
  ready = (async () => {
    const { FilesetResolver, ImageSegmenter } = await import(
      /* @vite-ignore */ `${VISION}/vision_bundle.mjs`
    );
    const files = await FilesetResolver.forVisionTasks(
      `${VISION}/wasm`,
      typeof document === 'undefined',
    );
    const make = (delegate) =>
      ImageSegmenter.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: new URL(MODEL, location.href).href,
          delegate,
        },
        runningMode: 'IMAGE',
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
    segmenter = await make('GPU').catch(() => make('CPU'));
    for (const fn of told) fn();
    return segmenter;
  })().catch(() => {
    failed = true;
    ready = null;
    return null;
  });
  return ready;
}
/** `fn` told when the segmenter has loaded (the stage draws again). */
export function onCutReady(fn) {
  told.add(fn);
  return () => told.delete(fn);
}
/** Whether the segmenter has loaded. */
export const cutLoaded = () => !!segmenter;
/** Starts loading the segmenter, for what's about to show it. */
export const cutLoad = () => load();
/** Whether edit `edit` cuts anyone out (or draws a person again over what
    sits behind them, behind.js). */
export const hasCuts = (edit) =>
  !!edit?.clips?.some((c) => CUT_IDS.includes(c.cut) || c.behind);
/** Waits for the segmenter when edit `edit` needs it (an export draws
    every frame cut out). */
export async function cutsReady(edit) {
  if (hasCuts(edit)) await load();
}

const canvas = (w, h) =>
  typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(w, h)
    : Object.assign(document.createElement('canvas'), { width: w, height: h });
const sized = (c, w, h) => {
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  return c;
};
let small = null,
  whole = null,
  person = null,
  sharp = null,
  guide = null,
  back = null,
  given = null,
  bare = null;
// The last masks made, by clip and frame (a paused stage draws one again
// and again).
const masks = new Map();

/** `src` (`w` × `h` values) averaged over a square `r` on each side of
    every point (as much of it as is in the picture), into `out`. */
function boxMean(src, w, h, r, out, tmp) {
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let s = 0;
    for (let x = 0; x <= Math.min(r, w - 1); x++) s += src[o + x];
    // Only the edges need a clipped window. Keep the same order of
    // additions and subtractions in the full-width interior.
    let x = 0;
    for (; x < r && x + r + 1 < w; x++) {
      tmp[o + x] = s / (x + r + 1);
      s += src[o + x + r + 1];
    }
    for (; x + r + 1 < w; x++) {
      tmp[o + x] = s / (2 * r + 1);
      s += src[o + x + r + 1];
      s -= src[o + x - r];
    }
    for (; x < w; x++) {
      tmp[o + x] = s / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1);
      if (x - r >= 0) s -= src[o + x - r];
    }
  }
  // Slide the vertical window a row at a time so each read is contiguous.
  const sums = new Float64Array(w);
  for (let y = 0; y <= Math.min(r, h - 1); y++)
    for (let x = 0; x < w; x++) sums[x] += tmp[y * w + x];
  for (let y = 0; y < h; y++) {
    const len = Math.min(h, y + r + 1) - Math.max(0, y - r);
    for (let x = 0; x < w; x++) out[y * w + x] = sums[x] / len;
    if (y + r + 1 < h)
      for (let x = 0; x < w; x++) sums[x] += tmp[(y + r + 1) * w + x];
    if (y >= r) for (let x = 0; x < w; x++) sums[x] -= tmp[(y - r) * w + x];
  }
  return out;
}

// Working arrays, kept for the next frame of the same size.
let work = null;
const arrays = (n) => {
  if (work?.n !== n)
    work = { n, a: Array.from({ length: 8 }, () => new Float32Array(n)) };
  return work.a;
};

/** Mask `p` (0–1, `w` × `h`, drawn up from the segmenter's small one)
    drawn again along the edges of picture `I` (its brightness, 0–1, the
    same size), into `q`: a guided filter (He, Sun and Tang), each window
    of the mask a straight-line function of the picture's brightness there,
    so where the picture has an edge the mask has it too, and where it's
    smooth the mask is. `r`: the window's reach in pixels; `eps`: how
    strong an edge must be to be followed. */
export function refineMask(
  p,
  I,
  w,
  h,
  r,
  eps = 1e-4,
  q = new Float32Array(w * h),
) {
  const n = w * h;
  const [tmp, mI, mp, II, Ip] = arrays(n);
  boxMean(I, w, h, r, mI, tmp);
  boxMean(p, w, h, r, mp, tmp);
  for (let i = 0; i < n; i++) {
    II[i] = I[i] * I[i];
    Ip[i] = I[i] * p[i];
  }
  boxMean(II, w, h, r, II, tmp);
  boxMean(Ip, w, h, r, Ip, tmp);
  // Each window's a and b (into II and Ip), then averaged over the
  // windows that hold each point.
  for (let i = 0; i < n; i++) {
    const a = (Ip[i] - mI[i] * mp[i]) / (II[i] - mI[i] * mI[i] + eps);
    II[i] = a;
    Ip[i] = mp[i] - a * mI[i];
  }
  boxMean(II, w, h, r, mI, tmp);
  boxMean(Ip, w, h, r, mp, tmp);
  for (let i = 0; i < n; i++) q[i] = mI[i] * I[i] + mp[i];
  return q;
}

// Keep the two implementations on the same grid, including portrait shots.
export function guideSize(w, h, side = MASK_SIDE) {
  const k = Math.min(1, side / Math.max(w, h));
  const rw = Math.max(2, Math.round(w * k)),
    rh = Math.max(2, Math.round(h * k));
  // A window about as wide as a model pixel, drawn up.
  return [rw, rh, Math.max(1, Math.round(Math.max(rw / 256, rh / 144) * 0.8))];
}

/** Mask canvas `mask` (the segmenter's, its alpha) drawn again along the
    edges of `src` (`w` × `h`): a canvas of its alpha (`into` when given), up
    to `side` big. */
function refined(mask, src, w, h, side = MASK_SIDE, into = null) {
  const [rw, rh, r] = guideSize(w, h, side);
  guide = sized(guide || canvas(rw, rh), rw, rh);
  const g = guide.getContext('2d', { willReadFrequently: true });
  g.globalCompositeOperation = 'source-over';
  g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, rw, rh);
  g.drawImage(src, 0, 0, rw, rh);
  const px = g.getImageData(0, 0, rw, rh).data;
  g.clearRect(0, 0, rw, rh);
  g.drawImage(mask, 0, 0, rw, rh);
  const img = g.getImageData(0, 0, rw, rh);
  const ma = img.data;
  const n = rw * rh;
  const [, , , , , I, p, q] = arrays(n);
  for (let i = 0; i < n; i++) {
    I[i] =
      (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
    p[i] = ma[i * 4 + 3] / 255;
  }
  // Firm up each end so no faint veil is left where the picture has no
  // edge to follow (dark hair on a dark ground).
  refineMask(p, I, rw, rh, r, 1e-4, q);
  for (let i = 0; i < n; i++)
    ma[i * 4 + 3] = Math.round(
      Math.min(1, Math.max(0, (q[i] - 0.1) / 0.8)) * 255,
    );
  const out = into ? sized(into, rw, rh) : canvas(rw, rh);
  out.getContext('2d').putImageData(img, 0, 0);
  return out;
}

/** The person in picture `src` (anything `drawImage` takes), `w` × `h`
    pixels: a mask canvas (its alpha), or null while the segmenter loads.
    `key` names this frame, to make each mask once; `side`: how big its edges
    are drawn; `into`: { small, mask }, canvases to draw it on, kept by what
    asks for one many times a second. */
export function maskOf(src, w, h, key, side = MASK_SIDE, into = null) {
  if (key && masks.has(key)) return masks.get(key);
  if (!segmenter) {
    load();
    return null;
  }
  const k = Math.min(1, SIDE / Math.max(w, h));
  const sw = Math.max(2, Math.round(w * k)),
    sh = Math.max(2, Math.round(h * k));
  small = sized(small || canvas(sw, sh), sw, sh);
  const g = small.getContext('2d');
  g.clearRect(0, 0, sw, sh);
  g.drawImage(src, 0, 0, sw, sh);
  let out = null;
  try {
    const r = segmenter.segment(small);
    const m = r.confidenceMasks?.[0];
    if (m) {
      const mw = m.width,
        mh = m.height;
      const conf = m.getAsFloat32Array();
      const img = new ImageData(mw, mh);
      for (let i = 0; i < mw * mh; i++) {
        let a = Math.min(1, Math.max(0, (conf[i] - LO) / (HI - LO)));
        a = a * a * (3 - 2 * a);
        img.data[i * 4 + 3] = Math.round(a * 255);
      }
      out = into ? sized(into.small, mw, mh) : canvas(mw, mh);
      out.getContext('2d').putImageData(img, 0, 0);
      out = refined(out, src, w, h, side, into?.mask);
    }
    for (const x of r.confidenceMasks || []) x.close?.();
  } catch {
    out = null;
  }
  if (key) {
    if (masks.size > 24) masks.delete(masks.keys().next().value);
    masks.set(key, out);
  }
  return out;
}

// The live mask's canvases, kept.
const liveInto = {};
/** The person in the camera's picture `src`, `w` × `h` pixels, as the recorder
    shows them: a mask canvas (its alpha, good until the next call) to give
    cutLayer, or null while the segmenter loads. A mask takes the main thread
    about 10 ms, so it isn't asked for every frame. */
export function liveMask(src, w, h) {
  if (typeof document === 'undefined') return null;
  liveInto.small ||= canvas(2, 2);
  liveInto.mask ||= canvas(2, 2);
  return maskOf(src, w, h, null, LIVE_SIDE, liveInto);
}

// A `w` × `h` canvas's backdrop `bg`: its colours, or `picture` ({ img, w, h })
// filling it, its middle kept, turned round where what's drawn is shown
// mirrored (`flip`, the recorder's), so it reads as it will; quiet dark till
// the picture's here.
function paintBack(g, bg, w, h, picture, flip) {
  if (bg.asset) {
    if (picture?.img) {
      const k = Math.max(w / picture.w, h / picture.h);
      g.imageSmoothingQuality = 'high';
      g.save();
      if (flip) g.setTransform(-1, 0, 0, 1, w, 0);
      g.drawImage(
        picture.img,
        (w - picture.w * k) / 2,
        (h - picture.h * k) / 2,
        picture.w * k,
        picture.h * k,
      );
      g.restore();
    } else {
      g.fillStyle = '#16181d';
      g.fillRect(0, 0, w, h);
    }
    return;
  }
  if (bg.c2) {
    const a = g.createLinearGradient(0, 0, 0, h);
    a.addColorStop(0, bg.c);
    a.addColorStop(1, bg.c2);
    g.fillStyle = a;
  } else g.fillStyle = bg.c;
  g.fillRect(0, 0, w, h);
}

// The steps a blur's drawn through where a canvas has no `filter`.
const halves = [];
/** Canvas `from` drawn on `g` blurred by `b` of its pixels, at `x`, `y`, `w` ×
    `h`. Where a canvas has no `filter` it's halved till a pixel is about as wide
    as the blur, a step at a time, and drawn large again the same way: not quite
    a Gaussian, but soft, with no edge left, and light work for the graphics card
    (a live camera's, too). */
function drawBlurred(g, from, b, x, y, w, h) {
  if (CAN_FILTER) {
    g.filter = `blur(${b.toFixed(1)}px)`;
    g.drawImage(from, x, y, w, h);
    g.filter = 'none';
    return;
  }
  const steps = Math.max(
    1,
    Math.min(6, Math.round(Math.log2(Math.max(2, b * 1.6)))),
  );
  let src = from,
    sw = from.width,
    sh = from.height;
  const list = [];
  for (let i = 0; i < steps; i++) {
    const nw = Math.max(2, Math.ceil(sw / 2)),
      nh = Math.max(2, Math.ceil(sh / 2));
    const c = sized((halves[i] ||= canvas(nw, nh)), nw, nh);
    const t = c.getContext('2d');
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, nw, nh);
    t.imageSmoothingEnabled = true;
    t.imageSmoothingQuality = 'high';
    t.drawImage(src, 0, 0, nw, nh);
    list.push(c);
    src = c;
    sw = nw;
    sh = nh;
  }
  for (let i = list.length - 2; i >= 0; i--) {
    const c = list[i];
    const t = c.getContext('2d');
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, c.width, c.height);
    t.drawImage(src, 0, 0, c.width, c.height);
    src = c;
  }
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, x, y, w, h);
}

/** Clip `c`'s picture with its background taken away or blurred, as
    `paint(g, w, h)` draws it onto a `w` × `h` canvas: a canvas to draw
    from (good until the next call), or null to draw it as it is (no cut,
    or the segmenter still loading). `key` names the frame; `blur` is how
    blurred a background is, in its pixels; `mask(g, w, h)`, when given,
    draws the person's mask (its alpha) in place of the segmenter's;
    `picture`: { img, w, h }, its backdrop's picture (`c.cutBg`), `flip`
    drawn the other way round; `quick`: its mask made as a camera shows it
    live, for what's playing; `plain(g, w, h)`: draws the picture without its
    look, when it has one: who's cut out is found from that, so a filter or a
    bright look doesn't change it, as the recorder finds them (liveMask). */
export function cutLayer(
  c,
  w,
  h,
  paint,
  {
    key,
    blur = CUT_BLUR,
    mask: drawMask,
    prepared,
    composite,
    picture,
    flip = false,
    quick = false,
    plain,
  } = {},
) {
  if (!CUT_IDS.includes(c?.cut)) return null;
  // A second draw over a title may want the person alone, even if the
  // first draw blurred the background. Never reuse the wrong layer.
  if (
    composite &&
    !drawMask &&
    !plain &&
    !c.cutBg &&
    composite.blur === (c.cut === 'blur' ? blur : 0)
  )
    return composite.canvas;
  if (!segmenter && !drawMask && !prepared) {
    load();
    return null;
  }
  w = Math.max(2, Math.round(w));
  h = Math.max(2, Math.round(h));
  whole = sized(whole || canvas(w, h), w, h);
  const g = whole.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.filter = 'none';
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, w, h);
  paint(g, w, h);
  let mask;
  if (drawMask) {
    given = sized(given || canvas(w, h), w, h);
    const m = given.getContext('2d');
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, w, h);
    drawMask(m, w, h);
    mask = given;
  } else if (prepared) {
    mask = prepared;
  } else {
    let from = whole;
    if (plain) {
      from = bare = sized(bare || canvas(w, h), w, h);
      const b = bare.getContext('2d');
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.clearRect(0, 0, w, h);
      plain(b, w, h);
    }
    mask = maskOf(
      from,
      w,
      h,
      key && `${key}:${w}x${h}${quick ? ':q' : ''}`,
      quick ? LIVE_SIDE : MASK_SIDE,
    );
  }
  if (!mask) return null;
  person = sized(person || canvas(w, h), w, h);
  const p = person.getContext('2d');
  p.setTransform(1, 0, 0, 1, 0, 0);
  p.globalAlpha = 1;
  p.globalCompositeOperation = 'source-over';
  p.clearRect(0, 0, w, h);
  if (c.cut === 'blur') {
    const b = Math.max(1, blur),
      m = b * 3;
    // The picture blurred whole (larger by the blur's reach, so its edges
    // stay filled), under its background blurred without the person: what's
    // left of it, blurred, is as clear as how much of it was round each
    // point, so it's drawn over itself till it's whole, its colours the
    // background's alone. The person sharp over it.
    drawBlurred(p, whole, b, -m, -m, w + 2 * m, h + 2 * m);
    back = sized(back || canvas(w, h), w, h);
    const k = back.getContext('2d');
    k.globalCompositeOperation = 'source-over';
    k.clearRect(0, 0, w, h);
    k.drawImage(whole, 0, 0);
    k.globalCompositeOperation = 'destination-out';
    k.imageSmoothingQuality = 'high';
    k.drawImage(mask, 0, 0, w, h);
    sharp = sized(sharp || canvas(w, h), w, h);
    const t = sharp.getContext('2d');
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, w, h);
    drawBlurred(t, back, b, 0, 0, w, h);
    for (let i = 0; i < 5; i++) t.drawImage(sharp, 0, 0);
    p.drawImage(sharp, 0, 0);
    k.globalCompositeOperation = 'source-over';
    k.clearRect(0, 0, w, h);
    k.drawImage(whole, 0, 0);
    k.globalCompositeOperation = 'destination-in';
    k.drawImage(mask, 0, 0, w, h);
    p.drawImage(back, 0, 0);
    return person;
  }
  const bg = cutBack(c.cutBg);
  // Over a backdrop of its own: the person cut out on another canvas, as the
  // backdrop isn't to be cut too.
  const on = bg
    ? (back = sized(back || canvas(w, h), w, h)).getContext('2d')
    : p;
  if (bg) {
    paintBack(p, bg, w, h, picture, flip);
    on.globalCompositeOperation = 'source-over';
    on.clearRect(0, 0, w, h);
  }
  on.drawImage(whole, 0, 0);
  on.globalCompositeOperation = 'destination-in';
  on.imageSmoothingQuality = 'high';
  on.drawImage(mask, 0, 0, w, h);
  on.globalCompositeOperation = 'source-over';
  if (bg) p.drawImage(back, 0, 0);
  return person;
}
