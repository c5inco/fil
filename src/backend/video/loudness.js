/* An export's loudness (render.js): its whole mix measured as streaming
   sites measure it (ITU-R BS.1770-4: K-weighted, gated, in LUFS), then
   made as loud as the target asked for (LOUDNESS: -14 LUFS, as YouTube,
   Spotify and most social sites play) with one gain, its peaks held under
   CEILING by a look-ahead limiter so nothing clips. The mix is made a
   minute at a time, so both keep what they need between stretches. */

/** The loudness targets an export can have: [LUFS or 'off', label, where]. */
export const LOUDNESS = [
  [-14, '−14 LUFS', 'YouTube, social and streaming'],
  [-16, '−16 LUFS', 'Podcasts and Apple'],
  [-23, '−23 LUFS', 'Broadcast'],
  ['off', 'As mixed', 'Left as the edit plays'],
];
export const LOUD_DEFAULT = -14;
/** Edit `edit`'s loudness target: LUFS, or null to leave it as mixed. */
export function loudOf(edit) {
  const v = edit?.loud;
  if (v === 'off') return null;
  return LOUDNESS.some(([l]) => l === v) ? v : LOUD_DEFAULT;
}
// Peaks are held under this (−1 dBFS: room for the encoder's own).
export const CEILING = 10 ** (-1 / 20);
// A mix is made louder by this much at most (a near-silent one isn't
// blown up into its noise), and one quieter than SILENT is left alone.
const MOST_GAIN_DB = 24,
  SILENT = -60;

// K-weighting at 48 kHz (BS.1770-4's two filters).
const SHELF = {
  b: [1.53512485958697, -2.69169618940638, 1.19839281085285],
  a: [-1.69065929318241, 0.73248077421585],
};
const HIGH = { b: [1, -2, 1], a: [-1.99004745483398, 0.99007225036621] };
/** K-weighting's two filters at `rate` ({ b, a } each): BS.1770-4's own at
    48 kHz, for another rate from its analogue design. */
export function kFilters(rate) {
  if (rate === 48000) return [SHELF, HIGH];
  // The shelf (+4 dB above about 1.7 kHz).
  let f0 = 1681.974450955533,
    G = 3.999843853973347,
    Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / rate);
  const Vh = 10 ** (G / 20),
    Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const shelf = {
    b: [
      (Vh + (Vb * K) / Q + K * K) / a0,
      (2 * (K * K - Vh)) / a0,
      (Vh - (Vb * K) / Q + K * K) / a0,
    ],
    a: [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0],
  };
  // The high pass (under about 38 Hz).
  f0 = 38.13547087602444;
  Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / rate);
  a0 = 1 + K / Q + K * K;
  const high = {
    b: [1, -2, 1],
    a: [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0],
  };
  return [shelf, high];
}

/** A loudness meter for sound at `rate`: `add(buffer)` each stretch in
    turn (an AudioBuffer, or { numberOfChannels, getChannelData }), then
    `lufs()`, the whole's integrated loudness (-Infinity for silence). */
export function loudnessMeter(rate = 48000) {
  const [f1, f2] = kFilters(rate);
  // Each channel's filter state, and its squares summed a 100 ms step at
  // a time (blocks are four steps, 75% overlapping).
  const step = Math.round(rate / 10);
  const state = [];
  const steps = [];
  let inStep = 0;
  let acc = [];
  const filt = (st, x) => {
    // Shelf then high pass, direct form I.
    const y1 =
      f1.b[0] * x +
      f1.b[1] * st[0] +
      f1.b[2] * st[1] -
      f1.a[0] * st[2] -
      f1.a[1] * st[3];
    st[1] = st[0];
    st[0] = x;
    st[3] = st[2];
    st[2] = y1;
    const y2 =
      f2.b[0] * y1 +
      f2.b[1] * st[4] +
      f2.b[2] * st[5] -
      f2.a[0] * st[6] -
      f2.a[1] * st[7];
    st[5] = st[4];
    st[4] = y1;
    st[7] = st[6];
    st[6] = y2;
    return y2;
  };
  return {
    add(buf) {
      const n = buf.length ?? buf.getChannelData(0).length;
      const chans = Math.min(2, buf.numberOfChannels || 1);
      const data = Array.from({ length: chans }, (_, c) =>
        buf.getChannelData(c),
      );
      while (state.length < chans) state.push(new Float64Array(8));
      while (acc.length < chans) acc.push(0);
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < chans; c++) {
          const y = filt(state[c], data[c][i]);
          acc[c] += y * y;
        }
        if (++inStep === step) {
          // A mono sound counts as heard from both sides, as a stereo one would.
          steps.push(chans === 1 ? 2 * acc[0] : acc[0] + acc[1]);
          acc = acc.map(() => 0);
          inStep = 0;
        }
      }
    },
    lufs() {
      const blocks = [];
      for (let i = 0; i + 4 <= steps.length; i++)
        blocks.push(
          (steps[i] + steps[i + 1] + steps[i + 2] + steps[i + 3]) / (4 * step),
        );
      // A sound shorter than one block: what there is of it.
      if (!blocks.length && steps.length)
        blocks.push(steps.reduce((a, b) => a + b, 0) / (steps.length * step));
      const L = (z) => -0.691 + 10 * Math.log10(z);
      const loud = blocks.filter((z) => z > 0 && L(z) > -70);
      if (!loud.length) return -Infinity;
      const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
      const gate = L(mean(loud)) - 10;
      const kept = loud.filter((z) => L(z) > gate);
      return L(mean(kept.length ? kept : loud));
    },
  };
}

/** The gain (times) that makes a mix measured at `lufs` as loud as
    `target`: none for silence, at most MOST_GAIN_DB louder. */
export function gainFor(lufs, target) {
  if (target == null || !Number.isFinite(lufs) || lufs < SILENT) return 1;
  return 10 ** (Math.min(MOST_GAIN_DB, target - lufs) / 20);
}

/** A look-ahead limiter at `rate`: `run(planes, n, gain)` makes the first
    `n` samples of each channel (Float32Arrays, each with at least `look`
    samples more after them, the sound to come) `gain` times louder with
    their peaks held under `ceiling`, in place; called stretch after
    stretch, it carries on from where it was. */
export function limiter(
  rate = 48000,
  { ceiling = CEILING, ahead = 0.005, release = 0.08 } = {},
) {
  const look = Math.max(1, Math.round(rate * ahead));
  const back = Math.exp(-1 / (rate * release));
  // Where the gain was let back up to, and the last `look` gains (their
  // sum, a running mean that smooths each dip in).
  let held = 1;
  const ring = new Float64Array(look);
  let at = 0,
    sum;
  return {
    look,
    run(planes, n, gain = 1) {
      const m = n + look;
      // What each sample needs (1, or less to stay under the ceiling).
      const need = new Float64Array(m);
      for (let i = 0; i < m; i++) {
        let p = 0;
        for (const d of planes) p = Math.max(p, Math.abs((d[i] || 0) * gain));
        need[i] = p > ceiling ? ceiling / p : 1;
      }
      // The least need in the next `look` samples (a sliding minimum).
      const ahead = new Float64Array(n);
      const q = new Int32Array(m);
      let h = 0,
        t = 0;
      for (let i = 0; i < m; i++) {
        while (t > h && need[q[t - 1]] >= need[i]) t--;
        q[t++] = i;
        const s = i - look + 1;
        if (s >= 0 && s < n) {
          while (q[h] < s) h++;
          ahead[s] = need[q[h]];
        }
      }
      // There is no lead-in before the first sample. Start the smoothing
      // history at the gain the opening window already needs.
      if (n && sum === undefined) {
        ring.fill(ahead[0]);
        sum = look * ahead[0];
      }
      for (let i = 0; i < n; i++) {
        // Down at once, back up slowly; then smoothed over `look`, which
        // the minimum ahead leaves room for.
        held = Math.min(ahead[i], 1 - (1 - held) * back);
        sum += held - ring[at];
        ring[at] = held;
        at = (at + 1) % look;
        const g = gain * Math.min(1, sum / look);
        for (const d of planes) d[i] *= g;
      }
    },
  };
}
