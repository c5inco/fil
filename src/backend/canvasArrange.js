/* Organizing a canvas: the groups the chat proposes (server/chat.js
   arrangeOfReply) laid out, each on its own, then side by side in rows of
   about 16:10, a group with a title framed as a section. Wired nodes go
   left to right as they flow, a node beside the first one it's fed from;
   the rest of a group sits in rows in the order given. Rects are { w, h }
   in canvas px; places come back on the grid, from `origin`. */

const GRID = 24;
// Between nodes: across, room for a link's curve; down, for the name each
// node shows above it.
const GAP_X = 96,
  GAP_Y = 72;
// Between nodes in rows (a grid, a row) and between a group's flows.
const CELL_X = 48,
  BLOCK = 120;
// Between groups: a section's title sits above it and keeps its size at
// any zoom, so rows of them leave it room when zoomed out.
const GROUP_X = 144,
  GROUP_Y = 240;
// A section around what it holds (server/canvasGraph.js sectionAround):
// SECTION_PAD at the sides and bottom, and its title's room on top.
const PAD = 48,
  TOP = 120,
  MIN_W = 240,
  MIN_H = 160;
const ASPECT = 1.6;

export const LAYOUTS = ['flow', 'grid', 'row', 'column'];

const up = (v) => Math.ceil(v / GRID) * GRID;
const snap = (v) => Math.round(v / GRID) * GRID;

/** Items ({ w, h }) in rows about `width` wide, in order: where each goes
    and the size of them all. */
function rows(items, width, gx, gy) {
  const at = [];
  let x = 0,
    y = 0,
    tall = 0,
    w = 0,
    n = items.length ? 1 : 0;
  for (const it of items) {
    if (x > 0 && x + it.w > width) {
      x = 0;
      y += tall + gy;
      tall = 0;
      n++;
    }
    at.push({ x, y });
    w = Math.max(w, x + it.w);
    tall = Math.max(tall, it.h);
    x += it.w + gx;
  }
  return { at, w, h: items.length ? y + tall : 0, n };
}
/** `items` in rows coming out about 16:10, as even as they go: as many in
    each row, the last row the one left short. */
function even(items, gx, gy) {
  const width = Math.max(
    ...items.map((it) => it.w),
    Math.sqrt(
      items.reduce((s, it) => s + (it.w + gx) * (it.h + gy), 0) * ASPECT,
    ),
  );
  const across = Math.ceil(items.length / rows(items, width, gx, gy).n);
  const at = [];
  let x = 0,
    y = 0,
    tall = 0,
    w = 0;
  items.forEach((it, i) => {
    if (i && i % across === 0) {
      x = 0;
      y += tall + gy;
      tall = 0;
    }
    at.push({ x, y });
    w = Math.max(w, x + it.w);
    tall = Math.max(tall, it.h);
    x += it.w + gx;
  });
  return { at, w, h: items.length ? y + tall : 0 };
}

/** Nodes `ids` packed together as one block: `at` (id → { x, y }) and its
    size. */
function block(ids, size, layout, edges) {
  const items = ids.map((id) => size(id));
  if (layout === 'flow') return flow(ids, size, edges);
  const r =
    layout === 'grid'
      ? even(items, CELL_X, GAP_Y)
      : rows(
          items,
          layout === 'row' ? Infinity : 0,
          layout === 'row' ? GAP_X : CELL_X,
          GAP_Y,
        );
  return { at: new Map(ids.map((id, i) => [id, r.at[i]])), w: r.w, h: r.h };
}

/** Wired nodes left to right as they flow, each set of nodes wired
    together its own block, and the nodes wired to none in rows: the blocks
    in rows too, in the order their first node was given. */
function flow(ids, size, edges) {
  const order = new Map(ids.map((id, i) => [id, i]));
  const links = edges.filter(
    (e) => e.from !== e.to && order.has(e.from) && order.has(e.to),
  );
  // Nodes wired together, by union-find.
  const root = new Map(ids.map((id) => [id, id]));
  const find = (id) => {
    // Skip a generation on each visit so long chains stay cheap to follow.
    while (root.get(id) !== id) {
      root.set(id, root.get(root.get(id)));
      id = root.get(id);
    }
    return id;
  };
  for (const e of links) root.set(find(e.from), find(e.to));
  const sets = new Map();
  for (const id of ids) {
    const k = find(id);
    if (!sets.has(k)) sets.set(k, []);
    sets.get(k).push(id);
  }
  const blocks = [];
  const alone = [];
  for (const set of sets.values()) {
    if (set.length === 1) alone.push(set[0]);
    else
      blocks.push({ first: order.get(set[0]), ...layered(set, size, links) });
  }
  if (alone.length)
    blocks.push({
      first: order.get(alone[0]),
      ...block(alone, size, 'grid', []),
    });
  blocks.sort((a, b) => a.first - b.first);
  if (blocks.length === 1) return blocks[0];
  const r = even(blocks, BLOCK, BLOCK);
  const at = new Map();
  blocks.forEach((b, i) => {
    for (const [id, p] of b.at)
      at.set(id, { x: r.at[i].x + p.x, y: r.at[i].y + p.y });
  });
  return { at, w: r.w, h: r.h };
}

/** Nodes wired together in columns by how far along the flow they are, a
    node level with the first one it's fed from where there's room. */
function layered(ids, size, links) {
  const into = new Map(ids.map((id) => [id, []])),
    out = new Map(ids.map((id) => [id, []]));
  const mine = links.filter((e) => into.has(e.from) && into.has(e.to));
  for (const e of mine) {
    into.get(e.to).push(e.from);
    out.get(e.from).push(e.to);
  }
  // How far along: the longest way in (a loop stops growing after a pass
  // for each node).
  const rank = new Map(ids.map((id) => [id, 0]));
  for (let pass = 0; pass < ids.length; pass++) {
    let moved = false;
    for (const e of mine)
      if (
        rank.get(e.to) < rank.get(e.from) + 1 &&
        rank.get(e.from) + 1 < ids.length
      ) {
        rank.set(e.to, rank.get(e.from) + 1);
        moved = true;
      }
    if (!moved) break;
  }
  // What only feeds sits right before the first thing it feeds.
  for (const id of ids)
    if (!into.get(id).length && out.get(id).length)
      rank.set(
        id,
        Math.max(0, Math.min(...out.get(id).map((t) => rank.get(t))) - 1),
      );
  const order = new Map(ids.map((id, i) => [id, i]));
  const cols = [];
  for (const id of ids) (cols[rank.get(id)] ||= []).push(id);
  const at = new Map();
  let x = 0,
    h = 0;
  for (const col of cols.filter(Boolean)) {
    // Level with the first node it's fed from; what has none, at the top.
    const want = (id) => {
      const ys = into
        .get(id)
        .filter((f) => at.has(f))
        .map((f) => at.get(f).y);
      return ys.length ? Math.min(...ys) : -1;
    };
    const sorted = col
      .map((id) => ({ id, y: want(id) }))
      .sort((a, b) => a.y - b.y || order.get(a.id) - order.get(b.id));
    let y = 0,
      w = 0;
    for (const { id, y: wanted } of sorted) {
      const s = size(id);
      y = Math.max(y, wanted);
      at.set(id, { x, y });
      y += s.h + GAP_Y;
      w = Math.max(w, s.w);
      h = Math.max(h, y - GAP_Y);
    }
    x += w + GAP_X;
  }
  return { at, w: x - GAP_X, h };
}

/** `groups` ([{ title, layout, ids }]) laid out from `origin`: each node's
    new place (`at`, id → { x, y }), a section for each group with a title
    (`frames`: { group, title, x, y, w, h }) and the box around it all.
    `rects` gives each node's size (id → { w, h }), `edges` the canvas's
    links ({ from, to }). */
export function arrangeCanvas({
  groups,
  rects,
  edges = [],
  origin = { x: 0, y: 0 },
}) {
  const size = (id) => {
    const r = rects.get(id) || {};
    return { w: up(r.w || 280), h: up(r.h || 280) };
  };
  const laid = groups
    .map((g, i) => ({ g, i }))
    .filter(({ g }) => g.ids?.length)
    .map(({ g, i }) => {
      const b = block(
        g.ids,
        size,
        LAYOUTS.includes(g.layout) ? g.layout : 'flow',
        edges,
      );
      const framed = !!String(g.title || '').trim();
      // A section leaves room around what it holds; the block sits inside.
      const inset = framed ? { x: PAD, y: TOP } : { x: 0, y: 0 };
      const w = framed ? Math.max(MIN_W, up(b.w + PAD * 2)) : b.w,
        h = framed ? Math.max(MIN_H, up(b.h + TOP + PAD)) : b.h;
      return { group: i, g, b, framed, inset, w, h };
    });
  const r = even(laid, GROUP_X, GROUP_Y);
  const ox = snap(origin.x),
    oy = snap(origin.y);
  const at = new Map(),
    frames = [];
  laid.forEach((l, k) => {
    const gx = ox + r.at[k].x,
      gy = oy + r.at[k].y;
    for (const [id, p] of l.b.at)
      at.set(id, { x: gx + l.inset.x + p.x, y: gy + l.inset.y + p.y });
    if (l.framed)
      frames.push({
        group: l.group,
        title: String(l.g.title).trim(),
        x: gx,
        y: gy,
        w: l.w,
        h: l.h,
      });
  });
  return { at, frames, box: { x: ox, y: oy, w: r.w, h: r.h } };
}
