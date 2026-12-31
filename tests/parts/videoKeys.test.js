import test from 'node:test';
import assert from 'node:assert/strict';
import { easeFn, mixColor } from '../../src/backend/video/eases.js';
import { valueAt } from '../../src/backend/video/keys.js';

test('seeking through dense keys uses the ease starting at each key', () => {
  const eases = [
    'hold',
    'linear',
    undefined,
    'in',
    'out',
    'cubic-bezier(0.34,1.56,0.64,1)',
    'spring(300,20,1)',
  ];
  const rot = Array.from({ length: 1025 }, (_, i) => [
    i / 32,
    i * i,
    eases[i % eases.length],
  ]);
  const c = { keys: { rot } };
  for (let j = 0; j < 1024; j++) {
    const i = (j * 541) % 1024;
    const [t, v, e] = rot[i];
    assert.equal(valueAt(c, 'rot', t), v);
    assert.equal(
      valueAt(c, 'rot', t + 1 / 128),
      v + (rot[i + 1][1] - v) * easeFn(e)(0.25),
    );
  }
  assert.equal(valueAt(c, 'rot', -1), 0);
  assert.equal(valueAt(c, 'rot', 32), rot.at(-1)[1]);
});

test('a hold keeps the written colour; a repeated time starts the last key there', () => {
  const color = [
    [0, 'red', 'hold'],
    [1, 'blue'],
    [1, 'transparent', 'linear'],
    [2, '#ace'],
  ];
  const c = { keys: { color } };
  assert.equal(valueAt(c, 'color', 0.999), 'red');
  assert.equal(valueAt(c, 'color', 1), mixColor('transparent', '#ace', 0));
  assert.equal(valueAt(c, 'color', 1.5), mixColor('transparent', '#ace', 0.5));
  assert.equal(valueAt(c, 'color', 2), '#ace');
});

test('edits in place change the interval, ease, value and path immediately', () => {
  const x = [
    [0, 0, 'linear'],
    [1, 10, 'hold'],
    [3, 30],
  ];
  const c = { keys: { x } };
  assert.equal(valueAt(c, 'x', 1.5), 10);
  x[1][0] = 2;
  x[1][1] = 16;
  assert.equal(valueAt(c, 'x', 1.5), 12);
  x[0][2] = 'in';
  assert.equal(valueAt(c, 'x', 1), 2);
  x[0][2] = 'linear';
  x[0][3] = [8, 0];
  assert.equal(valueAt(c, 'x', 1), 11);
  x[0].pop();
  assert.equal(valueAt(c, 'x', 1), 8);
});
