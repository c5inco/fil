import { cutLoad, maskOf } from './cutout.js';

// Each worker keeps its own segmenter. The exporter draws and encodes
// frames in order, falling back to the original frame if no mask arrives.
const ready = cutLoad();
// Both masks are written from pixel arrays. Keep the scratch canvases
// CPU-backed so refining a mask doesn't read it back from the GPU.
const into = {
  small: new OffscreenCanvas(2, 2),
  mask: new OffscreenCanvas(2, 2),
};
for (const canvas of Object.values(into))
  canvas.getContext('2d', { willReadFrequently: true });
self.onmessage = async ({ data: image }) => {
  try {
    const mask =
      (await ready) &&
      maskOf(image, image.width, image.height, null, undefined, into);
    const bitmap = mask?.transferToImageBitmap();
    if (bitmap) self.postMessage(bitmap, [bitmap]);
    else self.postMessage(null);
  } catch {
    self.postMessage(null);
  } finally {
    image.close();
  }
};
