import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { origin: 'https://fil.test' };
globalThis.localStorage = (() => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
})();
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
globalThis.fetch = async () =>
  new Response(new Blob([new Uint8Array(10)], { type: 'video/mp4' }));

const { codecsFor, madeMatch, renderEdit } =
  await import('../../src/backend/video/render.js');
const { MediaStore, sceneKey } =
  await import('../../src/backend/video/media.js');
const { SCENE_DRAWN } = await import('../../src/backend/video/scene.js');

test('timelines use hardware by default, respect opt-out and fall back after device loss', async (t) => {
  const { timelineMode } =
    await import('../../src/backend/video/timelineGpu.js');
  // Each page keeps its detection result until reload.
  const hardware =
    await import('../../src/backend/video/timelineEnabled.js?hardware');
  const software =
    await import('../../src/backend/video/timelineEnabled.js?software');
  const edit = { clips: [{ kind: 'video', asset: 'a', cut: 'remove' }] };
  const { promise: lost, resolve: lose } = Promise.withResolvers();
  const device = { lost, importExternalTexture() {} };
  const gpu = {
    requestAdapter: async () => ({ requestDevice: async () => device }),
  };
  const previous = [
    globalThis.VideoFrame,
    globalThis.OffscreenCanvas,
    navigator.gpu,
  ];
  t.after(() => {
    [globalThis.VideoFrame, globalThis.OffscreenCanvas, navigator.gpu] =
      previous;
    localStorage.removeItem('fil.webgpuTimeline');
    localStorage.removeItem('fil.webgpuCuts');
  });
  globalThis.VideoFrame = class {};
  globalThis.OffscreenCanvas = class {
    getContext(type) {
      return type === 'webgpu' ? {} : null;
    }
  };
  navigator.gpu = undefined;
  assert.equal(timelineMode(edit), null);
  navigator.gpu = {
    requestAdapter: async () => ({
      info: { isFallbackAdapter: true },
      requestDevice: async () => device,
    }),
  };
  assert.equal(await software.timelineDevice(), null);
  navigator.gpu = gpu;
  assert.equal(timelineMode(edit), 'cuts');
  assert.equal(await hardware.timelineDevice(), device);
  localStorage.setItem('fil.webgpuTimeline', '0');
  assert.equal(timelineMode(edit), null);
  assert.equal(await hardware.timelineDevice(), null);
  localStorage.removeItem('fil.webgpuTimeline');
  localStorage.setItem('fil.webgpuCuts', '1');
  assert.equal(timelineMode(edit), null);
  localStorage.setItem('fil.webgpuTimeline', '1');
  assert.equal(timelineMode(edit), 'cuts');
  lose();
  await lost;
  assert.equal(hardware.timelineEnabled(), false);
  assert.equal(await hardware.timelineDevice(), null);
});

test('the GPU stack samples retimed video in lane order and leaves the title on top', async () => {
  const { videoStack } = await import('../../src/backend/video/timelineGpu.js');
  const clip = { kind: 'video', asset: 'a', at: 0, dur: 5 };
  const background = { ...clip, id: 'base', track: 'b', cut: 'blur' };
  const inset = {
    ...clip,
    id: 'inset',
    track: 'i',
    at: 1,
    in: 3,
    speed: 0.5,
    cut: 'remove',
  };
  const title = {
    kind: 'text',
    track: 't',
    id: 'title',
    text: 'Film',
    at: 0,
    dur: 4,
  };
  const stack = (order, base = background) =>
    videoStack(
      {
        ratio: '16:9',
        tracks: order.map((id) => ({
          id,
          kind: id === 't' ? 'text' : 'video',
        })),
        clips: [inset, title, base],
      },
      2,
      (c, time) => ({ img: { width: 640, height: 360, time }, w: 640, h: 360 }),
    );
  const lanes = ['t', 'i', 'b'];
  const { layers, overlays } = stack(lanes);
  assert.deepEqual(
    layers.map((l) => [l.cut, l.img.time]),
    [
      ['blur', 2],
      ['remove', 3.5],
    ],
  );
  assert.deepEqual(
    overlays.map((s) => s.clip.id),
    ['title'],
  );
  assert.equal(stack(['i', 't', 'b']), null);
  assert.equal(stack(lanes, { ...background, tm: 'brightness' }), null);
  const mixed = {
    ratio: '16:9',
    tracks: [
      { id: 'i', kind: 'video' },
      { id: 'photo', kind: 'image' },
      { id: 'b', kind: 'video' },
    ],
    clips: [
      background,
      { ...clip, kind: 'image', id: 'card', track: 'photo' },
      inset,
    ],
  };
  // An image the GPU cannot import must not get moved above the subject.
  assert.equal(
    videoStack(mixed, 2, () => ({
      img: { width: 64, height: 36 },
      w: 64,
      h: 36,
    })),
    null,
  );
  const blurred = stack(lanes, {
    ...background,
    cut: null,
    scale: 0.5,
    keys: {
      blur: [
        [0, 1],
        [4, 5],
      ],
    },
    fx: [
      { t: 'blur', b: 8 },
      { t: 'blur', b: 14, off: true },
    ],
  });
  assert.equal(blurred.layers[0].sigma, 5);
  const cropped = stack(lanes, {
    ...background,
    cut: 'remove',
    crop: [0.125, 0.1, 0.75, 0.9],
    mask: 'round',
    cutBg: { c: '#143255', c2: '#bf3973' },
    fx: [
      { t: 'retro', v: 42 },
      { t: 'vignette', v: -30, s: 61, f: 20 },
    ],
  }).layers[0];
  assert.deepEqual(cropped.origin, [80, 36]);
  assert.deepEqual([cropped.width, cropped.height], [400, 288]);
  assert.equal(cropped.crop, null, 'do not crop the segmented result again');
  assert.equal(cropped.mask, 'round');
  assert.equal(cropped.backdrop.c2, '#bf3973');
  assert.deepEqual(
    cropped.fx.map((e) => e[1]),
    [42, -30],
  );
  assert.equal(
    stack(lanes, { ...background, cut: 'remove', cutBg: { asset: 'image' } }),
    null,
  );
  const film = stack(lanes, {
    ...background,
    cut: null,
    speed: 0.5,
    in: 3,
    fx: [{ t: 'grain', v: 12, s: 4 }],
  });
  assert.deepEqual(film.layers[0].fx[0].slice(1), [12, 4, 120]);
  assert.equal(
    stack(lanes, { ...background, cut: null, fx: [{ t: 'sharpen', v: 12 }] }),
    null,
  );
});

test('GPU transitions hold the incoming frame and clip in output coordinates at 8K', async () => {
  const { videoStack } = await import('../../src/backend/video/timelineGpu.js');
  const { newEdit } = await import('../../src/backend/video/edit.js');
  const clip = { kind: 'video', track: 'v1', asset: 'a', dur: 2, len: 10 };
  const stack = (type, t) =>
    videoStack(
      {
        ...newEdit({ ratio: '16:9', fps: 60 }),
        clips: [
          { ...clip, id: 'a', at: 0 },
          { ...clip, id: 'b', at: 2, in: 5, x: 125, trans: { type, dur: 1 } },
        ],
      },
      t,
      (_, time) => ({
        img: { displayWidth: 7680, displayHeight: 4320, time },
        w: 7680,
        h: 4320,
      }),
    );
  const [a, b] = stack('wipe', 1.75).layers;
  assert.equal(a.img.time, 1.75);
  assert.equal(b.img.time, 5);
  assert.deepEqual(
    b.clipRect.map((v) => +v.toFixed(3)),
    [0, 0, 0.146, 1],
  );
  assert.ok(Math.abs(stack('iris', 2).layers[1].clipCircle - 0.5) < 1e-6);
  assert.ok(stack('black', 2).layers[1].dip.a > 0.999);
  for (const [type, expected] of [
    ['blur', 20],
    ['whip', 46],
  ]) {
    const { layers } = stack(type, 2);
    assert.equal(layers.length, 2);
    for (const l of layers) assert.ok(Math.abs(l.sigma - expected) < 1e-6);
  }
});

test('direct export keeps held decoder frames alive and releases lookahead on stop', async (t) => {
  const { Frames } = await import('../../src/backend/video/render.js');
  const closed = [];
  const samples = [0, 0.04, 0.08].map((timestamp) => ({
    timestamp,
    toVideoFrame: () => ({
      timestamp,
      close: () => closed.push(`frame ${timestamp}`),
    }),
    close: () => closed.push(`sample ${timestamp}`),
  }));
  const track = {
    codec: 'avc',
    canDecode: () => true,
    getDisplayWidth: () => 7680,
    getDisplayHeight: () => 4320,
    canBeTransparent: () => false,
    getRotation: () => 0,
    getFlip: () => false,
    hasHighDynamicRange: () => false,
  };
  const mb = {
    Input: class {
      getPrimaryVideoTrack() {
        return track;
      }
    },
    BlobSource: class {},
    VideoSampleSink: class {
      samples() {
        return samples.values();
      }
    },
  };
  if (!globalThis.VideoFrame) {
    globalThis.VideoFrame = class {};
    t.after(() => {
      delete globalThis.VideoFrame;
    });
  }
  const frames = new Frames(
    mb,
    { blob: () => new Blob() },
    { kind: 'video', asset: 'x', at: 0, dur: 2, scale: 0.32 },
    3840,
    2160,
    {},
    { direct: true },
  );
  const first = await frames.at(0);
  assert.equal((await frames.at(0.039)).img, first.img);
  assert.deepEqual(closed, []);
  assert.equal((await frames.at(0.04)).img.timestamp, 0.04);
  assert.deepEqual(closed.sort(), ['frame 0', 'sample 0']);
  frames.close();
  assert.deepEqual(closed.sort(), [
    'frame 0',
    'frame 0.04',
    'sample 0',
    'sample 0.04',
    'sample 0.08',
  ]);
});

test('audio checks accept delays up to the limit in either direction', async () => {
  const { alike } = await import('../../src/backend/video/soundMatch.js');
  const x = new Float32Array(503);
  x[120] = 1;
  for (const lag of [0, 5, 40]) {
    for (const shift of [-lag - 1, -lag, 0, lag, lag + 1]) {
      const y = new Float32Array(517);
      y[120 + shift] = 1;
      assert.equal(alike(x, y, lag), Math.abs(shift) <= lag ? 1 : 0);
    }
  }
});

test('checking simultaneous sounds still identifies the omitted clip', async (t) => {
  // Two equally loud, distinct signals. This mixer only needs to sum
  // full-length, unity-gain clips already aligned to the check window.
  const signal = (data) => ({ duration: 2, getChannelData: () => data });
  const a = Float32Array.from({ length: 96000 }, (_, i) => Math.sin(i * 0.1));
  const b = a.map((_, i) => Math.cos(i * 0.23));
  globalThis.OfflineAudioContext = class {
    data = new Float32Array(a.length);
    createBufferSource() {
      const { data } = this;
      return {
        playbackRate: {},
        connect: (g) => g,
        start() {
          const d = this.buffer.getChannelData(0);
          for (let i = 0; i < d.length; i++) data[i] += d[i];
        },
      };
    }
    createGain() {
      return {
        connect() {},
        gain: {
          cancelScheduledValues() {},
          setValueAtTime() {},
          linearRampToValueAtTime() {},
        },
      };
    }
    startRendering() {
      return signal(this.data);
    }
  };
  t.after(() => {
    delete globalThis.OfflineAudioContext;
  });
  const edit = {
    tracks: [{ id: 'a1', kind: 'audio' }],
    clips: ['a', 'b'].map((id) => ({
      id,
      asset: id,
      kind: 'audio',
      track: 'a1',
      at: 0,
      dur: 2.6,
    })),
  };
  const store = {
    stretch: async (id, at) => ({ at, buf: signal(id === 'a' ? a : b) }),
    madeSound: async (data) => ({
      stretch: async () => signal(data),
      close() {},
    }),
  };
  const both = await madeMatch(
    edit,
    store,
    a.map((x, i) => x + b[i]),
  );
  assert.deepEqual(both, { judged: 2, of: 2, unlike: [] });
  const missing = await madeMatch(edit, store, b);
  assert.equal(missing.judged, 2);
  assert.equal(missing.unlike.find((w) => w.clip === 'a')?.verdict, 'missing');
});

test('cutout refinement clips both sides of a narrow picture', async () => {
  const { refineMask } = await import('../../src/backend/video/cutout.js');
  // With a flat guide the filter takes two box means. A radius of one
  // first gives [1/2, 1/3, 0, 0, 0]; a wider window sees the whole row.
  const p = Float32Array.of(1, 0, 0, 0, 0);
  const guide = new Float32Array(5);
  const row = refineMask(p, guide, 5, 1, 1);
  for (const [i, value] of [5 / 12, 5 / 18, 1 / 9, 0, 0].entries())
    assert.ok(Math.abs(row[i] - value) < 1e-6);
  assert.deepEqual(
    refineMask(p, guide, 5, 1, 6),
    new Float32Array(5).fill(0.2),
  );
});

test('a prepared cutout must match the look requested for this draw', async () => {
  const { cutLayer } = await import('../../src/backend/video/cutout.js');
  const composite = { canvas: {}, blur: 42 };
  const layer = (clip, options) =>
    cutLayer(clip, 320, 180, null, { composite, blur: 42, ...options });
  const blur = { cut: 'blur' };
  assert.equal(layer(blur), composite.canvas);
  assert.equal(layer(blur, { blur: 21 }), null);
  assert.equal(layer(blur, { plain: () => {} }), null);
  assert.equal(layer({ cut: 'remove', person: true }), null);
  composite.blur = 0;
  assert.equal(layer({ cut: 'remove' }), composite.canvas);
  assert.equal(layer({ cut: 'remove', cutBg: { c: '#123456' } }), null);
});

test('cutouts keep frame order and fall back without losing queued frames', async (t) => {
  const { cutQueue } = await import('../../src/backend/video/cutQueue.js');
  const send = [];
  const closed = [];
  const post = (id) => send[id]({ data: { id, close: () => closed.push(id) } });
  globalThis.createImageBitmap = async (id) => ({ id });
  globalThis.Worker = class {
    postMessage({ id }) {
      send[id] = this.onmessage;
      if (id === 1) {
        post(1);
        post(0);
      }
      if (id === 3) this.onerror();
    }
    terminate() {}
  };
  t.after(() => {
    delete globalThis.Worker;
    delete globalThis.createImageBitmap;
  });
  const queue = cutQueue(2, async (img) => ({ target: { img } }), 5);
  try {
    for (let i = 0; i < 5; i++) {
      const { target } = await queue.take((mask) => mask);
      assert.equal(target.img, i);
      assert.equal(target.prepared?.id, i < 2 ? i : undefined);
    }
  } finally {
    queue.close();
  }
  assert.deepEqual(closed, [0, 1]);
});

const browser = ({ video = 'avc', audio = 'aac' } = {}) => ({
  getFirstEncodableVideoCodec: async () => video,
  getFirstEncodableAudioCodec: async () => audio,
});

test('an export with sound where the browser can’t encode it stops, saying so', async () => {
  await assert.rejects(
    codecsFor(browser({ audio: null }), {
      width: 1920,
      height: 1080,
      bitrate: 8e6,
      sound: true,
    }),
    /can’t make the video’s sound, so it would come out silent/,
  );
  assert.deepEqual(
    await codecsFor(browser({ audio: null }), {
      width: 1920,
      height: 1080,
      bitrate: 8e6,
      sound: false,
    }),
    { vcodec: 'avc', acodec: null },
  );
  assert.deepEqual(
    await codecsFor(browser({ audio: 'opus' }), {
      width: 1920,
      height: 1080,
      bitrate: 8e6,
      sound: true,
    }),
    { vcodec: 'avc', acodec: 'opus' },
  );
  await assert.rejects(
    codecsFor(browser({ video: null }), {
      width: 1920,
      height: 1080,
      bitrate: 8e6,
      sound: false,
    }),
    /can’t make videos/,
  );
});

test('an export keeps the editor’s files until it’s done, closed or not', async () => {
  const s = new MediaStore({
    url: (id) => `https://files.test/${id}`,
    asset: () => null,
  });
  const letGo = s.hold();
  assert.ok(s.held);
  s.dispose();
  assert.ok(!s.gone);
  assert.ok(s.closing);
  letGo();
  letGo();
  assert.equal(s.gone, true);
  assert.ok(!s.held);
  const t = new MediaStore({
    url: (id) => `https://files.test/${id}`,
    asset: () => null,
  });
  t.dispose();
  assert.equal(t.gone, true);
});

test('renderEdit holds its store while it runs, and lets go however it ends', async () => {
  const calls = [];
  const store = {
    hold: () => (calls.push('hold'), () => calls.push('let go')),
  };
  await assert.rejects(
    renderEdit({ ratio: '16:9', fps: 30, tracks: [], clips: [] }, { store }),
    /Add a clip/,
  );
  assert.deepEqual(calls, ['hold', 'let go']);
});

test('a scene is kept by a name with how scenes are drawn in it', () => {
  assert.equal(
    sceneKey('s1', 1920, 1080, 30),
    `s1@1920x1080@30@d${SCENE_DRAWN}`,
  );
  assert.notEqual(sceneKey('s1', 1920, 1080, 30), 's1@1920x1080@30');
});

test('an export bigger than the edit’s frame has its scenes drawn at its size, then the edit’s again', () => {
  const s = new MediaStore({
    url: (id) => `https://files.test/${id}`,
    asset: () => null,
  });
  const edit = { ratio: '16:9', fps: 30, tracks: [], clips: [] };
  s.noteScenes(edit);
  assert.deepEqual([s.sceneSize.w, s.sceneSize.h], [1920, 1080]);
  const back = s.scenesAtLeast(3840, 2160);
  s.noteScenes(edit);
  assert.deepEqual([s.sceneSize.w, s.sceneSize.h], [3840, 2160]);
  assert.deepEqual(s.sceneSize.lay, { w: 1920, h: 1080 });
  assert.equal(
    sceneKey('s1', 3840, 2160, 30, s.sceneSize.lay),
    `s1@3840x2160@30@d${SCENE_DRAWN}@from1920x1080`,
  );
  assert.equal(
    sceneKey('s1', 1920, 1080, 30, { w: 1920, h: 1080 }),
    sceneKey('s1', 1920, 1080, 30),
  );
  s.scenesAtLeast(1280, 720)();
  back();
  assert.deepEqual([s.sceneSize.w, s.sceneSize.h], [1920, 1080]);
  s.dispose();
});
