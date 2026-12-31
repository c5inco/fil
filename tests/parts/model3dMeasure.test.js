import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dropOnto,
  pointsOf,
  relations,
  surfaces,
} from '../../src/backend/model3d/measure.js';

const face = (x, y) => [x, y, -1, x + 2, y, -1, x, y, 1];

test('stacked surfaces keep the height cutoff, cell edges and wall bounds', () => {
  const ramp = [-3, 1, -1, -1, 3, -1, -3, 5, 1];
  const wall = [-3, -9, -1, -3, 10, -1, -3, -9, 1];
  const tris = new Float64Array([...face(-3, 6), ...wall, ...ramp]);
  for (const cells of [1, 7.5, 96, 513]) {
    const s = surfaces(tris, cells);
    assert.deepEqual(s.box, [-3, -9, -1, -1, 10, 1]);
    assert.equal(s.top(-2.5, -0.5), 6);
    assert.equal(s.top(-2.5, -0.5, 2.5), 2.5);
    assert.equal(s.top(-2.5, -0.5, 2.49), null);
    assert.equal(s.bottom(-2.5, -0.5), 2.5);
    assert.equal(s.bottom(-1, -1), 3);
    assert.equal(s.top(-1, 1), null);
    assert.equal(s.bottom(-2, 3), null);
  }
  assert.equal(surfaces(wall).bottom(-3, 0), null);
  assert.equal(surfaces([]).empty, true);
});

test('broad overlapping faces still respect the requested grid at a shared edge', () => {
  const layers = Array.from({ length: 20 }, (_, i) => face(-3, i)).flat();
  const s = surfaces(layers);
  assert.equal(s.top(-3, 0, 12.5), 12);
  assert.equal(s.bottom(-3, 0), 0);
  // Within the barycentric tolerance, but in the neighbouring cell at 96.
  const x = -3 - 1e-10;
  assert.equal(s.top(x, 0), null);
  assert.equal(surfaces(layers, 1).top(x, 0), 19);
});

test('contact samples include middles above the band and stride before limiting', () => {
  const tri = [1, 0, 2, 3, 1, 4, 5, 5, 6];
  const tris = [...tri, ...face(5, 3), ...face(7, 0), ...face(9, 1)];
  assert.deepEqual(pointsOf(tri, { band: 1 }), [1, 0, 2, 3, 1, 4, 3, 2, 4]);
  assert.deepEqual(
    pointsOf(tris, { band: 1, most: 4 }),
    [1, 0, 2, 3, 2, 4, 7, 0, 1, 11, 1, -1],
  );
  assert.deepEqual(pointsOf(tris, { most: 2 }), [1, 0, 2, 7, 0, -1]);
  assert.deepEqual(pointsOf(tris, { most: 0 }), []);
  assert.deepEqual(pointsOf(tris, { band: -1 }), []);
});

test('support ties go by first contact point, then object order, before the floor', () => {
  const left = { id: 'left', tris: face(-3, 0) };
  const right = { id: 'right', tris: face(1, 0) };
  const alsoRight = { id: 'alsoRight', tris: right.tris };
  const item = { id: 'item', tris: [1, 0, 0, -3, 0, 0, 1, 1, 0] };
  for (const pair of [
    [right, alsoRight],
    [alsoRight, right],
  ]) {
    const objects = [left, ...pair, item, { id: 'empty', tris: [] }];
    const result = relations(objects, { floor: 0, touch: 0 });
    assert.equal(result.empty, undefined);
    assert.deepEqual(result.item, { on: pair[0].id, gap: 0, into: [] });
    assert.equal(relations(objects, { floor: -Infinity }).left.on, null);
    assert.equal(relations(objects, { floor: 0.25 }).item.below, 0.25);
  }
});

test('a collision needs three samples strictly inside, counting both directions', () => {
  // Both stand on a foot outside the overlapping sheets.
  const foot = [-4, -1, 0, -4, -1, 0, -4, -1, 0];
  const shell = [...foot, ...face(-1, 0), ...face(-1, 1)];
  // An edge-on triangle adds interior probes but no supporting surface.
  const one = [-0.5, 0.5, -0.5, -4, 0.5, -0.5, -4, 0.5, -0.5];
  const two = [-0.5, 0.5, -0.5, -0.5, 0.5, -0.5, -4, 0.5, -0.5];
  const a = { id: 'a', tris: [...shell, ...one] };
  const b = { id: 'b', tris: [...shell, ...two] };
  const check = (other, touch) => relations([a, other], { floor: -1, touch });
  assert.deepEqual(check({ ...b, tris: a.tris }).a.into, []);
  const hit = check(b);
  assert.deepEqual(hit.a.into, ['b']);
  assert.deepEqual(hit.b.into, ['a']);
  assert.deepEqual(check(b, 0.5).a.into, []);
});

test('dropping can reach through the body; support ignores an entirely higher sheet', () => {
  const body = [-1, 0, 0, -1, 1, 0, -1, 0, 0];
  const sheet = face(-1, 0.375);
  assert.equal(dropOnto(body, sheet), -0.375);
  assert.equal(dropOnto(body, [], { floor: -2 }), 2);
  const result = relations(
    [
      { id: 'body', tris: body },
      { id: 'sheet', tris: sheet },
    ],
    { floor: -Infinity },
  );
  assert.deepEqual(result.body, { on: null, gap: null, into: [] });
});
