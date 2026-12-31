import { money } from '../src/data/money.js';
import { missingKey, hasKey } from './keys.js';
import { FILE_MAX, fileTooBig } from '../src/data/fileSizes.js';
import { SECTION_ICONS, isSectionIcon } from '../src/data/sectionIcons.js';
import sharp from 'sharp';
import {
  RUN_STEPS,
  claimLive,
  runEnding,
  runExpired,
  runGoing,
  runMost,
  runOn,
  withAgentRun,
} from '../src/backend/model3d/agentRuns.js';
import { replyCredits } from './chat.js';
import { agentRunSig } from './model3d.js';
import { take, uuid, svgPng, insertAsset, allItems } from './jobs.js';
import { generation, jobAction, providers } from './studio.js';
import {
  OFFERS_ANOTHER,
  closestModel,
  failureWords,
  modelOfEndpoint,
} from './runFailures.js';
import {
  modelsFor,
  modelFor,
  settingsFor,
  creditsFor,
  imageTool,
  nearestRatio,
  keptFrame,
  paddedSize,
  validPad,
  rasterPath,
  MODEL_THUMB,
  SVG_MIME,
  SVG_PNG,
  isArticleAsset,
  isTextAsset,
  asksTransparent,
  bestCodeFor,
  bestEffort,
  PDF_MIME,
  AGENT_STEP_MODEL,
  PROVIDER_NAMES,
  PAGE_THUMB,
  VIDEO_POSTER,
  isProseAsset,
  TRANSPARENT_IMAGE,
  DRAFT_RES,
  DRAFT_DAYS,
  FINAL_RES,
  finalCredits,
  finalReady,
  finalSettings,
} from './models.js';
import { voiceByName } from './chatActions.js';
import { remoteDims } from './magnific.js';
import { fetchLink } from './fetchLink.js';
import { canvasUrl } from '../src/backend/canvasLinks.js';
import {
  pagesForNew,
  homeOf as homePage,
  pageIn,
  pagesOf as pagesIn,
  onPage as itemsOnPage,
  addPage as newPageItems,
  movePage as pageMoves,
  nextPageName,
  copyName as pageCopyName,
  SHEET,
  PAGE_NAME_MAX,
} from '../src/backend/canvasPages.js';
import { inTrash } from '../src/backend/canvasTrash.js';
import { askedOf } from '../src/backend/askedWords.js';
import { isSkillDoc, PDF_PAGES } from '../src/backend/docs.js';
import { DOC_BYTES, docFileKind, sizeWords } from '../src/backend/longDocs.js';
import { docTextFields } from './docFiles.js';
import { isCalcDoc, withAnswers, CALC_NAME } from '../src/backend/calc.js';
import {
  TABLE_NAME,
  fitCols,
  isTableDoc,
  layoutFields,
  layoutOf,
  readTable,
  rewrittenTable,
  writeTable,
} from '../src/backend/table.js';
import { driveLink } from './files.js';
import {
  isDrive,
  driveFiles,
  cleanPath,
  freePath,
  roomFor,
  driveType,
  baseName as driveName,
  DRIVE_MIME,
  DRIVE_W,
  DRIVE_PICTURE,
} from '../src/backend/drive.js';
import { pageSteps } from '../src/backend/design/siteAgent.js';
import { since } from '../src/backend/siteStatus.js';
import {
  pageFacts as pageHead,
  pageHeadBound,
  withPageHead,
} from '../src/backend/siteRules.js';
import { ToolError, toolResult, safeMessage } from './mcpProtocol.js';
import { agentSkills } from './workspaceSkills.js';
import { readsFor } from './agentReads.js';
import { sourceWords } from '../src/data/workspaceSkills.js';
import { spentToday, logCall, holdCap, heldRan } from './agentKeys.js';
import { seal, unseal, originOf } from './mcpAuth.js';
import {
  sniffMedia,
  sniffRange,
  mediaMax,
  mimeForName,
  AUDIO_MAX,
  VIDEO_MAX,
  HEAD,
} from './mediaFiles.js';
import { sniffGlb, GLB_MIME } from './glb.js';
import { isPdfBytes, readPdf } from './pdfFiles.js';
import {
  sniffMotion,
  sniffMotionHead,
  isMotionAsset,
  motionWord,
  LOTTIE_MIME,
  DOTLOTTIE_MIME,
  RIVE_MIME,
} from './motionFiles.js';
import { TOUR_MOST, motionAsk } from '../src/backend/motionVideo.js';
import { FINISHES } from '../src/backend/deviceDrawings.js';
import { presetOf } from '../src/backend/wallpapers.js';
import {
  lottieText,
  lottieFacts,
  unzipBytes,
} from '../src/backend/lottieFile.js';
import { TOOL_SPECS } from './mcpCatalog.js';
import {
  isPlanAsset,
  planKind,
  planProblem,
  planSummary,
  readPlan,
  writePlan,
  planName as planTitle,
  dayKey,
  PLAN_FORMATS,
  PLAN_MIMES,
} from '../src/backend/plans.js';
import {
  isPostAsset,
  readPost,
  writePost,
  postProblem,
  postName,
  postSummary,
  POST_MIME,
} from '../src/backend/posts.js';
import {
  saveVersion,
  newestOnNode,
  dataProblem,
  DESIGN_MAX,
  SYSTEM_MAX,
} from './studio.js';
import { mergedEditDeep } from './agentLanding.js';
import { withDom, sameHtml } from './siteDom.js';
import { withAuthor, madeFor, editedFor } from './itemAuthors.js';
import {
  readData,
  writeData,
  dataKind,
  isDataAsset,
  plainOf,
  DATA_MIMES,
  DATA_MAX,
} from '../src/backend/siteData.js';
import {
  isSystemText,
  SYSTEM_MIME,
  tokensOf,
  mergeTokens,
  withTokens,
  componentsOf,
  blankPage,
  fontLinks,
  cleanToken,
  cssToTokens,
} from '../src/backend/designSystem.js';
import { pageInStep } from '../src/backend/siteSync.js';
import {
  changeData,
  withVariables,
  withComponentChange,
} from '../src/backend/siteChanges.js';
import {
  splitSite,
  editedParts,
  hasSiteParts,
  nameSystem,
  withNavLink,
  moveLinks,
  withSiteChrome,
} from '../src/backend/siteFinish.js';
import {
  pageSlug,
  linkSlug,
  siteSlug as sharedSiteSlug,
} from '../src/backend/previewLinks.js';
import {
  isReactText,
  withRuntime,
  bareApp,
  modulesOf,
  withModule,
  modulePath,
  appFacts,
} from '../src/backend/reactApp.js';
import * as G from './canvasGraph.js';
import { gearGraph, gearRoom } from './gearPlan.js';
import { planGear } from './gearSplit.js';
import { canvasBoards } from './videoSheet.js';
import { SHEET_AUTO_S, sheetPath } from '../src/backend/videoSheet.js';
import { isCustomAsset } from '../src/backend/customNode.js';
import { DECK_MIME, readDeck, writeDeck } from '../src/backend/decks.js';
import { VIEW_FILES as MODEL_VIEWS } from './model3dChat.js';
import { DECK_FILE, VIEW_FILES as SLIDE_VIEWS } from './deckChat.js';
import {
  siteHosts,
  isSitePage,
  isSitePart,
  shownIn,
} from '../src/backend/siteHosts.js';
import { arrangeCanvas, LAYOUTS } from '../src/backend/canvasArrange.js';
import {
  ASSET_COLUMNS,
  readCanvas,
  readLibrary,
  readBoard,
  withLengths,
  storedRanges,
} from './canvasRead.js';
import {
  drawingKey,
  boardOf,
  pictureSvg,
  pictureSize,
  fileName as drawingName,
} from '../src/backend/draw/marks.js';
import { marksFrom, writeMarks, frameFor, markOut } from './agentDrawing.js';
export { INSTRUCTIONS } from './mcpCatalog.js';
import {
  applyOps,
  clipsChanged,
  editText,
  editLine,
  exportFormat,
} from '../src/backend/video/ops.js';
import { copyName } from '../src/backend/video/reshape.js';
import { copiedContent, pastedItems } from '../src/backend/canvasClipboard.js';
import { exportOf, framesOf, sameFrames } from '../src/backend/video/frames.js';
import {
  capOf,
  cuesOf,
  toSRT,
  toVTT,
  CAPTION_SERVICES,
  serviceOr,
  soundsOf,
} from '../src/backend/video/captions.js';
import {
  captionPlan,
  captionFingerprint,
  readTrack,
  writeTrack,
  startCaptions,
} from './captions.js';
import { checkTakes, takesReport } from '../src/backend/video/takeCheck.js';
import {
  cameraFindings,
  clock as playClock,
  soundFindings,
} from '../src/backend/video/soundCheck.js';
import { troubleSaid } from '../src/backend/video/soundMatch.js';
import { scriptOfTake } from '../src/backend/video/camTakes.js';
import {
  cleanPlan,
  fingerprintOf as cleanFingerprint,
  optsFor as cleanOptsFor,
  startClean,
} from './cleanVoice.js';
import {
  MOST_TAKES,
  cameraFacts,
  cameraLines,
  cameraState,
  priceCameras,
  retryOwnEyes,
} from './cameraFix.js';
import {
  eyesSaid,
  fixGoing,
  fixQueued,
  soundSaid,
} from '../src/backend/video/cameraFixes.js';
import { cleanedWords, recOf, withAuto } from '../src/backend/video/recNode.js';
import {
  newEdit,
  addItems as addToEdit,
  packEdit,
  unpackEdit,
  editBytes,
  lengthOf as editLength,
  RATIOS,
  MAX_BYTES as EDIT_BYTES,
  clipsFileOf,
  editSig,
} from '../src/backend/video/edit.js';
import {
  keepEdit,
  withClipsOf,
  readQuiet,
  keepUndo,
  readUndo,
} from './videoEdits.js';
import { notSpeech } from '../src/backend/video/tighten.js';
import {
  mediaItem,
  isSceneNode,
  isPageFile,
} from '../src/backend/video/canvasVideo.js';
import { sceneDuration, sceneInfo } from '../src/backend/video/scene.js';
import { SCENE_FIELDS } from '../src/data/sceneFields.js';
import { SCENE_BY_ID, sceneIdOf } from '../src/data/sceneStyles.js';
import { DOMParser as SceneParser } from 'linkedom';
import {
  EFFECT_BY_ID,
  describeEffects,
  effectsFor,
  effectsFromAgent,
} from '../src/backend/effects.js';
import { COMPOSE_MOST, composeImage } from './composeImage.js';
import {
  RELIGHT_LOOKS,
  anglePrompt,
  madeName,
  outpaintPrompt,
  relightPrompt,
  sameView,
  textBox,
  textWords,
  toolName,
} from '../src/backend/imageTools.js';
import { findInPicture, readPictureText } from './pictureText.js';
import { countHelp } from './helperRuns.js';
import { promptOf } from '../src/backend/editPrompt.js';
import { areasMask, cropPicture, cropRect } from './imageEdits.js';
import { effectsPicture, FX_MAX_PIXELS } from './imageEffects.js';

/* What Fil's MCP tools do (their names, descriptions and inputs are in
   server/mcpCatalog.js). Each writes to the canvas the way the canvas
   itself does, so what an agent makes shows live in Fil, says what made
   it, and is logged on the canvas. Paid runs go through the studio's own
   quote first (generation in server/studio.js). */

const ACTIVE = ['submitting', 'queued', 'in_progress', 'saving'];
const LOG_BYTES = 8000;
// What one call may spend waiting, in seconds.
const WAIT_MAX = 25;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const clip = (t, max) => {
  const s = String(t || '')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
};
const bytes = (s) => Buffer.byteLength(s, 'utf8');

/* ---------- settings ---------- */

// A voice by its name as well as its ID: ElevenLabs' picked voices
// (voiceByName), unless it's one of another model's own names; for a
// talking photo (`model`), one of HeyGen's.
const NAMED_VOICES = new Set(modelsFor('audio').flatMap((m) => m.voices || []));
const voiceId = (v, model) => {
  if (v == null || NAMED_VOICES.has(v)) return v;
  const own = modelsFor('video').find(
    (m) => m.id === model && m.voiceList,
  )?.voiceList;
  if (own) {
    const said = String(v).trim().toLowerCase();
    return (
      own.find((x) => x.id === v || x.name.toLowerCase() === said)?.id || v
    );
  }
  return voiceByName(v)?.id || v;
};
const settingsOf = (a) =>
  Object.fromEntries(
    Object.entries({
      model: a.model,
      ar: a.aspect_ratio,
      // A draft is made at 480p: asked for without a size, it's that.
      res: a.resolution ?? (a.draft ? DRAFT_RES : undefined),
      quality: a.quality,
      n: a.count,
      dur: a.duration,
      format: a.format,
      effort: a.effort,
      voice: voiceId(a.voice, a.model),
      rigging: a.rigging,
      sound: a.sound,
      draft: a.draft == null ? undefined : a.draft ? 'on' : 'off',
      loop: a.loop,
      influence: a.prompt_influence,
      mesh: a.mesh,
      faces: a.faces,
      texture: a.texture,
      preset: a.preset,
    }).filter(([, v]) => v != null),
  );
const SETTING_NAMES = {
  ar: 'aspect_ratio',
  res: 'resolution',
  quality: 'quality',
  n: 'count',
  dur: 'duration',
  format: 'format',
  effort: 'effort',
  voice: 'voice',
  rigging: 'rigging',
  sound: 'sound',
  draft: 'draft',
  mesh: 'mesh',
  faces: 'faces',
  texture: 'texture',
  preset: 'preset',
  loop: 'loop',
  influence: 'prompt_influence',
};
/** A node's note, as an agent gave it: where a file comes from, what it's
    for. Shown under the node on the canvas and in get_canvas. */
const noteOf = (a) => (a.note?.trim() ? { note: a.note.trim() } : {});
// Image models that change an image they're given (not upscalers or cutouts).
const canEdit = (m) => m.images > 0 && !imageTool(m);
/** How early a model that draws transparency is tried for an image that
    asks for it: the default image model, then GPT Image 2.6 Flare. */
const clearRank = (m, kind) =>
  m.id === modelFor(kind).id ? 2 : m.id === TRANSPARENT_IMAGE ? 1 : 0;
/** The model for `kind` an agent asked for, or the default (for an image
    whose `prompt` asks for a transparent background, the default when it
    makes one, else GPT Image; for code in `format` Three.js or SVG, the model that makes it best,
    bestCodeFor); an unknown id is an error that lists the ones there are
    (that `fits`, if given). */
function modelAsked(kind, id, fits = () => true, prompt = '', format = null) {
  const on = providers();
  const ready = (m) => on[m.provider || 'higgsfield'];
  const list = () =>
    modelsFor(kind)
      .filter((m) => ready(m) && fits(m) && !m.retired)
      .map((x) => x.id)
      .join(', ');
  if (id == null) {
    const clear =
      kind === 'image' && asksTransparent(prompt)
        ? modelsFor(kind)
            .filter((x) => x.transparent)
            // The ones the app starts a transparent picture on first: the
            // default image model when it draws them (Nano Banana 3.0), else
            // GPT Image 2.6 Flare.
            .sort((x, y) => clearRank(y, kind) - clearRank(x, kind))
        : [];
    const best = kind === 'code' && bestCodeFor(format);
    const top = best ? modelsFor(kind).filter((x) => x.id === best.model) : [];
    const m = [...clear, ...top, modelFor(kind), ...modelsFor(kind)].find(
      (x) => ready(x) && !x.retired,
    );
    if (!m)
      throw new ToolError(
        `No ${kind} model can run yet: the person adds a provider’s API key first, in Fil’s Settings › API keys.`,
      );
    return m;
  }
  const m = modelsFor(kind).find((x) => x.id === id);
  if (!m)
    throw new ToolError(
      `“${id}” isn’t a ${kind} model. Use one of: ${list()}.`,
    );
  if (!ready(m))
    throw new ToolError(
      `${m.name} has no API key yet (Fil’s Settings › API keys). Use one of: ${list()}.`,
    );
  return m;
}
/** An agent's settings for a new node, with Three.js and SVG at the effort
    they're made best with when it didn't ask for one (bestCodeFor). */
const bestAsked = (asked, a) =>
  a.kind === 'code' && !a.model && a.effort == null && bestCodeFor(a.format)
    ? { ...asked, effort: bestEffort(a.format, null) }
    : asked;
/** Settings a model doesn't take, and what it uses instead, in words. */
function settingNotes(model, asked, used) {
  return Object.entries(asked)
    .filter(
      ([k, v]) =>
        k !== 'model' &&
        SETTING_NAMES[k] &&
        used[k] !== v &&
        String(used[k]) !== String(v),
    )
    .map(([k, v]) =>
      used[k] == null
        ? `${model.name} doesn’t take ${SETTING_NAMES[k]}, so ${v} was left out.`
        : `${model.name} doesn’t take ${SETTING_NAMES[k]} ${v}; it uses ${used[k]}.`,
    );
}

/* ---------- access ---------- */

async function workspacesOf(ctx) {
  const rows = take(
    await ctx.admin
      .from('memberships')
      .select('workspaces(id,name,kind)')
      .eq('user_id', ctx.user.id),
  );
  return rows
    .map((r) => r.workspaces)
    .filter(Boolean)
    .sort((a, b) =>
      a.kind === 'personal'
        ? -1
        : b.kind === 'personal'
          ? 1
          : a.name.localeCompare(b.name),
    );
}
async function pickWorkspace(ctx, id) {
  if (id != null && !uuid(id))
    throw new ToolError(
      'workspace_id must be a workspace id from get_account.',
    );
  const list = await workspacesOf(ctx);
  const w = id
    ? list.find((x) => x.id === id)
    : list.find((x) => x.kind === 'personal') || list[0];
  if (!w)
    throw new ToolError(
      id
        ? 'That workspace wasn’t found. get_account lists them.'
        : 'There’s no workspace yet. Open Fil once to set it up.',
    );
  return w;
}
/** A canvas by its id, with its link. */
async function openCanvas(ctx, id) {
  if (!uuid(id))
    throw new ToolError(
      'canvas_id must be a canvas id. list_canvases shows them.',
    );
  const row = take(
    await ctx.admin.from('canvases').select('*').eq('id', id).maybeSingle(),
  );
  if (!row)
    throw new ToolError('That canvas wasn’t found. list_canvases shows them.');
  // Deleted, it waits in the Trash, where the studio can restore it.
  if (inTrash(row))
    throw new ToolError(
      `“${row.name}” is in the Trash. Restore it in Fil (Library, then Trash) to use it again, or pick another canvas with list_canvases.`,
    );
  const { id: cid, workspace_id, name, created_at, project_id } = row;
  return {
    id: cid,
    workspace_id,
    name,
    created_at,
    project_id,
    url: canvasUrl(ctx.origin, cid),
  };
}

/* ---------- reading a canvas ---------- */

/** The canvas's library: its runs, their outputs and the files its nodes
    show (server/canvasRead.js). */
const libraryFor = (ctx, workspaceId, g) =>
  readLibrary(ctx.admin, workspaceId, g);
// Each long document is read as its file is now (server/docFiles.js
// readDocsOf).
const loadCanvas = (ctx, canvas) =>
  readCanvas(ctx.admin, canvas, { follow: true });
/** A node on the canvas by its id; with `lib`, also by the id of a file it
    shows or made, since agents see both. */
function nodeIn(g, id, lib = null) {
  if (!uuid(id))
    throw new ToolError(
      'That node id isn’t valid. get_canvas lists the nodes.',
    );
  const n = g.byId.get(id) || (lib && G.nodeOfAsset(g, lib, id));
  if (!n)
    throw new ToolError(
      `There’s no node ${id} on this canvas. get_canvas lists the nodes${lib ? '; add_file puts a library file on it' : ''}.`,
    );
  return n;
}
/** The page of graph `g` that `want` names: its id (get_canvas lists
    them), or its name. Not a website's page (add_page makes those). */
function pageNamed(g, want) {
  const w = String(want).trim();
  const p =
    g.pages.find((x) => x.id === w) ||
    g.pages.find((x) => x.name.toLowerCase() === w.toLowerCase());
  if (!p)
    throw new ToolError(
      `There’s no page “${clip(w, 80)}” on this canvas. Its pages: ${g.pages.map((x) => `“${x.name}”${x.id ? ` [${x.id}]` : ''}`).join(', ')}. A website’s pages aren’t the canvas’s: give a page from get_canvas, or make one with add_canvas_page.`,
    );
  return p;
}
/** Where new nodes go (src/backend/canvasPages.js): the page `want`
    names, else the page of the nodes they're wired to (`near`), else the
    home page. A link joins two nodes on one page, so `near` must all be on
    it. Returns that page; `g`, graph `all` with only what's on it, to place
    them clear of what's there; and `sheet`, the fields that put them on it. */
function landing(all, want, near = []) {
  const home = homePage(all.pages);
  const page =
    want != null
      ? pageNamed(all, want)
      : all.pages.find((p) => p.id === near[0]?.sheet) || home;
  const off = near.find((n) => n.sheet !== page.id);
  if (off) {
    const on = all.pages.find((p) => p.id === off.sheet)?.name || home.name;
    throw new ToolError(
      want != null
        ? `“${off.name}” is on the page “${on}”, not “${page.name}”, and a link joins two nodes on one page. Leave page out to add it on “${on}”, or move “${off.name}” first (update_node with page).`
        : `“${near[0].name}” and “${off.name}” are on different pages, and a link joins two nodes on one page. Name nodes on one page, or move one first (update_node with page).`,
    );
  }
  return {
    page,
    g: G.onPage(all, page.id),
    sheet: page.id && page.id !== home.id ? { sheet: page.id } : {},
  };
}
/** What was added to page graph `g` (landing's) put in `all` too, on
    `page`, for what's done with the canvas next. */
function rejoin(all, g, page) {
  for (const n of g.nodes)
    if (!all.byId.has(n.id))
      (all.nodes.push(n), all.byId.set(n.id, n), (n.sheet = page.id));
  const had = new Set(all.edges.map((e) => e.id));
  for (const e of g.edges) if (!had.has(e.id)) all.edges.push(e);
}
/** The canvas's items as saved, by id (none of what readCanvas reads onto
    them, such as a long document's text): what a page's copy and its
    delete go through, as the studio's do (WorkspaceCanvas.jsx copySheet,
    deleteSheet). */
async function savedItems(ctx, canvas) {
  const rows = await allItems(() =>
    ctx.admin
      .from('canvas_items')
      .select('id,content')
      .eq('canvas_id', canvas.id)
      .eq('deleted', false),
  );
  return new Map(rows.filter((r) => r.content).map((r) => [r.id, r.content]));
}
/** A canvas page's name an agent gives: trimmed, up to PAGE_NAME_MAX, and
    no other page's (`pages`, but `self`), since agents name pages by it. */
function pageNameFor(pages, name, self = undefined) {
  const v = String(name ?? '')
    .trim()
    .slice(0, PAGE_NAME_MAX);
  if (!v) throw new ToolError('A page’s name can’t be empty.');
  const twin = pages.find(
    (p) => p.id !== self && p.name.toLowerCase() === v.toLowerCase(),
  );
  if (twin)
    throw new ToolError(
      `There’s a page “${twin.name}”${twin.id ? ` [${twin.id}]` : ''} on this canvas already: give another name, or use that page.`,
    );
  return v;
}
// The items one add_canvas_page copies (Duplicate page in Fil, any number).
const PAGE_COPY_MAX = 600;
/** "2nd of 3 pages". */
const pageSpot = (pages, id) => {
  const n = pages.findIndex((p) => p.id === id) + 1;
  return `${n}${[, 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'} of ${pages.length} pages`;
};
/** The link that opens canvas `canvas` on its page `id` (the home page's,
    the canvas's own). */
const pageLink = (ctx, canvas, pages, id) =>
  !id || id === homePage(pages).id
    ? canvasUrl(ctx.origin, canvas.id)
    : canvasUrl(ctx.origin, canvas.id, { screen: 'node', node: id });
/** " on “Shots”", for an answer, on a canvas of more than one page. */
const onWords = (all, page) =>
  all.pages.length > 1 ? ` on “${page.name}”` : '';
/** Signed links to library files, for an hour. */
async function signed(ctx, assets) {
  const list = assets.filter(Boolean);
  if (!list.length) return new Map();
  // Storage signs at most 1000 paths a request.
  const data = [];
  for (let i = 0; i < list.length; i += 1000) {
    const r = await ctx.admin.storage.from('library').createSignedUrls(
      list.slice(i, i + 1000).map((a) => a.storage_path),
      3600,
    );
    data.push(...(r.data || list.slice(i, i + 1000).map(() => null)));
  }
  // A Drive's file has a link of its own, which hands it over by its name.
  return new Map(
    list.map((a, i) => [
      a.id,
      a.kind === 'file' ? driveUrl(ctx, a) : data[i]?.signedUrl || null,
    ]),
  );
}
/** Drive file `a`'s download link, good for a day as get_canvas's are
    (canvasGraph.js). */
const driveUrl = (ctx, a) =>
  driveLink(ctx.origin, a, Math.floor(Date.now() / 1000) + 24 * 3600);
/** Effects `list` in a line: each shown one's name and main setting
    (“Warmth +30, Vignette +40”). */
function effectsLine(list) {
  return list
    .filter((e) => !e.off)
    .map((e) => {
      const d = EFFECT_BY_ID[e.t];
      const p = d.params.find((q) => !q.colour);
      const v = e[p.k];
      return `${d.label} ${p.min < 0 && v > 0 ? '+' : ''}${v}${p.unit === 'px' ? ' px' : p.unit || ''}`;
    })
    .join(', ');
}
/** Small JPEG previews of images (and 3D models' thumbnails), so the agent
    sees what was made. Best effort. */
async function previews(ctx, assets, most = 4) {
  const out = [];
  for (const a of assets) {
    if (out.length >= most) break;
    const path =
      a.kind === 'image'
        ? rasterPath(a)
        : a.kind === '3d'
          ? a.storage_path + MODEL_THUMB
          : null;
    if (!path) continue;
    try {
      const bucket = ctx.admin.storage.from('library');
      let link = (
        await bucket.createSignedUrl(path, 120, {
          transform: { width: 768, height: 768, resize: 'contain' },
        })
      ).data?.signedUrl;
      let r =
        link && (await fetch(link, { signal: AbortSignal.timeout(8000) }));
      if (!r?.ok) {
        link = (await bucket.createSignedUrl(path, 120)).data?.signedUrl;
        r = link && (await fetch(link, { signal: AbortSignal.timeout(8000) }));
      }
      if (!r?.ok) continue;
      const jpg = await sharp(Buffer.from(await r.arrayBuffer()))
        .resize(768, 768, { fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 72 })
        .toBuffer();
      out.push({ data: jpg.toString('base64'), mimeType: 'image/jpeg' });
    } catch {
      /* a result without a preview still has its link */
    }
  }
  return out;
}
/** The text of a Markdown result (a skill), to hand back whole. */
async function textOf(ctx, asset, max = 12000) {
  try {
    const file = take(
      await ctx.admin.storage.from('library').download(asset.storage_path),
    );
    const text = await file.text();
    return text.length > max ? text.slice(0, max) + '\n…' : text;
  } catch {
    return null;
  }
}

/** Library query `q` narrowed to what search_library's `query` says: every
    word somewhere in a file's name or prompt, in any order, dots and
    all; with `exact`, the whole name, any case. */
function libraryMatch(q, query, exact) {
  const text = String(query || '').trim();
  if (!text) return q;
  // Written literally: % and _ are wildcards in a pattern.
  const literal = (s) => s.replace(/[\\%_]/g, '\\$&');
  if (exact) return q.ilike('name', literal(text));
  // Quoted, as PostgREST reads a value with commas, dots or brackets in it;
  // its * means any characters, so it can't be asked for.
  const quoted = (s) =>
    `"*${literal(s).replace(/\*/g, '').replace(/["\\]/g, '\\$&')}*"`;
  for (const word of text.split(/\s+/).slice(0, 12))
    q = q.or(`name.ilike.${quoted(word)},prompt.ilike.${quoted(word)}`);
  return q;
}

/* ---------- writing to a canvas ---------- */

// What counts as a node when a page is copied or deleted: not links,
// sections or other items.
const NODE_TYPES = [
  'note',
  'doc',
  'asset',
  'image',
  'video',
  '3d',
  'code',
  'audio',
  'movie',
  'draw',
  'drive',
];

function fits(content) {
  if (bytes(JSON.stringify(content)) >= 16000)
    throw new ToolError(
      'That’s more than one node holds (16 KB). Shorten the text, or split it into documents.',
    );
}
// A prompt's text, in add_nodes and update_node (add_prompt takes 6,000).
const PROMPT_TEXT_MAX = 9000;
/** Document content `c`'s fields for `text` an agent writes
    (src/backend/longDocs.js): in its node up to TEXT_BYTES, else saved as
    its file first (server/docFiles.js), a file like any other, up to
    DOC_BYTES. A new document (`c` null) is described by `about`
    ({ name, mime }). */
async function docTextOf(ctx, canvas, c, text, about = null) {
  const size = bytes(text);
  if (size > DOC_BYTES)
    throw new ToolError(
      `Agents write documents up to ${sizeWords(DOC_BYTES)}; this would be ${sizeWords(size)}. A larger one can be added as a file in Fil.`,
    );
  const doc = { ...(c || about), text };
  try {
    return await docTextFields(ctx.admin, ctx.admin, {
      workspaceId: canvas.workspace_id,
      user: ctx.user,
      c,
      name: doc.name,
      kind: docFileKind(doc),
      text,
    });
  } catch (e) {
    if (e.status) throw new ToolError(e.message);
    throw e;
  }
}
/** Document content `c`'s fields for `text` (docTextOf); a table's
    layout made to fit what it's become (rewrittenTable). */
async function tableTextOf(ctx, canvas, c, text) {
  if (!isTableDoc(c)) return docTextOf(ctx, canvas, c, text);
  const t = rewrittenTable(c, text);
  return { ...(await docTextOf(ctx, canvas, c, t.text)), ...t.fields };
}
/** Adds items as the canvas does when it creates them: they show live in
    every Fil tab with it open. */
async function addItems(ctx, canvas, items) {
  // Each on the page of what it's wired to, else the home page
  // (src/backend/canvasPages.js).
  const wired = [
    ...new Set(
      items.flatMap((i) =>
        i.content?.type === 'edge' ? [i.content.from, i.content.to] : [],
      ),
    ),
  ].filter((x) => !items.some((i) => i.id === x));
  if (wired.length) {
    const rows =
      take(
        await ctx.admin
          .from('canvas_items')
          .select('id,content')
          .eq('canvas_id', canvas.id)
          .eq('deleted', false)
          .in('id', wired),
      ) || [];
    const there = new Map(rows.map((r) => [r.id, r.content?.sheet || null]));
    const pages = pagesForNew(items, (x) => there.get(x));
    for (const i of items)
      if (pages.get(i.id) && i.content.type !== 'edge' && !i.content.sheet)
        i.content.sheet = pages.get(i.id);
  }
  items.forEach((i) => fits(i.content));
  // Made by an agent for this person (itemAuthors.js).
  take(
    await withAuthor((named) =>
      ctx.admin.from('canvas_items').insert(
        items.map((i) => ({
          id: i.id,
          canvas_id: canvas.id,
          workspace_id: canvas.workspace_id,
          content: i.content,
          ...madeFor(ctx.user.id, named),
        })),
      ),
    ),
  );
  // What a chat's turn made, for its Undo (server/turnUndo.js).
  for (const i of items)
    ctx.wrote?.({
      canvas: canvas.id,
      id: i.id,
      content: i.content,
      made: true,
    });
}
/** Changes one item on the newest version of it, as the canvas's save
    does: `patch` is fields to merge or a function of the content. */
async function patchItem(ctx, canvas, id, patch, { remove = false } = {}) {
  for (let i = 0; i < 4; i++) {
    const row = take(
      await ctx.admin
        .from('canvas_items')
        .select('id,content,version,deleted')
        .eq('id', id)
        .eq('canvas_id', canvas.id)
        .maybeSingle(),
    );
    if (!row || row.deleted)
      throw new ToolError('That node isn’t on this canvas any more.');
    const content =
      typeof patch === 'function'
        ? await patch(row.content)
        : { ...row.content, ...patch };
    fits(content);
    const done = take(
      await withAuthor((named) =>
        ctx.admin
          .from('canvas_items')
          .update({
            content,
            version: row.version + 1,
            deleted: remove,
            updated_at: new Date().toISOString(),
            ...editedFor(ctx.user.id, named),
          })
          .eq('id', id)
          .eq('version', row.version)
          .eq('deleted', false)
          .select('id,content,version'),
      ),
    );
    if (done.length) {
      // What a chat's turn changed, and how it was before (turnUndo.js).
      ctx.wrote?.({
        canvas: canvas.id,
        id,
        before: row.content,
        content: done[0].content,
        deleted: remove,
      });
      return done[0];
    }
  }
  throw new ToolError('That node keeps changing on the canvas. Try again.');
}
/** Links `sources` into `to`, skipping ones the canvas wouldn't allow;
    returns the link items and why any were skipped. */
function linksInto(g, lib, sources, to) {
  const items = [],
    skipped = [];
  for (const from of sources) {
    const assetKind =
      from.kind === 'asset' ? lib.assets.get(from.c.assetId)?.kind : null;
    if (g.edges.some((e) => e.from === from.id && e.to === to.id)) continue;
    if (!G.canFeed(from, to, assetKind)) {
      skipped.push(`“${from.name}” can’t feed “${to.name}”.`);
      continue;
    }
    if (G.reaches(g, to.id, from.id)) {
      skipped.push(
        `Linking “${from.name}” into “${to.name}” would make a loop.`,
      );
      continue;
    }
    const e = {
      id: crypto.randomUUID(),
      content: { type: 'edge', from: from.id, to: to.id },
    };
    items.push(e);
    g.edges.push({ id: e.id, from: from.id, to: to.id });
  }
  return { items, skipped };
}
/** Puts `n` into the graph as if loaded, so later steps see it. */
function adopt(g, id, content) {
  const kind = G.kindOf(content);
  const n = {
    id,
    kind,
    c: content,
    version: 1,
    name: content.name || G.KLABEL[kind],
    x: content.x ?? 0,
    y: content.y ?? 0,
    w: content.w ?? G.NODE_W[kind],
  };
  g.nodes.push(n);
  g.byId.set(id, n);
  return n;
}

/* ---------- video edits (src/backend/video) ---------- */

/** What node `n` adds to a video edit: its video, picture or sound (a
    file node's, a generation node's picked result, a video edit's
    export), a Code node's page as an HTML scene (as long as `durs` says
    its page plays), or a prompt's words. */
function videoItem(n, lib, durs) {
  const f = n.kind === 'text' ? null : G.infoOf(n, lib).file;
  // (`raw`: a recording's take, which its clip plays with its clean sound on it.)
  return mediaItem(n, f, {
    dur: f && durs?.get(f.id),
    raw: n.c?.rec?.raw && lib?.assets?.get(n.c.rec.raw),
  });
}
/** How long the HTML scenes among nodes `list` and library files `files`
    play (each page's fil:duration), by file. */
async function sceneDurs(ctx, lib, list, files = []) {
  const out = new Map();
  const shown = list
    .filter((n) => n && (isSceneNode(n) || n.kind === 'asset'))
    .map((n) => G.infoOf(n, lib).file);
  await Promise.all(
    [...shown, ...files].map(async (f) => {
      if (!f || !isPageFile(f) || out.has(f.id)) return;
      try {
        out.set(f.id, sceneDuration(await fileText(ctx, f)));
      } catch {
        // Its usual five seconds.
      }
    }),
  );
  return out;
}
/** A video edit node on the canvas. */
/** A copy of video edit `n` beside it, named for `shape`, as duplicating it on
    the canvas makes one: its captions read from its original's until it has
    them, but no export or thread of the original's. */
async function copyOfMovie(ctx, canvas, g, n, shape) {
  const row = take(
    await ctx.admin
      .from('canvas_items')
      .select('content')
      .eq('id', n.id)
      .eq('canvas_id', canvas.id)
      .maybeSingle(),
  );
  if (!row?.content)
    throw new ToolError('That node isn’t on this canvas any more.');
  const {
    chat: _chat,
    filling: _filling,
    fillError: _error,
    agentChat: _agent,
    agentRuns: _runs,
    agentMade: _made,
    out: _out,
    render: _render,
    layers: _layers,
    layersDone: _done,
    camFix: _fix,
    ...c
  } = row.content;
  const r = G.rectOf(n);
  const [x, y] = G.freeSpot(g, r.x + r.w + G.LINK_GAP, r.y, r.w, r.h, {
    right: true,
  });
  const id = crypto.randomUUID();
  const content = {
    ...copiedContent(c, n.id),
    name: clip(copyName(n.name, shape), 60),
    x,
    y,
    z: G.maxZ(g) + 1,
    via: ctx.client,
  };
  const made = adopt(g, id, content);
  await addItems(ctx, canvas, [{ id, content }]);
  return made;
}
function movieIn(g, id, lib) {
  const n = nodeIn(g, id, lib);
  if (n.kind !== 'movie')
    throw new ToolError(
      `“${n.name}” isn’t a video edit. make_video makes one from nodes; get_canvas lists them.`,
    );
  return n;
}
/** Library files named in video commands (`file`, `files`), by id, as
    add_file allows them: the canvas's workspace's, not archived. */
async function videoFiles(ctx, canvas, lib, commands) {
  const ids = [
    ...new Set(
      (commands || [])
        .flatMap((c) => [c.file, ...(c.files || [])])
        .filter(uuid),
    ),
  ];
  const out = new Map();
  const want = ids.filter((id) => {
    const a = lib.assets.get(id);
    if (a) out.set(id, a);
    return !a;
  });
  if (want.length) {
    const rows = take(
      await ctx.admin
        .from('assets')
        .select(ASSET_COLUMNS)
        .in('id', want)
        .eq('workspace_id', canvas.workspace_id),
    );
    await withLengths(ctx.admin, rows);
    for (const r of rows) if (!r.archived) out.set(r.id, r);
  }
  return out;
}
/** Waits up to `wait` seconds for the export asked for at `asked` to
    finish on video edit `id`: its content once it has (or failed), else
    null. */
/* export_video on a Lottie or Rive animation's node or a page's (not a
   video edit): a video of it, as Export video in its full view makes one
   (src/backend/MotionExport.jsx): asked for on the node (`motionAsk`), made
   by a Fil tab with the canvas open (motionQueue.js), landing beside the
   node (`motionMade`). */
const motionKindOf = (f) =>
  !f || f.archived
    ? null
    : f.mime_type === RIVE_MIME
      ? 'rive'
      : f.mime_type === LOTTIE_MIME || f.mime_type === DOTLOTTIE_MIME
        ? 'lottie'
        : pagePictured(f)
          ? 'page'
          : null;
/** What a video asked for is, in words. */
export function motionAskWords(kind, o) {
  const gif = o.format === 'gif';
  const res = `${gif ? 'a GIF, ' : ''}${{ 360: '360p', 480: '480p', 720: '720p', 1080: '1080p', 1440: '1440p', 2160: '4K' }[o.short] || `${o.short}p`}`;
  if (kind !== 'page')
    return `${res}, ${o.shape === 'own' ? 'its own shape' : o.shape}, ${o.fps} fps, ${o.back === 'clear' ? (gif ? 'see-through' : 'see-through (WebM)') : `on ${o.back}`}`;
  const frame = {
    none: 'no frame',
    browser: 'in a browser',
    laptop: 'on a laptop',
    phone: 'on a phone',
    tablet: 'on a tablet',
    'tablet-land': 'on a tablet on its side',
    both: 'in a browser and on a phone',
    'laptop-phone': 'on a laptop and a phone',
  }[o.device];
  const fins = Object.values(o.fins || {}).length
    ? ` (${Object.entries(o.fins)
        .map(([f, k]) => FINISHES[f]?.[k]?.[0] || k)
        .join(', ')})`
    : '';
  const back =
    o.back === 'media'
      ? ` on your ${o.media?.kind === 'video' ? 'video' : 'picture'}`
      : o.back === 'window'
        ? ' on the page itself, blurred'
        : o.back !== 'none'
          ? ` on ${presetOf(o.back)?.name || o.back}`
          : '';
  const tour = o.tour?.length
    ? `, then ${o.tour.map((p) => `“${p.name}”`).join(', then ')}${o.cursor ? ', clicking the link to each' : ''}`
    : '';
  const glass =
    o.glass && (o.device === 'browser' || o.device === 'both')
      ? ' (Liquid Glass)'
      : '';
  const pace =
    o.seconds > 0
      ? `${o.seconds} seconds long, its scroll speed found to fit`
      : `scrolled at ${o.speed} px a second`;
  return `${res} ${o.shape}, ${o.fps} fps, ${frame}${glass}${fins}${back}${o.blur > 0 ? ' (blurred)' : ''}, ${pace}${o.sections ? `, stopping ${o.pause} s at each section` : ''}${o.zoom ? ', pushing in on headings and cards' : ''}${o.cursor ? `, with a pointer${o.clicks ? ' that clicks' : ''}` : ''}${tour}${o.loop ? ', going round' : ''}`;
}
async function motionVideoAsk(ctx, canvas, g, lib, n, a) {
  const f = G.infoOf(n, lib).file;
  const kind = motionKindOf(f);
  if (!kind)
    throw new ToolError(
      `“${n.name}” isn’t a video edit, a Lottie or Rive animation, or a page, so there’s nothing to make into a video. make_video makes a video edit from nodes.`,
    );
  if (a.format === 'webm' && kind === 'page')
    throw new ToolError('A page is made into an MP4 or a GIF.');
  // A page's tour: more pages of its site, by node, each by its address.
  const extra = {};
  if (a.tour != null) {
    if (kind !== 'page')
      throw new ToolError(
        'tour is for a page: more pages of its site to visit after it.',
      );
    if (!Array.isArray(a.tour) || a.tour.length > TOUR_MOST)
      throw new ToolError(
        `tour is a list of up to ${TOUR_MOST} more page nodes of its site.`,
      );
    const site = siteOf(g, lib, n).pages;
    extra.slug = siteSlug(site, n);
    extra.tour = [];
    for (const id of a.tour) {
      const p = nodeIn(g, id, lib);
      if (p.id === n.id) continue;
      if (!site.includes(p))
        throw new ToolError(
          `“${p.name}” isn’t a page of “${n.name}”’s site (the pages its design system feeds).`,
        );
      const pf = G.infoOf(p, lib).file;
      if (motionKindOf(pf) !== 'page')
        throw new ToolError(`“${p.name}” has no page made yet.`);
      extra.tour.push({ file: pf.id, name: p.name, slug: siteSlug(site, p) });
    }
  }
  // A page's background can be a picture or video node on the canvas.
  let media = null;
  if (a.background_node != null) {
    if (kind !== 'page')
      throw new ToolError('background_node is for a page’s video.');
    const bf = G.infoOf(nodeIn(g, a.background_node, lib), lib).file;
    const bk = bf?.mime_type?.startsWith('video/')
      ? 'video'
      : bf?.mime_type?.startsWith('image/') && !/svg/.test(bf.mime_type)
        ? 'image'
        : null;
    if (!bk)
      throw new ToolError(
        `background_node ${a.background_node} isn’t a picture or video node on this canvas.`,
      );
    media = { file: bf.id, kind: bk };
  }
  const got = motionAsk(kind, {
    ...a,
    ...extra,
    ...(media ? { media } : {}),
    ...(a.format === 'webm' && kind !== 'page' && a.background == null
      ? { background: 'clear' }
      : {}),
  });
  if (got.error) throw new ToolError(got.error);
  const how = motionAskWords(kind, got.ok);
  const asked = new Date().toISOString();
  await patchItem(ctx, canvas, n.id, (c) => ({
    ...c,
    motionAsk: {
      ...got.ok,
      kind,
      file: f.id,
      at: asked,
      by: ctx.client || 'agent',
    },
  }));
  await noted(ctx, canvas, g, `Asked for a video of “${n.name}” (${how})`, {
    tool: 'export_video',
  });
  const until = Date.now() + Math.min(a.wait || 0, WAIT_MAX) * 1000;
  for (;;) {
    const row = take(
      await ctx.admin
        .from('canvas_items')
        .select('content')
        .eq('id', n.id)
        .eq('canvas_id', canvas.id)
        .maybeSingle(),
    );
    const c = row?.content || {};
    if (c.motionMade?.at === asked) {
      const { g: g2, lib: lib2 } = await loadCanvas(ctx, canvas);
      const file = lib2.assets.get(c.motionMade.asset);
      const urls = file ? await signed(ctx, [file]) : new Map();
      const landed = c.motionMade.node && g2.byId.get(c.motionMade.node);
      return toolResult(
        [
          `Made “${n.name}” into a video (${how}): ${landed ? G.nodeLine(g2, lib2, landed, { urls }) : `“${file?.name || 'the video'}”`}, on the canvas beside it.${urls.get(c.motionMade.asset) ? `\nVideo: ${urls.get(c.motionMade.asset)}` : ''}`,
          canvas.url,
        ].join('\n'),
        {
          node_id: n.id,
          kind,
          video: c.motionMade.asset,
          video_node: c.motionMade.node || null,
        },
      );
    }
    if (c.motionAsk?.at === asked && c.motionAsk.error)
      return toolResult(
        `The video of “${n.name}” failed: ${c.motionAsk.error}`,
        { node_id: n.id, kind, error: c.motionAsk.error },
      );
    if (c.motionAsk?.at !== asked || Date.now() + 2000 > until) break;
    await sleep(2000);
  }
  return toolResult(
    [
      `A video of “${n.name}” (${how}) is asked for: it’s made in the user’s Fil studio, in the browser, wherever this canvas is open (at once if it is open now; otherwise when they next open it, so tell them). ${kind === 'page' ? 'A page takes a few times its length to record.' : 'An animation takes seconds.'}`,
      'When it’s done the video is a file node beside it and in the library: export_video again on it with wait, or get_canvas, shows it.',
      canvas.url,
    ].join('\n'),
    { node_id: n.id, queued: true, kind, ...got.ok },
  );
}
// An MP4's or a WebM's frames a second, when asked (export_video's fps).
const VIDEO_FPS = [24, 25, 30, 60];
/** Where an export to Downloads was saved (`saved`, from the Fil that made
    it: src/backend/video/renderQueue.js), said. */
function savedLine(name, what, saved) {
  const size =
    saved.bytes >= 1e9
      ? `${(saved.bytes / 1e9).toFixed(2)} GB`
      : `${Math.max(1, Math.round((saved.bytes || 0) / 1e6))} MB`;
  const at = saved.path
    ? `saved as ${saved.path}`
    : `saved as “${saved.name}” in the Downloads folder`;
  const on =
    'by a browser tab of Fil (its own Downloads folder, as any download)';
  return `Exported “${name}” as ${what === 'MP4' ? 'an MP4' : `a ${what}`} ${saved.size ? `at ${saved.size}` : ''}${saved.fps ? `, ${saved.fps} fps` : ''}, ${size}: ${at}, ${on}.`.replace(
    / {2,}/g,
    ' ',
  );
}
async function rendered(ctx, canvas, id, asked, wait) {
  const until = Date.now() + Math.min(wait, WAIT_MAX) * 1000;
  for (;;) {
    const row = take(
      await ctx.admin
        .from('canvas_items')
        .select('content')
        .eq('id', id)
        .eq('canvas_id', canvas.id)
        .maybeSingle(),
    );
    const r = row?.content?.render;
    if (!r || r.at !== asked || r.error || r.made) return row?.content || null;
    if (Date.now() + 2000 > until) return null;
    await sleep(2000);
  }
}
/* The 3D agent asked for over MCP (edit_model): the scene can only be changed
   in a browser, so the ask goes on the node for an open Fil tab to take up
   (src/backend/model3d/agentRuns.js, WorkspaceCanvas.jsx). */
// Its Claude, the seconds a tab has to take it up before edit_model says no
// tab has this canvas open, the most a run may be allowed, and how long the
// same words count as the same ask.
const AGENT_REPLY_MODEL = 'claude-sonnet-5-6';
const PICKUP_WAIT = 6;
const RUN_MOST = 300;
const AGAIN_AFTER = 15 * 60 * 1000;
/** This person's run `id` on node `node`, read until `done` says so or
    `wait` seconds pass: as it is by then, or null if it's gone. */
async function agentRunWait(
  ctx,
  canvas,
  node,
  id,
  wait,
  done = (r) => !runGoing(r),
) {
  const until = Date.now() + Math.min(wait, WAIT_MAX) * 1000;
  for (;;) {
    const row = take(
      await ctx.admin
        .from('canvas_items')
        .select('content')
        .eq('id', node)
        .eq('canvas_id', canvas.id)
        .maybeSingle(),
    );
    const r = runOn(row?.content, ctx.user.id);
    if (!r || r.id !== id || done(r) || Date.now() + 1500 > until)
      return r?.id === id ? r : null;
    await sleep(1500);
  }
}
/** Where a run is, in plain words: nothing started with no tab, working,
    its tab gone, or what it came to. Never just "waiting". */
function agentRunLines(canvas, name, r) {
  const going = runGoing(r);
  if (going && runExpired(r))
    return [
      `Nothing more will happen: no Fil tab took up the 3D agent’s edit of “${name}” within an hour, so it stopped waiting. Nothing was charged for what didn’t run. Ask again once the canvas is open: ${canvas.url}`,
    ];
  if (going && claimLive(r))
    return [
      `A Fil tab is on the 3D agent’s edit of “${name}”${r.stop ? ', and it’s stopping' : ''}. check_node with wait follows it; it may take a few minutes.`,
    ];
  if (going && r.claim)
    return [
      `The Fil tab working on the 3D agent’s edit of “${name}” has closed. Nothing written is lost, and it carries on within its price when this canvas is next open in a Fil tab (tell the user): ${canvas.url}`,
    ];
  if (going)
    return [
      `Nothing has started: no Fil tab has this canvas open. The 3D agent’s edit of “${name}” runs in a browser (a server can’t change a 3D scene). Nothing is charged until it does. Tell the user to open it, and it starts by itself, for the next hour: ${canvas.url}`,
    ];
  // (A reply's hold settles a moment later, down to what it used.)
  const spent = `It used up to ${money(r.spent ?? 0)} of the ${money(r.most ?? 0)} allowed.`;
  if (r.state === 'failed')
    return [
      `The 3D agent’s edit of “${name}” didn’t finish: ${r.error || 'it couldn’t finish'}.`.replace(
        /\.\.$/,
        '.',
      ),
      spent,
    ];
  const lines = [
    r.state === 'stopped'
      ? `The 3D agent’s edit of “${name}” was stopped.`
      : `The 3D agent finished editing “${name}”: ${r.count ? `${plural(r.count, 'change')}, saved as a new version on the node` : 'no changes'}.`,
  ];
  if (r.said) lines.push(`It said: ${r.said}`);
  const why = runEnding(r);
  if (why && r.state !== 'stopped') lines.push(why);
  if (r.offers?.length)
    lines.push(
      'It also proposes a paid Tripo or Meshy run, which waits for the user’s yes in the 3D editor’s Agent tab. Tell them.',
    );
  lines.push(spent);
  return lines;
}
/** edit_model's answer for run `r`. */
async function agentRunAnswer(ctx, canvas, n, r, { already = false } = {}) {
  if (!r)
    throw new ToolError(
      'That edit was replaced by another of yours. check_node shows the node as it is.',
    );
  const { g, lib } = await loadCanvas(ctx, canvas);
  const now = g.byId.get(n.id) || n;
  const file = !runGoing(r) && r.count ? G.infoOf(now, lib).file : null;
  const urls = file ? await signed(ctx, [file]) : new Map();
  return toolResult(
    [
      ...(already
        ? [
            'That was asked already, so it wasn’t made twice (again: true asks for the same words anew).',
          ]
        : []),
      ...agentRunLines(canvas, n.name, r),
      ...(file ? [G.nodeLine(g, lib, now, { urls })] : []),
      canvas.url,
    ].join('\n'),
    {
      node_id: n.id,
      state: r.state,
      tab: runGoing(r)
        ? claimLive(r)
          ? 'working'
          : r.claim
            ? 'closed'
            : 'none'
        : null,
      most: r.most ?? null,
      spent: r.spent ?? null,
      changes: r.count ?? null,
      file: file ? { id: file.id, url: urls.get(file.id) || null } : null,
      waiting_for_you: r.offers?.length || 0,
      canvas_url: canvas.url,
    },
    file ? await previews(ctx, [file]).catch(() => []) : [],
  );
}
/** Video edit node `n`'s edit as readCanvas read it (with its clips, when
    they're in a file of their own). */
function editOf(n) {
  const edit = unpackEdit(n.c.timeline);
  if (edit) return edit;
  if (clipsFileOf(n.c.timeline))
    throw new ToolError(
      'This video edit’s clips couldn’t be read. Try again in a moment.',
    );
  return newEdit();
}
/* An agent's undo of its own video changes (edit_video's undo): before each
   change the edit as its node kept it goes in a file (videoEdits.js
   keepUndo), the node naming the last UNDO_MOST (`undo`: { at, by, ops,
   file, now }, `now` what that change left). Undo puts the newest back,
   only when it's that person's and nothing has changed the edit since: one
   changed in Fil meanwhile is undone there (⌘Z), never over someone's work. */
const UNDO_MOST = 3;
// (By what's in it, whatever order the database gives its keys back in.)
const sigOf = (timeline) => editSig(timeline);
async function undoKept(ctx, canvas, c, now, commands) {
  try {
    const file = await keepUndo(
      ctx.admin,
      canvas.workspace_id,
      c.timeline ?? null,
    );
    // (`who`: the agent, for the video editor's Undo.)
    const entry = {
      at: new Date().toISOString(),
      by: ctx.user.id,
      ...(ctx.client ? { who: String(ctx.client).slice(0, 40) } : {}),
      ops: commands.map((x) => String(x?.op || '')).slice(0, 12),
      file,
      now: sigOf(now),
    };
    return [entry, ...(Array.isArray(c.undo) ? c.undo : [])].slice(
      0,
      UNDO_MOST,
    );
  } catch (e) {
    // (Not kept: the change still goes in, with no undo for it.)
    console.warn('Video edit: undo not kept', e?.message);
    return Array.isArray(c.undo)
      ? c.undo.filter((u) => u?.now === sigOf(c.timeline))
      : undefined;
  }
}
async function undoVideo(ctx, canvas, g, lib, n) {
  let said = '';
  const row = await patchItem(ctx, canvas, n.id, async (c) => {
    const list = Array.isArray(c.undo) ? c.undo : [];
    const last = list[0];
    if (!last)
      throw new ToolError(
        'There’s nothing to undo: no edit_video change is kept for this video edit (its last three are, till it’s changed in Fil).',
      );
    if (last.by !== ctx.user.id)
      throw new ToolError(
        'The last change kept here is someone else’s: undo it in Fil’s video editor instead.',
      );
    if (sigOf(c.timeline) !== last.now)
      throw new ToolError(
        'It’s been changed since that edit_video (in Fil, or by someone else), so it isn’t put back from here, over that: ⌘Z in Fil’s video editor undoes it there.',
      );
    const was = await readUndo(ctx.admin, canvas.workspace_id, last.file);
    if (was === undefined)
      throw new ToolError('How it was can’t be read any more.');
    if (
      was &&
      clipsFileOf(was) &&
      (await withClipsOf(ctx.admin, canvas.workspace_id, was)).missing
    )
      throw new ToolError('Its clips as they were can’t be read any more.');
    said = `Put back as it was before your edit_video of ${last.at} (${last.ops.join(', ')}).${list.length > 1 ? ` ${list.length - 1} more of yours ${list.length === 2 ? 'is' : 'are'} kept: undo again to put ${list.length === 2 ? 'that' : 'those'} back too.` : ''}`;
    const { undo: _undo, timeline: _t, ...rest } = c;
    return {
      ...rest,
      ...(was ? { timeline: was } : {}),
      ...(list.length > 1 ? { undo: list.slice(1) } : {}),
    };
  });
  const tl = row.content?.timeline
    ? (await withClipsOf(ctx.admin, canvas.workspace_id, row.content.timeline))
        .timeline
    : null;
  n.c = { ...row.content, ...(tl ? { timeline: tl } : {}) };
  await noted(ctx, canvas, g, `Undid a change to video edit “${n.name}”`, {
    tool: 'edit_video',
  });
  return videoAnswer(ctx, canvas, g, lib, n, [said, '']);
}

/** A video edit as an agent reads it: its line on the canvas (with its
    export's link), then its settings, clips and captions (`captions`:
    'list' each one, 'srt' or 'vtt' as that file). */
/** Where the sound of edit `edit`'s heard files is quiet, as Fil's editor
    measured it (videoEdits.js readQuiet): asset → record, null for a file
    with no sound; files not measured yet left out. */
async function quietOf(ctx, canvas, edit) {
  // (And the Studio Sound each take is heard from: the sound check's,
  // soundCheck.js.)
  const clean = edit.clips
    .filter((c) => c.clean?.id && !c.clean.off && !c.mute)
    .map((c) => c.clean.id);
  return readQuiet(ctx.admin, canvas.workspace_id, [
    ...soundsOf(edit).map((x) => x.asset),
    ...clean,
  ]);
}
/** What the sound check measured in video edit content `c`'s last export
    (`soundCheck`, renderQueue.js: where it came out silent under a take
    that should be heard), in lines; none before one's been checked. */
function exportSoundLines(c) {
  const sc = c?.soundCheck;
  if (!sc?.at) return [];
  const when = `its export asked for ${since(sc.at)}`;
  const trouble = troubleSaid(sc, 8);
  if (trouble)
    return [
      `The sound check of ${when} failed. ${trouble}. Don’t post it: check_takes and get_video (clean_sounds) say which clips’ sound is missing or not their Studio Sound; export_video again once they’re heard.`,
    ];
  if (!sc.checked)
    return [
      `The sound of ${when} couldn’t be measured: listen to it before posting it.`,
    ];
  return [
    `The sound of ${when} was checked: nothing silent under its takes or sounds${sc.matched ? `, and each clip heard as the edit has it, Studio Sound where it’s on (${sc.matched} ${sc.matched === 1 ? 'stretch' : 'stretches'} compared)` : ''}.`,
  ];
}
/** Whether video edit content `c`'s last export (asked at `at`) failed its
    sound check: the trouble said, else ''. */
function exportTrouble(c, at) {
  const sc = c?.soundCheck;
  return sc?.at && (!at || sc.at === at) ? troubleSaid(sc, 4) : '';
}
// The node's `soundCheck` (renderQueue.js) as videoAnswer's JSON has it.
const soundCheckOut = (sc) => ({
  at: sc.at,
  checked: !!sc.checked,
  passed: !!sc.checked && !troubleSaid(sc),
  silent_under_camera_takes: (sc.silent || []).map(
    ({ from, to, clip, name }) => ({ from, to, clip, name }),
  ),
  silent_under_sounds: (sc.hushed || []).map(({ from, to, clip, name }) => ({
    from,
    to,
    clip,
    name,
  })),
  not_as_edited: (sc.unlike || []).map(
    ({ clip, name, studio, from, to, verdict, match }) => ({
      clip,
      name,
      studio_sound: !!studio,
      from,
      to,
      why:
        verdict === 'missing'
          ? 'left out'
          : studio
            ? 'not its Studio Sound'
            : 'not as the edit plays it',
      match,
    }),
  ),
  compared: sc.matched || 0,
});
/** The sound check before video edit `edit` is exported (soundCheck.js), by
    its files' sound as Fil's editor measured it: lines for export_video,
    none when there's nothing to look at. */
async function soundPrecheck(ctx, canvas, edit, sound = true) {
  const heard = sound ? await quietOf(ctx, canvas, edit).catch(() => ({})) : {};
  const found = sound
    ? soundFindings(edit, {
        quiet: (id) => (Object.hasOwn(heard, id) ? heard[id] : undefined),
      }).findings
    : [];
  const all = [...found, ...cameraFindings(edit)].sort((p, q) => p.t - q.t);
  if (!all.length) return [];
  const stops = all.filter((f) => f.stop).length;
  return [
    `Checked before it’s made: ${all.length} to look at${stops ? `, ${stops} of which ${stops === 1 ? 'stops' : 'stop'} the export (it fails, naming the take)` : ''}:`,
    ...all
      .slice(0, 12)
      .map((f) => `- ${playClock(f.t)} · clip ${f.clip}: ${f.text}`),
    ...(all.length > 12
      ? [`…and ${all.length - 12} more: check_takes lists them all.`]
      : []),
  ];
}
async function videoAnswer(
  ctx,
  canvas,
  g,
  lib,
  n,
  lead = [],
  { captions, only, cleanSounds } = {},
) {
  const edit = editOf(n);
  // How its cameras stand.
  // (Not being able to read them doesn't stop the rest being read.)
  const cams =
    !only && edit.clips.some((c) => c.rec === 'cam' && c.asset && !c.lifted)
      ? await cameraState(ctx.admin, canvas.workspace_id, edit, {
          eyes: !!providers().nvidia,
        }).catch((e) => {
          console.error('Cameras: couldn’t read their state', n.id, e?.message);
          return null;
        })
      : null;
  const sounds = cleanSounds ? await cleanSoundsOf(ctx, canvas, edit) : [];
  const info = G.infoOf(n, lib);
  const urls = await signed(ctx, info.file ? [info.file] : []);
  const names = (c) =>
    (c.node && g.byId.get(c.node)?.name) ||
    lib.assets.get(c.asset)?.name ||
    c.name;
  const file = capOf(edit)?.file;
  const track = file
    ? await readTrack(ctx.admin, canvas.workspace_id, n.id, file)
    : null;
  const cues = track ? cuesOf(edit, track) : [];
  // (`only`, edit_video's brief: the scenes among the clips changed.)
  const scenes = await sceneLines(
    ctx,
    lib,
    only
      ? {
          ...edit,
          clips: edit.clips.filter((c) => only.changed.includes(c.id)),
        }
      : edit,
    names,
  );
  const text = [
    ...lead,
    G.nodeLine(g, lib, n, { urls }),
    editText(edit, {
      name: names,
      track,
      cues: captions === 'list',
      only,
      ...(cams ? { camera: cameraFacts(cams, n.c.camFix) } : {}),
    }),
    ...(cams ? cameraLines(cams, n.c.camFix, Date.now()) : []),
    ...(only ? [] : exportSoundLines(n.c)),
    ...scenes,
    info.file && 'The link lasts an hour.',
    ...(cleanSounds
      ? sounds.length
        ? [
            'Studio Sound files (the links last an hour):',
            ...sounds.map((x) =>
              `- ${x.clips.length === 1 ? 'clip' : 'clips'} ${x.clips.join(', ')}: “${x.name}” [${x.asset_id}] ${x.url || ''}`.trim(),
            ),
          ]
        : ['No clip plays a Studio Sound file yet.']
      : []),
    ...(captions === 'srt' || captions === 'vtt'
      ? cues.length
        ? [
            `Captions as ${captions.toUpperCase()}:`,
            '',
            captions === 'srt' ? toSRT(cues) : toVTT(cues),
          ]
        : ['This video has no captions yet.']
      : []),
  ]
    .filter((x) => x || x === '')
    .join('\n');
  return toolResult(text, {
    ...G.describeNode(g, lib, n, urls),
    clips: edit.clips.map((c) => c.id),
    ...(track ? { captions: cues.length } : {}),
    ...(cleanSounds ? { clean_sounds: sounds } : {}),
    ...(n.c.soundCheck?.at
      ? { sound_check: soundCheckOut(n.c.soundCheck) }
      : {}),
  });
}

/** The Studio Sound files edit `edit`'s clips play, each with the clips that
    play it and a link. */
async function cleanSoundsOf(ctx, canvas, edit) {
  const by = new Map();
  for (const c of edit.clips)
    if (uuid(c.clean?.id))
      by.set(c.clean.id, [...(by.get(c.clean.id) || []), c.id]);
  if (!by.size) return [];
  const ids = [...by.keys()];
  const rows = (
    await Promise.all(
      Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) =>
        ctx.admin
          .from('assets')
          .select(ASSET_COLUMNS)
          .eq('workspace_id', canvas.workspace_id)
          .in('id', ids.slice(i * 100, i * 100 + 100))
          .then(take),
      ),
    )
  ).flat();
  const shown = rows.filter((r) => !r.archived);
  const urls = await signed(ctx, shown);
  return shown.map((r) => ({
    clips: by.get(r.id),
    asset_id: r.id,
    name: r.name,
    url: urls.get(r.id),
  }));
}

/** A video edit whose cameras are being fixed, as check_node reads it: how
    each take stands, without every clip's every setting. */
async function camerasAnswer(ctx, canvas, g, lib, n) {
  const edit = editOf(n);
  const st = await cameraState(ctx.admin, canvas.workspace_id, edit, {
    eyes: !!providers().nvidia,
  });
  return toolResult(
    [
      G.nodeLine(g, lib, n),
      ...cameraLines(st, n.c.camFix, Date.now()),
      ...st.takes.map(
        (t) =>
          `- “${t.name}” (clip ${t.clip}): Studio Sound ${soundSaid(t.sound)}${t.eyes ? ` · eye contact ${eyesSaid(t.eyes, fixQueued(n.c.camFix))}` : ''}`,
      ),
      'get_video reads every clip.',
    ].join('\n'),
    {
      node_id: n.id,
      going: fixGoing(n.c.camFix),
      takes: st.takes.map((t) => ({
        clip: t.clip,
        file: t.asset,
        name: t.name,
        studio_sound: t.sound.state,
        ...(t.sound.why ? { studio_sound_why: t.sound.why } : {}),
        ...(t.eyes
          ? {
              eye_contact: t.eyes.state,
              ...(t.eyes.why ? { eye_contact_why: t.eyes.why } : {}),
            }
          : {}),
      })),
    },
  );
}

/** A line for each HTML scene in `edit`: the words and colours set.words
    and set.colors take, with the scene's own (Fil's scenes from
    SCENE_FIELDS, a canvas page read). */
async function sceneLines(ctx, lib, edit, names) {
  const byFile = new Map();
  for (const c of edit.clips)
    if (c.html && c.asset)
      byFile.set(c.asset, [...(byFile.get(c.asset) || []), c]);
  const out = [];
  for (const [asset, clips] of byFile) {
    let info = null;
    if (sceneIdOf(asset)) info = SCENE_FIELDS[sceneIdOf(asset)] || null;
    else {
      const f = lib.assets.get(asset);
      try {
        if (f) info = sceneInfo(await fileText(ctx, f), new SceneParser());
      } catch {
        info = null;
      }
    }
    if (!info) continue;
    const name = SCENE_BY_ID[sceneIdOf(asset)]?.name || names(clips[0]);
    const words = info.texts
      .map((x) => `${x.key} (${x.label}) “${x.text}”`)
      .join(', ');
    const list = (xs) =>
      (xs || []).map((x) => `${x.name} ${x.value}`).join(', ');
    const light = list(info.palettes?.light || info.colors),
      dark = list(info.palettes?.dark);
    const fonts = (info.fonts || [])
      .map((x) => `${x.label.toLowerCase()} ${x.value}`)
      .join(', ');
    const pictures = (info.images || [])
      .map((x) => `${x.key} (${x.label})`)
      .join(', ');
    out.push(
      `Scene “${name}” (${clips.map((c) => c.id).join(', ')}), ${info.dur} s,${info.alpha ? ' see-through (the lanes under it show where it paints nothing),' : ''} ${info.mode || 'light'} by its own: set.words ${words || 'none'}; set.colors (light) ${light || 'none'}${dark ? `; set.dark_colors ${dark}` : ''}${fonts ? `; set.fonts ${fonts}` : ''}${pictures ? `; set.pictures ${pictures}, each a library picture's facet:asset/<id>, or what it draws until one is set` : ''}; set.mode light or dark.`,
    );
  }
  return out;
}

/** Captions for video edit `n` (`only`: 'all' or 'new'; the rest
    transcribed by `service`), made when they cost no more than
    `a.max_cents`: `{ job, again, credits, sounds }` (`again`: a run was
    on its way already, so it's that one), or the price and why
    nothing ran (`line`). */
async function captionRun(ctx, canvas, n, edit, only, a, service, hide) {
  const svc = serviceOr(service);
  if (!hasKey('elevenlabs'))
    throw new ToolError(missingKey('elevenlabs', '').message);
  if (
    !providers()[{ scribe: 'elevenlabs', grok: 'xai', gemini: 'google' }[svc]]
  )
    throw new ToolError(
      `${CAPTION_SERVICES[svc].label} has no API key yet (Fil’s Settings › API keys): use another service.`,
    );
  const plan = await captionPlan(
    ctx.admin,
    canvas.workspace_id,
    n.id,
    edit,
    only,
    svc,
  );
  if (!plan.files.length)
    return {
      line:
        only === 'new'
          ? 'Every sound has captions already.'
          : 'Nothing in this video is heard, so there are no captions to make.',
    };
  const what = `${plural(plan.files.length, 'sound')} (${Math.round(plan.seconds)} s${plan.scripts ? `, ${plan.scripts} with their script` : ''})`;
  if (!(plan.credits <= (a.max_cents ?? 0)))
    return {
      line: `Captions for ${what}${svc !== 'scribe' ? `, transcribed by ${CAPTION_SERVICES[svc].label}` : ''} cost ${money(plan.credits)}: nothing made. Call edit_video again with {"op":"captions","generate":${only === 'new' ? '"new"' : 'true'}${svc !== 'scribe' ? `,"service":"${svc}"` : ''}} and max_cents ${plan.credits} once the user agrees.`,
    };
  const hold = await underCap(
    ctx,
    plan.credits,
    'edit_video',
    `captions at ${money(plan.credits)}`,
  );
  const { job, again } = await startCaptions(ctx.admin, {
    user: ctx.user,
    ws: canvas.workspace_id,
    canvasId: canvas.id,
    node: n.id,
    name: n.name,
    plan,
    source: 'personal',
    fingerprint: captionFingerprint(n.id, plan, ctx.user.id),
    startCode: ctx.startCode,
    hide,
  });
  if (!again) heldRan(hold, job);
  return { job, again, credits: plan.credits, sounds: plan.files.length };
}

/** Recording node `n`'s voice cleaned now (server/cleanVoice.js), from its
    take as it was, when it costs no more than `a.max_cents`: `{ job,
    again, credits, line }`, or the price and why nothing ran (`line`). */
async function cleanRun(ctx, canvas, n, a) {
  if (!hasKey('cleanvoice'))
    throw new ToolError(missingKey('cleanvoice', 'Clean voice').message);
  const row = take(
    await ctx.admin
      .from('canvas_items')
      .select('id,canvas_id,workspace_id,content,version,deleted')
      .eq('id', n.id)
      .eq('canvas_id', canvas.id)
      .maybeSingle(),
  );
  if (!row || row.deleted)
    throw new ToolError(`“${n.name}” isn’t on this canvas any more.`);
  const opts = cleanOptsFor(
    row.content,
    Array.isArray(row.content.rec?.auto) ? row.content.rec.auto : undefined,
  );
  let plan;
  try {
    plan = await cleanPlan(ctx.admin, canvas.workspace_id, row);
  } catch (e) {
    throw new ToolError(e.message);
  }
  if (!(plan.credits <= (a.max_cents ?? 0)))
    return {
      line: `Cleaning “${n.name}”’s voice (${Math.round(plan.seconds)} s: ${cleanedWords(opts)}) costs ${money(plan.credits)}: nothing ran. Call update_node again with clean_now true and max_cents ${plan.credits} once the user agrees.`,
    };
  const hold = await underCap(
    ctx,
    plan.credits,
    'update_node',
    `cleaning at ${money(plan.credits)}`,
  );
  const { job, again } = await startClean(ctx.admin, {
    user: ctx.user,
    ws: canvas.workspace_id,
    canvasId: canvas.id,
    row,
    plan,
    opts,
    source: 'personal',
    fingerprint: cleanFingerprint(row.id, plan, opts, ctx.user.id),
    startCode: ctx.startCode,
  });
  if (!again) heldRan(hold, job);
  return {
    job,
    again,
    credits: plan.credits,
    line: again
      ? `Its voice is being cleaned already. check_node with wait says when it’s done.`
      : `Cleaning its voice for up to ${money(plan.credits)}: ${cleanedWords(opts)}. It takes about a minute; check_node with wait says when it’s done.`,
  };
}

/** A section's icon from add_section's or update_node's `icon`: a preset's
    name, a picture in the canvas's workspace by its id (a logo), or none.
    As the section keeps it: { icon, logo }. */
async function sectionIconOf(ctx, canvas, v) {
  const name = String(v).trim();
  if (!name || name.toLowerCase() === 'none') return { icon: null, logo: null };
  if (isSectionIcon(name)) return { icon: name, logo: null };
  if (/^[0-9a-f-]{36}$/i.test(name)) {
    const asset = take(
      await ctx.admin
        .from('assets')
        .select('id,workspace_id,kind,archived')
        .eq('id', name)
        .maybeSingle(),
    );
    if (!asset || asset.workspace_id !== canvas.workspace_id || asset.archived)
      throw new ToolError(
        'That file isn’t in this canvas’s workspace (or it’s in the trash).',
      );
    if (asset.kind !== 'image')
      throw new ToolError(
        'A section’s icon can be a picture, not a ' + asset.kind + '.',
      );
    return { icon: null, logo: asset.id };
  }
  throw new ToolError(
    `“${name}” isn’t a section icon. Use one of ${SECTION_ICONS.map(([k]) => k).join(', ')}; a picture’s file id; or none.`,
  );
}
/** A section's icon as get_canvas tells it. */
const iconLine = (c) =>
  c.logo ? `picture ${c.logo}` : isSectionIcon(c.icon) ? c.icon : null;

/** update_node on a section: its name, icon, place and size. Moved, what
    it holds moves with it, as dragging its title does on the canvas. */
async function updateSection(ctx, canvas, g, s, a) {
  const other = Object.keys(a).filter(
    (k) =>
      a[k] != null &&
      ![
        'canvas_id',
        'node_id',
        'name',
        'icon',
        'x',
        'y',
        'width',
        'height',
      ].includes(k),
  );
  if (other.length)
    throw new ToolError(
      `“${s.name}” is a section: it has a name, an icon, a place (x, y) and a size (width, height), not ${other.join(', ')}.`,
    );
  const fields = {};
  if (a.name != null) fields.name = clip(a.name, 80) || 'Section';
  if (a.icon != null)
    Object.assign(fields, await sectionIconOf(ctx, canvas, a.icon));
  if (a.x != null) fields.x = G.snap(a.x);
  if (a.y != null) fields.y = G.snap(a.y);
  if (a.width != null)
    fields.w = Math.min(20000, Math.max(G.SECTION_MIN_W, G.snap(a.width)));
  if (a.height != null)
    fields.h = Math.min(20000, Math.max(G.SECTION_MIN_H, G.snap(a.height)));
  if (!Object.keys(fields).length) throw new ToolError('Nothing to change.');
  const dx = (fields.x ?? s.x) - s.x,
    dy = (fields.y ?? s.y) - s.y;
  // What it holds where it stands now, before it moves.
  const held = dx || dy ? G.sectionHolds(g, s) : { nodes: [], sections: [] };
  await patchItem(ctx, canvas, s.id, fields);
  for (const x of [...held.nodes, ...held.sections])
    await patchItem(ctx, canvas, x.id, (c) => ({
      ...c,
      x: Math.round((c.x ?? 0) + dx),
      y: Math.round((c.y ?? 0) + dy),
    }));
  const moved = [
    held.nodes.length && plural(held.nodes.length, 'node'),
    held.sections.length && plural(held.sections.length, 'section'),
  ]
    .filter(Boolean)
    .join(' and ');
  await noted(
    ctx,
    canvas,
    g,
    `Changed the section “${s.name}” (${Object.keys(fields).join(', ')})`,
    { tool: 'update_node' },
  );
  return toolResult(
    `Changed the section “${fields.name || s.name}”${moved ? `, and moved the ${moved} in it with it` : ''}.`,
    {
      node_id: s.id,
      moved: [...held.nodes, ...held.sections].map((x) => x.id),
    },
  );
}

/** Node or section `x` of graph `g` moved to the canvas's page `page`,
    as Move to page does in the studio (WorkspaceCanvas.jsx moveToSheet): a
    section with what it holds, a Website node (or a page drawn in one)
    with its pages and parts, each keeping its place, and annotations on
    them following them (canvasPages.js pageOfItem). A link to what stays
    is cut, since a link joins two nodes on one page. Returns the ids of
    the sections and nodes moved and of the links cut. */
async function toPage(ctx, canvas, g, x, page) {
  const here = G.onPage(g, x.sheet);
  const { hostOf, pagesOf, partsOf } = siteHosts(here.nodes, here.edges);
  const nodes = new Set(),
    sections = new Set();
  const add = (id) => {
    const host = shownIn(hostOf, id);
    for (const y of [
      ...(pagesOf.get(host) || [host]),
      ...(partsOf.get(host) || []),
    ])
      nodes.add(y);
  };
  if (x.kind === 'section') {
    sections.add(x.id);
    const inside = G.sectionHolds(here, x);
    inside.sections.forEach((s) => sections.add(s.id));
    inside.nodes.forEach((n) => add(n.id));
  } else add(x.id);
  const moving = new Set([...sections, ...nodes]);
  const cut = here.edges
    .filter((e) => moving.has(e.from) !== moving.has(e.to))
    .map((e) => e.id);
  await placeItems(
    ctx,
    canvas,
    new Map([...moving].map((id) => [id, { sheet: page.id }])),
  );
  for (const id of cut) await patchItem(ctx, canvas, id, {}, { remove: true });
  return { nodes: [...nodes], sections: [...sections], cut };
}

/** Items moved or resized together (arrange, toPage): `moves` maps each
    id to the fields it takes (x, y, w, h, a section's icon, a page's host,
    the canvas's page it's on). Read and write a batch at a time. Retry
    only items that changed meanwhile, leaving deleted ones alone. */
async function placeItems(ctx, canvas, moves) {
  const ids = [...moves.keys()];
  for (let i = 0; i < ids.length; i += 500) {
    const rows = take(
      await ctx.admin
        .from('canvas_items')
        .select('id,content,version')
        .eq('canvas_id', canvas.id)
        .eq('deleted', false)
        .in('id', ids.slice(i, i + 500)),
    );
    if (!rows.length) continue;
    const items = rows.map(({ id, version, content }) => ({
      id,
      version,
      content: { ...content, ...moves.get(id) },
    }));
    const done = new Set(
      take(
        await ctx.admin.rpc('place_canvas_items', {
          board: canvas.id,
          items,
        }),
      ),
    );
    for (const [j, { id, content }] of items.entries()) {
      if (done.has(id))
        ctx.wrote?.({
          canvas: canvas.id,
          id,
          before: rows[j].content,
          content,
        });
      else
        await patchItem(ctx, canvas, id, moves.get(id)).catch((e) => {
          if (!(e instanceof ToolError)) throw e;
        });
    }
  }
}

/* ---------- the canvas log ---------- */

function stamp(d = new Date()) {
  const mon = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const hm = d.toISOString().slice(11, 16);
  return `${mon} ${d.getUTCDate()}, ${hm} UTC`;
}
/** Adds a line to this client's log on the canvas: a Markdown document
    with what it did there, newest first. Best effort. */
async function record(ctx, canvas, g, line) {
  // A canvas's chat shows its own steps (server/chatAgent.js).
  if (ctx.noLog) return;
  try {
    const entry = `- **${stamp()}** · ${clip(line, 1200)}`;
    const head = `# ${ctx.client}\n\nWhat ${ctx.client} did on this canvas through Fil’s MCP server, newest first.\n\n`;
    const compose = (entries) => {
      let list = entries;
      while (list.length > 1 && bytes(head + list.join('\n')) > LOG_BYTES)
        list = list.slice(0, -1);
      return head + list.join('\n') + '\n';
    };
    const entriesOf = (text) =>
      String(text || '')
        .split('\n')
        .filter((l) => l.startsWith('- '));
    const log = g.nodes.find(
      (n) => n.kind === 'doc' && n.c.agentLog === ctx.client,
    );
    if (log) {
      await patchItem(ctx, canvas, log.id, (c) => {
        const text = compose([entry, ...entriesOf(c.text)]);
        return { ...c, text, size: bytes(text) };
      });
      return;
    }
    const others = g.nodes.filter((n) => !(n.kind === 'doc' && n.c.agentLog));
    const rects = others.map(G.rectOf);
    const [x, y] = others.length
      ? G.freeSpot(
          g,
          Math.min(...rects.map((r) => r.x)) - 320 - 144,
          Math.min(...rects.map((r) => r.y)),
          320,
          640,
        )
      : [-464, 0];
    const text = compose([entry]);
    const content = {
      type: 'doc',
      name: `${ctx.client} log.md`,
      mime: 'text/markdown',
      size: bytes(text),
      text,
      agentLog: ctx.client,
      via: ctx.client,
      x,
      y,
      w: 320,
      z: G.maxZ(g) + 1,
    };
    const id = crypto.randomUUID();
    await addItems(ctx, canvas, [{ id, content }]);
    adopt(g, id, content);
  } catch (e) {
    console.warn('Could not add to the canvas log', e?.message);
  }
}
async function noted(ctx, canvas, g, line, entry = {}) {
  await Promise.all([
    record(ctx, canvas, g, line),
    logCall(ctx.admin, ctx, {
      workspaceId: canvas.workspace_id,
      canvasId: canvas.id,
      summary: line,
      ...entry,
    }),
  ]);
}

/* ---------- running ---------- */

/** Refused when a run of up to `cents` would take the caller's key past what
    it may spend a day; else held for it (agentKeys.js holdCap), so this goes
    right before the run: the hold, for heldRan once it has started. `what`
    it is, in the refusal. */
async function underCap(ctx, cents, tool, what) {
  const { spent, hold } = await holdCap(ctx.admin, ctx, cents, tool);
  if (spent != null)
    throw new ToolError(
      `This key may spend ${money(ctx.key.daily_credits)} a day and ${money(spent)} is used, so ${what} would go over. Raise its daily limit under Agents in Fil, or wait.`,
    );
  return hold;
}

/** The studio API's answer to a quote or generate request, or its error. */
async function studio(call) {
  let res;
  try {
    res = await call();
  } catch (e) {
    if (safeMessage(e) !== e.message)
      console.error('MCP run failed', e?.code, e?.message);
    throw new ToolError(safeMessage(e));
  }
  const data = await res.json();
  if (res.status >= 400)
    throw new ToolError(
      (data.error || 'That couldn’t be done.') +
        // A provider out of balance: the model to run instead.
        (data.fallback
          ? ` Cause: ${data.cause}. Run it with model ${data.fallback.model} (${data.fallback.name}, about ${money(data.fallback.credits)}): call generate again with model "${data.fallback.model}".`
          : ''),
    );
  return data;
}

/** Why node `n`'s run `job` failed, for an agent (server/runFailures.js):
    its cause in plain words and, where another model can get past it, the
    closest one that can run now and how to run it; for a request
    to change, what to change. */
async function failureHint(ctx, g, lib, n, job) {
  const words = failureWords(job);
  if (!words) return '';
  const said = `Cause: ${words.cause} (${words.title}).`;
  if (words.cause === 'input') return `${said} ${words.detail}`;
  const from = modelOfEndpoint(job.model);
  if (
    !from ||
    job.status === 'unknown' ||
    !OFFERS_ANOTHER.includes(words.cause)
  )
    return said;
  const plan = G.planOf(g, lib, n);
  const count = (k) =>
    (plan.references || []).filter((a) => a.kind === k).length;
  const on = providers();
  const near = closestModel(from, {
    cause: words.cause,
    settings: { ...(plan.settings || {}), mask: plan.mask, pad: n.c.pad },
    refs: {
      images: count('image'),
      videos: count('video'),
      models: count('3d'),
      codes: count('code'),
    },
    usable: (m) => !!on[m.provider || 'higgsfield'],
  });
  return near
    ? `${said} The closest model to try instead is ${near.model.name} (model id ${near.model.id}, about ${money(near.credits)}): call generate with node_id ${n.id}, model "${near.model.id}" and max_cents of at least ${near.credits}. It keeps the prompt, inputs and the settings that model takes.`
    : said;
}
/** The ratio in `list` nearest an image's own shape, or null; with a `pad`, the
    shape of the frame it's going in. */
async function shapeOf(ctx, asset, list, pad) {
  if (asset?.kind !== 'image' || !list?.length) return null;
  const { data } = await ctx.admin.storage
    .from('library')
    .createSignedUrl(rasterPath(asset), 120);
  const size = data?.signedUrl && (await remoteDims(data.signedUrl));
  return size
    ? nearestRatio(list, ...(pad ? paddedSize(size[0], size[1], pad) : size))
    : null;
}
/** Node `n`'s drawings, each as the picture it's sent, in the library (the
    canvas's drawingAsset): one drawn on since it was last sent is drawn here
    as the studio draws it (light, on white, twice its size up to 2048 a
    side), uploaded as the caller's and kept on its node (`png`, `pngOf`),
    so `g` and `lib` then plan with it. */
async function sendDrawings(ctx, canvas, g, lib, n) {
  const stale = [
    ...new Set(
      (G.planOf(g, lib, n).references || [])
        .filter((a) => a.standIn)
        .map((a) => a.drawing),
    ),
  ];
  for (const id of stale) {
    const d = g.byId.get(id);
    if (!d?.c.board) continue;
    const list = await readBoard(ctx.admin, canvas.id, d.c.board);
    const { w, h } = boardOf(d.c);
    const key = drawingKey(list, w, h);
    const name = drawingName(d.name, 'png');
    const body = await svgPng(
      pictureSvg(list, { w, h }),
      Math.max(...pictureSize(w, h)),
    );
    const asset = await saveImage(ctx, canvas.workspace_id, {
      body,
      type: 'image/png',
      file: name,
      name,
    });
    lib.assets.set(asset.id, asset);
    const row = await patchItem(ctx, canvas, id, (c) => ({
      ...c,
      png: asset.id,
      pngOf: key,
    }));
    d.c = row?.content || { ...d.c, png: asset.id, pngOf: key };
    d.drawing = { ...d.drawing, total: list.length, key };
  }
}
/** The request a node's run sends, as the canvas builds it. A drawing
    feeding it is uploaded first when it's been drawn on since it was last
    sent (sendDrawings). */
async function requestFor(ctx, canvas, g, lib, n) {
  await sendDrawings(ctx, canvas, g, lib, n);
  const plan = G.planOf(g, lib, n);
  if (plan.issue)
    throw new ToolError(`“${n.name}” can’t run yet: ${plan.issue}`);
  const settings = { ...plan.settings };
  // Until a ratio is picked, a node fed an image follows that image's shape.
  if (!n.c.arSet) {
    const ar = await shapeOf(ctx, plan.references[0], plan.model.ar, plan.pad);
    if (ar) settings.ar = ar;
  }
  return {
    plan,
    body: {
      id: crypto.randomUUID(),
      medium: n.kind,
      prompt: plan.prompt,
      model: plan.model.id,
      ...settings,
      references: [...new Set(plan.references.map((a) => a.id))],
      ...(plan.context ? { context: plan.context } : {}),
      // A page whose prompt the studio's review rewrote: what the person typed.
      ...(n.kind === 'code' && askedOf(n.c) ? { asked: askedOf(n.c) } : {}),
      ...(plan.mask ? { mask: plan.mask } : {}),
      ...(plan.pad ? { pad: plan.pad } : {}),
      ...(n.c.edit ? { tool: n.c.tool || 'inpaint' } : {}),
      ...(plan.fit != null ? { fit: plan.fit } : {}),
      ...(plan.keepDetail ? { keepDetail: true } : {}),
      ...(plan.fresh ? { fresh: true } : {}),
      ...(plan.material ? { material: true } : {}),
      workspaceId: canvas.workspace_id,
      canvasId: canvas.id,
      projectId: null,
    },
  };
}
/** Runs node `n` as its Generate button does, within `maxCents`. Returns
    the job, or the price when it's over the limit (nothing runs then). */
async function runNode(ctx, canvas, g, lib, n, { maxCents, final = null }) {
  // It runs in the user's open Fil tab, where a 3D scene can be changed.
  if (
    G.infoOf(n, lib)?.model?.post === 'agent' ||
    n.c.model === AGENT_STEP_MODEL
  )
    throw new ToolError(
      `“${n.name}” is a step of the 3D agent: run it with edit_model, which needs an open Fil tab.`,
    );
  const { plan, body: request } = await requestFor(ctx, canvas, g, lib, n);
  // A final from a Seedance draft (make_final): the draft's take alone, at
  // the final's settings, with the draft's prompt (BytePlus takes the rest
  // from the draft).
  const asked = final
    ? {
        ...request,
        ...finalSettings(final.kept),
        model: final.model.id,
        prompt: String(final.asset.prompt || request.prompt || 'Final').slice(
          0,
          4000,
        ),
        references: [],
        finalOf: final.asset.id,
      }
    : request;
  const body = asked;
  const quote = await studio(() =>
    generation(
      ctx.admin,
      ctx.admin,
      ctx.user,
      { ...body, action: 'quote' },
      { startCode: ctx.startCode },
    ),
  );
  const price = quote.maximum;
  if (price > maxCents) return { price, plan, ran: false };
  const hold = await underCap(
    ctx,
    price,
    'generate',
    `a run of up to ${money(price)}`,
  );
  const { job } = await studio(() =>
    generation(
      ctx.admin,
      ctx.admin,
      ctx.user,
      { ...body, action: 'generate', quote: quote.token },
      { startCode: ctx.startCode },
    ),
  );
  heldRan(hold, job.id);
  const followed =
    !n.c.arSet && body.ar && plan.references[0]?.kind === 'image'
      ? body.ar
      : null;
  const row = await patchItem(ctx, canvas, n.id, (c) => ({
    ...c,
    ...G.withRun(c, job.id),
    runs: (c.runs || 0) + 1,
    varied: false,
    ...(n.kind === '3d' ? { assetId: null } : {}),
    // The ratio it followed from its image, so the node says what ran;
    // still not picked, so it keeps following that image.
    ...(!c.arSet && body.ar ? { ar: body.ar } : {}),
  }));
  lib.jobs.set(job.id, job);
  n.c = row.content;
  // Turned down at once: why, and what to run instead.
  const hint = ['failed', 'nsfw'].includes(job.status)
    ? await failureHint(ctx, g, lib, n, job).catch(() => '')
    : '';
  return { price, plan, ran: true, job, followed, hint };
}
/** What a run did, for the agent and the canvas log. */
function ranText(canvas, n, r) {
  if (!r.ran)
    return {
      text: `“${n.name}” would cost up to ${money(r.price)} (${r.plan.model.name}), over max_cents, so nothing ran. It’s waiting on the canvas: ${canvas.url}\nTell the user the price; to run it, call generate with node_id ${n.id} and max_cents of at least ${r.price}.`,
      status: 'needs_approval',
    };
  const failed = ['failed', 'nsfw', 'unknown'].includes(r.job.status);
  return {
    text: failed
      ? `“${n.name}” didn’t start: ${(r.job.error || 'the provider refused it').replace(/[.!?…]\s*$/, '')}.${r.hint ? ` ${r.hint}` : ''}`
      : `Generating “${n.name}” with ${r.plan.model.name}${n.c.frame ? ` at ${n.c.frame.join(' × ')}` : r.followed ? ` at ${r.followed}, the shape of ${r.plan.pad ? 'its new frame' : 'its source image'}` : ''}, up to ${money(r.price)}. It shows live on the canvas: ${canvas.url}\nCall check_node with node_id ${n.id} and wait: ${WAIT_MAX} for the result.`,
    status: failed ? 'failed' : 'generating',
  };
}

/* ---------- results ---------- */

/** Syncs a node's unfinished runs with their providers, waiting up to
    `wait` seconds for them to finish. */
async function settle(ctx, canvas, n, lib, wait) {
  const until = Date.now() + Math.min(wait, WAIT_MAX) * 1000;
  for (;;) {
    const open = G.jobsOf(n.c)
      .map((id) => lib.jobs.get(id))
      .filter(
        (j) =>
          j &&
          j.workspace_id === canvas.workspace_id &&
          ACTIVE.includes(j.status),
      );
    for (const j of open) {
      try {
        const res = await jobAction(
          ctx.admin,
          ctx.admin,
          ctx.user,
          { action: 'status', id: j.id },
          { startCode: ctx.startCode },
        );
        const data = await res.json();
        if (data.job) lib.jobs.set(j.id, { ...j, ...data.job });
      } catch (e) {
        console.warn('Could not check a run', j.id, e?.message);
      }
    }
    const still = open.filter((j) =>
      ACTIVE.includes(lib.jobs.get(j.id)?.status),
    );
    if (!still.length || Date.now() + 3000 > until) return still.length;
    await sleep(3000);
  }
}

/* ---------- tools ---------- */

/** `text` with each of write_file's `edits` made: a find found once (or
    every time, with all) replaced. Throws when one isn't there to find. */
function withEdits(text, edits, what) {
  edits.forEach((e, i) => {
    const hits = text.split(e.find).length - 1;
    if (!e.find || hits === 0)
      throw new ToolError(
        `Edit ${i + 1}: its find text isn’t in the ${what}. Read it with read_file and copy the text exactly.`,
      );
    if (hits > 1 && !e.all)
      throw new ToolError(
        `Edit ${i + 1}: its find text is in the ${what} ${hits} times. Make it longer so it’s found once, or set all: true.`,
      );
    text = e.all
      ? text.split(e.find).join(e.replace)
      : text.replace(e.find, () => e.replace);
  });
  return text;
}

/** write_file on a document or skill: its whole text, or edits to it, so
    a line can go in without the rest being written out again. Saved as
    update_node saves its text. */
async function docWrite(ctx, canvas, g, n, a) {
  // Edits need all of a long one (src/backend/longDocs.js).
  if (a.edits?.length && n.c.unread)
    throw new ToolError(
      `The rest of “${n.name}” couldn’t be read just now. Try again, or write its whole text.`,
    );
  if (a.edits?.length && n.c.partial)
    throw new ToolError(
      `“${n.name}” is ${sizeWords(n.c.size || 0)}, longer than agents edit (${sizeWords(DOC_BYTES)}). Write its whole text instead, or edit it in Fil.`,
    );
  const before = String(n.c.text || '');
  const text = a.edits?.length
    ? withEdits(before, a.edits, 'document')
    : String(a.text);
  if (text === before)
    return toolResult(`“${n.name}” is like that already.`, {
      node_id: n.id,
      changed: false,
    });
  await patchItem(ctx, canvas, n.id, await tableTextOf(ctx, canvas, n.c, text));
  await noted(ctx, canvas, g, `Changed “${n.name}” (text)`, {
    tool: 'write_file',
  });
  return toolResult(`Saved “${n.name}”: ${plural(text.length, 'character')}.`, {
    node_id: n.id,
    changed: true,
    length: text.length,
  });
}

/** read_file on a document or skill: its whole text (up to max_chars,
    from `offset`, so a long one reads in parts). */
function docRead(n, a, rates = null) {
  const text = String(n.c.text || '');
  const max = Math.min(a.max_chars || READ_MAX, READ_MAX);
  const from = Math.min(Math.max(0, a.offset | 0), text.length);
  const part = text.slice(from, from + max);
  const cut = part.length < text.length;
  const role = isCalcDoc(n.c)
    ? 'calculator'
    : isTableDoc(n.c)
      ? 'table'
      : isSkillDoc(n.c)
        ? 'skill'
        : 'document';
  // A calculator's lines as Fil works them out, after its text.
  const worked =
    role === 'calculator' && !cut
      ? `\n\nWorked out, each line → its answer (Fil shows these; write only the lines):\n${withAnswers(text, { rates })}`
      : '';
  const shown = n.c.unread
    ? ' (only its opening: the rest couldn’t be read just now)'
    : n.c.partial && from + part.length >= text.length
      ? ` (its first ${sizeWords(bytes(text))} of ${sizeWords(n.c.size || 0)}; agents read no further)`
      : !cut
        ? ''
        : from
          ? ` (characters ${from + 1}–${from + part.length} here; offset reads on)`
          : ` (the first ${part.length} here; offset ${part.length} reads on)`;
  return toolResult(
    `“${n.name}” · ${role} · ${plural(text.length, 'character')}${shown}\nwrite_file (edits, or the whole text) or update_node saves a new version.\n\n${part}${worked}`,
    {
      node_id: n.id,
      role,
      length: text.length,
      truncated: cut,
      ...(from ? { offset: from } : {}),
      text: part,
    },
  );
}

/** Library file `f`'s bytes, for a Lottie read or changed here. */
async function libraryBytes(ctx, f) {
  const got = take(
    await ctx.admin.storage.from('library').download(f.storage_path),
  );
  return new Uint8Array(await got.arrayBuffer());
}
/** read_file on a Lottie or Rive node `n` (its file `f`): a Lottie's JSON,
    a part at a time as a document's is, with its size, frame rate and
    length; a dotLottie's manifest and the animation it plays first (one
    named by `animation`, another); a Rive file, binary, only what it is. */
async function motionRead(ctx, n, f, a) {
  if (f.mime_type === RIVE_MIME)
    throw new ToolError(
      `“${n.name}” is a Rive animation (${sizeWords(f.size_bytes || 0)}): a binary file made in Rive, which its node plays, its state machine taking the pointer in its full view. It has no text to read here: change it in Rive, then send the new .riv with upload_file and add_file.`,
    );
  const bytes = await libraryBytes(ctx, f);
  let text,
    head = '',
    more = {};
  if (f.mime_type === DOTLOTTIE_MIME) {
    const files = await unzipBytes(bytes).catch(() => null);
    if (!files)
      throw new ToolError(
        `“${n.name}” couldn’t be unzipped: it’s a damaged dotLottie.`,
      );
    const dec = new TextDecoder();
    let manifest = null;
    try {
      manifest = files.has('manifest.json')
        ? JSON.parse(dec.decode(files.get('manifest.json')))
        : null;
    } catch {
      manifest = null;
    }
    const anims = [...files.keys()].filter((p) =>
      /^(animations|a)\/[^/]+\.json$/i.test(p),
    );
    const idOf = (p) =>
      p.replace(/^(animations|a)\//i, '').replace(/\.json$/i, '');
    const first = String(
      manifest?.activeAnimationId || manifest?.animations?.[0]?.id || '',
    );
    const pick =
      anims.find((p) => idOf(p) === (a.animation || first)) || anims[0];
    if (!pick)
      throw new ToolError(
        `“${n.name}” is a dotLottie with no animation in it.`,
      );
    if (a.animation && idOf(pick) !== a.animation)
      throw new ToolError(
        `“${n.name}” has no animation “${a.animation}”: it has ${anims.map(idOf).join(', ')}.`,
      );
    text = dec.decode(files.get(pick));
    head = `dotLottie: ${plural(anims.length, 'animation')} (${anims.map(idOf).join(', ')}); this is “${idOf(pick)}”${anims.length > 1 ? ' (animation names another)' : ''}. Its pictures are files beside it in the dotLottie. write_file changes a Lottie JSON node: send a changed animation as a Lottie JSON with upload_file.\n`;
    more = { animations: anims.map(idOf), animation: idOf(pick) };
  } else text = new TextDecoder().decode(bytes);
  let j = null;
  try {
    j = JSON.parse(text);
  } catch {
    j = null;
  }
  const facts =
    j && typeof j === 'object' && Array.isArray(j.layers)
      ? lottieFacts(j)
      : null;
  const max = Math.min(a.max_chars || READ_MAX, READ_MAX);
  const from = Math.min(Math.max(0, a.offset | 0), text.length);
  const part = text.slice(from, from + max);
  const cut = part.length < text.length;
  const shown = !cut
    ? ''
    : from
      ? ` (characters ${from + 1}–${from + part.length} here; offset reads on)`
      : ` (the first ${part.length} here; offset ${part.length} reads on)`;
  const said = facts
    ? ` · ${facts.w} × ${facts.h} · ${Math.round(facts.fr * 100) / 100} fps · ${facts.frames} frames (${Math.round(facts.seconds * 100) / 100} s) · ${plural(j.layers.length, 'layer')}`
    : '';
  return toolResult(
    `“${n.name}” · Lottie animation${said} · ${plural(text.length, 'character')}${shown}\n${head}${f.mime_type === LOTTIE_MIME ? 'write_file (edits, or the whole text) saves a changed animation as its node’s new file; the one before stays in the library.\n' : ''}\n${part}`,
    {
      node_id: n.id,
      asset_id: f.id,
      role: 'lottie',
      length: text.length,
      truncated: cut,
      ...(from ? { offset: from } : {}),
      ...(facts
        ? {
            width: facts.w,
            height: facts.h,
            frame_rate: facts.fr,
            frames: facts.frames,
            duration_seconds: facts.seconds,
          }
        : {}),
      ...more,
      text: part,
    },
  );
}
/** write_file on a Lottie JSON node `n` (its file `f`): the animation
    changed (edits) or written whole (text), checked to be a Lottie still,
    kept as a new library file its node plays; the one before stays. */
async function motionWrite(ctx, canvas, g, n, f, a) {
  if (f.mime_type !== LOTTIE_MIME)
    throw new ToolError(
      f.mime_type === RIVE_MIME
        ? `“${n.name}” is a Rive animation, a binary file: change it in Rive, then send the new .riv with upload_file and add_file.`
        : `“${n.name}” is a dotLottie, a zip of animations and pictures: read_file reads its animations; to change one, send it as a Lottie JSON with upload_file and add_file.`,
    );
  const before = new TextDecoder().decode(await libraryBytes(ctx, f));
  const text = a.edits?.length
    ? withEdits(before, a.edits, 'file')
    : String(a.text);
  if (text === before)
    throw new ToolError('That changes nothing in the animation.');
  const j = lottieText(text);
  if (!j)
    throw new ToolError(
      'That isn’t a Lottie animation any more: it has to be JSON with layers, w and h, fr (its frame rate), and ip and op (its first and last frames, op after ip).',
    );
  const facts = lottieFacts(j);
  const body = Buffer.from(text);
  const asset = await saveMotion(ctx, canvas.workspace_id, {
    body,
    motion: { mime: LOTTIE_MIME, ext: 'json' },
    file: f.name,
    name: f.name,
  });
  await patchItem(ctx, canvas, n.id, { assetId: asset.id });
  await noted(ctx, canvas, g, `Changed Lottie “${clip(n.name, 80)}”`, {
    tool: 'write_file',
  });
  return toolResult(
    `Saved a changed “${n.name}” (${facts.w} × ${facts.h} · ${Math.round(facts.fr * 100) / 100} fps · ${Math.round(facts.seconds * 100) / 100} s · ${sizeWords(body.length)}) as library file ${asset.id}; node ${n.id} plays it now. The one before stays in the library (${f.id}).`,
    {
      node_id: n.id,
      asset_id: asset.id,
      before: f.id,
      width: facts.w,
      height: facts.h,
      frame_rate: facts.fr,
      duration_seconds: facts.seconds,
      size_bytes: body.length,
    },
  );
}

const RUN = {
  async get_account(ctx) {
    const [list, profile, spent] = await Promise.all([
      workspacesOf(ctx),
      ctx.admin
        .from('profiles')
        .select('display_name')
        .eq('id', ctx.user.id)
        .maybeSingle(),
      ctx.key ? spentToday(ctx.admin, ctx.key.id) : 0,
    ]);
    const on = providers();
    const keys = Object.keys(on).filter((p) => on[p]);
    const data = {
      user: { id: ctx.user.id, name: profile.data?.display_name || null },
      providers: keys,
      workspaces: list.map((w) => ({ id: w.id, name: w.name })),
      key: ctx.key
        ? {
            name: ctx.key.name,
            daily_cents: ctx.key.daily_credits,
            spent_today_cents: spent,
          }
        : null,
      client: ctx.client,
      studio: ctx.origin,
    };
    const lines = [
      `Connected to Fil on this computer${data.user.name ? `, as ${data.user.name}` : ''}, through ${ctx.client}.`,
      keys.length
        ? `API keys added: ${[...new Set(keys.map((p) => PROVIDER_NAMES[p] || p))].join(', ')}. Runs are billed by these providers to the person's own accounts.`
        : 'No API key is added yet, so nothing can be generated: the person adds theirs in Fil, Settings › API keys.',
      'Workspaces:',
      ...data.workspaces.map((w) => `- ${w.name} [${w.id}]`),
      ctx.key &&
        `Key “${ctx.key.name}”${ctx.key.daily_credits ? `: up to ${money(ctx.key.daily_credits)} a day, ${money(spent)} used in the last 24 hours` : ''}.`,
      `Studio: ${ctx.origin}`,
    ].filter(Boolean);
    return toolResult(lines.join('\n'), data);
  },
  async list_models(ctx, a) {
    const on = providers();
    const kinds = a.kind ? [a.kind] : ['image', 'video', '3d', 'code', 'audio'];
    const data = {};
    const lines = [];
    for (const kind of kinds) {
      const list = modelsFor(kind).filter(
        (m) => on[m.provider || 'higgsfield'] && !m.retired,
      );
      const start = list.length ? modelAsked(kind).id : null;
      data[kind] = list.map((m) => ({
        id: m.id,
        name: m.name,
        about: m.by || null,
        default: m.id === start,
        use: m.upscale
          ? 'upscale'
          : m.cutout
            ? 'remove background'
            : m.post || null,
        settings: Object.fromEntries(
          Object.entries({
            aspect_ratio: m.ar,
            resolution: m.res,
            quality: m.quality,
            count: m.n,
            // Any length in a range is said below, not as a list.
            duration: m.durRange ? null : m.dur,
            format: m.format,
            effort: m.effort,
            rigging: m.rigging,
            sound: m.sound,
            voice: m.voices,
            // true/false, said below.
            draft: null,
            mesh: m.mesh,
            faces: m.faces,
            texture: m.texture,
            preset: m.preset,
          }).filter(([, v]) => v?.length),
        ),
        ...(m.durRange
          ? {
              duration_range: {
                min: m.durRange[0],
                max: m.durRange[1],
                step: 0.1,
              },
            }
          : {}),
        ...(m.loop ? { loop: true } : {}),
        ...(m.influence ? { prompt_influence: { min: 0, max: 1 } } : {}),
        // Draft mode: a 480p draft, then make_final at 1080p.
        ...(m.draft
          ? {
              draft: {
                resolution: DRAFT_RES,
                final: FINAL_RES,
                cents: creditsFor(m, {
                  ...m.defaults,
                  res: DRAFT_RES,
                  draft: 'on',
                }),
                final_cents: finalCredits(m, {
                  ar: m.defaults.ar,
                  dur: m.defaults.dur,
                }),
              },
            }
          : {}),
        // ElevenLabs' voices by id, with their names and how they sound.
        ...(m.voiceList ? { voices: m.voiceList } : {}),
        defaults: m.defaults,
        reads: {
          images: m.images || 0,
          videos: m.videos || 0,
          models: m.models || 0,
          pages: m.codes || 0,
          // A talking photo's: the sound it says instead of the prompt.
          sounds: m.audios || 0,
        },
        edits_marked_areas: !!m.masks,
        cents: creditsFor(m, { ...m.defaults, chars: 300 }),
      }));
      if (!list.length) continue;
      lines.push(
        `${kind === '3d' ? '3D' : kind[0].toUpperCase() + kind.slice(1)}:`,
      );
      for (const m of data[kind]) {
        const opts = [
          ...Object.entries(m.settings)
            .filter(([k]) => k !== 'voice')
            .map(([k, v]) => `${k} ${v.join('/')}`),
          m.duration_range &&
            `duration any from ${m.duration_range.min} to ${m.duration_range.max} s, in tenths`,
          m.loop && 'loop true/false (a seamless loop)',
          m.draft &&
            `draft true/false (a ${m.draft.resolution} draft for about ${money(m.draft.cents)}, then make_final at ${m.draft.final} for about ${money(m.draft.final_cents)})`,
          m.prompt_influence &&
            'prompt_influence 0 to 1 (how closely it follows the prompt)',
        ]
          .filter(Boolean)
          .join(' · ');
        const reads = Object.entries(m.reads)
          .filter(([, v]) => v)
          .map(([k, v]) => `${v} ${k}`)
          .join(', ');
        lines.push(
          `- ${m.id}${m.default ? ' (default)' : ''}: ${m.name}${m.use ? ` · ${m.use}` : ''} · about ${money(m.cents)} at defaults${opts ? ` · ${opts}` : ''}${reads ? ` · reads up to ${reads}` : ''}`,
        );
      }
      // Each provider's voices once (ElevenLabs' for voiceovers, HeyGen's
      // for talking photos), by name and ID, and the default.
      const lists = new Map();
      for (const m of data[kind])
        if (m.voices && !lists.has(m.voices)) lists.set(m.voices, m);
      for (const [voices, m] of lists)
        lines.push(
          `${PROVIDER_NAMES[modelFor(kind, m.id).provider]} voices (voice: a name or ID): ${voices
            .map(
              (v) =>
                `${v.name} ${v.id} (${[v.about, v.id === m.defaults.voice && 'the default', v.models && `reads only on ${v.models.join(', ')}`].filter(Boolean).join('; ')})`,
            )
            .join('; ')}.`,
        );
    }
    lines.push(
      'Prices are estimates in US dollars, billed by the provider to the person’s own account. generate with max_cents 0 gives a run’s price.',
    );
    return toolResult(lines.join('\n'), { models: data });
  },
  async list_canvases(ctx, a) {
    const list = await workspacesOf(ctx);
    const ws = a.workspace_id
      ? [await pickWorkspace(ctx, a.workspace_id)]
      : list;
    const query = () => {
      const q = ctx.admin
        .from('canvases')
        .select('id,name,workspace_id,created_at,project_id')
        .in(
          'workspace_id',
          ws.map((w) => w.id),
        )
        .order('created_at', { ascending: false })
        .limit(a.limit || 20);
      return a.query
        ? q.ilike('name', `%${a.query.replace(/[%_\\]/g, (m) => '\\' + m)}%`)
        : q;
    };
    // Canvases in the Trash aren't listed.
    const rows = take(await query().is('deleted_at', null));
    const name = new Map(list.map((w) => [w.id, w.name]));
    const canvases = rows.map((c) => ({
      id: c.id,
      name: c.name,
      workspace: name.get(c.workspace_id),
      workspace_id: c.workspace_id,
      created_at: c.created_at,
      url: canvasUrl(ctx.origin, c.id),
    }));
    return toolResult(
      canvases.length
        ? canvases
            .map(
              (c) =>
                `- ${c.name} [${c.id}] · ${c.workspace} · ${c.created_at.slice(0, 10)} · ${c.url}`,
            )
            .join('\n')
        : 'No canvases found. create_canvas makes one.',
      { canvases },
    );
  },
  async create_canvas(ctx, a) {
    const w = await pickWorkspace(ctx, a.workspace_id);
    let name = clip(a.name || '', 100) || 'Untitled canvas';
    const taken = new Set(
      take(
        await ctx.admin
          .from('canvases')
          .select('name')
          .eq('workspace_id', w.id)
          .ilike('name', `${name.replace(/[%_\\]/g, (m) => '\\' + m)}%`),
      ).map((c) => c.name),
    );
    for (let i = 2; taken.has(name); i++)
      name = `${clip(a.name || 'Untitled canvas', 94)} ${i}`;
    const canvas = take(
      await ctx.admin
        .from('canvases')
        .insert({ workspace_id: w.id, name, created_by: ctx.user.id })
        .select('id,workspace_id,name,created_at')
        .single(),
    );
    const url = canvasUrl(ctx.origin, canvas.id);
    ctx.wrote?.({ canvasMade: canvas.id });
    const g = G.graphOf([]);
    await noted(ctx, { ...canvas, url }, g, `Made this canvas, “${name}”`, {
      tool: 'create_canvas',
    });
    return toolResult(
      `Made “${name}” in ${w.name}: ${url}\nCanvas id: ${canvas.id}`,
      {
        canvas: { id: canvas.id, name, workspace_id: w.id, url },
      },
    );
  },
  async get_canvas(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    // A big canvas a part at a time (an answer past 100,000 characters is
    // cut short where agents read it, the lowest nodes' ids lost): a page,
    // a section, words in a node's line, and `limit` nodes from `offset`,
    // top to bottom.
    if (a.page != null && !g.pages.some((p) => p.id === a.page))
      throw new ToolError(
        `There’s no page ${a.page} on this canvas${g.pages.length > 1 ? `. Pages: ${g.pages.map((p) => `${p.id} “${p.name}”`).join(', ')}` : ''}.`,
      );
    const sec =
      a.section != null ? g.sections.find((s) => s.id === a.section) : null;
    if (a.section != null && !sec)
      throw new ToolError(`There’s no section ${a.section} on this canvas.`);
    const held = sec
      ? new Set(G.sectionHolds(g, sec).nodes.map((n) => n.id))
      : null;
    const words = String(a.query || '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    // (Its words: not its id, nor its files' links.)
    const has = (n) => {
      const line = G.nodeLine(g, lib, n, {})
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/https?:\/\/\S+/g, ' ')
        .toLowerCase();
      return words.every((w) => line.includes(w));
    };
    const matching = g.nodes
      .slice()
      .sort((p, q) => p.y - q.y || p.x - q.x)
      .filter(
        (n) =>
          (a.page == null || n.sheet === a.page) &&
          (!held || held.has(n.id)) &&
          (!words.length || has(n)),
      );
    const offset = Math.max(0, a.offset || 0),
      limit = Math.max(1, Math.min(300, a.limit || 100));
    const picked = matching.slice(offset, offset + limit);
    const pickedIds = new Set(picked.map((n) => n.id));
    const narrowed = a.page != null || !!sec || words.length > 0;
    const shown = picked.map((n) => G.infoOf(n, lib).file).filter(Boolean);
    const urls = await signed(ctx, shown);
    // A website's pages show on the canvas in one Website node, a tile each,
    // with its design system and data (siteHosts.js); each stays a node of
    // its own here.
    const { hostOf } = siteHosts(g.nodes, g.edges);
    // Its videos' storyboards (server/videoSheet.js): a link for each, and
    // the newest few to look at, since no agent can play a video.
    const boards = await canvasBoards(
      ctx.admin,
      canvas.workspace_id,
      shown,
    ).catch(() => ({ links: new Map(), shown: [] }));
    const boardOf = (n) => {
      const f = G.infoOf(n, lib).file;
      return f?.kind === 'video' ? boards.links.get(f.id) || null : null;
    };
    const nodes = picked.map((n) => ({
      ...G.describeNode(g, lib, n, urls),
      ...(g.pages.length > 1 ? { page: n.sheet } : {}),
      ...(boardOf(n) ? { storyboard_url: boardOf(n) } : {}),
      ...(hostOf.has(n.id) ? { shown_in: hostOf.get(n.id) } : {}),
    }));
    // Its pages (src/backend/canvasPages.js): each its own
    // board, what's added going on the page asked for, else the page of
    // what it's wired to, else the home page.
    const paged = g.pages.length > 1;
    const home = homePage(g.pages);
    const pageName = (id) =>
      g.pages.find((p) => p.id === id)?.name || home.name;
    const span = G.extentOf(
      paged
        ? {
            nodes: g.nodes.filter((n) => n.sheet === home.id),
            sections: g.sections.filter((s) => s.sheet === home.id),
          }
        : g,
    );
    // Sections, top left first, with what each holds.
    const sections = (
      sec
        ? [sec]
        : a.page != null
          ? g.sections.filter(
              (s) => s.sheet === undefined || s.sheet === a.page,
            )
          : g.sections
    )
      .slice()
      .sort((p, q) => p.y - q.y || p.x - q.x)
      .map((s) => {
        const held = G.sectionHolds(g, s);
        return {
          id: s.id,
          name: s.name,
          icon: iconLine(s.c),
          ...(paged ? { page: s.sheet } : {}),
          x: s.x,
          y: s.y,
          width: s.w,
          height: s.h,
          nodes: held.nodes.map((n) => n.id),
          sections: held.sections.map((o) => o.id),
        };
      });
    const text = [
      `“${canvas.name}” · ${plural(g.nodes.length, 'node')}, ${plural(g.edges.length, 'link')}${sections.length ? `, ${plural(sections.length, 'section')}` : ''} · ${canvas.url}`,
      paged &&
        `Pages (each its own board with its own positions; a link joins two nodes on one page). What you add goes on the page you give as page (its id), else on the page of what it's wired to, else the home page; update_node with page moves a node or a section to another page:`,
      ...(paged
        ? g.pages.map((p) => {
            const at = !p.home && G.extentOf(G.onPage(g, p.id));
            return `- Page “${p.name}” [${p.id}]${p.home ? ' · home' : ''} · ${plural(g.nodes.filter((n) => n.sheet === p.id).length, 'node')}${at ? ` · nodes cover x ${at.left} to ${at.right}, y ${at.top} to ${at.bottom}` : ''}`;
          })
        : []),
      span &&
        `${paged ? `On “${home.name}”, n` : 'N'}odes cover x ${span.left} to ${span.right}, y ${span.top} to ${span.bottom} (“at” is a node’s top left; nodes are 260–340 wide). There’s room right of x ${span.right + 96} and below y ${span.bottom + 96}.`,
      sections.length &&
        'Sections (named frames; moving one moves what it holds):',
      ...sections.map(
        (s) =>
          `- Section “${s.name}” [${s.id}]${s.icon ? ` · icon ${s.icon}` : ''}${paged ? ` · on “${pageName(s.page)}”` : ''} · at ${Math.round(s.x)}, ${Math.round(s.y)} · ${Math.round(s.width)} × ${Math.round(s.height)} · holds ${plural(s.nodes.length, 'node')}${s.sections.length ? ` and ${plural(s.sections.length, 'section')}` : ''}`,
      ),
      picked.length < g.nodes.length &&
        `${narrowed ? `${plural(matching.length, 'node')} ${[a.page != null && `on page ${a.page}`, sec && `in section “${sec.name}”`, words.length && `matching “${a.query.trim()}”`].filter(Boolean).join(', ')}` : `${plural(g.nodes.length, 'node')}`}: ${picked.length ? `${offset + 1} to ${offset + picked.length} here, top to bottom` : 'none here'}${offset + picked.length < matching.length ? `; get_canvas with offset ${offset + picked.length} gives the next` : ''}.`,
      (sections.length || paged || picked.length < g.nodes.length) && 'Nodes:',
      ...picked.map(
        (n) =>
          G.nodeLine(g, lib, n, { at: true, urls }) +
          (paged ? ` · on “${pageName(n.sheet)}”` : '') +
          (hostOf.has(n.id)
            ? ` · drawn as ${isSitePart(n) ? (n.c.format === 'system' ? 'the design system' : 'the data') : 'a page'} of the Website node [${hostOf.get(n.id)}] on the canvas`
            : '') +
          (boardOf(n) ? ` · storyboard ${boardOf(n)}` : ''),
      ),
      boards.shown.length &&
        `Storyboards: you can't play a video, so ${boards.shown.length === 1 ? 'the newest video’s storyboard comes with this answer' : `the ${boards.shown.length} newest videos’ storyboards come with this answer`}, frames taken across each, read left to right and then down, each stamped with its time: ${boards.shown
          .map((b, i) => {
            const n = g.nodes.find(
              (x) => G.infoOf(x, lib).file?.id === b.asset.id,
            );
            return `image ${i + 1} is ${n ? `“${n.name}” [${n.id}]` : `“${b.asset.name}”`}`;
          })
          .join(', ')}. Any other video's is at its storyboard link.`,
      urls.size && 'Links last an hour.',
    ]
      .filter(Boolean)
      .join('\n');
    return toolResult(
      text,
      {
        canvas: {
          id: canvas.id,
          name: canvas.name,
          workspace_id: canvas.workspace_id,
          url: canvas.url,
        },
        ...(paged
          ? {
              pages: g.pages.map((p) => ({
                id: p.id,
                name: p.name,
                home: p.home,
              })),
            }
          : {}),
        nodes,
        links: g.edges
          .filter((e) => pickedIds.has(e.from) || pickedIds.has(e.to))
          .map((e) => ({ id: e.id, from: e.from, to: e.to })),
        sections,
      },
      boards.shown.map((b) => ({ data: b.data, mimeType: 'image/jpeg' })),
    );
  },
  async search_library(ctx, a) {
    const ws = a.workspace_id
      ? [await pickWorkspace(ctx, a.workspace_id)]
      : await workspacesOf(ctx);
    const offset = a.offset || 0;
    const limit = a.limit || 12;
    let q = ctx.admin
      .from('assets')
      .select(ASSET_COLUMNS)
      .in(
        'workspace_id',
        ws.map((w) => w.id),
      )
      .eq('archived', false)
      .order('created_at', { ascending: false })
      // One more than asked for, to tell whether there's a next page.
      .range(offset, offset + limit);
    if (a.kind) q = q.eq('kind', a.kind);
    q = libraryMatch(q, a.query, a.exact);
    const found = take(await q);
    const more = found.length > limit;
    const rows = await withLengths(ctx.admin, found.slice(0, limit));
    const urls = await signed(ctx, rows);
    const files = rows.map((r) => ({
      asset_id: r.id,
      name: r.name,
      kind: r.kind,
      mime_type: r.mime_type,
      ...G.fileFacts(r),
      prompt: r.prompt ? clip(r.prompt, 300) : null,
      created_at: r.created_at,
      workspace_id: r.workspace_id,
      url: urls.get(r.id),
    }));
    return toolResult(
      files.length
        ? files
            .map(
              (f) =>
                `- ${motionWord(f)} “${clip(f.name, 80)}” [${f.asset_id}]${G.factsLine(f) ? ` · ${G.factsLine(f)}` : ''} · ${f.created_at.slice(0, 10)} · ${f.url}`,
            )
            .join('\n') +
            `\nLinks last an hour.${more ? ` There are more: call again with offset ${offset + limit}.` : ''}`
        : more
          ? `None of these can be listed. There are more: call again with offset ${offset + limit}.`
          : 'Nothing found.',
      { files, ...(more ? { next_offset: offset + limit } : {}) },
    );
  },
  // The workspaces' skills (server/workspaceSkills.js), as Fil's own agents
  // read them (agentReads.js): those turned on.
  async list_skills(ctx, a) {
    const ws = a.workspace_id
      ? [await pickWorkspace(ctx, a.workspace_id)]
      : await workspacesOf(ctx);
    const all = (
      await Promise.all(
        ws.map(async (w) =>
          (await agentSkills(ctx.admin, w.id)).map((s) => ({ s, w })),
        ),
      )
    ).flat();
    const on = all.filter(({ s }) => s.enabled);
    const off = all.length - on.length;
    const skills = on.map(({ s, w }) => ({
      name: s.name,
      description: s.description,
      workspace_id: w.id,
      workspace: w.name,
      from: sourceWords(s.source) || null,
      files: (s.files || []).map((f) => f.path),
    }));
    const where = ws.length === 1 ? ws[0].name : 'Your workspaces';
    const lines = skills.map(
      (k) =>
        `- ${k.name}${ws.length > 1 ? ` (${clip(k.workspace, 40)})` : ''}: ${clip(k.description, 300)}${k.files.length > 1 ? ` · ${plural(k.files.length, 'file')}` : ''}`,
    );
    return toolResult(
      [
        skills.length
          ? `${lines.join('\n')}\nRead one with read_skill before work its description fits.`
          : `${where} ${ws.length === 1 ? 'has' : 'have'} no skills turned on.`,
        off
          ? `${plural(off, 'skill')} turned off there ${off === 1 ? 'isn’t' : 'aren’t'} listed.`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
      { skills },
    );
  },
  async read_skill(ctx, a) {
    const want = String(a.name || '')
      .trim()
      .toLowerCase();
    const ws = a.workspace_id
      ? [await pickWorkspace(ctx, a.workspace_id)]
      : await workspacesOf(ctx);
    const found = (
      await Promise.all(
        ws.map(async (w) =>
          (await agentSkills(ctx.admin, w.id))
            .filter((s) => s.name === want)
            .map((s) => ({ s, w })),
        ),
      )
    ).flat();
    if (!found.length)
      throw new ToolError(
        `There’s no skill called “${clip(a.name, 64)}” in ${ws.length === 1 ? ws[0].name : 'your workspaces'}. list_skills lists them.`,
      );
    const on = found.filter(({ s }) => s.enabled);
    if (!on.length)
      throw new ToolError(
        `${found[0].s.name} is turned off in Fil, so agents don’t read it.`,
      );
    if (on.length > 1)
      throw new ToolError(
        `A skill called ${want} is in ${on.map(({ w }) => `${w.name} [${w.id}]`).join(' and ')}: give its workspace_id.`,
      );
    const { s, w } = on[0];
    const r = await readsFor({ admin: ctx.admin, skills: [s] }).run({
      name: 'read_skill',
      input: {
        name: s.name,
        ...(a.file ? { file: a.file } : {}),
        ...(Number.isInteger(a.from) ? { from: a.from } : {}),
      },
    });
    const parts =
      typeof r.content === 'string'
        ? [{ type: 'text', text: r.content }]
        : r.content;
    const text = parts
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
    if (r.is_error) throw new ToolError(text);
    // A picture in the skill comes as one.
    const images = parts
      .filter((b) => b.type === 'image')
      .map((b) => ({ data: b.source.data, mimeType: b.source.media_type }));
    return toolResult(
      text,
      { name: s.name, workspace_id: w.id, file: a.file || 'SKILL.md' },
      images,
    );
  },
  async add_prompt(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g: all, lib } = await loadCanvas(ctx, canvas);
    const targets = (a.into || []).map((id) => nodeIn(all, id, lib));
    // On the page asked for, else the page of what it feeds.
    const { g, page, sheet } = landing(all, a.page, targets);
    const first = targets[0];
    const h = G.rectOf({ kind: 'text', c: { text: a.text } }).h;
    // A spot the agent asked for, or the nearest free one below it.
    const [x, y] =
      a.x != null && a.y != null
        ? G.freeSpot(g, a.x, a.y, G.NODE_W.text, h)
        : first
          ? G.freeSpot(
              g,
              first.x - G.NODE_W.text - G.LINK_GAP,
              first.y + G.GRID * 2,
              G.NODE_W.text,
              h,
            )
          : G.freeSpot(g, ...G.belowAll(g), G.NODE_W.text, h);
    const id = crypto.randomUUID();
    const content = {
      type: 'note',
      name: clip(a.name || '', 60) || 'Prompt',
      text: a.text,
      medium: first && G.OUTPUTS.includes(first.kind) ? first.kind : 'auto',
      x,
      y,
      w: G.NODE_W.text,
      z: G.maxZ(g) + 1,
      via: ctx.client,
      ...noteOf(a),
      ...sheet,
    };
    const n = adopt(g, id, content);
    const links = targets.map((t) => linksInto(g, lib, [n], t));
    await addItems(ctx, canvas, [
      { id, content },
      ...links.flatMap((l) => l.items),
    ]);
    const skipped = links.flatMap((l) => l.skipped);
    await noted(
      ctx,
      canvas,
      all,
      `Added prompt “${clip(a.text, 120)}”${targets.length ? ` into ${targets.map((t) => `“${t.name}”`).join(', ')}` : ''}`,
      { tool: 'add_prompt' },
    );
    return toolResult(
      [
        `Added prompt “${content.name}” [${id}]${onWords(all, page)}${targets.length ? ` feeding ${targets.map((t) => `“${t.name}”`).join(', ')}` : ''}.`,
        ...skipped,
      ].join('\n'),
      { node_id: id, skipped },
    );
  },
  async add_document(ctx, a) {
    // A calculator (src/backend/calc.js): its lines, each worked out.
    if (a.calculator)
      return addDoc(ctx, a, {
        name: a.name.replace(/\.(md|markdown|txt)$/i, '') || CALC_NAME,
        text: a.text,
        what: 'calculator',
        tool: 'add_document',
        w: 340,
        calc: true,
      });
    // A table (src/backend/table.js): its Markdown table, each column as
    // wide as its words.
    if (a.table) {
      const t = readTable(a.text);
      const L = layoutOf({ cols: fitCols(t) }, t);
      return addDoc(ctx, a, {
        name: a.name.replace(/\.(md|markdown|txt|csv)$/i, '') || TABLE_NAME,
        text: writeTable(t),
        what: 'table',
        tool: 'add_document',
        w: L.cols.reduce((x, y) => x + y, 0),
        fields: { table: true, ...layoutFields(L) },
      });
    }
    return addDoc(ctx, a, {
      name: /\.\w{1,8}$/.test(a.name) ? a.name : `${a.name}.md`,
      text: a.text,
      what: 'document',
      tool: 'add_document',
    });
  },
  async add_skill(ctx, a) {
    const text = `---\nname: ${a.name}\ndescription: ${a.description.replace(/\s+/g, ' ').trim()}\n---\n\n${a.instructions.trim()}\n`;
    return addDoc(ctx, a, {
      name: `${a.name} SKILL.md`,
      text,
      what: 'skill',
      tool: 'add_skill',
      w: 320,
    });
  },
  async add_file(ctx, a) {
    if (!a.asset_id === !a.url)
      throw new ToolError('Give either asset_id or url.');
    const until = Date.now() + PDF_READ_FOR;
    const canvas = await openCanvas(ctx, a.canvas_id);
    let asset,
      read = null,
      motion = null;
    if (a.asset_id) {
      asset = take(
        await ctx.admin
          .from('assets')
          .select(ASSET_COLUMNS)
          .eq('id', a.asset_id)
          .maybeSingle(),
      );
      if (
        !asset ||
        asset.workspace_id !== canvas.workspace_id ||
        asset.archived
      )
        throw new ToolError(
          'That file isn’t in this canvas’s workspace (or it’s in the trash).',
        );
    } else
      ({
        asset,
        read,
        motion = null,
      } = await importFile(ctx, canvas.workspace_id, a.url, a.name, { until }));
    if (asset.kind === 'pdf')
      return addPdf(ctx, canvas, asset, a, { read, until });
    await withLengths(ctx.admin, [asset]);
    const { g: all, lib } = await loadCanvas(ctx, canvas);
    lib.assets.set(asset.id, asset);
    const targets = (a.into || []).map((id) => nodeIn(all, id, lib));
    const { g, page, sheet } = landing(all, a.page, targets);
    const first = targets[0];
    const [x, y] =
      a.x != null && a.y != null
        ? G.freeSpot(g, a.x, a.y, G.NODE_W.asset, G.EST_H.asset)
        : first
          ? G.freeSpot(
              g,
              first.x - G.NODE_W.asset - G.LINK_GAP,
              first.y,
              G.NODE_W.asset,
              G.EST_H.asset,
            )
          : G.freeSpot(g, ...G.belowAll(g), G.NODE_W.asset, G.EST_H.asset);
    const id = crypto.randomUUID();
    const content = {
      type: 'asset',
      assetId: asset.id,
      name: clip(a.name || asset.name, 60),
      x,
      y,
      w: G.NODE_W.asset,
      z: G.maxZ(g) + 1,
      via: ctx.client,
      ...noteOf(a),
      ...sheet,
    };
    const n = adopt(g, id, content);
    const links = targets.map((t) => linksInto(g, lib, [n], t));
    await addItems(ctx, canvas, [
      { id, content },
      ...links.flatMap((l) => l.items),
    ]);
    await noted(
      ctx,
      canvas,
      all,
      `Added ${motionWord(asset)} “${clip(content.name, 80)}”`,
      { tool: 'add_file' },
    );
    // A Lottie's size, frame rate and length, when it was just read.
    const facts = { ...G.fileFacts(asset), ...(motion?.facts || {}) };
    const said = G.factsLine(facts);
    return toolResult(
      [
        `Added ${motionWord(asset)} “${content.name}”${said ? ` (${said})` : ''} as node ${id}${onWords(all, page)} (library file ${asset.id})${isMotionAsset(asset) ? ': it plays on the canvas; read_file reads a Lottie’s JSON, and write_file saves a changed one' : ''}.`,
        ...links.flatMap((l) => l.skipped),
      ].join('\n'),
      { node_id: id, asset_id: asset.id, kind: asset.kind, ...facts },
    );
  },
  async upload_file(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    if (a.drive != null) return uploadToDrive(ctx, canvas, a);
    if (a.page != null)
      throw new ToolError(
        'page goes with drive: the page a new Drive goes on. add_file puts an uploaded file on a page.',
      );
    const address = `${ctx.origin}/mcp/upload/${seal(
      {
        t: 'upload',
        u: ctx.user.id,
        w: canvas.workspace_id,
        c: canvas.id,
        k: ctx.key?.id || null,
      },
      UPLOAD_FOR,
    )}/`;
    const most = VIDEO_MAX;
    const small = MAX_UPLOAD;
    return toolResult(
      [
        `Send each file to this address within the hour, as many as you like (curl adds the file’s name to the address):`,
        `curl -sS -T <file> "${address}"`,
        `Each answers with JSON holding its asset_id (and for audio and video, its format and length in seconds; for a PDF, its pages; for a Lottie, its size, frame rate and length). Then add_file with canvas_id ${canvas.id} and that asset_id puts it on the canvas (a PDF as a document showing its pages, its text read for prompts; a Lottie or Rive animation as a node that plays it).`,
        `This way takes files up to ${mb(small)}: ${TAKES}. Files are known by their bytes, not their names, and kept as they are, with their names.`,
        `Larger audio, video, GLB models, PDFs and Lottie and Rive animations, up to ${mb(most)} each, go straight to storage, in three steps:`,
        `curl -sS -X POST "${address}<file name>?direct=1"   (answers with upload_url, content_type and finish_url)`,
        `curl -sS -T <file> -H "Content-Type: <content_type>" "<upload_url>"`,
        `curl -sS -X POST "<finish_url>"   (answers with its asset_id)`,
      ].join('\n'),
      {
        upload_url: address,
        canvas_id: canvas.id,
        limits: {
          image_bytes: small,
          audio_bytes: most,
          video_bytes: most,
          model_bytes: most,
          pdf_bytes: most,
          direct_above_bytes: MAX_UPLOAD,
        },
      },
    );
  },
  async add_node(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const made = await placeGenNode(ctx, canvas, g, lib, a);
    let price = null;
    if (!G.planOf(g, lib, made.n).issue) {
      try {
        const { body } = await requestFor(ctx, canvas, g, lib, made.n);
        price = (
          await studio(() =>
            generation(ctx.admin, ctx.admin, ctx.user, {
              ...body,
              action: 'quote',
            }),
          )
        ).maximum;
      } catch {
        /* priced when it runs */
      }
    }
    await noted(
      ctx,
      canvas,
      g,
      `Added ${G.KLABEL[a.kind].toLowerCase()} node “${made.n.name}” · ${made.model.name}`,
      { tool: 'add_node' },
    );
    return toolResult(
      [
        `Added “${made.n.name}” [${made.n.id}]${onWords(g, made.page)} · ${made.model.name}, waiting for Generate${price != null ? `: a run costs up to ${money(price)}` : ''}.`,
        ...made.notes,
      ].join('\n'),
      {
        node_id: made.n.id,
        model: made.model.id,
        cents: price,
        notes: made.notes,
      },
    );
  },
  async add_nodes(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const list = a.nodes || [],
      wanted = a.links || [];
    if (!list.length) throw new ToolError('Give at least one node.');
    if (list.length > 60 || wanted.length > 120)
      throw new ToolError('One call takes up to 60 nodes and 120 links.');
    const { g: all, lib } = await loadCanvas(ctx, canvas);
    // All on one page: the one asked for, else the page of the nodes
    // already there they're wired to, else the home page.
    const named = new Set(list.map((x) => x?.ref).filter((r) => r != null));
    const near = [...new Set(wanted.flatMap((l) => [l?.from, l?.to]))]
      .filter((r) => !named.has(r) && uuid(r) && all.byId.has(r))
      .map((id) => all.byId.get(id));
    const { g, page, sheet } = landing(all, a.page, near);
    // Library files, checked in one read.
    const fileIds = [
      ...new Set(list.filter((x) => x?.type === 'file').map((x) => x.asset_id)),
    ];
    if (fileIds.some((id) => !uuid(id)))
      throw new ToolError('Each file needs the asset_id of a library file.');
    const files = fileIds.length
      ? take(
          await ctx.admin
            .from('assets')
            .select(ASSET_COLUMNS)
            .in('id', fileIds)
            .eq('workspace_id', canvas.workspace_id),
        ).filter((f) => !f.archived)
      : [];
    await withLengths(ctx.admin, files);
    for (const f of files) lib.assets.set(f.id, f);
    // A PDF is a document showing it, as add_file makes one: read first,
    // all at once.
    const until = Date.now() + PDF_READ_FOR;
    const pdfs = new Map(
      await Promise.all(
        files
          .filter((f) => f.kind === 'pdf')
          .map(async (f) => [f.id, await pdfDoc(ctx, canvas, f, { until })]),
      ),
    );
    const refs = new Map(),
      items = [],
      notes = [],
      made = [];
    // Nodes without a position go in rows of four under what's there.
    const [x0, y0] = G.belowAll(g);
    let auto = 0,
      rowY = y0,
      rowH = 0;
    for (const [i, x] of list.entries()) {
      const at = `nodes[${i}]`;
      if (!x || typeof x !== 'object')
        throw new ToolError(`${at} isn’t a node.`);
      if (x.ref != null && refs.has(x.ref))
        throw new ToolError(`${at}: ref “${x.ref}” is used twice.`);
      let content;
      if (x.type === 'prompt') {
        if (typeof x.text !== 'string' || !x.text.trim())
          throw new ToolError(`${at}: a prompt needs text.`);
        if (x.text.length > PROMPT_TEXT_MAX)
          throw new ToolError(
            `${at}: a prompt holds up to ${PROMPT_TEXT_MAX.toLocaleString('en-US')} characters. Make it a document.`,
          );
        content = {
          type: 'note',
          name: clip(x.name || '', 60) || 'Prompt',
          text: x.text,
          medium: 'auto',
          w: G.NODE_W.text,
        };
      } else if (x.type === 'document') {
        if (typeof x.text !== 'string' || !x.name)
          throw new ToolError(`${at}: a document needs a name and text.`);
        const name = /\.\w{1,8}$/.test(x.name) ? x.name : `${x.name}.md`;
        const about = {
          name: clip(name, 80),
          mime: /\.(md|markdown)$/i.test(name) ? 'text/markdown' : 'text/plain',
        };
        content = {
          type: 'doc',
          ...about,
          ...(await docTextOf(ctx, canvas, null, x.text, about)),
          w: G.NODE_W.doc,
        };
      } else if (x.type === 'file') {
        const f = lib.assets.get(x.asset_id);
        if (!f || f.workspace_id !== canvas.workspace_id || f.archived)
          throw new ToolError(
            `${at}: ${x.asset_id} isn’t in this canvas’s workspace (or it’s in the trash).`,
          );
        content = pdfs.has(f.id)
          ? {
              ...pdfs.get(f.id).content,
              ...(x.name ? { name: clip(x.name, 120) } : {}),
              w: G.NODE_W.doc,
            }
          : {
              type: 'asset',
              assetId: f.id,
              name: clip(x.name || f.name, 60),
              w: G.NODE_W.asset,
            };
      } else if (x.type === 'node') {
        if (!G.OUTPUTS.includes(x.kind))
          throw new ToolError(
            `${at}: a node needs a kind (image, video, 3d, code or audio).`,
          );
        const model = modelAsked(
          x.kind,
          x.model,
          undefined,
          x.prompt,
          x.format,
        );
        const asked = bestAsked(settingsOf({ ...x, model: model.id }), x);
        content = G.freshNode(all, x.kind, asked, {
          ...(x.name ? { name: clip(x.name, 60) } : {}),
          prompt: x.prompt || '',
        });
        notes.push(
          ...settingNotes(model, asked, settingsFor(model, asked)).map(
            (t) => `${x.ref || at}: ${t}`,
          ),
        );
      } else
        throw new ToolError(
          `${at}: type must be prompt, document, file or node.`,
        );
      Object.assign(content, { via: ctx.client, ...noteOf(x), ...sheet });
      fits(content);
      const kind = G.kindOf(content);
      const h = G.rectOf({ kind, c: content }).h;
      let px, py;
      if (x.x != null && x.y != null)
        [px, py] = G.freeSpot(g, x.x, x.y, content.w, h);
      else {
        if (auto && auto % 4 === 0) {
          rowY += rowH + G.LINK_GAP;
          rowH = 0;
        }
        px =
          x0 + (auto % 4) * (Math.max(...Object.values(G.NODE_W)) + G.LINK_GAP);
        py = rowY;
        rowH = Math.max(rowH, h);
        auto++;
      }
      Object.assign(content, {
        x: G.snap(px),
        y: G.snap(py),
        z: G.maxZ(all) + 1,
      });
      const id = crypto.randomUUID();
      adopt(g, id, content);
      rejoin(all, g, page);
      if (x.ref != null) refs.set(x.ref, id);
      items.push({ id, content });
      made.push({
        ref: x.ref ?? null,
        node_id: id,
        type: x.type,
        name: content.name,
      });
      if (content.pdfId)
        notes.push(`${x.ref ?? at}: ${pdfSaid(pdfs.get(content.pdfId).read)}`);
    }
    // Links, by ref or by the id of a node already there; prompts wired
    // into a generation node make what it makes.
    const fresh = new Set(items.map((i) => i.id));
    const existing = [];
    const skipped = [];
    let linked = 0;
    for (const [i, l] of wanted.entries()) {
      const end = (r) => refs.get(r) || (uuid(r) && g.byId.has(r) ? r : null);
      const from = end(l?.from),
        to = end(l?.to);
      if (!from || !to) {
        skipped.push(
          `links[${i}]: there’s no node “${!from ? l?.from : l?.to}”.`,
        );
        continue;
      }
      const src = g.byId.get(from),
        dst = g.byId.get(to);
      const done = linksInto(g, lib, [src], dst);
      items.push(...done.items);
      linked += done.items.length;
      skipped.push(...done.skipped);
      if (
        done.items.length &&
        src.kind === 'text' &&
        G.OUTPUTS.includes(dst.kind) &&
        (!src.c.medium || src.c.medium === 'auto')
      ) {
        if (fresh.has(src.id)) src.c.medium = dst.kind;
        else existing.push([src, dst]);
      }
    }
    for (let i = 0; i < items.length; i += 100)
      await addItems(ctx, canvas, items.slice(i, i + 100));
    for (const [src, dst] of existing)
      await promptsFollow(ctx, canvas, [src], dst);
    await noted(
      ctx,
      canvas,
      all,
      `Added ${plural(made.length, 'node')} and ${plural(linked, 'link')} at once`,
      { tool: 'add_nodes' },
    );
    return toolResult(
      [
        `Added ${plural(made.length, 'node')} and ${plural(linked, 'link')} to “${canvas.name}”${onWords(all, page)}: ${canvas.url}`,
        ...made.map(
          (m) =>
            `- ${m.ref != null ? `${m.ref} → ` : ''}${m.type} “${m.name}” [${m.node_id}]`,
        ),
        ...notes,
        ...skipped,
      ].join('\n'),
      { nodes: made, links: linked, skipped, notes },
    );
  },
  async connect(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const to = nodeIn(g, a.to, lib);
    const from = a.from.map((id) => nodeIn(g, id, lib));
    const { items, skipped } = linksInto(g, lib, from, to);
    if (items.length) await addItems(ctx, canvas, items);
    await promptsFollow(
      ctx,
      canvas,
      from.filter((f) => items.some((i) => i.content.from === f.id)),
      to,
    );
    if (items.length)
      await noted(
        ctx,
        canvas,
        g,
        `Connected ${from.map((f) => `“${f.name}”`).join(', ')} into “${to.name}”`,
        { tool: 'connect' },
      );
    return toolResult(
      [
        items.length
          ? `Connected ${plural(items.length, 'link')} into “${to.name}”.`
          : 'No new links.',
        ...skipped,
      ].join('\n'),
      { links: items.map((i) => i.id), skipped },
    );
  },
  async update_node(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const section = g.sections.find((s) => s.id === a.node_id);
    // Moved to another page last, after any other change on this one.
    if (a.page != null) {
      const x = section || nodeIn(g, a.node_id);
      const page = pageNamed(g, a.page);
      const { page: _, ...rest } = a;
      const more = Object.entries(rest).some(
        ([k, v]) => v != null && !['canvas_id', 'node_id'].includes(k),
      );
      const before = more ? await RUN.update_node(ctx, rest) : null;
      const now = before ? (await loadCanvas(ctx, canvas)).g : g;
      const was =
        now.pages.find((p) => p.id === x.sheet) || homePage(now.pages);
      const it = now.sections.find((s) => s.id === x.id) || now.byId.get(x.id);
      const moved =
        it && it.sheet !== page.id
          ? await toPage(ctx, canvas, now, it, page)
          : null;
      if (moved)
        await noted(
          ctx,
          canvas,
          now,
          `Moved ${section ? 'the section ' : ''}“${x.name}” to the page “${page.name}”`,
          { tool: 'update_node' },
        );
      const others = moved ? moved.nodes.filter((id) => id !== x.id).length : 0;
      return toolResult(
        [
          before?.content[0].text,
          moved
            ? `Moved ${section ? `the section “${x.name}”${others ? ` and ${plural(others, 'node')} in it` : ''}` : `“${x.name}”${others ? ` and ${plural(others, 'part')} of its site` : ''}`} from “${was.name}” to the page “${page.name}”, where ${section || others ? 'they keep their places' : 'it keeps its place'}${moved.cut.length ? `. Cut ${plural(moved.cut.length, 'link')} to what stays on “${was.name}”: a link joins two nodes on one page` : ''}.`
            : `“${x.name}” is on the page “${page.name}” already.`,
        ]
          .filter(Boolean)
          .join('\n'),
        {
          ...(before?.data || { node_id: x.id }),
          page: page.id,
          moved_to_page: moved ? [...moved.sections, ...moved.nodes] : [],
          links_cut: moved ? moved.cut : [],
        },
      );
    }
    if (section) return updateSection(ctx, canvas, g, section, a);
    const n = nodeIn(g, a.node_id);
    if (a.height != null)
      throw new ToolError(
        `Only a section has a height: “${n.name}” is as tall as what it shows.`,
      );
    if (a.icon != null)
      throw new ToolError(`Only a section has an icon: “${n.name}” is a node.`);
    const gen = G.OUTPUTS.includes(n.kind);
    const asked = settingsOf(a);
    if (!gen && (a.prompt != null || Object.keys(asked).length || a.pick))
      throw new ToolError(
        `“${n.name}” isn’t a generation node: change its text or name instead.`,
      );
    if (gen && a.text != null)
      throw new ToolError(
        `“${n.name}” is a generation node: set its prompt, not text.`,
      );
    if (n.kind === 'asset' && a.text != null)
      throw new ToolError('A file’s node has no text.');
    if (a.pick && !G.infoOf(n, lib).outputs.some((o) => o.id === a.pick))
      throw new ToolError(`That file isn’t one of “${n.name}”’s outputs.`);
    if (a.match_pages != null && n.kind !== 'code')
      throw new ToolError(
        `Only a code node matches the pages fed into it: “${n.name}” isn’t one.`,
      );
    const fields = {};
    let notes = [];
    // A code node fed pages makes a new page in their look, or edits the
    // one wired in (canvasGraph.js `fresh`, src/backend's c.match).
    if (a.match_pages != null) {
      fields.match = !!a.match_pages;
      notes.push(
        a.match_pages
          ? 'Its next run makes a new page in the look of the pages fed into it, not an edit of them.'
          : 'Its next run edits the page wired into it.',
      );
    }
    if (a.name != null) fields.name = clip(a.name, 80);
    if (a.text != null && n.kind === 'doc')
      Object.assign(fields, await tableTextOf(ctx, canvas, n.c, a.text));
    else if (a.text != null) {
      if (a.text.length > PROMPT_TEXT_MAX)
        throw new ToolError(
          `A prompt holds up to ${PROMPT_TEXT_MAX.toLocaleString('en-US')} characters: put longer text in a document.`,
        );
      fields.text = a.text;
    }
    if (a.prompt != null) fields.prompt = a.prompt;
    if (a.note != null) fields.note = a.note.trim() || null;
    if (a.pick) fields.pick = a.pick;
    if (a.x != null) fields.x = G.snap(a.x);
    if (a.y != null) fields.y = G.snap(a.y);
    if (a.width != null)
      fields.w = Math.round(Math.min(560, Math.max(200, a.width)));
    if (gen && Object.keys(asked).length) {
      const model = modelAsked(n.kind, asked.model ?? n.c.model);
      const set = settingsFor(model, { ...n.c, ...asked });
      Object.assign(
        fields,
        { model: model.id },
        Object.fromEntries(
          Object.entries(set).filter(([, v]) => v !== undefined),
        ),
      );
      if (asked.ar && model.ar?.includes(asked.ar)) fields.arSet = true;
      notes = settingNotes(model, asked, set);
    }
    // A camera recording's teleprompter script (video/recNode.js rec.script),
    // which the recorder reads.
    if (a.script_doc != null || a.script_text != null) {
      if (n.kind !== 'asset' || n.c.rec?.of !== 'camera')
        throw new ToolError(
          `Only a camera recording has a teleprompter script: “${n.name}” isn’t one.`,
        );
      if (a.script_doc != null && a.script_text != null)
        throw new ToolError('Give script_doc or script_text, not both.');
      if (a.script_doc != null) {
        const d = g.byId.get(a.script_doc);
        if (!d || d.kind !== 'doc')
          throw new ToolError(
            'script_doc is the node_id of a document on this canvas.',
          );
        fields.rec = { ...n.c.rec, script: { doc: d.id } };
      } else
        fields.rec = {
          ...n.c.rec,
          script: a.script_text.trim()
            ? { text: a.script_text.slice(0, 50000) }
            : {},
        };
    }
    // A recording's clean voice (src/backend/video/recNode.js rec.auto,
    // server/cleanVoice.js): whether each new take is cleaned, and cleaning
    // its take now.
    const recording = n.kind === 'asset' && recOf(n.c);
    if ((a.clean_voice != null || a.clean_now) && !recording)
      throw new ToolError(
        `Only a voice, camera or screen recording has a clean voice: “${n.name}” isn’t one.`,
      );
    if (a.clean_voice != null) {
      const rec = fields.rec || n.c.rec;
      fields.rec = withAuto(
        rec,
        a.clean_voice
          ? Array.isArray(rec.auto)
            ? rec.auto
            : undefined
          : false,
      );
      notes.push(
        a.clean_voice
          ? 'Each new take is cleaned once it’s in (about $0.02 a minute).'
          : 'New takes aren’t cleaned now.',
      );
    }
    if (!Object.keys(fields).length && !a.clean_now)
      throw new ToolError('Nothing to change.');
    // A page of a site renamed: its address follows its name, and the
    // site's links to it follow it there.
    let moved = null;
    if (
      fields.name &&
      fields.name !== n.name &&
      roleOfNode(lib, n) === 'page'
    ) {
      const site = siteOf(g, lib, n);
      if (site.system && site.pages.some((p) => p.id === n.id)) {
        const from = siteSlug(site.pages, n);
        const renamed = site.pages.map((p) =>
          p.id === n.id ? { ...p, name: fields.name } : p,
        );
        const to = siteSlug(renamed, { ...n, name: fields.name });
        if (to === '' && from !== '')
          throw new ToolError(
            'The site’s home page is index.html: name this page something else.',
          );
        const taken =
          to !== from &&
          site.pages.find((p) => p.id !== n.id && siteSlug(renamed, p) === to);
        if (taken)
          throw new ToolError(
            `“${taken.name}” is at ${to || 'index'}.html already: name this page something else.`,
          );
        if (to !== from) moved = { site, from, to };
      }
    }
    if (Object.keys(fields).length) await patchItem(ctx, canvas, n.id, fields);
    // Its voice cleaned now, within max_cents.
    let cleaning = null;
    if (a.clean_now) {
      cleaning = await cleanRun(ctx, canvas, n, a);
      notes.push(cleaning.line);
    }
    if (moved) {
      const r = await relinkSite(
        ctx,
        canvas,
        n,
        [
          {
            id: n.id,
            from: moved.from,
            to: moved.to,
            fromName: n.name,
            toName: fields.name,
          },
        ],
        `Links to ${fields.name}`,
      );
      notes.push(
        `Its address is ${moved.to || 'index'}.html now${r.updated.length ? `, and the links to it on ${r.updated.join(', ')} follow` : ''}.`,
      );
    }
    if (Object.keys(fields).length)
      await noted(
        ctx,
        canvas,
        g,
        `Changed “${n.name}” (${Object.keys(fields)
          .filter(
            (k) =>
              !['size', 'arSet', 'textId', 'words', 'declined'].includes(k),
          )
          .join(', ')})`,
        { tool: 'update_node' },
      );
    if (cleaning?.job && !cleaning.again)
      await noted(ctx, canvas, g, `Cleaned “${n.name}”’s voice`, {
        tool: 'update_node',
        credits: cleaning.credits,
        jobId: cleaning.job,
      });
    return toolResult(
      [
        Object.keys(fields).length
          ? `Changed “${fields.name || n.name}”.`
          : `“${n.name}”:`,
        ...notes,
      ].join('\n'),
      {
        node_id: n.id,
        notes,
        ...(cleaning?.job
          ? { clean_job: cleaning.job, cents: cleaning.credits }
          : {}),
      },
    );
  },
  async remove_node(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g } = await loadCanvas(ctx, canvas);
    // A section goes alone: what it held stays where it is.
    const section = g.sections.find((s) => s.id === a.node_id);
    if (section) {
      await patchItem(ctx, canvas, section.id, {}, { remove: true });
      await noted(ctx, canvas, g, `Removed the section “${section.name}”`, {
        tool: 'remove_node',
      });
      return toolResult(
        `Removed the section “${section.name}”. What it held stays where it is.`,
        { removed: [section.id] },
      );
    }
    const n = nodeIn(g, a.node_id);
    const links = g.edges.filter((e) => e.from === n.id || e.to === n.id);
    for (const e of links)
      await patchItem(ctx, canvas, e.id, {}, { remove: true });
    await patchItem(ctx, canvas, n.id, {}, { remove: true });
    await noted(ctx, canvas, g, `Removed “${n.name}”`, {
      tool: 'remove_node',
    });
    return toolResult(
      `Removed “${n.name}” and ${plural(links.length, 'link')}. It’s in the Trash, with its results unless another node shows them, and comes back from there with its links.`,
      {
        removed: [n.id, ...links.map((e) => e.id)],
      },
    );
  },
  async add_section(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g: all } = await loadCanvas(ctx, canvas);
    // Nodes and sections to frame, by their ids.
    const ids = [...new Set(a.node_ids || [])];
    const held = ids.map(
      (id) => all.sections.find((s) => s.id === id) || nodeIn(all, id),
    );
    // On the page asked for, else the page of what it frames
    // (src/backend/canvasPages.js).
    const { g, page, sheet } = landing(all, a.page, held);
    const pad = a.padding ?? G.SECTION_PAD;
    let box;
    if (held.length) {
      box = G.sectionAround(
        held.map((x) => (x.kind === 'section' ? x : G.rectOf(x))),
        pad,
      );
      // A size asked for is the least it takes.
      if (a.width != null) box.w = Math.max(box.w, G.snap(a.width));
      if (a.height != null) box.h = Math.max(box.h, G.snap(a.height));
    } else {
      const w = a.width != null ? G.snap(a.width) : G.SECTION_W,
        h = a.height != null ? G.snap(a.height) : G.SECTION_H;
      const [x, y] =
        a.x != null && a.y != null ? [G.snap(a.x), G.snap(a.y)] : G.belowAll(g);
      box = {
        x,
        y,
        w: Math.max(G.SECTION_MIN_W, w),
        h: Math.max(G.SECTION_MIN_H, h),
      };
    }
    let name = clip(a.name || '', 80);
    if (!name) {
      let i = all.sections.length + 1;
      while (all.sections.some((s) => s.name === `Section ${i}`)) i++;
      name = `Section ${i}`;
    }
    const look = a.icon != null ? await sectionIconOf(ctx, canvas, a.icon) : {};
    const id = crypto.randomUUID();
    const content = {
      type: 'section',
      name,
      ...(look.icon || look.logo ? look : {}),
      ...box,
      ...sheet,
      via: ctx.client,
    };
    // Sections it sits in grow upward to keep their titles clear of its.
    const grown = G.roomAbove(g, box);
    await addItems(ctx, canvas, [{ id, content }]);
    for (const o of grown) {
      await patchItem(ctx, canvas, o.id, { y: o.y, h: o.h });
      Object.assign(
        g.sections.find((x) => x.id === o.id),
        { y: o.y, h: o.h },
      );
    }
    const s = { id, kind: 'section', c: content, name, sheet: page.id, ...box };
    g.sections.push(s);
    const inside = G.sectionHolds(g, s);
    await noted(
      ctx,
      canvas,
      all,
      `Added the section “${name}”${held.length ? ` around ${plural(held.length, 'node')}` : ''}`,
      { tool: 'add_section' },
    );
    const holds = inside.nodes.length + inside.sections.length;
    return toolResult(
      `Added the section “${name}” [${id}]${onWords(all, page)} at ${box.x}, ${box.y}, ${box.w} × ${box.h}, holding ${plural(inside.nodes.length, 'node')}${inside.sections.length ? ` and ${plural(inside.sections.length, 'section')}` : ''}.${holds ? ' Moving it with update_node moves them too.' : ''}${grown.length ? ` ${grown.map((o) => `“${o.name}”`).join(' and ')} grew upward to keep ${grown.length === 1 ? 'its title' : 'their titles'} clear of it.` : ''}`,
      {
        section: {
          id,
          name,
          icon: iconLine(content),
          x: box.x,
          y: box.y,
          width: box.w,
          height: box.h,
          nodes: inside.nodes.map((n) => n.id),
          sections: inside.sections.map((o) => o.id),
        },
      },
    );
  },
  /* A canvas's pages (src/backend/canvasPages.js), made,
     duplicated, renamed, reordered and deleted as the studio's Pages in
     Layers do (WorkspaceCanvas.jsx addSheet, copySheet, renameSheet,
     reorderSheet, deleteSheet, moveToSheet). Not a website's pages
     (add_page). */
  async add_canvas_page(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g } = await loadCanvas(ctx, canvas);
    const from = a.copy_of != null ? pageNamed(g, a.copy_of) : null;
    if (from && a.node_ids?.length)
      throw new ToolError(
        'copy_of copies a page with everything on it, and node_ids moves nodes to a new page: give one of them.',
      );
    // What it moves, checked before anything's made.
    const held = [...new Set(a.node_ids || [])].map(
      (id) => g.sections.find((s) => s.id === id) || nodeIn(g, id),
    );
    const name =
      a.name != null
        ? pageNameFor(g.pages, a.name)
        : from
          ? pageCopyName(g.pages, from.name)
          : nextPageName(g.pages);
    // What's copied: everything on the page, as Duplicate page does.
    let copies = [];
    if (from) {
      const all = await savedItems(ctx, canvas);
      // Not the agents' logs (record): each keeps one, found by its client.
      const items = [...itemsOnPage(all, pagesIn(all), from.id)]
        .filter((id) => !all.get(id).agentLog)
        .map((id) => ({ id, content: all.get(id) }));
      if (items.length > PAGE_COPY_MAX)
        throw new ToolError(
          `“${from.name}” holds ${plural(items.length, 'item')} (nodes, sections, links and notes), more than an agent copies at once (${PAGE_COPY_MAX}). Duplicate page in Fil copies it (right-click it in Layers), or copy_of a smaller page.`,
        );
      copies = pastedItems(
        { canvas: canvas.id, items },
        { newId: () => crypto.randomUUID(), canvas: canvas.id },
      );
    }
    // After the page it copies, else last, then where position says.
    const made = newPageItems(g.pages, name, from?.id ?? null, () =>
      crypto.randomUUID(),
    );
    const id = made.at(-1)[0];
    const homeMade = made.length > 1 ? made[0] : null;
    await addItems(
      ctx,
      canvas,
      made.map(([x, content]) => ({ id: x, content })),
    );
    let pages = pagesIn(
      new Map([
        ...g.pages
          .filter((p) => p.id)
          .map((p) => [p.id, { type: SHEET, ...p }]),
        ...made,
      ]),
    );
    if (a.position != null) {
      const moves = pageMoves(pages, id, a.position - 1);
      for (const [pid, rank] of moves)
        await patchItem(ctx, canvas, pid, { rank });
      if (moves.length)
        pages = pagesIn(
          new Map(
            pages.map((p) => [
              p.id,
              {
                type: SHEET,
                ...p,
                rank: moves.find(([x]) => x === p.id)?.[1] ?? p.rank,
              },
            ]),
          ),
        );
    }
    // The copies, on it; a drawing's on a board of its own, its marks
    // copied from the original's when the canvas is next open
    // (WorkspaceCanvas.jsx fork).
    let copied = { nodes: 0, sections: 0, links: 0 };
    if (copies.length) {
      const out = copies.map((it) => ({
        id: it.id,
        content:
          it.content.type === 'edge'
            ? it.content
            : { ...it.content, sheet: id },
      }));
      // Sections, nodes, then links and notes, a few hundred at a time.
      for (let i = 0; i < out.length; i += 200)
        await addItems(ctx, canvas, out.slice(i, i + 200));
      for (const i of out)
        if (i.content.type === 'edge') copied.links++;
        else if (i.content.type === 'section') copied.sections++;
        else if (NODE_TYPES.includes(i.content.type)) copied.nodes++;
    }
    // What it moves there, as Move to page does: a section with what it
    // holds, a Website node with its pages and parts.
    const moved = { nodes: new Set(), sections: new Set(), cut: new Set() };
    let now = g;
    if (held.length) {
      now = (await loadCanvas(ctx, canvas)).g;
      const page = now.pages.find((p) => p.id === id);
      for (const x of held) {
        if (moved.nodes.has(x.id) || moved.sections.has(x.id)) continue;
        const it =
          now.sections.find((s) => s.id === x.id) || now.byId.get(x.id);
        if (!it) continue;
        const r = await toPage(ctx, canvas, now, it, page);
        r.nodes.forEach((y) => moved.nodes.add(y));
        r.sections.forEach((y) => moved.sections.add(y));
        r.cut.forEach((y) => moved.cut.add(y));
        // On it now, for the next one's links.
        for (const y of [...r.nodes, ...r.sections]) {
          const n = now.byId.get(y) || now.sections.find((s) => s.id === y);
          if (n) n.sheet = id;
        }
        now.edges = now.edges.filter((e) => !r.cut.includes(e.id));
      }
    }
    await noted(
      ctx,
      canvas,
      now,
      from
        ? `Duplicated the page “${from.name}” as “${name}”`
        : `Added the page “${name}”`,
      { tool: 'add_canvas_page' },
    );
    const link = pageLink(ctx, canvas, pages, id);
    return toolResult(
      [
        `Added the page “${name}” [${id}] to “${canvas.name}”, ${pageSpot(pages, id)}: ${link}`,
        homeMade &&
          `The canvas had one page; it’s now “${homeMade[1].name}” [${homeMade[0]}], the home page, with everything that was on the canvas.`,
        from &&
          (copies.length
            ? `It’s a copy of “${from.name}” with ${[plural(copied.nodes, 'node'), copied.sections && plural(copied.sections, 'section'), copied.links && plural(copied.links, 'link')].filter(Boolean).join(', ')}, each where it was; the copies keep the originals’ results and settings.`
            : `It’s a copy of “${from.name}”, which is empty.`),
        held.length &&
          `Moved ${[moved.sections.size && plural(moved.sections.size, 'section'), plural(moved.nodes.size, 'node')].filter(Boolean).join(' and ')} to it, where they keep their places${moved.cut.size ? `. Cut ${plural(moved.cut.size, 'link')} to what stayed behind: a link joins two nodes on one page` : ''}.`,
        `Add to it with page "${id}" on add_prompt, add_node, add_nodes and the other tools that add nodes; update_node with page moves a node or a section to it.`,
      ]
        .filter(Boolean)
        .join('\n'),
      {
        page: {
          id,
          name,
          position: pages.findIndex((p) => p.id === id) + 1,
          link,
        },
        pages: pages.map((p) => ({ id: p.id, name: p.name, home: p.home })),
        ...(from
          ? {
              copied_from: from.id,
              copies: copies
                .filter((c) => c.content.type !== 'edge')
                .map((c) => ({ id: c.id, from: c.from })),
            }
          : {}),
        ...(held.length
          ? {
              moved_to_page: [...moved.sections, ...moved.nodes],
              links_cut: [...moved.cut],
            }
          : {}),
      },
    );
  },
  async update_canvas_page(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g } = await loadCanvas(ctx, canvas);
    const p = pageNamed(g, a.page);
    if (a.remove) {
      if (a.name != null || a.position != null)
        throw new ToolError(
          'remove deletes the page: leave name and position out.',
        );
      if (g.pages.length < 2)
        throw new ToolError(
          `“${p.name}” is this canvas’s only page, and a canvas keeps one at least.`,
        );
      const all = await savedItems(ctx, canvas);
      const list = pagesIn(all);
      const gone = itemsOnPage(all, list, p.id);
      const nodes = [...gone].filter((x) =>
        NODE_TYPES.includes(all.get(x)?.type),
      );
      // Fil asks first when it holds nodes; so does this.
      if (nodes.length && a.nodes_to_trash !== nodes.length)
        return toolResult(
          `Nothing deleted yet. “${p.name}” holds ${plural(nodes.length, 'node')}, which go to the Trash with it, as Delete page does in Fil (it asks first). Make sure the user wants that, then call again with nodes_to_trash: ${nodes.length}.`,
          { deleted: false, page: p.id, nodes: nodes.length },
        );
      // Links from it to another page go too.
      for (const [x, c] of all)
        if (c.type === 'edge' && (gone.has(c.from) || gone.has(c.to)))
          gone.add(x);
      const ids = [...gone];
      for (let i = 0; i < ids.length; i += 8)
        await Promise.all(
          ids.slice(i, i + 8).map((x) =>
            patchItem(ctx, canvas, x, {}, { remove: true }).catch((e) => {
              if (!(e instanceof ToolError)) throw e;
            }),
          ),
        );
      await patchItem(ctx, canvas, p.id, {}, { remove: true });
      // The home page's place goes to the page beside it.
      const i = list.findIndex((x) => x.id === p.id);
      const next = list[i + 1] || list[i - 1];
      if (p.home) await patchItem(ctx, canvas, next.id, { home: true });
      await noted(ctx, canvas, g, `Deleted the page “${p.name}”`, {
        tool: 'update_canvas_page',
      });
      const left = list
        .filter((x) => x.id !== p.id)
        .map((x) => ({ ...x, home: p.home ? x.id === next.id : x.home }));
      return toolResult(
        `Deleted the page “${p.name}”${nodes.length ? ` and its ${plural(nodes.length, 'node')}, which are in the Trash, with their results unless another node shows them; the person can restore them from there` : ''}.${p.home ? ` “${next.name}” is the home page now.` : ''} Pages: ${left.map((x) => `“${x.name}” [${x.id}]`).join(', ')}.`,
        {
          deleted: true,
          page: p.id,
          removed: ids,
          pages: left.map((x) => ({ id: x.id, name: x.name, home: x.home })),
        },
      );
    }
    if (a.name == null && a.position == null)
      throw new ToolError('Give name, position, or remove: true.');
    const said = [];
    let pages = g.pages;
    let id = p.id;
    if (a.name != null) {
      const v = pageNameFor(pages, a.name, p.id);
      if (v !== p.name) {
        // The one page of a canvas without pages is saved then, as home.
        if (id) await patchItem(ctx, canvas, id, { name: v });
        else {
          id = crypto.randomUUID();
          await addItems(ctx, canvas, [
            { id, content: { type: SHEET, name: v, rank: 0, home: true } },
          ]);
        }
        pages = pages.map((x) => (x.id === p.id ? { ...x, id, name: v } : x));
        said.push(
          `Renamed the page “${p.name}” to “${v}”${id !== p.id ? ` [${id}]` : ''}.`,
        );
      } else said.push(`The page is called “${v}” already.`);
    }
    if (a.position != null && pages.length > 1) {
      const moves = pageMoves(pages, id, a.position - 1);
      for (const [pid, rank] of moves)
        await patchItem(ctx, canvas, pid, { rank });
      if (moves.length) {
        pages = pagesIn(
          new Map(
            pages.map((x) => [
              x.id,
              {
                type: SHEET,
                ...x,
                rank: moves.find(([y]) => y === x.id)?.[1] ?? x.rank,
              },
            ]),
          ),
        );
        said.push(
          `Moved “${pages.find((x) => x.id === id).name}” to ${pageSpot(pages, id)}.`,
        );
      } else
        said.push(
          `“${pages.find((x) => x.id === id).name}” is ${pageSpot(pages, id)} already.`,
        );
    } else if (a.position != null)
      said.push(`“${pages[0].name}” is the canvas’s only page.`);
    const me = pages.find((x) => x.id === id);
    if (
      me.name !== p.name ||
      pages.findIndex((x) => x.id === id) !==
        g.pages.findIndex((x) => x.id === p.id)
    )
      await noted(ctx, canvas, g, `Changed the page “${me.name}”`, {
        tool: 'update_canvas_page',
      });
    return toolResult(
      `${said.join(' ')} Its link: ${pageLink(ctx, canvas, pages, id)}`,
      {
        page: {
          id,
          name: me.name,
          position: pages.findIndex((x) => x.id === id) + 1,
          link: pageLink(ctx, canvas, pages, id),
        },
        pages: pages.map((x) => ({ id: x.id, name: x.name, home: x.home })),
      },
    );
  },
  /* The canvas organized as the chat's Organize card does it
     (WorkspaceCanvas.jsx arrangeOf, canvasArrange.js), with the canvas's
     estimates of nodes' heights (canvasGraph.js rectOf). */
  async arrange(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const read = (await loadCanvas(ctx, canvas)).g;
    // On the page of the first node named (src/backend/canvasPages.js):
    // what's on another page neither moves nor is in the way.
    const first = (Array.isArray(a.groups) ? a.groups : [])
      .flatMap((gr) => (Array.isArray(gr?.node_ids) ? gr.node_ids : []))
      .map((id) => read.byId.get(id))
      .find(Boolean);
    const g = first ? G.onPage(read, first.sheet) : read;
    const sheet =
      first && first.sheet !== homePage(read.pages).id ? first.sheet : null;
    // A page drawn in a Website node moves with the node (siteHosts.js):
    // what's laid out is what the canvas draws.
    const { hostOf, pagesOf } = siteHosts(g.nodes, g.edges);
    const drawn = { ...g, nodes: g.nodes.filter((n) => !hostOf.has(n.id)) };
    // Each node in the first group naming it.
    const seen = new Set(),
      groups = [];
    for (const gr of (Array.isArray(a.groups) ? a.groups : []).slice(0, 40)) {
      if (gr?.layout != null && !LAYOUTS.includes(gr.layout))
        throw new ToolError(`A group’s layout is ${LAYOUTS.join(', ')}.`);
      const ids = [];
      for (const id of Array.isArray(gr?.node_ids) ? gr.node_ids : []) {
        const s = g.sections.find((x) => x.id === id);
        if (s)
          throw new ToolError(
            `“${s.name}” is a section: name the nodes it holds instead, and a group’s title makes its section.`,
          );
        const other = !g.byId.has(id) && read.byId.get(id);
        if (other)
          throw new ToolError(
            `“${other.name}” is on the page “${pageIn(read.pages, other.sheet).name}”, and arrange organizes one page at a time, here the first node’s, “${pageIn(read.pages, first.sheet).name}”. Arrange each page on its own, or move it first (update_node with page).`,
          );
        const n = g.byId.get(shownIn(hostOf, nodeIn(g, id).id));
        if (!seen.has(n.id)) ids.push((seen.add(n.id), n.id));
      }
      if (ids.length)
        groups.push({
          title: clip(gr.title, 80),
          layout: gr.layout || 'flow',
          ids,
          icon: gr.icon,
        });
    }
    if (!groups.length)
      throw new ToolError(
        'Give a group with its node_ids: get_canvas lists the nodes.',
      );
    // A group's icon is its section's.
    const looks = [];
    for (const gr of groups)
      looks.push(
        gr.title && gr.icon != null
          ? await sectionIconOf(ctx, canvas, gr.icon)
          : null,
      );
    const rects = new Map(
      [...seen].map((id) => [id, G.rectOf(g.byId.get(id))]),
    );
    const holds = new Map(
      g.sections.map((s) => [
        s.id,
        G.sectionHolds(drawn, s).nodes.map((n) => n.id),
      ]),
    );
    const named = (s) => s.name.trim().toLowerCase();
    // A group's section: one of its name there already, the one holding
    // most of its nodes.
    const used = new Map();
    groups.forEach((gr, i) => {
      const t = gr.title.toLowerCase();
      if (!t) return;
      const mine = (s) =>
        holds.get(s.id).filter((id) => gr.ids.includes(id)).length;
      const taken = new Set([...used.values()].map((s) => s.id));
      const best = g.sections
        .filter((s) => named(s) === t && !taken.has(s.id))
        .sort((p, q) => mine(q) - mine(p))[0];
      if (best) used.set(i, best);
    });
    const reused = new Set([...used.values()].map((s) => s.id));
    // A section left holding only nodes that move goes.
    const emptied = g.sections.filter(
      (s) =>
        !reused.has(s.id) &&
        holds.get(s.id).length &&
        holds.get(s.id).every((id) => seen.has(id)),
    );
    const around = [
      ...rects.values(),
      ...emptied,
      ...[...used.values()].filter((s) =>
        holds.get(s.id).some((id) => seen.has(id)),
      ),
    ];
    // Links as they're drawn: a page's are its Website node's.
    const edges = g.edges
      .map((e) => ({
        from: shownIn(hostOf, e.from),
        to: shownIn(hostOf, e.to),
      }))
      .filter((e) => e.from !== e.to);
    const L = arrangeCanvas({
      groups,
      rects,
      edges,
      origin: {
        x: Math.min(...around.map((r) => r.x)),
        y: Math.min(...around.map((r) => r.y)),
      },
    });
    const near = (p, q) =>
      Math.abs(p.x - q.x) < G.GRID && Math.abs(p.y - q.y) < G.GRID;
    const sectionOf = (f) =>
      used.get(f.group) ||
      g.sections.find((s) => named(s) === f.title.toLowerCase() && near(s, f));
    const looksSo = (s, look) =>
      !look ||
      ((s.c.icon ?? null) === look.icon && (s.c.logo ?? null) === look.logo);
    if (
      [...L.at].every(([id, p]) => near(rects.get(id), p)) &&
      L.frames.every(
        (f) =>
          sectionOf(f) &&
          near(sectionOf(f), f) &&
          looksSo(sectionOf(f), looks[f.group]),
      )
    )
      return toolResult(
        `“${canvas.name}” is organized so already: nothing moved.`,
        {
          sections: L.frames.map((f) => ({
            id: sectionOf(f).id,
            name: sectionOf(f).name,
          })),
          moved: [],
        },
      );
    // What else is in the way: a section with what it holds, or a node,
    // moved down below.
    const box = L.box,
      M = G.SECTION_PAD;
    const hits = (r) =>
      r.x < box.x + box.w + M &&
      r.x + r.w > box.x - M &&
      r.y < box.y + box.h + M &&
      r.y + r.h > box.y - M - G.GRID;
    const gone = new Set([...reused, ...emptied.map((s) => s.id)]);
    const moving = new Map();
    for (const s of g.sections)
      if (!gone.has(s.id) && hits(s)) {
        moving.set(s.id, s);
        const inside = G.sectionHolds(drawn, s);
        for (const o of [...inside.nodes, ...inside.sections])
          if (!seen.has(o.id) && !gone.has(o.id))
            moving.set(o.id, o.kind === 'section' ? o : G.rectOf(o));
      }
    for (const n of drawn.nodes)
      if (!seen.has(n.id) && !moving.has(n.id) && hits(G.rectOf(n)))
        moving.set(n.id, G.rectOf(n));
    const dy = moving.size
      ? Math.max(
          0,
          G.snap(
            box.y +
              box.h +
              G.SECTION_HEAD * 4 -
              Math.min(...[...moving.values()].map((r) => r.y)),
          ),
        )
      : 0;
    const moves = new Map();
    for (const [id, p] of L.at) {
      const r = rects.get(id);
      if (r.x !== p.x || r.y !== p.y) moves.set(id, { x: p.x, y: p.y });
    }
    const added = [],
      out = [];
    for (const f of L.frames) {
      const s = used.get(f.group),
        at = { x: f.x, y: f.y, w: f.w, h: f.h },
        look = looks[f.group];
      const id = s?.id || crypto.randomUUID();
      if (s) moves.set(id, { ...at, ...(look || {}) });
      else
        added.push({
          id,
          content: {
            type: 'section',
            name: f.title,
            ...(look?.icon || look?.logo ? look : {}),
            ...at,
            ...(sheet ? { sheet } : {}),
            via: ctx.client,
          },
        });
      out.push({
        id,
        name: s?.name || f.title,
        x: f.x,
        y: f.y,
        width: f.w,
        height: f.h,
        nodes: groups[f.group].ids,
        reused: !!s,
      });
    }
    if (dy) for (const [id, r] of moving) moves.set(id, { y: r.y + dy });
    // A Website node's pages name it, so moving it never makes another of
    // them the node (as the studio stamps them).
    for (const id of seen)
      for (const p of pagesOf.get(id) || [])
        if (p !== id && g.byId.get(p)?.c.host !== id)
          moves.set(p, { host: id });
    if (added.length) await addItems(ctx, canvas, added);
    await placeItems(ctx, canvas, moves);
    for (const s of emptied)
      await patchItem(ctx, canvas, s.id, {}, { remove: true });
    // The canvas as it is now, for the log's place.
    for (const [id, f] of moves) {
      const x = g.byId.get(id) || g.sections.find((s) => s.id === id);
      if (x)
        Object.assign(
          x,
          'x' in f ? { x: f.x, y: f.y } : 'y' in f ? { y: f.y } : {},
          { c: { ...x.c, ...f } },
        );
    }
    g.sections = g.sections.filter((s) => !emptied.includes(s));
    for (const { id, content } of added)
      g.sections.push({
        id,
        kind: 'section',
        c: content,
        name: content.name,
        x: content.x,
        y: content.y,
        w: content.w,
        h: content.h,
      });
    const names = out.map((s) => `“${s.name}”`);
    await noted(
      ctx,
      canvas,
      g,
      `Organized ${plural(seen.size, 'node')}${names.length ? ` in ${names.join(', ')}` : ''}`,
      { tool: 'arrange' },
    );
    const aside = [...moving.keys()];
    const asideSections = aside.filter((id) => !g.byId.has(id)).length;
    return toolResult(
      [
        `Organized ${plural(seen.size, 'node')}${out.length ? ` in ${plural(out.length, 'section')}` : ''}, at ${box.x}, ${box.y}, ${box.w} × ${box.h} in all:`,
        ...out.map(
          (s) =>
            `- “${s.name}” [${s.id}] at ${s.x}, ${s.y}, ${s.width} × ${s.height}, holding ${plural(s.nodes.length, 'node')}${s.reused ? ' (the section it had)' : ''}`,
        ),
        ...(L.frames.length < groups.length
          ? [
              `- ${plural(groups.length - L.frames.length, 'group')} with no title, laid out with no section`,
            ]
          : []),
        emptied.length &&
          `Removed ${emptied.map((s) => `“${s.name}”`).join(', ')}: ${emptied.length === 1 ? 'it' : 'each'} held only nodes that moved.`,
        dy &&
          `Moved ${[
            aside.length > asideSections &&
              plural(aside.length - asideSections, 'node'),
            asideSections && plural(asideSections, 'section'),
          ]
            .filter(Boolean)
            .join(' and ')} left out down ${dy} px, out of the way.`,
      ]
        .filter(Boolean)
        .join('\n'),
      {
        sections: out,
        moved: [...L.at.keys()].filter((id) => moves.has(id)),
        removed: emptied.map((s) => s.id),
        moved_aside: dy ? aside : [],
        box: { x: box.x, y: box.y, width: box.w, height: box.h },
      },
    );
  },
  /* Drawings (src/backend/draw): the node as the studio's addDrawing
     makes it, its marks made and written by server/agentDrawing.js. */
  async add_drawing(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g: all } = await loadCanvas(ctx, canvas);
    const { g, page, sheet } = landing(all, a.page);
    // Its marks are checked before anything is added.
    const plan = marksFrom([], { add: a.marks || [] });
    const { w, h } = frameFor(a.width, a.height);
    const tall = G.rectOf({ kind: 'draw', c: { h, w } }).h;
    const [x, y] =
      a.x != null && a.y != null
        ? G.freeSpot(g, a.x, a.y, w, tall)
        : G.freeSpot(g, ...G.belowAll(g), w, tall);
    let name = clip(a.name || '', 80);
    if (!name) {
      let i = all.nodes.filter((n) => n.kind === 'draw').length + 1;
      while (all.nodes.some((n) => n.name === `Drawing ${i}`)) i++;
      name = `Drawing ${i}`;
    }
    const id = crypto.randomUUID();
    const board = crypto.randomUUID();
    const content = {
      type: 'draw',
      name,
      board,
      home: canvas.id,
      x,
      y,
      w,
      h,
      z: G.maxZ(g) + 1,
      via: ctx.client,
      ...noteOf(a),
      ...sheet,
    };
    adopt(g, id, content);
    await addItems(ctx, canvas, [{ id, content }]);
    if (plan.rows.length)
      await writeMarks(ctx.admin, canvas, board, ctx.user, plan);
    const marks = plan.rows.length;
    await noted(
      ctx,
      canvas,
      all,
      `Added the drawing “${name}”${marks ? ` with ${plural(marks, 'mark')}` : ''}`,
      { tool: 'add_drawing' },
    );
    return toolResult(
      [
        `Added the drawing “${name}” [${id}]${onWords(all, page)} at ${x}, ${y}: a ${boardOf(content).w} × ${boardOf(content).h} board, ${marks ? plural(marks, 'mark') : 'empty'}.`,
        refsLine(plan.refs),
        'draw adds, changes and removes its marks; get_drawing shows it.',
      ]
        .filter(Boolean)
        .join(' '),
      {
        node_id: id,
        marks: plan.rows.map((r) => r.id),
        refs: Object.fromEntries(plan.refs),
      },
    );
  },
  async get_drawing(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g } = await loadCanvas(ctx, canvas);
    const n = drawingIn(g, a.node_id);
    const list = await readBoard(ctx.admin, canvas.id, n.c.board);
    const { w, h } = boardOf(n.c);
    const all = new Map(list.map((m) => [m.id, m.d]));
    const out = list
      .map((m) => markOut(m, all))
      .sort((p, q) => p.box.y - q.box.y || p.box.x - q.box.x);
    const shown = out.slice(0, DRAWING_LIST);
    const line = (m) => {
      const fields =
        m.fields.text?.length > 600
          ? { ...m.fields, text: m.fields.text.slice(0, 599) + '…' }
          : m.fields;
      return `- ${m.kind} [${m.id}] · box ${m.box.x}, ${m.box.y}, ${m.box.w} × ${m.box.h} · ${JSON.stringify(fields)}`;
    };
    // A picture of the board, as runs it feeds are sent it, smaller.
    const picture = list.length
      ? await svgPng(
          pictureSvg(list, { w, h }),
          Math.min(1024, Math.max(...pictureSize(w, h))),
        )
          .then((png) => [
            { data: png.toString('base64'), mimeType: 'image/png' },
          ])
          .catch(() => [])
      : [];
    return toolResult(
      [
        `Drawing “${n.name}” [${n.id}]: a ${Math.round(w)} × ${Math.round(h)} board, ${list.length ? `${plural(list.length, 'mark')}, top to bottom:` : 'empty.'}`,
        ...shown.map(line),
        out.length > shown.length
          ? `… and ${out.length - shown.length} more.`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
      {
        node_id: n.id,
        board: { width: w, height: h },
        total: list.length,
        marks: shown.map(({ id, kind, box, fields }) => ({
          id,
          kind,
          box,
          fields,
        })),
      },
      picture,
    );
  },
  async draw(ctx, a) {
    const add = a.add || [];
    const change = a.change || [];
    const remove = [...new Set(a.remove || [])];
    if (!add.length && !change.length && !remove.length)
      throw new ToolError(
        'Give marks to add, change or remove. get_drawing shows what’s there.',
      );
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g } = await loadCanvas(ctx, canvas);
    const n = drawingIn(g, a.node_id);
    const list = await readBoard(ctx.admin, canvas.id, n.c.board);
    const plan = marksFrom(list, { add, change, remove });
    const total = await writeMarks(ctx.admin, canvas, n.c.board, ctx.user, {
      ...plan,
      remove,
      live: list.length,
    });
    const did = [
      add.length && `added ${plural(add.length, 'mark')}`,
      change.length && `changed ${change.length}`,
      remove.length && `removed ${remove.length}`,
    ]
      .filter(Boolean)
      .join(', ');
    await noted(ctx, canvas, g, `Drew on “${n.name}”: ${did}`, {
      tool: 'draw',
    });
    return toolResult(
      [
        `On “${n.name}” [${n.id}]: ${did}. It has ${plural(total, 'mark')} now.`,
        refsLine(plan.refs),
      ]
        .filter(Boolean)
        .join(' '),
      {
        node_id: n.id,
        marks: total,
        added: plan.rows.filter((r) => plan.made.has(r.id)).map((r) => r.id),
        refs: Object.fromEntries(plan.refs),
      },
    );
  },
  async generate(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    let n,
      notes = [],
      added = [];
    if (a.node_id) {
      n = nodeIn(g, a.node_id);
      if (!G.OUTPUTS.includes(n.kind))
        throw new ToolError(
          `“${n.name}” doesn’t generate. Run a generation node, or give kind and prompt to add one.`,
        );
      const asked = settingsOf(a);
      const fields = {};
      if (a.prompt != null) fields.prompt = a.prompt;
      if (Object.keys(asked).length) {
        const model = modelAsked(n.kind, asked.model ?? n.c.model);
        const set = settingsFor(model, { ...n.c, ...asked });
        Object.assign(
          fields,
          { model: model.id },
          Object.fromEntries(
            Object.entries(set).filter(([, v]) => v !== undefined),
          ),
        );
        if (asked.ar && model.ar?.includes(asked.ar)) fields.arSet = true;
        notes = settingNotes(model, asked, set);
      }
      if (Object.keys(fields).length) {
        const row = await patchItem(ctx, canvas, n.id, fields);
        n.c = row.content;
      }
    } else {
      if (!a.kind)
        throw new ToolError(
          'Give node_id to run a node, or kind (and a prompt) to add one.',
        );
      const made = await placeGenNode(ctx, canvas, g, lib, {
        ...a,
        promptNode: a.prompt,
      });
      n = made.n;
      notes = made.notes;
      added = made.added;
    }
    const r = await runNode(ctx, canvas, g, lib, n, {
      maxCents: a.max_cents,
    });
    const said = ranText(canvas, n, r);
    await noted(
      ctx,
      canvas,
      g,
      r.ran
        ? `Generated “${n.name}” · ${r.plan.model.name} · up to ${money(r.price)}${a.prompt ? ` · “${clip(a.prompt, 140)}”` : ''}`
        : `Priced “${n.name}” at ${money(r.price)} (not run)`,
      { tool: 'generate', credits: r.ran ? r.price : 0, jobId: r.job?.id },
    );
    return toolResult([said.text, ...notes].join('\n'), {
      status: said.status,
      canvas_id: canvas.id,
      node_id: n.id,
      node_name: n.name,
      model_name: r.plan.model.name,
      added,
      job_id: r.job?.id || null,
      cents: r.price,
      model: r.plan.model.id,
      canvas_url: canvas.url,
      notes,
    });
  },
  async edit_image(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    const { image, info } = pictureOn(src, lib, a, 'edit');
    let areas = a.areas?.length ? a.areas : null;
    if (areas && a.aspect_ratio)
      throw new ToolError(
        'Marked areas keep the picture’s shape: leave aspect_ratio out.',
      );
    if (!areas && (a.invert || a.soften != null))
      throw new ToolError(
        'invert and soften are for marked areas: give areas too.',
      );
    if (areas?.some((b) => !b.find && !(b.x != null && b.y != null)))
      throw new ToolError(
        'Each of areas needs a box (x, y, width and height) or find, the words for what to mark.',
      );
    if (
      areas?.some(
        (b) =>
          !b.find &&
          (!(b.width > 0 && b.height > 0) ||
            b.x + b.width > 1.001 ||
            b.y + b.height > 1.001),
      )
    )
      throw new ToolError(
        'Each of areas needs a width and a height, and x + width and y + height must stay within 1.',
      );
    // The default image model (Nano Banana 3.0), as everywhere, or the
    // next model set up here that edits an image it's given; with marked
    // areas, the first that keeps to them.
    const model = modelAsked(
      'image',
      a.model ??
        (areas ? marksModel()?.id : null) ??
        [modelFor('image'), ...modelsFor('image')].find(
          (m) => canEdit(m) && providers()[m.provider || 'higgsfield'],
        )?.id ??
        modelFor('image').id,
      canEdit,
    );
    if (!canEdit(model))
      throw new ToolError(
        `${model.name} can’t edit an image. Use one of: ${modelsFor('image')
          .filter((m) => canEdit(m) && providers()[m.provider || 'higgsfield'])
          .map((m) => m.id)
          .join(', ')}.`,
      );
    if (areas && !model.masks)
      throw new ToolError(
        `${model.name} can’t keep to marked areas. Use one of: ${marksModels()
          .map((m) => m.id)
          .join(', ')}.`,
      );
    // The node feeds its picked output, so pick the one being edited.
    if (G.OUTPUTS.includes(src.kind) && info.file?.id !== image.id) {
      await patchItem(ctx, canvas, src.id, { pick: image.id });
      src.c = { ...src.c, pick: image.id };
    }
    // The areas as the editor's marks: a mask in the library, and a line for
    // each in the prompt.
    let marked = null;
    if (areas) {
      const { body, nat } = await pictureBytes(ctx, image, src);
      areas = await foundAreas(ctx, canvas, areas, body);
      const zones = areas.map((b, i) => ({
        id: String(i),
        n: i + 1,
        box: {
          x: b.x * nat[0],
          y: b.y * nat[1],
          w: b.width * nat[0],
          h: b.height * nat[1],
        },
      }));
      const notes = Object.fromEntries(
        areas.map((b, i) => [String(i), b.prompt || a.prompt]),
      );
      const path = `${canvas.workspace_id}/masks/${crypto.randomUUID()}.png`;
      take(
        await ctx.admin.storage.from('library').upload(
          path,
          await areasMask(areas, nat, {
            keep: !!a.invert,
            soften: a.soften || 0,
          }),
          { contentType: 'image/png' },
        ),
      );
      marked = {
        mask: path,
        maskFor: image.id,
        prompt: a.invert
          ? promptOf(zones, {}, a.prompt, nat, true, null, true)
          : promptOf(zones, notes, '', nat, true),
      };
    }
    const asked = {
      model: model.id,
      ar: a.aspect_ratio,
      n: a.count || 1,
      quality: a.quality,
    };
    const content = G.freshNode(g, 'image', asked, {
      name: G.autoName(g, 'image', 'Edit'),
      prompt: a.prompt,
      edit: true,
      ...(a.aspect_ratio ? {} : { fit: true }),
      ...marked,
      via: ctx.client,
    });
    // Kept to the image's shape, so it's placed at its real height.
    if (!a.aspect_ratio)
      content.ar = (await shapeOf(ctx, image, model.ar)) || content.ar;
    return runPictureEdit(ctx, canvas, g, lib, a, src, content, {
      tool: 'edit_image',
      model,
      noted: (r) =>
        `${r.ran ? 'Edited' : 'Priced an edit of'} “${src.name}”: “${clip(a.prompt, 140)}” · ${model.name}${r.ran ? ` · up to ${money(r.price)}` : ''}`,
    });
  },
  async make_final(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id);
    const info = G.infoOf(n, lib);
    const shot = a.asset_id
      ? info.outputs.find((o) => o.id === a.asset_id)
      : info.file;
    if (shot?.kind !== 'video')
      throw new ToolError(
        `“${n.name}” has no video${a.asset_id ? ' with that asset_id' : ' yet'} to make final.`,
      );
    const model = modelsFor('video').find(
      (m) => m.draft && m.endpoint === shot.model,
    );
    const run = model
      ? take(
          await ctx.admin
            .from('generation_jobs')
            .select('id,workspace_id,status,usage,created_at')
            .eq('id', shot.storage_path?.split('/')[1] || '')
            .maybeSingle(),
        )
      : null;
    if (!run?.usage?.draft || run.workspace_id !== canvas.workspace_id)
      throw new ToolError(
        'That video isn’t a Seedance 2.5 draft: make one with generate and draft true (480p), then make it final.',
      );
    if (!finalReady(run))
      throw new ToolError(
        run.status === 'completed'
          ? `That draft is more than ${DRAFT_DAYS} days old, and BytePlus no longer keeps it: make a new draft.`
          : 'That draft isn’t finished yet: check_node with wait, then make it final.',
      );
    const r = await runNode(ctx, canvas, g, lib, n, {
      maxCents: a.max_cents,
      final: { asset: shot, kept: run.usage.draft, model },
    });
    const failed =
      r.ran && ['failed', 'nsfw', 'unknown'].includes(r.job.status);
    const text = !r.ran
      ? `Making “${n.name}”’s draft final would cost up to ${money(r.price)} (${model.name} at ${FINAL_RES}), over max_cents, so nothing ran. Tell the user the price; to run it, call make_final with node_id ${n.id}${a.asset_id ? ` and asset_id ${a.asset_id}` : ''} and max_cents of at least ${r.price}.`
      : failed
        ? `The final of “${n.name}” didn’t start: ${(r.job.error || 'the provider refused it').replace(/[.!?…]\s*$/, '')}.`
        : `Making “${n.name}”’s draft final at ${FINAL_RES} with ${model.name}, up to ${money(r.price)}: the same take, beside the draft. It shows live on the canvas: ${canvas.url}\nCall check_node with node_id ${n.id} and wait: ${WAIT_MAX} for the result.`;
    await noted(
      ctx,
      canvas,
      g,
      r.ran
        ? `Made “${n.name}”’s draft final · ${model.name} ${FINAL_RES} · up to ${money(r.price)}`
        : `Priced “${n.name}”’s final at ${money(r.price)} (not run)`,
      { tool: 'make_final', credits: r.ran ? r.price : 0, jobId: r.job?.id },
    );
    return toolResult(text, {
      status: !r.ran ? 'needs_approval' : failed ? 'failed' : 'generating',
      canvas_id: canvas.id,
      node_id: n.id,
      draft: shot.id,
      job_id: r.job?.id || null,
      cents: r.price,
      model: model.id,
      resolution: FINAL_RES,
      canvas_url: canvas.url,
    });
  },
  async relight_image(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    const { image, info } = pictureOn(src, lib, a, 'relight');
    const model = modelAsked(
      'image',
      a.model ?? marksModel()?.id ?? modelFor('image').id,
      canEdit,
    );
    if (!canEdit(model))
      throw new ToolError(
        `${model.name} can’t edit an image. Use one of: ${marksModels()
          .map((m) => m.id)
          .join(', ')}.`,
      );
    const look = a.look || RELIGHT_LOOKS[0][0];
    const light = {
      look,
      strength: a.strength || 'clear',
      lamp: [a.lamp_x ?? 0.22, a.lamp_y ?? 0.2],
      behind: !!a.behind,
    };
    const openai = model.provider === 'openai';
    const keepDetail = openai && a.keep_detail !== false;
    if (G.OUTPUTS.includes(src.kind) && info.file?.id !== image.id) {
      await patchItem(ctx, canvas, src.id, { pick: image.id });
      src.c = { ...src.c, pick: image.id };
    }
    const content = G.freshNode(
      g,
      'image',
      { model: model.id, n: a.count || 1, quality: a.quality },
      {
        name: G.autoName(g, 'image', 'Relight'),
        prompt: relightPrompt(light, a.prompt || ''),
        edit: true,
        fit: openai,
        ...(keepDetail ? { keepDetail: true } : {}),
        tool: 'relight',
        via: ctx.client,
      },
    );
    content.ar = (await shapeOf(ctx, image, model.ar)) || content.ar;
    return runPictureEdit(ctx, canvas, g, lib, a, src, content, {
      tool: 'relight_image',
      model,
      noted: (r) =>
        `${r.ran ? 'Relit' : 'Priced relighting'} “${src.name}”: ${look}${keepDetail ? ', keeping every detail' : ''} · ${model.name}${r.ran ? ` · up to ${money(r.price)}` : ''}`,
    });
  },
  async angle_image(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    const { image, info } = pictureOn(src, lib, a, 'see from another angle');
    const view = {
      az: a.around || 0,
      el: a.height || 0,
      zoom: a.distance || 'same',
    };
    if (sameView(view) && !a.prompt?.trim())
      throw new ToolError(
        'Give it a new view: around, height, distance, or words for what else changes.',
      );
    // Seedream really moves the camera; other models hand the picture back.
    const first = modelsFor('image').find(
      (m) =>
        m.id === ANGLE_MODEL &&
        canEdit(m) &&
        providers()[m.provider || 'higgsfield'],
    );
    const model = modelAsked(
      'image',
      a.model ?? first?.id ?? marksModel()?.id ?? modelFor('image').id,
      canEdit,
    );
    if (!canEdit(model))
      throw new ToolError(`${model.name} can’t edit an image.`);
    if (G.OUTPUTS.includes(src.kind) && info.file?.id !== image.id) {
      await patchItem(ctx, canvas, src.id, { pick: image.id });
      src.c = { ...src.c, pick: image.id };
    }
    const content = G.freshNode(
      g,
      'image',
      { model: model.id, n: a.count || 1, quality: a.quality },
      {
        name: G.autoName(g, 'image', 'New angle'),
        prompt: anglePrompt(view, a.prompt || ''),
        edit: true,
        ...(model.provider === 'openai' ? { fit: true } : {}),
        tool: 'angle',
        via: ctx.client,
      },
    );
    content.ar = (await shapeOf(ctx, image, model.ar)) || content.ar;
    return runPictureEdit(ctx, canvas, g, lib, a, src, content, {
      tool: 'angle_image',
      model,
      noted: (r) =>
        `${r.ran ? 'Turned' : 'Priced turning'} “${src.name}” · ${model.name}${r.ran ? ` · up to ${money(r.price)}` : ''}`,
    });
  },
  async edit_image_text(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    const { image, info } = pictureOn(src, lib, a, 'read');
    if (!hasKey('anthropic'))
      throw new ToolError(
        missingKey('anthropic', 'Reading a picture’s words').message,
      );
    const { body, nat } = await pictureBytes(ctx, image, src);
    const look = await claimLook(ctx, canvas, 'pictureText');
    let lines;
    try {
      ({ lines } = await look(() => readPictureText({ image: body })));
    } catch (e) {
      throw new ToolError(
        e.status ? e.message : 'Claude couldn’t read this picture. Try again.',
      );
    }
    const listed = lines.map((l) => `- “${l.text}”`).join('\n');
    if (!a.changes?.length)
      return toolResult(
        lines.length
          ? `The words in “${src.name}”:\n${listed}\nTo change them, call edit_image_text again with changes: each line’s words as from, and what it should say as to (empty takes it out).`
          : `“${src.name}” has no words Claude can read for certain.`,
        { lines: lines.map((l) => l.text), node_id: src.id },
      );
    const norm = (t) => String(t).trim().toLowerCase();
    const picks = a.changes.map((c) => {
      const line =
        lines.find((l) => l.text === c.from.trim()) ||
        lines.find((l) => norm(l.text) === norm(c.from));
      if (!line)
        throw new ToolError(
          `“${clip(c.from, 80)}” isn’t a line in “${src.name}”. It reads:\n${listed || '(no words)'}`,
        );
      return { line, to: (c.to || '').trim() };
    });
    const model = modelAsked(
      'image',
      a.model ?? marksModel()?.id ?? modelFor('image').id,
      canEdit,
    );
    if (!model.masks)
      throw new ToolError(
        `${model.name} can’t keep to marked areas. Use one of: ${marksModels()
          .map((m) => m.id)
          .join(', ')}.`,
      );
    if (G.OUTPUTS.includes(src.kind) && info.file?.id !== image.id) {
      await patchItem(ctx, canvas, src.id, { pick: image.id });
      src.c = { ...src.c, pick: image.id };
    }
    const boxes = picks.map(({ line, to }) =>
      textBox(line, to || line.text, nat, lines),
    );
    const zones = boxes.map((box, i) => ({ id: String(i), n: i + 1, box }));
    const notes = Object.fromEntries(
      picks.map(({ line, to }, i) => [String(i), textWords(line.text, to)]),
    );
    const path = `${canvas.workspace_id}/masks/${crypto.randomUUID()}.png`;
    const shares = boxes.map((b) => ({
      x: b.x / nat[0],
      y: b.y / nat[1],
      width: b.w / nat[0],
      height: b.h / nat[1],
    }));
    take(
      await ctx.admin.storage
        .from('library')
        .upload(path, await areasMask(shares, nat, { tight: true }), {
          contentType: 'image/png',
        }),
    );
    const content = G.freshNode(
      g,
      'image',
      { model: model.id, n: 1, quality: a.quality },
      {
        name: G.autoName(g, 'image', 'Edit text'),
        prompt: promptOf(zones, notes, '', nat, true),
        edit: true,
        fit: true,
        mask: path,
        maskFor: image.id,
        tool: 'text',
        via: ctx.client,
      },
    );
    content.ar = (await shapeOf(ctx, image, model.ar)) || content.ar;
    return runPictureEdit(ctx, canvas, g, lib, a, src, content, {
      tool: 'edit_image_text',
      model,
      noted: (r) =>
        `${r.ran ? 'Changed' : 'Priced changing'} ${plural(picks.length, 'line')} of words in “${src.name}” · ${model.name}${r.ran ? ` · up to ${money(r.price)}` : ''}`,
    });
  },
  async outpaint_image(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    const { image, info } = pictureOn(src, lib, a, 'extend');
    const pad = [a.left || 0, a.top || 0, a.right || 0, a.bottom || 0];
    if (!validPad(pad))
      throw new ToolError(
        'Give it some new space: left, top, right or bottom, each a share of the picture’s width or height (0.5 is half of it).',
      );
    const { nat } = await pictureBytes(ctx, image, src);
    const frame = paddedSize(nat[0], nat[1], pad);
    if (Math.max(frame[0] / frame[1], frame[1] / frame[0]) > 3)
      throw new ToolError(
        `That frame, ${frame[0]} × ${frame[1]}, is too long and thin: keep it within 3:1.`,
      );
    const made = keptFrame(nat[0], nat[1], pad);
    const model = modelAsked(
      'image',
      a.model ?? marksModel()?.id ?? modelFor('image').id,
      canEdit,
    );
    if (!model.masks)
      throw new ToolError(
        `${model.name} can’t fill new space around a picture. Use one of: ${marksModels()
          .map((m) => m.id)
          .join(', ')}.`,
      );
    if (G.OUTPUTS.includes(src.kind) && info.file?.id !== image.id) {
      await patchItem(ctx, canvas, src.id, { pick: image.id });
      src.c = { ...src.c, pick: image.id };
    }
    const content = G.freshNode(
      g,
      'image',
      { model: model.id, n: a.count || 1, quality: a.quality },
      {
        name: clip(
          toolName(src.name || image.name || image.prompt, 'outpaint'),
          56,
        ),
        fileNamed: true,
        prompt: outpaintPrompt(a.prompt || ''),
        edit: true,
        fit: true,
        pad,
        padFor: image.id,
        // No ratio on a model's list says it: what it comes back as.
        frame: [made.W, made.H],
        tool: 'outpaint',
        via: ctx.client,
      },
    );
    if (model.ar)
      content.ar = nearestRatio(model.ar, frame[0], frame[1]) || content.ar;
    return runPictureEdit(ctx, canvas, g, lib, a, src, content, {
      tool: 'outpaint_image',
      model,
      noted: (r) =>
        `${r.ran ? 'Extended' : 'Priced extending'} “${src.name}” to ${frame[0]} × ${frame[1]}${a.prompt ? `: “${clip(a.prompt, 140)}”` : ''} · ${model.name}${r.ran ? ` · up to ${money(r.price)}` : ''}`,
    });
  },
  async crop_image(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    const { image } = pictureOn(src, lib, a, 'crop');
    const { body, nat } = await pictureBytes(ctx, image, src);
    let made;
    try {
      made = await cropPicture(body, cropRect(a, nat));
    } catch (e) {
      throw new ToolError(
        e.message || 'The picture couldn’t be cropped. Try again.',
      );
    }
    const file = madeName(
      { name: src.name || image.name || image.prompt },
      'crop',
      made.ext,
    );
    const asset = await saveImage(ctx, canvas.workspace_id, {
      body: made.body,
      type: made.type,
      file,
      name: file,
    });
    lib.assets.set(asset.id, asset);
    // A new picture beside it, as the Edit tab keeps one.
    const r = G.rectOf(src);
    const [x, y] = G.freeSpot(
      g,
      r.x + r.w + G.LINK_GAP,
      r.y,
      G.NODE_W.asset,
      G.EST_H.asset,
      { right: true },
    );
    const id = crypto.randomUUID();
    const content = {
      type: 'asset',
      assetId: asset.id,
      name: clip(
        a.name || toolName(src.name || image.name || image.prompt, 'crop'),
        60,
      ),
      x,
      y,
      w: G.NODE_W.asset,
      z: G.maxZ(g) + 1,
      via: ctx.client,
    };
    adopt(g, id, content);
    await addItems(ctx, canvas, [{ id, content }]);
    await noted(
      ctx,
      canvas,
      g,
      `Cropped “${clip(src.name, 80)}” to ${made.width} × ${made.height} (free)`,
      { tool: 'crop_image' },
    );
    const preview = await sharp(made.body)
      .resize(768, 768, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 72 })
      .toBuffer()
      .then((b) => [{ data: b.toString('base64'), mimeType: 'image/jpeg' }])
      .catch(() => []);
    return toolResult(
      `Cropped to “${content.name}”: a new picture, ${made.width} × ${made.height}, as node ${id}, beside “${src.name}”. Free.`,
      {
        node_id: id,
        asset_id: asset.id,
        source_node_id: src.id,
        width: made.width,
        height: made.height,
        canvas_url: canvas.url,
      },
      preview,
    );
  },
  async split_gear(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    const info = G.infoOf(src, lib);
    // The output asked for, or the one whose id was given as the node's.
    const pick = a.asset_id || (a.node_id !== src.id ? a.node_id : null);
    const image = pick ? info.outputs.find((o) => o.id === pick) : info.file;
    if (image?.kind !== 'image' || image.mime_type === SVG_MIME)
      throw new ToolError(
        `“${src.name}” has no picture${a.asset_id ? ' with that asset_id' : ' yet'} to split.`,
      );
    if (!hasKey('anthropic'))
      throw new ToolError(missingKey('anthropic', 'Splitting gear').message);
    if (image.size_bytes > 20 * 1024 * 1024)
      throw new ToolError('That picture is over 20 MB: split a smaller one.');
    const look = await claimLook(ctx, canvas, 'splitGear');
    const bytes = Buffer.from(
      await take(
        await ctx.admin.storage.from('library').download(image.storage_path),
      ).arrayBuffer(),
    );
    let plan;
    try {
      plan = await look(() =>
        planGear({
          image: bytes,
          prompt: a.prompt ?? src.c.prompt ?? '',
          name: src.name,
        }),
      );
    } catch (e) {
      throw new ToolError(
        e.status
          ? e.message
          : 'Claude couldn’t look at this picture. Try again.',
      );
    }
    // The node feeds its picked output, so pick the one being split.
    if (G.OUTPUTS.includes(src.kind) && info.file?.id !== image.id) {
      await patchItem(ctx, canvas, src.id, { pick: image.id });
      src.c = { ...src.c, pick: image.id };
    }
    // Beside it, all together: the pictures in a column, their 3D nodes
    // beside them, as the canvas's Split for 3D lays them out.
    const sizes = {
      imageW: G.NODE_W.image,
      modelH: G.EST_H['3d'] + 80,
      gap: G.LINK_GAP,
    };
    const room = gearRoom(gearGraph(plan, sizes), {
      imageW: G.NODE_W.image,
      modelW: G.NODE_W['3d'],
      gap: G.LINK_GAP,
    });
    const [x, y] = G.freeSpot(
      g,
      src.x + src.w + G.LINK_GAP,
      src.y,
      room.w,
      room.h,
      { right: true },
    );
    const nodes = gearGraph(plan, { ...sizes, x, y });
    const ids = new Map([
      ['source', src.id],
      ...nodes.map((n) => [n.ref, crypto.randomUUID()]),
    ]);
    const items = [];
    for (const n of nodes) {
      const id = ids.get(n.ref);
      const content = G.freshNode(g, n.kind, n.settings, {
        name: n.name,
        prompt: n.prompt || '',
        ...n.fixed,
        ...(n.gear ? { gear: { ...n.gear, body: ids.get(n.gear.body) } } : {}),
        ...(n.note ? { note: n.note } : {}),
        x: G.snap(n.at[0]),
        y: G.snap(n.at[1]),
        via: ctx.client,
      });
      fits(content);
      adopt(g, id, content);
      const e = {
        id: crypto.randomUUID(),
        content: { type: 'edge', from: ids.get(n.from), to: id },
      };
      g.edges.push({ id: e.id, from: ids.get(n.from), to: id });
      items.push({ id, content }, e);
    }
    await addItems(ctx, canvas, items);
    const made = nodes.map((n) => ({
      ref: n.ref,
      node_id: ids.get(n.ref),
      kind: n.kind,
      name: n.name,
      ...(n.gear ? { equip: { slot: n.gear.slot, size: n.gear.size } } : {}),
    }));
    await noted(
      ctx,
      canvas,
      g,
      `Split “${src.name}” for 3D: its T-pose turnaround${plan.gear.length ? ` and ${plan.gear.map((x) => x.name).join(', ')}` : ''}, ${plural(nodes.length, 'node')} waiting to run`,
      { tool: 'split_gear' },
    );
    return toolResult(
      [
        `${plan.note || `Split “${src.name}” for 3D.`} Added ${plural(nodes.length, 'node')} to “${canvas.name}”, none run yet: ${canvas.url}`,
        ...made.map(
          (m) =>
            `- ${m.ref} → ${m.kind} “${m.name}” [${m.node_id}]${m.equip ? ` · equips on the ${m.equip.slot.replace('_', ' ')}` : ''}`,
        ),
        'Run each picture node, then its 3D node (generate, with max_cents 0 first for the price). The body is made on Tripo’s Ultra geometry and rigged, without paid motions (its 3D editor’s Make 4 by code gives it idle, walk, run and jump, free); each piece is detailed and unrigged, and a cape stays on the body. Once they’re made, the 3D editor of the body’s model offers Equip gear, which puts each piece on its bone.',
      ].join('\n'),
      { subject: plan.subject, nodes: made, canvas_url: canvas.url },
    );
  },
  async apply_effects(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    const info = G.infoOf(src, lib);
    // The output asked for, or the one whose id was given as the node's.
    const pick = a.asset_id || (a.node_id !== src.id ? a.node_id : null);
    const image = pick ? info.outputs.find((o) => o.id === pick) : info.file;
    if (image?.kind !== 'image')
      throw new ToolError(
        `“${src.name}” has no image${a.asset_id ? ' with that asset_id' : ' yet'} to put effects on.`,
      );
    let body, size;
    try {
      const file = take(
        await ctx.admin.storage.from('library').download(rasterPath(image)),
      );
      body = Buffer.from(await file.arrayBuffer());
      const m = await sharp(body).metadata();
      size = Math.max(m.width, m.height);
    } catch {
      throw new ToolError(
        `“${src.name}”’s picture couldn’t be read. Try again.`,
      );
    }
    // A whole picture's effects, as the Edit tab's (its pixels' and blur),
    // their lengths made for its size.
    let list;
    try {
      list = effectsFromAgent(a.effects, { size, stills: true }) || [];
    } catch (e) {
      throw new ToolError(e.message);
    }
    const can = new Set(effectsFor('picture').map((d) => d.id));
    const out = list.filter((e) => !can.has(e.t));
    if (out.length)
      throw new ToolError(
        `A whole picture takes its pixels’ effects and blur; ${out.map((e) => e.t).join(', ')} would reach past its edges. Layers (split it first) takes them.`,
      );
    if (!list.some((e) => !e.off))
      throw new ToolError('Give at least one effect that isn’t hidden.');
    let made;
    try {
      made = await effectsPicture(body, list, {
        limit: FILE_MAX,
      });
    } catch (e) {
      if (/too large/.test(e?.message)) throw new ToolError(e.message);
      console.error('apply_effects failed', e);
      throw new ToolError('The picture couldn’t be made. Try again.');
    }
    const file = madeName(
      { name: src.name || image.name || image.prompt },
      'effects',
      made.ext,
    );
    const asset = await saveImage(ctx, canvas.workspace_id, {
      body: made.body,
      type: made.type,
      file,
      name: file,
    });
    lib.assets.set(asset.id, asset);
    // A new picture beside it, as the Edit tab keeps one.
    const r = G.rectOf(src);
    const [x, y] = G.freeSpot(
      g,
      r.x + r.w + G.LINK_GAP,
      r.y,
      G.NODE_W.asset,
      G.EST_H.asset,
      { right: true },
    );
    const id = crypto.randomUUID();
    const content = {
      type: 'asset',
      assetId: asset.id,
      name: clip(
        a.name || toolName(src.name || image.name || image.prompt, 'effects'),
        60,
      ),
      x,
      y,
      w: G.NODE_W.asset,
      z: G.maxZ(g) + 1,
      via: ctx.client,
    };
    adopt(g, id, content);
    await addItems(ctx, canvas, [{ id, content }]);
    const said = effectsLine(list);
    await noted(
      ctx,
      canvas,
      g,
      `Effects on “${clip(src.name, 80)}”: ${said} (free)`,
      { tool: 'apply_effects' },
    );
    const preview = await sharp(made.body)
      .resize(768, 768, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 72 })
      .toBuffer()
      .then((b) => [{ data: b.toString('base64'), mimeType: 'image/jpeg' }])
      .catch(() => []);
    return toolResult(
      [
        `Made “${content.name}” with ${said}: a new picture, ${made.width} × ${made.height}, as node ${id} beside “${src.name}” (library file ${asset.id}). Free; the original stays.`,
        ...(made.scaled
          ? [
              `It’s smaller than the original: pictures are made here with up to ${Math.round(FX_MAX_PIXELS / 1e5) / 10} million pixels.`,
            ]
          : []),
      ].join('\n'),
      {
        node_id: id,
        asset_id: asset.id,
        source_node_id: src.id,
        width: made.width,
        height: made.height,
        effects: describeEffects(list),
        canvas_url: canvas.url,
      },
      preview,
    );
  },
  async compose_image(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    // Each picture layer's file, once however often it's used.
    const bytes = new Map(),
      sizes = new Map();
    const fileOf = async (image, what) => {
      if (!bytes.has(image.id)) {
        try {
          const file = take(
            await ctx.admin.storage.from('library').download(rasterPath(image)),
          );
          const body = Buffer.from(await file.arrayBuffer());
          const m = await sharp(body).metadata();
          bytes.set(image.id, body);
          sizes.set(
            image.id,
            m.orientation >= 5 ? [m.height, m.width] : [m.width, m.height],
          );
        } catch {
          throw new ToolError(`${what}’s picture couldn’t be read. Try again.`);
        }
      }
      return image;
    };
    // A library file not on this canvas, as add_file takes one.
    const libraryFile = async (id, what) => {
      const image =
        lib.assets.get(id) ||
        take(
          await ctx.admin
            .from('assets')
            .select(ASSET_COLUMNS)
            .eq('id', id)
            .maybeSingle(),
        );
      if (
        !image ||
        image.workspace_id !== canvas.workspace_id ||
        image.archived
      )
        throw new ToolError(
          `${what}: that file isn’t in this canvas’s workspace (or it’s in the trash).`,
        );
      return image;
    };
    let first = null;
    const pictures = [],
      masks = [];
    for (const [i, l] of a.layers.entries()) {
      const what = `Layer ${i + 1}`;
      if ((l.text != null) === !!(l.node_id || l.asset_id))
        throw new ToolError(
          `${what} needs either text, or node_id or asset_id.`,
        );
      if (l.text != null) {
        if (l.mask_node_id || l.mask_asset_id)
          throw new ToolError(`${what}: a mask goes on a picture layer.`);
        pictures.push(null);
        masks.push(null);
        continue;
      }
      let mask = null;
      if (l.mask_node_id)
        mask = G.infoOf(nodeIn(g, l.mask_node_id, lib), lib).file;
      else if (l.mask_asset_id)
        mask = await libraryFile(l.mask_asset_id, `${what}’s mask`);
      if ((l.mask_node_id || l.mask_asset_id) && mask?.kind !== 'image')
        throw new ToolError(`${what}’s mask has no picture yet.`);
      if (mask) await fileOf(mask, `${what}’s mask`);
      masks.push(mask);
      let image,
        src = null;
      if (l.node_id) {
        src = nodeIn(g, l.node_id, lib);
        const info = G.infoOf(src, lib);
        const pick = l.asset_id || (l.node_id !== src.id ? l.node_id : null);
        image = pick ? info.outputs.find((o) => o.id === pick) : info.file;
      } else {
        image = await libraryFile(l.asset_id, what);
      }
      if (image?.kind !== 'image')
        throw new ToolError(
          `${what} has no image${l.asset_id ? ' with that asset_id' : ' yet'}.`,
        );
      await fileOf(image, what);
      first ||= { image, src };
      pictures.push(image);
    }
    const own = first && sizes.get(first.image.id);
    const W = a.width || own?.[0],
      H = a.height || own?.[1];
    if (!W || !H)
      throw new ToolError(
        'Give width and height: a picture of only words takes its size from them.',
      );
    if (W * H > 268e6) throw new ToolError('That’s too large a picture.');
    // As Layers keeps them, so it can open them.
    const items = a.layers.map((l, i) => {
      const image = pictures[i];
      const list = (() => {
        try {
          const size = image ? Math.max(...sizes.get(image.id)) : l.size || 64;
          return effectsFromAgent(l.effects, { size, stills: true });
        } catch (e) {
          throw new ToolError(`Layer ${i + 1}: ${e.message}`);
        }
      })();
      if (!image && list?.some((e) => EFFECT_BY_ID[e.t].pix))
        throw new ToolError(
          `Layer ${i + 1}: words take blur, a shadow, a glow and an outline, not ${list.find((e) => EFFECT_BY_ID[e.t].pix).t}.`,
        );
      const look = {
        ...(l.rotation ? { rot: l.rotation } : {}),
        ...(l.flip_x ? { flipX: true } : {}),
        ...(l.flip_y ? { flipY: true } : {}),
        ...(l.opacity != null && l.opacity < 1 ? { opacity: l.opacity } : {}),
        ...(l.blend && l.blend !== 'normal' ? { blend: l.blend } : {}),
        ...(list ? { fx: list } : {}),
      };
      const at = { x: l.x ?? 0, y: l.y ?? 0 };
      if (!image)
        return {
          id: crypto.randomUUID(),
          type: 'text',
          name: clip(l.name || l.text, 60),
          text: l.text,
          ...at,
          size: l.size || 64,
          color: l.color || '#ffffff',
          font: 'Inter',
          weight: l.weight || 700,
          ...(l.align && l.align !== 'left' ? { align: l.align } : {}),
          ...look,
        };
      const [iw, ih] = sizes.get(image.id);
      const w = l.w ?? (l.h ? (l.h * iw) / ih : iw),
        h = l.h ?? (l.w ? (l.w * ih) / iw : ih);
      return {
        id: crypto.randomUUID(),
        type: 'image',
        asset: image.id,
        name: clip(l.name || image.name || `Layer ${i + 1}`, 60),
        ...at,
        w,
        h,
        ...look,
        ...(masks[i] ? { mask: { asset: masks[i].id } } : {}),
      };
    });
    let made;
    try {
      made = await composeImage(
        { w: W, h: H, background: a.background, items },
        (it) => bytes.get(it.asset),
        { limit: FILE_MAX },
      );
    } catch (e) {
      if (/too large/.test(e?.message)) throw new ToolError(e.message);
      console.error('compose_image failed', e);
      throw new ToolError('The picture couldn’t be made. Try again.');
    }
    const from =
      first?.src?.name || first?.image.name || first?.image.prompt || 'Picture';
    const file = madeName({ name: from }, 'layers', made.ext);
    const asset = await saveImage(ctx, canvas.workspace_id, {
      body: made.body,
      type: made.type,
      file,
      name: file,
    });
    lib.assets.set(asset.id, asset);
    // Beside the first layer's node (else under what's there), outside any
    // section that node isn't in.
    const r = first?.src ? G.rectOf(first.src) : null;
    const mid = r ? [r.x + r.w / 2, r.y + r.h / 2] : null;
    const others = (g.sections || []).filter(
      (s) =>
        !(
          mid &&
          mid[0] > s.x &&
          mid[0] < s.x + s.w &&
          mid[1] > s.y &&
          mid[1] < s.y + s.h
        ),
    );
    const [x, y] = r
      ? G.freeSpot(
          g,
          r.x + r.w + G.LINK_GAP,
          r.y,
          G.NODE_W.asset,
          G.EST_H.asset,
          { right: true, extra: others },
        )
      : G.belowAll(g);
    const id = crypto.randomUUID();
    // Its layers, for Layers, unless they're more than a node holds.
    const layers = { of: asset.id, w: W, h: H, items, runs: [] };
    const content = {
      type: 'asset',
      assetId: asset.id,
      name: clip(a.name || toolName(from, 'layers'), 60),
      x,
      y,
      w: G.NODE_W.asset,
      z: G.maxZ(g) + 1,
      via: ctx.client,
      ...(JSON.stringify(layers).length <= 12000 ? { layers } : {}),
    };
    adopt(g, id, content);
    await addItems(ctx, canvas, [{ id, content }]);
    await noted(
      ctx,
      canvas,
      g,
      `Composed ${plural(items.length, 'layer')} into “${content.name}” (free)`,
      { tool: 'compose_image' },
    );
    const preview = await sharp(made.body)
      .resize(768, 768, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 72 })
      .toBuffer()
      .then((b) => [{ data: b.toString('base64'), mimeType: 'image/jpeg' }])
      .catch(() => []);
    return toolResult(
      [
        `Made “${content.name}” from ${plural(items.length, 'layer')}: a new picture, ${made.width} × ${made.height}, as node ${id}${r ? ` beside “${first.src.name}”` : ''} (library file ${asset.id}). Free.${content.layers ? ' It opens in Layers with its layers.' : ''}`,
        ...(made.scaled
          ? [
              `It’s smaller than asked: pictures are made here with up to ${Math.round(COMPOSE_MOST / 1e5) / 10} million pixels.`,
            ]
          : []),
      ].join('\n'),
      {
        node_id: id,
        asset_id: asset.id,
        width: made.width,
        height: made.height,
        layers: items.length,
        canvas_url: canvas.url,
      },
      preview,
    );
  },
  async turn_into_skill(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const src = nodeIn(g, a.node_id, lib);
    if (
      !['text', 'doc', 'asset', 'image', 'video', '3d', 'code'].includes(
        src.kind,
      )
    )
      throw new ToolError(`A skill can’t be written from “${src.name}”.`);
    // Claude Sonnet 5.6, where the canvas runs its skills, when it's set up.
    const writer = modelAsked(
      'code',
      providers().anthropic ? 'claude-sonnet-5-6' : null,
    );
    const content = G.freshNode(
      g,
      'code',
      { model: writer.id, effort: 'high', format: 'skill' },
      {
        name: G.autoName(g, 'code', 'Skill'),
        prompt: a.prompt || '',
        via: ctx.client,
      },
    );
    const [x, y] = G.freeSpot(
      g,
      src.x + src.w + G.LINK_GAP,
      src.y,
      content.w,
      G.EST_H.code,
      { right: true },
    );
    Object.assign(content, { x, y });
    const id = crypto.randomUUID();
    const n = adopt(g, id, content);
    // Linked straight in, whatever the source, as the canvas's Turn into skill does.
    const e = {
      id: crypto.randomUUID(),
      content: { type: 'edge', from: src.id, to: id },
    };
    g.edges.push({ id: e.id, from: src.id, to: id });
    await addItems(ctx, canvas, [{ id, content }, e]);
    const r = await runNode(ctx, canvas, g, lib, n, {
      maxCents: a.max_cents,
    });
    const said = ranText(canvas, n, r);
    await noted(
      ctx,
      canvas,
      g,
      `${r.ran ? 'Writing' : 'Priced'} a skill from “${src.name}”${r.ran ? ` · up to ${money(r.price)}` : ''}`,
      {
        tool: 'turn_into_skill',
        credits: r.ran ? r.price : 0,
        jobId: r.job?.id,
      },
    );
    return toolResult(said.text, {
      status: said.status,
      node_id: id,
      job_id: r.job?.id || null,
      cents: r.price,
      canvas_url: canvas.url,
    });
  },
  async check_node(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const loaded = await loadCanvas(ctx, canvas);
    let g = loaded.g;
    let lib = loaded.lib;
    let n = nodeIn(g, a.node_id, lib);
    // A video edit: its clips and export, once an export asked for is done.
    if (n.kind === 'movie') {
      if (exportOf(n.c) && !n.c.render.error && a.wait) {
        const after = await rendered(ctx, canvas, n.id, n.c.render.at, a.wait);
        if (after) ({ g, lib } = await loadCanvas(ctx, canvas));
        n = g.byId.get(a.node_id) || n;
      }
      // Its cameras being fixed (fix_cameras), or a tab finishing them:
      // waited for, as asked.
      const busy = (f) => fixGoing(f) || fixQueued(f);
      if (a.wait && !exportOf(n.c) && busy(n.c.camFix)) {
        const until = Date.now() + Math.min(a.wait, WAIT_MAX) * 1000;
        while (Date.now() + 2000 <= until) {
          await sleep(2000);
          const row = take(
            await ctx.admin
              .from('canvas_items')
              .select('content')
              .eq('id', n.id)
              .maybeSingle(),
          );
          if (!busy(row?.content?.camFix)) break;
        }
        ({ g, lib } = await loadCanvas(ctx, canvas));
        n = g.byId.get(a.node_id) || n;
      }
      if (n.c.camFix && !exportOf(n.c))
        return camerasAnswer(ctx, canvas, g, lib, n);
      return videoAnswer(ctx, canvas, g, lib, n);
    }
    // A recording whose voice is being cleaned (update_node clean_now, or
    // a take just in): waited for, as asked.
    if (n.kind === 'asset' && n.c.rec?.job && a.wait) {
      const until = Date.now() + Math.min(a.wait, WAIT_MAX) * 1000;
      while (Date.now() + 3000 <= until) {
        await sleep(3000);
        const row = take(
          await ctx.admin
            .from('canvas_items')
            .select('content')
            .eq('id', n.id)
            .maybeSingle(),
        );
        if (!row?.content?.rec?.job) break;
      }
      ({ g, lib } = await loadCanvas(ctx, canvas));
      n = nodeIn(g, a.node_id, lib);
    }
    // A 3D agent's edit of it (edit_model): waited for, and said in words.
    let agentRun = runOn(n.c, ctx.user.id);
    if (runGoing(agentRun) && a.wait) {
      agentRun = await agentRunWait(ctx, canvas, n.id, agentRun.id, a.wait);
      ({ g, lib } = await loadCanvas(ctx, canvas));
      n = nodeIn(g, a.node_id, lib);
    }
    const open = await settle(ctx, canvas, n, lib, a.wait || 0);
    // Outputs saved while waiting.
    if (G.OUTPUTS.includes(n.kind))
      lib = await libraryFor(ctx, canvas.workspace_id, g);
    // A site run that's done: its design system and data made nodes of
    // their own, as the canvas does.
    const site = !open
      ? await finishSiteRun(ctx, canvas, g, lib, n).catch((e) => {
          console.error('MCP site parts', e?.message);
          return null;
        })
      : null;
    if (site) {
      ({ g, lib } = await loadCanvas(ctx, canvas));
      n = nodeIn(g, a.node_id, lib);
    }
    const info = G.infoOf(n, lib);
    const newest = info.runs[0];
    const fresh = newest ? lib.outputs.get(newest.id) || [] : info.outputs;
    const urls = await signed(ctx, info.outputs.slice(0, 12));
    const d = G.describeNode(g, lib, n, urls);
    const lines = [G.nodeLine(g, lib, n, { urls })];
    if (n.kind === 'asset' && n.c.rec?.job)
      lines.push(
        'Still cleaning its voice. Call check_node again with wait to keep waiting.',
      );
    if (
      agentRun &&
      (runGoing(agentRun) ||
        Date.now() - (Date.parse(agentRun.ended || agentRun.at) || 0) <
          AGAIN_AFTER)
    )
      lines.push(...agentRunLines(canvas, n.name, agentRun));
    if (open)
      lines.push(
        `Still generating (${newest?.status || 'queued'}). Call check_node again with wait to keep waiting.`,
      );
    else if (info.status === 'failed') {
      const hint = newest
        ? await failureHint(ctx, g, lib, n, newest).catch(() => '')
        : '';
      lines.push(
        `The last run failed: ${String(info.error || 'the provider couldn’t make it').replace(/\.$/, '')}.${hint ? ` ${hint}` : ''}`,
      );
    }
    if (fresh.length && !open)
      lines.push(
        `Newest run made ${plural(fresh.length, 'file')}:`,
        ...fresh.map((f) => {
          const said = G.factsLine(G.fileFacts(f));
          return `- ${f.kind}${said ? ` (${said})` : ''} [${f.id}] ${urls.get(f.id) || ''}`;
        }),
        'Links last an hour.',
      );
    // What the newest run cost: its hold until it settles, then the charge.
    const paid =
      newest &&
      !newest.missing &&
      (await ctx.admin
        .from('run_costs')
        .select('maximum,charged,status')
        .eq('job_id', newest.id)
        .maybeSingle()
        .then((r) => r.data));
    if (paid?.status === 'settled')
      lines.push(
        `It cost ${money(paid.charged ?? paid.maximum)}${paid.charged != null && paid.charged < paid.maximum ? ` (it could have cost up to ${money(paid.maximum)})` : ''}.`,
      );
    // A Seedance draft: it can be made final (make_final), and for what.
    const drafted =
      !open && fresh[0]?.kind === 'video' && newest && !newest.missing
        ? modelsFor('video').find((m) => m.draft && m.endpoint === newest.model)
        : null;
    const draftRun = drafted
      ? (
          await ctx.admin
            .from('generation_jobs')
            .select('status,usage,created_at')
            .eq('id', newest.id)
            .maybeSingle()
        ).data
      : null;
    if (draftRun?.usage?.draft && finalReady(draftRun))
      lines.push(
        `It’s a ${DRAFT_RES} draft: make_final with node_id ${n.id} makes the same take at ${FINAL_RES} for up to ${money(finalCredits(drafted, draftRun.usage.draft))}, until ${new Date(Date.parse(draftRun.created_at) + DRAFT_DAYS * 86400e3).toISOString().slice(0, 10)}.`,
      );
    else if (paid?.status === 'refunded') lines.push('');
    else if (paid?.status === 'reserved')
      lines.push(`Up to ${money(paid.maximum)} held until it settles.`);
    if (site?.made.length)
      lines.push(
        `The site’s parts are nodes of their own now: ${site.made.join(' and ')}. get_site shows it; set_data, set_variables and set_component change it, and its pages follow.`,
      );
    let skill = null;
    const md = fresh.find((f) => f.mime_type === 'text/markdown');
    if (md && !open) {
      skill = await textOf(ctx, md);
      if (skill) lines.push('', 'The SKILL.md:', '', skill);
    }
    const images = open ? [] : await previews(ctx, fresh);
    return toolResult(
      lines.join('\n'),
      {
        ...d,
        canvas_id: canvas.id,
        canvas_url: canvas.url,
        still_running:
          open > 0 || (runGoing(agentRun) && !runExpired(agentRun)),
        ...(agentRun
          ? {
              agent: {
                state: agentRun.state,
                tab: runGoing(agentRun)
                  ? claimLive(agentRun)
                    ? 'working'
                    : agentRun.claim
                      ? 'closed'
                      : 'none'
                  : null,
                most: agentRun.most ?? null,
                spent: agentRun.spent ?? null,
                changes: agentRun.count ?? null,
                error: agentRun.error || null,
              },
            }
          : {}),
        newest: fresh.map((f) => f.id),
        files: open
          ? []
          : fresh.map((f) => ({
              id: f.id,
              kind: f.kind,
              url: urls.get(f.id) || null,
            })),
        cost: paid
          ? {
              status: paid.status,
              held: paid.maximum,
              charged: paid.charged ?? null,
            }
          : null,
        skill,
      },
      images,
    );
  },
  async look(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const {
      said,
      shown,
      later = false,
      unsure = false,
    } = await lookAt(ctx, canvas, g, lib, n);
    const pictures = shown.slice(0, LOOK_MOST);
    return toolResult(
      [
        G.nodeLine(g, lib, n),
        ...said,
        pictures.length
          ? `${pictures.length === 1 ? 'Its picture comes' : `${pictures.length} pictures come`} with this answer${unsure ? '' : ', as it is now in Fil'}:`
          : 'No picture comes with this answer.',
        ...pictures.map((p, i) => `- Image ${i + 1}: ${p.says}`),
      ].join('\n'),
      {
        node_id: n.id,
        canvas_id: canvas.id,
        canvas_url: canvas.url,
        pictures: pictures.map((p) => p.says),
        look_again: later,
      },
      pictures.map((p) => p.picture),
    );
  },

  async get_site(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    let { g, lib } = await loadCanvas(ctx, canvas);
    // Site runs finished with no canvas open are taken apart first.
    {
      let finished = false;
      for (const n of g.nodes)
        if (
          await finishSiteRun(ctx, canvas, g, lib, n).catch((e) => {
            console.error('MCP site parts', e?.message);
            return null;
          })
        )
          finished = true;
      if (finished) ({ g, lib } = await loadCanvas(ctx, canvas));
    }
    const sites = [];
    const seen = new Set();
    const starts = a.node_id
      ? [nodeIn(g, a.node_id, lib)]
      : [
          ...g.nodes.filter((n) => roleOfNode(lib, n) === 'system'),
          ...g.nodes.filter((n) => roleOfNode(lib, n) === 'page'),
        ];
    for (const n of starts) {
      if (seen.has(n.id)) continue;
      // Only a page, design system or data is part of a site, and a page on
      // its own with no system or data isn't one.
      if (!['page', 'system', 'data'].includes(roleOfNode(lib, n))) continue;
      const s = siteOf(g, lib, n);
      if (!s.system && !s.data.length) continue;
      for (const x of [s.system, ...s.data, ...s.pages].filter(Boolean))
        seen.add(x.id);
      sites.push(s);
    }
    if (!sites.length)
      return toolResult(
        a.node_id
          ? 'That node isn’t part of a site.'
          : 'There are no sites on this canvas. A Code node with format "site" makes one: a page, its design system and its data.',
        { sites: [] },
      );
    const out = [];
    const lines = [];
    for (const s of sites) {
      const sysAsset = s.system && fileOfNode(lib, s.system);
      const sysText = sysAsset ? await fileText(ctx, sysAsset) : null;
      const tokens = sysText ? tokensOf(sysText) : [];
      // (One brought in from another site's system names it: its node,
      // design/libraries.js.)
      const comps = sysText
        ? componentsOf(sysText).map((c) => ({
            key: c.key,
            name: c.name,
            ...(c.from ? { library: c.from.split(':')[0] } : {}),
          }))
        : [];
      const data = [];
      for (const d of s.data) {
        const da = fileOfNode(lib, d);
        let collections = [];
        try {
          collections = readData(
            await fileText(ctx, da),
            dataKind(da.mime_type) || 'json',
            da.name,
          ).collections.map((c) => ({
            key: c.key,
            list: c.list,
            entries: c.items.length,
            fields: c.fields.map((f) => ({ key: f.key, type: f.type })),
          }));
        } catch (e) {
          collections = [];
        }
        data.push({
          node_id: d.id,
          name: d.name,
          kind: dataKind(da?.mime_type),
          collections,
        });
      }
      const pages = [];
      for (const p of s.pages) {
        const pa = fileOfNode(lib, p);
        const text = pa ? await fileText(ctx, pa) : null;
        const f = text != null ? pageFacts(text) : null;
        // Its own settings, in its head (set_site's page).
        const h = f && !f.react ? pageHead(text) : null;
        pages.push({
          node_id: p.id,
          name: p.name,
          address: `${siteSlug(s.pages, p) || 'index'}.html`,
          ...(f || {}),
          ...(h
            ? {
                settings: {
                  title: h.title,
                  description: h.description,
                  noindex: h.noindex,
                  image: h.image,
                },
              }
            : {}),
        });
      }
      out.push({
        system: s.system
          ? {
              node_id: s.system.id,
              name: s.system.name,
              tokens: tokens.map((t) => ({
                name: t.name,
                value: t.value,
                type: t.type,
              })),
              components: comps,
            }
          : null,
        data,
        pages,
      });
      const own = (h) =>
        h &&
        [
          h.title && `title “${h.title.slice(0, 120)}”`,
          h.description && `description “${h.description.slice(0, 160)}”`,
          h.noindex && 'hidden from search engines',
          h.image && `social image ${h.image.slice(0, 120)}`,
        ]
          .filter(Boolean)
          .join(' · ');
      lines.push(
        `Site${s.system ? ` built on “${s.system.name}”` : ''} · ${plural(pages.length, 'page')}${data.length ? ` · data ${data.map((d) => `“${d.name}”`).join(', ')}` : ''}`,
        ...pages.flatMap((p) => [
          p.react
            ? `- React app “${p.name}” [${p.node_id}] · modules ${p.react.modules.join(', ')}${p.react.components.length ? ` · components ${p.react.components.join(', ')}` : ''}`
            : `- page “${p.name}” [${p.node_id}] at ${p.address}${p.links?.length ? ` · links ${p.links.join(', ')}` : ''}${
                Object.keys(p.components || {}).length
                  ? ` · components ${Object.entries(p.components)
                      .map(([k, c]) => (c > 1 ? `${k} ×${c}` : k))
                      .join(', ')}`
                  : ''
              }${p.lists?.length ? ` · lists ${p.lists.join(', ')}` : ''}`,
          ...(own(p.settings) ? [`  its settings: ${own(p.settings)}`] : []),
        ]),
        ...(s.system
          ? [
              `- design system “${s.system.name}” [${s.system.id}] · ${plural(tokens.length, 'variable')}${comps.length ? ` · components ${comps.map((c) => `${c.key} (“${c.name}”${c.library ? `, from the library [${c.library}]` : ''})`).join(', ')}` : ''}`,
              tokens.length
                ? `  variables: ${tokens
                    .slice(0, 40)
                    .map((t) => `${t.name}: ${t.value}`)
                    .join('; ')}${tokens.length > 40 ? '; …' : ''}`
                : null,
            ].filter(Boolean)
          : []),
        ...data.flatMap((d) => [
          `- data “${d.name}” [${d.node_id}] (${d.kind})`,
          ...d.collections.map(
            (c) =>
              `  ${c.key}: ${c.list ? plural(c.entries, 'entry', 'entries') : 'one entry'} · ${kindsLine(c)}`,
          ),
        ]),
        '',
      );
    }
    lines.push(
      'read_file reads any of these; write_file, set_data, set_variables and set_component change them, and the pages follow. set_site changes a page’s own settings, its address and which page is the home page. Fil doesn’t host sites: Download on the site in Fil gives its files, to put on any host.',
    );
    return toolResult(lines.join('\n'), { sites: out, canvas_url: canvas.url });
  },
  async set_site(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const site = siteOf(g, lib, n);
    const page = await pageSettingsOf(ctx, lib, n, site);
    if (!page)
      throw new ToolError(
        `“${n.name}” isn’t a page, so it has no page settings${roleOfNode(lib, n) === 'page' ? ' (a React app keeps its title in its own code: set_module)' : ''}. Give the node_id of one of the site’s pages (get_site lists them).`,
      );
    // Its social image, a picture of the workspace's by its file id.
    const pg = { ...a.page };
    if (pg.image) {
      const row = take(
        await ctx.admin
          .from('assets')
          .select('id,name,kind,workspace_id,archived')
          .eq('id', pg.image)
          .maybeSingle(),
      );
      if (!row || row.workspace_id !== canvas.workspace_id || row.archived)
        throw new ToolError(
          'page.image: that file isn’t in this canvas’s library. search_library finds a picture’s id, and upload_file puts one there.',
        );
      if (row.kind !== 'image')
        throw new ToolError('page.image has to be a picture.');
      pg.image = { id: row.id, name: row.name || 'A picture' };
    }
    const p = pageSteps(pg, {
      page,
      pages: site.system
        ? site.pages.map((x) => ({ ...x, slug: siteSlug(site.pages, x) }))
        : [],
    });
    const bad = p.rows.filter((r) => r.bad);
    if (bad.length)
      throw new ToolError(
        `Nothing was changed. ${bad.map((r) => `${r.label}: ${r.bad}`).join(' ')}`,
      );
    if (!p.rows.length) {
      if (!p.same.length)
        throw new ToolError(
          'Say what to change in page: its title, description, search, image, path or home.',
        );
      return toolResult(`Nothing to change: ${p.same.join('; ')}.`, {
        changed: [],
      });
    }
    // Its own head first, a new version of it: emptied, its title is its
    // name (as Page settings leave it).
    if (p.meta) {
      const meta =
        'title' in p.meta && !p.meta.title
          ? { ...p.meta, title: page.name }
          : p.meta;
      const text = withPageHead(page.text, meta);
      const why = fileProblem('page', text, page.file);
      if (why) throw new ToolError(why);
      if (text !== page.text)
        await saveFile(ctx, canvas, n, page.file, text, {
          note: 'Page settings changed by an agent',
        });
    }
    // Then where it lives, kept on the nodes, with every link in the site
    // following (as WorkspaceCanvas.jsx setPagePath and setHomePage).
    let updated = [];
    if (p.nodes.size) {
      for (const [id, fields] of p.nodes)
        await patchItem(ctx, canvas, id, fields);
      ({ updated } = await relinkSite(
        ctx,
        canvas,
        n,
        p.moves,
        p.moves.length > 1
          ? `${n.name} is the home page`
          : `${n.name} at /${p.moves[0]?.to || ''}`,
      ));
    }
    await noted(
      ctx,
      canvas,
      g,
      `Changed “${n.name}”: ${p.rows.map((r) => r.label).join(', ')}`,
      { tool: 'set_site' },
    );
    const w = (v) => (v ? `“${String(v).slice(0, 160)}”` : 'none');
    return toolResult(
      [
        `Changed “${n.name}” (free):`,
        ...p.rows.map(
          (r) =>
            `- ${r.label}: ${r.from !== r.to ? `${w(r.from)} → ` : ''}${w(r.to)}${r.note ? ` (${r.note})` : ''}`,
        ),
        ...(updated.length
          ? [`The links on ${updated.join(', ')} follow.`]
          : []),
        ...(p.same.length ? [`Already so: ${p.same.join('; ')}.`] : []),
      ].join('\n'),
      {
        changed: p.rows.map(({ id, label, from, to }) => ({
          id,
          label,
          from,
          to,
        })),
      },
    );
  },
  async read_file(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const f = fileOfNode(lib, n);
    // A document or skill on the canvas: its text, as update_node takes it.
    if (!f && n.kind === 'doc' && !n.c.url)
      return docRead(n, a, isCalcDoc(n.c) ? lib.rates : null);
    // A Lottie animation: its JSON (motionRead); a Rive one says what it is.
    if (n.kind === 'asset' && isMotionAsset(f)) return motionRead(ctx, n, f, a);
    const role = roleOf(f);
    if (
      !f ||
      !['page', 'system', 'data', 'skill', 'article', 'text', ...KEPT].includes(
        role,
      )
    )
      throw new ToolError(
        f
          ? `“${n.name}” isn’t a code file (a page, design system, data, skill, article, text, calendar, task list, Kanban board or post).`
          : KEPT.includes(n.c.format)
            ? `“${n.name}” has no file yet: generate it, or write its first version with write_file.`
            : `“${n.name}” has no file yet.`,
      );
    let text = await fileText(ctx, f);
    // A React app without the studio's runtime, which it writes back.
    const app = role === 'page' && isReactText(text);
    if (app) text = bareApp(text);
    const max = Math.min(a.max_chars || READ_MAX, READ_MAX);
    const cut = text.length > max;
    // A calendar, task list or board: what it holds as of today; a post, what it
    // is.
    let held = '';
    if (PLAN_FORMATS.includes(role))
      try {
        held = `\n${planSummary(readPlan(text, role), role, dayKey())} (as of ${dayKey()}). write_file saves a new version; keep each item’s id.`;
      } catch {
        /* one that doesn't read shows as it is */
      }
    if (role === 'post')
      try {
        held = `\n${postSummary(readPost(text))}. write_file saves a new version.`;
      } catch {
        /* one that doesn't read shows as it is */
      }
    return toolResult(
      `“${n.name}” · ${app ? 'React app' : role === 'system' ? 'design system' : role === 'tasks' ? 'task list' : role === 'kanban' ? 'Kanban board' : role} · ${f.mime_type} · ${plural(text.length, 'character')}${cut ? ` (the first ${max} here)` : ''}${app ? '\nIts modules are the data-fil-module blocks (a </script> in one shows as <\\/script>); set_module changes one. The studio’s runtime (<script data-fil-runtime>) is written in when it’s saved.' : ''}${held}\n\n${cut ? text.slice(0, max) : text}`,
      {
        node_id: n.id,
        asset_id: f.id,
        role,
        mime_type: f.mime_type,
        length: text.length,
        truncated: cut,
        text: cut ? text.slice(0, max) : text,
      },
    );
  },
  async write_file(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const f = fileOfNode(lib, n);
    const role = roleOf(f);
    if ((a.text == null) === !a.edits?.length)
      throw new ToolError(
        'Give either text (the whole file) or edits (find and replace), not both.',
      );
    // A Lottie animation: a new file for its node (motionWrite).
    if (n.kind === 'asset' && isMotionAsset(f))
      return motionWrite(ctx, canvas, g, n, f, a);
    if (!f && n.kind === 'doc' && !n.c.url)
      return docWrite(ctx, canvas, g, n, a);
    // A calendar, task list or post with no file yet: this is its first.
    if (!f && n.kind === 'code' && KEPT.includes(n.c.format))
      return firstPlan(ctx, canvas, g, n, a);
    // So is a one-page node's page (motion design, a page, a component).
    if (!f && n.kind === 'code' && FIRST_PAGES.includes(n.c.format))
      return firstPage(ctx, canvas, g, n, a);
    if (!f)
      throw new ToolError(
        `“${n.name}” has no file yet: generate it first, or add a page with add_page.`,
      );
    const before = await fileText(ctx, f);
    // A React app's edits are to it as read_file shows it.
    let text = a.edits?.length
      ? withEdits(
          isReactText(before) ? bareApp(before) : before,
          a.edits,
          'file',
        )
      : a.text;
    if (role === 'page' && isReactText(text)) {
      // A React app keeps its data block as its data node has it, and the
      // studio's runtime.
      const site = siteOf(g, lib, n);
      const feeding = new Set(
        g.edges.filter((e) => e.to === n.id).map((e) => e.from),
      );
      const datas = [];
      for (const d of site.data.filter((x) => feeding.has(x.id))) {
        const da = fileOfNode(lib, d);
        try {
          datas.push(
            readData(
              await fileText(ctx, da),
              dataKind(da.mime_type) || 'json',
              da.name,
            ),
          );
        } catch {
          /* data that doesn't read isn't shown */
        }
      }
      if (datas.length) {
        withDom();
        text = pageInStep(text, { plain: plainOf(...datas) });
      }
      text = withRuntime(text);
    }
    const why = fileProblem(role, text, f);
    if (why) throw new ToolError(why);
    // Kept tidy, every item with its id.
    if (KEPT.includes(role)) text = tidy(role, text);
    if (
      text === before ||
      (isReactText(text) && text === withRuntime(bareApp(before)))
    )
      return toolResult(`“${n.name}” is already that.`, {
        node_id: n.id,
        changed: false,
      });
    const out = await saveFile(ctx, canvas, n, f, text, {
      note: a.note || 'Changed by an agent',
    });
    const updated =
      role === 'system' || role === 'data'
        ? await keepInStep(ctx, canvas, g, lib, n, text)
        : [];
    await noted(
      ctx,
      canvas,
      g,
      `Changed “${n.name}”${updated.length ? `, and updated ${updated.join(', ')}` : ''}`,
      { tool: 'write_file' },
    );
    return toolResult(
      `Saved a new version of “${n.name}”.${updated.length ? ` Updated ${plural(updated.length, 'page')} it feeds: ${updated.join(', ')}.` : ''}`,
      { node_id: n.id, asset_id: out.asset.id, updated },
    );
  },
  async set_data(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const f = fileOfNode(lib, n);
    if (roleOf(f) !== 'data')
      throw new ToolError(
        `“${n.name}” isn’t site data. get_site lists a site’s data nodes.`,
      );
    const kind = dataKind(f.mime_type) || 'json';
    const was = await fileText(ctx, f);
    let d = readData(was, kind, f.name);
    try {
      d = changeData(
        d,
        { fields: a.fields, set: a.set, add: a.add, remove: a.remove },
        { name: n.name },
      );
    } catch (e) {
      if (e.change) throw new ToolError(e.message);
      throw e;
    }
    const text = writeData(d);
    const why = fileProblem('data', text, f);
    if (why) throw new ToolError(why);
    if (text === was)
      return toolResult(`“${n.name}” already has that.`, {
        node_id: n.id,
        changed: false,
      });
    const out = await saveFile(ctx, canvas, n, f, text, {
      note: a.note || 'Content changed by an agent',
    });
    const updated = await keepInStep(ctx, canvas, g, lib, n, text);
    await noted(
      ctx,
      canvas,
      g,
      `Changed the content in “${n.name}”${updated.length ? `, and updated ${updated.join(', ')}` : ''}`,
      { tool: 'set_data' },
    );
    return toolResult(
      `Saved “${n.name}”.${updated.length ? ` Updated ${plural(updated.length, 'page')} showing it: ${updated.join(', ')}.` : ' No page shows what changed.'}`,
      {
        node_id: n.id,
        asset_id: out.asset.id,
        updated,
      },
    );
  },
  async set_variables(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const vars = Object.entries(a.variables || {});
    if (!vars.length)
      throw new ToolError(
        'Give variables to set, such as { "--color-accent": "#b4532a" }.',
      );
    for (const [k, v] of vars)
      if (!/^--[\w-]{1,100}$/.test(k) || !cleanToken({ name: k, value: v }))
        throw new ToolError(
          `${k}: a variable is --name, and its value can’t have ; { } < > or comments.`,
        );
    const f = fileOfNode(lib, n);
    const role = roleOf(f);
    if (!f || !['page', 'system'].includes(role))
      throw new ToolError(
        f
          ? `“${n.name}” isn’t a page or a design system.`
          : `“${n.name}” has no file yet.`,
      );
    // A page whose tokens come from its design system: they're set there
    // (new ones too), or a page's own sync would undo them. What the page
    // declares in its own CSS stays the page's.
    const pageText0 = role === 'page' ? await fileText(ctx, f) : null;
    const named =
      pageText0 &&
      /<style\b[^>]*\bdata-fil-tokens\b[^>]*\bdata-system="([0-9a-f-]{36})"/i.exec(
        pageText0,
      )?.[1];
    // The system linked to it first: a site pasted whole still names its
    // original's in the file they share.
    const linked = g.edges
      .filter((e) => e.to === n.id)
      .map((e) => g.byId.get(e.from))
      .filter((x) => x && roleOfNode(lib, x) === 'system');
    const sysNode =
      role === 'system'
        ? n
        : linked.find((x) => x.id === named) ||
          linked[0] ||
          (named &&
          g.byId.get(named) &&
          roleOfNode(lib, g.byId.get(named)) === 'system'
            ? g.byId.get(named)
            : null);
    const own = pageText0 && sysNode ? pageVarsOwn(pageText0) : new Set();
    const toSystem = sysNode ? vars.filter(([k]) => !own.has(k)) : [];
    const toPage =
      role === 'page' ? vars.filter(([k]) => !sysNode || own.has(k)) : [];
    const said = [];
    let updated = [],
      last = null;
    if (toSystem.length) {
      const sf = fileOfNode(lib, sysNode);
      const before = await fileText(ctx, sf);
      const text = withVariables(before, Object.fromEntries(toSystem));
      if (text !== before) {
        const why = fileProblem('system', text, sf);
        if (why) throw new ToolError(why);
        last = await saveFile(ctx, canvas, sysNode, sf, text, {
          note: a.note || 'Variables set by an agent',
        });
        updated = await keepInStep(ctx, canvas, g, lib, sysNode, text);
        said.push(
          `${plural(toSystem.length, 'variable')} in “${sysNode.name}”`,
        );
      }
    }
    if (toPage.length) {
      // The page as it is now (its system's change may have updated it).
      const fresh = toSystem.length
        ? await loadCanvas(ctx, canvas)
        : { g, lib };
      const pn = fresh.g.byId.get(n.id) || n;
      const pf = fileOfNode(fresh.lib, pn) || f;
      const before = await fileText(ctx, pf);
      const text = setPageVars(before, toPage);
      if (text !== before) {
        const why = fileProblem('page', text, pf);
        if (why) throw new ToolError(why);
        last = await saveFile(ctx, canvas, pn, pf, text, {
          note: a.note || 'Variables set by an agent',
        });
        said.push(`${plural(toPage.length, 'variable')} in “${n.name}”`);
      }
    }
    if (!said.length)
      return toolResult('They already have those values.', {
        node_id: n.id,
        changed: false,
      });
    await noted(
      ctx,
      canvas,
      g,
      `Set ${vars.map(([k]) => k).join(', ')} (${said.join(' and ')})`,
      { tool: 'set_variables' },
    );
    return toolResult(
      `Set ${said.join(' and ')}.${updated.length ? ` Updated ${plural(updated.length, 'page')}: ${updated.join(', ')}.` : ''}`,
      { node_id: n.id, asset_id: last?.asset.id, updated },
    );
  },
  async set_component(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const f = fileOfNode(lib, n);
    if (roleOf(f) !== 'system')
      throw new ToolError(
        `“${n.name}” isn’t a design system. get_site names a site’s.`,
      );
    const key = String(a.key || '').toLowerCase();
    const before = await fileText(ctx, f);
    withDom();
    let text, had;
    try {
      ({ text, had } = withComponentChange(before, { ...a, key }));
    } catch (e) {
      if (e.change) throw new ToolError(e.message);
      throw e;
    }
    const why = fileProblem('system', text, f);
    if (why) throw new ToolError(why);
    if (text === before)
      return toolResult(`${key} is already that.`, {
        node_id: n.id,
        changed: false,
      });
    const out = await saveFile(ctx, canvas, n, f, text, {
      note: a.note || `${had ? 'Changed' : 'Added'} the ${key} component`,
    });
    const updated = await keepInStep(ctx, canvas, g, lib, n, text);
    await noted(
      ctx,
      canvas,
      g,
      `${had ? 'Changed' : 'Added'} the ${key} component in “${n.name}”`,
      { tool: 'set_component' },
    );
    return toolResult(
      `${had ? 'Changed' : 'Added'} ${key} in “${n.name}”.${updated.length ? ` Updated ${plural(updated.length, 'page')} using it: ${updated.join(', ')}.` : had ? '' : ' A page uses it as markup with class fc-' + key + ' and data-fil-component="' + key + '" (write_file, or generate).'}`,
      { node_id: n.id, asset_id: out.asset.id, updated },
    );
  },
  async set_module(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const f = fileOfNode(lib, n);
    const before = f && roleOf(f) === 'page' ? await fileText(ctx, f) : null;
    if (!before || !isReactText(before))
      throw new ToolError(
        `“${n.name}” isn’t a React app. A Code node with format "react" makes one; a page is changed with write_file.`,
      );
    if (!('code' in a))
      throw new ToolError('Give code: the whole module, or null to remove it.');
    const path = modulePath(a.path);
    if (!path)
      throw new ToolError(
        'A module’s path is a file under src/ ending in .jsx, .js, .tsx, .ts, .css or .json, such as src/components/Hero.jsx.',
      );
    if (path === 'src/data.json')
      throw new ToolError(
        'The app’s data is its data block, kept in step with its data node: change it with set_data (get_site names the node).',
      );
    const had = modulesOf(before).find((m) => m.path === path);
    if (a.code == null && !had) throw new ToolError(`The app has no ${path}.`);
    if (a.code == null && /^src\/App\.\w+$/.test(path))
      throw new ToolError('The app needs its App.jsx: change it instead.');
    const text = withRuntime(withModule(before, path, a.code ?? null));
    const why = fileProblem('page', text, f);
    if (why) throw new ToolError(why);
    if (text === before || text === withRuntime(bareApp(before)))
      return toolResult(`${path} is already that.`, {
        node_id: n.id,
        changed: false,
      });
    const verb = a.code == null ? 'Removed' : had ? 'Changed' : 'Added';
    // Modules still importing one taken out, by its file's name.
    const stem = path
      .split('/')
      .pop()
      .replace(/\.\w+$/, '');
    const importers =
      a.code == null
        ? modulesOf(text)
            .filter(
              (m) =>
                !m.style &&
                new RegExp(
                  `(?:from\\s+|import\\s+)['"][^'"]*/${stem}(?:\\.\\w+)?['"]`,
                ).test(m.code),
            )
            .map((m) => m.path)
        : [];
    const out = await saveFile(ctx, canvas, n, f, text, {
      note: a.note || `${verb} ${path}`,
    });
    await noted(ctx, canvas, g, `${verb} ${path} in “${n.name}”`, {
      tool: 'set_module',
    });
    return toolResult(
      `${verb} ${path} in “${n.name}”.${!had && a.code != null && !/^src\/App\./.test(path) && !/\.css$/.test(path) ? ' Import it where it’s used.' : ''}${importers.length ? ` ${importers.join(' and ')} still ${importers.length === 1 ? 'imports' : 'import'} it: change ${importers.length === 1 ? 'that' : 'those'} too, or the app won’t run.` : ''}`,
      { node_id: n.id, asset_id: out.asset.id, path, importers },
    );
  },
  async add_page(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    // A React app's pages are its own modules.
    const nf = fileOfNode(lib, n);
    if (roleOf(nf) === 'page' && isReactText(await fileText(ctx, nf)))
      throw new ToolError(
        `“${n.name}” is a React app: its pages are modules. Add one with set_module (such as src/pages/About.jsx), and route to it from src/App.jsx.`,
      );
    if (!['page', 'system', 'data'].includes(roleOfNode(lib, n)))
      throw new ToolError(
        `“${n.name}” isn’t part of a site: give a page, its design system or its data.`,
      );
    const site = siteOf(g, lib, n);
    const name = clip(a.name, 60);
    if (!name) throw new ToolError('Name the page, such as About or Pricing.');
    if (site.pages.some((p) => p.name.toLowerCase() === name.toLowerCase()))
      throw new ToolError(`The site has a page called “${name}” already.`);
    // Its own address: not another page's, nor the home page's.
    const want = pageSlug(name).replace(/-page$/, '');
    if (!want)
      throw new ToolError(
        'A page’s name needs a letter or a number, for its address.',
      );
    if (['index', 'home'].includes(want) && site.pages.length)
      throw new ToolError(
        `The site has a home page (index.html): name this one something else.`,
      );
    const taken = site.pages.find((p) => siteSlug(site.pages, p) === want);
    if (taken)
      throw new ToolError(
        `“${taken.name}” is at ${want}.html already: name this page something else.`,
      );
    const mode = a.mode || 'blank';
    const sysAsset = site.system && fileOfNode(lib, site.system);
    const sysText = sysAsset ? await fileText(ctx, sysAsset) : null;
    // In the site's Website node on the canvas (siteHosts.js): the node its
    // pages are drawn in, else its one page so far, which it names.
    const { hostOf, pagesOf } = siteHosts(g.nodes, g.edges);
    const pageIds = site.pages
      .map((p) => p.id)
      .filter((pid) => isSitePage(g.byId.get(pid)));
    const host =
      pageIds
        .map((pid) => hostOf.get(pid) ?? (pagesOf.has(pid) ? pid : null))
        .find(Boolean) ||
      pageIds[0] ||
      null;
    const H = host && g.byId.get(host);
    const last = site.pages.at(-1) || n;
    const [x, y] = H
      ? [H.x + 24, H.y + 24]
      : G.freeSpot(
          g,
          last.x + G.NODE_W.code + 72,
          last.y,
          G.NODE_W.code,
          G.EST_H.code,
          { right: true },
        );
    const id = crypto.randomUUID();
    const links = [site.system, ...site.data].filter(Boolean).map((s) => ({
      id: crypto.randomUUID(),
      content: { type: 'edge', from: s.id, to: id },
    }));
    let job = null;
    if (mode === 'ai') {
      // A node to run with generate: made to match the site, with its
      // design system and data.
      // (Its links first: the canvas draws it in its Website node from
      // the moment it's there.)
      await addItems(ctx, canvas, [
        ...links,
        {
          id,
          content: {
            type: 'code',
            format: 'site',
            name,
            prompt: clip(a.prompt || `The ${name} page of this site`, 4000),
            x,
            y,
            w: G.NODE_W.code,
            ...(H ? { host } : {}),
          },
        },
      ]);
    } else {
      let text;
      if (mode === 'duplicate') {
        const fromAsset = fileOfNode(lib, n);
        if (roleOf(fromAsset) !== 'page')
          throw new ToolError(
            'Duplicate a page: node_id names the page to copy.',
          );
        text = (await fileText(ctx, fromAsset)).replace(
          /<title>[^<]*<\/title>/i,
          () =>
            `<title>${name.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>`,
        );
      } else {
        text = blankPage({
          title: name,
          tokens: sysText ? tokensOf(sysText) : [],
          fonts: sysText ? fontLinks(sysText) : [],
          system: site.system?.id || null,
        });
        // With the site's navigation and footer, as in the studio, so the
        // page is never a dead end (siteFinish.js withSiteChrome).
        // (Its navigation as it will be, linking to it too, below.)
        if (sysText) {
          withDom();
          const own = pageSlug(name).replace(/-page$/, '');
          const sysNow =
            (own && withNavLink(sysText, { name, slug: own })) || sysText;
          text = pageInStep(withSiteChrome(text, sysNow), {
            system: {
              text: sysNow,
              node: site.system.id,
              feeding: [site.system.id],
            },
            slug: own,
          });
        }
      }
      const out = await saveVersion(ctx.admin, {
        workspaceId: canvas.workspace_id,
        user: ctx.user,
        from: null,
        prefix: 'create',
        note: mode === 'duplicate' ? `A copy of ${n.name}` : 'New page',
        model: 'edit/create',
        prompt: name,
        file: { text, name, mime: 'text/html' },
        failure: 'The page couldn’t be saved.',
      });
      job = out.job.id;
      // (Its links first: the canvas draws it in its Website node from
      // the moment it's there.)
      await addItems(ctx, canvas, [
        ...links,
        {
          id,
          content: {
            type: 'code',
            format: 'site',
            name,
            prompt: '',
            x,
            y,
            w: G.NODE_W.code,
            jobs: [job],
            jobId: job,
            ...(H ? { host } : {}),
          },
        },
      ]);
    }
    // The site's navigation links to it, on every page.
    let updated = [];
    const slug = pageSlug(name).replace(/-page$/, '');
    withDom();
    const nav = sysText && slug && withNavLink(sysText, { name, slug });
    if (nav) {
      await saveFile(ctx, canvas, site.system, sysAsset, nav, {
        note: `A link to ${name} in the navigation`,
      });
      const fresh = await loadCanvas(ctx, canvas);
      updated = await keepInStep(
        ctx,
        canvas,
        fresh.g,
        fresh.lib,
        fresh.g.byId.get(site.system.id),
        nav,
      );
    }
    await noted(ctx, canvas, g, `Added the page “${name}”`, {
      tool: 'add_page',
    });
    return toolResult(
      `Added “${name}” [${id}] at ${slug || 'index'}.html${mode === 'ai' ? ', ready to make: run it with generate (node_id, max_cents)' : ''}.${nav ? ` The navigation links to it now${updated.length ? `, on ${updated.join(', ')}` : ''}.` : ''}`,
      { node_id: id, address: `${slug || 'index'}.html`, updated },
    );
  },
  async make_video(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g: all, lib } = await loadCanvas(ctx, canvas);
    const sources = (a.node_ids || []).map((id) => nodeIn(all, id, lib));
    const durs = await sceneDurs(ctx, lib, sources);
    const items = [],
      left = [];
    for (const n of sources) {
      const it = videoItem(n, lib, durs);
      if (it) items.push(it);
      else left.push(n);
    }
    // Its shape: the one asked for, else the first scene node's, else the
    // first scene's file's once the studio reads it.
    const first = sources.find((n) =>
      ['video', 'image'].includes(videoItem(n, lib)?.kind),
    );
    const ar =
      a.shape ||
      (first && RATIOS.some((r) => r[0] === first.c.ar) ? first.c.ar : null);
    const base = newEdit({ ratio: ar || '16:9', fps: a.fps || 30 });
    const [edit] = addToEdit(ar ? base : { ...base, auto: true }, items);
    if (editBytes(edit) > EDIT_BYTES)
      throw new ToolError(
        'That’s more than one video edit holds. Make it from fewer nodes, then add to it with edit_video.',
      );
    const w = G.NODE_W.movie,
      h = G.EST_H.movie;
    const used = sources.filter((n) => items.some((it) => it.node === n.id));
    // On the page asked for, else the first scene's; wired from the
    // scenes on it (its clips play from any page).
    const { g, page, sheet } = landing(
      all,
      a.page,
      used.slice(0, 1).filter(() => a.page == null),
    );
    const here = used.filter((u) => g.byId.has(u.id));
    let x, y;
    if (a.x != null && a.y != null) [x, y] = G.freeSpot(g, a.x, a.y, w, h);
    else if (here.length) {
      const r = here.map(G.rectOf);
      [x, y] = G.freeSpot(
        g,
        Math.max(...r.map((q) => q.x + q.w)) + G.LINK_GAP,
        Math.min(...r.map((q) => q.y)),
        w,
        h,
        { right: true },
      );
    } else [x, y] = G.freeSpot(g, ...G.belowAll(g), w, h);
    const id = crypto.randomUUID();
    const content = {
      type: 'movie',
      name: clip(a.name || G.autoName(all, 'movie', 'Video edit'), 60),
      x,
      y,
      w,
      z: G.maxZ(g) + 1,
      via: ctx.client,
      // A long edit's clips go in their own file.
      timeline: await keepEdit(ctx.admin, canvas.workspace_id, edit),
      ...noteOf(a),
      ...sheet,
    };
    const n = adopt(g, id, content);
    const links = linksInto(g, lib, here, n);
    rejoin(all, g, page);
    await addItems(ctx, canvas, [{ id, content }, ...links.items]);
    // As readers see it: with its clips.
    n.c = { ...content, timeline: packEdit(edit) };
    await noted(
      ctx,
      canvas,
      all,
      `Made video edit “${content.name}”: ${editLine(edit)}`,
      { tool: 'make_video' },
    );
    return videoAnswer(
      ctx,
      canvas,
      all,
      lib,
      n,
      [
        `Made video edit “${content.name}” [${id}] on “${canvas.name}”${all.pages.length > 1 ? `, page “${page.name}”` : ''} · ${canvas.url}`,
        left.length &&
          `Left out (nothing to add from them yet): ${left.map((x) => `“${x.name}”`).join(', ')}.`,
        'edit_video changes it; export_video makes the MP4.',
      ].filter(Boolean),
    );
  },
  async get_video(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    return videoAnswer(ctx, canvas, g, lib, movieIn(g, a.node_id, lib), [], {
      captions: a.captions,
      cleanSounds: a.clean_sounds,
    });
  },
  async check_takes(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = movieIn(g, a.node_id, lib);
    const edit = editOf(n);
    const file = capOf(edit)?.file;
    const track = file
      ? await readTrack(ctx.admin, canvas.workspace_id, n.id, file)
      : null;
    const contentAt = (id) => g.byId.get(id)?.c;
    // Where its files' sound is quiet, as Fil's editor measured it: what a
    // camera's blink can be closed into (takeCheck.js blinks).
    const heard = await quietOf(ctx, canvas, edit).catch(() => ({}));
    const info = {
      model: (id) => lib?.assets?.get(id)?.model || '',
      words: (id) => !!track?.words?.[id]?.length,
      quiet: (id) => (Object.hasOwn(heard, id) ? heard[id] : undefined),
      // (A long document's words aren't read for this: its takes go unchecked.)
      script: (c) =>
        scriptOfTake(
          c.node && contentAt(c.node),
          contentAt,
          (id) => contentAt(id)?.text,
        ),
    };
    return toolResult(
      `“${n.name}”: ${takesReport(checkTakes(edit, track, info), edit)}`,
    );
  },
  async fix_cameras(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = movieIn(g, a.node_id, lib);
    const going = fixGoing(n.c.camFix);
    // Stopped: no more start, and nothing more waits for a tab.
    if (a.stop) {
      if (!n.c.camFix)
        return toolResult('These cameras aren’t being fixed.', {
          node_id: n.id,
          stopped: false,
        });
      await patchItem(ctx, canvas, n.id, (c) => {
        if (!c.camFix) return c;
        const { camFix, ...rest } = c;
        return camFix.over
          ? rest
          : { ...rest, camFix: { ...camFix, stop: true, back: 0 } };
      });
      await noted(ctx, canvas, g, `Stopped fixing the cameras of “${n.name}”`, {
        tool: 'fix_cameras',
      });
      return toolResult(
        going
          ? 'No more takes will start: those on their way finish, and are billed as usual.'
          : 'Stopped: nothing more waits for a tab.',
        { node_id: n.id, stopped: true },
      );
    }
    const edit = editOf(n);
    const wants = (what) => !a.fix || a.fix.includes(what);
    const soundOpen = !!providers().cleanvoice;
    const eyesOpen = !!providers().nvidia;
    if (a.fix?.includes('studio_sound') && !soundOpen)
      throw new ToolError(missingKey('cleanvoice', 'Studio Sound').message);
    if (a.fix?.includes('eye_contact') && !eyesOpen)
      throw new ToolError(missingKey('nvidia', 'Eye contact').message);
    if (!soundOpen && !eyesOpen)
      throw new ToolError(missingKey('cleanvoice', 'Studio Sound').message);
    const only = a.clips
      ? [
          ...new Set(
            a.clips.map((id) => {
              const c = edit.clips.find((x) => x.id === id);
              if (!c)
                throw new ToolError(
                  `There’s no clip ${id} in this video edit. get_video lists them.`,
                );
              if (c.rec !== 'cam' || !c.asset || c.html || c.lifted)
                throw new ToolError(`Clip ${id} isn’t a recorded camera take.`);
              return c.asset;
            }),
          ),
        ]
      : null;
    const priced = await priceCameras(ctx.admin, canvas.workspace_id, edit, {
      only,
      sound: soundOpen && wants('studio_sound'),
      eyes: eyesOpen && wants('eye_contact'),
      seeEyes: eyesOpen,
    });
    const { st, credits, takes, waiting, landing, stuck } = priced;
    const later = () => cameraLines(st, n.c.camFix, Date.now());
    if (!st.takes.length)
      return toolResult(`“${n.name}” has no recorded camera takes.`, {
        node_id: n.id,
        cents: 0,
        takes: [],
      });
    if (going)
      return toolResult(
        [
          `These cameras are being fixed already, so nothing more started.`,
          ...later(),
          'check_node with wait follows it; {"stop":true} stops it.',
        ].join('\n'),
        { node_id: n.id, going: true },
      );
    const worth = takes.filter((t) => t.sound || t.eyes);
    if (worth.length > MOST_TAKES)
      throw new ToolError(
        `That’s ${worth.length} takes, and one call fixes ${MOST_TAKES} at most: name some in clips.`,
      );
    const list = takes.map((t) => {
      const part = (what, x) =>
        x
          ? `${what} ${x.credits ? `${money(x.credits)}` : `free (${x.free})`}`
          : '';
      const parts = [
        part('Studio Sound', t.sound),
        part('eye contact', t.eyes),
        ...t.cant.map((why) => `can’t: ${why}`),
      ].filter(Boolean);
      return `- “${t.name}” (clip ${t.clip}${t.seconds ? `, ${t.seconds} s` : ''}): ${parts.join(', ')}`;
    });
    // Takes on NVIDIA's video whose own eyes couldn't go back: another go, free.
    const again = eyesOpen && wants('eye_contact') ? stuck : [];
    list.push(
      ...again.map(
        (t) =>
          `- “${t.name}” (clip ${t.clip}): its own eyes back, tried again, free (last time: ${t.eyes.why})`,
      ),
    );
    const priceOf = (x) =>
      x && { cents: x.credits, ...(x.free ? { free: x.free } : {}) };
    const data = {
      node_id: n.id,
      cents: credits,
      takes: takes.map((t) => ({
        clip: t.clip,
        file: t.asset,
        name: t.name,
        seconds: t.seconds,
        studio_sound: priceOf(t.sound),
        eye_contact: priceOf(t.eyes),
        cant: t.cant,
      })),
    };
    const nothing =
      !worth.length && !waiting.length && !landing.length && !again.length;
    if (nothing)
      return toolResult(
        [
          takes.length
            ? 'None of these can be fixed:'
            : 'Nothing to do: these cameras have what was asked.',
          ...list,
          ...later(),
        ].join('\n'),
        data,
      );
    const what = `${plural(worth.length || Math.max(waiting.length + again.length, landing.length), 'camera')}`;
    const maxCents = a.max_cents ?? 0;
    // 0 is only ever the price, even of what's free: it changes the edit.
    if (!maxCents || credits > maxCents)
      return toolResult(
        [
          credits
            ? `Fixing ${what} costs ${money(credits)}: nothing ran. Call fix_cameras again with max_cents ${credits} once the user agrees.`
            : `Fixing ${what} is free, as what they need is made already: nothing ran. Call fix_cameras again with max_cents 1 to put it in.`,
          ...list,
          ...later(),
        ].join('\n'),
        data,
      );
    if (!ctx.startCode)
      throw new ToolError('Fixing cameras isn’t available here.');
    const hold = await underCap(
      ctx,
      credits,
      'fix_cameras',
      `fixing these cameras at ${money(credits)}`,
    );
    const id = crypto.randomUUID();
    const at = new Date().toISOString();
    const fix = {
      id,
      canvas: canvas.id,
      node: n.id,
      ws: canvas.workspace_id,
      user: ctx.user.id,
      source: 'personal',
      sound: worth
        .filter((t) => t.sound)
        .map((t) => [t.asset, t.sound.credits]),
      eyes: worth.filter((t) => t.eyes).map((t) => [t.asset, t.eyes.credits]),
      asked: [
        ...worth.filter((t) => t.eyes).map((t) => t.asset),
        ...again.map((t) => t.asset),
      ],
      plain: !!a.keep_nvidia_irises,
      began: Date.now(),
    };
    // (Waiting for a browser again, as they were before they failed.)
    if (again.length) await retryOwnEyes(ctx.admin, again);
    await patchItem(ctx, canvas, n.id, (c) => ({
      ...c,
      camFix: {
        id,
        at,
        beat: at,
        by: ctx.client,
        user: ctx.user.id,
        credits,
        left: fix.sound.length + fix.eyes.length,
        back: waiting.length + again.length,
      },
    }));
    try {
      await ctx.startCode({ cameraFix: fix });
    } catch (e) {
      console.error('Fixing cameras could not start', n.id, e?.message);
      await patchItem(ctx, canvas, n.id, (c) => {
        const { camFix, ...rest } = c;
        return camFix?.id === id ? rest : c;
      });
      throw new ToolError(
        'Fixing these cameras couldn’t start. Nothing was charged. Try again.',
      );
    }
    // (What a key may spend in a day counts this.)
    heldRan(hold);
    await noted(
      ctx,
      canvas,
      g,
      `Fixing ${what} of “${n.name}”, for up to ${money(credits)}`,
      { tool: 'fix_cameras', credits },
    );
    return toolResult(
      [
        `Fixing ${what} for up to ${money(credits)}, in the background: Studio Sound first, then eye contact, three at a time. Each take is charged as it starts.`,
        ...list,
        ...((fix.eyes.length || again.length) && !fix.plain
          ? [
              'Eye contact’s last step, the take’s own irises, happens in the browser, in a Fil tab with this canvas open (at once if it is open now; otherwise when it’s next opened, so tell the user). Its clips stay on the take as it was until then.',
            ]
          : []),
        'check_node with wait follows it; get_video says how each clip stands.',
      ].join('\n'),
      { ...data, started: true, batch: id },
    );
  },
  async edit_video(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    let n = movieIn(g, a.node_id, lib);
    // Your last change put back (undoVideo).
    if ((a.commands || []).some((c) => c?.op === 'undo')) {
      if (a.commands.length > 1)
        throw new ToolError(
          'undo goes alone: it puts the edit back as it was before your last edit_video, and nothing else with it.',
        );
      return undoVideo(ctx, canvas, g, lib, n);
    }
    // In another shape as a copy beside it, this one left as it is.
    const copying = a.commands.find((c) => c.op === 'settings' && c.copy);
    let copyLead = null;
    if (copying) {
      const shape = copying.shape ?? copying.ratio;
      if (!shape)
        throw new ToolError(
          'copy goes with shape: the shape the copy is made in.',
        );
      const from = n;
      n = await copyOfMovie(ctx, canvas, g, n, shape);
      a = {
        ...a,
        commands: a.commands.map((c) =>
          c === copying ? (({ copy: _copy, ...rest }) => rest)(c) : c,
        ),
      };
      copyLead = `Made a copy in ${shape}, “${n.name}” [${n.id}], beside “${from.name}” [${from.id}], which stays as it is. Both can be exported.`;
    }
    const files = await videoFiles(ctx, canvas, lib, a.commands);
    const named = (a.commands || [])
      .flatMap((c) => [c.node, ...(c.nodes || [])])
      .filter(uuid);
    const durs = await sceneDurs(
      ctx,
      lib,
      named.map((id) => g.byId.get(id) || G.nodeOfAsset(g, lib, id)),
      [...files.values()],
    );
    const item = (ref) => {
      if (ref.node != null) {
        const m =
          uuid(ref.node) &&
          (g.byId.get(ref.node) || G.nodeOfAsset(g, lib, ref.node));
        return m && m.id !== n.id ? videoItem(m, lib, durs) : null;
      }
      const f = files.get(ref.file);
      return f
        ? mediaItem({ kind: 'asset', name: f.name, c: {} }, f, {
            dur: durs.get(f.id),
          })
        : null;
    };
    // Changing a caption, or finding filler words, needs its words.
    const capFile = capOf(n.c.timeline)?.file;
    const track =
      capFile &&
      a.commands.some(
        (c) => c.op === 'caption' || c.op === 'fillers' || c.op === 'fix',
      )
        ? await readTrack(ctx.admin, canvas.workspace_id, n.id, capFile)
        : null;
    // Removing pauses (and fillers among several voices) needs where its
    // sound is quiet, as Fil's editor measured it (videoEdits.js readQuiet).
    // (Check takes' presses too: a take runs on only into its quiet.)
    const hearing = a.commands.some(
      (c) => c.op === 'pauses' || c.op === 'fillers' || c.op === 'fix',
    );
    const skip = (asset) => notSpeech(lib.assets.get(asset)?.model);
    let results = [],
      edit = null,
      after = track,
      diff = null;
    const row = await patchItem(ctx, canvas, n.id, async (c) => {
      // The edit as it is now, its clips read when they're in a file.
      const { timeline, missing } = await withClipsOf(
        ctx.admin,
        canvas.workspace_id,
        c.timeline,
      );
      if (missing)
        throw new ToolError(
          'This video edit’s clips couldn’t be read. Try again in a moment.',
        );
      const before = unpackEdit(timeline) || newEdit();
      // A file without sound (a camera's video) has none to measure.
      const quiet = hearing ? await quietOf(ctx, canvas, before) : null;
      ({
        edit,
        results,
        track: after,
      } = applyOps(before, a.commands, {
        item,
        track,
        quiet,
        skip,
        model: (id) => lib?.assets?.get(id)?.model || '',
      }));
      diff = clipsChanged(before, edit);
      if (editBytes(edit) > EDIT_BYTES)
        throw new ToolError(
          'That’s more than one video edit holds (about a thousand KB of clips). Remove some clips, or make a second video edit.',
        );
      // Scenes to open as layers: in the browser, by a studio with the
      // canvas open (video/layersQueue.js).
      const scenes = results
        .filter((r) => r.ok && r.layers)
        .map((r) => r.layers);
      const kept = await keepEdit(ctx.admin, canvas.workspace_id, edit);
      // How it was, for an undo of this change (undoVideo).
      const undo = results.some((r) => r.ok)
        ? await undoKept(ctx, canvas, c, kept, a.commands)
        : c.undo;
      return {
        ...c,
        timeline: kept,
        ...(undo ? { undo } : {}),
        ...(scenes.length
          ? {
              layers: {
                clips: [...new Set(scenes)].slice(0, 20),
                at: new Date().toISOString(),
                by: ctx.client,
              },
            }
          : {}),
      };
    });
    // Opened as layers, when asked to wait for it.
    let layered = null;
    if (row.content?.layers && a.wait) {
      const asked = row.content.layers.at;
      const until = Date.now() + Math.min(a.wait, WAIT_MAX) * 1000;
      for (;;) {
        const now = take(
          await ctx.admin
            .from('canvas_items')
            .select('content')
            .eq('id', n.id)
            .eq('canvas_id', canvas.id)
            .maybeSingle(),
        )?.content;
        if (now && now.layers?.at !== asked) {
          row.content = now;
          layered = now.layersDone?.at === asked ? now.layersDone : null;
          break;
        }
        if (Date.now() + 2000 > until) break;
        await sleep(2000);
      }
    }
    // As readers see it: with its clips (opened as layers since, as it is
    // now).
    if (layered)
      edit =
        unpackEdit(
          (
            await withClipsOf(
              ctx.admin,
              canvas.workspace_id,
              row.content.timeline,
            )
          ).timeline,
        ) || edit;
    n.c = { ...row.content, timeline: packEdit(edit) };
    if (after && after !== track)
      await writeTrack(ctx.admin, canvas.workspace_id, n.id, after);
    // Captions to make: priced, and made within max_cents.
    const asked = results.find((r) => r.ok && r.generate);
    const made = asked
      ? await captionRun(
          ctx,
          canvas,
          n,
          edit,
          asked.generate,
          a,
          asked.service,
          asked.hide,
        )
      : null;
    if (made?.job) {
      const until = Date.now() + Math.min(a.wait || 0, WAIT_MAX) * 1000;
      while (Date.now() + 1500 < until) {
        const j = take(
          await ctx.admin
            .from('generation_jobs')
            .select('status')
            .eq('id', made.job)
            .maybeSingle(),
        );
        if (!ACTIVE.includes(j?.status)) break;
        await sleep(1500);
      }
      const j = take(
        await ctx.admin
          .from('generation_jobs')
          .select('status,error')
          .eq('id', made.job)
          .maybeSingle(),
      );
      made.line =
        j?.status === 'completed'
          ? `Captions made from ${plural(made.sounds, 'sound')}${j.error ? ` (${j.error})` : ''}, up to ${money(made.credits)}.`
          : j?.status === 'failed'
            ? `Captions failed: ${j.error || 'they couldn’t be made'}.`
            : made.again
              ? 'Captions were being made for this video already, so no more were started (nothing more held): get_video in a minute shows them.'
              : `Making captions from ${plural(made.sounds, 'sound')} (up to ${money(made.credits)}): get_video in a minute shows them.`;
      const fresh = take(
        await ctx.admin
          .from('canvas_items')
          .select('content')
          .eq('id', n.id)
          .maybeSingle(),
      );
      if (fresh?.content)
        n.c = {
          ...fresh.content,
          timeline: { ...packEdit(edit), cap: fresh.content.timeline?.cap },
        };
    }
    // Every node it plays from, wired into it.
    const used = [...new Set(edit.clips.map((c) => c.node).filter(Boolean))]
      .map((id) => g.byId.get(id))
      .filter(Boolean);
    const links = linksInto(g, lib, used, n);
    if (links.items.length) await addItems(ctx, canvas, links.items);
    const done = results.filter((r) => r.ok).length;
    await noted(
      ctx,
      canvas,
      g,
      `Changed video edit “${n.name}”: ${a.commands.map((c) => c.op).join(', ')} (${editLine(edit)})`,
      {
        tool: 'edit_video',
        ...(made?.job && !made.again
          ? { credits: made.credits, jobId: made.job }
          : {}),
      },
    );
    // Files new to it, for the names.
    for (const f of files.values()) lib.assets.set(f.id, f);
    return videoAnswer(
      ctx,
      canvas,
      g,
      lib,
      n,
      [
        ...(copyLead ? [copyLead] : []),
        `${plural(done, 'command')} applied${done < results.length ? `, ${results.length - done} not` : ''}:`,
        ...results.map(
          (r, i) =>
            `${i + 1}. ${r.op}: ${r.ok ? (r.line ? r.line : r.clips?.length ? `clips ${r.clips.join(', ')}${r.with?.length ? `, with ${r.with.join(', ')}, which played during ${r.clips.length > 1 ? 'them' : 'it'}` : ''}` : r.lane ? `lane ${r.lane}` : r.caption ? `caption ${r.caption}` : 'done') : `not done: ${r.error}`}${r.ok && r.notes?.length ? ` (${r.notes.join('; ')})` : ''}`,
        ),
        ...(made ? [made.line] : []),
        ...(row.content?.layers
          ? [
              'Opening as layers happens in the user’s Fil studio, in the browser, wherever this canvas is open (at once if it is open now; otherwise when they next open it, so tell them). edit_video with wait, or get_video in a moment, shows the layers.',
            ]
          : layered
            ? [
                layered.error
                  ? `Opening as layers failed: ${layered.error}`
                  : `Opened as layers: ${layered.opened.map((o) => (o.error ? `scene ${o.clip}: ${o.error}` : `scene ${o.clip} as ${o.layers} layer${o.layers === 1 ? '' : 's'}${o.group ? ` in group ${o.group}` : ''}${o.kept ? `, ${o.kept} part${o.kept === 1 ? '' : 's'} staying in the scene` : ''}`)).join('; ')}.`,
              ]
            : []),
        '',
      ],
      a.brief && !layered && !row.content?.layers ? { only: diff } : {},
    );
  },
  async export_video(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    let { g, lib } = await loadCanvas(ctx, canvas);
    // Where it goes: on the canvas, or at its full size into the person's
    // Downloads, both made in their Fil tab (src/backend/video/
    // renderQueue.js).
    if (a.to != null && !['canvas', 'downloads'].includes(a.to))
      throw new ToolError('to is canvas or downloads.');
    const down = a.to === 'downloads';
    // A Lottie, a Rive file or a page: made into a video of its own.
    const any = nodeIn(g, a.node_id, lib);
    if (any.kind !== 'movie') {
      if (down)
        throw new ToolError(
          'to: downloads is for a video edit’s MP4 or WebM. This video lands on the canvas: leave to out.',
        );
      return motionVideoAsk(ctx, canvas, g, lib, any, a);
    }
    const n = movieIn(g, a.node_id, lib);
    const edit = editOf(n);
    if (!(editLength(edit) > 0))
      throw new ToolError(
        'This video edit is empty. Add clips with edit_video first.',
      );
    // An MP4 (on the node), a WebM, a GIF or a Lottie (each a file node
    // beside it).
    const format =
      a.format == null
        ? 'mp4'
        : String(a.format).toLowerCase() === 'lottie'
          ? 'lottie'
          : exportFormat(a.format);
    if (!format) throw new ToolError('format is mp4, webm, gif or lottie.');
    const what = { mp4: 'MP4', webm: 'WebM', gif: 'GIF', lottie: 'Lottie' }[
      format
    ];
    const gif = format === 'gif',
      lottie = format === 'lottie';
    if (down && (gif || lottie))
      throw new ToolError(
        `A ${what} goes on the canvas: to downloads is for an MP4 or a WebM.`,
      );
    // Just a part of it, start to end (as the editor's In to Out): a file
    // node beside it, the edit's own MP4 left as it is.
    const len = editLength(edit);
    const part =
      a.start != null || a.end != null
        ? [
            Math.max(0, Number(a.start) || 0),
            a.end != null ? Number(a.end) : len,
          ]
        : null;
    if (part && !(part[1] > part[0] + 0.05 && part[0] < len))
      throw new ToolError(
        `start and end are seconds on its timeline, end after start, within its ${Math.round(len * 100) / 100} s.`,
      );
    if (part) part[1] = Math.min(part[1], len);
    // (A Lottie's: how sharp what goes in as pictures is, half size unless
    // asked more: lottie.js seqShort.)
    const size = lottie
      ? a.resolution || null
      : a.resolution || (gif ? '480p' : '1080p');
    const res = lottie
      ? size
        ? {
            '360p': 540,
            '480p': 540,
            '720p': 720,
            '1080p': 1080,
            '1440p': 1080,
            '4k': 1080,
          }[size]
        : null
      : (gif
          ? { '360p': 360, '480p': 480, '720p': 720 }
          : { '720p': 720, '1080p': 1080, '4k': 2160 })[size];
    if (!lottie && !res)
      throw new ToolError(
        gif
          ? 'A GIF is 360p, 480p or 720p.'
          : `A${format === 'mp4' ? 'n MP4' : ' WebM'} is 720p, 1080p or 4k.`,
      );
    // An MP4's or a WebM's frames a second: the edit's own unless asked.
    if (!gif && !lottie && a.fps != null && !VIDEO_FPS.includes(a.fps))
      throw new ToolError(
        `A${format === 'mp4' ? 'n MP4' : ' WebM'} is 24, 25, 30 or 60 frames a second (the edit’s own when left out).`,
      );
    const fps = gif
      ? [10, 15, 24].includes(a.fps)
        ? a.fps
        : 15
      : lottie
        ? undefined
        : a.fps || undefined;
    const clock = (t) =>
      `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
    const how = `${lottie ? `its own size (layers, sharp at any size; its pictures ${res > 540 ? `${res}p` : 'half size'})` : size}${fps ? `, ${fps} fps` : ''}${part ? `, ${clock(part[0])} to ${clock(part[1])}` : ''}${down ? ', full size, into Downloads' : ''}`;
    const asked = new Date().toISOString();
    await patchItem(ctx, canvas, n.id, (c) => ({
      ...c,
      render: {
        ...(res ? { res } : {}),
        at: asked,
        by: ctx.client,
        ...(format !== 'mp4' ? { format } : {}),
        ...(fps ? { fps } : {}),
        ...(part ? { part: part.map((v) => Math.round(v * 1000) / 1000) } : {}),
        ...(down ? { to: 'downloads', uid: ctx.user.id } : {}),
      },
    }));
    await noted(
      ctx,
      canvas,
      g,
      `Asked for the ${what} of video edit “${n.name}” at ${how}`,
      { tool: 'export_video' },
    );
    // What would be silent or unseen in it, said now (a take that can't be
    // heard stops it when it's made: render.js).
    const pre = lottie
      ? []
      : await soundPrecheck(ctx, canvas, edit, !gif).catch(() => []);
    const after = await rendered(ctx, canvas, n.id, asked, a.wait || 0);
    if (after) {
      ({ g, lib } = await loadCanvas(ctx, canvas));
      const m = g.byId.get(n.id);
      // A WebM, a GIF, a Lottie or a part: the file node it landed as, with
      // its link.
      const made =
        (format !== 'mp4' || part) && after.made?.at === asked
          ? after.made
          : null;
      const file = made ? lib.assets.get(made.asset) : null;
      const urls = file ? await signed(ctx, [file]) : new Map();
      const landed = made && g.byId.get(made.node);
      const saved = down && after.saved?.at === asked ? after.saved : null;
      // Made, but its sound check failed: said first, so it isn't taken as
      // done (renderQueue.js).
      const trouble = after.render?.error ? '' : exportTrouble(m?.c, asked);
      return videoAnswer(ctx, canvas, g, lib, m, [
        ...(trouble
          ? [
              `Its sound check FAILED, so it isn’t done: ${trouble}. Don’t post or upload it; fix those clips’ sound and export_video again.`,
            ]
          : []),
        after.render?.error
          ? `The export failed: ${after.render.error}${pre.length ? `\n${pre.join('\n')}` : ''}`
          : saved
            ? savedLine(n.name, what, saved)
            : made
              ? `Exported “${n.name}” as a ${what} at ${how}: ${landed ? G.nodeLine(g, lib, landed, { urls }) : `“${file?.name || what}”`}, on the canvas beside it.${urls.get(made.asset) ? `\n${what}: ${urls.get(made.asset)}` : ''}`
              : `Exported “${n.name}” at ${how}.`,
      ]);
    }
    return toolResult(
      [
        down
          ? `Export of “${n.name}” as a${format === 'mp4' ? 'n' : ''} ${what} at ${how} queued: it’s made by the user’s own Fil and saved into the Downloads folder, at once if this canvas is open in a Fil tab, otherwise when it’s next open, so tell them.`
          : `Export of “${n.name}” as a${format === 'mp4' ? 'n' : ''} ${what} at ${how} queued: it renders in the user’s Fil studio, in the browser, wherever this canvas is open (at once if it is open now; otherwise when they next open it, so tell them).`,
        ...pre,
        down
          ? `${editLine(edit)}. A long edit takes a while at 4k (13 minutes of video took 8 to 30). check_node or get_video says where it was saved once it’s done; export_video again with the same options asks for another.`
          : format === 'mp4' && !part
            ? `${editLine(edit)}. When it’s done the MP4 is on the node and in the library: get_video or check_node (with wait) shows it with a link.`
            : `${editLine(edit)}. When it’s done the ${what} is a file node beside the edit and in the library: export_video again with wait, or get_canvas, shows it.`,
        canvas.url,
      ].join('\n'),
      {
        node_id: n.id,
        queued: true,
        format,
        ...(size ? { resolution: size } : {}),
        ...(fps ? { fps } : {}),
        ...(part ? { start: part[0], end: part[1] } : {}),
        ...(down ? { to: 'downloads' } : {}),
      },
    );
  },
  async edit_model(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const step = n.c.model === AGENT_STEP_MODEL;
    const info = G.infoOf(n, lib);
    if (!step && info.file?.kind !== '3d')
      throw new ToolError(
        `“${n.name}” has no 3D model${G.OUTPUTS.includes(n.kind) ? ' yet' : ''}. edit_model changes a node holding one.`,
      );
    const me = ctx.user.id;
    const had = runOn(n.c, me);
    // Stopped: the tab on it stops after the step under way; with no tab on
    // it, it stops here.
    if (a.stop) {
      if (!runGoing(had))
        return toolResult(`Nothing of yours is running on “${n.name}”.`, {
          node_id: n.id,
          state: had?.state || null,
        });
      const live = claimLive(had);
      await patchItem(ctx, canvas, n.id, (c) => {
        const r = runOn(c, me);
        return r?.id === had.id
          ? {
              ...c,
              agentRuns: withAgentRun(
                c,
                me,
                live
                  ? { ...r, stop: true }
                  : {
                      ...r,
                      state: 'stopped',
                      stop: true,
                      claim: null,
                      ended: new Date().toISOString(),
                    },
              ),
            }
          : c;
      });
      await noted(ctx, canvas, g, `Stopped the 3D agent on “${n.name}”`, {
        tool: 'edit_model',
      });
      return toolResult(
        live
          ? `Stopping the 3D agent on “${n.name}”: what it’s doing finishes, and no more starts.`
          : `Stopped the 3D agent on “${n.name}”. No tab was on it.`,
        { node_id: n.id, stopping: live },
      );
    }
    // Asked while one's going: that one, not a second.
    if (runGoing(had) && !runExpired(had)) {
      const now = await agentRunWait(ctx, canvas, n.id, had.id, a.wait || 0);
      return agentRunAnswer(ctx, canvas, n, now, { already: true });
    }
    const words = clip(a.prompt, 4000);
    if (!words)
      throw new ToolError('prompt says what should change in the model.');
    // The same words just done: what it came to, not the same again.
    if (
      had &&
      !a.again &&
      had.words === words &&
      Date.now() - (Date.parse(had.ended || had.at) || 0) < AGAIN_AFTER
    )
      return agentRunAnswer(ctx, canvas, n, had, { already: true });
    // Its price, as generate gives it: nothing runs for less than a reply can
    // hold, and what it may spend in all is held to what's allowed.
    const hold = replyCredits(AGENT_REPLY_MODEL);
    const price = runMost(hold);
    const most = Math.min(a.max_cents ?? 0, RUN_MOST);
    if (most < hold)
      return toolResult(
        [
          `Editing “${n.name}” with the 3D agent costs up to ${money(price)}: nothing ran. Each reply holds ${money(hold)} and settles at what it used, usually a few cents, and a request and its checks usually come to well under the most; it stops before it could pass max_cents. Changes it makes by code are free; a Tripo or Meshy run it proposes waits for the user in the editor, with its own price.`,
          `Tell the user the price. To run it, call edit_model again with max_cents of at least ${price} (${hold} at the very least, for one reply) once they agree.`,
        ].join('\n'),
        { node_id: n.id, price, per_reply: hold, ran: false },
      );
    const refs = [];
    for (const id of (a.references || []).slice(0, 4)) {
      const x = nodeIn(g, id, lib);
      if (G.infoOf(x, lib).file?.kind !== 'image')
        throw new ToolError(
          `“${x.name}” has no picture to go by. references are nodes holding pictures.`,
        );
      refs.push(x.id);
    }
    const kept = await underCap(
      ctx,
      most,
      'edit_model',
      `an edit of up to ${money(most)}`,
    );
    const asked = {
      id: crypto.randomUUID(),
      how: 'mcp',
      by: me,
      at: new Date().toISOString(),
      words,
      refs,
      most,
      steps: RUN_STEPS,
      model: AGENT_REPLY_MODEL,
      effort: 'medium',
      client: ctx.client || null,
      state: 'asked',
    };
    // (Signed: only what Fil signed may spend.)
    const run = { ...asked, sig: agentRunSig(asked) };
    await patchItem(ctx, canvas, n.id, (c) => ({
      ...c,
      agentRuns: withAgentRun(c, me, run),
    }));
    heldRan(kept);
    await noted(
      ctx,
      canvas,
      g,
      `Asked the 3D agent to change “${n.name}”, for up to ${money(most)}: ${clip(words, 120)}`,
      { tool: 'edit_model', credits: most },
    );
    // A tab that has the canvas open hears at once: a moment to see one take it.
    const from = Date.now();
    const taken = await agentRunWait(
      ctx,
      canvas,
      n.id,
      run.id,
      PICKUP_WAIT,
      (r) => !runGoing(r) || !!r.claim,
    );
    // (Then what's left of the wait one call may spend, on one that's
    // working.)
    const left = Math.min(
      a.wait || 0,
      WAIT_MAX - 1 - (Date.now() - from) / 1000,
    );
    const waits = left > 0 && taken?.claim;
    const now = waits
      ? await agentRunWait(ctx, canvas, n.id, run.id, left)
      : taken;
    return agentRunAnswer(ctx, canvas, n, now || run);
  },
  async save_frame(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    let { g, lib } = await loadCanvas(ctx, canvas);
    const n = nodeIn(g, a.node_id, lib);
    const times = framesOf(a.times);
    if (!times.length)
      throw new ToolError(
        'times is a list of seconds into the video, such as [12.5].',
      );
    let file = null,
      length = null;
    if (n.kind === 'movie') {
      length = editLength(editOf(n));
      if (!(length > 0))
        throw new ToolError(
          'This video edit is empty. Add clips with edit_video first.',
        );
    } else {
      const info = G.infoOf(n, lib);
      const pick = a.asset_id || (a.node_id !== n.id ? a.node_id : null);
      file = pick ? info.outputs.find((o) => o.id === pick) : info.file;
      if (file?.kind !== 'video')
        throw new ToolError(
          `“${n.name}” has no video${a.asset_id ? ' with that asset_id' : ' yet'} to take a frame of.`,
        );
      if (file.duration_ms) length = file.duration_ms / 1000;
    }
    const past = length == null ? [] : times.filter((t) => t > length);
    if (past.length)
      throw new ToolError(
        `“${n.name}” is ${Math.round(length * 10) / 10} seconds long, so it has no frame at ${past.join(', ')}.`,
      );
    const now = n.c.render;
    if (exportOf(n.c) && !now.error)
      throw new ToolError(
        `“${n.name}” is being exported. Ask for its frames once that’s done: export_video with wait shows it.`,
      );
    // Asked again: waited on, or answered, rather than made twice (unless
    // what it made has gone from the canvas).
    const again =
      sameFrames(now, times, file?.id) &&
      (!now.made || now.made.every((m) => g.byId.has(m.node)));
    const asked = again ? now.at : new Date().toISOString();
    if (!again) {
      await patchItem(ctx, canvas, n.id, (c) => ({
        ...c,
        render: {
          frames: times,
          ...(file ? { asset: file.id } : {}),
          at: asked,
          by: ctx.client,
          ...(a.name ? { name: clip(a.name, 60) } : {}),
        },
      }));
      await noted(
        ctx,
        canvas,
        g,
        `Asked for ${plural(times.length, 'frame')} of “${n.name}” as ${times.length === 1 ? 'a picture' : 'pictures'}`,
        { tool: 'save_frame' },
      );
    }
    const after =
      again && now.made
        ? { render: now }
        : await rendered(ctx, canvas, n.id, asked, a.wait || 0);
    const r = after?.render;
    if (r?.at === asked && r.error)
      throw new ToolError(`Those frames couldn’t be saved: ${r.error}`);
    if (r?.at === asked && r.made) {
      ({ g, lib } = await loadCanvas(ctx, canvas));
      const made = r.made.map((m) => ({
        ...m,
        file: lib.assets.get(m.asset),
        landed: g.byId.get(m.node),
      }));
      const urls = await signed(ctx, made.map((m) => m.file).filter(Boolean));
      const previews = [];
      for (const m of made.slice(0, 4)) {
        if (!m.file) continue;
        try {
          const got = take(
            await ctx.admin.storage
              .from('library')
              .download(rasterPath(m.file)),
          );
          const small = await sharp(Buffer.from(await got.arrayBuffer()))
            .resize(768, 768, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 72 })
            .toBuffer();
          previews.push({
            data: small.toString('base64'),
            mimeType: 'image/jpeg',
          });
        } catch {
          /* Told by its link instead. */
        }
      }
      return toolResult(
        [
          `Saved ${plural(made.length, 'frame')} of “${n.name}” as ${made.length === 1 ? 'a picture' : 'pictures'} beside it. Free.`,
          ...made.map(
            (m) =>
              `- ${m.t} s: ${m.landed ? G.nodeLine(g, lib, m.landed, { urls }) : `“${m.file?.name || 'Frame'}”`}`,
          ),
        ].join('\n'),
        {
          node_id: n.id,
          frames: made.map((m) => ({
            time: m.t,
            node_id: m.node,
            asset_id: m.asset,
          })),
          canvas_url: canvas.url,
        },
        previews,
      );
    }
    return toolResult(
      [
        `${plural(times.length, 'Frame')} of “${n.name}” queued: ${times.length === 1 ? 'it’s' : 'they’re'} made in the user’s Fil studio, in the browser, wherever this canvas is open (at once if it is open now; otherwise when they next open it, so tell them).`,
        'Call save_frame again with the same times and wait to see them. Each lands as a picture beside the video, and it isn’t made twice.',
        canvas.url,
      ].join('\n'),
      { node_id: n.id, queued: true, times },
    );
  },
  async log(ctx, a) {
    const canvas = await openCanvas(ctx, a.canvas_id);
    const { g } = await loadCanvas(ctx, canvas);
    await noted(ctx, canvas, g, a.text, { tool: 'log' });
    return toolResult(`Noted on “${canvas.name}”.`, { ok: true });
  },
};

/* ---------- drawings ---------- */

// The most marks get_drawing lists.
const DRAWING_LIST = 300;
/** Drawing node `id` in graph `g`. */
function drawingIn(g, id) {
  const n = nodeIn(g, id);
  if (n.kind !== 'draw' || !n.c.board)
    throw new ToolError(
      `“${n.name}” isn’t a drawing. get_canvas lists the Drawing nodes; add_drawing makes one.`,
    );
  return n;
}
/** The ids new marks were given, by the refs an agent named them by. */
const refsLine = (refs) =>
  refs.size
    ? `Their ids: ${[...refs].map(([ref, id]) => `${ref} [${id}]`).join(', ')}.`
    : '';

/* ---------- looking at a node ---------- */

/* look: pictures of a node as people see it in Fil, so an agent looks at
   what it built before it says it's done, as Claude Code runs and looks at
   its work. The server draws a drawing's board itself, from its marks.
   Everything else is drawn in the browser, since the server can't run a
   page, play a video or render a model or a slide: a page's first screen
   by a studio tab (src/backend/pageThumbs.js), a video's storyboard by a
   tab with its canvas open (src/backend/videoSheets.js), a model's picture
   with each version, the 3D editor's views of it with each message asked
   there (server/model3dChat.js), and slides by the Slides editor with each
   message asked there (server/deckChat.js). A picture not drawn yet, or
   older than what the node shows now, isn't shown: look says so, and when
   it's drawn. */

// The most pictures look shows, and each one's longer side: what Claude
// reads whole without shrinking it (videoSheet.js SHEET_LONG).
const LOOK_MOST = 4;
const LOOK_SIDE = 1568;
// Claude takes a picture of at most this many bytes.
const LOOK_BYTES = 5 * 1024 * 1024;
// A video edit's MP4 is put on its node a moment after its file is saved
// (renderQueue.js settle): what changes on the node within this is that.
// Kept short, as a change soon after would count as the MP4's landing.
const LANDED_MS = 10 * 1000;
// A run that ended without anything to show.
const RUN_FAILED = ['failed', 'nsfw', 'canceled'];
// When the browser draws what look shows, in a sentence each.
const PAGE_WHEN =
  'A page’s picture is drawn in the browser: an open Fil tab draws each new page’s first screen within moments, newest first, while the tab is in view. Look again in a minute; with no Fil tab open, it’s drawn when Fil is next opened.';
const SHEET_WHEN =
  'A video’s storyboard is drawn in the browser: a Fil tab with this canvas open draws one for each of its videos, one at a time. Look again in a minute; with the canvas closed, it’s drawn when it’s next opened.';
const SLIDES_WHEN =
  'Slides are drawn only in the Slides editor, in the browser: it draws the slide shown, or the slides a change touched, with each message asked in it. read_file reads every slide’s words and design.';
const EDIT_NOW =
  'save_frame with times shows frames of the edit as it is now, made in the user’s Fil studio wherever this canvas is open (at once if it is, else when they next open it); export_video makes a new MP4, whose storyboard is drawn after.';
// The 3D editor's views (model3dChat.js VIEW_FILES), as look names them.
const MODEL_VIEW_WORDS = {
  'view.jpg': 'the view as they had it in the 3D editor, picked parts boxed',
  'view2.jpg': 'the whole scene from a three-quarter angle',
  'view3.jpg': 'close up on what the last change touched',
  'front.jpg':
    'the whole scene from the front and from its right side, with rulers in its own units',
};

/** Whether file `a` is a page Fil draws a picture of (src/backend/
    pageThumbs.js isPageAsset, which the server can't load): code, not
    words or data, nor a calendar, task list, board, deck, post or Custom
    node, which Fil draws live from their files. */
const pagePictured = (a) =>
  a?.kind === 'code' &&
  !isProseAsset(a) &&
  !isDataAsset(a) &&
  !isPlanAsset(a) &&
  !isPostAsset(a) &&
  !isCustomAsset(a);

/** The library file at `path`, read with the service role: its bytes, or
    null when it isn't there. */
async function storedBytes(ctx, path) {
  try {
    const { data, error } = await ctx.admin.storage
      .from('library')
      .download(path);
    return error || !data ? null : Buffer.from(await data.arrayBuffer());
  } catch {
    return null;
  }
}

/** Image file `a`'s pixels, at most LOOK_SIDE across when storage makes a
    smaller copy (so a large original isn't read whole), else the file. */
async function imageBytes(ctx, a) {
  const path = rasterPath(a);
  try {
    const link = (
      await ctx.admin.storage.from('library').createSignedUrl(path, 120, {
        transform: { width: LOOK_SIDE, height: LOOK_SIDE, resize: 'contain' },
      })
    ).data?.signedUrl;
    const r =
      link && (await fetch(link, { signal: AbortSignal.timeout(8000) }));
    if (r?.ok) return Buffer.from(await r.arrayBuffer());
  } catch {
    /* the file itself, below */
  }
  return storedBytes(ctx, path);
}

/** Picture `body` as look shows it: at most LOOK_SIDE px on its longer
    side, a JPEG on white, within what Claude takes. null when it can't be
    read. */
async function lookPicture(body) {
  if (!body) return null;
  try {
    for (const quality of [82, 64, 48]) {
      const jpg = await sharp(body)
        .rotate()
        .resize(LOOK_SIDE, LOOK_SIDE, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality })
        .toBuffer();
      if ((jpg.length * 4) / 3 <= LOOK_BYTES)
        return { data: jpg.toString('base64'), mimeType: 'image/jpeg' };
    }
  } catch {
    /* not a picture sharp reads */
  }
  return null;
}

/** What node `n` (an image, video, 3D or Code node, or a file node) shows
    and how its runs stand: `files`, the file it shows, then (`all`) its
    newest run's others; `said`, a line on a run still going, one that
    failed, or an earlier result picked over its newest; and `going`. */
function shownFiles(n, lib, all = false) {
  const info = G.infoOf(n, lib);
  const newest = info.runs.find((r) => !r.missing);
  const fresh = newest ? lib.outputs.get(newest.id) || [] : info.outputs;
  const going = !!newest && ACTIVE.includes(newest.status);
  const said = [];
  if (going)
    said.push(
      info.file
        ? `A new run of it is going (${newest.status.replace('_', ' ')}): what it shows until that’s done is from before it. check_node with wait says when it’s done; look again then.`
        : `Its first run is going (${newest.status.replace('_', ' ')}): there’s nothing to look at until it’s done. check_node with wait says when.`,
    );
  else if (newest && RUN_FAILED.includes(newest.status))
    said.push(
      info.file
        ? 'Its newest run failed, so what it shows is from an earlier one.'
        : `Its run failed${info.error ? `: ${clip(info.error, 200)}` : ''}, so there’s nothing to look at.`,
    );
  else if (
    info.file &&
    fresh.length &&
    !fresh.some((f) => f.id === info.file.id)
  )
    said.push(
      'It shows an earlier result someone picked, not its newest run’s.',
    );
  const files = [info.file, ...(all ? fresh : [])].filter(
    (f, i, list) =>
      f && !f.archived && list.findIndex((x) => x?.id === f.id) === i,
  );
  return { info, files, said, going };
}

/** The newest message asked from the 3D or Slides editor (`what`:
    'model3d' or 'deck') about node `n`, in this canvas's own chats, which
    everyone who can open the canvas reads: { at, made } (`made[what]`,
    with the folder its pictures were put in), or null. */
async function editorAsk(ctx, canvas, n, what) {
  try {
    const chats =
      take(
        await ctx.admin
          .from('canvas_chats')
          .select('id')
          .eq('canvas_id', canvas.id)
          .eq('workspace_id', canvas.workspace_id),
      ) || [];
    if (!chats.length) return null;
    const [m] =
      take(
        await ctx.admin
          .from('canvas_chat_messages')
          .select('created_at,made')
          .in(
            'chat_id',
            chats.map((c) => c.id),
          )
          .eq('role', 'user')
          .eq(`made->${what}->>node`, n.id)
          .order('created_at', { ascending: false })
          .limit(1),
      ) || [];
    const made = m?.made?.[what];
    return made && uuid(made.folder) ? { at: m.created_at, made } : null;
  } catch {
    return null;
  }
}

/** Whether video edit `n`'s MP4 `out` is of the edit as it is now: true,
    false, or null when Fil can't tell. It is when nothing it holds has
    changed since the MP4 landed on it (its row's edited_at), or when its
    timeline then, as the newest of its versions saved by then keeps it
    (canvas_item_versions), is its timeline now. */
async function exportCurrent(ctx, n, out) {
  const landed = Date.parse(out.created_at) + LANDED_MS;
  if (!Number.isFinite(landed)) return null;
  try {
    const row = take(
      await ctx.admin
        .from('canvas_items')
        .select('edited_at,timeline:content->timeline')
        .eq('id', n.id)
        .maybeSingle(),
    );
    if (!row) return null;
    if (row.edited_at && Date.parse(row.edited_at) <= landed) return true;
    const [then] =
      take(
        await ctx.admin
          .from('canvas_item_versions')
          .select('saved_at,timeline:content->timeline')
          .eq('item_id', n.id)
          .lte('saved_at', new Date(landed).toISOString())
          .order('seq', { ascending: false })
          .limit(1),
      ) || [];
    if (!then) return null;
    return (
      JSON.stringify(then.timeline ?? null) ===
      JSON.stringify(row.timeline ?? null)
    );
  } catch {
    return null;
  }
}

/** A drawing as look shows it: its board, drawn now from its marks, as a
    run it feeds is sent it (chat.js drawingShown). */
async function lookDrawing(ctx, canvas, n) {
  const list = await readBoard(ctx.admin, canvas.id, n.c.board);
  if (!list.length)
    return {
      said: ['It’s empty: there’s nothing on it to look at yet.'],
      shown: [],
    };
  const picture = await svgPng(pictureSvg(list, boardOf(n.c)), LOOK_SIDE)
    .then(lookPicture)
    .catch(() => null);
  return picture
    ? {
        said: [],
        shown: [
          {
            says: `the board, drawn now from its ${plural(list.length, 'mark')} (get_drawing lists them)`,
            picture,
          },
        ],
      }
    : {
        said: [
          'Its board couldn’t be drawn just now: get_drawing lists its marks.',
        ],
        shown: [],
      };
}

/** A video edit as look shows it: the storyboard of its MP4, while that's
    the edit as it is now. */
async function lookEdit(ctx, canvas, lib, n) {
  if (!(editLength(editOf(n)) > 0))
    return {
      said: [
        'It’s empty: there’s nothing in it to look at yet. edit_video adds clips.',
      ],
      shown: [],
    };
  const out = G.infoOf(n, lib).file;
  const failed =
    n.c.render?.error && !n.c.render.frames
      ? `Its last export failed: ${clip(n.c.render.error, 200)}.`
      : '';
  if (exportOf(n.c) && !n.c.render.error)
    return {
      said: [
        `It’s being exported now, in the user’s Fil studio: once the MP4 is on the node, its storyboard is drawn there too. check_node with wait follows the export; look again after.`,
        EDIT_NOW,
      ],
      shown: [],
      later: true,
    };
  if (!out)
    return {
      said: [
        failed || 'It hasn’t been exported, so Fil has no picture of it yet.',
        EDIT_NOW,
      ],
      shown: [],
      later: true,
    };
  const current = await exportCurrent(ctx, n, out);
  const when = since(out.created_at);
  if (current === false)
    return {
      said: [
        failed,
        `Its MP4 is from ${when}, and the edit has changed since, so its storyboard isn’t shown: it isn’t the edit as it is now.`,
        EDIT_NOW,
      ].filter(Boolean),
      shown: [],
      later: true,
    };
  const unsure = current == null;
  const said = [
    failed,
    unsure
      ? `Fil can’t tell whether the edit has changed since its MP4 (${when}): what follows shows that MP4, which may be older than the edit. ${EDIT_NOW}`
      : '',
  ];
  const sheet = await lookPicture(
    await storedBytes(ctx, sheetPath(canvas.workspace_id, out.id)),
  );
  if (sheet)
    return {
      said: said.filter(Boolean),
      shown: [
        {
          says: `the storyboard of its MP4, exported ${when}: frames taken across it, read left to right and then down, each stamped with its time`,
          picture: sheet,
        },
      ],
      unsure,
    };
  const poster = await lookPicture(
    await storedBytes(ctx, out.storage_path + VIDEO_POSTER),
  );
  return {
    said: [
      ...said,
      `Its MP4’s storyboard isn’t drawn yet. ${SHEET_WHEN}`,
    ].filter(Boolean),
    shown: poster
      ? [
          {
            says: `the first frame of its MP4 only, not the rest of it`,
            picture: poster,
          },
        ]
      : [],
    later: true,
    unsure,
  };
}

/** Video file `f` as look shows it: its storyboard, else its first frame. */
async function lookVideo(ctx, canvas, f) {
  const sheet = await lookPicture(
    await storedBytes(ctx, sheetPath(canvas.workspace_id, f.id)),
  );
  const length =
    f.duration_ms > 0 ? ` (${Math.round(f.duration_ms / 1000)} s)` : '';
  if (sheet)
    return {
      said: [],
      shown: [
        {
          says: `the storyboard of “${f.name}”${length}: frames taken across it, read left to right and then down, each stamped with its time`,
          picture: sheet,
        },
      ],
    };
  const poster = await lookPicture(
    await storedBytes(ctx, f.storage_path + VIDEO_POSTER),
  );
  // Fil draws one unasked for a video up to 20 minutes and 400 MB
  // (videoSheets.js); a longer one when a message in the chat names it.
  const big =
    f.duration_ms > SHEET_AUTO_S * 1000 || f.size_bytes > 400 * 1024 * 1024;
  return {
    said: [
      big
        ? `“${f.name}” has no storyboard: it’s longer or larger than Fil draws one for by itself, unless a message in this canvas’s chat, sent from Fil, names it.`
        : `The storyboard of “${f.name}” isn’t drawn yet. ${SHEET_WHEN}`,
    ],
    shown: poster
      ? [
          {
            says: `the first frame of “${f.name}” only, not the rest of it`,
            picture: poster,
          },
        ]
      : [],
    later: !big,
  };
}

/** 3D model `f` on node `n` as look shows it: the 3D editor's views of it,
    while they're of its newest version, and its picture. */
async function lookModel(ctx, canvas, n, f) {
  const said = [];
  const shown = [];
  const asked = await editorAsk(ctx, canvas, n, 'model3d');
  if (asked && !(Date.parse(asked.at) >= Date.parse(f.created_at)))
    said.push(
      `The 3D editor’s views of it are from ${since(asked.at)}, before the version it shows now, so they aren’t shown.`,
    );
  else if (asked) {
    const motion = asked.made.motion
      ? String(asked.made.motion).slice(0, 60)
      : '';
    for (const file of MODEL_VIEWS) {
      const picture = await lookPicture(
        await storedBytes(
          ctx,
          `${canvas.workspace_id}/${asked.made.folder}/${file}`,
        ),
      );
      if (picture)
        shown.push({
          says: `${motion && file !== 'front.jpg' ? `a frame of its motion “${motion}”` : MODEL_VIEW_WORDS[file]}, drawn by the 3D editor ${since(asked.at)}`,
          picture,
        });
    }
  }
  const thumb = await lookPicture(
    await storedBytes(ctx, f.storage_path + MODEL_THUMB),
  );
  if (thumb)
    shown.push({
      says: `a picture of the model “${f.name}”, as its tile shows it`,
      picture: thumb,
    });
  if (!shown.length)
    said.push(
      'Its picture isn’t drawn yet: Fil draws a model’s picture in the browser, the first time someone opens it in Fil (its full view or the 3D editor).',
    );
  if (!asked || said.length)
    said.push(
      'The 3D editor draws views of it as they see it, from a three-quarter angle and from the front and the side with rulers, with each message asked in it.',
    );
  return { said, shown, later: !shown.length };
}

/** Deck `f` on node `n` as look shows it: the slides the Slides editor
    last drew, while the deck is as it was then. */
async function lookDeck(ctx, canvas, n, f) {
  const asked = await editorAsk(ctx, canvas, n, 'deck');
  if (!asked)
    return {
      said: [`There’s no picture of these slides yet. ${SLIDES_WHEN}`],
      shown: [],
      later: true,
    };
  const [then, now] = await Promise.all([
    storedBytes(
      ctx,
      `${canvas.workspace_id}/${asked.made.folder}/${DECK_FILE}`,
    ),
    storedBytes(ctx, f.storage_path),
  ]);
  if (!now)
    return {
      said: ['Its slides couldn’t be read just now: read_file reads them.'],
      shown: [],
      later: true,
    };
  // The deck as the editor had it when it drew them, beside the deck now,
  // each read as Fil reads one (so the same deck reads the same).
  let deck = null;
  try {
    deck = readDeck(now.toString('utf8'));
    if (!then || writeDeck(readDeck(then.toString('utf8'))) !== writeDeck(deck))
      deck = null;
  } catch {
    deck = null;
  }
  if (!deck)
    return {
      said: [
        `The Slides editor last drew some of its slides ${since(asked.at)}, and they’ve changed since, so those pictures aren’t shown. ${SLIDES_WHEN}`,
      ],
      shown: [],
      later: true,
    };
  const at = deck.slides.findIndex((s) => s.id === asked.made.slide);
  const shown = [];
  for (const [i, file] of SLIDE_VIEWS.entries()) {
    const picture = await lookPicture(
      await storedBytes(
        ctx,
        `${canvas.workspace_id}/${asked.made.folder}/${file}`,
      ),
    );
    if (picture)
      shown.push({
        says:
          i === 0 && at >= 0
            ? `slide ${at + 1} of ${deck.slides.length}, drawn by the Slides editor ${since(asked.at)}`
            : `another slide its last change touched, drawn then too`,
        picture,
      });
  }
  return {
    said: [
      `These are the slides the Slides editor last drew; the deck has ${plural(deck.slides.length, 'slide')}, and the others are drawn as they’re shown there. read_file reads them all.`,
    ],
    shown,
  };
}

/** Page file `f` (of node `p`) as look shows it, or null when its picture
    isn't drawn yet. */
async function lookPage(ctx, p, f, many) {
  const picture = await lookPicture(
    await storedBytes(ctx, f.storage_path + PAGE_THUMB),
  );
  return (
    picture && {
      says: `${many ? `the page “${p.name}” [${p.id}]: ` : ''}its first screen, as a 1280 × 800 browser window shows it`,
      picture,
    }
  );
}

/** What look says and shows of node `n`: `said` (lines), `shown`
    ({ says, picture }), and `later`, when a picture isn't drawn yet or is
    out of date, so looking again later shows more. */
async function lookAt(ctx, canvas, g, lib, n) {
  if (n.kind === 'draw' && n.c.board) return lookDrawing(ctx, canvas, n);
  if (n.kind === 'movie') return lookEdit(ctx, canvas, lib, n);
  const what = `look shows pictures of images, pages, videos and video edits, 3D models, slides and drawings`;
  if (!G.OUTPUTS.includes(n.kind) && n.kind !== 'asset') {
    const word = (
      { clips: 'Clips node', drive: 'Drive' }[n.kind] ||
      G.KLABEL[n.kind] ||
      n.kind
    ).toLowerCase();
    return {
      said: [
        `It’s a ${word}, with no picture to look at: ${what}. get_canvas reads it.`,
      ],
      shown: [],
    };
  }
  const { files, said, going } = shownFiles(
    n,
    lib,
    n.kind === 'image' || n.kind === 'video',
  );
  const f = files[0];
  if (!f)
    return {
      said: said.length
        ? said
        : ['It hasn’t been run yet: there’s nothing to look at.'],
      shown: [],
      later: going,
    };
  if (f.kind === 'image') {
    const shown = [];
    for (const x of files
      .filter((y) => y.kind === 'image')
      .slice(0, LOOK_MOST)) {
      const picture = await lookPicture(await imageBytes(ctx, x));
      if (picture)
        shown.push({
          says: `“${x.name}” [${x.id}]${x === f && files.length > 1 ? ', the one it shows' : ''}`,
          picture,
        });
    }
    return {
      said: shown.length
        ? said
        : [...said, 'Its picture couldn’t be read just now.'],
      shown,
      later: going,
    };
  }
  if (f.kind === 'video') {
    const out = { said: [...said], shown: [], later: going };
    for (const x of files
      .filter((y) => y.kind === 'video')
      .slice(0, LOOK_MOST)) {
      const one = await lookVideo(ctx, canvas, x);
      out.said.push(...one.said);
      out.shown.push(...one.shown);
      out.later ||= !!one.later;
    }
    return out;
  }
  if (f.kind === '3d') {
    const one = await lookModel(ctx, canvas, n, f);
    return { ...one, said: [...said, ...one.said], later: going || one.later };
  }
  if (f.kind === 'code' && f.mime_type === DECK_MIME) {
    const one = await lookDeck(ctx, canvas, n, f);
    return {
      ...one,
      said: [...said, ...one.said],
      later: going || !!one.later,
    };
  }
  if (pagePictured(f)) {
    // A Website node: its pages, home first, as its tiles show them.
    const pages = (siteHosts(g.nodes, g.edges).pagesOf.get(n.id) || [n.id])
      .map((id) => g.byId.get(id))
      .filter(Boolean);
    const many = pages.length > 1;
    const shown = [];
    const undrawn = [];
    for (const p of pages.slice(0, LOOK_MOST)) {
      const one = p === n ? { files, said: [] } : shownFiles(p, lib);
      const pf = one.files[0];
      if (p !== n) said.push(...one.said.map((s) => `“${p.name}”: ${s}`));
      const page =
        pf && pagePictured(pf) ? await lookPage(ctx, p, pf, many) : null;
      if (page) shown.push(page);
      else if (pf) undrawn.push(p);
    }
    if (many)
      said.unshift(
        `It’s a Website node of ${plural(pages.length, 'page')}${
          pages.length > LOOK_MOST
            ? `: the first ${LOOK_MOST} are shown, and look with a page’s node_id shows another (${pages
                .slice(LOOK_MOST)
                .map((p) => `“${p.name}” [${p.id}]`)
                .join(', ')})`
            : ''
        }.`,
      );
    if (undrawn.length)
      said.push(
        `There’s no picture yet of ${many ? `${undrawn.map((p) => `“${p.name}”`).join(', ')} as ${undrawn.length === 1 ? 'it is' : 'they are'} now` : 'the page as it is now'}. ${PAGE_WHEN}`,
      );
    return { said, shown, later: going || undrawn.length > 0 };
  }
  // A Lottie or Rive animation: four moments of it, drawn by the studio the
  // first time it's shown (src/backend/motionSheet.js), beside its file.
  if (isMotionAsset(f)) {
    const picture = await lookPicture(
      await storedBytes(ctx, f.storage_path + DRIVE_PICTURE),
    );
    const moments =
      f.mime_type === RIVE_MIME
        ? 'what its first state machine (else its first animation) shows 0.15, 0.8, 1.45 and 2.1 s after it starts'
        : 'four moments a quarter of its length apart (an eighth, three eighths, five and seven eighths in)';
    return picture
      ? {
          said: [
            ...said,
            `It’s a ${motionWord(f)}, playing on its node. The picture is ${moments}, two across and two down, on white.${f.mime_type === RIVE_MIME ? '' : ' read_file reads its JSON.'}`,
          ],
          shown: [
            { says: `“${f.name}” [${f.id}]: four moments of it`, picture },
          ],
          later: going,
        }
      : {
          said: [
            ...said,
            `It’s a ${motionWord(f)}, playing on its node. There’s no picture of it yet: Fil draws one (${moments}) the next time this canvas is open in Fil, so look again then.${f.mime_type === RIVE_MIME ? '' : ' read_file reads its JSON now.'}`,
          ],
          shown: [],
          later: true,
        };
  }
  // Words, data, a calendar, a task list, a board, a post, a Custom node:
  // drawn live from its file, with no picture kept. A sound, a PDF.
  const plan = {
    calendar: 'a calendar',
    tasks: 'a task list',
    kanban: 'a Kanban board',
  }[planKind(f.mime_type)];
  const kind =
    f.kind === 'code'
      ? isProseAsset(f)
        ? 'writing'
        : isDataAsset(f)
          ? 'a site’s data'
          : isPostAsset(f)
            ? 'a social post'
            : isCustomAsset(f)
              ? 'a Custom node’s page, which runs live at its own size'
              : plan || 'code'
      : { audio: 'a sound', pdf: 'a PDF', file: 'a Drive file' }[f.kind] ||
        `a ${f.kind} file`;
  return {
    said: [
      ...said,
      `It holds ${kind}, with no picture to look at: ${what}. ${f.kind === 'code' ? 'read_file' : 'get_canvas'} reads it.`,
    ],
    shown: [],
    later: false,
  };
}

export const TOOLS = TOOL_SPECS.map((spec) => ({
  ...spec,
  run: RUN[spec.name],
}));

/* ---------- sites ---------- */

/* A site on a canvas is linked nodes: pages, the design system feeding
   them (tokens and components) and the data they show. These read and
   change a site as the studio does: every change is a new version of its
   file (free), and what a design system or data feeds is brought up to it
   then and there (siteSync.js, on the server's DOM). */

const READ_MAX = 400 * 1024;
/** What a code file is: page, system, data, skill, article, text,
    calendar, tasks or post (or null). */
function roleOf(a) {
  if (!a) return null;
  if (isPlanAsset(a)) return planKind(a.mime_type);
  if (isPostAsset(a)) return 'post';
  if (a.mime_type === SYSTEM_MIME) return 'system';
  if (isDataAsset(a)) return 'data';
  if (a.mime_type === 'text/markdown') return 'skill';
  if (isArticleAsset(a)) return 'article';
  if (isTextAsset(a)) return 'text';
  if (a.mime_type === SVG_MIME) return 'svg';
  return a.kind === 'code' ? 'page' : null;
}
const fileOfNode = (lib, n) => G.infoOf(n, lib).file;
const roleOfNode = (lib, n) =>
  roleOf(fileOfNode(lib, n)) ||
  (n.c.format === 'system'
    ? 'system'
    : n.c.format === 'data'
      ? 'data'
      : n.kind === 'code' && KEPT.includes(n.c.format)
        ? n.c.format
        : n.kind === 'code'
          ? 'page'
          : null);
async function fileText(ctx, a) {
  const f = take(
    await ctx.admin.storage.from('library').download(a.storage_path),
  );
  return f.text();
}
/** The site node `n` is part of: its design system node, its data nodes
    and its pages (those the system feeds, else `n` alone). */
function siteOf(g, lib, n) {
  const into = (id) =>
    g.edges
      .filter((e) => e.to === id)
      .map((e) => g.byId.get(e.from))
      .filter(Boolean);
  const from = (id) =>
    g.edges
      .filter((e) => e.from === id)
      .map((e) => g.byId.get(e.to))
      .filter(Boolean);
  const isPage = (x) =>
    ['code', 'asset'].includes(x.kind) && roleOfNode(lib, x) === 'page';
  const systemFor = (id) =>
    into(id).find((x) => roleOfNode(lib, x) === 'system') || null;
  const role = roleOfNode(lib, n);
  let system = null,
    pages = [];
  if (role === 'system') {
    system = n;
    pages = from(n.id).filter(isPage);
  } else if (role === 'data') {
    pages = from(n.id).filter(isPage);
    system = pages.map((p) => systemFor(p.id)).find(Boolean) || null;
    if (system)
      pages = [...new Set([...from(system.id).filter(isPage), ...pages])];
  } else {
    system = systemFor(n.id);
    pages = system ? from(system.id).filter(isPage) : [n];
    if (!pages.includes(n)) pages.unshift(n);
  }
  const data = [
    ...new Map(
      pages
        .flatMap((p) => into(p.id).filter((x) => roleOfNode(lib, x) === 'data'))
        .map((d) => [d.id, d]),
    ).values(),
  ];
  if (role === 'data' && !data.includes(n)) data.unshift(n);
  return { system, data, pages };
}
/** A site page's address, as links name it: "" for its home page (the
    one its node marks so, else named Home or Index, else the first), else
    its node's path or its name's slug; the studio's own rule
    (previewLinks.js), so a page is at one address everywhere. */
function siteSlug(pages, p) {
  return sharedSiteSlug(pages, p);
}

/** Page node `n`'s own settings as pageSteps reads them (design/
    siteAgent.js), with its file and text; null for one that isn't a page (a
    React app has none of its own). */
async function pageSettingsOf(ctx, lib, n, site) {
  if (roleOfNode(lib, n) !== 'page') return null;
  const file = fileOfNode(lib, n);
  if (!file) return null;
  const text = await fileText(ctx, file);
  if (isReactText(text)) return null;
  const h = pageHead(text);
  const path = siteSlug(site.pages, n);
  return {
    id: n.id,
    name: n.name || 'Page',
    title: h.title,
    description: h.description,
    noindex: h.noindex,
    image: !!h.image,
    path: path || '',
    home: path === '',
    inSite: !!site.system,
    bound: pageHeadBound(text),
    file,
    text,
  };
}
/** A page's version written here, on top of one saved on its node since
    `a` was read (a person's save in Design, another agent's): `{ from, text }`
    with that version's changes in (agentLanding.js mergedEditDeep: by
    lines, else by elements and properties), else this text on top of it,
    as the later save; null when there's none. Without this the two split the page, and
    whichever saved last hid the other from its node. (Data and design
    systems are kept in step their own ways.) */
async function onTopOfSaved(ctx, canvas, n, a, text) {
  if (a.kind !== 'code' || (a.mime_type && a.mime_type !== 'text/html'))
    return null;
  const newer = await newestOnNode(
    ctx.admin,
    ctx.admin,
    canvas.workspace_id,
    a,
    n.id,
  );
  if (!newer || newer.id === a.id || newer.archived) return null;
  const merged = await mergedEditDeep(
    await fileText(ctx, a),
    text,
    await fileText(ctx, newer),
  );
  // (A React app is compared without the studio's runtime: written in again.)
  return {
    from: newer,
    text:
      merged == null
        ? text
        : isReactText(merged)
          ? withRuntime(merged)
          : merged,
  };
}
/** A new version of node `n`'s file `a` (free), on the node. */
async function saveFile(
  ctx,
  canvas,
  n,
  a,
  text,
  { reason = 'design', note } = {},
) {
  const on = await onTopOfSaved(ctx, canvas, n, a, text).catch(() => null);
  if (on) ({ from: a, text } = on);
  const out = await saveVersion(ctx.admin, {
    workspaceId: canvas.workspace_id,
    user: ctx.user,
    from: a,
    prefix: reason,
    note: note ? clip(note, 120) : null,
    model: a.model || 'edit/design',
    prompt: a.prompt || a.name,
    file: { text, name: a.name, mime: a.mime_type },
    failure: 'The file couldn’t be saved. Try again.',
  });
  await patchItem(ctx, canvas, n.id, (c) =>
    n.kind === 'asset'
      ? { ...c, assetId: out.asset.id }
      : {
          ...c,
          // In the gallery in the old version's place (nodeRuns.js).
          ...G.withRun(c, out.job.id, a.storage_path?.split('/')[1] || null),
          pick: null,
        },
  );
  return out;
}
/* Files the studio keeps as data it reads and mends, and shows as what
   they are: a calendar, a task list and a social post. */
const KEPT = [...PLAN_FORMATS, 'post'];
/** A calendar, task list or post (`kind`) written out tidily, every item
    with its id. */
const tidy = (kind, text) =>
  kind === 'post' ? writePost(readPost(text)) : writePlan(readPlan(text, kind));
/** The first version of calendar, task list or post node `n` (write_file's
    `a`, its whole text), written by an agent rather than a run: free. */
async function firstPlan(ctx, canvas, g, n, a) {
  const kind = n.c.format;
  if (a.text == null)
    throw new ToolError(`“${n.name}” has no file yet: give its whole text.`);
  const why = kind === 'post' ? postProblem(a.text) : planProblem(a.text, kind);
  if (why) throw new ToolError(why);
  const text = tidy(kind, a.text);
  const out = await saveVersion(ctx.admin, {
    workspaceId: canvas.workspace_id,
    user: ctx.user,
    from: null,
    prefix: 'create',
    note: a.note ? clip(a.note, 120) : 'Written by an agent',
    model: 'edit/create',
    prompt: n.c.prompt || n.name,
    file:
      kind === 'post'
        ? { text, name: postName(text), mime: POST_MIME }
        : { text, name: planTitle(text, kind), mime: PLAN_MIMES[kind] },
    failure: 'The file couldn’t be saved. Try again.',
  });
  await patchItem(ctx, canvas, n.id, (c) => ({
    ...c,
    ...G.withRun(c, out.job.id),
    pick: null,
  }));
  await noted(ctx, canvas, g, `Wrote “${n.name}”`, { tool: 'write_file' });
  return toolResult(
    `Saved “${n.name}”: ${kind === 'post' ? postSummary(readPost(text)) : planSummary(readPlan(text, kind), kind, dayKey())}.`,
    { node_id: n.id, asset_id: out.asset.id, updated: [] },
  );
}
/* One-page formats whose first page an agent may write itself (write_file,
   free): the rest (a site's pages, a React app) come from a run, which
   lays out their parts. */
const FIRST_PAGES = [
  'motion',
  'website',
  'component',
  'three',
  'slides',
  'brand',
];
/** The first page of one-page Code node `n` (write_file's `a`, the whole
    document), written by an agent rather than a run: free. */
async function firstPage(ctx, canvas, g, n, a) {
  if (a.text == null)
    throw new ToolError(`“${n.name}” has no file yet: give its whole text.`);
  const why = fileProblem('page', a.text, {});
  if (why) throw new ToolError(why);
  const title = /<title[^>]*>([^<]{1,120})<\/title>/i.exec(a.text)?.[1]?.trim();
  const name = clip(title || n.name || 'Page', 120);
  const out = await saveVersion(ctx.admin, {
    workspaceId: canvas.workspace_id,
    user: ctx.user,
    from: null,
    prefix: 'create',
    note: a.note ? clip(a.note, 120) : 'Written by an agent',
    model: 'edit/create',
    prompt: n.c.prompt || n.name,
    file: { text: a.text, name, mime: 'text/html' },
    failure: 'The page couldn’t be saved. Try again.',
  });
  await patchItem(ctx, canvas, n.id, (c) => ({
    ...c,
    ...G.withRun(c, out.job.id),
    pick: null,
  }));
  await noted(ctx, canvas, g, `Wrote “${n.name}”`, { tool: 'write_file' });
  return toolResult(`Saved “${n.name}”, its first page.`, {
    node_id: n.id,
    asset_id: out.asset.id,
    updated: [],
  });
}
/** Why `text` can't be the new version of a file of `role` (`a`), or
    null when it can. */
function fileProblem(role, text, a) {
  if (typeof text !== 'string' || !text.trim()) return 'The file is empty.';
  if (role === 'data')
    return bytes(text) > DATA_MAX
      ? 'Site data can be up to 2 MB.'
      : dataProblem(text, dataKind(a.mime_type) || 'json');
  if (role === 'system') {
    if (!isSystemText(text))
      return 'A design system must keep its <meta name="fil-system"> tag.';
    if (bytes(text) > SYSTEM_MAX) return 'A design system can be up to 400 KB.';
    return null;
  }
  if (role === 'page') {
    if (!/^\s*(<!--[\s\S]*?-->\s*)*(<!doctype html|<html[\s>])/i.test(text))
      return 'A page must be a whole HTML document, from <!doctype html>.';
    if (isSystemText(text)) return 'That’s a design system, not a page.';
    if (bytes(text) > DESIGN_MAX) return 'A page can be up to 2 MB.';
    return null;
  }
  if (PLAN_FORMATS.includes(role)) return planProblem(text, role);
  if (role === 'post') return postProblem(text);
  if (role === 'article' || role === 'text')
    return bytes(text) > DESIGN_MAX
      ? `${role === 'article' ? 'An article' : 'A text'} can be up to 2 MB.`
      : null;
  return role === 'skill'
    ? 'A skill is changed as a document: use update_node on its document, or turn_into_skill again.'
    : 'Only pages, design systems, site data, articles, text, calendars, task lists, Kanban boards and posts are written here.';
}
/** The pages around the node whose file changed (`changed`, now `text`)
    brought up to it: their design system, data and own links, each as a
    new version. Returns their names. */
async function keepInStep(
  ctx,
  canvas,
  g,
  lib,
  changed,
  text,
  skip = new Set(),
) {
  withDom();
  const site = siteOf(g, lib, changed);
  const sysText = site.system
    ? site.system.id === changed.id
      ? text
      : await fileText(ctx, fileOfNode(lib, site.system))
    : null;
  const datas = new Map();
  for (const d of site.data) {
    const a = fileOfNode(lib, d);
    try {
      datas.set(
        d.id,
        readData(
          d.id === changed.id ? text : await fileText(ctx, a),
          dataKind(a.mime_type) || 'json',
          a.name,
        ),
      );
    } catch {
      /* data that doesn't read isn't shown */
    }
  }
  const updated = [];
  for (const p of site.pages) {
    if (p.id === changed.id || skip.has(p.id)) continue;
    const a = fileOfNode(lib, p);
    if (roleOf(a) !== 'page') continue;
    const feeding = new Set(
      g.edges.filter((e) => e.to === p.id).map((e) => e.from),
    );
    const plain = plainOf(
      ...site.data
        .filter((d) => feeding.has(d.id) && datas.has(d.id))
        .map((d) => datas.get(d.id)),
    );
    const before = await fileText(ctx, a);
    const after = pageInStep(before, {
      system:
        sysText && site.system && feeding.has(site.system.id)
          ? { text: sysText, node: site.system.id, feeding: [...feeding] }
          : null,
      plain,
      // Its address in its own site (a data file may feed two).
      slug: siteSlug(siteOf(g, lib, p).pages, p),
    });
    // Written out again, but the same page: no new version.
    if (sameHtml(after, before)) continue;
    await saveFile(ctx, canvas, p, a, after, {
      reason: 'sync',
      note: `Updated from ${changed.name}`,
    });
    updated.push(p.name);
  }
  return updated;
}
/** The file run `job` revised (generation_jobs.source_asset: an agent's
    edit, a steer), or null: best effort, as that column is. */
async function sourceOf(ctx, job, workspaceId) {
  try {
    const { data: j } = await ctx.admin
      .from('generation_jobs')
      .select('source_asset')
      .eq('id', job)
      .maybeSingle();
    if (!j?.source_asset) return null;
    const { data: a } = await ctx.admin
      .from('assets')
      .select('*')
      .eq('id', j.source_asset)
      .eq('workspace_id', workspaceId)
      .maybeSingle();
    return a || null;
  } catch {
    return null;
  }
}
/** A finished site run's page taken apart, as the canvas does when it
    sees one (siteFinish.js): its design system and data as nodes of their
    own linked to it, or added to the ones feeding it. Returns what it did,
    or null when there was nothing to take apart. */
async function finishSiteRun(ctx, canvas, g, lib, n) {
  const job = n.c.jobId;
  const j = job && lib.jobs.get(job);
  if (
    n.kind !== 'code' ||
    !['site', 'react'].includes(n.c.format) ||
    !j ||
    j.status !== 'completed' ||
    n.c.split === job
  )
    return null;
  if (/^(design|sync|restore|create):/.test(j.provider_request_id || ''))
    return null;
  const a = fileOfNode(lib, n);
  if (!a || a.storage_path.split('/')[1] !== job) return null;
  // Claimed on the newest version of the node, so two calls (or an agent
  // and the canvas) don't both take it apart.
  const SPLIT = Symbol('split');
  try {
    await patchItem(ctx, canvas, n.id, (c) => {
      if (c.split === job) throw SPLIT;
      return { ...c, split: job };
    });
  } catch (e) {
    if (e === SPLIT) return null;
    throw e;
  }
  withDom();
  const text = await fileText(ctx, a);
  const site = siteOf(g, lib, n);
  const sysNode = site.system;
  let sysAsset = sysNode && fileOfNode(lib, sysNode);
  let sysText = sysAsset ? await fileText(ctx, sysAsset) : null;
  // Every data file feeding it, in order: an app's data block is all of
  // them, merged.
  const datas = [];
  for (const d of site.data.filter((x) =>
    g.edges.some((e) => e.from === x.id && e.to === n.id),
  )) {
    const f = fileOfNode(lib, d);
    datas.push({
      node: d,
      asset: f,
      text: f ? await fileText(ctx, f).catch(() => null) : null,
    });
  }
  const src = datas[0]?.node || null;
  let srcAsset = datas[0]?.asset || null;
  let srcText = datas[0]?.text ?? null;
  // An edit of the page (an agent's, a steer) that changed its colours or
  // an app's content: those go into its design system and each data file
  // first, every other page following once, so bringing it in step below
  // keeps them (siteFinish.js editedParts, as the canvas does).
  const from =
    (sysText || datas.some((d) => d.text != null)) &&
    (await sourceOf(ctx, job, canvas.workspace_id));
  const was =
    from && from.id !== a.id
      ? await fileText(ctx, from).catch(() => null)
      : null;
  if (was) {
    let changed = null;
    const sysNext = sysText
      ? editedParts(text, was, { systemText: sysText }).system
      : null;
    if (sysNext && sysAsset) {
      sysAsset = (
        await saveFile(ctx, canvas, sysNode, sysAsset, sysNext, {
          note: `Colours and type from ${n.name}`,
        })
      ).asset;
      sysText = sysNext;
      changed = [sysNode, sysNext];
    }
    for (const [i, d] of datas.entries()) {
      if (d.text == null || !d.asset) continue;
      // (A collection it added goes in its first data.)
      const next = editedParts(text, was, {
        data: {
          text: d.text,
          kind: dataKind(d.asset.mime_type),
          name: d.asset.name,
        },
        adds: i === 0,
      }).data;
      if (!next) continue;
      d.asset = (
        await saveFile(ctx, canvas, d.node, d.asset, next, {
          note: `Content from ${n.name}`,
        })
      ).asset;
      d.text = next;
      changed ||= [d.node, next];
    }
    if (changed) {
      // The other pages, each once, reading every part as it is now.
      ({ g, lib } = await loadCanvas(ctx, canvas));
      await keepInStep(
        ctx,
        canvas,
        g,
        lib,
        changed[0],
        changed[1],
        new Set([n.id]),
      );
    }
    srcAsset = datas[0]?.asset || srcAsset;
    srcText = datas[0]?.text ?? srcText;
  }
  if (!hasSiteParts(text)) return null;
  const title = /<title>([^<]*)<\/title>/i
    .exec(text)?.[1]
    ?.split(/\s[—–|·-]\s/)[0]
    ?.trim()
    .replace(/&amp;/g, '&');
  const name = clip(
    n.c.name && !/^(code|website|site|page)( \d+)?$/i.test(n.c.name)
      ? n.c.name
      : title || 'Site',
    60,
  );
  const r = splitSite(text, {
    name,
    systemText: sysText,
    data: srcAsset
      ? { text: srcText, kind: dataKind(srcAsset.mime_type) }
      : null,
  });
  const made = [];
  const items = [];
  let sysId = sysNode?.id || null,
    sysFinal = sysText,
    dataFinal = srcText,
    dataMime = srcAsset?.mime_type || DATA_MIMES.json;
  // Left of the page, the system first and the data under it, each clear
  // of what's there (the system just placed too) at its real height.
  const near = () =>
    G.freeSpot(g, n.x - G.NODE_W.code - 96, n.y, G.NODE_W.code, G.PART_H);
  const create = async (kind, fileName, body, mime) =>
    saveVersion(ctx.admin, {
      workspaceId: canvas.workspace_id,
      user: ctx.user,
      from: a,
      prefix: 'create',
      note: `Made with ${name}`,
      model: 'edit/create',
      prompt: fileName,
      file: { text: body, name: fileName, mime },
      failure: 'The site’s parts couldn’t be saved.',
    });
  if (r.system?.created) {
    const out = await create(
      'system',
      `${name} system`,
      r.system.text,
      SYSTEM_MIME,
    );
    sysId = crypto.randomUUID();
    const [x, y] = near();
    const content = {
      type: 'code',
      format: 'system',
      name: `${name} system`,
      prompt: `${name} design system`,
      x,
      y,
      w: G.NODE_W.code,
      jobs: [out.job.id],
      jobId: out.job.id,
    };
    items.push({ id: sysId, content });
    adopt(g, sysId, content);
    items.push({
      id: crypto.randomUUID(),
      content: { type: 'edge', from: sysId, to: n.id },
    });
    sysFinal = r.system.text;
    made.push(`its design system (${sysId})`);
  } else if (r.system?.added && sysAsset) {
    await saveFile(ctx, canvas, sysNode, sysAsset, r.system.text, {
      note: `Components from ${name}`,
    });
    sysFinal = r.system.text;
    made.push(
      `${plural(r.system.added.length, 'component')} in ${sysNode.name}`,
    );
  }
  if (r.data?.created) {
    const out = await create(
      'data',
      `${name} data`,
      r.data.text,
      DATA_MIMES.json,
    );
    const id = crypto.randomUUID();
    const [x, y] = near();
    items.push({
      id,
      content: {
        type: 'code',
        format: 'data',
        name: `${name} data`,
        prompt: `${name} data`,
        x,
        y,
        w: G.NODE_W.code,
        jobs: [out.job.id],
        jobId: out.job.id,
      },
    });
    items.push({
      id: crypto.randomUUID(),
      content: { type: 'edge', from: id, to: n.id },
    });
    dataFinal = r.data.text;
    dataMime = DATA_MIMES.json;
    made.push(`its data (${id})`);
  } else if (r.data?.added && srcAsset) {
    await saveFile(ctx, canvas, src, srcAsset, r.data.text, {
      note: `Collections from ${name}`,
    });
    dataFinal = r.data.text;
    made.push(`${r.data.added.join(', ')} in ${src.name}`);
  }
  if (items.length) await addItems(ctx, canvas, items);
  let page = r.page;
  if (sysId && sysFinal)
    page = pageInStep(nameSystem(page, sysId), {
      system: {
        text: sysFinal,
        node: sysId,
        feeding: g.edges.filter((e) => e.to === n.id).map((e) => e.from),
      },
    });
  if (dataFinal) {
    try {
      // (With the other data feeding it, as the app reads them all.)
      const rest = datas.slice(1).flatMap((d) => {
        try {
          return d.text == null
            ? []
            : [
                readData(
                  d.text,
                  dataKind(d.asset.mime_type) || 'json',
                  d.asset.name,
                ),
              ];
        } catch {
          return [];
        }
      });
      page = pageInStep(page, {
        plain: plainOf(
          readData(
            dataFinal,
            dataKind(dataMime) || 'json',
            r.data?.created ? `${name} data` : srcAsset?.name,
          ),
          ...rest,
        ),
      });
    } catch {
      /* the data doesn't read: the page keeps its values */
    }
  }
  page = pageInStep(page, { slug: siteSlug(site.pages, n) });
  // A React app's runtime as the studio writes it.
  if (isReactText(page)) page = withRuntime(page);
  const out = await saveFile(ctx, canvas, n, a, page, {
    reason: 'sync',
    note: 'Its design system and data are files of their own now',
  });
  // Named for what it is, unless it has a name of its own: an app by its
  // site's, a site's first page Home.
  const others = site.pages.some((p) => p.id !== n.id);
  const rename = isReactText(page) ? name : others ? null : 'Home';
  const taken =
    rename &&
    g.nodes.some((m) => m.id !== n.id && (m.c.name || m.name) === rename);
  // Decided on the node as it is now: a name typed meanwhile stays.
  await patchItem(ctx, canvas, n.id, (c) => ({
    ...c,
    split: job,
    ...(rename &&
    !taken &&
    (!c.name || /^(code|website|site|page)( \d+)?$/i.test(c.name))
      ? { name: rename }
      : {}),
  }));
  return { made, page: out.asset };
}
/** The site page `n` is on with its links moved (`moves`: [{ id, from, to,
    fromName, toName }], each page's address and name before and after, all
    at once, so two pages can trade addresses): its design system's
    components and every page, each a new version with `note`. Returns the
    names of the pages updated (besides those moved). */
async function relinkSite(ctx, canvas, n, moves, note) {
  withDom();
  const { g, lib } = await loadCanvas(ctx, canvas);
  const site = siteOf(g, lib, g.byId.get(n.id) || n);
  let sysText = null;
  if (site.system) {
    const sf = fileOfNode(lib, site.system);
    const before = sf ? await fileText(ctx, sf) : null;
    const next = before && moveLinks(before, moves);
    if (before && next !== before)
      await saveFile(ctx, canvas, site.system, sf, next, {
        note,
      });
    sysText = next || before;
  }
  const updated = [];
  for (const p of site.pages) {
    const a = fileOfNode(lib, p);
    if (roleOf(a) !== 'page') continue;
    const before = await fileText(ctx, a);
    if (isReactText(before)) continue;
    let after = moveLinks(before, moves);
    after = pageInStep(after, {
      system:
        sysText && site.system
          ? {
              text: sysText,
              node: site.system.id,
              feeding: g.edges.filter((e) => e.to === p.id).map((e) => e.from),
            }
          : null,
      slug: siteSlug(site.pages, p),
    });
    if (sameHtml(after, before)) continue;
    await saveFile(ctx, canvas, p, a, after, {
      reason: 'sync',
      note,
    });
    if (!moves.some((m) => m.id === p.id)) updated.push(p.name);
  }
  return { updated };
}
/** The variables a page declares in its own CSS, outside its tokens. */
function pageVarsOwn(text) {
  withDom();
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const out = new Set();
  for (const el of doc.querySelectorAll('style'))
    if (
      !el.matches(
        '[data-fil-tokens],[data-fil-design],[data-fil-components],[data-fil-css]',
      )
    )
      for (const m of el.textContent.matchAll(/(--[\w-]+)\s*:/g)) out.add(m[1]);
  return out;
}
/** `text` (a page) with `vars` set, each where the page declares it (every
    place), new ones in its tokens block. */
function setPageVars(text, vars) {
  withDom();
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const styles = [...doc.querySelectorAll('style')].filter(
    (el) =>
      !el.matches('[data-fil-design],[data-fil-components],[data-fil-css]'),
  );
  let out = text;
  const fresh = [];
  for (const [k, v] of vars) {
    const value = cleanToken({ name: k, value: v })?.value;
    // Each declaration of it, not just the last.
    const decl = new RegExp(
      `(${k.replace(/[-]/g, '\\-')}\\s*:\\s*)([^;}]*)`,
      'g',
    );
    let found = false;
    for (const el of styles) {
      const css = el.textContent;
      if (css.search(decl) < 0) continue;
      found = true;
      const next = css.replace(decl, (m, p) => p + value);
      // Every copy of that stylesheet in the page.
      if (next !== css) {
        out = out.split(css).join(next);
        el.textContent = next;
      }
    }
    if (!found) fresh.push({ name: k, value: v });
  }
  if (fresh.length) {
    const tokens =
      /<style\b[^>]*\bdata-fil-tokens\b[^>]*>([\s\S]*?)<\/style>/i.exec(out);
    out = withTokens(
      out,
      mergeTokens(tokens ? cssToTokens(tokens[1]) : [], fresh),
    );
  }
  return out;
}
/** What a page has of its site: its links, components and data. */
function pageFacts(text) {
  // A React app: its modules, its components and pages among them.
  if (isReactText(text)) {
    const app = appFacts(text);
    return {
      title: /<title>([^<]*)<\/title>/i.exec(text)?.[1]?.trim() || '',
      react: {
        modules: app.modules,
        components: app.components,
        pages: app.pages,
      },
    };
  }
  withDom();
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const links = [
    ...new Set(
      [...doc.querySelectorAll('a[href]')]
        .map((e) => e.getAttribute('href'))
        .filter((h) => linkSlug(h) != null && !/^#/.test(h)),
    ),
  ];
  const comps = {};
  for (const e of doc.querySelectorAll('[data-fil-component]'))
    comps[e.getAttribute('data-fil-component')] =
      (comps[e.getAttribute('data-fil-component')] || 0) + 1;
  const lists = [...doc.querySelectorAll('[data-fil-each]')].map((e) =>
    e.getAttribute('data-fil-each'),
  );
  const binds = doc.querySelectorAll(
    '[data-fil-bind],[data-fil-bind-src],[data-fil-bind-href],[data-fil-bind-html],[data-fil-bind-alt]',
  ).length;
  return {
    title: doc.title || '',
    links,
    components: comps,
    lists,
    bound: binds,
  };
}
const kindsLine = (c) => c.fields.map((f) => `${f.key} (${f.type})`).join(', ');

/* ---------- shared steps ---------- */

async function addDoc(
  ctx,
  a,
  { name, text, what, tool, w = G.NODE_W.doc, calc = false, fields = null },
) {
  const canvas = await openCanvas(ctx, a.canvas_id);
  const { g: all, lib } = await loadCanvas(ctx, canvas);
  const targets = (a.into || []).map((id) => nodeIn(all, id, lib));
  const { g, page, sheet } = landing(all, a.page, targets);
  const first = targets[0];
  const [x, y] =
    a.x != null && a.y != null
      ? G.freeSpot(g, a.x, a.y, w, G.EST_H.doc)
      : first
        ? G.freeSpot(g, first.x - w - G.LINK_GAP, first.y, w, G.EST_H.doc)
        : G.freeSpot(g, ...G.belowAll(g), w, G.EST_H.doc);
  const id = crypto.randomUUID();
  const about = {
    name: clip(name, 80),
    mime: /\.(md|markdown)$/i.test(name) ? 'text/markdown' : 'text/plain',
  };
  const content = {
    type: 'doc',
    ...about,
    ...(await docTextOf(ctx, canvas, null, text, about)),
    ...(calc ? { calc: true } : {}),
    ...fields,
    x,
    y,
    w,
    z: G.maxZ(g) + 1,
    via: ctx.client,
    ...noteOf(a),
    ...sheet,
  };
  const n = adopt(g, id, content);
  const links = targets.map((t) => linksInto(g, lib, [n], t));
  await addItems(ctx, canvas, [
    { id, content },
    ...links.flatMap((l) => l.items),
  ]);
  await noted(ctx, canvas, all, `Added ${what} “${content.name}”`, { tool });
  return toolResult(
    [
      `Added ${what} “${content.name}” [${id}]${onWords(all, page)}${targets.length ? ` feeding ${targets.map((t) => `“${t.name}”`).join(', ')}` : ''}.`,
      ...links.flatMap((l) => l.skipped),
    ].join('\n'),
    { node_id: id },
  );
}

/** A generation node (and, given `promptNode`, a prompt wired into it),
    from an agent's kind, model, settings and inputs. */
async function placeGenNode(ctx, canvas, all, lib, a) {
  const model = modelAsked(a.kind, a.model, undefined, a.prompt, a.format);
  const asked = bestAsked(settingsOf({ ...a, model: model.id }), a);
  const inputs = (a.inputs || []).map((id) => nodeIn(all, id, lib));
  // Placed on its page, among what's there; named and stacked as the
  // whole canvas has them.
  const { g, page, sheet } = landing(all, a.page, inputs);
  const content = G.freshNode(all, a.kind, asked, {
    ...(a.name ? { name: clip(a.name, 60) } : {}),
    prompt: a.promptNode != null ? '' : a.prompt || '',
    via: ctx.client,
    ...noteOf(a),
    ...sheet,
  });
  const notes = settingNotes(model, asked, settingsFor(model, asked));
  // A node fed an image follows its shape until a ratio is picked: placed
  // at the height it will have.
  if (!asked.ar && model.ar) {
    const first = inputs
      .map((x) => G.infoOf(x, lib).file)
      .find((f) => f?.kind === 'image');
    content.ar = (await shapeOf(ctx, first, model.ar)) || content.ar;
  }
  const h = G.rectOf({ kind: a.kind, c: content }).h;
  const promptH = a.promptNode
    ? G.rectOf({ kind: 'text', c: { text: a.promptNode } }).h
    : 0;
  let x, y;
  // A spot the agent asked for, or the nearest free one below it.
  if (a.x != null && a.y != null)
    [x, y] = G.freeSpot(g, a.x, a.y, content.w, h);
  else if (inputs.length) {
    const right = Math.max(...inputs.map((i) => i.x + i.w));
    [x, y] = G.freeSpot(
      g,
      right + G.LINK_GAP,
      Math.min(...inputs.map((i) => i.y)),
      content.w,
      h,
      { right: true },
    );
  } else {
    const [x0, y0] = G.belowAll(g);
    // A new row: the prompt at the left, the node beside it.
    const rowH = Math.max(h, promptH + G.GRID * 2);
    [x, y] = G.freeSpot(
      g,
      x0 + (a.promptNode ? G.NODE_W.text + G.LINK_GAP : 0),
      y0,
      content.w,
      rowH,
    );
  }
  Object.assign(content, { x, y });
  const id = crypto.randomUUID();
  const n = adopt(g, id, content);
  const items = [{ id, content }];
  const added = [{ node_id: id, type: a.kind, name: content.name }];
  if (a.promptNode) {
    const pid = crypto.randomUUID();
    const [px, py] = G.freeSpot(
      g,
      x - G.NODE_W.text - G.LINK_GAP,
      y + G.GRID * 2,
      G.NODE_W.text,
      promptH,
    );
    const pc = {
      type: 'note',
      name: a.name ? `${clip(a.name, 50)} prompt` : 'Prompt',
      text: a.promptNode,
      medium: a.kind,
      x: px,
      y: py,
      w: G.NODE_W.text,
      z: content.z + 1,
      via: ctx.client,
      ...sheet,
    };
    const p = adopt(g, pid, pc);
    items.push({ id: pid, content: pc });
    added.unshift({ node_id: pid, type: 'prompt', name: pc.name });
    inputs.unshift(p);
  }
  const { items: links, skipped } = linksInto(g, lib, inputs, n);
  rejoin(all, g, page);
  await addItems(ctx, canvas, [...items, ...links]);
  await promptsFollow(
    ctx,
    canvas,
    inputs.filter((x) => !items.some((i) => i.id === x.id)),
    n,
  );
  return { n, page, model, notes: [...notes, ...skipped], added };
}

/** Prompts wired into a generation node make what it makes, as the
    canvas's own prompt rows do (promptRows), unless one was picked. */
async function promptsFollow(ctx, canvas, sources, to) {
  if (!G.OUTPUTS.includes(to.kind)) return;
  for (const p of sources)
    if (p.kind === 'text' && (!p.c.medium || p.c.medium === 'auto')) {
      await patchItem(ctx, canvas, p.id, { medium: to.kind });
      p.c = { ...p.c, medium: to.kind };
    }
}

const IMAGE_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const mb = (n) => `${n / 1048576} MB`;
const TAKES =
  'images (PNG, JPEG, WebP, GIF or SVG), audio (WAV, MP3, M4A/AAC, OGG or FLAC), video (MP4, MOV or WebM), 3D models (GLB), PDFs, and Lottie (a Lottie JSON or a .lottie) and Rive (.riv) animations';
// A GLB as large as a video, and a PDF the same.
const MODEL_MAX = VIDEO_MAX;
const PDF_MAX = VIDEO_MAX;
// What add_file fetches from a link, at most: it's held whole in memory
// and stored again, so a larger video comes from the computer instead.
const LINK_MAX = 50 * 1048576;
// How long add_file and add_nodes spend fetching and reading PDFs for their
// text, at most, so an agent's call isn't left waiting. The pages read by
// then are kept.
const PDF_READ_FOR = 20000;

/** Saves an image, a sound, a video, a GLB model or a PDF from a public
    link to the workspace's library, as an upload: { asset, read }, its row
    and, for a PDF, what readPdf read of it by `until`. Sounds, videos,
    models and PDFs are known by their bytes, as uploads are. */
async function importFile(ctx, workspaceId, url, name, { until } = {}) {
  let got;
  try {
    got = await fetchLink(url, { max: LINK_MAX });
  } catch (e) {
    throw new ToolError(e.safe ? e.message : 'That link couldn’t be read.');
  }
  const path = new URL(got.url).pathname;
  let last = '';
  try {
    last = decodeURIComponent(path.split('/').pop() || '');
  } catch {
    last = '';
  }
  const file = name || got.name || last;
  // No larger than the workspace's plan takes for one file.
  const big = fileTooBig(file, got.body.length);
  if (big) throw new ToolError(big);
  const media = sniffMedia(got.body);
  if (media) {
    if (got.body.length > mediaMax(media.kind))
      throw new ToolError(
        `That ${media.kind} file is over ${mb(mediaMax(media.kind))}.`,
      );
    return {
      asset: await saveMedia(ctx, workspaceId, {
        body: got.body,
        media,
        file,
        name,
      }),
    };
  }
  if (sniffGlb(got.body)) {
    if (got.body.length > MODEL_MAX)
      throw new ToolError(`GLB models can be up to ${mb(MODEL_MAX)}.`);
    return {
      asset: await saveModel(ctx, workspaceId, { body: got.body, file, name }),
    };
  }
  if (isPdfBytes(got.body)) {
    if (got.body.length > PDF_MAX)
      throw new ToolError(`PDFs can be up to ${mb(PDF_MAX)}.`);
    return savePdf(ctx, workspaceId, { body: got.body, file, name, until });
  }
  // A Lottie or Rive animation, known by its bytes (motionFiles.js): a
  // node that plays it. Other JSON isn't taken.
  const motion = await sniffMotion(got.body, file).catch((e) => {
    throw new ToolError(e.message);
  });
  if (motion)
    return {
      asset: await saveMotion(ctx, workspaceId, {
        body: got.body,
        motion,
        file,
        name,
      }),
      motion,
    };
  const svg = got.type === 'image/svg+xml' || /\.svg$/i.test(path);
  if (!svg && !IMAGE_TYPES[got.type])
    throw new ToolError(
      `That link isn’t a file Fil takes: ${TAKES}. Audio, video, GLB models, PDFs and animations are known by their bytes.`,
    );
  if (got.body.length > MAX_UPLOAD)
    throw new ToolError(`Images can be up to ${mb(MAX_UPLOAD)}.`);
  if (!svg) {
    try {
      await sharp(got.body).metadata();
    } catch {
      throw new ToolError('That link’s file isn’t a readable image.');
    }
  }
  return {
    asset: await saveImage(ctx, workspaceId, {
      body: got.body,
      type: svg ? SVG_MIME : got.type,
      file,
      name,
    }),
  };
}

/** An SVG's PNG, drawn within a request: at 1024 first, then at the
    studio's 2048 when that was quick. A dense drawing (thousands of strokes,
    grain filters) takes several seconds at 2048. */
async function svgPreview(markup) {
  const started = Date.now();
  const small = await svgPng(markup, 1024);
  return Date.now() - started < 300 ? svgPng(markup, 2048) : small;
}

/** A file's name as storage keeps it: safe characters, with an extension. */
function storedName(wanted, ext, fallback = 'file') {
  const base =
    clip(wanted || fallback, 120).replace(/[^a-zA-Z0-9._-]/g, '_') || fallback;
  return /\.\w{2,5}$/.test(base) || !ext ? base : `${base}.${ext}`;
}

/** Saves a checked image to the workspace's library, as an upload, and
    returns its row. An SVG is kept as text with a PNG beside it, as the
    studio keeps one. */
/** The image models that take a mask here, those made for editing first, as
    the editor's menu has them (ImageEditor.jsx editSetup). */
const marksModels = () =>
  modelsFor('image')
    .filter((m) => m.masks && providers()[m.provider || 'higgsfield'])
    .sort(
      (p, q) =>
        (q.by.includes('edit') ? 1 : 0) - (p.by.includes('edit') ? 1 : 0),
    );
const marksModel = () => marksModels()[0];
/** The picture a tool's about on node `src`: the output asked for, or the
    one it shows. */
function pictureOn(src, lib, a, doing) {
  const info = G.infoOf(src, lib);
  // The output asked for, or the one whose id was given as the node's.
  const pick = a.asset_id || (a.node_id !== src.id ? a.node_id : null);
  const image = pick ? info.outputs.find((o) => o.id === pick) : info.file;
  if (image?.kind !== 'image')
    throw new ToolError(
      `“${src.name}” has no image${a.asset_id ? ' with that asset_id' : ' yet'} to ${doing}.`,
    );
  return { image, info };
}
/** A picture's bytes, and its size as it's seen. */
async function pictureBytes(ctx, image, src) {
  try {
    const file = take(
      await ctx.admin.storage.from('library').download(rasterPath(image)),
    );
    const body = Buffer.from(await file.arrayBuffer());
    const m = await sharp(body).metadata();
    return {
      body,
      nat: m.orientation >= 5 ? [m.height, m.width] : [m.width, m.height],
    };
  } catch {
    throw new ToolError(`“${src.name}”’s picture couldn’t be read. Try again.`);
  }
}
// What Angle starts on in the editor (ImageTools.jsx).
const ANGLE_MODEL = 'seedream-5-pro';
// What Claude looks at a picture for: the most it costs, in cents (the
// picture and all it may write back), and how the key's activity says it.
const LOOKS = {
  pictureText: {
    most: 5,
    tool: 'edit_image_text',
    did: 'Read a picture’s words',
  },
  pictureFind: {
    most: 2,
    tool: 'edit_image',
    did: 'Found a spot in a picture',
  },
  splitGear: { most: 10, tool: 'split_gear', did: 'Planned a gear split' },
};
/** A look at a picture by Claude, a small call on the person's Anthropic
    key with no price asked first, as planning is, within the same daily
    allowance: what to run it with. An agent key's counts toward what it may
    spend a day, its most held until it's done (`times`: how many pictures'
    worth it asks for at once). */
async function claimLook(ctx, canvas, action, times = 1) {
  const { most, tool, did } = LOOKS[action];
  const hold = await underCap(
    ctx,
    most * times,
    tool,
    `Claude looking at this picture, up to ${money(most * times)},`,
  );
  for (let i = 0; i < times; i++)
    take(
      await ctx.admin.rpc('claim_generation_helper', {
        u: ctx.user.id,
        w: canvas.workspace_id,
        action_name: action,
      }),
    );
  return (look) =>
    countHelp(look, (usd) => {
      if (!(usd > 0)) return;
      heldRan(hold);
      return logCall(ctx.admin, ctx, {
        tool,
        workspaceId: canvas.workspace_id,
        canvasId: canvas.id,
        credits: Math.ceil(usd * 100),
        summary: did,
      });
    });
}
/** `areas` with each one's `find` turned into a box, by Claude looking at the
    picture. */
async function foundAreas(ctx, canvas, areas, body) {
  const finds = areas.filter((b) => b.find);
  if (!finds.length) return areas;
  if (!hasKey('anthropic'))
    throw new ToolError(
      missingKey('anthropic', 'Finding things in a picture').message,
    );
  const look = await claimLook(ctx, canvas, 'pictureFind', finds.length);
  // (All of them done, whatever one comes to: each is paid for.)
  const found = await look(() =>
    Promise.allSettled(
      finds.map((b) => findInPicture({ image: body, what: b.find })),
    ),
  );
  return areas.map((b) => {
    if (!b.find) return b;
    const { value, reason } = found[finds.indexOf(b)];
    if (reason)
      throw new ToolError(
        reason.status
          ? reason.message
          : 'Claude couldn’t look at this picture. Try again.',
      );
    if (!value.box)
      throw new ToolError(
        `“${clip(b.find, 80)}” isn’t in the picture, as far as Claude can see. Give a box instead.`,
      );
    return { ...value.box, ...(b.prompt ? { prompt: b.prompt } : {}) };
  });
}
/** Adds an edit's node beside the picture, wired from it, and runs it (or
    prices it, at max_cents 0). */
async function runPictureEdit(
  ctx,
  canvas,
  g,
  lib,
  a,
  src,
  content,
  { tool, model, noted: words },
) {
  const [x, y] = G.freeSpot(
    g,
    src.x + src.w + G.LINK_GAP,
    src.y,
    content.w,
    G.rectOf({ kind: 'image', c: content }).h,
    { right: true },
  );
  Object.assign(content, { x, y });
  const id = crypto.randomUUID();
  const n = adopt(g, id, content);
  const { items } = linksInto(g, lib, [src], n);
  await addItems(ctx, canvas, [{ id, content }, ...items]);
  const r = await runNode(ctx, canvas, g, lib, n, {
    maxCents: a.max_cents,
  });
  const said = ranText(canvas, n, r);
  await noted(ctx, canvas, g, words(r), {
    tool,
    credits: r.ran ? r.price : 0,
    jobId: r.job?.id,
  });
  return toolResult(said.text, {
    status: said.status,
    canvas_id: canvas.id,
    node_id: id,
    node_name: n.name,
    model_name: model.name,
    source_node_id: src.id,
    job_id: r.job?.id || null,
    cents: r.price,
    canvas_url: canvas.url,
  });
}

async function saveImage(ctx, workspaceId, { body, type, file: wanted, name }) {
  const big = fileTooBig(name || wanted, body.length);
  if (big) throw new ToolError(big);
  const svg = type === SVG_MIME;
  const file = storedName(wanted, svg ? 'svg' : IMAGE_TYPES[type], 'image');
  const path = `${workspaceId}/${crypto.randomUUID()}/${file}`;
  const bucket = ctx.admin.storage.from('library');
  // Drawn first, so an SVG that doesn't draw is refused before anything
  // is stored.
  let png = null;
  if (svg)
    try {
      png = await svgPreview(body.toString('utf8'));
    } catch {
      throw new ToolError('That SVG couldn’t be drawn.');
    }
  take(
    await bucket.upload(path, body, {
      contentType: svg ? 'text/plain' : type,
    }),
  );
  if (svg)
    take(
      await bucket.upload(path + SVG_PNG, png, { contentType: 'image/png' }),
    );
  const row = await ctx.admin
    .from('assets')
    .insert({
      workspace_id: workspaceId,
      project_id: null,
      name: clip(name || file, 200),
      kind: 'image',
      storage_path: path,
      mime_type: type,
      size_bytes: body.length,
      created_by: ctx.user.id,
    })
    .select(ASSET_COLUMNS)
    .single();
  if (row.error) {
    await bucket.remove(svg ? [path, path + SVG_PNG] : [path]);
    throw row.error;
  }
  return row.data;
}

/** Saves a sound or video, read by sniffMedia, to the workspace's library
    as an upload: its bytes as they came, its name, and its length. Returns
    its row. */
async function saveMedia(ctx, workspaceId, { body, media, file, name }) {
  const big = fileTooBig(name || file, body.length);
  if (big) throw new ToolError(big);
  const at = `${workspaceId}/${crypto.randomUUID()}/${storedName(file, media.ext)}`;
  const bucket = ctx.admin.storage.from('library');
  const put = (contentType) => bucket.upload(at, body, { contentType });
  let stored = await put(media.mime);
  // A type the bucket doesn't take by name: the row still says what it is.
  if (stored.error && /mime/i.test(stored.error.message || ''))
    stored = await put('application/octet-stream');
  take(stored);
  return recordMedia(ctx, workspaceId, {
    path: at,
    size: body.length,
    media,
    file,
    name,
  });
}
/** The library row for a sound or video stored at `path`, `size` bytes,
    read by sniffMedia: its name and length. Its file goes if the row can't
    be added. */
async function recordMedia(
  ctx,
  workspaceId,
  { path: at, size, media, file, name },
) {
  const bucket = ctx.admin.storage.from('library');
  const ms = media.duration ? Math.round(media.duration * 1000) : null;
  const row = await insertAsset(
    ctx.admin,
    {
      workspace_id: workspaceId,
      project_id: null,
      name: clip(name || file || `${media.kind}.${media.ext}`, 200),
      kind: media.kind,
      storage_path: at,
      mime_type: media.mime,
      size_bytes: size,
      created_by: ctx.user.id,
      ...(ms != null ? { duration_ms: ms } : {}),
    },
    { select: ASSET_COLUMNS },
  );
  if (row.error) {
    await bucket.remove([at]);
    throw row.error;
  }
  return { ...row.data, duration_ms: ms };
}

/** Saves a Lottie or Rive animation, read by sniffMotion, to the
    workspace's library as the studio keeps one dropped on a canvas: its
    bytes as they came, stored as bytes, a library file of kind 'file'
    typed as a Lottie JSON, a dotLottie or a Rive file. Returns its row. */
async function saveMotion(ctx, workspaceId, { body, motion, file, name }) {
  const big = fileTooBig(name || file, body.length);
  if (big) throw new ToolError(big);
  const at = `${workspaceId}/${crypto.randomUUID()}/${storedName(String(file || '').replace(/\.(json|lottie|riv)$/i, ''), motion.ext, 'animation')}`;
  take(
    await ctx.admin.storage
      .from('library')
      .upload(at, body, { contentType: 'application/octet-stream' }),
  );
  return recordMotion(ctx, workspaceId, {
    path: at,
    size: body.length,
    motion,
    file,
    name,
  });
}
/** The library row for a Lottie or Rive animation stored at `path`, `size`
    bytes. Its file goes if the row can't be added. */
async function recordMotion(
  ctx,
  workspaceId,
  { path: at, size, motion, file, name },
) {
  const fallback = `animation.${motion.ext}`;
  let named = clip(name || file || fallback, 200);
  if (!new RegExp(`\\.${motion.ext}$`, 'i').test(named))
    named = clip(
      `${named.replace(/\.[a-z0-9]{1,8}$/i, '')}.${motion.ext}`,
      200,
    );
  const row = await insertAsset(
    ctx.admin,
    {
      workspace_id: workspaceId,
      project_id: null,
      name: named,
      kind: 'file',
      storage_path: at,
      mime_type: motion.mime,
      size_bytes: size,
      created_by: ctx.user.id,
    },
    { select: ASSET_COLUMNS },
  );
  if (row.error) {
    await ctx.admin.storage.from('library').remove([at]);
    throw row.error;
  }
  return row.data;
}

/** Saves a GLB model, read by sniffGlb, to the workspace's library as an
    upload, as the studio keeps one dropped on a canvas: its bytes as they
    came, labelled model/gltf-binary, a 3D file. Returns its row. */
async function saveModel(ctx, workspaceId, { body, file, name }) {
  const big = fileTooBig(name || file, body.length);
  if (big) throw new ToolError(big);
  const at = `${workspaceId}/${crypto.randomUUID()}/${storedName(file, 'glb', 'model')}`;
  take(
    await ctx.admin.storage
      .from('library')
      .upload(at, body, { contentType: GLB_MIME }),
  );
  return recordModel(ctx, workspaceId, {
    path: at,
    size: body.length,
    file,
    name,
  });
}
/** The library row for a GLB model stored at `path`, `size` bytes. Its file
    goes if the row can't be added. */
async function recordModel(ctx, workspaceId, { path: at, size, file, name }) {
  const row = await insertAsset(
    ctx.admin,
    {
      workspace_id: workspaceId,
      project_id: null,
      name: clip(name || file || 'model.glb', 200),
      kind: '3d',
      storage_path: at,
      mime_type: GLB_MIME,
      size_bytes: size,
      created_by: ctx.user.id,
    },
    { select: ASSET_COLUMNS },
  );
  if (row.error) {
    await ctx.admin.storage.from('library').remove([at]);
    throw row.error;
  }
  return row.data;
}

/** Saves a PDF, known by isPdfBytes, to the workspace's library as an
    upload, as the studio keeps one dropped on a canvas: its bytes as they
    came, stored as bytes (the library doesn't serve PDFs to open, and its
    bucket refuses application/pdf), a 'pdf' file. Its cover is drawn by
    the studio (src/backend/pageThumbs.js). One pdf.js can't open
    (damaged, or locked with a password) is refused, as the studio refuses
    it. { asset, read }: its row and what readPdf read of it, its text
    until `until` (none without one). */
async function savePdf(ctx, workspaceId, { body, file, name, until }) {
  const big = fileTooBig(name || file, body.length);
  if (big) throw new ToolError(big);
  let read;
  try {
    read = await readPdf(body, until ? { until } : { text: false });
  } catch {
    throw new ToolError(
      'That PDF couldn’t be opened: it may be damaged, or locked with a password.',
    );
  }
  const at = `${workspaceId}/${crypto.randomUUID()}/${storedName(file, 'pdf', 'document')}`;
  take(
    await ctx.admin.storage
      .from('library')
      .upload(at, body, { contentType: 'application/octet-stream' }),
  );
  return {
    asset: await recordPdf(ctx, workspaceId, {
      path: at,
      size: body.length,
      file,
      name,
    }),
    read,
  };
}
/** The library row for a PDF stored at `path`, `size` bytes. Its file goes
    if the row can't be added. */
async function recordPdf(ctx, workspaceId, { path: at, size, file, name }) {
  const row = await insertAsset(
    ctx.admin,
    {
      workspace_id: workspaceId,
      project_id: null,
      name: clip(name || file || 'document.pdf', 200),
      kind: 'pdf',
      storage_path: at,
      mime_type: PDF_MIME,
      size_bytes: size,
      created_by: ctx.user.id,
    },
    { select: ASSET_COLUMNS },
  );
  if (row.error) {
    await ctx.admin.storage.from('library').remove([at]);
    throw row.error;
  }
  return row.data;
}

/** PDF `asset`'s bytes from the library, or null when they haven't come by
    `until`. */
async function pdfBytes(ctx, asset, until) {
  let timer;
  const late = new Promise((done) => {
    timer = setTimeout(done, Math.max(0, until - Date.now()), null);
  });
  const got = ctx.admin.storage
    .from('library')
    .download(asset.storage_path)
    .then(async ({ data }) =>
      data ? Buffer.from(await data.arrayBuffer()) : null,
    )
    .catch(() => null);
  try {
    return await Promise.race([got, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** The document node PDF `asset` shows as, as the studio makes one
    (src/backend/docs.js readPdfAsset), with `read` (readPdf's, when it was
    just read) or what's read of it by `until`: { content, read }. Its text
    feeds prompts, kept as a long document's is past what a node holds;
    its size stays its file's. Without text (a scan, or not read in time)
    it shows the PDF all the same. */
async function pdfDoc(ctx, canvas, asset, { read = null, until }) {
  if (!read) {
    const body = await pdfBytes(ctx, asset, until);
    read = body ? await readPdf(body, { until }).catch(() => null) : null;
  }
  const about = { name: clip(asset.name || 'PDF', 120), mime: PDF_MIME };
  const text = read?.text || '';
  return {
    content: {
      type: 'doc',
      ...about,
      ...(text
        ? await docTextOf(ctx, canvas, null, text, about)
        : { text: '' }),
      size: asset.size_bytes || 0,
      pdfId: asset.id,
      ...(read?.pages ? { pages: read.pages } : {}),
    },
    read,
  };
}
/** What was read of a PDF (pdfDoc's `read`), in words. */
function pdfSaid(read) {
  if (!read)
    return 'its text wasn’t read in time, so it shows the PDF but adds nothing to prompts (add_document can add its text).';
  const pages = plural(read.pages, 'page');
  if (!read.text)
    return read.read < Math.min(read.pages, PDF_PAGES)
      ? `${pages}; its text wasn’t read in time, so it adds nothing to prompts (add_document can add its text).`
      : `${pages}, with no text to read (a scan, or pages saved as pictures), so it adds nothing to prompts.`;
  return read.read < read.pages
    ? `${pages}; the text of its first ${read.read.toLocaleString('en-US')} goes along when it’s connected into a node.`
    : `${pages}; its text goes along when it’s connected into a node.`;
}
/** add_file with a PDF: a document node showing it, as one dropped on the
    canvas is, wired into `a.into`. */
async function addPdf(ctx, canvas, asset, a, { read, until }) {
  const doc = await pdfDoc(ctx, canvas, asset, { read, until });
  const { g: all, lib } = await loadCanvas(ctx, canvas);
  lib.assets.set(asset.id, asset);
  const targets = (a.into || []).map((id) => nodeIn(all, id, lib));
  const { g, page, sheet } = landing(all, a.page, targets);
  const first = targets[0];
  // As tall as its first page shows, as the canvas places one.
  const w = G.NODE_W.doc;
  const h = doc.read?.ratio
    ? 90 + Math.min(420, (w - 20) * doc.read.ratio)
    : G.rectOf({ kind: 'doc', c: doc.content }).h;
  const [x, y] =
    a.x != null && a.y != null
      ? G.freeSpot(g, a.x, a.y, w, h)
      : first
        ? G.freeSpot(g, first.x - w - G.LINK_GAP, first.y, w, h)
        : G.freeSpot(g, ...G.belowAll(g), w, h);
  const id = crypto.randomUUID();
  const content = {
    ...doc.content,
    ...(a.name ? { name: clip(a.name, 120) } : {}),
    x,
    y,
    w,
    z: G.maxZ(g) + 1,
    via: ctx.client,
    ...noteOf(a),
    ...sheet,
  };
  const n = adopt(g, id, content);
  const links = targets.map((t) => linksInto(g, lib, [n], t));
  await addItems(ctx, canvas, [
    { id, content },
    ...links.flatMap((l) => l.items),
  ]);
  await noted(ctx, canvas, all, `Added PDF “${clip(content.name, 80)}”`, {
    tool: 'add_file',
  });
  return toolResult(
    [
      `Added PDF “${content.name}” as node ${id}${onWords(all, page)} (library file ${asset.id}): ${pdfSaid(doc.read)}`,
      ...links.flatMap((l) => l.skipped),
    ].join('\n'),
    {
      node_id: id,
      asset_id: asset.id,
      kind: 'pdf',
      pages: doc.read?.pages ?? null,
      size_bytes: asset.size_bytes ?? null,
    },
  );
}

/* ---------- files from the agent's computer ---------- */

const UPLOAD_FOR = 3600;
// What one request may carry: larger audio, video, models and PDFs go to
// storage directly (a direct address).
export const MAX_UPLOAD = 4 * 1024 * 1024;
const UPLOAD_FORMATS = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: SVG_MIME,
};
const NOT_TAKEN = `That file isn’t one Fil takes: ${TAKES}.`;

/** What an uploaded file's answer says about it (a PDF's `pages`, when
    they were counted). */
function uploaded(asset, media, grant, pages = null, motion = null) {
  return {
    asset_id: asset.id,
    name: asset.name,
    kind: isMotionAsset(asset) ? motionWord(asset) : asset.kind,
    ...(motion ? motion.facts : {}),
    ...(media
      ? {
          format: media.label,
          duration_seconds: media.duration
            ? Math.round(media.duration * 1000) / 1000
            : null,
          sample_rate: media.rate,
          channels: media.channels,
        }
      : asset.kind === '3d'
        ? { format: 'GLB' }
        : asset.kind === 'pdf'
          ? { format: 'PDF', ...(pages ? { pages } : {}) }
          : {}),
    size_bytes: asset.size_bytes,
    next: `add_file with canvas_id ${grant.c} and this asset_id puts it on the canvas${asset.kind === 'pdf' ? ', a document showing the PDF, its text read for prompts' : isMotionAsset(asset) ? `, a ${motionWord(asset).replace(' animation', '')} node that plays it` : ''}.`,
  };
}

/** A file sent to the address upload_file gave (PUT /mcp/upload/<address
    token>/<file name>, as curl -T sends it): an image sharp reads, or a
    sound, video, GLB model or PDF by its bytes, saved to the canvas's
    workspace library as add_file saves a link. POST <address>/<file
    name>?direct=1 instead gives a storage address for a larger one (not an
    image), and a finish address
    (its own token) that checks and saves what arrived there. The addresses
    work for an hour, while their key isn't revoked. */
export async function receiveUpload(request, admin) {
  const say = (status, data) =>
    Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
  const url = new URL(request.url);
  const [token, ...rest] = url.pathname.slice('/mcp/upload/'.length).split('/');
  const grant = unseal(token);
  if (
    !['upload', 'direct'].includes(grant?.t) ||
    !uuid(grant.u) ||
    !uuid(grant.w)
  )
    return say(401, {
      error:
        'This upload address has expired or isn’t right. upload_file gives a new one.',
    });
  if (request.method !== 'PUT' && request.method !== 'POST')
    return say(405, { error: 'Send the file with PUT, as curl -T does.' });
  const ctx = { admin, user: { id: grant.u }, origin: originOf(request) };
  if (grant.k) {
    const key = take(
      await admin
        .from('agent_keys')
        .select('id,revoked_at')
        .eq('id', grant.k)
        .maybeSingle(),
    );
    if (!key || key.revoked_at)
      return say(401, { error: 'This app was disconnected from Fil.' });
  }
  if (grant.d) return receiveDrive(request, ctx, grant, rest, say);
  if (grant.t === 'direct') return finishDirect(ctx, grant, say);
  let file = '';
  try {
    file = decodeURIComponent(rest.filter(Boolean).pop() || '');
  } catch {
    file = '';
  }
  file = file || url.searchParams.get('name') || '';
  // The library keeps the file's own name; its stored path, a safe one.
  const name = clip(file.replace(/[\u0000-\u001f\u007f]/g, '').trim(), 200);
  if (url.searchParams.has('direct'))
    return startDirect(
      ctx,
      grant,
      { file, name, origin: originOf(request) },
      say,
    );
  const direct = `${originOf(request)}${url.pathname.replace(/\/[^/]*$/, '/')}${encodeURIComponent(file || 'file')}?direct=1`;
  const big = {
    error: `Files sent here can be up to ${mb(MAX_UPLOAD)}. Audio, video, GLB models, PDFs and Lottie and Rive animations up to ${mb(VIDEO_MAX)} go straight to storage: curl -sS -X POST "${direct}" gives the address and the next steps.`,
  };
  if (Number(request.headers.get('content-length')) > MAX_UPLOAD)
    return say(413, big);
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length > MAX_UPLOAD) return say(413, big);
  if (!body.length) return say(400, { error: 'The file was empty.' });
  const media = sniffMedia(body);
  const model = media ? null : sniffGlb(body);
  const pdf = !media && !model && isPdfBytes(body);
  // A Lottie or Rive animation (motionFiles.js).
  let motion = null;
  if (!media && !model && !pdf)
    try {
      motion = await sniffMotion(body, file);
    } catch (e) {
      return say(415, { error: e.message });
    }
  let type = null;
  if (!media && !model && !pdf && !motion) {
    let format = null;
    try {
      format = (await sharp(body).metadata()).format;
    } catch {
      format = null;
    }
    type = UPLOAD_FORMATS[format];
    if (!type) return say(415, { error: NOT_TAKEN });
  }
  let asset,
    read = null;
  try {
    if (pdf)
      ({ asset, read } = await savePdf(ctx, grant.w, {
        body,
        file,
        name: name || undefined,
      }));
    else if (motion)
      asset = await saveMotion(ctx, grant.w, {
        body,
        motion,
        file,
        name: name || undefined,
      });
    else
      asset = media
        ? await saveMedia(ctx, grant.w, {
            body,
            media,
            file,
            name: name || undefined,
          })
        : model
          ? await saveModel(ctx, grant.w, {
              body,
              file,
              name: name || undefined,
            })
          : await saveImage(ctx, grant.w, {
              body,
              type,
              file,
              name: name || undefined,
            });
  } catch (e) {
    if (e instanceof ToolError) return say(415, { error: e.message });
    console.error('MCP upload failed', e);
    return say(500, { error: 'The file couldn’t be saved. Try again.' });
  }
  return say(201, uploaded(asset, media, grant, read?.pages, motion));
}

/** A storage address for one larger sound, video, GLB model or PDF, and
    the address that finishes it. */
async function startDirect(ctx, grant, { file, name, origin }, say) {
  const path = `${grant.w}/${crypto.randomUUID()}/${storedName(file, '')}`;
  // Stored with the type its name suggests, so it plays as that. A .glb is
  // labelled as the studio labels the models it keeps; a PDF goes as bytes,
  // as anything else does.
  const type = /\.glb$/i.test(file) ? GLB_MIME : mimeForName(file);
  const { data, error } = await ctx.admin.storage
    .from('library')
    .createSignedUploadUrl(path);
  if (error || !data?.signedUrl) {
    console.error('MCP direct upload failed', error);
    return say(500, { error: 'No upload address could be made. Try again.' });
  }
  const finish = `${origin}/mcp/upload/${seal(
    {
      t: 'direct',
      u: grant.u,
      w: grant.w,
      c: grant.c,
      k: grant.k,
      p: path,
      n: name || null,
    },
    UPLOAD_FOR,
  )}/`;
  return say(200, {
    upload_url: data.signedUrl,
    content_type: type,
    finish_url: finish,
    limits: {
      audio_bytes: AUDIO_MAX,
      video_bytes: VIDEO_MAX,
      model_bytes: MODEL_MAX,
      pdf_bytes: PDF_MAX,
    },
    next: `Send the file within the hour: curl -sS -T <file> -H "Content-Type: ${type}" "<upload_url>". Then curl -sS -X POST "<finish_url>" checks it and answers with its asset_id. Audio (WAV, MP3, M4A/AAC, OGG or FLAC), video (MP4, MOV or WebM), GLB models, PDFs, and Lottie (named .json or .lottie) and Rive (.riv) animations, each up to ${mb(VIDEO_MAX)}.`,
  });
}

/** Checks what arrived at a direct address and saves it to the library;
    anything that isn't a sound, video, GLB model or PDF it takes is
    removed. A PDF's pages are counted once it's on a canvas (add_file):
    reading it all here would take longer than a request has. */
async function finishDirect(ctx, grant, say) {
  if (typeof grant.p !== 'string' || !grant.p.startsWith(`${grant.w}/`))
    return say(401, { error: 'This finish address isn’t right.' });
  const done = take(
    await ctx.admin
      .from('assets')
      .select(ASSET_COLUMNS)
      .eq('storage_path', grant.p)
      .maybeSingle(),
  );
  if (done) {
    await withLengths(ctx.admin, [done]);
    return say(200, uploaded(done, null, grant));
  }
  const bucket = ctx.admin.storage.from('library');
  const drop = () => bucket.remove([grant.p]);
  // Read where it lies, in ranges: its start, and an MP4's index or an Ogg
  // stream's last page (sniffRange), never the whole of a large file.
  let stored, media;
  try {
    stored = await storedRanges(ctx.admin, grant.p);
    if (stored?.total) media = await sniffRange(stored.read, stored.total);
  } catch (e) {
    console.error('MCP direct upload unreadable', e?.message);
    return say(500, {
      error: 'The file couldn’t be read. Try finishing again.',
    });
  }
  if (!stored)
    return say(404, {
      error:
        'Nothing has arrived at the upload address yet. Send the file there with curl -T first, then finish.',
    });
  const size = stored.total;
  if (!size) {
    await drop();
    return say(400, { error: 'The file was empty.' });
  }
  const big = fileTooBig(grant.p.split('/').pop(), size);
  if (big) {
    await drop();
    return say(413, { error: big });
  }
  // Not a sound or a video: a model is known by its header and the start
  // of its JSON, read from the same place, and a PDF by its header.
  let model = null,
    pdf = false,
    motion = null;
  if (!media)
    try {
      const head = await stored.read(0, Math.min(size, HEAD) - 1);
      model = sniffGlb(head, { total: size });
      pdf = !model && isPdfBytes(head);
      // A Lottie or Rive animation, by its start and its name.
      motion =
        !model && !pdf
          ? sniffMotionHead(head, grant.n || grant.p.split('/').pop())
          : null;
    } catch {
      model = null;
    }
  if (!media && !model && !pdf && !motion) {
    await drop();
    return say(415, {
      error: `That file isn’t audio (WAV, MP3, M4A/AAC, OGG or FLAC), video (MP4, MOV or WebM), a GLB model, a PDF or a Lottie or Rive animation. Images go to the upload address itself, up to ${mb(MAX_UPLOAD)}.`,
    });
  }
  if (motion) {
    let asset;
    try {
      asset = await recordMotion(ctx, grant.w, {
        path: grant.p,
        size,
        motion,
        file: grant.n || grant.p.split('/').pop(),
        name: grant.n || undefined,
      });
    } catch (e) {
      console.error('MCP direct upload failed', e);
      return say(500, { error: 'The file couldn’t be saved. Try again.' });
    }
    return say(201, uploaded(asset, null, grant, null, motion));
  }
  if (pdf) {
    if (size > PDF_MAX) {
      await drop();
      return say(413, { error: `PDFs can be up to ${mb(PDF_MAX)}.` });
    }
    let asset;
    try {
      asset = await recordPdf(ctx, grant.w, {
        path: grant.p,
        size,
        file: grant.n || grant.p.split('/').pop(),
        name: grant.n || undefined,
      });
    } catch (e) {
      console.error('MCP direct upload failed', e);
      return say(500, { error: 'The file couldn’t be saved. Try again.' });
    }
    return say(201, uploaded(asset, null, grant));
  }
  if (model) {
    if (size > MODEL_MAX) {
      await drop();
      return say(413, { error: `GLB models can be up to ${mb(MODEL_MAX)}.` });
    }
    let asset;
    try {
      asset = await recordModel(ctx, grant.w, {
        path: grant.p,
        size,
        file: grant.n || grant.p.split('/').pop(),
        name: grant.n || undefined,
      });
    } catch (e) {
      console.error('MCP direct upload failed', e);
      return say(500, { error: 'The file couldn’t be saved. Try again.' });
    }
    return say(201, uploaded(asset, null, grant));
  }
  if (size > mediaMax(media.kind)) {
    await drop();
    return say(413, {
      error: `${media.kind === 'video' ? 'Videos' : 'Audio files'} can be up to ${mb(mediaMax(media.kind))}.`,
    });
  }
  let asset;
  try {
    asset = await recordMedia(ctx, grant.w, {
      path: grant.p,
      size,
      media,
      file: grant.n || grant.p.split('/').pop(),
      name: grant.n || undefined,
    });
  } catch (e) {
    console.error('MCP direct upload failed', e);
    return say(500, { error: 'The file couldn’t be saved. Try again.' });
  }
  return say(201, uploaded(asset, media, grant));
}

/* ---------- Drives (src/backend/drive.js) ---------- */

/** upload_file with `drive`: the Drive it names on `canvas` (a Drive
    node's id, or a name for a new one, made now), and an address that
    puts any file into it. */
async function uploadToDrive(ctx, canvas, a) {
  let drive;
  const ref = String(a.drive).trim();
  if (uuid(ref)) {
    const row = take(
      await ctx.admin
        .from('canvas_items')
        .select('id,content,deleted')
        .eq('id', ref)
        .eq('canvas_id', canvas.id)
        .maybeSingle(),
    );
    if (!row || row.deleted || !isDrive(row.content))
      throw new ToolError(
        'That isn’t a Drive on this canvas. Give a Drive node’s id (get_canvas lists them), or a name to make a new Drive.',
      );
    drive = { id: row.id, content: row.content, made: false };
  } else {
    const { g } = await loadCanvas(ctx, canvas);
    const on = landing(g, a.page);
    const [x, y] =
      a.x != null && a.y != null
        ? G.freeSpot(on.g, a.x, a.y, DRIVE_W, G.EST_H.drive)
        : G.freeSpot(on.g, ...G.belowAll(on.g), DRIVE_W, G.EST_H.drive);
    const id = crypto.randomUUID();
    const content = {
      type: 'drive',
      name: clip(ref, 60) || 'Drive',
      files: [],
      x,
      y,
      w: DRIVE_W,
      z: G.maxZ(g) + 1,
      via: ctx.client,
      ...noteOf(a),
      ...on.sheet,
    };
    await addItems(ctx, canvas, [{ id, content }]);
    await noted(ctx, canvas, g, `Added Drive “${content.name}”`, {
      tool: 'upload_file',
    });
    drive = { id, content, made: true };
  }
  const address = `${ctx.origin}/mcp/upload/${seal({ t: 'upload', u: ctx.user.id, w: canvas.workspace_id, c: canvas.id, k: ctx.key?.id || null, d: drive.id }, UPLOAD_FOR)}/`;
  const name = drive.content.name || 'Drive';
  return toolResult(
    [
      drive.made
        ? `Made Drive “${name}” [${drive.id}] on the canvas.`
        : `Drive “${name}” [${drive.id}].`,
      `Send each file to this address within the hour, as many as you like (curl adds the file’s name to the address):`,
      `curl -sS -T <file> "${address}"`,
      `Any file goes in: a ZIP, a PDF, an HTML page, fonts, anything, kept as it is. A path after the address keeps folders: curl -sS -T kit/assets/logo.png "${address}kit/assets/logo.png". A name already in the Drive gets a number.`,
      `Each answers with JSON holding its asset_id and url: its own download link, on this computer.`,
      `Files up to ${mb(MAX_UPLOAD)} go to this address; larger ones go straight to storage, in three steps:`,
      `curl -sS -X POST "${address}<path in the Drive>?direct=1"   (answers with upload_url, content_type and finish_url)`,
      `curl -sS -T <file> -H "Content-Type: ${DRIVE_MIME}" "<upload_url>"`,
      `curl -sS -X POST "<finish_url>"   (answers with its asset_id and url)`,
    ].join('\n'),
    {
      upload_url: address,
      canvas_id: canvas.id,
      drive_id: drive.id,
      limits: { direct_above_bytes: MAX_UPLOAD },
    },
  );
}

/** The path in Drive `grant.d` a file sent to `rest` (the address's parts
    after its token) goes to. */
function drivePathOf(rest, url) {
  let path = '';
  try {
    path = rest.map((x) => decodeURIComponent(x)).join('/');
  } catch {
    path = '';
  }
  return cleanPath(path || url.searchParams.get('name') || '') || 'file';
}

/** A file sent to a Drive's address (upload_file with drive): stored as
    its bytes, a library file of kind 'file', and listed in the Drive; or,
    with ?direct=1, a storage address for a larger one and the address that
    finishes it (finishDrive). */
async function receiveDrive(request, ctx, grant, rest, say) {
  const url = new URL(request.url);
  if (grant.t === 'direct') return finishDrive(ctx, grant, say);
  const path = drivePathOf(rest, url);
  const name = clip(driveName(path), 200) || 'file';
  if (url.searchParams.has('direct')) {
    const at = `${grant.w}/${crypto.randomUUID()}/${storedName(name, '')}`;
    const { data, error } = await ctx.admin.storage
      .from('library')
      .createSignedUploadUrl(at);
    if (error || !data?.signedUrl) {
      console.error('MCP direct Drive upload failed', error);
      return say(500, { error: 'No upload address could be made. Try again.' });
    }
    const finish = `${originOf(request)}/mcp/upload/${seal({ t: 'direct', u: grant.u, w: grant.w, c: grant.c, k: grant.k, d: grant.d, p: at, n: path }, UPLOAD_FOR)}/`;
    return say(200, {
      upload_url: data.signedUrl,
      content_type: DRIVE_MIME,
      finish_url: finish,
      next: `Send the file within the hour: curl -sS -T <file> -H "Content-Type: ${DRIVE_MIME}" "<upload_url>". Then curl -sS -X POST "<finish_url>" puts it in the Drive and answers with its asset_id and url.`,
    });
  }
  const tooBig = {
    error: `Files sent here can be up to ${mb(MAX_UPLOAD)}. Larger ones go straight to storage: curl -sS -X POST "${originOf(request)}${url.pathname}?direct=1" gives the address and the next steps.`,
  };
  if (Number(request.headers.get('content-length')) > MAX_UPLOAD)
    return say(413, tooBig);
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length > MAX_UPLOAD) return say(413, tooBig);
  if (!body.length) return say(400, { error: 'The file was empty.' });
  const big = fileTooBig(name, body.length);
  if (big) return say(413, { error: big });
  const at = `${grant.w}/${crypto.randomUUID()}/${storedName(name, '')}`;
  const stored = await ctx.admin.storage
    .from('library')
    .upload(at, body, { contentType: DRIVE_MIME });
  if (stored.error) {
    console.error('MCP Drive upload failed', stored.error);
    return say(500, { error: 'The file couldn’t be saved. Try again.' });
  }
  return intoDrive(ctx, grant, { at, path, size: body.length }, say);
}

/** Checks what arrived at a Drive's direct address and puts it in. */
async function finishDrive(ctx, grant, say) {
  if (typeof grant.p !== 'string' || !grant.p.startsWith(`${grant.w}/`))
    return say(401, { error: 'This finish address isn’t right.' });
  const done = take(
    await ctx.admin
      .from('assets')
      .select(ASSET_COLUMNS)
      .eq('storage_path', grant.p)
      .maybeSingle(),
  );
  if (done) return say(200, driveAnswer(ctx, done, grant.n || done.name));
  const drop = () => ctx.admin.storage.from('library').remove([grant.p]);
  let stored;
  try {
    stored = await storedRanges(ctx.admin, grant.p, { first: 1 });
  } catch (e) {
    console.error('MCP direct Drive upload unreadable', e?.message);
    return say(500, {
      error: 'The file couldn’t be read. Try finishing again.',
    });
  }
  if (!stored)
    return say(404, {
      error:
        'Nothing has arrived at the upload address yet. Send the file there with curl -T first, then finish.',
    });
  if (!stored.total) {
    await drop();
    return say(400, { error: 'The file was empty.' });
  }
  const path = cleanPath(grant.n || '') || 'file';
  const big = fileTooBig(driveName(path), stored.total);
  if (big) {
    await drop();
    return say(413, { error: big });
  }
  return intoDrive(ctx, grant, { at: grant.p, path, size: stored.total }, say);
}

/** What a file put in a Drive answers. */
const driveAnswer = (ctx, asset, path) => ({
  asset_id: asset.id,
  name: asset.name,
  path,
  size_bytes: asset.size_bytes,
  url: driveUrl(ctx, { id: asset.id, name: driveName(path) }),
  next: 'The url downloads it on this computer while Fil is running, for a day. get_canvas gives a new one.',
});

/** File stored at `at` (`size` bytes) recorded as a library file of kind
    'file' and listed in Drive `grant.d` at `path` (a free one). Its file
    goes if it can't be. */
async function intoDrive(ctx, grant, { at, path, size }, say) {
  const drop = () => ctx.admin.storage.from('library').remove([at]);
  const canvas = { id: grant.c, workspace_id: grant.w };
  let asset;
  try {
    asset = take(
      await insertAsset(
        ctx.admin,
        {
          workspace_id: grant.w,
          project_id: null,
          name: clip(driveName(path), 200) || 'file',
          kind: 'file',
          storage_path: at,
          mime_type: driveType({ name: path }),
          size_bytes: size,
          created_by: ctx.user.id,
        },
        { select: ASSET_COLUMNS },
      ),
    );
  } catch (e) {
    await drop();
    console.error('MCP Drive file failed', e);
    return say(500, { error: 'The file couldn’t be saved. Try again.' });
  }
  let at2 = path;
  try {
    await patchItem(ctx, canvas, grant.d, (c) => {
      if (!isDrive(c))
        throw new ToolError('That Drive isn’t on the canvas any more.');
      const files = driveFiles(c);
      at2 = freePath(new Set(files.map((f) => f.path)), path);
      if (!roomFor(files, [at2]))
        throw new ToolError(
          `“${c.name || 'Drive'}” is full. Zip the files, or make another Drive (upload_file with a new drive name).`,
        );
      return { ...c, files: [...files, { id: asset.id, path: at2, size }] };
    });
  } catch (e) {
    await ctx.admin.from('assets').delete().eq('id', asset.id);
    await drop();
    if (e instanceof ToolError) return say(409, { error: e.message });
    console.error('MCP Drive listing failed', e);
    return say(500, {
      error: 'The file couldn’t be put in the Drive. Try again.',
    });
  }
  return say(201, driveAnswer(ctx, asset, at2));
}

/* Shared with a site's data kept in step with where it comes from
   (server/dataSync.js), which saves its new versions the way these do. */
export { saveFile, keepInStep, fileProblem };
