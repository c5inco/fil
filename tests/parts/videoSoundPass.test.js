import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../src/backend/video/edit.js';
import {
  DUCK,
  audibleOf,
  duckOf,
  gainPoints,
  heard,
  mixPlan,
  roleOf,
  soundOf,
  spokenOf,
} from '../../src/backend/video/mix.js';
import {
  CEILING,
  gainFor,
  limiter,
  loudOf,
  loudnessMeter,
} from '../../src/backend/video/loudness.js';

const edit = (clips) => ({
  ...E.newEdit(),
  tracks: [
    { id: 'v1', kind: 'video' },
    { id: 'a1', kind: 'audio' },
    { id: 'a2', kind: 'audio' },
  ],
  clips,
});
const clip = (o) => ({
  kind: 'audio',
  track: 'a1',
  at: 0,
  dur: 10,
  asset: 'f-' + o.id,
  ...o,
});
function at(points, t) {
  for (let i = 0; i < points.length - 1; i++) {
    const [t0, g0] = points[i],
      [t1, g1] = points[i + 1];
    if (t >= t0 && t <= t1)
      return t1 > t0 ? g0 + ((g1 - g0) * (t - t0)) / (t1 - t0) : g1;
  }
  return points.at(-1)[1];
}
const near = (a, b, d = 1e-3) =>
  assert.ok(Math.abs(a - b) <= d, `${a} isn't ${b}`);

test('a sound is a voice, music or an effect, by what made it and how it sounds', () => {
  const models = {
    'f-m': 'elevenlabs/music/music_v2_5',
    'f-l': 'google/lyria-4',
    'f-v': 'elevenlabs/tts/eleven_v3',
    'f-s': 'elevenlabs/sound/eleven_text_to_sound_v2',
    'f-g': 'google/veo-3.1',
  };
  const quiet = {
    'f-talk': { v: 1, len: 10, q: [2, 3, 5, 6] },
    'f-song': { v: 1, len: 10, q: [0, 0.2] },
    'f-none': null,
  };
  const info = {
    model: (id) => models[id],
    quiet: (id) => quiet[id],
    words: (id) => id === 'f-said',
  };
  const role = (o) => roleOf(clip(o), info);
  assert.equal(role({ id: 'm' }), 'music');
  assert.equal(role({ id: 'l' }), 'music');
  assert.equal(role({ id: 'v' }), 'voice');
  assert.equal(role({ id: 's' }), 'effect');
  assert.equal(role({ id: 'k', asset: 'kit:3/sfx/whoosh.mp3' }), 'effect');
  assert.equal(role({ id: 'cam', kind: 'video' }), 'voice');
  assert.equal(role({ id: 'g', kind: 'video' }), 'effect');
  assert.equal(
    role({ id: 'r', rec: 'screen', kind: 'video', asset: 'f-g' }),
    'voice',
  );
  assert.equal(role({ id: 'said' }), 'voice');
  assert.equal(role({ id: 'talk' }), 'voice');
  assert.equal(role({ id: 'song' }), 'music');
  assert.equal(role({ id: 'none' }), 'effect');
  assert.equal(role({ id: 'new' }), null);
  assert.equal(role({ id: 'm', role: 'voice' }), 'voice');
  assert.equal(duckOf({}, 'music'), DUCK);
  assert.equal(duckOf({}, 'voice'), null);
  assert.equal(duckOf({ duck: false }, 'music'), null);
  assert.equal(duckOf({ duck: 0.5 }, 'effect'), 0.5);
  assert.equal(duckOf({ duck: 5 }, 'music'), 0.9);
});

test('music goes quieter while a voice speaks, and back up between sentences', () => {
  const voice = clip({ id: 'vo', track: 'a2', at: 2, dur: 10, asset: 'vo' });
  const music = clip({ id: 'mu', dur: 14, asset: 'mu' });
  const e = edit([music, voice]);
  const info = {
    model: (id) =>
      id === 'mu' ? 'elevenlabs/music/music_v2_5' : 'elevenlabs/tts/eleven_v3',
    quiet: (id) =>
      id === 'vo'
        ? { v: 1, len: 10, q: [2, 2.4, 4, 7] }
        : { v: 1, len: 14, q: [] },
  };
  const plan = mixPlan(e, info);
  assert.deepEqual(plan.spans, [
    [2, 6],
    [9, 12],
  ]);
  assert.equal(plan.levels.get('mu'), DUCK);
  assert.equal(plan.levels.has('vo'), false);
  const g = gainPoints(music, plan);
  near(at(g, 0), 1);
  near(at(g, 1.7), 1);
  near(at(g, 1.875), 1 - (1 - DUCK) / 2, 2e-2);
  near(at(g, 2), DUCK);
  near(at(g, 4.2), DUCK);
  near(at(g, 6.1), DUCK);
  near(at(g, 7.2), 1);
  near(at(g, 9), DUCK);
  near(at(g, 13.5), 1);
  assert.ok(gainPoints(voice, plan).every(([, v]) => v === 1));
  assert.equal(
    mixPlan(edit([{ ...music, duck: false }, voice]), info).levels.size,
    0,
  );
  assert.deepEqual(
    mixPlan(edit([music, { ...voice, mute: true }]), info).spans,
    [],
  );
  assert.deepEqual(
    mixPlan(e, {
      ...info,
      quiet: (id) => (id === 'vo' ? undefined : { v: 1, len: 14, q: [] }),
    }).spans,
    [[2, 12]],
  );
});

test('volume keyframes ease from one to the next, times fades and ducking', () => {
  const c = clip({
    id: 'k',
    vol: 1,
    keys: {
      vol: [
        [0, 1, 'linear'],
        [2, 0.5],
        [6, 0.5, 'hold'],
        [8, 1.5],
      ],
    },
    fadeOut: 1,
  });
  const g = gainPoints(c);
  near(at(g, 0), 1);
  near(at(g, 1), 0.75);
  near(at(g, 4), 0.5);
  near(at(g, 7.9), 0.5);
  near(at(g, 8.2), 1.5);
  near(at(g, 9.5), 0.75, 2e-2);
  near(at(g, 10), 0);
  const s = gainPoints(
    clip({
      id: 's',
      keys: {
        vol: [
          [0, 0],
          [4, 1],
        ],
      },
    }),
  );
  near(at(s, 1), 0.5 - Math.cos(Math.PI * 0.25) / 2, 5e-3);
  const e = edit([
    clip({
      id: 'z',
      vol: 0,
      keys: {
        vol: [
          [0, 0],
          [5, 1],
        ],
      },
    }),
  ]);
  assert.equal(heard(e, e.clips[0]), true);
  assert.equal(heard(e, { ...e.clips[0], keys: undefined }), false);
  const part = gainPoints(c, undefined, 1, 3);
  near(part[0][0], 1);
  near(part.at(-1)[0], 3);
  near(at(part, 2), 0.5);
});

test('a clip plays the clean sound made of its file once it can be read', () => {
  const c = clip({
    id: 'c',
    asset: 'raw',
    clean: { id: 'clean', opts: ['noise'] },
  });
  assert.equal(soundOf(c), 'clean');
  assert.equal(soundOf({ ...c, clean: { ...c.clean, off: true } }), 'raw');
  assert.equal(soundOf({ ...c, clean: { job: 'j' } }), 'raw');
  assert.equal(
    soundOf(c, (id) => id !== 'clean'),
    'raw',
  );
});

function sine(hz, amp, secs, rate = 48000) {
  const n = Math.round(secs * rate);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++)
    d[i] = amp * Math.sin((2 * Math.PI * hz * i) / rate);
  return { numberOfChannels: 2, length: n, getChannelData: () => d };
}

test('loudness is measured as BS.1770 does, and the target sets the gain', () => {
  let m = loudnessMeter(48000);
  m.add(sine(997, 1, 3));
  near(m.lufs(), 0, 0.1);
  m = loudnessMeter(48000);
  for (let i = 0; i < 6; i++) m.add(sine(997, 0.1, 0.5));
  near(m.lufs(), -20, 0.1);
  m = loudnessMeter(48000);
  m.add(sine(997, 0, 1));
  assert.equal(m.lufs(), -Infinity);
  assert.equal(gainFor(-Infinity, -14), 1);
  near(gainFor(-24, -14), 10 ** 0.5);
  near(gainFor(-10, -14), 10 ** (-4 / 20));
  near(gainFor(-55, -14), 10 ** (24 / 20));
  assert.equal(gainFor(-20, null), 1);
  assert.equal(loudOf({}), -14);
  assert.equal(loudOf({ loud: -16 }), -16);
  assert.equal(loudOf({ loud: 'off' }), null);
  assert.equal(loudOf({ loud: -99 }), -14);
});

test('loudness excludes the limiter’s look-ahead even at a step boundary', () => {
  const block = sine(997, 0.1, 1);
  const n = block.length - limiter().look;
  block.getChannelData(0).fill(1, n);
  const m = loudnessMeter();
  m.add(block, n);
  near(m.lufs(), -20, 0.1);
});

test('loudness keeps independent channel histories across partial steps', () => {
  const rate = 44100;
  const left = sine(997, 0.2, 1, rate).getChannelData(0);
  const right = sine(3110, 0.4, 1, rate).getChannelData(0);
  const measure = (channels, cuts) => {
    const m = loudnessMeter(rate);
    let from = 0;
    for (const end of cuts) {
      m.add({
        numberOfChannels: channels.length,
        getChannelData: (c) => channels[c].subarray(from, end),
      });
      from = end;
    }
    return m.lufs();
  };
  const cuts = [4409, 4410, 4412, 20117, rate];
  assert.equal(measure([left, right], cuts), measure([right, left], [rate]));
  assert.equal(measure([left], cuts), measure([left, left], [rate]));
  assert.notEqual(measure([left], cuts), measure([left, right], cuts));
});

test('the limiter catches an opening peak even before its look-ahead fills', () => {
  for (const at of [0, 71, 238, 239, 240]) {
    const l = limiter(48000);
    const left = new Float32Array(512 + l.look).fill(0.1);
    const right = new Float32Array(left.length);
    right[at] = -0.95;
    l.run([left, right], 512, 2);
    near(right[at], -CEILING, 1e-6);
    near(left[at], (0.1 / 0.95) * CEILING, 1e-6);
  }
});

test('the limiter holds peaks under the ceiling, the same in stretches as in one', () => {
  const rate = 48000;
  const n = rate;
  const make = () => {
    const d = new Float32Array(n + 2000);
    for (let i = 0; i < d.length; i++)
      d[i] = 0.4 * Math.sin((2 * Math.PI * 220 * i) / rate);
    for (let i = 20000; i < 20050; i++) d[i] = 1.8;
    // A falling peak longer than the look-ahead straddles the block split.
    for (let i = 23600; i < 24500; i++) d[i] = 2 - (i - 23600) / 1000;
    return d;
  };
  const whole = make();
  const one = limiter(rate);
  one.run([whole], n, 2);
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(whole[i]));
  assert.ok(peak <= CEILING + 1e-6, `peak ${peak}`);
  near(
    Math.abs(whole[5000]),
    Math.abs(0.8 * Math.sin((2 * Math.PI * 220 * 5000) / rate)),
    1e-4,
  );
  const src = make();
  const two = limiter(rate);
  const half = n / 2;
  const a = src.slice(0, half + two.look),
    b = src.slice(half, n + two.look);
  two.run([a], half, 2);
  two.run([b], n - half, 2);
  for (let i = 0; i < n; i++)
    near(i < half ? a[i] : b[i - half], whole[i], 1e-6);
});

test('captions are made from voices: music and effects are left out, a sound not measured yet and one read already kept', () => {
  const tracks = [
    { id: 'v1', kind: 'video' },
    { id: 'a1', kind: 'audio' },
  ];
  const at = (k) => ({ at: k * 10, dur: 10, len: 10 });
  const edit = {
    tracks,
    clips: [
      {
        id: 'cam',
        track: 'v1',
        kind: 'video',
        asset: 'cam',
        rec: 'cam',
        ...at(0),
      },
      { id: 'kling', track: 'v1', kind: 'video', asset: 'kling', ...at(1) },
      { id: 'upload', track: 'v1', kind: 'video', asset: 'upload', ...at(2) },
      { id: 'bed', track: 'a1', kind: 'audio', asset: 'bed', ...at(0) },
      {
        id: 'patch',
        track: 'a1',
        kind: 'audio',
        asset: 'patch',
        role: 'effect',
        ...at(1),
      },
      {
        id: 'mix',
        track: 'a1',
        kind: 'audio',
        asset: 'mix',
        role: 'effect',
        ...at(2),
      },
      { id: 'new', track: 'a1', kind: 'audio', asset: 'new', ...at(3) },
      {
        id: 'song',
        track: 'a1',
        kind: 'audio',
        asset: 'song',
        role: 'voice',
        ...at(4),
      },
      {
        id: 'quiet',
        track: 'a1',
        kind: 'audio',
        asset: 'quiet',
        mute: true,
        ...at(5),
      },
    ],
  };
  const info = {
    model: (id) => ({ kling: 'kling/v3', bed: 'elevenlabs/music' })[id] || '',
    words: (id) => id === 'mix',
    quiet: (id) => (id === 'new' ? undefined : { v: 1, len: 10, q: [] }),
  };
  assert.deepEqual(
    spokenOf(edit, info).map((s) => s.asset),
    ['cam', 'upload', 'mix', 'new', 'song'],
  );
  assert.deepEqual(
    spokenOf(edit).map((s) => s.asset),
    ['cam', 'bed', 'kling', 'upload', 'new', 'song'],
  );
});

test('a video with nothing to hear is never offered for captions, once that is known', () => {
  const at = (k) => ({ at: k * 10, dur: 10, len: 10 });
  const edit = {
    tracks: [{ id: 'v1', kind: 'video' }],
    clips: [
      { id: 'c1', track: 'v1', kind: 'video', asset: 'scene', ...at(0) },
      { id: 'c2', track: 'v1', kind: 'video', asset: 'kept', ...at(1) },
      { id: 'c3', track: 'v1', kind: 'video', asset: 'hush', ...at(2) },
      {
        id: 'c4',
        track: 'v1',
        kind: 'video',
        asset: 'screen',
        rec: 'screen',
        ...at(3),
      },
      {
        id: 'c5',
        track: 'v1',
        kind: 'video',
        asset: 'picked',
        role: 'voice',
        ...at(4),
      },
      { id: 'c6', track: 'v1', kind: 'video', asset: 'unmeasured', ...at(5) },
      { id: 'c7', track: 'v1', kind: 'video', asset: 'talk', ...at(6) },
      { id: 'c8', track: 'v1', kind: 'video', asset: 'said', ...at(7) },
      { id: 'c9', track: 'v1', kind: 'video', asset: 'steady', ...at(8) },
    ],
  };
  const quiet = {
    scene: null,
    kept: { v: 1, none: true, len: 0, q: [] },
    hush: { v: 1, len: 10, loud: -70, q: [0, 10] },
    steady: { v: 1, len: 10, at: -11, floor: -20, loud: -20, q: [0, 10] },
    screen: null,
    picked: null,
    talk: { v: 1, len: 10, q: [2, 3] },
    said: null,
  };
  const info = { quiet: (id) => quiet[id], words: (id) => id === 'said' };
  const clip = (id) => edit.clips.find((c) => c.id === id);
  assert.deepEqual(
    spokenOf(edit, info).map((s) => s.asset),
    ['unmeasured', 'talk', 'said', 'steady'],
  );
  assert.deepEqual(
    audibleOf(edit, info).map((s) => s.asset),
    ['unmeasured', 'talk', 'steady'],
  );
  assert.equal(roleOf(clip('c1'), info), 'effect');
  assert.equal(roleOf(clip('c3'), info), 'effect');
  assert.equal(roleOf(clip('c4'), info), 'voice');
  assert.equal(roleOf(clip('c5'), info), 'voice');
  assert.equal(roleOf(clip('c6'), info), 'voice');
  assert.equal(roleOf(clip('c7'), info), 'voice');
  assert.equal(roleOf(clip('c8'), info), 'voice');
  const voice = {
    tracks: [{ id: 'a1', kind: 'audio' }],
    clips: [
      {
        id: 'a',
        track: 'a1',
        kind: 'audio',
        asset: 'vo',
        role: 'voice',
        ...at(0),
      },
    ],
  };
  assert.deepEqual(
    spokenOf(voice, { quiet: () => null }).map((s) => s.asset),
    ['vo'],
  );
});
