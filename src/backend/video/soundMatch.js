/* After an export: does each clip heard in it sound as the edit has it? A raw
   recording can play in place of a take's Studio Sound (its file's link not in
   yet), and nothing would say so: a check for silence (soundCheck.js
   silentUnder) can't hear a sound swapped for another, nor one left out under
   another.

   So a few seconds under each clip are taken from the made video's own sound
   and set against the same seconds mixed again from the edit as it is
   (render.js mixSound: Studio Sound where it's on), once with the clip and
   once without it. Made right, it's very like the mix with it (AAC and the
   limiter keep it over MATCH); with the clip left out it's more like the
   mix without it; with another sound in its place (a recording for its
   Studio Sound), like neither. A window where the clip is too little of
   what's heard to tell, or where it's all quiet (the silence check's), isn't
   judged. Pure: render.js madeMatch reads the sound and mixes. */

import * as E from './edit.js';
import { heard, studioOn } from './mix.js';
import { soundEdit } from './splits.js';
import { clock, silentLength, silentSaid, takesOf } from './soundCheck.js';

// Seconds listened to at a time; kept off a clip's ends (its fades, a cut).
export const WINDOW = 2;
const EDGE = 0.3;
// Windows a clip; an export at most (Studio Sound and takes first).
const PER_CLIP = 2;
export const MOST = 160;
// The rate they're set against at (Hz), and how far apart in time (s) the
// made sound and the mix may be (an encoder's delay not quite taken out).
export const LOW = 8000;
const LAG = 0.005;
// How alike the made sound and the mix with the clip are, made right (1 the
// same); and how much better than without it, when it's left out.
export const MATCH = 0.9;
const BETTER = 0.02;
// The least share of the mix a clip makes in a window for it to tell.
const SHARE = 0.3;
// A window this quiet (dB), made or mixed, isn't judged.
const QUIET_DB = -50;

const r2 = (n) => Math.round(n * 100) / 100;
const nameOf = (c) =>
  c.name ||
  (c.rec === 'mic'
    ? 'A voice take'
    : c.rec === 'cam'
      ? 'A camera take'
      : c.kind === 'audio'
        ? 'A sound'
        : 'A clip');

/** Where to listen to `edit`'s made sound: for each clip heard, up to
    PER_CLIP windows WINDOW s long inside it (where its sound is, J and L cuts
    moving a scene's), where as few other clips are heard as can be; MOST in
    all, Studio Sound's clips first, then takes. [{ clip, name, studio,
    from, to }], in time order. */
export function windowsOf(
  edit,
  { per = PER_CLIP, most = MOST, each = WINDOW } = {},
) {
  const ears = soundEdit(edit) || edit;
  const len = E.lengthOf(edit);
  const all = ears.clips.filter((c) => heard(ears, c));
  const takes = new Set(takesOf(edit).map((c) => c.id));
  const rank = (c) => (studioOn(c) ? 0 : takes.has(c.id) ? 1 : 2);
  const out = [];
  for (const c of [...all].sort((p, q) => rank(p) - rank(q) || p.at - q.at)) {
    const a = Math.max(0, c.at) + EDGE + (c.fadeIn || 0),
      b = Math.min(len, E.endOf(c)) - EDGE - (c.fadeOut || 0);
    const w = Math.min(each, b - a);
    if (!(w >= 0.5)) continue;
    // Others heard over it: the fewer seconds of them a window has, the
    // better it tells.
    const others = all.filter((o) => o !== c && o.at < b && E.endOf(o) > a);
    const over = (s) =>
      others.reduce(
        (n, o) =>
          n + Math.max(0, Math.min(s + w, E.endOf(o)) - Math.max(s, o.at)),
        0,
      );
    const steps = Math.max(1, Math.min(24, Math.floor((b - a - w) / 0.5) + 1));
    const starts = Array.from({ length: steps }, (_, i) =>
      steps === 1 ? a + (b - a - w) / 2 : a + ((b - a - w) * i) / (steps - 1),
    );
    // (Spread out: nearer a third and two thirds in, on a tie.)
    const aim = (s) =>
      Math.min(
        ...[1, 2].map((k) => Math.abs(s + w / 2 - (a + ((b - a) * k) / 3))),
      );
    const picked = [];
    for (const s of [...starts].sort(
      (p, q) => over(p) - over(q) || aim(p) - aim(q),
    )) {
      if (picked.length >= per) break;
      if (picked.some((x) => Math.abs(x - s) < w)) continue;
      picked.push(s);
    }
    for (const s of picked.sort((p, q) => p - q))
      out.push({
        clip: c.id,
        name: nameOf(c),
        studio: studioOn(c),
        from: r2(s),
        to: r2(s + w),
      });
    if (out.length >= most) break;
  }
  return out
    .slice(0, most)
    .sort((p, q) => p.from - q.from || (p.clip < q.clip ? -1 : 1));
}

/** Sound `buf` (an AudioBuffer, or { numberOfChannels, getChannelData }) at
    `rate`, as one channel at LOW: its channels summed, then each LOW-th of a
    second averaged (the made sound and the mix both, so alike). */
export function lowOf(buf, rate) {
  if (!buf) return new Float32Array(0);
  const n = buf.numberOfChannels || 1;
  const len = buf.length ?? buf.getChannelData(0).length;
  const k = Math.max(1, Math.round(rate / LOW));
  const out = new Float32Array(Math.floor(len / k));
  for (let c = 0; c < n; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < out.length; i++) {
      let s = 0;
      for (let j = i * k; j < (i + 1) * k; j++) s += d[j];
      out[i] += s / (k * n);
    }
  }
  return out;
}

/** How loud sound `x` is (dB, its RMS). */
export const dbOf = (x) => {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return 10 * Math.log10(s / Math.max(1, x.length) + 1e-12);
};

/** How alike sounds `x` and `y` are (both at LOW): the best correlation of
    one with the other moved up to `lag` samples either way (1 the same, 0
    nothing alike). */
export function alike(x, y, lag = Math.round(LAG * LOW)) {
  const n = Math.min(x.length, y.length);
  if (n < 2 * lag + 16) return 0;
  let best = 0;
  function score(xx, yy, xy) {
    if (xx > 0 && yy > 0) best = Math.max(best, xy / Math.sqrt(xx * yy));
  }
  // Test two adjacent delays together. The shorter overlap shares all but
  // the last sample of the longer one's first channel.
  function delays(a, b, l) {
    for (; l < lag; l += 2) {
      let xx = 0,
        yy = 0,
        xy = 0,
        zz = 0,
        xz = 0;
      for (let i = 0; i < n - l - 1; i++) {
        const u = a[i],
          v = b[i + l],
          w = b[i + l + 1];
        xx += u * u;
        yy += v * v;
        xy += u * v;
        zz += w * w;
        xz += u * w;
      }
      score(xx, zz, xz);
      const u = a[n - l - 1],
        v = b[n - 1];
      score(xx + u * u, yy + v * v, xy + u * v);
    }
    if (l === lag) {
      let xx = 0,
        yy = 0,
        xy = 0;
      for (let i = 0; i < n - l; i++) {
        const u = a[i],
          v = b[i + l];
        xx += u * u;
        yy += v * v;
        xy += u * v;
      }
      score(xx, yy, xy);
    }
  }
  delays(x, y, 0);
  delays(y, x, 1);
  return best;
}

/** What one window says: the made sound `made`, the mix with the clip
    `mixed` and without it `without` (each at LOW). { verdict, match, without,
    share }: verdict 'ok', 'missing' (more like the mix without it), 'unlike'
    (like neither: another sound in its place) or null (can't tell: too
    quiet, or the clip too little of it). */
export function judge(made, mixed, without) {
  const em = dbOf(made),
    ex = dbOf(mixed);
  if (em < QUIET_DB || ex < QUIET_DB) return { verdict: null, quiet: true };
  const e0 = dbOf(without);
  const share = Math.max(0, Math.min(1, 1 - 10 ** ((e0 - ex) / 10)));
  if (share < SHARE) return { verdict: null, share: r2(share) };
  const match = alike(made, mixed);
  const other = e0 < QUIET_DB ? 0 : alike(made, without);
  const verdict =
    match >= MATCH ? 'ok' : other + BETTER >= match ? 'missing' : 'unlike';
  return { verdict, match: r2(match), without: r2(other), share: r2(share) };
}

/** The windows judged wrong ({ clip, name, studio, from, to, verdict, match
    }), a line for each clip (its first), in time order: [{ clip, name,
    studio, from, to, verdict, match, n }], `n` its windows judged wrong. */
export function byClip(bad) {
  const out = new Map();
  for (const x of [...bad].sort((p, q) => p.from - q.from)) {
    const was = out.get(x.clip);
    if (was) {
      was.n++;
      if (x.verdict === 'missing' && was.verdict !== 'missing')
        was.verdict = x.verdict;
    } else out.set(x.clip, { ...x, n: 1 });
  }
  return [...out.values()];
}

/** What one clip judged wrong is, said: "“Camera 3” at 1:23 doesn’t sound
    like its Studio Sound (0.42 alike): its recording may have played in its
    place". */
export function unlikeLine(x) {
  const at = `“${x.name}” at ${clock(x.from)}`;
  if (x.verdict === 'missing')
    return `${at} isn’t heard: ${x.studio ? 'its Studio Sound is' : 'it is'} left out there`;
  if (x.studio)
    return `${at} doesn’t sound like its Studio Sound (${x.match ?? 0} alike of 1): its recording may have played in its place`;
  return `${at} doesn’t sound as the edit plays it (${x.match ?? 0} alike of 1)`;
}
/** `byClip`'s clips said in a line, the first `most`. */
export function unlikeSaid(list, most = 4) {
  const said = list.slice(0, most).map(unlikeLine);
  if (list.length > most)
    said.push(
      `${list.length - most} more ${list.length - most === 1 ? 'clip' : 'clips'}`,
    );
  return said.join('; ');
}

/** What the sound check found wrong in an export (render.js madeHeard's `h`:
    { silent, hushed, unlike }), each in a few words: [] when nothing. */
export function troubleOf(h, most = 4) {
  const out = [];
  if (h?.silent?.length)
    out.push(
      `silent where camera takes should be heard: ${silentSaid(h.silent, most)}, ${Math.round(silentLength(h.silent))} s in all`,
    );
  if (h?.hushed?.length)
    out.push(`silent under other sounds: ${silentSaid(h.hushed, most)}`);
  if (h?.unlike?.length) out.push(unlikeSaid(h.unlike, most));
  return out;
}
/** `troubleOf`'s, in a sentence or two ('' when nothing's wrong). */
export const troubleSaid = (h, most) =>
  troubleOf(h, most)
    .map((x) => x.charAt(0).toUpperCase() + x.slice(1))
    .join('. ');
