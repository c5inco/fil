/* Where things stand against each other, measured on their triangles
   (scene.js worldTriangles: 9 numbers a triangle, in the world), for the
   3D agent: what each object rests on and how far off it is (floating
   above it or sunk into it), what it runs into, and where a part goes to
   sit on another or stand beside it. Pure: no three.js. */

/** Triangles seen from above, by cell: `top(x, z, below)` the highest
    surface at (x, z) no higher than `below` (null: none), `bottom(x, z)`
    the lowest. `box` [x0, y0, z0, x1, y1, z1] of all of them. */
export function surfaces(tris, cells = 96) {
  const { box, heights } = surfaceIndex(tris, cells);
  if (!heights)
    return { box, top: () => null, bottom: () => null, empty: true };
  return {
    box,
    top: (x, z, below = Infinity) => heights(x, z, below).top,
    bottom: (x, z) => heights(x, z, Infinity).bottom,
  };
}

function surfaceIndex(tris, cells = 96) {
  let x0 = Infinity,
    y0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0; i + 2 < tris.length; i += 3) {
    const x = tris[i],
      y = tris[i + 1],
      z = tris[i + 2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const box = [x0, y0, z0, x1, y1, z1];
  if (!Number.isFinite(x0)) return { box };
  const cell = Math.max((x1 - x0 + z1 - z0) / cells, 1e-4);
  const ox = Math.floor(x0 / cell),
    oz = Math.floor(z0 / cell),
    nx = Math.floor(x1 / cell) - ox + 1,
    nz = Math.floor(z1 / cell) - oz + 1;
  const n = Math.floor(tris.length / 9);
  const areas = new Float64Array(n);
  // Count the triangles per cell. For a very fine grid or a mesh of broad,
  // overlapping faces, keep just the cell ranges instead of expanding them.
  const starts = nx * nz <= 65536 ? new Uint32Array(nx * nz + 1) : null;
  const limit = Math.min(0xffffffff, 16384 + 8 * n);
  let ranges = starts ? new Uint16Array(n * 4) : new Float64Array(n * 4);
  let total = 0;
  for (let t = 0; t < n; t++) {
    const i = t * 9;
    const ax = tris[i],
      az = tris[i + 2],
      bx = tris[i + 3],
      bz = tris[i + 5],
      cx = tris[i + 6],
      cz = tris[i + 8];
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    // Edge-on from above (a wall): no surface to stand on.
    if (!(Math.abs(area) >= 1e-14)) continue;
    areas[t] = area;
    const lx = Math.floor(Math.min(ax, bx, cx) / cell) - ox,
      hx = Math.floor(Math.max(ax, bx, cx) / cell) - ox,
      lz = Math.floor(Math.min(az, bz, cz) / cell) - oz,
      hz = Math.floor(Math.max(az, bz, cz) / cell) - oz;
    ranges[4 * t] = lx;
    ranges[4 * t + 1] = hx;
    ranges[4 * t + 2] = lz;
    ranges[4 * t + 3] = hz;
    total += (hx - lx + 1) * (hz - lz + 1);
    if (!starts || total > limit) continue;
    for (let x = lx; x <= hx; x++)
      for (let z = lz; z <= hz; z++) starts[x * nz + z]++;
  }
  let ids = null;
  if (starts && total <= limit) {
    // Turn counts into end offsets, then fill backwards in drawing order.
    ids = new Uint32Array(total);
    for (let j = 1; j < starts.length; j++) starts[j] += starts[j - 1];
    for (let t = n - 1; t >= 0; t--) {
      if (!areas[t]) continue;
      const r = t * 4;
      for (let x = ranges[r]; x <= ranges[r + 1]; x++)
        for (let z = ranges[r + 2]; z <= ranges[r + 3]; z++)
          ids[--starts[x * nz + z]] = t;
    }
    ranges = null;
  }
  // Keep both heights from one pass. Only the numbers escape the index.
  const hit = { top: null, bottom: null };
  function heights(x, z, below) {
    const ix = Math.floor(x / cell) - ox,
      iz = Math.floor(z / cell) - oz;
    hit.top = hit.bottom = null;
    if (!(ix >= 0 && ix < nx && iz >= 0 && iz < nz)) return hit;
    const k = ix * nz + iz;
    const end = ids ? starts[k + 1] : n;
    for (let j = ids ? starts[k] : 0; j < end; j++) {
      const t = ids ? ids[j] : j;
      if (ranges) {
        const r = t * 4;
        if (
          !areas[t] ||
          ix < ranges[r] ||
          ix > ranges[r + 1] ||
          iz < ranges[r + 2] ||
          iz > ranges[r + 3]
        )
          continue;
      }
      const i = t * 9;
      const ax = tris[i] - x,
        az = tris[i + 2] - z,
        bx = tris[i + 3] - x,
        bz = tris[i + 5] - z,
        cx = tris[i + 6] - x,
        cz = tris[i + 8] - z;
      const u = (bx * cz - cx * bz) / areas[t];
      const v = (cx * az - ax * cz) / areas[t];
      const w = 1 - u - v;
      if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
      const y = tris[i + 1] * u + tris[i + 4] * v + tris[i + 7] * w;
      if (y <= below && (hit.top === null || y > hit.top)) hit.top = y;
      if (hit.bottom === null || y < hit.bottom) hit.bottom = y;
    }
    return hit;
  }
  return { box, heights };
}

/** Points to test a body by: its triangles' corners and middles (at most
    `most`, evenly picked), those within `band` of its lowest point only
    when `band` is given. */
export function pointsOf(tris, { band = null, most = 1500 } = {}) {
  const n = Math.floor(tris.length / 9);
  if (!n || !(most > 0)) return [];
  // Count candidates without building the (often much larger) point list.
  // Across the whole body there are four per sampled triangle. In a band,
  // remember where each triangle ends in the list, including its middle.
  const every = Math.max(1, Math.floor(tris.length / 9 / most));
  let count = 4 * Math.ceil(n / every);
  let ends, cutoff;
  if (band !== null) {
    let lo = Infinity;
    for (let i = 1; i < tris.length; i += 3) lo = Math.min(lo, tris[i]);
    cutoff = lo + band;
    ends = new Uint32Array(n);
    count = 0;
    for (let t = 0; t < n; t++) {
      const i = t * 9;
      const a = tris[i + 1],
        b = tris[i + 4],
        c = tris[i + 7];
      if (!(Math.min(a, b, c) > cutoff))
        count += 1 + (a <= cutoff) + (b <= cutoff) + (c <= cutoff);
      ends[t] = count;
    }
  }
  const out = [];
  const take = Math.min(count, most);
  const step = count / take;
  let t = 0;
  for (let p = 0; p < take; p++) {
    const next = Math.floor(p * step);
    let corner;
    if (ends) {
      while (ends[t] <= next) t++;
      let seen = t ? ends[t - 1] : 0;
      for (corner = 0; corner < 3; corner++)
        if (tris[t * 9 + corner * 3 + 1] <= cutoff && seen++ === next) break;
    } else {
      t = Math.floor(next / 4) * every;
      corner = next % 4;
    }
    const i = t * 9;
    if (corner === 3)
      for (let j = i; j < i + 3; j++)
        out.push((tris[j] + tris[j + 3] + tris[j + 6]) / 3);
    else {
      const j = i + corner * 3;
      out.push(tris[j], tris[j + 1], tris[j + 2]);
    }
  }
  return out;
}

const overXZ = (b, x, z, pad = 0) =>
  x >= b[0] - pad && x <= b[3] + pad && z >= b[2] - pad && z <= b[5] + pad;
const boxesMeet = (a, b, pad = 0) =>
  a[0] <= b[3] + pad &&
  b[0] <= a[3] + pad &&
  a[1] <= b[4] + pad &&
  b[1] <= a[4] + pad &&
  a[2] <= b[5] + pad &&
  b[2] <= a[5] + pad;

// Test one pair at a time, skipping objects outside the sampled footprint.
// Ties go by the first point that found a surface, then by scene order.
function supportGaps(o, solid, pts, floor, reach) {
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  let floorGap = null;
  for (let i = 0; i < pts.length; i += 3) {
    x0 = Math.min(x0, pts[i]);
    x1 = Math.max(x1, pts[i]);
    z0 = Math.min(z0, pts[i + 2]);
    z1 = Math.max(z1, pts[i + 2]);
    if (Number.isFinite(floor)) {
      const gap = pts[i + 1] - floor;
      if (floorGap === null || gap < floorGap) floorGap = gap;
    }
  }
  const pairs = [];
  for (const b of solid) {
    const { box, heights } = b.s;
    if (b === o || box[0] > x1 || box[3] < x0 || box[2] > z1 || box[5] < z0)
      continue;
    let best = null,
      first;
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i],
        y = pts[i + 1],
        z = pts[i + 2];
      if (!overXZ(box, x, z)) continue;
      // It can sink up to half its height, but not stand on a surface
      // entirely above it by more than a hair.
      const { top, bottom } = heights(x, z, y + reach);
      if (top === null || (top > y && bottom > y + 1e-4)) continue;
      if (best === null) first = i;
      if (best === null || y - top < best) best = y - top;
    }
    if (best !== null) pairs.push([b.id, best, first]);
  }
  pairs.sort((a, b) => a[2] - b[2]);
  const gaps = new Map();
  if (floorGap !== null) gaps.set('floor', floorGap);
  for (const [id, gap] of pairs)
    if (!gaps.has(id) || gap < gaps.get(id)) gaps.set(id, gap);
  return gaps;
}

// Only three interior points are needed, counted across both directions.
function inside(body, { box, heights }, touch, count = 0) {
  const pts = (body.probes ??= pointsOf(body.tris, { most: 1200 }));
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i],
      y = pts[i + 1],
      z = pts[i + 2];
    if (!overXZ(box, x, z, -touch) || y < box[1] + touch || y > box[4] - touch)
      continue;
    const { top, bottom } = heights(x, z, Infinity);
    if (
      top !== null &&
      bottom !== null &&
      y < top - touch &&
      y > bottom + touch
    ) {
      if (++count === 3) break;
    }
  }
  return count;
}

/** What each object rests on, and what it runs into. `objects`: [{ id,
    tris }] in the world, `floor` the floor's height. Each gets { on (an
    id, 'floor' or null: in the air over nothing), gap (metres: above 0 it
    floats that high over it, below 0 it's sunk that deep into it), into
    ([ids] it runs into) }. `touch` is how close counts as touching. */
export function relations(objects, { floor = 0, touch = 0.004 } = {}) {
  const solid = objects
    .map(({ id, tris }) => ({ id, tris, s: surfaceIndex(tris), probes: null }))
    .filter((o) => o.s.heights);
  const out = {};
  for (const o of solid) {
    const [, lo, , , hi] = o.s.box;
    const h = Math.max(hi - lo, 1e-4);
    // Its lowest points: where it would touch what's under it.
    const pts = pointsOf(o.tris, { band: Math.max(0.003, h * 0.2), most: 600 });
    const gaps = supportGaps(o, solid, pts, floor, h * 0.5);
    // What it touches holds it (another thing before the floor); what it's
    // sunk into while touching another, it runs into; else what it's sunk
    // into, or the nearest under it.
    const list = [...gaps].sort(
      (p, q) => (p[0] === 'floor') - (q[0] === 'floor'),
    );
    const touching = list.find(([, g]) => Math.abs(g) <= touch);
    const sunk = list.filter(([, g]) => g < -touch).sort((p, q) => p[1] - q[1]);
    const near = list.filter(([, g]) => g > touch).sort((p, q) => p[1] - q[1]);
    const [on, gap] = touching
      ? [touching[0], 0]
      : sunk.length
        ? sunk[0]
        : near.length
          ? near[0]
          : [null, null];
    out[o.id] = {
      on,
      gap,
      into: touching
        ? sunk.map(([id]) => id).filter((id) => id !== 'floor')
        : [],
    };
    if (touching && sunk.some(([id]) => id === 'floor'))
      out[o.id].below = -sunk.find(([id]) => id === 'floor')[1];
  }
  // Running into each other: points of one inside the other's volume
  // (between its lowest and highest surface there), past `touch`.
  for (let a = 0; a < solid.length; a++)
    for (let b = a + 1; b < solid.length; b++) {
      const A = solid[a],
        B = solid[b];
      if (!boxesMeet(A.s.box, B.s.box, -touch)) continue;
      // Resting on it (or sunk into it) is said by its gap.
      if (out[A.id]?.on === B.id || out[B.id]?.on === A.id) continue;
      const n = inside(A, B.s, touch);
      if (n === 3 || inside(B, A.s, touch, n) === 3) {
        if (!out[A.id].into.includes(B.id)) out[A.id].into.push(B.id);
        if (!out[B.id].into.includes(A.id)) out[B.id].into.push(A.id);
      }
    }
  return out;
}

/** How far body `tris` comes down onto `under` (triangles it may land on)
    or the floor before touching, from where it is: the distance (below 0:
    it has to come up that much, being sunk), or null with nothing under
    it. */
export function dropOnto(tris, under, { floor = -Infinity } = {}) {
  const s = surfaces(under);
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 1; i < tris.length; i += 3)
    ((lo = Math.min(lo, tris[i])), (hi = Math.max(hi, tris[i])));
  const h = Math.max(hi - lo, 1e-4);
  const pts = pointsOf(tris, { band: Math.max(0.003, h * 0.35), most: 1500 });
  let gap = Infinity;
  for (let i = 0; i < pts.length; i += 3) {
    const [x, y, z] = [pts[i], pts[i + 1], pts[i + 2]];
    if (Number.isFinite(floor)) gap = Math.min(gap, y - floor);
    if (s.empty || !overXZ(s.box, x, z)) continue;
    // Anything under the point, even what it's sunk into (all the way
    // through the body's height).
    const top = s.top(x, z, y + h);
    if (top !== null) gap = Math.min(gap, y - top);
  }
  return Number.isFinite(gap) ? gap : null;
}
