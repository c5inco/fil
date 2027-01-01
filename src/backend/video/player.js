import { cursorNow, loadCursor } from './cursorTrack.js';
import {
  endOf,
  isFreeze,
  isSceneId,
  lengthOf,
  mediaOf,
  sourceTime,
  speedOf,
} from './edit.js';
import {
  fileEnd,
  playsOn,
  putRate,
  rampKey,
  ramped,
  soundAt,
  soundTimeAt,
  speedAt,
} from './speedMap.js';
import { clipsNear, drawFrame, passesFor, shotsAt } from './frame.js';
import { openTimeline, timelineMode, videoStack } from './timelineGpu.js';
import { onCutReady } from './cutout.js';
import { isMatteId, matteClip, matteOf } from './matteCloud.js';
import { cutFor, isPerson } from './behind.js';
import { SEAM } from './media.js';
import {
  gainPoints,
  heard,
  mixInfo,
  mixPlan,
  putGain,
  soundOf,
} from './mix.js';
import { backHeard, earsOf } from './lostWords.js';
import { clickLevel } from './clickSounds.js';
import { isScreen } from './screenFx.js';
import { isStream } from './fileParts.js';
import { onPixelsReady, warmPasses } from '../fxRender.js';

/* The editor's preview (VideoEditor.jsx): the edit drawn on the stage's
   canvas, as the export draws it, and played. The sound's clock leads:
   each clip's sound is scheduled on it to the sample, a stretch at a time
   (media.js decodes them as they're needed), and the videos follow it,
   nudged faster or slower when they drift and sent to the right frame
   when they're far off. Paused, every video in view is sent to its exact
   frame, and the sound from there decoded, ready to play.

   A <video> holds tens of megabytes once it's read its file, so there are
   only ever as many as the clips at the playhead or about to be, and a few
   put aside (SPARE): a clip that needs one takes one of its file's put
   aside (the next cut of a screen recording plays in the one the cut
   before it did; a clip split in two plays on in one), and the rest let go
   of their files.

   A clip whose speed ramps (speedMap.js) plays as it goes: its video's
   playbackRate follows the curve, and its sound's is automated along it
   (putRate, as the export's mix does).

   What's drawn with a camera (an HTML scene over it, something behind
   its person, its finer edges' mask) is kept to that camera as it plays,
   not to the clock: two videos each a little off the clock had been twice
   as far off each other. A video is started as long before the clock
   reaches it as a video of its file was seen to take to get going; every
   video is brought to its frame as a drawing begins, and a camera's frame
   held for the whole of it (a VideoFrame), so the person drawn again over
   what's behind them is the camera's frame under them.

   J, K and L shuttle (shuttle): it plays 2, 4 or 8 times as fast, the
   clock and the videos going that much faster (heard up to SOUND_RATE,
   higher pitched), or backwards, the playhead sent back frame by frame
   as a scrub does, silent. Its sound is the edit's as it's heard
   (splits.js soundEdit: J and L cuts moved it).

   Lanes soloed (setSolo) are heard alone while they are: listening only,
   the edit and its export as they were. All it plays goes through one
   node (bus) on its way to the speakers, which the level meters hear
   (levels.js). */

// Sounds are scheduled this far ahead of where the playhead is.
const PRE = 0.05;
// Each clip's next stretch of sound is scheduled once the playhead is
// AHEAD seconds from it; two meet in a SEAM-long cross-fade (both hold the
// same sound there, so it's heard unchanged).
const AHEAD = 4;
// Each clip's loudness (mix.js: its volume and keyframes, fades, music
// lower under voices) is scheduled this far ahead, and on again once the
// playhead's half way there.
const GAIN_AHEAD = 20;
// A video further off than this is sent to its frame; closer, it's sped up
// or slowed as far off as it is, until it's within IN_STEP. The picture is
// played against the sound's clock, so this is how far lips can be from the
// voice: a nudge of 3% past 40 ms left them about 60 ms late throughout.
const JUMP = 0.25,
  IN_STEP = 0.01,
  CATCH_UP = 2.5,
  MOST_RATE = 0.25;
// What's tied to a camera is in step with it within this (seconds): a scene
// 7 ms ahead of the camera under it showed its next frame a quarter of the
// time.
const TIED_STEP = 0.003;
// A video takes a moment to get going once it's told to play, so it's told
// that long before the clock reaches its frame (seconds): as long as one of
// its file took, else one of its kind, else its kind's here (STARTS) or
// HEAD_START, the most. One with sound took a fortieth of a second or so (it
// waits on the speakers); a silent scene or mask none: told a tenth early, each
// scene came in three frames ahead of the camera under it and took most of
// a second to fall back into step.
const HEAD_START = 0.1;
const STARTS = { scene: 0, matte: 0 };
// What follows the clock is looked at once a tick of about this long.
const TICK = 1 / 60;
/** How fast a video `off` seconds from its frame (+ ahead) plays, at speed
    `sp`, to come back: in hundredths of its speed, so it isn't set anew each
    frame; null when it's too far off and goes to its frame. (In step within
    `step`.) */
export function paceOf(off, sp = 1, rate = 1, step = IN_STEP) {
  if (Math.abs(off) > JUMP * rate) return null;
  if (Math.abs(off) <= step) return sp;
  const by = Math.max(-MOST_RATE, Math.min(MOST_RATE, -off * CATCH_UP));
  return sp * (1 + Math.round(by * 100) / 100);
}
// Paused, a video this close to its frame is on it.
const FRAME = 1 / 120;
// The videos put aside, ready for a clip of their file, at most.
const SPARE = 3;
// A video playing its file as it comes is cut off this many times at most
// before it waits for the whole file.
const STREAM_TRIES = 3;
// How far past a clip's own stretch of its file a frame shown while it
// seeks may be (seconds): a filmstrip's frame, or its poster.
const SLACK = 0.5;
// Shuttle speeds go up to this many times as fast, and are heard up to
// SOUND_RATE.
export const SHUTTLE_MAX = 8;
const SOUND_RATE = 2;
/** The speed J (`dir` -1) or L (1) goes to from `rate` (0 stopped,
    negative backwards): twice as fast when it already goes that way (at
    most SHUTTLE_MAX), else that way at its own speed. */
export const nextRate = (rate, dir) =>
  Math.sign(rate) === dir
    ? dir * Math.min(SHUTTLE_MAX, Math.abs(rate) * 2)
    : dir;

export class Player {
  constructor({ store, onTime, onState, onEnd, onRate }) {
    this.store = store;
    this.onTime = onTime;
    this.onState = onState;
    this.onEnd = onEnd;
    this.onRate = onRate;
    this.edit = null;
    // The edit as it's heard (J and L cuts).
    this.heard = null;
    this.t = 0;
    this.playing = false;
    this.loop = false;
    // Looping plays this part ([from, to]) round, when it's set (In and Out).
    this.range = null;
    // How fast it plays (shuttle), and backwards: { speed, last, raf }.
    this.rate = 1;
    this.back = null;
    this.videos = new Map(); // clip id → <video>, for the clips at the playhead or about to be
    this.proxies = new Map();
    this.spare = []; // <video>s put aside, still holding their files, the newest last
    this.starts = new Map(); // a file's (or a kind's) videos → how long one took to get going, seconds
    this.held = null; // <video> → its frame held while a frame's drawn playing (a VideoFrame, or null)
    this.voices = new Map(); // clip id → { c, gain, parts, upto, wait }
    this.reading = new Set(); // sounds still being read, heard once they are
    this.canvas = null;
    this.generation = 0;
    this.raf = 0;
    this.skip = null;
    this.drawn = -1;
    this.watch = new Set(); // told each time a frame is drawn paused (the stage's ghost)
    // The lanes heard alone (a Set of lane ids), or null.
    this.solo = null;
    // Drawn as the export is, without the marks of what's still to record
    // (full screen).
    this.bare = false;
  }
  /** `fn` called each time a frame is drawn paused (a video on its frame,
      a file arrived); what it returns stops that. */
  onPausedDraw(fn) {
    this.watch.add(fn);
    return () => this.watch.delete(fn);
  }
  attach(canvas, screen = null) {
    this.generation++;
    this.canvas = canvas;
    this.screen = screen;
    // Drawn again once the segmenter that cuts people out has loaded
    // (cutout.js).
    this.offCut ||= onCutReady(() => !this.playing && this.draw());
    // And once its looks' passes are made (fxRender.js): till then, what
    // CSS can of them.
    this.offPix ||= onPixelsReady(() => !this.playing && this.draw());
    this.draw();
  }
  /** The edit changed: drawn again, and while playing, its sound
      rescheduled when what's heard changed. */
  setEdit(edit) {
    const before = this.heard;
    this.edit = edit;
    this.sharedVideo = null;
    this.generation++;
    // An inset can be enlarged, removed, or reused as a full-size shot.
    // Drop its playback copy before sharing decoders for the new edit.
    if (this.proxies.size) {
      const keep = new Set(edit.clips.filter(inset).map((c) => c.asset));
      for (const c of edit.clips)
        if (c.kind === 'video' && !inset(c)) keep.delete(c.asset);
      for (const [id, proxy] of this.proxies) {
        if (keep.has(id)) continue;
        if (proxy.href) URL.revokeObjectURL(proxy.href);
        this.proxies.delete(id);
      }
    }
    const mode = timelineMode(edit);
    if (mode !== this.preview?.mode) {
      this.releasePreview();
      if (mode) {
        const preview = (this.preview = { mode });
        const stale = () => this.preview !== preview;
        openTimeline(mode, stale).then(
          (gpu) => {
            if (stale()) gpu?.close();
            else preview.gpu = gpu;
          },
          (error) => console.warn('WebGPU preview unavailable', error),
        );
      }
    }
    this.heard = earsOf(edit);
    // Its HTML scenes, so they can be drawn (media.js), and its screen
    // takes' cursors (cursorTrack.js), drawn again once read (and their
    // clicks heard, where its click sounds are on: clickSounds.js).
    this.store.noteScenes?.(edit);
    // Its graphics card passes made ahead, in time the page has spare
    // (fxRender.js): its looks', a brightness matte's and a lifted camera's
    // fill (frame.js passesFor), so the first frame with one isn't held up
    // making them (the stage draws what it can by hand till they're made).
    const passes = passesFor(edit);
    if (passes.length) warmPasses(passes);
    for (const c of edit.clips)
      if (isScreen(c) && c.kind === 'video' && !cursorNow(c.asset))
        loadCursor(this.store, c.asset).then(
          (d) => {
            if (!d) return;
            this.store.changed?.();
            if (clickLevel(c) && this.edit === edit) this.setEdit(edit);
          },
          () => {},
        );
    // What plays changed: scheduled again; only how loud: each clip's
    // loudness from here.
    if (
      this.playing &&
      heardKey(before, this.has, this.solo) !==
        heardKey(this.heard, this.has, this.solo)
    )
      this.schedule();
    else if (this.playing) this.pump();
    if (!this.playing) this.sync();
    this.draw();
  }
  get length() {
    return this.edit ? lengthOf(this.edit) : 0;
  }
  /** Lanes `ids` heard alone, none: all of them again (a muted one stays
      silent). Played from here as they are now. */
  setSolo(ids) {
    const before = heardKey(this.heard, this.has, this.solo);
    this.solo = ids?.length ? new Set(ids) : null;
    if (this.playing && heardKey(this.heard, this.has, this.solo) !== before)
      this.schedule();
    else if (!this.playing) this.warm();
  }
  /** Whether clip `c` of the edit as heard is heard here: as the edit
      has it, and on a lane soloed when some are. */
  hears = (c) => hearsIn(this.heard, c, this.solo);
  /** Where all it plays goes, on its way to the speakers (what the level
      meters hear). */
  bus() {
    const ac = this.store.audioContext();
    if (this.outOf !== ac) {
      this.outOf = ac;
      this.out = ac.createGain();
      this.out.connect(ac.destination);
    }
    return this.out;
  }
  /** Where the playhead is now: the sound's clock while playing, as it's
      heard (what's played reaches the ears a moment later: a few
      milliseconds from the Mac's speakers, a fifth of a second through
      Bluetooth headphones). */
  now() {
    if (!this.playing) return this.t;
    const ac = this.store.audioContext();
    return (
      this.t0 + Math.max(0, ac.currentTime - latency(ac) - this.ac0) * this.rate
    );
  }
  /** Where the sound being made is (what's scheduled goes by this). */
  played() {
    if (!this.playing) return this.t;
    return (
      this.t0 + (this.store.audioContext().currentTime - this.ac0) * this.rate
    );
  }
  /** Timeline time `tl` on the sound's clock. */
  at = (tl) => this.ac0 + (tl - this.t0) / this.rate;
  /** How fast it plays now: 0 stopped, negative backwards (shuttle). */
  get speed() {
    return this.back
      ? -this.back.speed
      : this.playing || this.starting
        ? this.rate
        : 0;
  }
  async play() {
    if (this.playing || this.starting || this.gone || !this.edit) return;
    const len = this.length;
    if (len <= 0) return;
    this.stopBack();
    if (this.t >= len - 1 / 60) this.t = 0;
    // Looping a part: from its start when the playhead's outside it.
    const r = this.loopRange();
    if (r && (this.t < r[0] - 1e-3 || this.t >= r[1] - 1 / 60)) this.t = r[0];
    const ac = this.store.audioContext();
    if (ac.state !== 'running') {
      // Paused (Space again) or closed while the sound wakes: it doesn't
      // start after all (it had, unstoppable until the next Space).
      const go = (this.starting = {});
      await ac.resume().catch(() => {});
      if (this.starting !== go) return;
      this.starting = null;
      if (this.gone) return;
    }
    // Choose once per play. A copy finishing halfway through a shot must
    // never replace a running decoder or change the sound clock.
    for (const proxy of this.proxies.values()) proxy.active = !!proxy.href;
    this.playing = true;
    this.t0 = this.t;
    this.ac0 = ac.currentTime + PRE;
    this.schedule();
    // The sound kept scheduled ahead (a timer, so it plays on in a tab
    // that's hidden).
    clearInterval(this.pumping);
    this.pumping = setInterval(() => this.pump(), 200);
    this.onState?.(true);
    this.onRate?.(this.rate);
    this.loopFrame();
  }
  pause() {
    if (this.starting) {
      this.starting = null;
      this.setRate(1);
      return;
    }
    if (this.back) {
      this.stopBack();
      this.setRate(1);
      this.onState?.(false);
      return;
    }
    if (!this.playing) return;
    this.t = Math.max(0, Math.min(this.length, this.now()));
    this.setRate(1);
    this.generation++;
    this.playing = false;
    cancelAnimationFrame(this.raf);
    clearInterval(this.pumping);
    this.silence();
    for (const v of this.videos.values()) v.pause();
    this.onState?.(false);
    this.onTime?.(this.t);
    this.sync();
    // A video already at the playhead won't fire seeked to redraw the
    // paused frame on the stage in place of the live video plane.
    if (this.screen && !this.screen.hidden) this.draw();
  }
  toggle() {
    return this.playing || this.starting || this.back
      ? this.pause()
      : this.play();
  }
  // The speed it plays at (1 as it is), said to the editor.
  setRate(r) {
    if (this.rate === r) return;
    this.rate = r;
    this.onRate?.(r);
  }
  /** J (`dir` -1) or L (1): plays that way, faster each time it's pressed
      again (nextRate). */
  shuttle(dir) {
    const r = nextRate(this.speed, dir);
    if (r < 0) return this.rewind(-r);
    if (this.back) this.pause();
    if (!this.playing) {
      this.setRate(r);
      return this.play();
    }
    // Faster from where it is: the clock and the sound anew.
    this.t = Math.max(0, Math.min(this.length, this.now()));
    this.setRate(r);
    this.t0 = this.t;
    this.ac0 = this.store.audioContext().currentTime + PRE;
    this.schedule();
  }
  // Backwards at `speed`: the playhead sent back each frame (as a scrub
  // does), silent, to the start (or round to a looped part's end).
  rewind(speed) {
    if (this.playing || this.starting) this.pause();
    if (!this.edit || this.length <= 0) return;
    const was = !!this.back;
    cancelAnimationFrame(this.back?.raf);
    this.back = { speed, last: performance.now(), raf: 0 };
    this.setRate(-speed);
    if (!was) this.onState?.(true);
    const tick = (now) => {
      const b = this.back;
      if (!b) return;
      let t = this.t - ((now - b.last) / 1000) * b.speed;
      b.last = now;
      const r = this.loopRange();
      if (r && this.t > r[0] + 1e-3 && t <= r[0]) t = r[1];
      else if (t <= 0) {
        this.seek(0);
        this.pause();
        return;
      }
      this.seek(t, true);
      b.raf = requestAnimationFrame(tick);
    };
    this.back.raf = requestAnimationFrame(tick);
  }
  stopBack() {
    if (!this.back) return;
    cancelAnimationFrame(this.back.raf);
    this.back = null;
  }
  // The part looping plays round: In to Out, or all of it (null).
  loopRange() {
    const r = this.range;
    if (!this.loop || !r) return null;
    const a = Math.max(0, r[0] ?? 0),
      b = Math.min(this.length, r[1] ?? this.length);
    return b - a > 1 / 30 ? [a, b] : null;
  }
  /** Sends the playhead to `t` (drawn there once its videos are; `scrub`:
      it goes on moving, so a video still on its way to a frame isn't sent
      to another until it's there). */
  seek(t, scrub = false) {
    this.generation++;
    const to = Math.max(0, Math.min(this.length || 0, t));
    if (this.playing) {
      this.t = to;
      this.t0 = to;
      this.ac0 = this.store.audioContext().currentTime + PRE;
      this.schedule();
      return;
    }
    this.t = to;
    this.onTime?.(to);
    this.sync(scrub);
    this.draw();
  }
  loopFrame() {
    cancelAnimationFrame(this.raf);
    const tick = () => {
      if (!this.playing) return;
      let t = this.now();
      const len = this.length;
      // Looping a part: back to its start at its end.
      const r = this.loopRange();
      if (r && r[1] < len && t >= r[1] && this.t0 < r[1]) {
        this.seek(r[0]);
        t = r[0];
      } else if (t >= len) {
        if (this.loop && len > 0) {
          this.seek(r ? r[0] : 0);
          t = r ? r[0] : 0;
        } else {
          this.t = len;
          this.pause();
          this.onEnd?.();
          return;
        }
      }
      this.follow(Math.max(0, t));
      this.draw(Math.max(0, t));
      this.onTime?.(Math.max(0, t));
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /* Videos. */
  // Small independent overlays can saturate the decoder even though they
  // occupy very little of the stage. Only prepare them on explicit opt-in.
  prepareInset(c, v) {
    if (
      !this.preview ||
      this.playing ||
      this.store.held ||
      this.gone ||
      v.gone ||
      v.proxy ||
      !inset(c) ||
      this.proxies.has(c.asset) ||
      Math.max(v.videoWidth, v.videoHeight) < 6000 ||
      !(v.duration > 0 && v.duration <= 90) ||
      this.edit.clips.some(
        (other) =>
          other.asset === c.asset && other.kind === 'video' && !inset(other),
      )
    )
      return;
    try {
      if (localStorage.getItem('fil.webgpuProxies') !== '1') return;
    } catch {
      return;
    }
    const proxy = {};
    this.proxies.set(c.asset, proxy);
    const stale = () => this.proxies.get(c.asset) !== proxy;
    const stopped = () => stale() || this.playing || this.store.held;
    this.store
      .insetBlob(c.asset, stopped)
      .catch(() => null)
      .then((blob) => {
        if (stale()) return;
        if (!blob) {
          if (stopped()) this.proxies.delete(c.asset); // Retry when paused.
          return;
        }
        proxy.href = URL.createObjectURL(blob);
        // Prime the first frame without displacing a paused original.
        // Otherwise Play has to wait for all the new decoders to open.
        if (
          !stopped() &&
          this.videos.get(c.id) === v &&
          this.spare.length < SPARE
        ) {
          const copy = this.newVideo(c, proxy);
          copy.goal = v.goal ?? v.currentTime;
          this.spare.push(copy);
        }
      });
  }
  proxyFor(c) {
    if (!this.playing || !this.preview?.gpu || !inset(c)) return;
    const proxy = this.proxies.get(c.asset);
    if (proxy?.active) return proxy;
  }
  // Clip `c`'s video, to show `time` in its file: the one it has, else one
  // put aside, else a new one.
  videoOf(c, time = c.in || 0) {
    let v = this.videos.get(c.id);
    if (v && v.dataset.asset === mediaOf(c) && v.proxy === this.proxyFor(c))
      return v;
    if (v) letGo(v);
    v = this.spareFor(c, time) || this.newVideo(c);
    this.videos.set(c.id, v);
    return v;
  }
  // A video put aside for clip `c`: the one of its file nearest `time` (a
  // clip split in two plays on in the first half's). Away from there, it's
  // shown once it's been sent there (its filmstrip until then).
  spareFor(c, time) {
    let i = -1,
      gap = Infinity;
    this.spare.forEach((s, k) => {
      const d = Math.abs(s.currentTime - time);
      if (
        s.dataset.asset === mediaOf(c) &&
        s.proxy === this.proxyFor(c) &&
        d < gap
      )
        ((i = k), (gap = d));
    });
    if (i < 0) return null;
    const [v] = this.spare.splice(i, 1);
    v.dataset.clip = c.id;
    v.away = !(
      v.readyState >= 1 &&
      !v.seeking &&
      Math.abs(v.currentTime - time) <= (this.playing ? JUMP : FRAME)
    );
    return v;
  }
  newVideo(c, proxy = this.proxyFor(c)) {
    const v = document.createElement('video');
    v.muted = true;
    // (Its sound's never heard here: sped up or slowed to keep in step, it's
    // resampled, not stretched in steps of about 20 ms, which set a camera's
    // clock back a frame at each change and kept it a frame behind.)
    v.preservesPitch = false;
    v.playsInline = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    v.dataset.asset = mediaOf(c);
    v.dataset.clip = c.id;
    v.proxy = proxy;
    const redraw = () => !this.playing && this.draw();
    // (`at`: when in its file the frame it shows is.)
    v.addEventListener('seeked', () => {
      v.away = false;
      v.at = v.currentTime;
      redraw();
    });
    v.addEventListener('loadeddata', () => {
      v.at = v.currentTime;
      redraw();
    });
    // Its file is here but won't play (ProRes): the stage says why. Playing
    // as it comes and cut off (the media worker gave up waiting for a part):
    // it starts again once it's asked to show (fill), after STREAM_TRIES
    // from the file once it's here; named only if its codec is one this
    // browser can't decode (media.js cantPlay).
    v.addEventListener('error', () => {
      if (v.gone) return;
      if (v.proxy) {
        URL.revokeObjectURL(v.proxy.href);
        v.proxy.href = null;
        v.proxy.active = false;
        return;
      }
      const src = v.currentSrc,
        code = v.error?.code;
      if (isStream(src)) {
        v.streamErrors = (v.streamErrors || 0) + 1;
        v.removeAttribute('src');
        v.load();
        if (code >= 3) this.store.cantPlay?.(mediaOf(c), true);
      } else if (code >= 3 && src.startsWith('blob:'))
        this.store.cantPlay?.(mediaOf(c));
    });
    // Paused, it goes to its frame (sync) once it can.
    v.addEventListener('loadedmetadata', () => {
      if (!this.playing && v.goal != null) v.currentTime = v.goal;
      this.prepareInset(c, v);
    });
    if (v.proxy) {
      v.src = v.proxy.href;
      return v;
    }
    // On screen (or about to be): its file comes before the rest (a
    // scene's, drawn here, even before the edit's scenes are noted), played
    // as it comes where it can be (media.js playHref).
    this.store.noteScene?.(c);
    (this.store.playHref || this.store.href)
      .call(this.store, mediaOf(c), true)
      .then(
        (href) => {
          if (!v.gone && !v.src) this.setSrc(v, href);
        },
        () => {},
      );
    return v;
  }
  // Video `v` set to play `href` (one of the media worker's, in its frame).
  setSrc(v, href) {
    if (this.store.playIn) this.store.playIn(v, href);
    else v.src = href;
  }
  // A video whose file couldn't be had when it was made (a dropped
  // connection, a scene that failed to draw) gets it once it's here: tried
  // again, or Try again (media.js).
  fill(v) {
    if (!v || v.src || v.gone) return;
    const id = v.dataset.asset;
    const href =
      (v.streamErrors >= STREAM_TRIES ? null : this.store.playNow?.(id)) ||
      this.store.hrefNow?.(id);
    if (href) this.setSrc(v, href);
  }
  // A video for each clip of `want` (wanted()); the rest put aside,
  // paused, and past SPARE let go of their files, those put aside longest
  // ago first.
  place(want) {
    // A new shape or frame rate has the scenes drawn again (media.js
    // noteScenes): their videos, showing the old drawing, let go of.
    const size = this.store.sceneSize;
    const drawn = size ? `${size.w}x${size.h}@${size.fps}` : '';
    if (this.drawn !== undefined && drawn !== this.drawn) {
      for (const [id, v] of this.videos)
        if (isSceneId(v.dataset.asset)) {
          letGo(v);
          this.videos.delete(id);
        }
      this.spare = this.spare.filter(
        (v) => !isSceneId(v.dataset.asset) || (letGo(v), false),
      );
    }
    this.drawn = drawn;
    for (const [id, v] of this.videos) {
      const w = want.get(id);
      if (
        w &&
        mediaOf(w.c) === v.dataset.asset &&
        v.proxy === this.proxyFor(w.c)
      )
        continue;
      this.videos.delete(id);
      this.spare.push(v);
    }
    for (const { c, time } of want.values())
      this.fill(this.videos.get(c.id) || this.videoOf(c, time));
    for (const v of this.spare) if (!v.paused) v.pause();
    while (this.spare.length > SPARE) letGo(this.spare.shift());
  }
  // Videos that show at `t`, or soon, and where each should be; what's
  // drawn with a camera tied to it (`tie`, its clip id): a video over the
  // camera under it (an HTML scene, something behind its person), and its
  // finer edges' mask.
  wanted(t, ahead = 0.6) {
    const out = new Map();
    if (!this.edit) return out;
    // (The camera met last, going up the lanes.)
    let cam = null;
    for (const s of shotsAt(this.edit, t)) {
      const c = s.clip;
      // (A placeholder to record into has no file yet.)
      if (c.kind !== 'video' || !c.asset) continue;
      const local = Math.max(0, Math.min(c.dur, t - c.at));
      // Outside its own time (a transition into or out of it), its first
      // or last frame, held, as the export draws it: not played.
      // (A freeze frame is never played: its video waits on its frame.)
      out.set(c.id, {
        c,
        time: sourceTime(c, c.at + local),
        on: t >= c.at && t < c.at + c.dur && !isFreeze(c),
        tie: isPerson(c) ? null : cam,
      });
      if (isPerson(c)) cam = c.id;
    }
    // The next ones, ready at their first frame; one that carries on from a
    // clip shown plays on in that one's video once it's over.
    const shown = [...out.values()].map((w) => w.c);
    for (const { c } of clipsNear(this.edit, t, t + ahead)) {
      if (c.kind !== 'video' || !c.asset || out.has(c.id)) continue;
      if (!(c.at > t && c.at - t < ahead) || shown.some((a) => carriesOn(a, c)))
        continue;
      out.set(c.id, {
        c,
        time: sourceTime(c, c.at),
        on: false,
        soon: c.at - t <= HEAD_START && !isFreeze(c),
      });
    }
    // A cut-out clip's finer edges (or a person's something sits behind,
    // behind.js): their mask's video, kept in step.
    for (const w of [...out.values()]) {
      const cc = cutFor(this.edit, w.c);
      const mc = matteClip(cc);
      if (mc)
        out.set(mc.id, {
          c: mc,
          time: w.time - matteOf(cc).from,
          on: w.on,
          soon: w.soon,
          tie: w.c.id,
        });
    }
    return out;
  }
  // Paused: every video in view at its exact frame (`scrub`: but one still
  // on its way to a frame, which shows that one meanwhile).
  sync(scrub = false) {
    this.warm();
    this.sharedVideo = null;
    const want = this.wanted(this.t);
    this.place(want);
    for (const { c, time } of want.values()) {
      const v = this.videos.get(c.id);
      v.pause();
      if (v.readyState >= 1) this.prepareInset(c, v);
      v.goal = time;
      if (v.readyState < 1 || (scrub && v.seeking)) continue;
      if (Math.abs(v.currentTime - time) > FRAME) v.currentTime = time;
      else if (!v.seeking) v.away = false;
    }
  }
  // Playing: the videos in view keep up with the clock, and what's tied to
  // a camera (wanted) with that camera.
  follow(t) {
    const want = this.wanted(t);
    // Identical copies of a shot must stay on the very same frame. Playing
    // four 8K videos for one source can exhaust the hardware decoder.
    this.sharedVideo = null;
    if (this.preview?.gpu && want.size > 1) {
      const clocks = [];
      for (const { c, on, tie } of want.values()) {
        if (!on || tie || !isPerson(c) || ramped(c) || c.behind || matteClip(c))
          continue;
        const other = clocks.find(
          (o) =>
            o.asset === c.asset &&
            o.at === c.at &&
            o.dur === c.dur &&
            (o.in || 0) === (c.in || 0) &&
            speedOf(o) === speedOf(c),
        );
        if (other) {
          (this.sharedVideo ??= new Map()).set(c.id, other.id);
          want.delete(c.id);
        } else clocks.push(c);
      }
      for (const w of want.values())
        w.tie = this.sharedVideo?.get(w.tie) ?? w.tie;
    }
    this.place(want);
    // How far each video playing is ahead of the clock (behind, below 0), in
    // the edit's seconds (`by`), and how much faster than its speed it's
    // playing to come back (`k`): a camera's, for what's tied to it (met
    // after it).
    const slip = new Map();
    for (const { c, time, on, soon, tie } of want.values()) {
      const v = this.videos.get(c.id);
      if (v.readyState < 1) continue;
      if (v.went) this.gotGoing(v);
      if (soon) {
        // About to show: on its way, so it's on its frame at the cut.
        const sp = speedAt(c, 0) * this.rate;
        v.playbackRate = sp;
        if (
          v.paused &&
          this.startsIn(t, c.at + (v.currentTime - time) / sp) <=
            this.startOf(c) + TICK / 2
        )
          this.go(v, c);
        continue;
      }
      if (!on) {
        if (!v.paused) v.pause();
        v.went = null;
        if (Math.abs(v.currentTime - time) > 0.05) v.currentTime = time;
        else if (!v.seeking) v.away = false;
        continue;
      }
      // Past the end of its file (a ramp that plays more of it than there
      // is): held on its last frame, as the export holds it, and sent there
      // once, not again each frame (it had shown its last key frame).
      const end = v.duration || Infinity;
      if (time >= end - 0.02) {
        if (!v.paused) v.pause();
        if (!v.seeking && v.currentTime < end - 0.02) v.currentTime = end;
        else if (!v.seeking) v.away = false;
        continue;
      }
      // (Ramped: its speed here, speedMap.js.)
      const sp = speedAt(c, t - c.at) * this.rate;
      // Tied to a camera: kept to where that camera is, not the clock, and
      // as fast as it's going (catching up, it's a little faster).
      const s = tie ? slip.get(tie) : null;
      const { by, k } = s || { by: 0, k: 1 };
      let off = v.currentTime - time - by * sp;
      const pace = paceOf(off, sp * k, this.rate, s ? TIED_STEP : IN_STEP);
      if (pace == null || v.ended) {
        v.currentTime = time + by * sp;
        v.playbackRate = sp * k;
        v.went = null;
        off = 0;
      } else {
        if (v.playbackRate !== pace) v.playbackRate = pace;
        if (!v.seeking) v.away = false;
        if (!v.paused && !v.seeking)
          slip.set(c.id, { by: (v.currentTime - time) / sp, k: pace / sp });
      }
      // Past the end of its file (held for a transition), it waits there;
      // else it's told to play as long before the clock reaches its frame as
      // it takes to get going (at once, playing on from a seek).
      if (
        v.paused &&
        time < (v.duration || Infinity) - 0.05 &&
        this.startsIn(t, t + off / sp) <= this.startOf(c) + TICK / 2
      )
        this.go(v, c);
    }
  }
  // Video `v` (clip `c`'s) told to play, and when, to see how long it takes
  // to get going (gotGoing).
  go(v, c) {
    v.play().catch(() => {});
    const id = mediaOf(c);
    v.went = {
      at: performance.now(),
      from: v.currentTime,
      keys: [id, kindOf(id)],
    };
  }
  // Video `v`, told to play, once it's got going: how long that took, kept
  // (half the last, half this) for the next of its file and its kind.
  gotGoing(v) {
    const g = v.went;
    const moved = v.currentTime - g.from;
    if (v.paused || v.seeking || moved < 1e-3) return;
    v.went = null;
    const took = Math.max(
      0,
      Math.min(
        HEAD_START,
        (performance.now() - g.at) / 1000 - moved / (v.playbackRate || 1),
      ),
    );
    for (const k of g.keys)
      this.starts.set(
        k,
        this.starts.has(k) ? (this.starts.get(k) + took) / 2 : took,
      );
  }
  /** How long a video of clip `c`'s file takes to get going once it's told
      to play, as far as one's been seen to (seconds). */
  startOf(c) {
    const id = mediaOf(c),
      k = kindOf(id);
    return this.starts.get(id) ?? this.starts.get(k) ?? STARTS[k] ?? HEAD_START;
  }
  /** Seconds till the clock, as it's heard, goes from `t` (where it is) to
      timeline time `tl`: and till it's under way, just started. */
  startsIn(t, tl) {
    const ac = this.store.audioContext();
    return (
      Math.max(0, this.ac0 + latency(ac) - ac.currentTime) +
      (tl - t) / this.rate
    );
  }

  /* Sound. */
  silence() {
    for (const v of this.voices.values()) {
      v.off = true;
      for (const p of v.parts) {
        try {
          p.src.stop();
        } catch {
          /* never started */
        }
        p.src.disconnect();
        p.fade.disconnect();
      }
      v.gain.disconnect();
    }
    this.voices.clear();
  }
  // Every clip heard from where the playhead is, scheduled on the clock.
  schedule() {
    this.silence();
    this.pump();
  }
  // A file that can be read here (a clean sound only once the canvas has
  // it).
  has = (id) => !!this.store.url?.(id);
  // How the edit sounds together (mix.js): worked out again when it
  // changes or a file it waited for is measured.
  mix() {
    const e = this.heard;
    const was = this.mixed;
    if (
      was?.edit === e &&
      !was.waits.some((id) => this.store.quietIf?.(id) !== undefined)
    )
      return was.plan;
    const info = mixInfo(this.store, e);
    const plan = mixPlan(e, info);
    const waits = [
      ...new Set(
        e.clips
          .filter((c) => heard(e, c) && info.quiet(c.asset) === undefined)
          .map((c) => c.asset),
      ),
    ];
    this.mixed = { edit: e, plan, waits };
    return plan;
  }
  // Voice `v`'s loudness on its gain from `from` (anew, `fresh`), or on
  // from where it's scheduled to, up to GAIN_AHEAD past the playhead.
  gain(v, plan, from, fresh) {
    const c = v.c;
    const end = endOf(c);
    const a = fresh ? from : v.gainTo;
    const b = Math.min(end, this.played() + GAIN_AHEAD);
    v.mixKey = plan.key;
    if (!fresh && a >= b - 1e-6) return;
    putGain(
      v.gain.gain,
      gainPoints(c, plan, a, Math.max(b, a + 1e-3)),
      this.at,
      fresh,
    );
    v.gainTo = Math.max(b, a + 1e-3);
  }
  // Each clip heard in the next AHEAD seconds, scheduled up to there.
  pump() {
    if (!this.playing || !this.heard || this.rate > SOUND_RATE) return;
    const ac = this.store.audioContext();
    const now = this.played();
    const plan = this.mix();
    for (const c of this.heard.clips) {
      if (
        !this.hears(c) ||
        endOf(c) <= now ||
        c.at > now + AHEAD ||
        !backHeard(c, this.has)
      )
        continue;
      const id = soundOf(c, this.has);
      const snd = this.store.soundNow(id);
      if (snd === null) continue;
      if (snd === undefined) {
        // Still being read: heard from where the playhead is once it is.
        if (!this.reading.has(id)) {
          this.reading.add(id);
          this.store.soundOf(id).then(() => {
            this.reading.delete(id);
            this.pump();
          });
        }
        continue;
      }
      // (Its sound from its own place in the file, edit.js soundIn, at
      // its speed as it goes, speedMap.js.)
      const end = Math.min(snd.len, soundAt(c, c.dur));
      let v = this.voices.get(c.id);
      if (!v) {
        const from = Math.max(now, c.at);
        // (A sound played later starts from the file's start, later.)
        const f = Math.max(0, soundAt(c, from - c.at));
        if (f >= end) continue;
        const gain = ac.createGain();
        gain.connect(this.bus());
        v = { c, id, gain, parts: new Set(), upto: f, first: true, lag: 0 };
        this.gain(v, plan, from, true);
        this.voices.set(c.id, v);
      } else if (v.c !== c || v.mixKey !== plan.key) {
        // Louder, quieter or ducked otherwise: from here (what plays is
        // the same, or it would have been scheduled again).
        v.c = c;
        this.gain(v, plan, Math.max(now, c.at), true);
      } else if (v.gainTo < Math.min(endOf(c), now + GAIN_AHEAD / 2))
        this.gain(v, plan, 0, false);
      this.feed(v, end, now);
    }
  }
  // Voice `v`'s next stretches, up to its end in its file (`end`) or
  // AHEAD seconds from `now`, each as soon as it's decoded.
  feed(v, end, now) {
    const c = v.c;
    while (
      !v.wait &&
      v.upto < end - 1e-6 &&
      c.at + soundTimeAt(c, v.upto) < now + AHEAD
    ) {
      // (Words put back are played as they're made: MediaStore backPart.)
      const part = c.backAt
        ? this.store.backPartNow(c)
        : this.store.partNow(v.id, v.upto);
      if (part) {
        this.addPart(v, part, end);
        continue;
      }
      v.wait = true;
      (c.backAt ? this.store.backPart(c) : this.store.part(v.id, v.upto)).then(
        () => {
          v.wait = false;
          if (!v.off) this.pump();
        },
        // It can't be decoded: the rest stays silent.
        () => {
          v.wait = false;
          v.upto = end;
        },
      );
    }
  }
  // Stretch `part` scheduled for voice `v`, from where it's got to.
  addPart(v, part, end) {
    const ac = this.store.audioContext();
    const clock = ac.currentTime;
    const c = v.c;
    // (Shuttled faster, it's heard faster, higher; ramped, at its speed as
    // it goes, speedMap.js.)
    const sp = speedOf(c) * this.rate;
    const tl = (f) => c.at + soundTimeAt(c, f);
    let f = v.upto;
    const to = Math.min(part.end, end);
    const more = to < end - 1e-6;
    v.upto = to;
    // On the clock, as late as the stretches before it started.
    let when = this.at(tl(f)) + v.lag;
    // Due a while ago (it took a while to decode): from where the clock is.
    const late = when < clock - 0.02;
    if (late) {
      f = ramped(c)
        ? soundAt(c, tl(f) - c.at + (clock + 0.01 - when) * this.rate)
        : f + (clock + 0.01 - when) * sp;
      when = clock + 0.01;
      if (f >= to) return;
    } else if (when < clock) {
      // Due a moment ago (the clock moved on as it was scheduled): it
      // starts now, and the rest of it follows on from there.
      v.lag += clock - when;
      when = clock;
    }
    const src = ac.createBufferSource();
    src.buffer = part.buf;
    // (Into the next stretch's fade: SEAM on the clock.)
    const head = tl(f) - c.at,
      tail = tl(to) - c.at + (more ? SEAM * this.rate : 0);
    putRate(
      src.playbackRate,
      c,
      head,
      tail,
      (lt) => this.at(c.at + lt) + v.lag,
      this.rate,
      ac.sampleRate,
    );
    const fade = ac.createGain();
    src.connect(fade).connect(v.gain);
    // Faded in where the stretch before fades out (silent until then: a
    // start between two samples renders the one before it), and out into
    // the next.
    const g = fade.gain;
    if (!v.first && !late) {
      g.value = 0;
      g.setValueAtTime(0, when);
      g.linearRampToValueAtTime(1, when + SEAM);
    }
    if (more) {
      const e = this.at(tl(to)) + v.lag;
      g.setValueAtTime(1, e);
      g.linearRampToValueAtTime(0, e + SEAM);
    }
    src.start(
      when,
      Math.max(0, f - part.at),
      to - f + (!more ? 0 : ramped(c) ? soundAt(c, tail) - to : SEAM * sp),
    );
    v.first = false;
    const p = { src, fade };
    v.parts.add(p);
    src.onended = () => {
      v.parts.delete(p);
      src.disconnect();
      fade.disconnect();
    };
    // The next, decoded ahead.
    if (more) this.store.part(v.id, to).catch(() => {});
  }
  // Paused: the sound from the playhead on decoded once it stays put, so
  // it plays at once.
  warm() {
    clearTimeout(this.warming);
    this.warming = setTimeout(() => {
      if (this.playing || !this.edit) return;
      const t = this.t;
      for (const c of this.heard.clips) {
        if (!this.hears(c) || endOf(c) <= t || c.at > t + AHEAD) continue;
        (c.backAt
          ? this.store.backPart(c)
          : this.store.part(
              soundOf(c, this.has),
              Math.max(0, soundAt(c, Math.max(t, c.at) - c.at)),
            )
        ).catch(() => {});
      }
    }, 150);
  }

  /* Drawing. */
  media = Object.assign(
    (c, time) => {
      if (!c.asset) return null;
      if (c.kind === 'image') {
        this.store.onScreen(c.asset);
        return this.store.imageNow(c.asset) || this.store.posterNow(c.asset);
      }
      const v =
        this.videos.get(this.sharedVideo?.get(c.id) ?? c.id) ||
        this.videoOf(c, time);
      this.fill(v);
      if (!v.away && v.readyState >= 2 && v.videoWidth)
        return { img: this.still(v), w: v.videoWidth, h: v.videoHeight };
      // Until it can show its frame, only one from its own stretch of its
      // file: the video's, its filmstrip's nearest there, or before its file
      // is here, its poster where that's its start. A long recording cut into many clips
      // had shown another of them (its filmstrip a frame every 20 s or so)
      // as the playhead was dragged over it.
      const id = mediaOf(c);
      // (A freeze frame's stretch is its one frame.)
      const from = isFreeze(c) ? c.freeze : c.in || 0,
        to = isFreeze(c) ? from : fileEnd(c);
      // The video's own frame while it seeks on within the clip (the
      // playhead dragged along it), near the one asked for: the frame it
      // shows (`at`), not where it's going.
      if (
        v.readyState >= 2 &&
        v.videoWidth &&
        v.at >= from - SLACK &&
        v.at <= to + SLACK
      )
        return { img: this.still(v), w: v.videoWidth, h: v.videoHeight };
      const th = this.store.thumbsNow(id);
      const step = th.step || 1;
      const lo = Math.max(0, Math.ceil((from - SLACK) / step)),
        hi = Math.min(th.list.length - 1, Math.floor((to + SLACK) / step));
      const b =
        lo <= hi
          ? th.list[Math.max(lo, Math.min(hi, Math.round(time / step)))]?.bmp
          : null;
      if (b) return { img: b, w: b.width, h: b.height };
      return isSceneId(id) || from <= SLACK ? this.store.posterNow(id) : null;
    },
    {
      // Its finer edges' mask at `time` in its file (frame.js), once its
      // video can show it; till then the segmenter's.
      matte: (c, time) => {
        const mc = matteClip(c);
        if (!mc) return null;
        const v =
          this.videos.get(mc.id) || this.videoOf(mc, time - matteOf(c).from);
        this.fill(v);
        return !v.away && v.readyState >= 2 && v.videoWidth
          ? { img: this.still(v), w: v.videoWidth, h: v.videoHeight }
          : null;
      },
      // The picture behind someone cut out (cutout.js).
      picture: (id) => {
        this.store.onScreen(id);
        return this.store.imageNow(id);
      },
      // Someone cut out, as it plays: quicker edges, sharp ones once it's paused.
      quick: () => this.playing,
      // The editor's stage: drawn now, nothing waited for (a look's passes
      // still being made: what CSS can of it, frame.js onCard).
      live: true,
    },
  );
  draw(t = this.playing ? this.now() : this.t) {
    const cv = this.canvas;
    if (!cv || !this.edit) return;
    const preview = this.playing && this.preview;
    // Never accumulate a queue behind the audio clock. The next tick
    // samples all lanes afresh once this one has been submitted.
    if (preview?.busy) return;
    const ctx = cv.getContext('2d');
    // Playing, every video brought to its frame now, all at once, and held
    // there for the whole drawing (still): a video out of the page is brought
    // to its frame as it's drawn, and moves on to the next once it's drawn
    // again a few milliseconds on, so what's drawn later in a drawing (the
    // person drawn again, a scene) could be a frame on from the camera.
    try {
      if (this.playing && typeof VideoFrame === 'function') {
        this.held = new Map();
        for (const v of this.videos.values())
          if (!v.away && v.readyState >= 2 && v.videoWidth)
            dot().drawImage(v, 0, 0, 1, 1);
      }
      const options = {
        W: cv.width,
        H: cv.height,
        media: this.media,
        skip: this.skip,
        marks: !this.bare,
      };
      if (preview?.gpu && this.screen && this.held && !this.skip?.size) {
        const stack = videoStack(this.edit, t, this.media);
        if (
          stack?.layers.every(
            ({ img, still }) => still || img instanceof VideoFrame,
          )
        ) {
          stack.generation = this.generation;
          const held = this.held;
          this.held = null;
          this.drawPreview(preview, stack, held, ctx, t, options);
          return;
        }
      }
      if (this.screen) this.screen.hidden = true;
      drawFrame(ctx, this.edit, t, options);
    } finally {
      for (const f of this.held?.values() || []) f?.close();
      this.held = null;
    }
    if (!this.playing) for (const fn of this.watch) fn();
  }
  async drawPreview(preview, stack, held, ctx, t, options) {
    const generation = this.generation;
    preview.busy = true;
    try {
      options.base = await preview.gpu.render(
        stack,
        options.W,
        options.H,
        this.screen,
      );
    } catch (error) {
      console.warn('WebGPU preview failed, using normal playback', error);
      preview.gpu.close();
      preview.gpu = null;
    } finally {
      for (const f of held.values()) f?.close();
      preview.busy = false;
      if (this.preview !== preview) preview.gpu?.close();
    }
    // Pause, seek, resize and edit changes supersede an in-flight frame.
    if (
      generation === this.generation &&
      this.preview === preview &&
      this.playing
    ) {
      if (this.screen) this.screen.hidden = !options.base;
      drawFrame(ctx, this.edit, t, options);
    }
  }
  releasePreview() {
    if (!this.preview?.busy) this.preview?.gpu?.close();
    this.preview = null;
  }
  // Video `v`'s frame to draw: while a frame's drawn playing, the one it
  // showed as the drawing began (draw), else the video. (The person drawn
  // again over what's behind them had been a frame ahead of the camera
  // under them about half the time.) Not a see-through one's: drawn as a
  // frame of its own it's turned into colours anew each time, five times the
  // work, and an HTML scene or a mask is drawn once.
  still(v) {
    const h = this.held;
    if (!h) return v;
    if (!h.has(v)) {
      let f = null;
      try {
        f = new VideoFrame(v);
        // (Only one drawn as the video is, turned as it's shown.)
        if (
          /A/.test(f.format || '') ||
          f.displayWidth !== v.videoWidth ||
          f.displayHeight !== v.videoHeight
        ) {
          f.close();
          f = null;
        }
      } catch {
        f = null;
      }
      h.set(v, f);
    }
    return h.get(v) || v;
  }

  destroy() {
    this.gone = true;
    this.releasePreview();
    this.offCut?.();
    this.offPix?.();
    this.starting = null;
    this.playing = false;
    this.stopBack();
    cancelAnimationFrame(this.raf);
    clearInterval(this.pumping);
    clearTimeout(this.warming);
    this.silence();
    this.out?.disconnect();
    for (const v of [...this.videos.values(), ...this.spare]) letGo(v);
    for (const proxy of this.proxies.values())
      if (proxy.href) URL.revokeObjectURL(proxy.href);
    this.proxies.clear();
    this.videos.clear();
    this.spare = [];
  }
}

// How long what's played takes to reach the ears (seconds; now).
const latency = (ac) => (ac.baseLatency || 0) + (ac.outputLatency || 0);
const inset = (c) =>
  c.kind === 'video' &&
  c.ov &&
  c.scale <= 1 / 3 &&
  !c.keys?.scale &&
  !c.crop &&
  !c.keys?.cropl &&
  !c.cut &&
  !c.grp &&
  !c.html &&
  !isScreen(c) &&
  mediaOf(c) === c.asset;
// A canvas to draw a video's pixel on, to bring it to its frame now (a
// frame made of it is the one it was last drawn at): large enough to be the
// graphics card's (a smaller one is the processor's, and each frame of a
// camera had to be read back to it).
let dotCtx = null;
const dot = () => {
  if (!dotCtx) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    dotCtx = c.getContext('2d');
  }
  return dotCtx;
};
// The kind of video file `id` is, for how long one takes to get going: an
// HTML scene's (silent, every frame its own), a mask's, or any other.
const kindOf = (id) =>
  isSceneId(id) ? 'scene' : isMatteId(id) ? 'matte' : 'video';

// Video `v` lets go of its file, and what it read and decoded of it.
function letGo(v) {
  v.gone = true;
  v.pause();
  v.removeAttribute('src');
  v.load();
}
/** Whether clip `b` carries on from where clip `a` ends: the same file,
    from where it was, at the speed it was, on the same lane, with no
    transition between (a clip split in two). */
export function carriesOn(a, b) {
  // (A freeze frame waits on its frame: nothing carries on into or out of it.)
  if (isFreeze(a) || isFreeze(b)) return false;
  return (
    mediaOf(a) === mediaOf(b) &&
    a.track === b.track &&
    !b.trans?.type &&
    b.at - endOf(a) > -1e-3 &&
    b.at - endOf(a) < 0.02 &&
    playsOn(a, b)
  );
}

/** Whether clip `c` of edit `edit` is heard with lanes `solo` (a Set)
    soloed: as the edit has it (mix.js heard: a muted lane or clip never
    is), and on one of them when there are any. */
export function hearsIn(edit, c, solo) {
  return heard(edit, c) && (!solo || solo.has(c.track));
}
// What decides what plays (each clip heard, with lanes `solo` soloed, from
// where in which file, at what speed), to know when to schedule it again;
// how loud is the mix's.
function heardKey(edit, has, solo) {
  if (!edit) return '';
  return JSON.stringify(
    edit.clips
      .filter((c) => hearsIn(edit, c, solo))
      .map((c) => [
        c.id,
        c.at,
        c.dur,
        c.in,
        c.speed,
        rampKey(c),
        c.sd,
        soundOf(c, has),
      ]),
  );
}
