import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import sharp from 'sharp';
import {
  effectsPicture,
  fxRaster,
  rasterFx,
} from '../../server/imageEffects.js';
import { parallelSoft } from '../../server/imageEffectsWorker.js';
import { lookEffects } from '../../src/backend/effects.js';

const soft = lookEffects('soft', 1920);

test('Soft matches the separate 16-bit passes, including alpha and adjusted amounts', () => {
  const w = 32771;
  for (const n of [3, 4]) {
    const pixels = Buffer.alloc(w * n);
    let seed = 761;
    for (let i = 0; i < pixels.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pixels[i] = seed >>> 24;
    }
    const original = Buffer.from(pixels);
    for (const list of [
      soft,
      [
        { t: 'contrast', v: '38.26' },
        { t: 'invert', off: true },
        { t: 'highlights', v: 180 },
        { t: 'blur', b: 2 },
        { t: 'shadows', v: -78.13 },
      ],
      [
        { t: 'contrast' },
        { t: 'highlights', v: -100 },
        { t: 'shadows', v: null },
      ],
      [soft[0], soft[2], soft[1]],
      [...soft, { t: 'brightness', v: 15 }],
      [soft[0], { ...soft[1], off: true }, soft[2]],
    ]) {
      const p = Uint16Array.from(original, (v) => v * 257);
      const expected = fxRaster(p, w, 1, list, { n }).map((v) =>
        Math.round(v / 257),
      );
      assert.deepEqual(rasterFx(pixels, w, 1, n, list), Buffer.from(expected));
      assert.deepEqual(pixels, original);
    }
  }
});

test('large Soft pictures keep every JPEG byte across uneven worker slices', async () => {
  const original = readFileSync(
    new URL('../../assets/preview.jpg', import.meta.url),
  );
  const jpeg = await sharp(original)
    .resize(2001, 2011)
    .jpeg({ quality: 95 })
    .toBuffer();
  // A fourth, identity pass takes the ordinary path through fxRaster.
  const expected = await effectsPicture(jpeg, [
    ...soft,
    { t: 'brightness', v: 0 },
  ]);
  const made = await effectsPicture(jpeg, soft);
  assert.deepEqual(made, expected);
});

test('an early worker exit retries from the original pixels and the next call still works', async (t) => {
  const pixels = Buffer.alloc(101 * 4).fill(Buffer.from([14, 190, 112, 32]));
  const expected = rasterFx(pixels, 101, 1, 4, soft);
  const amounts = soft.map((e) => e.v);
  t.mock.method(
    Worker.prototype,
    'postMessage',
    function () {
      void this.terminate();
    },
    { times: 1 },
  );
  assert.deepEqual(await parallelSoft(pixels, 4, amounts), expected);
  assert.deepEqual(await parallelSoft(pixels, 4, amounts), expected);
});
