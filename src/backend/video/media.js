/* The files a video edit plays (VideoEditor.jsx): each one's bytes
   (fileCache.js, downloaded once and kept), so a video seeks at once, its
   sound is decoded for playing and its waveform, its frames for the
   timeline's filmstrip, and the export reads the same bytes. A file's link
   (`url(assetId)`) is asked for when it's fetched, since links expire;
   `asset(assetId)` is its row, for a video's poster while it loads.

   A sound is never decoded whole (a long screen recording's runs to
   gigabytes): a stretch of it (SEG seconds) at a time, as the playhead or
   the export gets to it, at the rate it's played at, the stretches used
   longest ago let go past KEEP bytes; its waveform is read once a tab, a
   little at a time. Only a file Mediabunny can't read is decoded whole,
   as the browser does it.

   An HTML scene's clip plays `scene:<file>#<changes>` (edit.js mediaOf):
   the scene's page with its changes, drawn frame by frame into a silent
   MP4 here (sceneRender.js) at the edit's size (a see-through one's a
   WebM with its alpha), kept on the disk like a download, and shown as
   it's drawn: its newest frame is its poster. A Code node's page shows
   library pictures by address (facet:asset/<id>, as a picture turned into
   motion design does): they're written into the page as data first, since
   it's drawn in a frame that can't reach them; the videos and sounds it
   plays by address are handed to that frame as their files.

   A new build takes away the files an older tab loads parts from on demand. So
   what draws scenes and reads videos is loaded as soon as an editor opens
   (warm), not when the first scene is drawn, perhaps after an update. A file
   that can't be had is tried again once, a moment on, then waits for Try again
   (retry).

   Where it can (mediaStream.js), a library file plays as it downloads: the
   player's videos play it through the media worker (playHref) and its
   sound is read from its parts (soundOf), both from what's arrived, asking
   for what they need next (fileParts.js). Its waveform, filmstrip and the
   export wait for all of it, as before. */

import { whenFree } from './recBusy.js';
import { want, hurry, release } from './fileCache.js';
import { frameNow, mayStream, mediaFrame, onFrame } from './mediaStream.js';
import { isStream, partReader, streamUrl } from './fileParts.js';
import { PEAKS_PER_S, scalePeaks, soundReader, Unreadable } from './sound.js';
import { levelsOf, quietOf } from './quiet.js';
import { kitUrl, kitAsset } from './inserts.js';
import { FRESH_FOR, NOT_IN_STORAGE } from './freshLink.js';
import { frameOf, isSceneId, mediaOf, trackOf } from './edit.js';
import { customize, sceneInfo, SCENE_DRAWN } from './scene.js';
import { workspaceFace } from '../workspaceFonts.js';
import { isStaleBuild } from '../newBuild.js';
import { withKeys } from './keyframes.js';
import {
  ON_BLACK,
  hevcSeeThrough,
  playsHere,
  readsSeeThrough,
  showsSeeThrough,
  trackSeeThrough,
  videoCodec,
  whyCantPlay,
} from './codecs.js';
import { ROOM_AROUND, cleanedPart } from './backClean.js';
import { FRAME_BLOCK, TooDear, rangeSource, readFrames } from './takeFrames.js';

let bunny = null;
/** Mediabunny, loaded the first time it's needed (frames and export). */
export const mediabunny = () => (bunny ||= import('mediabunny'));
// Files read for their frames, their key frames marked where they weren't
// (MediaStore.seekBlob), by id, for the tab.
const seekable = new Map();
// Whether each video is see-through in HEVC (codecs.js), by id, for the tab.
const clearFiles = new Map();
/** The name scene `id` drawn at `w` × `h` and `fps` is kept by; one laid
    out at a smaller `lay` and drawn bigger (a 4K export) says so, so the
    4K drawings made before that, laid out at 4K, aren't used. */
export const sceneKey = (id, w, h, fps, lay) =>
  `${id}@${w}x${h}@${fps}@d${SCENE_DRAWN}${lay && lay.w < w ? `@from${lay.w}x${lay.h}` : ''}`;

const THUMB_H = 64;
// Filmstrips are made once a tab, one file at a time, the one looked at
// last first. The ones not looked at for FILM_KEPT_MS go first once there
// are FILM_FRAMES frames; none are made past twice that. (By frames, and never
// what's on screen: a long edit zoomed out shows more files than a count of
// them could keep, and each draw threw away the strips the last one made.)
const FILM_FRAMES = 3600;
const FILM_KEPT_MS = 3000;
const films = new Map(); // asset id → { step, ar, list: [{ bmp, url }], done, at }
const filmsToMake = new Map(); // asset id → { rec, asker }
let filmsMaking = false;
const filmFrames = () => {
  let n = 0;
  for (const rec of films.values()) n += rec.list.length;
  return n;
};
async function makeFilms() {
  if (filmsMaking) return;
  filmsMaking = true;
  try {
    while (filmsToMake.size) {
      let id = null;
      for (const [k, next] of filmsToMake)
        if (id == null || next.rec.at >= filmsToMake.get(id).rec.at) id = k;
      const { rec, asker } = filmsToMake.get(id);
      filmsToMake.delete(id);
      if (films.get(id) !== rec || filmFrames() > FILM_FRAMES * 2) continue;
      const made = makeFilm(id, rec, asker);
      // (A scene's waits until it's drawn, perhaps minutes: not the others.)
      if (!isSceneId(id)) await made;
    }
  } finally {
    filmsMaking = false;
  }
}
// Waveforms too, read one file at a time, the last WAVES kept.
const WAVES = 300;
const waves = new Map(); // asset id → { peaks: Float32Array | null, quiet (quiet.js) | null, done }
let waveLine = Promise.resolve();

// A stretch of sound is SEG seconds of its file, and holds a little of the
// next (TAIL), for the two to cross-fade over and to play it faster; it's
// decoded from PAD before to PAD after (a decoder and the resampler settle
// there). The stretches kept, at most.
export const SEG = 10;
// A sound still downloading is read in shorter stretches (soundFile): its
// first plays once this much of its file is here, not SEG.
const SEG_COMING = 2;
const segOf = (s) => s.seg || SEG;
const TAIL = 0.1;
const PAD = 0.2;
// Two stretches meet in a cross-fade this long (player.js too).
export const SEAM = 0.005;
const KEEP = 160 * 1024 ** 2;
// A library picture in a page (pageAssets.js), and what shows for one that
// can't be had (an empty picture, not a broken one).
const PAGE_ASSET =
  /facet:asset\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/g;
const NO_PICTURE =
  'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
/** Whether library file `blob` (its row `row`) is a video or a sound, which
    a scene plays rather than shows. */
export const playedFile = (blob, row) =>
  /^(video|audio)\//.test(blob?.type || '') ||
  row?.kind === 'video' ||
  row?.kind === 'audio';
const dataUrl = (b) =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.readAsDataURL(b);
  });
/** Picture `blob` as a data URL for a scene `w` × `h`: no larger than half
    again what covers the frame (a page may crop into it), a JPEG unless it
    has see-through parts. */
async function pictureData(blob, w, h) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 1.5 * Math.max(w / bmp.width, h / bmp.height));
  const c = new OffscreenCanvas(
    Math.max(1, Math.round(bmp.width * k)),
    Math.max(1, Math.round(bmp.height * k)),
  );
  const g = c.getContext('2d');
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  let clear = false;
  if (blob.type !== 'image/jpeg') {
    const px = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < px.length && !clear; i += 4 * 7) clear = px[i] < 250;
  }
  return dataUrl(
    await c.convertToBlob(
      clear ? { type: 'image/png' } : { type: 'image/jpeg', quality: 0.9 },
    ),
  );
}
// The stores open now: filmstrips are made while one is, and each hears of
// them.
// How often what shows files and scenes coming in hears of it, in ms.
const PROGRESS_MS = 250;
// While the edit plays, how long a filmstrip waits between frames, in ms.
const FILM_HOLD_MS = 150;
// How long a file that couldn't be had waits to be tried again.
const RETRY_MS = 2000;
// A sound that couldn't be read is read afresh when asked for this long
// after (or at once by an export, soundOf's `again`): never kept as a sound
// with nothing in it (an export would leave the take out without a word).
const SOUND_RETRY_MS = 20000;
// Made videos whose sound is measured (madeLevels), each read by its own key.
let madeN = 0;
// The parts drawing a scene and reading a video load, loaded once a tab.
let warmed = null;
const warm = () =>
  typeof document !== 'undefined' &&
  (warmed ||= Promise.all([import('./sceneRender.js'), mediabunny()]).catch(
    () => {},
  ));
// A library file (an asset's id) can play as it downloads, where the media
// frame runs; not a scene drawn here, a mask, nor one of Fil's own.
const ASSET = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const streams = (id) =>
  typeof document !== 'undefined' && ASSET.test(id) && !kitUrl(id);
// (In parts from the start where it can be, whether or not the media
// worker has answered yet: a worker slow to come plays them once it does.)
const canStream = () => mayStream();
/** Whether library file `row` plays as it comes: a video or a sound. A
    page, a picture or a font is wanted whole, so it's downloaded whole (a
    page the canvas had read whole was answered from the browser's
    compressed copy when its parts were asked for: fileParts.js). */
export const playsAsItComes = (row) =>
  row?.kind === 'video' ||
  row?.kind === 'audio' ||
  /^(video|audio)\//.test(row?.mime_type || '');

const stores = new Set();
const anyStore = () => stores.values().next().value;
const filmsChanged = () => stores.forEach((s) => s.changed());
// The media worker answering late: each store's videos waiting for it are
// drawn again, so they take their links (player.js fill, playNow).
onFrame(() => stores.forEach((s) => s.changed()));

const frameFacts = new Map();
async function readFramesOf(store, id) {
  const mb = await mediabunny();
  if (store.status(id)?.state === 'ready')
    return readFrames(mb, new mb.BlobSource(await store.blob(id)));
  const url = store.url(id);
  const row = store.asset?.(id);
  if (!url || /webm/.test(row?.mime_type || '')) return null;
  const get = async (from, to) => {
    const stop = new AbortController();
    const res = await fetch(url, {
      headers: { Range: `bytes=${from}-${to - 1}` },
      signal: stop.signal,
    });
    // (A server giving the whole file: not a byte more of it.)
    if (res.status !== 206) {
      stop.abort();
      throw new TooDear('No partial reads.');
    }
    size ??=
      Number(/\/(\d+)$/.exec(res.headers.get('content-range') || '')?.[1]) ||
      row?.size_bytes ||
      null;
    return new Uint8Array(await res.arrayBuffer());
  };
  let size = null;
  const first = await get(0, FRAME_BLOCK);
  if (!size) return null;
  return readFrames(mb, rangeSource(mb, size, get, first).source);
}
export class MediaStore {
  constructor({ url, asset, link, onChange }) {
    // The Insert tab's files (inserts.js) come with Fil; one this tab
    // doesn't list, by the link signed for it here (fresh).
    this.url = (id) => kitUrl(id) || url(id) || this.linked(id);
    this.asset = (id) =>
      kitAsset(id) || asset?.(id) || this.signed.get(id)?.row;
    // `link(id)`: a link to a file this tab doesn't list, signed now
    // (freshLink.js), { url, row } or null when storage hasn't it.
    this.link = typeof link === 'function' ? link : null;
    this.signed = new Map(); // asset id → { url, row, at }, signed here
    this.signing = new Map(); // asset id → Promise<link | null>, being signed
    this.onChange = onChange;
    this.files = new Map(); // asset id → its record (fileCache.js)
    this.hrefs = new Map(); // asset id → blob: link to its bytes
    this.images = new Map(); // asset id → { img, w, h }
    this.posters = new Map(); // asset id → { img, w, h }
    this.metas = new Map(); // asset id → { w, h, len }
    this.sounds = new Map(); // asset id → Promise<sound | null> (soundOf)
    this.heard = new Map(); // asset id → its sound or null, once read
    this.unread = new Set(); // asset ids whose sound nothing here could decode
    this.soundErrors = new Map(); // asset id → { why, at }: why its sound couldn't be read (soundOf)
    this.parts = new Map(); // `id k rate` → { promise, part, bytes }, the newest last
    this.partBytes = 0;
    this.ctx = null;
    this.gone = false;
    this.ping = 0;
    // A file's state changing is everyone's news; how far along it is only
    // concerns what shows that (hearProgress).
    this.hear = (progress) => (progress ? this.progressed() : this.changed());
    this.progressFns = new Set();
    this.progressAt = 0;
    // HTML scenes: each scene id's file and changes, and the size and
    // frame rate they're drawn at (the edit's).
    this.scenes = new Map();
    this.sceneSize = { ...frameOf('16:9'), fps: 30 };
    // Files that failed: how many times each was tried here.
    this.tries = new Map();
    // Videos here that the browser can't play (a ProRes file): why.
    this.unplayable = new Map();
    // Videos here it plays, but whose see-through background (HEVC with
    // alpha) it shows on black: why.
    this.onBlack = new Map();
    stores.add(this);
    warm();
  }
  /** Edit `edit`'s HTML scenes, so they can be drawn: their files and
      changes, at its size. */
  noteScenes(edit) {
    if (!edit) return;
    this.lastEdit = edit;
    let { w, h } = frameOf(edit.ratio);
    // Laid out at the edit's frame, as it plays: a page made for 1920 ×
    // 1080 drawn bigger fills the bigger frame (sceneRender.js `lay`).
    const lay = { w, h };
    // An export bigger than the edit's frame wants them at its size.
    if (this.atLeast && this.atLeast.w * this.atLeast.h > w * h)
      ({ w, h } = this.atLeast);
    const fps = edit.fps || 30;
    if (
      w !== this.sceneSize.w ||
      h !== this.sceneSize.h ||
      fps !== this.sceneSize.fps
    ) {
      // A new shape or frame rate: each scene drawn again for it (its
      // filmstrip too; the player lets go of their videos, player.js).
      this.sceneSize = { w, h, fps, lay };
      for (const id of [...this.files.keys()].filter(isSceneId))
        this.forget(id);
      for (const [id, rec] of films)
        if (isSceneId(id)) {
          films.delete(id);
          closeFilm(rec);
        }
    }
    const now = new Set();
    for (const c of edit.clips) if (this.noteScene(c)) now.add(mediaOf(c));
    // Scenes changed since (words typed, a colour dragged): no longer
    // drawn, so only the newest is.
    for (const id of [...this.files.keys()])
      if (isSceneId(id) && !now.has(id)) this.forget(id);
  }
  /** HTML scenes drawn at `w` × `h` at least (an export bigger than the
      edit's frame), until the function it returns is called. */
  scenesAtLeast(w, h) {
    const want = { w, h };
    this.atLeast = want;
    return () => {
      if (this.atLeast !== want) return;
      this.atLeast = null;
      if (this.lastEdit && !this.gone) this.noteScenes(this.lastEdit);
    };
  }
  /** Clip `c`'s HTML scene, so it can be drawn (asked for before its
      edit's are noted, as a clip just added and picked is: Stage's
      Ghost); whether it is one. */
  noteScene(c) {
    if (!c?.html || !c.asset) return false;
    this.scenes.set(mediaOf(c), { asset: c.asset, html: c.html });
    return true;
  }
  // Lets go of file `id` here (a scene to be drawn again).
  forget(id) {
    const f = this.files.get(id);
    if (f) release(f, this.hear);
    this.files.delete(id);
    const h = this.hrefs.get(id);
    if (h) URL.revokeObjectURL(h);
    this.hrefs.delete(id);
    this.posters.delete(id);
    this.metas.delete(id);
  }
  /** What can be changed in HTML scene file `asset` (scene.js
      sceneInfo: its words and colours), or null while it's read. */
  sceneInfoNow(asset) {
    this.infos ||= new Map();
    const got = this.infos.get(asset);
    if (got !== undefined) return got;
    this.infos.set(asset, null);
    this.blob(asset)
      .then((b) => b.text())
      .then((html) => {
        this.infos.set(asset, sceneInfo(html));
        this.changed();
      })
      .catch(() =>
        this.infos.set(asset, { dur: 0, texts: [], colors: [], failed: true }),
      );
    return null;
  }
  /** Scene `id`'s record (fileCache.js): drawn here, or from the disk;
      null for a scene no edit here has named (noteScenes). */
  sceneFile(id, now) {
    const spec = this.scenes.get(id);
    const { w, h, fps, lay } = this.sceneSize;
    if (!spec) return null;
    let rec = null;
    // Named for how scenes are drawn too, so one drawn before a change to
    // that is drawn again.
    rec = want(sceneKey(id, w, h, fps, lay), null, {
      now,
      sub: this.hear,
      make: async (progress) => {
        const page = await this.blob(spec.asset, true);
        const pics = await this.withPictures(
          customize(
            await page.text(),
            spec.html,
            undefined,
            (n) => workspaceFace(n)?.faces,
          ),
        );
        const { renderScene } = await import('./sceneRender.js');
        let poster = null;
        const blob = await renderScene(pics.html, {
          w,
          h,
          lay,
          fps,
          media: pics.media,
          onProgress: progress,
          // Stopped once nothing wants it (the scene changed again, every
          // editor or export that wanted it closed).
          stopped: () => (rec ? !rec.users : this.gone),
          // Shown while it's drawn: its newest frame, a few times a second.
          onFrame: (bmp, i, n) => {
            if (i % 8 && i !== n - 1) return;
            const k = Math.min(1, 640 / w);
            const c = new OffscreenCanvas(Math.round(w * k), Math.round(h * k));
            c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
            poster?.img?.close?.();
            poster = {
              img: c.transferToImageBitmap(),
              w: c.width,
              h: c.height,
            };
            this.posters.set(id, poster);
            this.progressed();
          },
        });
        // Drawn without a picture, a font that didn't load in time: shown,
        // but not kept on the disk, so it's drawn again another time.
        if (!pics.whole || !blob.whole) blob.keep = false;
        return blob;
      },
    });
    return rec;
  }
  /** Scene page `html` with the library pictures it shows by address
      written in (pictureData), each read once here, and the videos and
      sounds it plays by address (<video src="facet:asset/<id>">) left as
      they are, their files given in `media` for its frame to play
      (sceneRuntime.js): { html, whole (false when one couldn't be read),
      media: { id: Blob } }. */
  async withPictures(html) {
    const ids = [...new Set([...html.matchAll(PAGE_ASSET)].map((m) => m[1]))];
    if (!ids.length) return { html, whole: true, media: {} };
    const { w, h } = this.sceneSize;
    this.pictures ||= new Map();
    const got = new Map(),
      media = {};
    await Promise.all(
      ids.map(async (id) => {
        const key = `${id}@${w}x${h}`;
        if (!this.pictures.has(key))
          this.pictures.set(
            key,
            this.blob(id, true).then((b) =>
              playedFile(b, this.asset(id))
                ? { file: b }
                : pictureData(b, w, h).then((data) => ({ data })),
            ),
          );
        try {
          const p = await this.pictures.get(key);
          if (p.file) media[id] = p.file;
          else got.set(id, p.data);
        } catch {
          this.pictures.delete(key);
        }
      }),
    );
    return {
      html: html.replace(PAGE_ASSET, (m, id) =>
        media[id] ? m : got.get(id) || NO_PICTURE,
      ),
      whole: ids.every((id) => got.get(id) || media[id]),
      media,
    };
  }
  changed() {
    if (this.gone) return;
    // Many files can arrive in one moment: one update for them all.
    if (this.ping) return;
    this.ping = requestAnimationFrame(() => {
      this.ping = 0;
      this.onChange?.();
    });
  }
  /** Calls `fn` as files come in or scenes are drawn, a few times a second
      at most: for what shows how far along they are, or a scene's newest
      frame. (Not `changed`: on each chunk of a download or frame of a scene,
      it drew the whole editor again.) The function it returns stops it. */
  hearProgress(fn) {
    this.progressFns.add(fn);
    return () => this.progressFns.delete(fn);
  }
  progressed() {
    if (this.gone) return;
    // (A store no one hears this way: as any change.)
    if (!this.progressFns.size) return this.changed();
    if (this.progressPing) return;
    this.progressPing = setTimeout(() => {
      this.progressPing = 0;
      if (!this.gone) this.progressFns.forEach((fn) => fn());
    }, PROGRESS_MS);
  }
  /** The audio context sounds are decoded and played with. */
  audioContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
    }
    return this.ctx;
  }
  /** Where file `id` has got to: { state: 'loading' | 'ready' | 'failed',
      got (0–1) }. */
  status(id) {
    return this.files.get(id) || null;
  }
  /** A link to file `id` signed here, while it lasts (fresh), or null. */
  linked(id) {
    const s = this.signed?.get(id);
    return s && Date.now() - s.at < FRESH_FOR ? s.url : null;
  }
  /** A link to library file `id` that this tab doesn't list (made after it
      opened: eye contact made again), signed now (`link`, freshLink.js) and
      kept for the store: resolves to it, or null when storage hasn't the
      file (or there's no `link` to ask). A request that fails throws. */
  fresh(id) {
    if (!this.link || !ASSET.test(String(id)) || kitUrl(id))
      return Promise.resolve(null);
    const had = this.linked(id);
    if (had) return Promise.resolve(had);
    let p = this.signing.get(id);
    if (!p) {
      p = Promise.resolve()
        .then(() => this.link(id))
        .then((r) => {
          if (!r?.url) return null;
          this.signed.set(id, {
            url: r.url,
            row: r.row || null,
            at: Date.now(),
          });
          return r.url;
        })
        .finally(() => this.signing.delete(id));
      this.signing.set(id, p);
    }
    return p;
  }
  // Where file `id` is downloaded from: its link here, else one signed now
  // for a file this tab doesn't list; one storage hasn't says so (a 404, so
  // it isn't tried over and over).
  hrefOf(id) {
    return async () => {
      const have = await this.url(id);
      if (have || !this.link || !ASSET.test(String(id))) return have;
      const got = await this.fresh(id);
      if (!got) throw Object.assign(new Error(NOT_IN_STORAGE), { status: 404 });
      return got;
    };
  }
  /** File `id`'s bytes (a Blob). `now`: it's on screen, so it comes before
      the rest. */
  blob(id, now = false) {
    let f = this.files.get(id);
    if (!f) {
      if (this.gone) return Promise.reject(new Error('The editor was closed.'));
      f = isSceneId(id)
        ? this.sceneFile(id, now)
        : want(id, this.hrefOf(id), {
            now,
            sub: this.hear,
            parts: streams(id) && playsAsItComes(this.asset(id)) && canStream(),
            size: this.asset(id)?.size_bytes,
          });
      if (!f) return Promise.reject(new Error('This scene isn’t in the edit.'));
      this.files.set(id, f);
      f.promise.catch((e) => this.failed(id, f, e));
      if (!isSceneId(id))
        f.promise.then(
          () => this.lookAt(id),
          () => {},
        );
    } else if (now) this.onScreen(id);
    return f.promise.then(() => f.blob);
  }
  /** File `id`'s bytes to read frames from (filmstrips, the export): its
      own, or, for a video whose frames don't say which are key frames
      (NVIDIA's eye contact, keyframes.js), a copy that does, made once a
      tab. */
  seekBlob(id) {
    if (isSceneId(id)) return this.blob(id);
    let p = seekable.get(id);
    if (!p) {
      p = this.blob(id).then(async (b) => {
        if (!/mp4|quicktime|octet/.test(b.type || 'video/mp4') && b.type)
          return b;
        const out = await withKeys(await mediabunny(), await b.arrayBuffer());
        return out ? new Blob([out], { type: 'video/mp4' }) : b;
      });
      p.catch(() => seekable.get(id) === p && seekable.delete(id));
      seekable.set(id, p);
    }
    return p;
  }
  // File `id` (record `f`) couldn't be had: tried again once, a moment on
  // (a dropped connection, a link that ran out). Not a part of an older
  // build that's gone, which a reload fixes (Stage says so).
  failed(id, f, e) {
    if (this.gone || this.files.get(id) !== f) return;
    const n = (this.tries.get(id) || 0) + 1;
    this.tries.set(id, n);
    if (n > 1 || isStaleBuild(e)) return this.changed();
    setTimeout(() => {
      if (!this.gone && this.files.get(id) === f) this.again(id, f.now);
    }, RETRY_MS);
  }
  /** Every file that couldn't be had, tried again (Stage's Try again). */
  retry() {
    for (const [id, f] of [...this.files])
      if (f.state === 'failed') {
        // Once, then it waits for Try again.
        this.tries.set(id, 1);
        this.again(id, f.now);
      }
  }
  // File `id` fetched or drawn afresh, and what was made of it while it
  // couldn't be had (no picture, no length, no sound) let go.
  again(id, now) {
    const f = this.files.get(id);
    if (f) release(f, this.hear);
    this.files.delete(id);
    if (!this.images.get(id)?.img) this.images.delete(id);
    const m = this.metas.get(id);
    if (m && !m.pending && !m.len && !m.w) this.metas.delete(id);
    if (this.heard.get(id) === null) {
      this.heard.delete(id);
      this.sounds.delete(id);
      this.soundErrors.delete(id);
      this.unread.delete(id);
    }
    if (waves.get(id) && !waves.get(id).peaks) waves.delete(id);
    this.blob(id, now).catch(() => {});
    this.changed();
  }
  /** Video file `id`, here, that the browser couldn't play (the player's
      video said so): why, once its codec is read. One playing as it comes
      (`maybe`: its video may only have been cut off, waiting for a part) is
      named only when its codec is one this browser can't decode. */
  cantPlay(id, maybe = false) {
    if (this.gone || this.unplayable.has(id) || isSceneId(id)) return;
    if (maybe) {
      this.sniffing ||= new Set();
      if (this.sniffing.has(id)) return;
      this.sniffing.add(id);
    } else {
      this.unplayable.set(id, null);
      this.changed();
    }
    // (Read from its parts, if it's still on its way.)
    const parts = this.files.get(id)?.state === 'loading' && this.partsOf(id);
    (parts
      ? videoCodec(parts).finally(parts.close)
      : this.blob(id).then(videoCodec)
    )
      .catch(() => null)
      .then((codec) => {
        if (maybe) {
          this.sniffing.delete(id);
          if (this.gone || playsHere(codec)) return;
        } else if (!this.unplayable.has(id)) return;
        this.unplayable.set(id, whyCantPlay(codec));
        this.changed();
      });
  }
  /** Whether file `id` is a video with a see-through background in HEVC
      (codecs.js), read once a tab. */
  seeThrough(id) {
    let p = clearFiles.get(id);
    if (!p) {
      p = this.blob(id).then(
        (b) => !/^(audio|image|text)\//.test(b.type || '') && hevcSeeThrough(b),
      );
      p.catch(() => clearFiles.get(id) === p && clearFiles.delete(id));
      clearFiles.set(id, p);
    }
    return p;
  }
  // File `id`, here: a video see-through in HEVC that this browser shows
  // on black is noted, for the stage to say so (failures).
  async lookAt(id) {
    const kind = this.asset(id)?.kind;
    if (
      (kind && kind !== 'video') ||
      !(await this.seeThrough(id).catch(() => false)) ||
      this.gone
    )
      return;
    if ((await showsSeeThrough()) !== false || this.gone) return;
    this.onBlack.set(id, ON_BLACK);
    this.changed();
  }
  /** Edit `edit`'s videos (a clip of each) with a see-through background
      in HEVC that its export would draw on black, this browser's decoder
      dropping it (codecs.js readsSeeThrough); none where it keeps it. */
  async exportsOnBlack(edit) {
    const shown = edit.clips.filter(
      (c) =>
        c.kind === 'video' &&
        c.asset &&
        !isSceneId(mediaOf(c)) &&
        !trackOf(edit, c.track)?.hide,
    );
    const files = shown.filter(
      (c, i) => shown.findIndex((x) => mediaOf(x) === mediaOf(c)) === i,
    );
    const clear = await Promise.all(
      files.map((c) => this.seeThrough(mediaOf(c)).catch(() => false)),
    );
    const list = files.filter((_, i) => clear[i]);
    if (!list.length || (await readsSeeThrough(await mediabunny()))) return [];
    return list;
  }
  /** Why the files that couldn't be used failed: { n, scenes (they're all
      scenes), stale (a part of an older build was gone: a reload fixes it),
      playing (they're all here but can't be played), dark (they all play,
      but on black where they're see-through), why (the first reason), list
      ([{ id, why }], each one) } for media ids `ids`, or null. */
  failures(ids) {
    const all = [...new Set(ids)];
    const bad = all
      .map((id) => [id, this.files.get(id)])
      .filter(([, f]) => f?.state === 'failed');
    // (Here, or playing as it comes.)
    const cant = all.filter(
      (id) => this.unplayable.has(id) && this.playable(id),
    );
    const dark = all.filter(
      (id) =>
        this.onBlack.has(id) &&
        !this.unplayable.has(id) &&
        this.files.get(id)?.state === 'ready',
    );
    if (!bad.length && !cant.length && !dark.length) return null;
    const list = [
      ...bad.map(([id, f]) => ({
        id,
        why: f.error || 'It couldn’t be downloaded.',
      })),
      ...cant.map((id) => ({
        id,
        why: this.unplayable.get(id) || 'This browser can’t play its video.',
        play: true,
      })),
      ...dark.map((id) => ({
        id,
        why: this.onBlack.get(id),
        play: true,
        dark: true,
      })),
    ];
    return {
      n: list.length,
      scenes:
        !cant.length && !dark.length && bad.every(([id]) => isSceneId(id)),
      stale: bad.some(([, f]) => isStaleBuild(f.error)),
      playing: !bad.length,
      ...(!bad.length && !cant.length && { dark: true }),
      why: list[0].why,
      list,
    };
  }
  /** File `id` is on screen: it comes before the rest. */
  onScreen(id) {
    const f = this.files.get(id);
    if (!f) this.blob(id, true).catch(() => {});
    else if (f.state === 'loading' && !f.now) hurry(f);
  }
  /** Files `ids` wanted in this order (nearest the playhead first), each on
      its way, ahead of any other still waiting. */
  rank(ids) {
    ids.forEach((id, i) => {
      this.blob(id).catch(() => {});
      const f = this.files.get(id);
      if (f) f.rank = i;
    });
  }
  /** A silent playback copy for a small inset. Never replace the file
      that supplies the export, sound, filmstrip or paused frame. */
  async insetBlob(id, stopped) {
    const blob = await this.blob(id);
    if (stopped()) return null;
    const file = want(`inset-2560-v1-${id}`, null, {
      make: async () => {
        const mb = await mediabunny();
        const input = new mb.Input({
          formats: mb.ALL_FORMATS,
          source: new mb.BlobSource(blob),
        });
        try {
          const track = await input.getPrimaryVideoTrack();
          if (
            !track ||
            (await trackSeeThrough(track)) ||
            (await track.hasHighDynamicRange()) ||
            (await track.getFirstTimestamp()) !== 0 ||
            !((await track.computeDuration()) <= 90)
          )
            throw new Error('Keep original video');
          const width = await track.getDisplayWidth(),
            height = await track.getDisplayHeight();
          const k = 1280 / Math.max(width, height);
          const target = new mb.BufferTarget();
          const conversion = await mb.Conversion.init({
            input,
            tracks: 'primary',
            output: new mb.Output({ format: new mb.Mp4OutputFormat(), target }),
            video: {
              width: 2 * Math.round(width * k),
              height: 2 * Math.round(height * k),
              fit: 'contain',
              codec: 'avc',
              bitrate: 18000000,
            },
            audio: { discard: true },
          });
          if (stopped() || !conversion.isValid)
            throw new Error('Keep original video');
          conversion.onProgress = () => {
            if (stopped()) conversion.cancel().catch(() => {});
          };
          await conversion.execute();
          return new Blob([target.buffer], { type: 'video/mp4' });
        } finally {
          input.dispose();
        }
      },
    });
    try {
      await file.promise;
      return file.blob;
    } finally {
      release(file);
    }
  }
  /** A link to file `id`'s bytes (blob:), once they're here. */
  async href(id, now) {
    await this.blob(id, now);
    const h = this.hrefNow(id);
    if (!h) throw new Error('The editor was closed.');
    return h;
  }
  hrefNow(id) {
    let h = this.hrefs.get(id);
    const f = this.files.get(id);
    if (!h && f?.state === 'ready' && !this.gone)
      this.hrefs.set(id, (h = URL.createObjectURL(f.blob)));
    return h || null;
  }
  /** The link a <video> plays file `id` from (player.js): its bytes' once
      they're here (href), or before then, once it's begun to download in
      parts, the media worker's, which plays what's arrived (playIn). */
  async playHref(id, now) {
    if (!streams(id)) return this.href(id, now);
    const got = this.blob(id, now);
    const f = this.files.get(id);
    await Promise.race([got.catch(() => {}), f.playable]);
    return f.parts && f.state === 'loading' && (await mediaFrame())
      ? streamUrl(id)
      : this.href(id, now);
  }
  /** `playHref()`, if it's known now (else null): the media worker's only
      once it has answered. */
  playNow(id) {
    return (
      this.hrefNow(id) ||
      (this.playable(id) && streams(id) && frameNow() ? streamUrl(id) : null)
    );
  }
  /** Whether file `id` can play: it's here, or plays as it comes (Stage
      says it's loading only until then). */
  playable(id) {
    const f = this.files.get(id);
    return f?.state === 'ready' || (f?.state === 'loading' && !!f.parts);
  }
  /** Video `v` set to play `href`: one of the media worker's plays in the
      media frame, so a video made on this page is moved there first. */
  async playIn(v, href) {
    if (isStream(href)) {
      const doc = (await mediaFrame())?.doc;
      if (!doc || v.gone || v.src) return;
      if (v.ownerDocument !== doc) doc.adoptNode(v);
    }
    v.src = href;
  }
  // File `id`'s bytes as a Blob would give them (size, slice, arrayBuffer),
  // read from its parts as they come: to read the start and end of a file
  // still downloading.
  partsOf(id) {
    const p = this.files.get(id)?.parts;
    if (!p) return null;
    const r = partReader(id, p.size);
    const slice = (a = 0, b = p.size) => ({
      size: b - a,
      arrayBuffer: () => r.read(a, b).then((u) => u.buffer),
    });
    return {
      size: p.size,
      type: p.type,
      slice,
      arrayBuffer: () => slice().arrayBuffer(),
      close: r.close,
    };
  }

  /** Picture `id`, decoded ({ img, w, h }), or null while it loads. */
  imageNow(id) {
    const got = this.images.get(id);
    if (got) return got.img ? got : null;
    this.images.set(id, {});
    this.blob(id)
      .then(async (blob) => {
        let img;
        try {
          img = await createImageBitmap(blob);
        } catch {
          // An SVG has no bitmap of its own: drawn by an <img>.
          img = await new Promise((done, fail) => {
            const el = new Image();
            el.onload = () => done(el);
            el.onerror = fail;
            el.src = this.hrefNow(id);
          });
        }
        const w = img.width || img.naturalWidth || 1,
          h = img.height || img.naturalHeight || 1;
        this.images.set(id, { img, w, h });
        this.metas.set(id, { w, h });
        this.changed();
      })
      .catch(() => {});
    return null;
  }

  /** A video or sound's size and length ({ w, h, len }), or null while
      it's read. */
  metaNow(id, kind) {
    const m = this.metas.get(id);
    if (m) return m.pending ? null : m;
    this.metas.set(id, { pending: true });
    // (Its index is enough: read as it comes, where it can be.)
    this.playHref(id)
      .then(
        (href) =>
          new Promise((done) => {
            const el = document.createElement(
              kind === 'audio' ? 'audio' : 'video',
            );
            el.preload = 'metadata';
            el.muted = true;
            const end = (m) => {
              done(m);
              if (!isStream(href)) return;
              el.removeAttribute('src');
              el.load();
            };
            el.onloadedmetadata = () =>
              end({
                w: el.videoWidth || 0,
                h: el.videoHeight || 0,
                len: Number.isFinite(el.duration) ? el.duration : 0,
              });
            // (Read as it came and cut off: read again once it's here, not
            // taken for a file with no picture and no length.)
            el.onerror = () =>
              end(isStream(href) ? null : { w: 0, h: 0, len: 0 });
            this.playIn(el, href);
          }),
      )
      .then(async (m) => {
        if (!m) {
          await this.blob(id).catch(() => {});
          if (this.metas.get(id)?.pending) this.metas.delete(id);
        } else this.metas.set(id, m);
        this.changed();
      })
      .catch(() => this.metas.set(id, { w: 0, h: 0, len: 0 }));
    return null;
  }

  /** File `id`'s sound, read to be decoded a stretch at a time ({ len },
      its length in seconds), or null when it has none, or when it couldn't
      be read (soundError says why). One that couldn't be is read afresh a
      while on, or at once with `again` (an export's, its file fetched
      again if that's what failed). */
  soundOf(id, { again = false } = {}) {
    let p = this.sounds.get(id);
    const err = this.soundErrors.get(id);
    if (
      p &&
      err &&
      !this.gone &&
      (again || Date.now() - err.at > SOUND_RETRY_MS)
    ) {
      this.sounds.delete(id);
      this.heard.delete(id);
      this.soundErrors.delete(id);
      this.unread.delete(id);
      const f = this.files.get(id);
      if (again && f?.state === 'failed') {
        release(f, this.hear);
        this.files.delete(id);
        this.tries.delete(id);
      }
      // (Its waveform and quiet measured again too.)
      if (waves.get(id)?.failed) waves.delete(id);
      p = null;
    }
    if (p) return p;
    const failed = (why) =>
      !this.gone &&
      this.soundErrors.set(id, {
        why: String(why || 'it couldn’t be read').replace(/[.\s]+$/, ''),
        at: Date.now(),
      });
    p = this.soundFile(id)
      .then((src) => this.openSound(id, src))
      .then(
        (s) => {
          if (!s && this.unread.has(id)) failed('nothing here can decode it');
          return s;
        },
        (e) => {
          if (e?.name !== 'AbortError') failed(e?.message);
          return null;
        },
      )
      .then((s) => {
        if (this.sounds.get(id) === p) this.heard.set(id, s);
        this.changed();
        return s;
      });
    this.sounds.set(id, p);
    return p;
  }
  /** Why file `id`'s sound couldn't be read (its file couldn't be had, or
      nothing here decodes it), or null: one with no sound in it (a
      generated video's) is null too, as one not read yet. */
  soundError(id) {
    return this.soundErrors.get(id)?.why || null;
  }
  /** The loudness of video or sound `blob`'s sound (an export just made),
      read in the sound worker: dB every quiet.js STEP seconds from its start,
      or null when it has no sound. */
  async madeLevels(blob) {
    const key = `made:${++madeN}`;
    const r = this.reader();
    const info = await r.ask({ op: 'open', key, blob });
    if (!info) return null;
    try {
      return await r.ask({ op: 'levels', key });
    } finally {
      r.ask({ op: 'close', key }).catch(() => {});
    }
  }
  /** Video or sound `blob` (an export just made) opened in the sound worker
      to be read a stretch at a time (render.js madeMatch): { len, stretch(from,
      to, rate): its sound there as an AudioBuffer at `rate` (null past its
      end), close() }, or null when it has no sound. */
  async madeSound(blob) {
    const key = `made:${++madeN}`;
    const r = this.reader();
    const info = await r.ask({ op: 'open', key, blob });
    if (!info) return null;
    return {
      len: info.len,
      stretch: async (from, to, rate) => {
        const A = Math.max(0, Math.round(from * info.rate)),
          B = Math.min(
            Math.round(info.len * info.rate),
            Math.round(to * info.rate),
          );
        if (!(B > A)) return null;
        const wav = await r.ask({ op: 'read', key, A, B });
        let ctx = offline.get(rate);
        if (!ctx)
          offline.set(rate, (ctx = new OfflineAudioContext(1, 1, rate)));
        return decodeWhole(ctx, wav);
      },
      close: () => r.ask({ op: 'close', key }).catch(() => {}),
    };
  }
  // What file `id`'s sound is read from: its bytes once they're here, or
  // before then, once it's begun to download in parts, those as they come
  // ({ parts }).
  async soundFile(id) {
    if (!streams(id)) return this.blob(id);
    const got = this.blob(id);
    const f = this.files.get(id);
    await Promise.race([got.catch(() => {}), f.playable]);
    return f.parts && f.state === 'loading'
      ? { parts: { id, size: f.parts.size, type: f.parts.type } }
      : got;
  }
  async openSound(id, src) {
    if (this.gone) return null;
    const parts = src.parts || null;
    try {
      const info = await this.reader().ask({
        op: 'open',
        key: id,
        ...(parts ? { parts } : { blob: src }),
      });
      return (
        info && {
          ...info,
          id,
          ...(parts ? { parts: true, seg: SEG_COMING } : {}),
        }
      );
    } catch (e) {
      // Its parts stopped coming: read once it's all here.
      if (parts && !e.unreadable)
        return this.gone ? null : this.openSound(id, await this.blob(id));
      if (!e.unreadable) throw e;
      // One Mediabunny can't read: decoded whole, as the browser does.
      const whole = await decodeWhole(
        this.audioContext(),
        await (parts ? await this.blob(id) : src).arrayBuffer(),
      );
      if (whole) return { whole, len: whole.duration };
      this.unread.add(id);
      return null;
    }
  }
  // What reads sounds a stretch at a time (sound.js): a worker of its own,
  // or this page where there's none.
  reader() {
    return (this.io ||= soundWorker());
  }
  /** The sound, or undefined while it's read (null: none). */
  soundNow(id) {
    if (!this.sounds.has(id)) this.soundOf(id);
    return this.heard.get(id);
  }
  /** The rate sounds play at here. */
  rate() {
    return this.audioContext().sampleRate;
  }
  /** The stretch of file `id`'s sound that `f` seconds into it is in,
      decoded at `rate`: { buf, at (where `buf` starts in the file), end
      (where the next stretch takes over; `buf` holds a little more) }, or
      null when it has none there. */
  async part(id, f, rate = this.rate()) {
    const s = await this.soundOf(id);
    if (!s || f >= s.len) return null;
    if (s.whole) return { buf: s.whole, at: 0, end: s.len };
    const k = Math.max(0, Math.floor(f / segOf(s) + 1e-6));
    const key = `${id} ${k} ${rate}`;
    let rec = this.parts.get(key);
    if (rec) {
      // The newest last, so the oldest go first.
      this.parts.delete(key);
      this.parts.set(key, rec);
      return rec.promise;
    }
    rec = { part: null, bytes: 0 };
    rec.promise = this.decodePart(s, k, rate).then(
      (part) => {
        if (this.parts.get(key) !== rec) return part;
        rec.part = part;
        rec.bytes = part.buf.length * part.buf.numberOfChannels * 4;
        this.partBytes += rec.bytes;
        for (const [k2, old] of this.parts) {
          if (this.partBytes <= KEEP) break;
          if (!old.part || old === rec) continue;
          this.parts.delete(k2);
          this.partBytes -= old.bytes;
        }
        return part;
      },
      (e) => {
        if (this.parts.get(key) === rec) this.parts.delete(key);
        throw e;
      },
    );
    this.parts.set(key, rec);
    return rec.promise;
  }
  // Stretch `k` of sound `s` at `rate`: read from a little before to a
  // little after (a decoder and the resampler settle there), and decoded
  // by the browser as it decodes a whole file, resampled to `rate`.
  async decodePart(s, k, rate) {
    const seg = segOf(s);
    const end = Math.min(s.len, (k + 1) * seg);
    const a = Math.max(0, k * seg - PAD),
      b = Math.min(s.len, end + TAIL + PAD);
    const A = Math.round(a * s.rate);
    const wav = await this.reader().ask({
      op: 'read',
      key: s.id,
      A,
      B: Math.round(b * s.rate),
    });
    let ctx = offline.get(rate);
    if (!ctx) offline.set(rate, (ctx = new OfflineAudioContext(1, 1, rate)));
    const buf = await decodeWhole(ctx, wav);
    if (!buf) throw new Error('The sound couldn’t be decoded.');
    return { buf, at: A / s.rate, end };
  }
  /** Clip `c` of what Studio Sound lost (lostWords.js earsOf: `asset` its
      recording, `backAt` the stretch), from its recording with the room taken
      down (backClean.js), as the preview and exports both play it, made once:
      as part() gives a stretch. */
  async backPart(c, rate = this.rate()) {
    const [p, q] = c.backAt;
    const key = `back ${c.asset} ${p} ${q} ${rate}`;
    let rec = this.parts.get(key);
    if (rec) return rec.promise;
    rec = { part: null, bytes: 0 };
    rec.promise = this.stretch(
      c.asset,
      Math.max(0, p - ROOM_AROUND),
      q + ROOM_AROUND,
      rate,
    ).then(
      (got) => {
        if (!got) throw new Error('The recording couldn’t be read.');
        const part = cleanedPart(got, p, q);
        rec.part = part;
        return part;
      },
      (e) => {
        if (this.parts.get(key) === rec) this.parts.delete(key);
        throw e;
      },
    );
    this.parts.set(key, rec);
    return rec.promise;
  }
  /** `backPart()`, if it's made already (else null). */
  backPartNow(c, rate = this.rate()) {
    return (
      this.parts.get(`back ${c.asset} ${c.backAt[0]} ${c.backAt[1]} ${rate}`)
        ?.part || null
    );
  }
  /** What take file `id`'s index says of its picture (takeFrames.js), kept for
      this tab: a file here already is read from here, else only what the index
      takes is fetched. Null when it has no picture or it can't be told cheaply
      (a WebM's index is most of it; no link; no partial reads). */
  framesOf(id) {
    if (!frameFacts.has(id))
      frameFacts.set(
        id,
        readFramesOf(this, id).catch(() => null),
      );
    return frameFacts.get(id);
  }
  /** `part()`, if it's decoded already (else null). */
  partNow(id, f, rate = this.rate()) {
    const s = this.heard.get(id);
    if (!s || f >= s.len) return null;
    if (s.whole) return { buf: s.whole, at: 0, end: s.len };
    const rec = this.parts.get(
      `${id} ${Math.max(0, Math.floor(f / segOf(s) + 1e-6))} ${rate}`,
    );
    return rec?.part || null;
  }
  /** File `id`'s sound from `from` to `to` seconds into it, decoded at
      `rate` as one AudioBuffer: { buf, at (where it starts in the file) },
      or null when it has none there. */
  async stretch(id, from, to, rate = this.rate()) {
    const s = await this.soundOf(id);
    if (!s || from >= s.len) return null;
    if (s.whole) return { buf: s.whole, at: 0 };
    const a = Math.max(0, Math.floor(from * rate)),
      b = Math.max(a + 1, Math.ceil(Math.min(s.len, to + TAIL) * rate));
    const buf = new AudioBuffer({
      length: b - a,
      numberOfChannels: s.channels,
      sampleRate: rate,
    });
    const fade = Math.round(SEAM * rate);
    const seg = segOf(s);
    let prev = null;
    for (let k = Math.floor(a / rate / seg); k * seg * rate < b; k++) {
      const p = await this.part(id, k * seg, rate);
      if (!p) break;
      // Each stretch from where it takes over up to where the next does,
      // the two cross-faded there as the preview plays them (the same
      // sound, unless a codec fills some of it with noise of its own, as
      // AAC's PNS does).
      const p0 = Math.round(p.at * rate),
        s0 = Math.max(p0, Math.round(k * seg * rate)),
        p1 = Math.min(p0 + p.buf.length, Math.round(p.end * rate));
      const lo = Math.max(a, s0),
        hi = Math.min(b, p1);
      for (let c = 0; c < s.channels && hi > lo; c++) {
        const d = p.buf.getChannelData(c);
        buf.copyToChannel(d.subarray(lo - p0, hi - p0), c, lo - a);
        if (!prev) continue;
        const q = prev.buf.getChannelData(c),
          q0 = Math.round(prev.at * rate);
        const out = buf.getChannelData(c);
        for (let i = lo; i < Math.min(hi, s0 + fade, q0 + q.length); i++) {
          const w = (i - s0 + 0.5) / fade;
          out[i - a] = q[i - q0] * (1 - w) + d[i - p0] * w;
        }
      }
      prev = p;
    }
    return { buf, at: a / rate };
  }
  /** Whether file `id`'s loudness (peaksNow) has all been read. */
  peaksDone(id) {
    return !!waves.get(id)?.done;
  }
  /** Loudness of file `id` (0–1), PEAKS_PER_S a second, once read (the
      tab keeps it). */
  peaksNow(id) {
    let w = waves.get(id);
    if (w) {
      waves.delete(id);
      waves.set(id, w);
      return w.peaks;
    }
    waves.set(id, (w = { peaks: null }));
    for (const k of waves.keys()) {
      if (waves.size <= WAVES) break;
      if (waves.get(k).done) waves.delete(k);
    }
    // Read one file at a time.
    waveLine = waveLine.then(() => readWave(id, w)).catch(() => {});
    return null;
  }

  /** Where file `id` is quiet (quiet.js), measured as its waveform's
      read: its record, null when it has no sound, undefined until then. */
  quietNow(id) {
    const w = waves.get(id);
    if (!w) return void this.peaksNow(id);
    return w.done && !w.failed ? (w.quiet ?? null) : undefined;
  }
  /** `quietNow(id)` without asking for it to be measured. */
  quietIf(id) {
    const w = waves.get(id);
    return w?.done && !w.failed ? (w.quiet ?? null) : undefined;
  }
  /** `quietNow(id)` once it's measured (undefined if the editor closed). */
  async quietOf(id) {
    for (let k = 0; k < 4 && !this.gone; k++) {
      const now = this.quietNow(id);
      if (now !== undefined) return now;
      const w = waves.get(id);
      if (w?.failed) return undefined;
      if (w) await new Promise((done) => (w.waits ||= []).push(done));
    }
    return undefined;
  }

  /** File `id`'s small picture ({ img, w, h }), shown until the file is
      here: a video's poster, a picture's thumbnail; or null. */
  posterNow(id) {
    const got = this.posters.get(id);
    if (got) return got.img ? got : null;
    this.posters.set(id, {});
    const src = this.posterUrl(id);
    if (src) {
      const el = new Image();
      // Drawn on the stage's canvas, which stays readable.
      el.crossOrigin = 'anonymous';
      el.onload = () => {
        this.posters.set(id, {
          img: el,
          w: el.naturalWidth || 1,
          h: el.naturalHeight || 1,
        });
        this.changed();
      };
      el.src = src;
    }
    return null;
  }
  /** A link to file `id`'s small picture (a video's first frame, a
      picture's thumbnail), if it has one. */
  posterUrl(id) {
    if (isSceneId(id)) return null;
    return this.asset?.(id)?.thumb || null;
  }

  /** Has video `id`'s filmstrip made when there's nothing else to make, with
      room for it: it isn't in sight yet (thumbsNow). */
  thumbsSoon(id) {
    if (films.has(id) || filmFrames() > FILM_FRAMES) return;
    const rec = { step: 1, list: [], h: THUMB_H, ar: 16 / 9, at: 0 };
    films.set(id, rec);
    filmsToMake.set(id, { rec, asker: this });
    makeFilms();
  }
  /** Small frames of video `id` every `step` seconds for the filmstrip
      ({ step, ar, list: [{ bmp, url }] }), filled in as they're made. */
  thumbsNow(id) {
    const at = performance.now();
    let rec = films.get(id);
    if (rec) {
      // The newest last, so the oldest go first.
      rec.at = at;
      films.delete(id);
      films.set(id, rec);
      return rec;
    }
    rec = { step: 1, list: [], h: THUMB_H, ar: 16 / 9, at };
    films.set(id, rec);
    let n = filmFrames();
    for (const [k, old] of films) {
      if (n <= FILM_FRAMES || at - old.at < FILM_KEPT_MS) break;
      n -= old.list.length;
      films.delete(k);
      filmsToMake.delete(k);
      closeFilm(old);
    }
    // Made by this store (a scene is drawn by the store whose edit has it).
    filmsToMake.set(id, { rec, asker: this });
    makeFilms();
    return rec;
  }

  /** Waits for every file of `ids` to be fetched (for the export). */
  async all(ids) {
    await Promise.all([...new Set(ids)].map((id) => this.blob(id)));
  }

  /** Kept from being let go (dispose) until what holds it lets go (the
      function it returns): an export, when its editor closes before it's
      done. */
  hold() {
    this.holds = (this.holds || 0) + 1;
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      if (--this.holds === 0 && this.closing) this.dispose();
    };
  }
  /** Whether an export holds it. */
  get held() {
    return this.holds > 0;
  }

  dispose() {
    // Held: let go once what holds it is done.
    if (this.holds > 0) return void (this.closing = true);
    this.gone = true;
    stores.delete(this);
    cancelAnimationFrame(this.ping);
    // The files stay kept (fileCache.js), and the filmstrips for the tab.
    for (const f of this.files.values()) release(f, this.hear);
    for (const h of this.hrefs.values()) URL.revokeObjectURL(h);
    for (const i of this.images.values()) i.img?.close?.();
    for (const p of this.posters.values()) if (p.img) p.img.src = '';
    this.io?.close();
    this.parts.clear();
    this.partBytes = 0;
    this.ctx?.close?.().catch(() => {});
  }
}

/* Sound. */

// A sound reader (sound.js) in a worker of its own: `ask(msg)` answers
// with what it gives back, or fails (`unreadable` when Mediabunny can't
// read the file). Where a browser can't start one, the reader runs here.
function soundWorker() {
  let worker;
  try {
    worker = new Worker(new URL('./soundWorker.js', import.meta.url), {
      type: 'module',
    });
  } catch {
    return localReader();
  }
  let n = 0;
  const asked = new Map();
  let here = null;
  worker.onmessage = ({ data }) => {
    const p = asked.get(data.id);
    if (!p) return;
    asked.delete(data.id);
    if (data.error == null) return p.done(data.out);
    const e = new Error(data.error);
    e.unreadable = data.unreadable;
    p.fail(e);
  };
  // It couldn't start (or stopped): what it was asked, asked here.
  worker.onerror = (e) => {
    e.preventDefault?.();
    worker.terminate();
    here ||= localReader();
    for (const p of asked.values()) here.ask(p.msg).then(p.done, p.fail);
    asked.clear();
  };
  return {
    ask(msg) {
      if (here) return here.ask(msg);
      return new Promise((done, fail) => {
        const id = ++n;
        asked.set(id, { msg, done, fail });
        worker.postMessage({ ...msg, id });
      });
    },
    close() {
      worker.terminate();
      for (const p of asked.values())
        p.fail(new Error('The editor was closed.'));
      asked.clear();
    },
  };
}
// The reader on this page.
function localReader() {
  const handle = mediabunny().then((mb) => soundReader(mb));
  return {
    async ask(msg) {
      try {
        return (await (await handle)(msg))[0];
      } catch (e) {
        if (e instanceof Unreadable) e.unreadable = true;
        throw e;
      }
    },
    close() {},
  };
}

// `bytes` decoded by audio context `ctx` (an AudioBuffer at its rate), or
// null. Safari's decode takes callbacks.
const decodeWhole = (ctx, bytes) =>
  new Promise((done) => {
    const ok = (b) => done(b);
    const no = () => done(null);
    try {
      const r = ctx.decodeAudioData(bytes, ok, no);
      r?.then?.(ok, no);
    } catch {
      done(null);
    }
  });
// Stretches are decoded with these (rate → an OfflineAudioContext).
const offline = new Map();

// File `id`'s waveform into `w` (MediaStore.peaksNow), while an editor is
// open.
async function readWave(id, w) {
  try {
    const store = anyStore();
    if (!store) throw new Error('closed');
    const s = await store.soundOf(id);
    // Played from its parts as they come: read once it's all here.
    if (s?.parts) await store.blob(id);
    if (s?.whole) {
      w.peaks = peaksOf(s.whole);
      w.quiet = quietOf(
        levelsOf(
          Array.from({ length: s.whole.numberOfChannels }, (_, c) =>
            s.whole.getChannelData(c),
          ),
          s.whole.sampleRate,
        ),
      );
    } else if (s)
      Object.assign(w, await store.reader().ask({ op: 'peaks', key: id }));
    // A file that couldn't be had isn't one with no sound, nor is one whose
    // sound can't be decoded here (it may be someone speaking, which the
    // server can still read): not measured (until it's tried again,
    // MediaStore.again).
    if (!s && (store.status(id)?.state === 'failed' || store.unread.has(id)))
      w.failed = true;
    // No sound: nothing heard to be quiet.
    else if (!s) w.quiet = null;
    w.done = true;
    filmsChanged();
  } catch {
    // Closed before it was read: read again next time.
    if (!w.done && waves.get(id) === w) waves.delete(id);
  }
  // What waits for where it's quiet (quietOf).
  for (const f of w.waits?.splice(0) || []) f();
}

// Makes video `id`'s filmstrip into `rec` (MediaStore.thumbsNow), while an
// editor is open.
async function makeFilm(id, rec, asker) {
  try {
    const store = asker && !asker.gone ? asker : anyStore();
    if (!store) throw new Error('closed');
    const blob = await store.seekBlob(id);
    const mb = await mediabunny();
    const input = new mb.Input({
      source: new mb.BlobSource(blob),
      formats: mb.ALL_FORMATS,
    });
    try {
      const track = await input.getPrimaryVideoTrack();
      if (!track || !(await track.canDecode())) return;
      const len = await track.computeDuration();
      const w = await track.getDisplayWidth(),
        h = await track.getDisplayHeight();
      rec.ar = w && h ? w / h : rec.ar;
      // About one a second, at most sixty.
      rec.step = Math.max(0.5, len / 60, Math.min(1, len / 8));
      const times = [];
      for (let t = 0; t < len; t += rec.step) times.push(t + 0.01);
      // (A see-through one's clear where it is.)
      const sink = new mb.CanvasSink(track, {
        height: THUMB_H * 2,
        fit: 'contain',
        width: Math.round(THUMB_H * 2 * rec.ar),
        alpha: await trackSeeThrough(track),
      });
      let i = 0;
      for await (const wc of sink.canvasesAtTimestamps(times)) {
        await whenFree();
        if (!stores.size) throw new Error('closed');
        // Let go of meanwhile: no more of it.
        if (films.get(id) !== rec) return;
        if (wc) {
          const bmp = await createImageBitmap(wc.canvas);
          const frame = { bmp, url: await frameUrl(bmp, wc.canvas) };
          rec.list[i++] = frame;
          if (films.get(id) !== rec) return closeFilm({ list: [frame] });
        } else rec.list[i++] = null;
        if (i % 6 === 0) stores.forEach((s) => s.progressed());
        // While it plays, slowly: the time's the picture's.
        if (store.holdFilms?.())
          await new Promise((r) => setTimeout(r, FILM_HOLD_MS));
      }
      rec.done = true;
      stores.forEach((s) => s.progressed());
    } finally {
      input.dispose?.();
    }
  } catch {
    // Closed before they were all made: made again next time.
    if (!rec.done && films.get(id) === rec) {
      films.delete(id);
      closeFilm(rec);
    }
  }
}

function closeFilm(rec) {
  rec.list.forEach((b) => {
    b?.bmp?.close?.();
    if (b?.url) letGoUrl(b.url);
  });
}

/* Filmstrip frames become JPEGs in a worker (thumbWorker.js): made here,
   each one's encoding and its link took the editor's main thread over a
   second in every ten while a long edit's strips were made. */
let thumbs = null;
let thumbN = 0;
const thumbWaits = new Map();
function thumbWorker() {
  if (thumbs !== null) return thumbs;
  try {
    thumbs = new Worker(new URL('./thumbWorker.js', import.meta.url), {
      type: 'module',
    });
    thumbs.onmessage = ({ data }) => {
      thumbWaits.get(data.id)?.(data.url);
      thumbWaits.delete(data.id);
    };
    thumbs.onerror = () => {
      thumbs = false;
      thumbWaits.forEach((done) => done(null));
      thumbWaits.clear();
    };
  } catch {
    thumbs = false;
  }
  return thumbs;
}
const madeThere = new Set();
// Frame `bmp`, as `cv` shows it, as a link to a small JPEG.
async function frameUrl(bmp, cv) {
  const w = thumbWorker();
  if (w) {
    const copy = await createImageBitmap(bmp);
    const id = ++thumbN;
    const url = await new Promise((done) => {
      thumbWaits.set(id, done);
      w.postMessage({ id, bmp: copy }, [copy]);
    });
    if (url) {
      madeThere.add(url);
      return url;
    }
  }
  return canvasUrl(cv);
}
function letGoUrl(url) {
  if (madeThere.delete(url) && thumbs) thumbs.postMessage({ revoke: url });
  else URL.revokeObjectURL(url);
}
// A small JPEG of a canvas, as a link.
async function canvasUrl(cv) {
  const blob = cv.convertToBlob
    ? await cv.convertToBlob({ type: 'image/jpeg', quality: 0.7 })
    : await new Promise((done) => cv.toBlob(done, 'image/jpeg', 0.7));
  return blob ? URL.createObjectURL(blob) : null;
}

/** A sound's loudness, PEAKS_PER_S values a second (0–1, the loudest
    sample in each). */
export function peaksOf(buf) {
  const n = Math.max(1, Math.ceil(buf.duration * PEAKS_PER_S));
  const out = new Float32Array(n);
  const per = buf.length / n;
  for (let ch = 0; ch < Math.min(2, buf.numberOfChannels); ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      let m = 0;
      const a = Math.floor(i * per),
        b = Math.min(d.length, Math.floor((i + 1) * per));
      // Every fourth sample is plenty for a picture of it.
      for (let j = a; j < b; j += 4) {
        const v = Math.abs(d[j]);
        if (v > m) m = v;
      }
      if (m > out[i]) out[i] = m;
    }
  }
  return scalePeaks(out);
}
export const PEAK_RATE = PEAKS_PER_S;
