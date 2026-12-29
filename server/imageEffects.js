import sharp from 'sharp';
import { normEffect, pixelList, rgbOf } from '../src/backend/effects.js';
import { softPixels, parallelSoft } from './imageEffectsWorker.js';

/* Effects (src/backend/effects.js) on a whole picture, made here for
   agents (mcpTools.js apply_effects) as the Edit tab's Effects tool makes
   them in the browser (ImageTools.jsx drawEffects): its pixel effects one
   pass each, in order, then its blur over the whole. A server has no
   graphics card, so each pass is its shader's sums (fxRender.js) in
   JavaScript, over sharp's pixels. Colour is apart from alpha, each
   pass's held to 0–1 as the card's are. */

/** The most pixels a picture is made with here (4K's, a 4000 × 3000
    photo's); a larger one is made smaller first, its shape kept: a 4096 ×
    4096 picture's passes take 620 MB. */
export const FX_MAX_PIXELS = 4096 * 3072;

const clamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);
// Pixels between passes: 16 bits a channel, finer than the card's half
// floats.
const MAX = 65535;
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
// sRGB to light and back (the shader's lin and srgb).
const lin = (c) => (c >= 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
const srgb = (c) =>
  c >= 0.0031308 ? 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055 : c * 12.92;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// Grain's noise, as the card's 32-bit floats make it (a sum of fractions:
// in 64 bits it would be another pattern).
const F = Math.fround;
const fract = (n) => F(n - Math.floor(n));
const H1 = F(0.1031),
  H2 = F(33.33),
  K17 = F(1.7),
  K53 = F(5.3);
function hash(x, y) {
  let a0 = fract(F(x * H1)),
    a1 = fract(F(y * H1)),
    a2 = a0;
  const d = F(F(F(a0 * F(a1 + H2)) + F(a1 * F(a2 + H2))) + F(a2 * F(a0 + H2)));
  a0 = F(a0 + d);
  a1 = F(a1 + d);
  a2 = F(a2 + d);
  return fract(F(F(a0 + a1) * a2));
}

/* The passes that change each colour by itself, as a sum of 0–1 to 0–1:
   one for all three, or [red's, green's, blue's]. They're made into a
   table of every value a channel holds. */
const CHANNEL = {
  exposure: (e) => {
    const m = 2 ** (e.v / 50);
    return (c) => srgb(lin(clamp01(c)) * m);
  },
  brightness: (e) => {
    const m = 1 + e.v / 100;
    return (c) => c * m;
  },
  contrast: (e) => {
    const m = 1 + e.v / 100;
    return (c) => (c - 0.5) * m + 0.5;
  },
  warmth: (e) =>
    [0.16, 0.03, -0.18].map((a) => (c) => c * (1 + (a * e.v) / 100)),
  tint: (e) => [0.08, -0.14, 0.08].map((a) => (c) => c * (1 + (a * e.v) / 100)),
  invert: (e) => {
    const a = e.v / 100;
    return (c) => a + c * (1 - 2 * a);
  },
  overlay: (e) => {
    const t = e.v / 100;
    return rgbOf(e.c)
      .slice(0, 3)
      .map((v) => (c) => c * (1 - t) + (v / 255) * t);
  },
};
/** Channel pass `fn`'s table: each 16-bit value, made and held to 0–1. */
function table(fn) {
  const t = new Uint16Array(MAX + 1);
  for (let v = 0; v <= MAX; v++) t[v] = Math.round(clamp01(fn(v / MAX)) * MAX);
  return t;
}

/** A colour matrix `m` (by rows) on each pixel. */
function mixed(p, { n }, m) {
  for (let i = 0; i < p.length; i += n) {
    const r = p[i] / MAX,
      g = p[i + 1] / MAX,
      b = p[i + 2] / MAX;
    p[i] = Math.round(clamp01(m[0] * r + m[1] * g + m[2] * b) * MAX);
    p[i + 1] = Math.round(clamp01(m[3] * r + m[4] * g + m[5] * b) * MAX);
    p[i + 2] = Math.round(clamp01(m[6] * r + m[7] * g + m[8] * b) * MAX);
  }
}
/** `d(r, g, b)` added to each colour of each pixel, as 0–1. */
function lifted(p, { n }, d) {
  for (let i = 0; i < p.length; i += n) {
    const r = p[i] / MAX,
      g = p[i + 1] / MAX,
      b = p[i + 2] / MAX;
    const a = d(r, g, b);
    p[i] = Math.round(clamp01(r + a) * MAX);
    p[i + 1] = Math.round(clamp01(g + a) * MAX);
    p[i + 2] = Math.round(clamp01(b + a) * MAX);
  }
}

/* The passes that mix a pixel's colours or go by where it is, each on the
   whole picture `p` (`n` channels of 0–65535, `w` × `h`): made for effect
   `e` (its settings in range), lengths `k` pixels to each of the layer's,
   `view` the part that shows. CSS's colour matrices (Filter Effects 1), as
   fxRender.js has them. */
const PIXEL = {
  highlights: (p, o, e) =>
    lifted(
      p,
      o,
      (r, g, b) => (e.v / 100) * smooth(0.35, 1, luma(r, g, b)) * 0.35,
    ),
  shadows: (p, o, e) =>
    lifted(
      p,
      o,
      (r, g, b) => (e.v / 100) * (1 - smooth(0, 0.6, luma(r, g, b))) * 0.35,
    ),
  saturation: (p, o, e) => {
    const s = 1 + e.v / 100;
    mixed(p, o, [
      0.213 + 0.787 * s,
      0.715 - 0.715 * s,
      0.072 - 0.072 * s,
      0.213 - 0.213 * s,
      0.715 + 0.285 * s,
      0.072 - 0.072 * s,
      0.213 - 0.213 * s,
      0.715 - 0.715 * s,
      0.072 + 0.928 * s,
    ]);
  },
  hue: (p, o, e) => {
    const a = (e.v * Math.PI) / 180,
      cs = Math.cos(a),
      sn = Math.sin(a);
    mixed(p, o, [
      0.213 + cs * 0.787 - sn * 0.213,
      0.715 - cs * 0.715 - sn * 0.715,
      0.072 - cs * 0.072 + sn * 0.928,
      0.213 - cs * 0.213 + sn * 0.143,
      0.715 + cs * 0.285 + sn * 0.14,
      0.072 - cs * 0.072 - sn * 0.283,
      0.213 - cs * 0.213 - sn * 0.787,
      0.715 - cs * 0.715 + sn * 0.715,
      0.072 + cs * 0.928 + sn * 0.072,
    ]);
  },
  mono: (p, o, e) => {
    const g = 1 - e.v / 100;
    mixed(p, o, [
      0.2126 + 0.7874 * g,
      0.7152 - 0.7152 * g,
      0.0722 - 0.0722 * g,
      0.2126 - 0.2126 * g,
      0.7152 + 0.2848 * g,
      0.0722 - 0.0722 * g,
      0.2126 - 0.2126 * g,
      0.7152 - 0.7152 * g,
      0.0722 + 0.9278 * g,
    ]);
  },
  sepia: (p, o, e) => {
    const g = 1 - e.v / 100;
    mixed(p, o, [
      0.393 + 0.607 * g,
      0.769 - 0.769 * g,
      0.189 - 0.189 * g,
      0.349 - 0.349 * g,
      0.686 + 0.314 * g,
      0.168 - 0.168 * g,
      0.272 - 0.272 * g,
      0.534 - 0.534 * g,
      0.131 + 0.869 * g,
    ]);
  },
  // More to the colours that have less.
  vibrance: (p, { n }, e) => {
    for (let i = 0; i < p.length; i += n) {
      const r = p[i] / MAX,
        g = p[i + 1] / MAX,
        b = p[i + 2] / MAX;
      const t =
        1 + (e.v / 100) * (1 - (Math.max(r, g, b) - Math.min(r, g, b))) * 1.4;
      const l = luma(r, g, b) * (1 - t);
      p[i] = Math.round(clamp01(l + r * t) * MAX);
      p[i + 1] = Math.round(clamp01(l + g * t) * MAX);
      p[i + 2] = Math.round(clamp01(l + b * t) * MAX);
    }
  },
  // Grain the layer's size in pixels, strongest in the mid tones; the Edit
  // tab's pattern (its first frame's, `seed` 0). Each cell's noise is
  // worked out once, a row of cells at a time.
  grain: (p, { w, h, n, k, seed }, e) => {
    const B = Math.max(1, e.s * k),
      s37 = F(seed * 37),
      s11 = F(seed * 11),
      amt = (e.v / 100) * 0.28;
    const cols = Math.floor((w - 0.5) / B) + 1,
      noise = new Float64Array(cols);
    const cell = (c, s) => F(F(F(c * K17) + s) + K53);
    for (let y = 0, i = 0, row = -1; y < h; y++) {
      const cy = Math.floor((y + 0.5) / B);
      if (cy !== row) {
        row = cy;
        for (let cx = 0; cx < cols; cx++)
          noise[cx] =
            hash(F(cx + s37), F(cy + s37)) +
            hash(cell(cx, s11), cell(cy, s11)) -
            1;
      }
      for (let x = 0; x < w; x++, i += n) {
        const r = p[i] / MAX,
          g = p[i + 1] / MAX,
          b = p[i + 2] / MAX;
        const d =
          noise[Math.floor((x + 0.5) / B)] *
          amt *
          (1 - 0.6 * Math.abs(2 * luma(r, g, b) - 1) ** 2);
        p[i] = Math.round(clamp01(r + d) * MAX);
        p[i + 1] = Math.round(clamp01(g + d) * MAX);
        p[i + 2] = Math.round(clamp01(b + d) * MAX);
      }
    }
  },
  // Lit along the edges that face the light, by how near each pixel is to one
  // (fxRender.js's rim_light: its 32 looks, read as the card reads them).
  rim_light: (p, { w, h, n, k }, e) => {
    if (n !== 4) return;
    const a = new Float32Array(w * h);
    for (let i = 0; i < a.length; i++) a[i] = p[i * 4 + 3] / MAX;
    const r = (e.a * Math.PI) / 180,
      len = Math.max(1, e.s * k),
      soft = Math.max(0.02, e.f / 100);
    const looks = Array.from({ length: 32 }, (_, i) => {
      const t = (i + 1) / 32,
        ox = Math.sin(r) * len * t,
        oy = -Math.cos(r) * len * t;
      return {
        ix: Math.floor(ox),
        iy: Math.floor(oy),
        tx: ox - Math.floor(ox),
        ty: oy - Math.floor(oy),
        fall: 1 - smooth(1 - soft, 1, t),
      };
    });
    const [cr, cg, cb] = rgbOf(e.c)
      .slice(0, 3)
      .map((v) => (v / 255) * (e.o / 100));
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        let lit = 0;
        for (const { ix, iy, tx, ty, fall } of looks) {
          // (It only falls from here on, so nothing further can be brighter.)
          if (fall <= lit) break;
          const x0 = Math.min(w - 1, Math.max(0, x + ix)),
            x1 = Math.min(w - 1, Math.max(0, x + ix + 1)),
            y0 = Math.min(h - 1, Math.max(0, y + iy)) * w,
            y1 = Math.min(h - 1, Math.max(0, y + iy + 1)) * w;
          const out =
            (1 -
              ((a[y0 + x0] * (1 - tx) + a[y0 + x1] * tx) * (1 - ty) +
                (a[y1 + x0] * (1 - tx) + a[y1 + x1] * tx) * ty)) *
            fall;
          if (out > lit) lit = out;
        }
        if (!lit) continue;
        p[i] = Math.round(clamp01(1 - (1 - p[i] / MAX) * (1 - cr * lit)) * MAX);
        p[i + 1] = Math.round(
          clamp01(1 - (1 - p[i + 1] / MAX) * (1 - cg * lit)) * MAX,
        );
        p[i + 2] = Math.round(
          clamp01(1 - (1 - p[i + 2] / MAX) * (1 - cb * lit)) * MAX,
        );
      }
    }
  },
  // Darker (or lighter) toward the edges of what shows, an ellipse.
  vignette: (p, { w, h, n, view: v }, e) => {
    const hx = Math.max((v[2] - v[0]) / 2, 1e-3),
      hy = Math.max((v[3] - v[1]) / 2, 1e-3);
    const across = Float64Array.from(
      { length: w },
      (_, x) => (((x + 0.5) / w - (v[0] + v[2]) / 2) / hx) ** 2,
    );
    const r0 = 1.25 - e.s / 100,
      r1 = r0 + 0.05 + (0.95 * e.f) / 100;
    for (let y = 0, i = 0; y < h; y++) {
      const down = (((y + 0.5) / h - (v[1] + v[3]) / 2) / hy) ** 2;
      for (let x = 0; x < w; x++, i += n) {
        const t = smooth(r0, r1, Math.sqrt(across[x] + down)) * (e.v / 100);
        if (!t) continue;
        for (let j = i; j < i + 3; j++) {
          const c = p[j] / MAX;
          p[j] = Math.round(
            clamp01(t > 0 ? c * (1 - t) : c * (1 + t) - t) * MAX,
          );
        }
      }
    }
  },
};

/** What reads picture `src` (`w` × `h`, `n` channels of 0–65535) as the
    card's textures are read: at a point in pixels (its top left 0, 0),
    held to the middles of its edge pixels, the four nearest mixed by how
    near. Gives its channels, 0–1. */
function sampler(src, w, h, n) {
  const out = new Float64Array(4);
  return (X, Y) => {
    const fx = Math.min(Math.max(X, 0.5), w - 0.5) - 0.5,
      fy = Math.min(Math.max(Y, 0.5), h - 0.5) - 0.5;
    const x0 = Math.floor(fx),
      y0 = Math.floor(fy),
      tx = fx - x0,
      ty = fy - y0;
    const a = (y0 * w + x0) * n,
      b = tx ? a + n : a,
      c = ty ? a + w * n : a,
      d = tx ? c + n : c;
    for (let j = 0; j < n; j++)
      out[j] =
        ((src[a + j] * (1 - tx) + src[b + j] * tx) * (1 - ty) +
          (src[c + j] * (1 - tx) + src[d + j] * tx) * ty) /
        MAX;
    return out;
  };
}

/* The passes that read pixels around each one, from the picture as it was
   (`src`) into `dst`, each colour held to 0–1. */
const AROUND = {
  // The picture less a soft copy of itself, a pixel of the layer's out
  // (or more: between pixels, mixed as the card mixes them).
  sharpen: (e, { w, h, k, n }, src, dst) => {
    const d = Math.max(1, k),
      m = (e.v / 100) * 2.5;
    const at = Number.isInteger(d) ? null : sampler(src, w, h, n);
    const near = [
      [d, 0, 0.125],
      [-d, 0, 0.125],
      [0, d, 0.125],
      [0, -d, 0.125],
      [d, d, 0.0625],
      [-d, -d, 0.0625],
      [d, -d, 0.0625],
      [-d, d, 0.0625],
    ];
    const soft = new Float64Array(3);
    for (let y = 0, i = 0; y < h; y++) {
      const up = Math.max(0, y - d) * w,
        down = Math.min(h - 1, y + d) * w,
        row = y * w;
      for (let x = 0; x < w; x++, i += n) {
        if (at) {
          soft[0] = (src[i] / MAX) * 0.25;
          soft[1] = (src[i + 1] / MAX) * 0.25;
          soft[2] = (src[i + 2] / MAX) * 0.25;
          for (const [dx, dy, wt] of near) {
            const s = at(x + 0.5 + dx, y + 0.5 + dy);
            soft[0] += s[0] * wt;
            soft[1] += s[1] * wt;
            soft[2] += s[2] * wt;
          }
        } else {
          // A whole pixel out: the pixels themselves, held to the edges.
          const l = Math.max(0, x - d),
            r = Math.min(w - 1, x + d);
          const L = (row + l) * n,
            R = (row + r) * n,
            U = (up + x) * n,
            D = (down + x) * n,
            UL = (up + l) * n,
            UR = (up + r) * n,
            DL = (down + l) * n,
            DR = (down + r) * n;
          for (let j = 0; j < 3; j++)
            soft[j] =
              (src[i + j] * 0.25 +
                (src[L + j] + src[R + j] + src[U + j] + src[D + j]) * 0.125 +
                (src[UL + j] + src[UR + j] + src[DL + j] + src[DR + j]) *
                  0.0625) /
              MAX;
        }
        for (let j = 0; j < 3; j++) {
          const c = src[i + j] / MAX;
          dst[i + j] = Math.round(clamp01(c + (c - soft[j]) * m) * MAX);
        }
        if (n === 4) dst[i + 3] = src[i + 3];
      }
    }
  },
  // Square blocks, each the colour (and alpha) at its middle.
  pixelate: (e, { w, h, k, n }, src, dst) => {
    const at = sampler(src, w, h, n),
      B = Math.max(1, e.s * k);
    const mid = (v, size) =>
      Math.min(Math.max((Math.floor((v + 0.5) / B) + 0.5) * B, 0), size);
    for (let y = 0, i = 0; y < h; y++) {
      const my = mid(y, h);
      let last = -1,
        s = null;
      for (let x = 0; x < w; x++, i += n) {
        const mx = mid(x, w);
        if (mx !== last) {
          s = at(mx, my);
          last = mx;
        }
        dst[i] = Math.round(clamp01(s[0]) * MAX);
        dst[i + 1] = Math.round(clamp01(s[1]) * MAX);
        dst[i + 2] = Math.round(clamp01(s[2]) * MAX);
        if (n === 4) dst[i + 3] = Math.round(s[3] * MAX);
      }
    }
  },
};

/** Picture `p` (`w` × `h` pixels, `n` channels: RGB, or RGBA, its alpha
    apart, each 0–65535) with the pixel effects of `list` drawn on it, in
    order, as fxPixels draws them: `k` pixels to each of the layer's
    (grain's, pixelate's and sharpen's lengths), `view` the part that shows
    ([x0, y0, x1, y1], shares: a vignette's edges), `seed` grain's pattern.
    Gives the picture made (`p` itself, or another as large). */
export function fxRaster(
  p,
  w,
  h,
  list,
  { n = 4, k = 1, view = [0, 0, 1, 1], seed = 0 } = {},
) {
  const o = { w, h, n, k, view, seed: seed % 997 };
  let spare = null;
  for (const raw of pixelList(list)) {
    const e = normEffect(raw);
    if (AROUND[e.t]) {
      spare ||= new Uint16Array(p.length);
      AROUND[e.t](e, o, p, spare);
      [p, spare] = [spare, p];
      continue;
    }
    if (PIXEL[e.t]) {
      PIXEL[e.t](p, o, e);
      continue;
    }
    const [r, g, b] = [].concat(CHANNEL[e.t](e)).map(table);
    const gt = g || r,
      bt = b || r;
    for (let i = 0; i < p.length; i += n) {
      p[i] = r[p[i]];
      p[i + 1] = gt[p[i + 1]];
      p[i + 2] = bt[p[i + 2]];
    }
  }
  return p;
}

/** Eight-bit pixels `px` (`n` channels) with `list`'s pixel effects drawn.
    Picture layers need the result synchronously; effectsPicture can wait
    for workers on a large photo. */
export function rasterFx(px, w, h, n, list, k = 1, parallel = false) {
  const fx = pixelList(list);
  if (
    (n === 3 || n === 4) &&
    fx.length === 3 &&
    fx[0].t === 'contrast' &&
    fx[1].t === 'highlights' &&
    fx[2].t === 'shadows'
  ) {
    const amounts = fx.map((e) => normEffect(e).v);
    if (parallel && w * h >= 4_000_000) return parallelSoft(px, n, amounts);
    return softPixels(px, n, amounts);
  }
  let p = new Uint16Array(px.length);
  for (let i = 0; i < p.length; i++) p[i] = px[i] * 257;
  p = fxRaster(p, w, h, list, { n, k });
  const to8 = new Uint8Array(MAX + 1);
  for (let v = 0; v <= MAX; v++) to8[v] = Math.round(v / 257);
  const out = Buffer.alloc(p.length);
  for (let i = 0; i < p.length; i++) out[i] = to8[p[i]];
  return out;
}

/** How much `list` blurs a picture, its blurs one after another, in the
    layer's pixels (CSS's blur() is a Gaussian that wide). */
export function blurOf(list) {
  let v = 0;
  for (const e of Array.isArray(list) ? list : [])
    if (e && !e.off && e.t === 'blur') v += normEffect(e).b ** 2;
  return Math.sqrt(v);
}

/** Picture `body` (an image's bytes) with effects `list` (as kept) made on
    it, its own size (no more than `most` pixels), turned as its camera
    says: its pixel effects in order, then its blur over the whole, an
    opaque picture's edges carried out under it, a see-through one's
    fading. Kept as the Edit tab keeps it: a JPEG, or a PNG when it has
    see-through pixels, then smaller files and, at the last, fewer pixels
    until it's no more than `limit` bytes. Gives { body, type, ext, width,
    height, scaled }. */
export async function effectsPicture(
  body,
  list,
  { limit = Infinity, most = FX_MAX_PIXELS } = {},
) {
  const read = sharp(body, { limitInputPixels: false })
    .rotate()
    .toColourspace('srgb');
  const alpha = !!(await read.clone().metadata()).hasAlpha;
  const { data, info } = await (alpha ? read.ensureAlpha() : read.removeAlpha())
    .raw()
    .toBuffer({ resolveWithObject: true });
  const n = info.channels;
  let { width: w, height: h } = info,
    px = data,
    k = 1;
  if (w * h > most) {
    const s = Math.sqrt(most / (w * h));
    const sw = Math.max(1, Math.floor(w * s)),
      sh = Math.max(1, Math.floor(h * s));
    px = await sharp(data, { raw: { width: w, height: h, channels: n } })
      .resize(sw, sh, { fit: 'fill' })
      .raw()
      .toBuffer();
    k = sw / w;
    w = sw;
    h = sh;
  }
  if (pixelList(list).length) px = await rasterFx(px, w, h, n, list, k, true);
  let clear = false;
  if (n === 4)
    for (let i = 3; i < px.length; i += 4)
      if (px[i] < 255) {
        clear = true;
        break;
      }
  const raw = { raw: { width: w, height: h, channels: n } };
  const sigma = blurOf(list) * k;
  let made = sharp(px, raw);
  if (sigma >= 0.3) {
    if (clear) {
      // Beyond a see-through picture's edges is nothing, as in CSS.
      const pad = Math.ceil(sigma * 3);
      const wide = await made
        .extend({
          top: pad,
          bottom: pad,
          left: pad,
          right: pad,
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .blur(sigma)
        .raw()
        .toBuffer();
      made = sharp(wide, {
        raw: { width: w + pad * 2, height: h + pad * 2, channels: n },
      }).extract({ left: pad, top: pad, width: w, height: h });
    } else made = made.blur(sigma);
    made = sharp(await made.raw().toBuffer(), raw);
  }
  if (n === 4 && !clear) made = made.removeAlpha();
  const file = await keptFile(made, w, h, clear, limit);
  return { ...file, scaled: k < 1 || file.width < w };
}

/** Picture `made` (a sharp of `w` × `h` pixels) as the Edit tab keeps one: a
    JPEG, or a PNG when it has see-through pixels (`clear`), then smaller files
    and, at the last, fewer pixels until it's no more than `limit` bytes. Gives
    { body, type, ext, width, height }. */
export async function keptFile(made, w, h, clear, limit = Infinity) {
  const ways = clear
    ? [
        ['image/png', 'png', (s) => s.png()],
        ...[95, 88, 80].map((q) => [
          'image/webp',
          'webp',
          (s) => s.webp({ quality: q }),
        ]),
      ]
    : [95, 88, 80].map((q) => [
        'image/jpeg',
        'jpg',
        (s) => s.jpeg({ quality: q }),
      ]);
  for (let tries = 0, scale = 1; tries < 5; tries++, scale *= 0.8) {
    const sw = Math.max(1, Math.round(w * scale)),
      sh = Math.max(1, Math.round(h * scale));
    for (const [type, ext, enc] of ways) {
      const file = await enc(
        scale < 1 ? made.clone().resize(sw, sh, { fit: 'fill' }) : made.clone(),
      ).toBuffer();
      if (file.length <= limit)
        return { body: file, type, ext, width: sw, height: sh };
    }
  }
  throw new Error('This picture is too large to keep.');
}
