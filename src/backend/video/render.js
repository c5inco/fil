import { loadCursor } from './cursorTrack.js';
import {
  endOf,
  frameOf,
  isFreeze,
  isSceneId,
  lengthOf,
  mediaOf,
  sizeAt,
  sourceTime,
  speedOf,
  trackOf,
} from './edit.js';
import { putRate, ramped, soundAt, soundTimeAt } from './speedMap.js';
import { capOf, getTrack } from './captions.js';
import {
  drawFrame,
  fitSize,
  fontNamesOf,
  fontsOf,
  mostScale,
  seeThrough,
  shotsAt,
} from './frame.js';
import { gifWriter } from './gif.js';
import { linkFonts } from '../fontLoader.js';
import { rgbOf } from '../effects.js';
import { cutBlur, cutsReady, cutLoaded } from './cutout.js';
import { cutQueue } from './cutQueue.js';
import { gpuPreference, timelineDevice } from './timelineEnabled.js';
import { openTimeline, timelineMode, videoStack } from './timelineGpu.js';
import { matteClip } from './matteCloud.js';
import { cutFor } from './behind.js';
import {
  NO_MIX,
  gainPoints,
  heard,
  mixInfo,
  mixPlan,
  putGain,
  soundOf,
  studioOn,
} from './mix.js';
import { gainFor, limiter, loudnessMeter } from './loudness.js';
import { mediabunny } from './media.js';
import { isScreen, zoomsOf } from './screenFx.js';
import { backHeard, earsOf } from './lostWords.js';
import { trackSeeThrough } from './codecs.js';
import { anyClicks, clickLevel } from './clickSounds.js';
import {
  clock,
  silentUnder,
  silentUnderSounds,
  takesOf,
} from './soundCheck.js';
import { byClip, judge, lowOf, windowsOf } from './soundMatch.js';

/* A video edit made into one MP4 in the browser (VideoEditor.jsx's
   Export): every frame drawn as the preview draws it, from each video's
   exact frames (decoded in order, faster than they play), the sound mixed
   on its own a minute at a time (an offline audio context, as the preview
   schedules it: mix.js), made as loud as the edit's loudness target asks
   (loudness.js: the whole measured first), and both encoded (H.264 and
   AAC where the browser has them) and written with Mediabunny. A long edit's MP4 runs to gigabytes,
   so it's written to a file on disk as it's made (exportFile): one the
   person picks to download into, or one of the browser's own, uploaded
   from there; only where a browser has neither is it kept in memory.
   The same frames make a WebM (VP9 and Opus; see-through where the edit's
   background is) and a GIF (no sound, fewer frames a second: gif.js). */

/** What an edit can be made into: [id, label, its file's type, its
    extension]. */
export const FORMATS = [
  ['mp4', 'MP4', 'video/mp4', 'mp4'],
  ['webm', 'WebM', 'video/webm', 'webm'],
  ['gif', 'GIF', 'image/gif', 'gif'],
  ['lottie', 'Lottie', 'application/json', 'json'],
];
export const formatOf = (id) => FORMATS.find((f) => f[0] === id) || FORMATS[0];
/** A GIF's sizes (its short side) and frames a second. */
export const GIF_SIZES = [
  [360, '360p'],
  [480, '480p'],
  [720, '720p'],
];
export const GIF_FPS = [10, 15, 24];

export const RESOLUTIONS = [
  [720, '720p'],
  [1080, '1080p'],
  [2160, '4K'],
  [4320, '8K'],
];
const RATE = 48000;
const AUDIO_BITS = 160000;
// Sound is mixed this many seconds at a time.
export const MIX_S = 60;

/** Bits a second for a clear video of `w` × `h` at `fps`. */
export const bitrateFor = (w, h, fps) =>
  Math.round(
    Math.min(
      Math.min(w, h) >= 4320 ? 160e6 : 60e6,
      Math.max(2e6, w * h * fps * 0.16),
    ),
  );

const hardware = { hardwareAcceleration: 'prefer-hardware' };
export async function canExport8k(ratio, fps) {
  const { w, h } = sizeAt(ratio, 4320);
  if (Math.max(w, h) > 8192) return false;
  const mb = await mediabunny();
  return mb.canEncodeVideo('hevc', {
    width: w,
    height: h,
    bitrate: bitrateFor(w, h, fps),
    frameRate: fps,
    ...hardware,
  });
}

/** The resolution and bitrates (`bitrate`, and the sound's, `audio`) that
    keep a `length`-second edit within `limit` bytes (the largest file kept),
    from `short` down, still clear; a little kept back for the encoder's swings.
    A long edit in a small file has its sound at less too (160 kbps alone is 30
    MB over 25 minutes), 96 kbps at least (Chrome's AAC makes no less in
    stereo). */
export function fitFor(ratio, length, fps, limit, short = 1080) {
  const total = (limit * 8 * 0.85) / Math.max(length, 0.5);
  const audio = total >= AUDIO_BITS + 1e6 ? AUDIO_BITS : 96000;
  const budget = total - audio;
  const steps = [4320, 2160, 1440, 1080, 720, 540, 360].filter(
    (s) => s <= short,
  );
  for (const s of steps) {
    const { w, h } = sizeAt(ratio, s);
    const want = bitrateFor(w, h, fps);
    if (budget >= want) return { short: s, bitrate: want, audio };
    if (budget / (w * h * fps) >= 0.06)
      return { short: s, bitrate: Math.floor(budget), audio };
  }
  const s = steps.at(-1) || 360;
  return { short: s, bitrate: Math.max(150000, Math.floor(budget)), audio };
}
/** About how many bytes an export will take. */
export const sizeFor = (bitrate, length, sound = true, audio = AUDIO_BITS) =>
  Math.round(((bitrate + (sound ? audio : 0)) * length) / 8);

const abort = () => new DOMException('The export was stopped.', 'AbortError');
/** `p`, or the export stopped as soon as `stopped()` says so (looked at
    every 200 ms): waits for files and drawings end with Stop. */
export function orStop(p, stopped) {
  let t = 0;
  const stop = new Promise((_, no) => {
    const look = () => (stopped() ? no(abort()) : (t = setTimeout(look, 200)));
    look();
  });
  return Promise.race([p, stop]).finally(() => clearTimeout(t));
}

/* Where an export is written. */
const TEMP = 'fil-export-';
const TEMP_KEEP = 60 * 60 * 1000;
/** A file an export is written into on disk, not in memory: `handle` (a
    file system handle). Each export into it (`stream()`) starts it afresh
    and is kept only once it's done (`done()`), else let go. `read()` gives
    what's in it (a File the browser reads from disk), `drop()` removes it. */
class ExportFile {
  constructor(handle, { temp = false, dir = null } = {}) {
    this.handle = handle;
    this.temp = temp;
    this.dir = dir;
    this.kept = false;
  }
  async stream() {
    const w = await this.handle.createWritable({ keepExistingData: false });
    this.w = w;
    this.kept = false;
    // Mediabunny closes its stream when it's finished or stopped: only a
    // finished one is kept.
    return new WritableStream({
      write: (chunk) => w.write(chunk),
      close: () => (this.kept ? w.close() : w.abort()),
      abort: (why) => w.abort(why),
    });
  }
  done() {
    this.kept = true;
  }
  /** Writes `blob` (made in memory: a GIF, a Lottie) into it, kept. */
  async write(blob) {
    const w = await this.handle.createWritable({ keepExistingData: false });
    await w.write(blob);
    await w.close();
    this.kept = true;
  }
  /** What's been written of an export that didn't finish, let go. */
  async abort() {
    this.kept = false;
    await this.w?.abort().catch(() => {});
  }
  read() {
    return this.handle.getFile();
  }
  async drop() {
    try {
      if (this.dir) await this.dir.removeEntry(this.handle.name);
      else await this.handle.remove?.();
    } catch {
      /* gone already */
    }
  }
}
/** A file on this computer the person picks to download `name` into (Chrome
    and Edge), or null where the browser can't ask. Throws an AbortError
    when the person closes the picker. Ask from a click. */
export async function pickFile(name, format = 'mp4') {
  if (typeof window === 'undefined' || !window.showSaveFilePicker) return null;
  const [, label, mime, ext] = formatOf(format);
  let handle;
  try {
    handle = await window.showSaveFilePicker({
      suggestedName: name,
      types: [
        {
          description:
            label === 'Lottie'
              ? 'Lottie animation'
              : `${label} ${format === 'gif' ? 'picture' : 'video'}`,
          accept: { [mime]: ['.' + ext] },
        },
      ],
    });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    // Not allowed here (a frame, a policy): the browser's own file instead.
    return null;
  }
  return handle?.createWritable ? new ExportFile(handle) : null;
}
/** A file of the browser's own (private to this site), for an export to be
    uploaded or downloaded from, or null where the browser has none. Old
    ones left behind are let go first. */
export async function tempFile(ext = 'mp4') {
  try {
    const dir = await navigator.storage?.getDirectory?.();
    if (!dir) return null;
    await sweep(dir);
    const handle = await dir.getFileHandle(
      `${TEMP}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`,
      { create: true },
    );
    if (!handle.createWritable) {
      await dir.removeEntry(handle.name).catch(() => {});
      return null;
    }
    return new ExportFile(handle, { temp: true, dir });
  } catch {
    return null;
  }
}
async function sweep(dir) {
  try {
    for await (const [name, h] of dir.entries()) {
      if (!name.startsWith(TEMP) || h.kind !== 'file') continue;
      const f = await h.getFile().catch(() => null);
      if (!f || Date.now() - f.lastModified > TEMP_KEEP)
        await dir.removeEntry(name).catch(() => {});
    }
  } catch {
    /* nothing to let go */
  }
}
/** Downloads export file `file` (one of the browser's own) as `name`, and
    lets it go a while later. */
export async function downloadFile(file, name) {
  const blob = await file.read();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(
    () => {
      URL.revokeObjectURL(a.href);
      if (file.temp) file.drop();
    },
    10 * 60 * 1000,
  );
  return blob.size;
}

/** Edit `edit` as an MP4 `short` pixels on its short side: written into
    export file `file` when there's one (resolving to what's in it, read
    from disk), else made in memory (a Blob). On disk its index goes at
    the start, room kept for it (`front`), or, for a file held to a size,
    at the end. `store`: its files (media.js). `loud`: the loudness to
    make its sound (LUFS; loudness.js loudOf), or null to leave it as
    mixed. Says how far it's got
    (`onProgress`, 0–1, and what it's doing) and stops when `stopped()`
    says so. Its files are kept for it (the editor that started it may
    close before it's done). */
export async function renderEdit(edit, o) {
  const letGo = o.store.hold?.();
  try {
    return await render(edit, o);
  } finally {
    letGo?.();
  }
}
async function render(
  edit,
  {
    store,
    short = 1080,
    bitrate,
    audio: audioBits = AUDIO_BITS,
    loud = null,
    onProgress,
    stopped = () => false,
    file = null,
    front = true,
    format = 'mp4',
    fps: rateOf = null,
  },
) {
  const mb = await mediabunny();
  const length = lengthOf(edit);
  if (!(length > 0)) throw new Error('Add a clip to export a video.');
  const fps = rateOf || edit.fps || 30;
  const { w: W, h: H } = sizeAt(edit.ratio, short);
  const rate = bitrate || bitrateFor(W, H, fps);
  const gif = format === 'gif';
  // See-through where the edit's background is (MP4 can't be: drawn on it).
  const clear = format !== 'mp4' && seeThrough(edit.bg);
  const say = (p, what) => onProgress?.(Math.max(0, Math.min(1, p)), what);

  // Captions shown in it whose words haven't been read (the editor still
  // loading them): it would have come out without them.
  const cap = capOf(edit);
  if (cap?.on && cap.file && !getTrack(cap.file))
    throw new Error(
      'Its captions haven’t loaded yet, so they’d be left out. Try again in a moment.',
    );
  // The encoders this browser has (before anything's fetched): sound for
  // sure where a sound plays; a video's, once it's read (a silent one, as
  // a generated video often is, needs none).
  // (Each scene's sound where its J and L cuts put it; a screen take's
  // click sounds where it was clicked, its cursor read for them first.)
  if (!gif && anyClicks(edit))
    await orStop(
      Promise.all(
        edit.clips
          .filter((c) => clickLevel(c) && isScreen(c))
          .map((c) => loadCursor(store, c.asset)),
      ),
      stopped,
    );
  const ears = earsOf(edit);
  // Each heard from its own file or the clean sound made of it, settled
  // once for all of it (settleSounds): never its recording in its Studio
  // Sound's place because that file's link hadn't come yet.
  const has = gif
    ? (id) => !!store.url?.(id)
    : await settleSounds(edit, store, { stopped, say });
  // (A GIF has none.)
  const sounds = gif
    ? []
    : ears.clips.filter((c) => heard(ears, c) && backHeard(c, has));
  const soundIds = [...new Set(sounds.map((c) => soundOf(c, has)))];
  const { vcodec, acodec } = gif
    ? {}
    : await codecsFor(mb, {
        width: W,
        height: H,
        bitrate: rate,
        sound: sounds.length > 0,
        need: sounds.some((c) => c.kind === 'audio'),
        audioBits,
        format,
        alpha: clear,
      });

  // Every file it shows or plays, here (not one on a hidden lane, or a
  // sound muted), counted as they come (an HTML scene's drawing can take
  // minutes); Stop ends the wait.
  const media = edit.clips.filter(
    (c) =>
      c.asset &&
      (heard(edit, c) || (c.kind !== 'audio' && !trackOf(edit, c.track)?.hide)),
  );
  // (And a cut-out clip's finer edges, their mask's video, and the picture
  // behind them; a person's something sits behind, behind.js.)
  const ids = [
    ...new Set([
      ...media.map(mediaOf),
      ...media
        .map((c) => matteClip(cutFor(edit, c)))
        .filter(Boolean)
        .map(mediaOf),
      ...media.map((c) => c.cutBg?.asset).filter(Boolean),
    ]),
  ];
  // A picture that isn't there any more (out of the library) draws
  // nothing, as one that can't be read; a video or a sound says which.
  const fetch = (id) =>
    store.blob(id).catch((e) => {
      const c = media.find((x) => mediaOf(x) === id);
      if (c?.kind === 'image') return null;
      throw c?.name && e?.name !== 'AbortError'
        ? new Error(`“${c.name}”: ${e.message || 'it couldn’t be read.'}`)
        : e;
    });
  say(
    0,
    ids.length > 1 ? `Getting files, 0 of ${ids.length}` : 'Getting files',
  );
  // HTML scenes drawn first, if they aren't yet: at the edit's size, or the
  // export's when it's bigger (4K), so they're as sharp as the rest.
  const sceneBack = store.scenesAtLeast?.(W, H);
  let got = 0;
  try {
    store.noteScenes?.(edit);
    await orStop(
      Promise.all(
        ids.map((id) =>
          fetch(id).then(
            () =>
              ids.length > 1 &&
              say(
                (0.02 * ++got) / ids.length,
                `Getting files, ${got} of ${ids.length}`,
              ),
          ),
        ),
      ),
      stopped,
    );
    // Every clip that should be heard is, or the export stops here, naming
    // it: never made with it silent (mustHear).
    if (sounds.length) await orStop(mustHear(store, sounds, has), stopped);
    // No sound encoder here, and only videos heard: fine if they're silent.
    if (
      !acodec &&
      sounds.length &&
      (
        await orStop(
          Promise.all(soundIds.map((id) => store.soundOf(id))),
          stopped,
        )
      ).some(Boolean)
    )
      await codecsFor(mb, {
        width: W,
        height: H,
        bitrate: rate,
        sound: true,
        audioBits,
        format,
        alpha: clear,
      });
    // Screen takes' cursors (screenFx.js draws them, zooms after them).
    await orStop(
      Promise.all(
        edit.clips
          .filter((c) => isScreen(c) && c.kind === 'video')
          .map((c) => loadCursor(store, c.asset)),
      ),
      stopped,
    );
    await orStop(loadFonts(edit), stopped);
    // (A person cut out: the segmenter first, cutout.js.)
    await orStop(cutsReady(edit), stopped);
    // Each sound read, mixed a minute at a time as the frames get to it
    // (only that minute of each decoded).
    if (acodec) {
      say(0.02, 'Mixing sound');
      await orStop(
        Promise.all(soundIds.map((id) => store.soundOf(id))),
        stopped,
      );
      // Where each voice speaks, measured, so music goes quieter under it
      // as it does in the preview.
      if (sounds.length > 1)
        await orStop(
          Promise.all(
            [...new Set(sounds.map((c) => c.asset))].map((id) =>
              store.quietOf?.(id),
            ),
          ),
          stopped,
        );
    }
  } catch (e) {
    sceneBack?.();
    throw e;
  }

  const frames = Math.max(1, Math.round(length * fps));
  // The sound ends with the last frame (not the edit's length to the
  // millisecond, which ran it a frame or more past the picture).
  const end = frames / fps;
  // How the sounds play together, and how much louder or quieter the
  // whole goes to be as loud as asked: measured over all of it first.
  const plan = acodec
    ? mixPlan(edit, mixInfo(store, edit, { measure: false }))
    : NO_MIX;
  let gain = 1;
  let limit = null;
  let measured = null;
  if (acodec && loud != null && sounds.length) {
    say(0.03, 'Measuring loudness');
    const meter = loudnessMeter(RATE);
    limit = limiter(RATE);
    // A single block can go straight from the meter to the limiter. Keep
    // its look-ahead out of the measurement. If the last frame cuts sound
    // short, extending the mix could change a fade, so mix separately.
    const samples = Math.round(end * RATE);
    const reuse =
      end <= MIX_S && sounds.every((c) => endOf(c) <= samples / RATE);
    try {
      for (let t = 0; t < end; t += MIX_S) {
        if (stopped()) throw abort();
        const to = reuse ? end + limit.look / RATE : Math.min(end, t + MIX_S);
        const block = await mixSound(edit, store, t, to, plan, has);
        if (reuse) measured = block;
        meter.add(block, reuse ? samples : block.length);
      }
    } catch (e) {
      sceneBack?.();
      throw e;
    }
    gain = gainFor(meter.lufs(), loud);
  }
  // The next minute's sound (from `a` to `b`), as loud as asked, its
  // peaks held under the limiter's ceiling (it looks a moment past `b`).
  const soundFor = async (a, b) => {
    if (!limit) return mixSound(edit, store, a, b, plan, has);
    const n = Math.max(1, Math.round(b * RATE) - Math.round(a * RATE));
    const got =
      measured ??
      (await mixSound(edit, store, a, b + limit.look / RATE, plan, has));
    measured = null;
    const planes = Array.from({ length: got.numberOfChannels }, (_, c) =>
      got.getChannelData(c),
    );
    limit.run(planes, Math.min(n, got.length), gain);
    const out = new AudioBuffer({
      length: n,
      numberOfChannels: got.numberOfChannels,
      sampleRate: RATE,
    });
    planes.forEach((d, c) => out.copyToChannel(d.subarray(0, n), c));
    return out;
  };
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d', {
    alpha: clear,
    willReadFrequently: gif,
  });
  // A GIF's frames, cut to its colours as they're drawn, kept in memory.
  const out = gif ? gifWriter(W, H, { clear }) : null;
  let mode = format === 'mp4' && timelineMode(edit);
  if (mode && !(await orStop(timelineDevice(), stopped))) mode = null;
  // On disk: written as it's made, a few MB at a time, its index at the
  // start in room kept for it (so it plays as it downloads; about 4 MB for
  // 25 minutes), or at the end. A WebM's index goes at its end.
  const kind = () =>
    format === 'webm'
      ? new mb.WebMOutputFormat()
      : new mb.Mp4OutputFormat({
          fastStart: file ? (front ? 'reserve' : false) : 'in-memory',
        });
  const output = gif
    ? null
    : file
      ? new mb.Output({
          format: kind(),
          target: new mb.StreamTarget(await file.stream(), {
            chunked: true,
            chunkSize: 8 * 1024 * 1024,
          }),
        })
      : new mb.Output({ format: kind(), target: new mb.BufferTarget() });
  const background =
    mode && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(edit.bg)
      ? rgbOf(edit.bg).map((v, i) => (i === 3 ? 1 : v / 255))
      : null;
  const encoding = gif
    ? null
    : {
        codec: vcodec,
        quality: new mb.Quality({ bitrate: rate }),
        keyFrameInterval: 2,
        ...(short === 4320 ? hardware : {}),
        ...(clear ? { alpha: 'keep' } : {}),
      };
  const video = gif
    ? null
    : mode
      ? new mb.VideoSampleSource(encoding)
      : new mb.CanvasSource(canvas, encoding);
  output?.addVideoTrack(video, {
    frameRate: fps,
    maximumPacketCount: frames + 64,
  });
  let audio = null;
  if (acodec) {
    // Begun before 0 by the encoder's delay, which the file then skips.
    const delay = await encoderDelay(mb, acodec, audioBits);
    audio = new mb.AudioBufferSource(
      { codec: acodec, quality: new mb.Quality({ bitrate: audioBits }) },
      { startTimestamp: -delay / RATE },
    );
    // AAC's packets are 1024 samples; others' 10 ms at most.
    const packets =
      acodec === 'aac'
        ? Math.ceil(((end * RATE) / 1024) * 1.02)
        : Math.ceil(end * 100 * 1.34);
    output.addAudioTrack(audio, { maximumPacketCount: packets + 256 });
  }

  const readers = new Map();
  const reader = (c, alpha) => {
    let r = readers.get(c.id);
    if (!r)
      readers.set(
        c.id,
        (r = new Frames(mb, store, c, W, H, edit, {
          alpha,
          direct: !!timeline,
        })),
      );
    return r;
  };
  const pictures = new Map();

  // From here what's opened is closed whatever happens (the file too).
  let queue, gpu, timeline;
  try {
    await output?.start();
    // A picture that can't be read (a HEIC, a broken file: blank in the
    // preview too) draws nothing, instead of failing the export.
    for (const c of media)
      if (c.kind === 'image' && !pictures.has(c.asset))
        pictures.set(
          c.asset,
          await pictureOf(store, c.asset).catch(() => null),
        );
    // (The picture behind someone cut out, cutout.js.)
    for (const c of media)
      if (c.cutBg?.asset && !pictures.has(c.cutBg.asset))
        pictures.set(
          c.cutBg.asset,
          await pictureOf(store, c.cutBg.asset).catch(() => null),
        );
    // Preparing a model per worker costs more than it saves on short cuts.
    // Only queue unmodified source frames. The compositor checks the final
    // draw size too, since a keyframe can change it during the shot.
    const lanes = Math.min(4, Math.floor(navigator.hardwareConcurrency / 2));
    const cuts = new Set(
      media
        .filter(
          (c) =>
            c.kind === 'video' &&
            c.cut &&
            !c.crop &&
            !c.lift &&
            !c.html &&
            !isFreeze(c) &&
            !isScreen(c) &&
            !matteClip(c) &&
            !trackOf(edit, c.track)?.hide &&
            c.dur * fps >= 72,
        )
        .map((c) => c.id),
    );
    const read = async (i) => {
      if (stopped()) throw abort();
      const t = i / fps;
      // Each video shown here, at its frame (and a cut-out one's finer
      // edges, their mask at the same frame).
      const shown = new Map(),
        mattes = new Map();
      // Mirrored and graded copies can sample the same decoder surface.
      // Only borrow it until submission, and never across source times.
      const shared = timeline && new Map();
      let target;
      for (const s of shotsAt(edit, t)) {
        const c = s.clip;
        // (A placeholder still to be recorded shows nothing.)
        if (c.kind !== 'video' || !c.asset) continue;
        const local = Math.max(0, Math.min(c.dur, t - c.at));
        const time = sourceTime(c, c.at + local);
        const key = shared && !c.html && mediaOf(c);
        const held = key && shared.get(key);
        let frame;
        if (held && held.time === time) frame = held.frame;
        else {
          frame = await reader(c).at(time);
          if (
            key &&
            typeof VideoFrame === 'function' &&
            frame?.img instanceof VideoFrame
          )
            shared.set(key, { time, frame });
        }
        shown.set(c.id, frame);
        if (!target && frame && cuts.has(c.id)) {
          target = frame;
          if (gpu && !reader(c).clear && !c.cutBg && !c.crop) {
            const [bw] = fitSize(frame.w, frame.h, frameOf(edit.ratio), c.fit);
            try {
              frame.composite = await gpu.layer(
                frame.img,
                cutBlur(c, frame.img.width / bw),
              );
            } catch (error) {
              // The original frame is still available to the regular compositor.
              if (!cutLoaded()) throw error;
              console.warn('WebGPU cutout failed, using MediaPipe', error);
              gpu.close();
              gpu = null;
            }
          }
        }
        const mc = matteClip(cutFor(edit, c));
        if (mc)
          mattes.set(
            c.id,
            await reader(mc, true).at(sourceTime(mc, c.at + local)),
          );
      }
      // Done with: let go of it.
      for (const [id, r] of readers)
        if (
          !shown.has(id) &&
          edit.clips.find((c) => c.id === id) &&
          endOf(edit.clips.find((c) => c.id === id)) + 1 < t
        ) {
          r.close();
          readers.delete(id);
        }
      return { shown, mattes, target };
    };
    if (mode) {
      try {
        timeline = await orStop(openTimeline(mode, stopped), stopped);
      } catch (error) {
        if (stopped()) throw abort();
        console.warn('WebGPU timeline unavailable', error);
      }
    }
    if (
      !timeline &&
      format === 'mp4' &&
      lanes >= 2 &&
      cuts.size &&
      typeof OffscreenCanvas !== 'undefined' &&
      typeof createImageBitmap === 'function'
    ) {
      // Opt in per browser. The model is the same, but GPU resampling and
      // blur differ slightly from the preview and the worker implementation.
      try {
        if (
          navigator.gpu &&
          gpuPreference() === 'cuts' &&
          media.some((c) => cuts.has(c.id) && !c.cutBg)
        ) {
          const { gpuCuts } = await import('./cutGpu.js');
          gpu = await orStop(gpuCuts(stopped), stopped);
        }
      } catch (error) {
        if (stopped()) throw abort();
        console.warn('WebGPU cutouts unavailable', error);
      }
      if (!gpu) queue = cutQueue(lanes, read, frames);
    }
    // Sound mixed up to here (seconds).
    let mixed = 0;
    for (let i = 0; i < frames; i++) {
      if (stopped()) throw abort();
      const t = i / fps;
      // The next minute's sound, ahead of its frames.
      if (audio && t >= mixed - 1e-6 && mixed < end) {
        const to = Math.min(end, mixed + MIX_S);
        await audio.add(await soundFor(mixed, to));
        mixed = to;
      }
      const { shown, mattes } = queue
        ? await queue.take((mask) => orStop(mask, stopped))
        : await read(i);
      let base, direct;
      if (timeline) {
        const stack = videoStack(
          edit,
          t,
          (c) =>
            c.kind === 'image'
              ? pictures.get(c.asset)
              : !readers.get(c.id)?.clear && shown.get(c.id),
          (id) => pictures.get(id),
        );
        if (stack) {
          try {
            // The render pass already clears every pixel. With a solid
            // backdrop it can also flatten cutouts and uncovered edges,
            // avoiding an entire trip through the 2D canvas. Motion must
            // still see the transparent layers it sees in preview.
            if (!stack.motion) stack.background = background;
            base = await timeline.render(stack, W, H);
            // Without a solid clear, only a full opaque video can cover
            // the background. A full-size bitmap can have transparent pixels.
            const { p, bw, bh, mask, cut, clipRect, clipCircle } =
              stack.layers[0];
            direct =
              !base.overlays.length &&
              !cap?.on &&
              !base.dip &&
              (!!stack.background ||
                (!stack.layers[0].still &&
                  !mask &&
                  !cut &&
                  !stack.layers[0].sigma &&
                  !clipRect &&
                  clipCircle == null &&
                  !p.rot &&
                  p.op >= 1 &&
                  bw * p.s >= stack.F.w + 2 * Math.abs(p.x) &&
                  bh * p.s >= stack.F.h + 2 * Math.abs(p.y)));
          } catch (error) {
            if (stack.layers.some((l) => l.cut) && !cutLoaded()) throw error;
            console.warn('WebGPU timeline failed, using normal export', error);
            timeline.close();
            timeline = null;
          }
        }
      }
      if (!direct)
        drawFrame(ctx, edit, t, {
          W,
          H,
          base,
          media: Object.assign(
            (c) =>
              c.kind === 'image'
                ? pictures.get(c.asset)
                : shown.get(c.id) || null,
            {
              matte: (c) => mattes.get(c.id) || null,
              picture: (id) => pictures.get(id) || null,
            },
          ),
        });
      if (out) out.frame(ctx.getImageData(0, 0, W, H).data, 1000 / fps);
      else if (!mode) await video.add(t, 1 / fps);
      else {
        const sample = new mb.VideoSample(direct ? base.canvas : canvas, {
          timestamp: t,
          duration: 1 / fps,
        });
        try {
          await video.add(sample);
        } finally {
          sample.close();
        }
      }
      say(0.05 + (0.93 * (i + 1)) / frames, 'Making frames');
    }
    // Any sound left before the last frame's end.
    while (audio && mixed < end) {
      const to = Math.min(end, mixed + MIX_S);
      await audio.add(await soundFor(mixed, to));
      mixed = to;
    }
    if (out) {
      say(0.99, 'Finishing');
      const blob = out.done();
      if (file) {
        await file.write(blob);
        return file.read();
      }
      return blob;
    }
    video.close();
    audio?.close();
    say(0.99, 'Finishing');
    file?.done();
    await output.finalize();
  } catch (e) {
    await output?.cancel().catch(() => {});
    await file?.abort();
    throw e;
  } finally {
    queue?.close();
    gpu?.close();
    timeline?.close();
    for (const r of readers.values()) r.close();
    for (const p of pictures.values()) p?.img?.close?.();
    sceneBack?.();
  }
  say(1, 'Done');
  if (file) return file.read();
  return new Blob([output.target.buffer], {
    type: output.format.mimeType || formatOf(format)[2],
  });
}

/* An AAC encoder puts samples of its own before the sound (2,112 at 48 kHz
   in Chrome on a Mac), and nothing in the file said so: the sound played
   that late (44 ms) and ran past the picture. It's measured once a codec
   and bitrate (a burst encoded and read back), and an export's sound
   starts that much before 0, so the MP4's edit list skips it. */
const BURST = 4800;
const delays = new Map();
/** Samples codec `codec` (at `bits`) puts before the sound in this browser,
    as read back from an MP4 Mediabunny `mb` writes; 0 when it can't tell. */
export function encoderDelay(mb, codec, bits) {
  const key = `${codec}:${bits}`;
  if (!delays.has(key))
    delays.set(
      key,
      (async () => {
        if (codec !== 'aac' || typeof AudioBuffer === 'undefined') return 0;
        const output = new mb.Output({
          format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }),
          target: new mb.BufferTarget(),
        });
        const src = new mb.AudioBufferSource({
          codec,
          quality: new mb.Quality({ bitrate: bits }),
        });
        output.addAudioTrack(src);
        await output.start();
        // A 1 kHz burst 0.1 s in.
        const buf = new AudioBuffer({
          length: RATE / 2,
          numberOfChannels: 2,
          sampleRate: RATE,
        });
        for (let ch = 0; ch < 2; ch++) {
          const d = buf.getChannelData(ch);
          for (let k = 0; k < 240; k++)
            d[BURST + k] = 0.9 * Math.sin((2 * Math.PI * 1000 * k) / RATE);
        }
        await src.add(buf);
        src.close();
        await output.finalize();
        const input = new mb.Input({
          source: new mb.BufferSource(output.target.buffer),
          formats: mb.ALL_FORMATS,
        });
        const track = await input.getPrimaryAudioTrack();
        let at = -1;
        for await (const { buffer, timestamp } of new mb.AudioBufferSink(
          track,
        ).buffers()) {
          const d = buffer.getChannelData(0);
          const i = d.findIndex((v) => Math.abs(v) > 0.3);
          if (i >= 0) {
            at = Math.round(timestamp * RATE) + i;
            break;
          }
        }
        input.dispose?.();
        // (Within what an encoder would ever add.)
        return at > BURST ? Math.min(4096, at - BURST - 2) : 0;
      })().catch(() => 0),
    );
  return delays.get(key);
}

/** The codecs an export of `width` × `height` at `bitrate` is made with
    in this browser (Mediabunny `mb`'s): for an MP4 H.264 where it can, and
    for an edit with `sound` AAC or Opus at `audioBits`; for a WebM VP9
    (AV1 or VP8 else; VP9 or VP8 when it's see-through, `alpha`) and Opus.
    Throws, saying so, where it can't make the video, or its sound when it
    `need`s it (never a silent video instead; a video's sound may turn out
    to be none). */
export async function codecsFor(
  mb,
  {
    width,
    height,
    bitrate,
    sound,
    need = sound,
    audioBits = AUDIO_BITS,
    format = 'mp4',
    alpha = false,
  },
) {
  const webm = format === 'webm';
  const list = webm
    ? alpha
      ? ['vp9', 'vp8']
      : ['vp9', 'av1', 'vp8']
    : Math.min(width, height) >= 4320
      ? ['hevc']
      : ['avc', 'hevc', 'vp9', 'av1'];
  let vcodec = null;
  if (alpha) {
    for (const c of list)
      if (
        !vcodec &&
        (await mb.canEncodeVideo(c, { width, height, bitrate, alpha: 'keep' }))
      )
        vcodec = c;
  } else
    vcodec = await mb.getFirstEncodableVideoCodec(list, {
      width,
      height,
      bitrate,
    });
  if (!vcodec)
    throw new Error(
      webm
        ? alpha
          ? 'This browser can’t make a see-through WebM. Try Chrome or Edge, or make the background solid.'
          : 'This browser can’t make WebM videos. Try Chrome, Edge or Firefox.'
        : 'This browser can’t make videos. Try Chrome, Edge or Safari.',
    );
  if (!sound) return { vcodec, acodec: null };
  const acodec = await mb.getFirstEncodableAudioCodec(
    webm ? ['opus'] : ['aac', 'opus'],
    { numberOfChannels: 2, sampleRate: RATE, bitrate: audioBits },
  );
  if (!acodec && need)
    throw new Error(
      'This browser can’t make the video’s sound, so it would come out silent. Export it in Chrome or Edge.',
    );
  return { vcodec, acodec };
}

/** A video clip's frames, read in order: `at(time)` gives the frame
    showing at `time` in the file ({ img, w, h }); with `alpha`, or when
    the file is see-through (a see-through HTML scene's WebM), its
    see-through parts kept (finer edges' masks), so what's under shows. */
export class Frames {
  constructor(
    mb,
    store,
    c,
    W,
    H,
    edit,
    { alpha = false, start = null, direct = false } = {},
  ) {
    this.ready = (async () => {
      // (Its key frames marked where its own file doesn't: keyframes.js.)
      const blob = await (store.seekBlob
        ? store.seekBlob(mediaOf(c))
        : store.blob(mediaOf(c)));
      this.input = new mb.Input({
        source: new mb.BlobSource(blob),
        formats: mb.ALL_FORMATS,
      });
      const track = await this.input.getPrimaryVideoTrack();
      if (!track || !(await track.canDecode())) return null;
      const w = await track.getDisplayWidth(),
        h = await track.getDisplayHeight();
      // No bigger than it's drawn on the frame at most: as big as its size,
      // keyframes, slow move, animations or group make it (a punch-in
      // keyframed to 2.5× had come out soft), a screen take as far in as
      // its zooms go.
      const zoom = isScreen(c) ? Math.max(1, ...zoomsOf(c).map((z) => z.s)) : 1;
      const k = Math.min(
        1,
        Math.max(W / w, H / h) * mostScale(c, { w: W, h: H }, edit) * zoom,
      );
      // (See-through where its file is: a WebM's alpha, ProRes 4444's, or
      // HEVC with alpha's, which Mediabunny doesn't know of: codecs.js.)
      const clear = alpha || (await trackSeeThrough(track));
      this.clear = clear;
      this.w = w;
      this.h = h;
      // From a moment before its first frame (a transition may start it
      // early), to its end; or from the one frame it's asked for.
      const from = start ?? Math.max(0, (c.in || 0) - 1);
      if (
        direct &&
        !clear &&
        Math.max(w, h) <= 8192 &&
        typeof VideoFrame === 'function' &&
        !(await track.getRotation()) &&
        !(await track.getFlip()) &&
        !(await track.hasHighDynamicRange())
      ) {
        this.it = new mb.VideoSampleSink(track).samples(from);
      } else {
        this.it = new mb.CanvasSink(track, {
          width: Math.max(2, Math.round(w * k)),
          height: Math.max(2, Math.round(h * k)),
          fit: 'fill',
          ...(clear ? { alpha: true } : {}),
        }).canvases(from);
      }
      this.cur = (await this.it.next()).value || null;
      this.next = this.cur ? (await this.it.next()).value || null : null;
      return true;
    })();
  }
  async at(time) {
    if (!(await this.ready) || !this.cur) return null;
    // Forward to the last frame that starts by `time`.
    while (this.next && this.next.timestamp <= time + 1e-4) {
      this.frame?.close();
      this.frame = null;
      this.cur.close?.();
      this.cur = this.next;
      this.next = null;
      this.next = (await this.it.next()).value || null;
    }
    // Samples and their VideoFrame handles have separate lifetimes. A
    // slowed or held shot reuses both until its next source timestamp.
    const img = this.cur.canvas ?? (this.frame ??= this.cur.toVideoFrame());
    return { img, w: this.w, h: this.h };
  }
  close() {
    this.frame?.close();
    this.cur?.close?.();
    this.next?.close?.();
    this.it?.return?.();
    this.input?.dispose?.();
  }
}

/** Edit `edit`'s frame at `t` seconds on a canvas, as its export draws it:
    1080p, or 4K where a file showing then is larger. */
export async function editFrame(edit, t, { store }) {
  const mb = await mediabunny();
  const cap = capOf(edit);
  if (cap?.on && cap.file && !getTrack(cap.file))
    throw new Error(
      'Its captions haven’t loaded yet, so they’d be left out. Try again in a moment.',
    );
  const at = Math.max(
    0,
    Math.min(Number(t) || 0, lengthOf(edit) - 1 / (edit.fps || 30)),
  );
  const clips = shotsAt(edit, at).map((s) => s.clip);
  const films = clips.filter((c) => c.kind === 'video' && c.asset);
  const pictures = new Map();
  for (const c of clips)
    if (c.kind === 'image' && c.asset && !pictures.has(c.asset))
      pictures.set(c.asset, await pictureOf(store, c.asset).catch(() => null));
  for (const c of clips)
    if (c.cutBg?.asset && !pictures.has(c.cutBg.asset))
      pictures.set(
        c.cutBg.asset,
        await pictureOf(store, c.cutBg.asset).catch(() => null),
      );
  // (Not an HTML scene's: it has no size of its own, drawn at the frame's
  // below, and a store of an agent's ask hasn't noted it yet.)
  const longest = await Promise.all(
    films
      .filter((c) => !isSceneId(mediaOf(c)))
      .map(async (c) => {
        const input = new mb.Input({
          source: new mb.BlobSource(await store.blob(mediaOf(c))),
          formats: mb.ALL_FORMATS,
        });
        try {
          const track = await input.getPrimaryVideoTrack();
          return track
            ? Math.min(
                await track.getDisplayWidth(),
                await track.getDisplayHeight(),
              )
            : 0;
        } finally {
          input.dispose?.();
        }
      }),
  );
  const large = Math.max(
    0,
    ...longest,
    ...[...pictures.values()].map((p) => (p ? Math.min(p.w, p.h) : 0)),
  );
  const { w: W, h: H } = sizeAt(edit.ratio, large > 1080 ? 2160 : 1080);
  const sceneBack = store.scenesAtLeast?.(W, H);
  const readers = [];
  try {
    store.noteScenes?.(edit);
    await Promise.all(
      clips
        .filter((c) => isScreen(c) && c.kind === 'video')
        .map((c) => loadCursor(store, c.asset)),
    );
    await loadFonts(edit);
    await cutsReady(edit);
    const reader = (c, time, alpha) => {
      const r = new Frames(mb, store, c, W, H, edit, { alpha, start: time });
      readers.push(r);
      return r.at(time);
    };
    const shown = new Map(),
      mattes = new Map();
    for (const c of films) {
      const local = Math.max(0, Math.min(c.dur, at - c.at));
      const time = sourceTime(c, c.at + local);
      shown.set(c.id, await reader(c, time));
      const mc = matteClip(cutFor(edit, c));
      if (mc)
        mattes.set(c.id, await reader(mc, sourceTime(mc, c.at + local), true));
    }
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    drawFrame(
      canvas.getContext('2d', { alpha: seeThrough(edit.bg) }),
      edit,
      at,
      {
        W,
        H,
        media: Object.assign(
          (c) =>
            c.kind === 'image'
              ? pictures.get(c.asset)
              : shown.get(c.id) || null,
          {
            matte: (c) => mattes.get(c.id) || null,
            picture: (id) => pictures.get(id) || null,
          },
        ),
      },
    );
    return canvas;
  } finally {
    for (const r of readers) r.close();
    sceneBack?.();
  }
}

export async function pictureOf(store, id) {
  const blob = await store.blob(id);
  try {
    const img = await createImageBitmap(blob);
    return { img, w: img.width, h: img.height };
  } catch {
    const img = await new Promise((done, fail) => {
      const el = new Image();
      el.onload = () => done(el);
      el.onerror = fail;
      el.src = store.hrefNow(id);
    });
    return { img, w: img.naturalWidth, h: img.naturalHeight };
  }
}

/** Each clip heard between `from` and `to` (seconds on the timeline), as
    it plays there: `{ c, at, offset, dur, from }`, `at` its start in that
    stretch, `offset` and `dur` in its file's time (at its speed as it
    goes, speedMap.js). */
export function heardIn(edit, from, to) {
  const out = [];
  for (const c of edit.clips) {
    if (!heard(edit, c) || c.at >= to || endOf(c) <= from) continue;
    const sp = speedOf(c);
    let start = Math.max(c.at, from);
    // Its sound from its own place in the file (edit.js soundIn): one played
    // later starts from the file's start, later.
    let offset = soundAt(c, start - c.at);
    if (offset < 0) {
      start = ramped(c) ? c.at + soundTimeAt(c, 0) : start - offset / sp;
      offset = 0;
    }
    const end = Math.min(endOf(c), to);
    if (start >= end) continue;
    out.push({
      c,
      at: start - from,
      offset,
      dur: ramped(c) ? soundAt(c, end - c.at) - offset : (end - start) * sp,
      from: start,
    });
  }
  return out;
}
/** Every clip heard from `from` to `to` (seconds), mixed as the preview
    plays it (`plan`: mix.js mixPlan's, music quieter under voices): an
    AudioBuffer that long. Stretches made one after another join without a
    seam (each starts on a whole sample). Only the part of each file heard
    there is decoded (media.js). `has(id)`: which files it may play, as
    settleSounds settled them for an export (else what has a link now, as
    the preview has it). */
export async function mixSound(
  edit,
  store,
  from = 0,
  to = lengthOf(edit),
  plan = NO_MIX,
  has = (id) => !!store.url?.(id),
) {
  // (Heard where J and L cuts put each scene's sound; the end is the
  // pictures'.)
  edit = earsOf(edit);
  const a = Math.round(from * RATE),
    b = Math.max(a + 1, Math.round(to * RATE));
  const t0 = a / RATE;
  const ctx = new OfflineAudioContext(2, b - a, RATE);
  for (const p of heardIn(edit, t0, b / RATE)) {
    if (!backHeard(p.c, has)) continue;
    // (Words put back, as the preview plays them.)
    let got;
    if (p.c.backAt) got = await store.backPart(p.c, RATE).catch(() => null);
    else {
      // Its sound, or the export stops, naming it: one that can't be read is
      // never left out without a word.
      const id = soundOf(p.c, has);
      got = await store
        .stretch(id, p.offset, p.offset + p.dur, RATE)
        .catch((e) => {
          throw new Error(
            unheardSaid([
              { c: p.c, why: e?.message || 'it couldn’t be decoded' },
            ]),
          );
        });
      if (!got && store.soundError?.(id))
        throw new Error(unheardSaid([{ c: p.c, why: store.soundError(id) }]));
    }
    if (!got || p.offset >= got.at + got.buf.duration) continue;
    const src = ctx.createBufferSource();
    src.buffer = got.buf;
    // (Ramped: along its curve, as the preview plays it.)
    putRate(
      src.playbackRate,
      p.c,
      p.from - p.c.at,
      Math.min(endOf(p.c), b / RATE) - p.c.at,
      (lt) => p.c.at + lt - t0,
      1,
      RATE,
    );
    const gain = ctx.createGain();
    src.connect(gain).connect(ctx.destination);
    putGain(
      gain.gain,
      gainPoints(p.c, plan, p.from, b / RATE),
      (tl) => tl - t0,
    );
    src.start(p.at, Math.max(0, p.offset - got.at), p.dur);
  }
  return ctx.startRendering();
}

/** How long an export waits for the files it plays to have their links here
    (ms). Right after a Reload Fil opens on the files this browser kept, and
    their links come a few seconds on (Workspace.jsx). */
export const SOUND_WAIT = 60000;
/** Which file each clip heard in `edit` is heard from, settled once for the
    whole export: its Studio Sound's where that's on (mix.js studioOn), else
    its own; and a recording words are put back from (lostWords.js). Each
    file is waited for until its link is here (`store.url`), up to `wait`
    ms, Stop ending the wait (`stopped`); one that doesn't come stops the
    export, naming the clip (a clip's own file is waited for only while it's
    listed; one that isn't fails as it's got). Never its recording in its
    Studio Sound's place: just after a Reload the Studio Sound files' links
    aren't in yet, and an export that played what it had would use the raw
    recordings, or change over halfway. The `has(id)` the export plays by. */
export async function settleSounds(
  edit,
  store,
  { wait = SOUND_WAIT, every = 250, stopped = () => false, say } = {},
) {
  const live = (id) => !!store.url?.(id);
  const ears = earsOf(edit);
  // Each file played → the clip it's first played for, and as what.
  const need = new Map();
  const want = (id, c, studio, back = false) =>
    id && !need.has(id) && need.set(id, { c: ownerOf(edit, c), studio, back });
  for (const c of ears.clips) {
    if (!heard(ears, c)) continue;
    // (Words Studio Sound lost, from the recording, while it plays the rest.)
    if (c.backOf) {
      want(c.backOf, c, true);
      want(c.asset, c, false, true);
    } else if (studioOn(c)) want(c.clean.id, c, true);
    else want(c.asset, c, false);
  }
  // (A store with no links of its own to wait for plays what it has.)
  if (typeof store.url !== 'function') return live;
  // A file this tab doesn't list (made after it opened: eye contact made
  // again on a take, a Studio Sound made in another tab) has its link signed
  // now (store.fresh, freshLink.js), and one Storage hasn't (`gone`) stops the
  // export at once, naming its clip.
  const gone = new Set();
  const signNow = async (ids) => {
    if (typeof store.fresh !== 'function' || !ids.length) return;
    say?.(
      0,
      ids.length === 1
        ? 'Getting a link to a new file'
        : `Getting links to ${ids.length} new files`,
    );
    // (One that couldn't be asked, a dropped connection, is waited for.)
    await orStop(
      Promise.all(
        ids.map((id) =>
          store.fresh(id).then(
            (u) => void (u || gone.add(id)),
            () => {},
          ),
        ),
      ),
      stopped,
    );
  };
  await signNow(
    [...need.keys()].filter((id) => !live(id) && !store.asset?.(id)),
  );
  // Waited for: a Studio Sound file and a recording words are put back from
  // until each has its link (else it would be swapped or left out without a
  // word); a clip's own file while it's listed and its link hasn't come (one
  // that isn't listed fails as it's got, saying which).
  const waits = (id) =>
    !live(id) &&
    !gone.has(id) &&
    (need.get(id).studio || need.get(id).back || !!store.asset?.(id));
  const missing = () => [...need.keys()].filter(waits);
  let left = missing();
  if (left.length) {
    const t0 = Date.now();
    const studio = left.filter((id) => need.get(id).studio).length;
    say?.(
      0,
      studio === left.length
        ? `Waiting for ${studio === 1 ? 'a Studio Sound file' : `${studio} Studio Sound files`} to load`
        : `Waiting for ${left.length === 1 ? 'a file' : `${left.length} files`} to load`,
    );
    while (left.length && Date.now() - t0 < wait) {
      if (stopped()) throw abort();
      await new Promise((r) => setTimeout(r, every));
      left = missing();
    }
    // Still no link here: one signed now, before it stops.
    if (left.length) {
      await signNow(left);
      left = missing();
    }
  }
  const bad = [...need.keys()].filter(
    (id) => !live(id) && (gone.has(id) || waits(id)),
  );
  if (bad.length)
    throw new Error(
      notHereSaid(
        bad
          .map((id) => ({
            ...need.get(id),
            listed: !!store.asset?.(id),
            gone: gone.has(id),
          }))
          .sort((p, q) => p.c.at - q.c.at),
        wait,
      ),
    );
  const settled = new Set([...need.keys()].filter(live));
  return (id) => settled.has(id) || live(id);
}
// The clip of `edit` piece `c` of earsOf's is made of (words put back, a
// click), else `c`.
const ownerOf = (edit, c) =>
  (String(c.id).includes('~') &&
    edit.clips.find((x) => x.id === String(c.id).split('~')[0])) ||
  c;
// Why the first of `bad` ({ c, studio, back, listed, gone }) can't be played
// as the edit has it, said for the export's error (`gone`: Storage hasn't
// the file).
function notHereSaid(bad, wait) {
  const { c, studio, back, listed, gone } = bad[0];
  const name =
    c.name ||
    (c.rec === 'cam'
      ? 'A camera take'
      : c.rec === 'mic'
        ? 'A voice take'
        : 'A sound');
  const more =
    bad.length > 1
      ? ` (and ${bad.length - 1} more ${bad.length === 2 ? 'clip' : 'clips'})`
      : '';
  const after =
    wait >= 60000
      ? `${Math.round(wait / 60000)} ${wait >= 120000 ? 'minutes' : 'minute'}`
      : `${Math.round(wait / 1000)} s`;
  const file = studio ? 'its Studio Sound file' : 'its file';
  const where = gone
    ? 'isn’t in storage any more'
    : listed
      ? `hasn’t loaded here (no link to it after ${after})`
      : 'isn’t in the library';
  const why = `${file} ${where}`;
  const later = listed && !gone;
  if (back)
    return `“${name}”${more}: the recording its lost words are put back from ${where}, so they’d be left out from ${clock(c.at)}. ${later ? 'Try again in a moment, or turn' : 'Turn'} off Put back lost words on it.`;
  if (!studio)
    return `“${name}”${more}: ${why}, so it would be silent from ${clock(c.at)}. ${later ? 'Try again in a moment, or mute' : 'Mute'} it to export it without its sound.`;
  return `“${name}”${more}: ${why}, so it would play its recording without Studio Sound from ${clock(c.at)}. ${later ? 'Try again in a moment' : 'Make its Studio Sound again'}, or turn Studio Sound off on it to export its own sound.`;
}

/** Each clip of `clips` that should be heard (render's, heard and on a lane
    heard), its sound read afresh where it couldn't be before (its file
    fetched again): one that still can't be read, or a take or a sound clip
    with no sound in its file (its Studio Sound's, when it plays that), fails
    the export, naming it. A video with no sound (a generated one) is fine.
    Left out of the mix without a word, a take would go out silent. */
export async function mustHear(store, clips, has = (id) => !!store.url?.(id)) {
  if (!store?.soundOf) return;
  const by = new Map();
  for (const c of clips) {
    // (Words put back are read from the recording with it: lostWords.js.)
    if (c.backAt) continue;
    const id = soundOf(c, has);
    by.set(id, [...(by.get(id) || []), c]);
  }
  const bad = [];
  await Promise.all(
    [...by].map(async ([id, list]) => {
      if (await store.soundOf(id, { again: true })) return;
      const why = store.soundError?.(id) || null;
      const meant = list.find(
        (c) => why || c.kind === 'audio' || c.rec === 'cam' || c.rec === 'mic',
      );
      if (meant) bad.push({ c: meant, why });
    }),
  );
  if (bad.length)
    throw new Error(unheardSaid(bad.sort((p, q) => p.c.at - q.c.at)));
}
// Why the first of `bad` ({ c, why }) can't be heard, said for the export's
// error.
function unheardSaid(bad) {
  const { c, why } = bad[0];
  const name =
    c.name ||
    (c.rec === 'cam'
      ? 'A camera take'
      : c.rec === 'mic'
        ? 'A voice take'
        : 'A sound');
  const more =
    bad.length > 1
      ? ` (and ${bad.length - 1} more ${bad.length === 2 ? 'clip' : 'clips'})`
      : '';
  const clean = !!c.clean?.id && !c.clean.off && c.clean.id !== c.asset;
  const what = why
    ? `its ${clean ? 'Studio Sound' : 'sound'} couldn’t be read (${String(why)
        .replace(/^[A-Z](?![A-Z])/, (x) => x.toLowerCase())
        .replace(/[.\s]+$/, '')})`
    : `${clean ? 'its Studio Sound file' : 'its file'} has no sound in it`;
  return `“${name}”${more}: ${what}, so it would be silent from ${clock(c.at)}. Try again in a moment, or mute it to export it without its sound.`;
}

/** How video `blob` (made of `edit` just now) sounds: its sound measured all
    through in the sound worker, `store`'s, and the stretches where it's
    silent under a take that should be heard (soundCheck.js silentUnder,
    `silent`) or under another sound whose file has sound there (music, a
    voiceover: silentUnderSounds, `hushed`); and each clip heard as the edit
    has it, Studio Sound where it's on (madeMatch, `unlike`: the clips that
    aren't, `matched` the windows that could be judged). { silent, hushed,
    unlike, matched, checked }, `checked` false when it couldn't be measured.
    Before it's saved or handed over. */
export async function madeHeard(
  edit,
  store,
  blob,
  { stopped = () => false } = {},
) {
  const none = {
    silent: [],
    hushed: [],
    unlike: [],
    matched: 0,
    checked: false,
  };
  if (!store?.madeLevels || !edit.clips.some((c) => heard(edit, c)))
    return none;
  let levels;
  try {
    levels = await store.madeLevels(blob);
  } catch {
    return none;
  }
  const has = (id) => !!store.url?.(id);
  const quiet = (id) => (store.quietIf ? store.quietIf(id) : undefined);
  const takes = takesOf(edit);
  let silent = takes.length ? silentUnder(edit, levels, { has, quiet }) : [];
  // Where it's silent, each take's own sound measured, if it isn't yet: a
  // pause it holds isn't sound left out.
  const ids = [
    ...new Set(
      silent.map((x) =>
        soundOf(
          edit.clips.find((c) => c.id === x.clip),
          has,
        ),
      ),
    ),
  ].filter((id) => quiet(id) === undefined);
  if (ids.length && store.quietOf) {
    await Promise.all(ids.map((id) => store.quietOf(id).catch(() => {})));
    silent = silentUnder(edit, levels, { has, quiet });
  }
  // The other sounds heard, each file's own quiet measured first (a music
  // bed's quiet intro isn't sound left out).
  const own = new Set(takes.map((c) => c.id));
  const rest = [
    ...new Set(
      edit.clips
        .filter((c) => !own.has(c.id) && heard(edit, c))
        .map((c) => soundOf(c, has)),
    ),
  ].filter((id) => quiet(id) === undefined);
  if (rest.length && store.quietOf)
    await Promise.all(rest.map((id) => store.quietOf(id).catch(() => {})));
  const hushed = silentUnderSounds(edit, levels, { has, quiet });
  const m = await madeMatch(edit, store, blob, { stopped }).catch(() => ({
    unlike: [],
    judged: 0,
  }));
  return { silent, hushed, unlike: m.unlike, matched: m.judged, checked: true };
}
/** Whether each clip heard in video `blob` (made of `edit` just now) sounds as
    the edit has it (soundMatch.js): a few seconds under each, of its own
    sound, set against the same seconds mixed again from the edit with Studio
    Sound where it's on, with the clip and without it. { unlike (soundMatch
    byClip's), judged (windows that could be), of (windows listened to) }. A raw
    recording played in place of a take's Studio Sound is said so. */
export async function madeMatch(
  edit,
  store,
  blob,
  { stopped = () => false } = {},
) {
  const wins = windowsOf(edit);
  if (!wins.length || !store?.madeSound)
    return { unlike: [], judged: 0, of: wins.length };
  const made = await store.madeSound(blob).catch(() => null);
  if (!made) return { unlike: [], judged: 0, of: wins.length };
  // Mixed as the edit has it: each clip's Studio Sound where it's on, its
  // words put back (settleSounds made the export so, or stopped it).
  const plan = mixPlan(edit, mixInfo(store, edit, { measure: false }));
  const asMeant = () => true;
  const bad = [];
  let judged = 0;
  try {
    // Clips checked over the same seconds share a reference mix. When
    // removing a clip can change another's timing or add sounds (split
    // edits, restored words, clicks), keep making both mixes from scratch.
    const simple = earsOf(edit) === edit;
    const groups = new Map();
    for (const w of wins) {
      const key = simple ? `${w.from}:${w.to}` : w;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(w);
    }
    for (const group of groups.values()) {
      if (stopped()) break;
      const { from, to } = group[0];
      const mix = async (clips) =>
        lowOf(
          await mixSound({ ...edit, clips }, store, from, to, plan, asMeant),
          RATE,
        );
      const read = async () => lowOf(await made.stretch(from, to, RATE), RATE);
      const record = (w, j) => {
        if (!j.verdict) return;
        judged++;
        if (j.verdict !== 'ok') bad.push({ ...w, ...j });
      };
      if (group.length > 1) {
        try {
          // Render each checked clip once with the whole edit's ducking
          // plan. Only keep the short mono references, one interval at a time.
          const got = await read();
          const parts = new Map(group.map((w) => [w.clip, null]));
          const rest = edit.clips.filter((c) => !parts.has(c.id));
          const total = new Float64Array(await mix(rest));
          for (const c of edit.clips) {
            if (stopped()) break;
            if (!parts.has(c.id)) continue;
            const part = await mix([c]);
            parts.set(c.id, part);
            for (let i = 0; i < total.length; i++) total[i] += part[i];
          }
          if (stopped()) break;
          const without = new Float32Array(total.length);
          for (const w of group) {
            const part = parts.get(w.clip);
            for (let i = 0; i < total.length; i++)
              without[i] = total[i] - part[i];
            record(w, judge(got, total, without));
          }
          continue;
        } catch {
          // Retry separately so one failed read doesn't skip the whole group.
        }
      }
      for (const w of group) {
        if (stopped()) break;
        try {
          const rest = edit.clips.filter((c) => c.id !== w.clip);
          const [got, mixed, without] = await Promise.all([
            read(),
            mix(edit.clips),
            mix(rest),
          ]);
          record(w, judge(got, mixed, without));
        } catch {
          continue;
        }
      }
    }
  } finally {
    made.close();
  }
  return { unlike: byClip(bad), judged, of: wins.length };
}
export { silentSaid, silentLength } from './soundCheck.js';
export { troubleSaid, troubleOf } from './soundMatch.js';

/** Waits for the fonts the edit's words use. */
export async function loadFonts(edit) {
  if (!document.fonts?.load) return;
  // Linked first (fontLoader.js): a font that isn't asked for in a
  // stylesheet is drawn in the next one.
  await Promise.race([
    linkFonts(fontNamesOf(edit)),
    new Promise((ok) => setTimeout(ok, 6000)),
  ]);
  await Promise.all(
    fontsOf(edit).map((f) => document.fonts.load(f).catch(() => {})),
  );
}
