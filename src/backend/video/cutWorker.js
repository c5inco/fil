import { cutLoad, maskOf } from './cutout.js';

// Each worker keeps its own segmenter. The exporter draws and encodes
// frames in order, falling back to the original frame if no mask arrives.
const ready = cutLoad();
self.onmessage = async ({ data: image }) => {
  try {
    const mask = (await ready) && maskOf(image, image.width, image.height);
    const bitmap = mask?.transferToImageBitmap();
    if (bitmap) self.postMessage(bitmap, [bitmap]);
    else self.postMessage(null);
  } catch {
    self.postMessage(null);
  } finally {
    image.close();
  }
};
