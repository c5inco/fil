/* The video played full screen (Stage.jsx): the stage made the screen's
   with the Fullscreen API (Safari's webkit one where that's all there
   is), and how sharp its picture is drawn there. */

/** Whether this browser can show an element full screen (an iPhone's
    Safari can't). */
export const canFull = (doc = globalThis.document) =>
  !!(doc && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled));
/** The element shown full screen, or null. */
export const fullNow = (doc = globalThis.document) =>
  (doc && (doc.fullscreenElement || doc.webkitFullscreenElement)) || null;

/** Shows `el` full screen (from a click or a key: browsers ask for one);
    whether it went. */
export async function enterFull(el) {
  const go = el?.requestFullscreen || el?.webkitRequestFullscreen;
  if (!go) return false;
  try {
    // (Safari's older one returns nothing.)
    await go.call(el);
    return true;
  } catch {
    return false;
  }
}
/** Back from full screen, when it is. */
export function leaveFull(doc = globalThis.document) {
  if (!fullNow(doc)) return;
  const go = doc.exitFullscreen || doc.webkitExitFullscreen;
  try {
    go?.call(doc)?.catch?.(() => {});
  } catch {
    /* already left */
  }
}
/** `fn` each time something goes full screen or comes back; what it
    returns stops that. */
export function onFull(fn, doc = globalThis.document) {
  doc.addEventListener('fullscreenchange', fn);
  doc.addEventListener('webkitfullscreenchange', fn);
  return () => {
    doc.removeEventListener('fullscreenchange', fn);
    doc.removeEventListener('webkitfullscreenchange', fn);
  };
}

/** The stage canvas's pixels for frame `F` (the edit's own size) shown
    `bw` CSS pixels wide on a screen of `dpr` pixels to one: on the page,
    the screen's pixels up to twice as many, no more than its own size;
    `full` screen, fit the display up to 4K (8K on the WebGPU timeline). */
export function drawSize(F, bw, dpr = 1, full = false, gpu = false) {
  const [long, short] = gpu ? [7680, 4320] : [3840, 2160];
  const s = full
    ? Math.min(
        (bw * dpr) / F.w,
        gpu ? 4 : dpr,
        long / Math.max(F.w, F.h),
        short / Math.min(F.w, F.h),
      )
    : Math.min(1, (bw * Math.min(2, dpr)) / F.w);
  return {
    w: Math.max(2, Math.round(F.w * s)),
    h: Math.max(2, Math.round(F.h * s)),
  };
}
