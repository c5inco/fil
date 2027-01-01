import { useEffect, useSyncExternalStore } from 'react';

export function gpuPreference() {
  try {
    const saved = localStorage.getItem('fil.webgpuTimeline');
    if (saved === '0') return 'off';
    // Keep the old cutout-only experiment for browsers that chose it.
    if (saved == null && localStorage.getItem('fil.webgpuCuts') === '1')
      return 'cuts';
  } catch {
    // Storage can be blocked even when the browser supports WebGPU.
  }
  return 'auto';
}

let probe, available;
const listeners = new Set();
function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function report(ok) {
  if (available === ok) return;
  available = ok;
  for (const fn of listeners) fn();
}

export function timelineEnabled() {
  return (
    available !== false &&
    typeof globalThis.navigator?.gpu?.requestAdapter === 'function' &&
    typeof VideoFrame === 'function' &&
    typeof OffscreenCanvas === 'function' &&
    gpuPreference() === 'auto'
  );
}

// A browser may expose WebGPU but have no adapter, only a software adapter,
// or no way to present a frame. Share the result across playback and export.
async function detect() {
  const adapter = await navigator.gpu.requestAdapter();
  if (
    !adapter ||
    adapter.info?.isFallbackAdapter ||
    adapter.isFallbackAdapter ||
    !new OffscreenCanvas(1, 1).getContext('webgpu')
  )
    return null;
  const device = await adapter.requestDevice();
  if (!device.importExternalTexture || device.adapterInfo?.isFallbackAdapter) {
    device.destroy();
    return null;
  }
  return device;
}

export function disableTimeline() {
  report(false);
}

export function timelineDevice() {
  if (!timelineEnabled()) return null;
  return (probe ??= detect()
    .catch(() => null)
    .then((device) => {
      device?.lost.then(disableTimeline);
      report(!!device);
      return device;
    }));
}

// Don't acquire a device on other screens. While the probe is pending,
// hold new library conversions, but don't offer GPU-only options yet.
export function useTimelineEnabled(active = true) {
  const ready = useSyncExternalStore(subscribe, () => available);
  const enabled = active && timelineEnabled();
  useEffect(() => {
    if (enabled) timelineDevice();
  }, [enabled]);
  return enabled && ready;
}
