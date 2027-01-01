import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, useUI } from '../ui.jsx';
import * as E from './edit.js';
import { unrecorded } from './record.js';
import {
  FORMATS,
  GIF_FPS,
  GIF_SIZES,
  RESOLUTIONS,
  bitrateFor,
  canExport8k,
  fitFor,
  formatOf,
  renderEdit,
  sizeFor,
  pickFile,
  tempFile,
  downloadFile,
  madeHeard,
  troubleSaid,
} from './render.js';
import { seeThrough } from './frame.js';
import { useTimelineEnabled } from './timelineEnabled.js';
import { capOf, cuesNow, trackFor } from './captions.js';
import { downloadCaptions } from './CaptionsPanel.jsx';
import { LOUDNESS, loudOf } from './loudness.js';
import { useExportsOnBlack } from './onBlack.js';
import { checkTakes } from './takeCheck.js';
import { heard as heardClip, mixInfo, soundOf } from './mix.js';
import { SOUND_KINDS, clock, fileFindings, takesOf } from './soundCheck.js';

/* The video editor's Export (VideoEditor.jsx): the edit made into an MP4
   in the browser, at 720p, 1080p, 4K or 8K, to download, or to keep on the
   canvas (as small as the largest file kept needs: a lower resolution or
   bitrate when it must). It's written to disk as it's made (render.js): a
   download into the file the person picks (where the browser asks; else one of
   its own, downloaded once done), the canvas's copy into one of the browser's
   own, uploaded from there. While it's made, the button shows how far it's got
   and stops it. Its sound is made as loud as the edit's loudness target
   (loudness.js: −14 LUFS to start with, as YouTube and social sites play), kept
   on the edit. Its captions, as SRT or WebVTT, go beside it. It can be a WebM
   instead (see-through where the edit's background is), a GIF (smaller, fewer
   frames a second, no sound) or a Lottie (lottie.js: words, shapes and pictures
   as layers that move). Before it's made, what Check takes finds in the
   recorded takes (a camera blinking off, words cut off, two voices at once…) is
   said, with Check takes to go and look (TakeCheck.jsx). And the sound check
   (soundCheck.js), so no take goes out silent without a word: each take heard
   is read afresh and measured as the panel opens, and what would be silent or
   missing (a take's sound that can't be read or isn't there, a take silent all
   through, a stretch with nothing heard, a camera hidden or off the frame, a
   file that can't be had) is listed with Go to. A take that would be silent
   stops the export until it's put right (render.js stops too); the rest can be
   exported anyway. Once made, its sound is checked before it's saved or handed
   over (render.js madeHeard): silent under a take or another sound, or a clip
   not heard as the edit has it (its Studio Sound's swapped for its recording:
   soundMatch.js), it's kept only if the person says so. */

const mb = (n) =>
  n >= 1e6
    ? `${Math.round(n / 1e5) / 10} MB`
    : `${Math.max(1, Math.round(n / 1e3))} KB`;
const fileName = (name, format = 'mp4') =>
  `${
    (name || 'Video edit')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .trim()
      .slice(0, 80) || 'Video edit'
  }.${formatOf(format)[3]}`;

export default function ExportMenu({
  edit: whole,
  store,
  host,
  name,
  player,
  setLoud,
  part,
  takes,
}) {
  const { openPanel, closePanel, toast, ask } = useUI();
  const [busy, setBusy] = useState(null); // { pct, what, how }
  const stop = useRef(false);
  const [short, setShort] = useState(1080);
  // What it's made into, and a GIF's size and frames a second.
  const [format, setFormat] = useState('mp4');
  const [gif, setGif] = useState({ short: 480, fps: 15 });
  // How sharp a Lottie's pictures are (their short side: lottie.js seqShort).
  const [lottieShort, setLottieShort] = useState(540);
  // Just what's marked In to Out (VideoEditor.jsx), when it's picked.
  const [justPart, setJustPart] = useState(false);

  const run = async (
    how,
    res,
    loud = loudOf(whole),
    only = false,
    fmt = 'mp4',
    gifFps = 15,
  ) => {
    const edit = only && part ? E.partOf(whole, part[0], part[1]) : whole;
    const len = E.lengthOf(edit);
    const named = fileName(name, fmt);
    // Where it goes, asked first (from the click): a download into a file
    // the person picks, where the browser can ask.
    let file = null,
      picked = false;
    try {
      if (how === 'download') picked = !!(file = await pickFile(named, fmt));
    } catch {
      return; // The picker was closed.
    }
    closePanel?.();
    player.pause();
    stop.current = false;
    const fps = edit.fps || 30;
    let target = { short: res, bitrate: undefined, audio: undefined };
    if (how === 'canvas' && host.fileMax)
      target = fitFor(edit.ratio, len, fps, host.fileMax, res);
    setBusy({ pct: 0, what: 'Starting', how });
    let done = false;
    try {
      // Else one of the browser's own (in memory where it has none).
      file ||= await tempFile(formatOf(fmt)[3]);
      let blob =
        fmt === 'lottie'
          ? await (
              await import('./lottie.js')
            ).renderLottie(edit, {
              store,
              name,
              short: res,
              stopped: () => stop.current,
              onProgress: (pct, what) => setBusy({ pct, what, how }),
              file,
            })
          : await renderEdit(edit, {
              store,
              short: target.short,
              bitrate: target.bitrate,
              audio: target.audio,
              loud,
              stopped: () => stop.current,
              onProgress: (pct, what) => setBusy({ pct, what, how }),
              file,
              // Held to the largest file kept: no room kept for the index.
              front: how === 'download',
              format: fmt,
              fps: fmt === 'gif' ? gifFps : null,
            });
      // Still too large a file: once more, smaller.
      if (how === 'canvas' && host.fileMax && blob.size > host.fileMax) {
        const smaller = fitFor(
          edit.ratio,
          len,
          fps,
          host.fileMax * (host.fileMax / blob.size) * 0.9,
          target.short,
        );
        blob = await renderEdit(edit, {
          store,
          short: smaller.short,
          bitrate: smaller.bitrate,
          audio: smaller.audio,
          loud,
          stopped: () => stop.current,
          onProgress: (pct) => setBusy({ pct, what: 'Making it smaller', how }),
          file,
          front: false,
          format: fmt,
        });
        if (blob.size > host.fileMax)
          throw new Error(
            `This video is too long for the ${mb(host.fileMax)} a file can be. Download it instead, or make it shorter.`,
          );
      }
      // Its sound checked before it's saved or handed over (render.js
      // madeHeard): silent under a take or another sound, or a clip not
      // heard as the edit has it (Studio Sound where it's on), it's kept
      // only if the person says so.
      if (fmt === 'mp4' || fmt === 'webm') {
        setBusy({ pct: 1, what: 'Checking its sound', how });
        const h = await madeHeard(edit, store, blob, {
          stopped: () => stop.current,
        });
        if (stop.current) return;
        const trouble = troubleSaid(h, 4);
        if (trouble) {
          const keep = await ask({
            title: h.silent.length
              ? 'Silent under camera takes'
              : h.unlike.length
                ? 'Not as the edit sounds'
                : 'Silent under its sounds',
            text: `The ${formatOf(fmt)[1]} failed its sound check. ${trouble}. Don’t post it: check those clips’ sound, then export again.`,
            confirm: how === 'download' ? 'Keep it anyway' : 'Save it anyway',
            danger: true,
          });
          if (!keep) {
            toast(
              `${how === 'download' ? 'Not kept' : 'Not saved'}: it failed its sound check.`,
              { bad: true },
            );
            return;
          }
        }
      }
      if (how === 'download') {
        if (!picked) {
          if (file) await downloadFile(file, named);
          else saveBlob(blob, named);
        }
        done = true;
        toast(
          `${picked ? 'Saved' : 'Downloaded'} ${named} · ${mb(blob.size)}`,
          { quiet: true },
        );
      } else {
        setBusy({ pct: 1, what: 'Saving to the canvas', how });
        // Uploaded from disk as it's read.
        const ok = await host.keep(
          new File([blob], named, { type: formatOf(fmt)[2] }),
        );
        if (ok)
          toast('Saved to the canvas. It plays on the video edit’s node.', {
            quiet: true,
          });
      }
    } catch (e) {
      if (e?.name !== 'AbortError')
        toast(e?.message || 'The video couldn’t be made.', { bad: true });
    } finally {
      // A picked file that wasn't finished, and the browser's own once
      // uploaded, let go (a download's own goes once it's downloaded).
      if (file && (file.temp ? !(done && !picked) : !done)) file.drop();
      setBusy(null);
    }
  };

  const open = (anchor) =>
    openPanel(
      anchor,
      (close) => (
        <ExportPanel
          edit={whole}
          store={store}
          host={host}
          short={short}
          setShort={setShort}
          format={format}
          setFormat={setFormat}
          gif={gif}
          setGif={setGif}
          lottieShort={lottieShort}
          setLottieShort={setLottieShort}
          setLoud={setLoud}
          part={part}
          justPart={justPart}
          setJustPart={setJustPart}
          takes={takes}
          look={(t) => (close(), takes?.show(t))}
          goTo={(t) => {
            close();
            if (takes?.go) return takes.go(t);
            player.pause();
            player.seek?.(t);
          }}
          run={(how, s, loud, only, fmt, gifFps) => (
            close(),
            run(how, s, loud, only, fmt, gifFps)
          )}
          captions={(kind) =>
            toast(
              `Downloaded ${downloadCaptions(cuesNow(whole), kind, name)}`,
              { quiet: true },
            )
          }
        />
      ),
      { label: 'Export', className: 've-export-panel' },
    );
  const len = E.lengthOf(whole);

  if (busy)
    return (
      <span
        className="ve-exporting"
        style={{ '--p': `${Math.round(busy.pct * 100)}%` }}
      >
        <span className="ve-exp-bar" />
        <span className="ve-exp-text">
          {busy.what} · {Math.round(busy.pct * 100)}%
        </span>
        <button
          type="button"
          className="icon-btn"
          aria-label="Stop"
          data-tip="Stop"
          onClick={() => (stop.current = true)}
        >
          <Icon name="stop" />
        </button>
      </span>
    );
  return (
    <button
      type="button"
      className="btn btn-sm btn-primary ve-export"
      disabled={!len}
      data-tip={len ? 'Export' : 'Add a clip first'}
      onClick={(e) => open(e.currentTarget)}
    >
      <Icon name="download" />
      Export
    </button>
  );
}

// What each kind of finding is, said in a few words (takeCheck.js).
const KINDS = {
  blink: 'the camera blinking off',
  cut: 'words cut off',
  voices: 'two voices at once',
  pop: 'cuts that can’t glide',
  step: 'takes out of step',
  line: 'lines left out',
  freeze: 'pictures that freeze',
  short: 'pictures that stop early',
  lost: 'words Studio Sound took out',
};
/** Findings `found`'s kinds in a few words, the first found first. */
function kindsOf(found) {
  const said = [...new Set(found.map((f) => KINDS[f.kind]).filter(Boolean))];
  return said.length > 1
    ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}`
    : said[0] || 'see Check takes';
}

/** What Check takes finds in `edit`'s recorded takes (takeCheck.js), as
    the inspector's would with what's been read so far (`read`: the sound
    check's reading, which it's found again with), in what's exported
    (`part`: In to Out, else the whole video). */
function useTakesFound(edit, store, takes, part, read = 0) {
  return useMemo(() => {
    if (!takes?.show || !store) return [];
    const made = edit.clips.some(
      (c) =>
        ((c.rec === 'cam' || c.rec === 'mic') && c.asset && !c.lifted) ||
        c.clean?.back?.length,
    );
    if (!made) return [];
    try {
      const { findings } = checkTakes(edit, trackFor(edit), {
        ...mixInfo(store, edit, { measure: false }),
        script: takes.script,
      });
      return part
        ? findings.filter((f) => (f.to ?? f.t) >= part[0] && f.t <= part[1])
        : findings;
    } catch {
      return [];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit, store, part?.[0], part?.[1], read]);
}

/** While `on`, the sound each take heard in `edit` plays (its Studio Sound's,
    else its own) read afresh and measured, a few files at a time (MediaStore
    soundOf, quietOf): `{ n, of, done, again() }`, `again` reading them all
    once more (Check again, after Try again on a file). */
function useSoundRead(edit, store, on) {
  const has = (id) => !!store?.url?.(id);
  const ids =
    on && store?.soundOf
      ? [
          ...new Set(
            takesOf(edit)
              .filter((c) => heardClip(edit, c))
              .map((c) => soundOf(c, has)),
          ),
        ]
      : [];
  const key = ids.join();
  const [round, setRound] = useState(0);
  const [read, setRead] = useState(() => ({
    n: 0,
    of: ids.length,
    done: !key,
  }));
  useEffect(() => {
    if (!key) return void setRead({ n: 0, of: 0, done: true });
    let gone = false;
    const list = key.split(',');
    setRead({ n: 0, of: list.length, done: false });
    let n = 0;
    const next = async () => {
      while (!gone && list.length) {
        const id = list.shift();
        try {
          if ((await store.soundOf(id, { again: true })) && !gone)
            await store.quietOf?.(id);
        } catch {
          // (Said by its finding.)
        }
        if (!gone) setRead((r) => ({ ...r, n: ++n }));
      }
    };
    Promise.all([next(), next(), next()]).then(
      () => !gone && setRead((r) => ({ ...r, done: true })),
    );
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, store, round]);
  return {
    ...read,
    again: () => {
      store?.retry?.();
      setRound((k) => k + 1);
    },
  };
}

// A download made in memory (a browser with no file of its own to write).
function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// A Lottie's pictures (videos, HTML scenes, captions): half size, or sharp.
const LOTTIE_PICTURES = [
  [540, 'Standard'],
  [1080, 'Sharp'],
];

function ExportPanel({
  edit: whole,
  store,
  host,
  short,
  setShort,
  format: fmt0,
  setFormat,
  gif: gif0,
  setGif,
  lottieShort: ls0 = 540,
  setLottieShort,
  setLoud,
  part,
  justPart,
  setJustPart,
  run,
  captions,
  takes,
  look,
  goTo,
}) {
  const cap = capOf(whole);
  const cues = cap?.file ? cuesNow(whole) : [];
  const [selected, setRes] = useState(short);
  // What it's made into: an MP4, a WebM, a GIF or a Lottie.
  const [fmt, setFmt] = useState(fmt0);
  const [gif, setG] = useState(gif0);
  const [ls, setLs] = useState(ls0);
  const pickLottie = (v) => {
    setLs(v);
    setLottieShort?.(v);
  };
  const pickFormat = (v) => {
    setFmt(v);
    setFormat(v);
  };
  const pickGif = (patch) => {
    const g = { ...gif, ...patch };
    setG(g);
    setGif(g);
  };
  // The whole video, or what's marked In to Out.
  const [only, setOnly] = useState(!!part && justPart);
  const edit = only && part ? E.partOf(whole, part[0], part[1]) : whole;
  const pickPart = (v) => {
    setOnly(v);
    setJustPart(v);
  };
  // How loud it's made, kept on the edit for its next export (and the
  // export queue's).
  const [loud, setL] = useState(() => loudOf(edit) ?? 'off');
  const loudPick = (v) => {
    setL(v);
    setLoud?.(v);
  };
  const loudRow = LOUDNESS.find(([v]) => v === loud) || LOUDNESS[0];
  const video = fmt === 'mp4' || fmt === 'webm';
  const heard =
    video &&
    edit.clips.some(
      (c) => c.kind === 'audio' || (c.kind === 'video' && !c.mute && !c.html),
    );
  const len = E.lengthOf(edit);
  const fps = edit.fps || 30;
  const gpu = useTimelineEnabled();
  const [hevc, setHevc] = useState(false);
  useEffect(() => {
    if (!gpu) return;
    let stale = false;
    setHevc(false);
    canExport8k(edit.ratio, fps)
      .then((ok) => {
        if (!stale) setHevc(ok);
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [edit.ratio, fps, gpu]);
  const max = fmt === 'mp4' && gpu && hevc ? 4320 : 2160;
  const res = Math.min(selected, max);
  const short_ = fmt === 'gif' ? gif.short : res;
  const size = E.sizeAt(edit.ratio, short_);
  const est = sizeFor(bitrateFor(size.w, size.h, fps), len);
  const fit = host.fileMax
    ? fitFor(edit.ratio, len, fps, host.fileMax, res)
    : null;
  const smaller = video && fit && (fit.short < res || est > host.fileMax);
  const clear = seeThrough(edit.bg);
  // Placeholders still to record, which the video leaves out (record.js).
  const todo = unrecorded(edit).length;
  // See-through videos (HEVC with alpha) this browser would export on
  // black, said before it's made (onBlack.js).
  const dark = useExportsOnBlack(store, whole, part, only);
  const pick = (v) => {
    setRes(v);
    setShort(v);
  };
  const go = (how) =>
    run(
      how,
      fmt === 'gif' ? gif.short : fmt === 'lottie' ? ls : res,
      loud === 'off' || !video ? null : loud,
      only,
      fmt,
      gif.fps,
    );
  const label = formatOf(fmt)[1];
  // The sound check (soundCheck.js): each take's sound read afresh as the
  // panel opens, then what would be silent or missing, with Go to.
  const read = useSoundRead(edit, store, video);
  const all = useTakesFound(
    whole,
    store,
    takes,
    only && part,
    read.n + (read.done ? 0.5 : 0),
  );
  const found = all.filter((f) => !SOUND_KINDS[f.kind]);
  const files = useMemo(() => {
    if (!store) return [];
    const why = (id) =>
      store.status?.(id)?.state === 'failed'
        ? store.status(id).error || 'it couldn’t be had'
        : null;
    const list = fileFindings(whole, {
      has: (id) => !!store.url?.(id),
      failed: why,
      drawn: (c) => store.status?.(E.mediaOf(c))?.state === 'ready',
    });
    return only && part
      ? list.filter((f) => (f.to ?? f.t) >= part[0] && f.t <= part[1])
      : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [whole, store, only, part?.[0], part?.[1], read.n, read.done]);
  // (A GIF and a Lottie have no sound to check.)
  const checks = [
    ...all.filter(
      (f) =>
        SOUND_KINDS[f.kind] &&
        (video || !['unheard', 'silent', 'hush'].includes(f.kind)),
    ),
    ...files,
  ].sort((p, q) => p.t - q.t);
  const stops = checks.filter((f) => f.stop);
  const warned = checks.some((f) => !f.stop && !f.note);
  const checking = video && !read.done;
  // Asked to export while it's checking: made once it's done, if nothing's
  // found (else what's found is shown, to export anyway).
  const [waiting, setWaiting] = useState(null);
  useEffect(() => {
    if (!waiting || checking) return;
    setWaiting(null);
    if (!stops.length && !warned) go(waiting);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, checking]);
  const ask = (how) => (checking ? setWaiting(how) : go(how));
  const said = (how) =>
    waiting === how
      ? 'Checking the sound…'
      : `${how === 'download' ? `Download ${label}` : 'Save to canvas'}${warned && !stops.length ? ' anyway' : ''}`;
  const anyTakes = video && takesOf(edit).some((c) => heardClip(edit, c));
  return (
    <div className="ve-export-b">
      <b className="ve-export-h">Export</b>
      <div
        className="seg ve-res ve-exp-format"
        role="group"
        aria-label="Format"
      >
        {FORMATS.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={fmt === v}
            onClick={() => pickFormat(v)}
          >
            {l}
          </button>
        ))}
      </div>
      {part && (
        <div
          className="seg ve-res ve-exp-part"
          role="group"
          aria-label="What to export"
        >
          <button
            type="button"
            aria-pressed={!only}
            onClick={() => pickPart(false)}
          >
            Whole video
          </button>
          <button
            type="button"
            aria-pressed={only}
            onClick={() => pickPart(true)}
          >
            In to Out
          </button>
        </div>
      )}
      {video && (
        <div className="seg ve-res" role="group" aria-label="Resolution">
          {RESOLUTIONS.filter(([v]) => v <= max).map(([v, l]) => (
            <button
              key={v}
              type="button"
              aria-pressed={res === v}
              onClick={() => pick(v)}
            >
              {l}
            </button>
          ))}
        </div>
      )}
      {fmt === 'gif' && (
        <>
          <div className="seg ve-res" role="group" aria-label="Size">
            {GIF_SIZES.map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={gif.short === v}
                onClick={() => pickGif({ short: v })}
              >
                {l}
              </button>
            ))}
          </div>
          <div
            className="seg ve-res ve-exp-fps"
            role="group"
            aria-label="Frames a second"
          >
            {GIF_FPS.map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={gif.fps === v}
                onClick={() => pickGif({ fps: v })}
              >
                {v} fps
              </button>
            ))}
          </div>
        </>
      )}
      {fmt === 'lottie' && (
        <div
          className="seg ve-res ve-exp-pictures"
          role="group"
          aria-label="Pictures"
        >
          {LOTTIE_PICTURES.map(([v, l]) => (
            <button
              key={v}
              type="button"
              aria-pressed={ls === v}
              onClick={() => pickLottie(v)}
            >
              {l}
            </button>
          ))}
        </div>
      )}
      <dl className="ve-export-kv">
        {fmt !== 'lottie' && (
          <>
            <dt>Size</dt>
            <dd>
              {size.w} × {size.h}
            </dd>
          </>
        )}
        <dt>Length</dt>
        <dd>
          {E.timecode(len, fps)} · {fmt === 'gif' ? gif.fps : fps} fps
        </dd>
        <dt>File</dt>
        <dd>
          {fmt === 'mp4'
            ? `MP4 · about ${mb(est)}`
            : fmt === 'webm'
              ? `WebM${clear ? ' · see-through' : ''}`
              : fmt === 'gif'
                ? `GIF · loops · no sound${clear ? ' · see-through' : ''}`
                : 'Lottie JSON · no sound'}
        </dd>
      </dl>
      {heard && (
        <div className="ve-loud">
          <span className="ve-loud-h">Loudness</span>
          <div className="seg ve-loud-seg" role="group" aria-label="Loudness">
            {LOUDNESS.map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={loud === v}
                aria-label={l}
                data-tip={l}
                onClick={() => loudPick(v)}
              >
                {v === 'off' ? 'Off' : l.replace(' LUFS', '')}
              </button>
            ))}
          </div>
          <small className="ve-loud-note">
            {loud === 'off'
              ? 'As loud as the edit plays'
              : `${loudRow[1]} · ${loudRow[2]}`}
          </small>
        </div>
      )}
      {found.length > 0 && (
        <div className="ve-export-note ve-export-todo ve-export-check">
          <Icon name="warn" />
          <span>{`Before you export: ${found.length === 1 ? 'one thing' : `${found.length} things`} to look at in the takes (${kindsOf(found)}), ${found.length === 1 ? 'at' : 'the first at'} ${E.timecode(found[0].t, edit.fps).replace(/\.\d+$/, '')}.`}</span>
          <button
            type="button"
            className="btn btn-sm ve-export-look"
            onClick={() => look(found[0].t)}
          >
            Check takes
          </button>
        </div>
      )}
      {(checking || checks.length > 0) && (
        <div
          className={`ve-export-sound${stops.length ? ' is-stop' : ''}`}
          role="status"
        >
          <div className="ve-export-sound-h">
            <Icon name="warn" />
            <span>
              {checking
                ? `Checking the takes’ sound, ${read.n} of ${read.of}.`
                : stops.length
                  ? `Sound check: ${stops.length === 1 ? 'one thing stops' : `${stops.length} things stop`} the export. Put ${stops.length === 1 ? 'it' : 'them'} right first.`
                  : `Sound check: ${checks.length === 1 ? 'one thing' : `${checks.length} things`} to look at.`}
            </span>
            {!checking && (
              <button
                type="button"
                className="btn btn-sm ve-export-again"
                onClick={read.again}
              >
                Check again
              </button>
            )}
          </div>
          {checks.length > 0 && (
            <ul className="ve-check ve-export-checks">
              {checks.map((f, i) => (
                <li
                  key={`${f.kind}:${f.clip}:${i}`}
                  className={f.stop ? 'is-stop' : undefined}
                >
                  <button
                    type="button"
                    className="ve-check-at"
                    data-tip="Go to"
                    onClick={() => goTo?.(f.t)}
                  >
                    {clock(f.t)}
                  </button>
                  <span className="ve-check-text">{f.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {anyTakes && !checking && !checks.length && (
        <p className="ve-export-note ve-export-heard">
          <Icon name="check" />
          Sound checked: every take is heard.
        </p>
      )}
      <button
        type="button"
        className="btn btn-primary"
        disabled={stops.length > 0 || !!waiting}
        onClick={() => ask('download')}
      >
        <Icon name="download" />
        {said('download')}
      </button>
      {video && (
        <button
          type="button"
          className="btn"
          disabled={stops.length > 0 || !!waiting}
          onClick={() => ask('canvas')}
        >
          <Icon name="canvas" />
          {said('canvas')}
        </button>
      )}
      {todo > 0 && (
        <p className="ve-export-note ve-export-todo">
          <Icon name="webcam" />
          {todo === 1
            ? `A ${{ screen: 'screen', mic: 'voice' }[unrecorded(edit)[0].rec] || 'camera'} clip isn’t recorded yet: it’s left out.`
            : `${todo} clips aren’t recorded yet: they’re left out.`}
        </p>
      )}
      {dark.length > 0 && (
        <p className="ve-export-note ve-export-todo ve-export-dark">
          <Icon name="warn" />
          <span>
            {dark.length === 1
              ? `“${dark[0].name || 'A see-through video'}” would come out on black`
              : `${dark.length} see-through videos would come out on black`}
            : this browser can’t read a see-through HEVC video to export it.
            Chrome on a Mac keeps it, as does a WebM (VP9) copy of{' '}
            {dark.length === 1 ? 'it' : 'them'}.
          </span>
        </p>
      )}
      <p className="ve-export-note">
        {fmt === 'lottie'
          ? `Words, shapes and pictures move as Lottie layers, sharp at any size. Videos, HTML scenes and captions go in as pictures, about 10 a second, ${ls > 540 ? 'full size: sharper, about three times the file.' : 'half size: a small file.'}`
          : fmt === 'webm' || fmt === 'gif'
            ? clear
              ? `The background is see-through, so the ${label} is too.`
              : `To make it see-through, set the background’s opacity to 0 in the video’s settings.`
            : smaller
              ? `Saved to the canvas at ${fit.short}p, to fit the ${mb(host.fileMax)} a file can be. Downloads keep ${RESOLUTIONS.find((r) => r[0] === res)?.[1]}.`
              : 'Made in your browser: nothing is spent.'}
      </p>
      {cues.length > 0 && video && (
        <>
          <b className="ve-export-h ve-export-sub">Captions file</b>
          <div className="ve-cap-files">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => captions('srt')}
            >
              <Icon name="download" />
              SRT
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => captions('vtt')}
            >
              <Icon name="download" />
              WebVTT
            </button>
          </div>
          <p className="ve-export-note">
            {cap.on
              ? 'The captions are in the video too. For YouTube, upload the SRT as subtitles and hide them here.'
              : 'The captions are hidden, so the video has none: upload the SRT to YouTube as subtitles.'}
          </p>
        </>
      )}
    </div>
  );
}
