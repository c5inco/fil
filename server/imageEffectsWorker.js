import { availableParallelism } from 'node:os';
import { parentPort, Worker, workerData } from 'node:worker_threads';

const unit = (x) => Math.max(0, Math.min(1, x));
const smooth = (t) => t * t * (3 - 2 * t);
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const to16 = (x) => Math.floor(unit(x) * 65535 + 0.5);
const quantize = (x) => to16(x) / 65535;
const byte = (x) => Math.floor(to16(x) / 257 + 0.5);

/** Soft's three passes in one walk through RGB or RGBA. Keep fxRaster's
    16-bit rounding after each, including before reading luma again. */
export function softPixels(
  src,
  n,
  [contrast, highlights, shadows],
  dst = Buffer.alloc(src.length),
) {
  const m = 1 + contrast / 100;
  const lut = new Float64Array(256);
  for (let i = 0; i < lut.length; i++)
    lut[i] = quantize((i / 255 - 0.5) * m + 0.5);
  for (let i = 0; i < src.length; i += n) {
    let r = lut[src[i]],
      g = lut[src[i + 1]],
      b = lut[src[i + 2]];
    const a =
      (highlights / 100) * smooth(unit((luma(r, g, b) - 0.35) / 0.65)) * 0.35;
    r = quantize(r + a);
    g = quantize(g + a);
    b = quantize(b + a);
    const d = (shadows / 100) * (1 - smooth(unit(luma(r, g, b) / 0.6))) * 0.35;
    dst[i] = byte(r + d);
    dst[i + 1] = byte(g + d);
    dst[i + 2] = byte(b + d);
    if (n === 4) dst[i + 3] = src[i + 3];
  }
  return dst;
}

if (workerData === 'fil:soft')
  parentPort.on('message', ({ pixels, n, amounts }) => {
    softPixels(pixels, n, amounts, pixels);
    parentPort.postMessage(null);
  });

const pool = new Set();
let busy = false,
  timer;
function stop() {
  for (const worker of pool) worker.terminate();
  pool.clear();
}

function stripe(worker, pixels, n, amounts) {
  return new Promise((resolve, reject) => {
    worker.ref();
    worker.once('exit', reject);
    worker.once('message', () => {
      worker.off('exit', reject);
      worker.unref();
      resolve();
    });
    worker.postMessage({ pixels, n, amounts });
  });
}

/** One large picture at a time uses the pool. Each worker edits its own
    slice of a shared copy, so we can start over if a worker fails. */
export async function parallelSoft(src, n, amounts) {
  const count = Math.min(6, availableParallelism() - 1);
  if (busy || count < 2) return softPixels(src, n, amounts);
  busy = true;
  clearTimeout(timer);
  try {
    while (pool.size < count) {
      const worker = new Worker(new URL(import.meta.url), {
        workerData: 'fil:soft',
        execArgv: [],
      });
      worker.on('error', () => worker.terminate());
      worker.once('exit', () => pool.delete(worker));
      pool.add(worker);
    }
    const pixels = new Uint8Array(new SharedArrayBuffer(src.length));
    pixels.set(src);
    const offset = (i) => n * Math.floor((i * (src.length / n)) / pool.size);
    timer = setTimeout(stop, 10_000);
    await Promise.all(
      Array.from(pool, (worker, i) =>
        stripe(worker, pixels.subarray(offset(i), offset(i + 1)), n, amounts),
      ),
    );
    return Buffer.from(pixels.buffer);
  } catch {
    stop();
    return softPixels(src, n, amounts);
  } finally {
    busy = false;
    clearTimeout(timer);
    timer = setTimeout(stop, 30_000).unref();
  }
}
