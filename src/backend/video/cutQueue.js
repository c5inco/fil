// Each lane has one frame at most. Keep the original canvas for compositing
// and as a fallback if the worker can't load the model or make the mask.
export function cutQueue(count, read, frames) {
  const pending = [];
  const workers = [];
  let failed = false,
    next = 0,
    current;
  function stop() {
    if (failed) return;
    failed = true;
    for (const worker of workers) {
      worker.terminate();
      worker.onmessage?.({ data: null });
    }
    workers.length = 0;
  }
  function prepare(frame, worker) {
    if (!frame || failed) return null;
    return new Promise((resolve) => {
      const timer = setTimeout(stop, 10000);
      worker.onmessage = ({ data }) => {
        clearTimeout(timer);
        worker.onmessage = null;
        resolve(data);
        if (!data && !failed) stop();
      };
      Promise.resolve()
        .then(() => createImageBitmap(frame.img))
        .then((bitmap) => {
          if (failed) return bitmap.close();
          try {
            worker.postMessage(bitmap, [bitmap]);
          } catch {
            bitmap.close();
            stop();
          }
        })
        .catch(stop);
    });
  }
  try {
    for (let i = 0; i < count; i++) {
      const worker = new Worker(new URL('./cutWorker.js', import.meta.url), {
        type: 'module',
      });
      worker.onerror = stop;
      workers.push(worker);
    }
  } catch {
    stop();
  }
  return {
    async take(wait) {
      current?.close();
      current = null;
      while (next < frames && pending.length < (failed ? 1 : count)) {
        const worker = workers[next % count];
        const frame = await read(next++);
        pending.push({ frame, mask: prepare(frame.target, worker) });
      }
      const { frame, mask } = pending[0];
      if (mask) frame.target.prepared = current = await wait(mask);
      pending.shift();
      return frame;
    },
    close() {
      stop();
      current?.close();
      for (const { mask } of pending) mask?.then((bitmap) => bitmap?.close());
    },
  };
}
