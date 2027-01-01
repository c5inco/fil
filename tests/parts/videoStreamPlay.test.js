import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../src/backend/video/edit.js';
import { Player } from '../../src/backend/video/player.js';
import { playsHere } from '../../src/backend/video/codecs.js';

globalThis.location = { origin: 'https://fil.test' };
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
globalThis.setInterval = () => 0;
globalThis.clearInterval = () => {};

class FakeVideo {
  constructor() {
    Object.assign(this, {
      dataset: {},
      on: {},
      attrs: {},
      readyState: 0,
      seeking: false,
      paused: true,
      playbackRate: 1,
      t: 0,
      error: null,
    });
  }
  get currentTime() {
    return this.t;
  }
  set currentTime(v) {
    this.t = v;
  }
  get src() {
    return this.attrs.src || '';
  }
  set src(v) {
    this.attrs.src = v;
  }
  get currentSrc() {
    return this.attrs.src || '';
  }
  removeAttribute(n) {
    delete this.attrs[n];
  }
  load() {
    this.readyState = 0;
  }
  addEventListener(type, fn) {
    (this.on[type] ||= []).push(fn);
  }
  fail(code = 4) {
    this.error = { code };
    for (const fn of this.on.error || []) fn();
  }
  pause() {
    this.paused = true;
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
}
const made = [];
globalThis.document = {
  createElement: () => {
    const v = new FakeVideo();
    made.push(v);
    return v;
  },
};

const STREAM = 'https://fil.test/fil-media/v/a';
function streamingStore() {
  const s = {
    whole: false,
    named: [],
    href: async (id) => 'blob:' + id,
    playHref: async () => (s.whole ? 'blob:a' : STREAM),
    playNow: () => (s.whole ? 'blob:a' : STREAM),
    hrefNow: () => (s.whole ? 'blob:a' : null),
    playIn: (v, href) => (v.src = href),
    cantPlay: (id, maybe) => s.named.push([id, !!maybe]),
    thumbsNow: () => ({ step: 1, list: [] }),
    posterNow: () => null,
    imageNow: () => null,
    onScreen() {},
    audioContext: () => ({
      currentTime: 0,
      state: 'running',
      resume: async () => {},
      sampleRate: 48000,
    }),
    soundNow: () => null,
    soundOf: async () => null,
    part: async () => null,
  };
  return s;
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const edit = () => ({
  ...E.newEdit(),
  clips: [
    {
      id: 'c',
      kind: 'video',
      track: 'v1',
      asset: 'a',
      at: 0,
      dur: 10,
      in: 0,
      len: 100,
    },
  ],
});

test('GPU playback shares synchronized copies but keeps retimed layers independent', () => {
  const player = new Player({ store: streamingStore() });
  const timeline = edit();
  const [base] = timeline.clips;
  const copy = { ...base, id: 'copy', track: 'v2', ov: true, scale: 0.3 };
  const slow = { ...copy, id: 'slow', track: 'v3', speed: 0.5 };
  timeline.tracks.unshift(
    { id: 'v2', kind: 'video' },
    { id: 'v3', kind: 'video' },
  );
  timeline.clips.push(copy, slow);
  player.setEdit(timeline);
  for (const v of player.videos.values())
    Object.assign(v, {
      readyState: 2,
      videoWidth: 7680,
      videoHeight: 4320,
      away: false,
    });
  player.preview = { gpu: { close() {} } };
  // Even at time zero, where the retimed copy momentarily coincides.
  player.follow(0);
  assert.equal(player.media(copy, 0).img, player.media(base, 0).img);
  assert.notEqual(player.media(slow, 0).img, player.media(base, 0).img);
  player.destroy();
});

test('only playback uses a prepared inset; pause and failed playback restore the original', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => (key === 'fil.webgpuProxies' ? '1' : null) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const store = streamingStore();
  store.insetBlob = async () => new Blob(['preview']);
  const player = new Player({ store });
  const timeline = edit();
  const clip = timeline.clips[0];
  Object.assign(clip, { ov: true, scale: 0.29 });
  player.setEdit(timeline);
  player.preview = { gpu: { close() {} } };
  const full = player.videos.get(clip.id);
  Object.assign(full, {
    videoWidth: 7680,
    videoHeight: 4320,
    duration: 6,
    readyState: 2,
  });
  player.seek(1);
  await tick();
  assert.equal(full.src, STREAM);
  await player.play();
  player.follow(1);
  const preview = player.videos.get(clip.id);
  assert.match(preview.src, /^blob:/);
  player.pause();
  assert.equal(player.videos.get(clip.id), full);
  await player.play();
  player.follow(1);
  player.videos.get(clip.id).fail();
  player.follow(1.1);
  assert.equal(player.videos.get(clip.id), full);
  assert.deepEqual(store.named, []);
  player.destroy();
});

test('a video cut off as it plays its file as it comes starts again, not “can’t play”', async () => {
  const store = streamingStore();
  const player = new Player({ store });
  player.setEdit(edit());
  await tick();
  const v = player.videos.get('c');
  assert.equal(v.src, STREAM);
  v.fail(4);
  assert.equal(v.src, '', 'let go of its answer');
  assert.deepEqual(
    store.named,
    [['a', true]],
    'only asked whether its codec is one that can’t be decoded',
  );
  player.fill(v);
  assert.equal(v.src, STREAM);
  v.fail(4);
  player.fill(v);
  v.fail(4);
  player.fill(v);
  assert.equal(v.src, '', 'waits for the file');
  store.whole = true;
  player.fill(v);
  assert.equal(v.src, 'blob:a');
  v.fail(4);
  assert.deepEqual(store.named.at(-1), ['a', false]);
  player.destroy();
});

test('a video’s size read as it came and cut off is read again once it’s here, not taken as none', async () => {
  const { MediaStore } = await import('../../src/backend/video/media.js');
  const store = new MediaStore({ url: () => null });
  let here = null;
  store.blob = () => new Promise((done) => (here = done));
  let cutOff = true;
  store.playHref = async () => (cutOff ? STREAM : 'blob:m');
  store.playIn = (el, href) => {
    el.src = href;
    setTimeout(() =>
      cutOff
        ? el.onerror()
        : (Object.assign(el, {
            videoWidth: 1920,
            videoHeight: 1080,
            duration: 205,
          }),
          el.onloadedmetadata()),
    );
  };
  assert.equal(store.metaNow('m', 'video'), null);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(
    store.metaNow('m', 'video'),
    null,
    'not a file with no picture and no length',
  );
  cutOff = false;
  here();
  await new Promise((r) => setTimeout(r, 20));
  store.metaNow('m', 'video');
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(store.metaNow('m', 'video'), { w: 1920, h: 1080, len: 205 });
  store.dispose();
});

test('only a codec this browser can’t decode is named', () => {
  assert.equal(playsHere('H.264'), true);
  assert.equal(playsHere(null), true, 'not told: taken as playable');
  assert.equal(playsHere('ProRes 422'), false);
  assert.equal(playsHere('ProRes 4444'), false);
});
