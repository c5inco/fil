import { MOST_PAST_EDITS } from './imageTools.js';
import {
  Suspense,
  use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useFresh } from './useFresh.js';
import { matteSource } from './video/matteCloud.js';
import { useTimelineEnabled } from './video/timelineEnabled.js';
import { setPrompterApi } from './video/prompterHost.js';
import {
  supabase as db,
  unwrap,
  api,
  signPaths,
  signLink,
  uploadWithProgress,
  uploadLarge,
} from './supabase.js';
import { readAssets, heldFromKept } from './assetChanges.js';
import { readRows, heldAfter } from './rowChanges.js';
import { hereZone } from '../data/zones.js';
import { hidden } from './whileShown.js';
import { searchCanvasNodes } from './commandSearch.js';
import { fewerLayers } from './design/commands.js';
import { bytes, FILE_MAX, fileTooBig } from '../data/fileSizes.js';
import { LINK_TTL, fresh, savedLinks, keepLinks } from './linkCache.js';
import {
  readKept,
  kept as keptRecord,
  keepWorkspace,
  keepSpaces,
  keptAnswer,
  keepAnswer,
} from './workspaceCache.js';
import { useAuth } from './authContext.js';
import {
  UIProvider,
  useUI,
  useLook,
  useThemePicker,
  Icon,
  KICON,
  KLABEL,
  Modal,
  Guarded,
  Avatar,
  peerColor,
  boardStyle,
  lazyPart,
} from './ui.jsx';
import Settings from './Settings.jsx';
import { sectionOf } from './settingsSections.js';
import { loadMyProfile, useMyProfile } from './myProfile.js';
import { followEdges } from './edgeLight.js';
import { copiedContent } from './canvasClipboard.js';
import {
  Media,
  modelName,
  mb,
  setViewSigner,
  setThumbSaver,
  useImageTools,
  keepPreview,
  jobOf,
  jobLabel,
  outputIndex,
  ACTIVE,
} from './media.jsx';
import { failureWords } from '../../server/runFailures.js';
import FileDetails from './FileDetails.jsx';
import { FullView, editSetup, preloadEditors } from './ImageEditor.jsx';
import { feedOf, stillOf } from './makeFrom.js';
import {
  MODEL_THUMB,
  MODEL_VIEW,
  PAGE_THUMB,
  VIDEO_POSTER,
  VIDEO_SMALL,
  VIDEO_VIEW,
  wantsCopies,
  wantsView,
  BIG_MODEL,
  SVG_MIME,
  SVG_PNG,
  isSvgAsset,
  rasterPath,
  PDF_MIME,
  PDF_COVER,
  isPdfAsset,
  storagePaths,
} from '../../server/models.js';
import { CanvasOpening } from './emptyArt.jsx';
import { atOnce } from './atOnce.js';
import { usePageThumbs, isPageAsset } from './pageThumbs.js';
import { useVideoCopies, keepSource } from './videoCopies.js';
import CreatePane from './CreatePane.jsx';
import { DesignExit, useExit } from './design/FilMenu.jsx';
import LibraryPane from './LibraryPane.jsx';
import HomePane from './HomePane.jsx';
import { hideBrokenImages } from './brokenImages.js';
import {
  SNAP_BROKEN,
  byLastEdit,
  drawSnapshot,
  fingerprint,
  hasSnapshot,
  linkedSnaps,
  outdated,
  parseSnapshot,
  pickSnapshots,
  snapshotName,
} from './canvasThumb.js';
import {
  layout,
  outputsOf,
  Still,
  useCanvasFiles,
  canvasesOf,
} from './CanvasCards.jsx';
import AgentsPane from './AgentsPane.jsx';
import { MODES, themeById } from '../data/themes.js';
import ChatHome from './ChatHome.jsx';
import {
  canvasRoute,
  canvasHash,
  canvasUrl,
  isId,
  screenHash,
} from './canvasLinks.js';
import { setAddress, leaveFor, tabTitle } from './address.js';
import { isSvg, svgToPng, svgDataUrl, readSvg, SVG_MAX } from './svg.js';
import { keepablePhoto, photoOnServer } from './photoFile.js';
import { isPdf, pdfPages, readPdfAsset, cutWords } from './docs.js';
import {
  DOC_FILE_MIMES,
  docFields,
  fileVersions,
  isLongText,
} from './longDocs.js';
import { docUpload, keepDocText } from './docTexts.js';
import { audioMime, audioLength, AUDIO_ACCEPT } from './audioFiles.js';
import { IMPORT_MAX } from './videoLinks.js';
import { blobReader } from './resumableUpload.js';
import {
  DRIVE_MIME,
  DRIVE_PICTURE,
  baseName,
  drivePicture,
  driveType,
  opensFull,
} from './drive.js';
import { isLottieAsset } from './lottieFile.js';
import { isRiveAsset } from './riveFile.js';
import { downloadDrive } from './driveApi.js';
import { canDeleteCanvas, inTrash } from './canvasTrash.js';
import { canEraseNode, loadTrashedNodes, restoreNodes } from './nodeTrash.js';
import { nodeName } from './NodeTrash.jsx';
import { canvasesIn, usesOf } from './fileUses.js';
import { readEarly, seedEarly } from './canvasEarly.js';
import { readItems } from './canvasItems.js';
import { canEditRole } from './sharing.js';
import { olderVersions } from './nodeRuns.js';
import { loadWorkspaceFonts } from './workspaceFonts.js';
import { keyProvider } from '../data/providerKeys.js';
import { moneyRange } from '../data/money.js';
import FilMark from './FilMark.jsx';
import { queueCanvasAdd } from './libraryAdds.js';

// `studio` is Home, where the studio opens; #home is the public site.
const VIEWS = [
  'studio',
  'canvas',
  'chat',
  'image',
  'video',
  '3d',
  'code',
  'library',
  'agents',
];
// Each view's name and icon, as the sidebar has them.
const VIEW_NAMES = {
  studio: ['Home', 'home'],
  chat: ['Chat', 'comment'],
  image: ['Image', 'image'],
  video: ['Video', 'film'],
  '3d': ['3D', 'cube'],
  code: ['Code', 'terminal'],
  library: ['Library', 'grid'],
  agents: ['Agents', 'bot'],
};
const ALIAS = {
  app: 'canvas',
  create: 'image',
  'create-video': 'video',
  'create-3d': '3d',
};
const SWATCH = [
  'linear-gradient(135deg,var(--c1),var(--c2))',
  'linear-gradient(135deg,var(--c2),var(--c3))',
  'linear-gradient(135deg,var(--c3),var(--c1))',
  'linear-gradient(135deg,var(--c1),var(--c3))',
];
export const swatch = (id = '') =>
  SWATCH[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % 4];
// The sidebar's stand-in canvas rows while the workspace loads: their names'
// widths.
const SIDE_WAIT = ['64%', '48%', '56%'];
// The canvas (WorkspaceCanvas.jsx, with its nodes) loads when one first
// opens, or once the studio has shown; it also lays out a new canvas's
// first nodes.
const loadCanvas = () => import('./WorkspaceCanvas.jsx');
// A new canvas's items saved at once at most (createCanvas): all of the
// biggest template's, while a
// duplicate of a huge canvas doesn't send hundreds of requests together.
const SAVE_AT_ONCE = 104;
const Canvas = lazyPart(loadCanvas);
/** Workspace's refresh: `load` run one at a time. A call while one runs
    gets the next one, which starts when that ends. Made out here so it holds
    only these, not the render it was made in (useFresh.js). */
function oneAtATime(load, lastLoad, missed) {
  let running = null,
    next = null;
  const run = () => {
    lastLoad.current = Date.now();
    missed.current = false;
    return (running = load().finally(() => {
      running = null;
    }));
  };
  return () => {
    if (next) return next;
    if (!running) return run();
    return (next = running
      .catch(() => {})
      .then(() => {
        next = null;
        return run();
      }));
  };
}
/** The canvas pane, once it's `on`: opening while its code loads. */
function CanvasPane({ on, ...props }) {
  if (!on) return null;
  return (
    <Suspense
      fallback={
        <section
          className={'pane cvpane' + (props.active ? ' on' : '')}
          data-pane="canvas"
        >
          <div className="cv" />
          <CanvasOpening id={props.openingId} name={props.opening} />
        </section>
      }
    >
      <Canvas {...props} />
    </Suspense>
  );
}
const remember = {
  get: (k) => {
    try {
      return localStorage.getItem('facet.' + k) || '';
    } catch {
      return '';
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem('facet.' + k, v);
    } catch {
      /* ignore */
    }
  },
};

/** Files (asset rows) with their links: `links` holds the signed ones by
    storage path (files, thumbs, views, smalls; linkCache.js), `svgs` SVGs'
    markup. A large video's lighter copies (videoCopies.js): `small` for
    tiles, `view` for its full view, null while it has none. */
function withLinks(rows, { files, thumbs, views, smalls }, svgs) {
  return rows.map((x) => ({
    ...x,
    url: isSvgAsset(x)
      ? svgs.get(x.storage_path)
      : files.get(x.storage_path)?.url,
    thumb: thumbs.get(x.storage_path)?.url,
    // An SVG's PNG, for what works in pixels (the image editor's mask).
    ...(isSvgAsset(x)
      ? { png: files.get(x.storage_path + SVG_PNG)?.url || null }
      : {}),
    ...(x.kind === '3d'
      ? { view: views.get(x.storage_path)?.url || null }
      : {}),
    ...(wantsCopies(x)
      ? {
          small: smalls?.has(x.storage_path)
            ? smalls.get(x.storage_path).url || null
            : undefined,
          view:
            wantsView(x) && views.has(x.storage_path)
              ? views.get(x.storage_path).url || null
              : undefined,
        }
      : {}),
  }));
}
/** Whether every file in `rows` has a good link in `links` (an SVG its
    PNG's), so they can all show now. */
const allLinked = (rows, { files }, at = Date.now()) =>
  rows.every((x) =>
    fresh(
      files.get(isSvgAsset(x) ? x.storage_path + SVG_PNG : x.storage_path),
      at,
    ),
  );
// A canvas's snapshot link is used for this long after it was signed.
const SNAP_FRESH = 3000000;
// How long the full view rests on a Library file before its address follows.
const PAGE_STEP_WAIT = 300;
/** Workspace `data`'s kept snapshots (workspaceCache.js), if every one's
    link is still good, as listSnaps gives them; else null, and they're
    listed again. */
function keptSnaps(data, at = Date.now()) {
  const list = data?.snaps;
  if (!list || !list.every(([, x]) => x.url && at - x.at < SNAP_FRESH))
    return null;
  return new Map(list);
}
/** What the studio opens on (workspaceCache.js): the links kept, the
    workspaces, the one open last and its rows, `ready` when they can show
    at once (every file's link still good). */
function keptStart(userId) {
  const r = keptRecord(userId);
  const links = savedLinks(['files', 'thumbs', 'views', 'smalls'], userId);
  const id = remember.get('workspace');
  const spaces = r?.spaces?.workspaces?.some((w) => w.id === id)
    ? r.spaces
    : null;
  const data = (spaces && r.data?.[id]) || null;
  return {
    links,
    spaces,
    workspaceId: spaces ? id : '',
    data,
    ready: !!data?.assets && allLinked(data.assets, links),
  };
}

// Tile-sized images: 640 px wide covers two-column nodes and library tiles on
// high-density screens, as WebP where the browser accepts it.
const THUMB = { width: 640, resize: 'contain', quality: 70 };
// The full view and close zoom: at most 2500 px, never enlarged.
const VIEW = { width: 2500, height: 2500, resize: 'contain', quality: 85 };
setViewSigner((path, size) =>
  signLink(path, 600, {
    transform:
      size === 'full' ? VIEW : { width: size, resize: 'contain', quality: 80 },
  }),
);

export default function Workspace({ route }) {
  const { user } = useAuth();
  // What this browser kept of the studio (workspaceCache.js), read while
  // this code loaded (App.jsx), so the studio opens on it.
  use(readKept(user.id));
  // Hovered borders light where the pointer is (edgeLight.js).
  useEffect(() => followEdges(), []);
  return (
    <UIProvider>
      <Studio route={route} />
    </UIProvider>
  );
}

function Studio({ route }) {
  const { user } = useAuth();
  const { toast, openMenu } = useUI();
  const [, look] = useLook();
  // The theme picker, at the account button (or under the top middle).
  const themePicker = useThemePicker();
  const openTheme = (anchor) => {
    const me = document.querySelector('.side-foot .me');
    themePicker(anchor || (me?.getClientRects().length ? me : null));
  };
  const linkedCanvas = canvasRoute(route);
  // A library file full screen over the view it was opened in:
  // #library/<file> (Home opens them too).
  const fileRoute = /^(studio|library)\/([^/]+)$/.exec(route || '');
  const fileLink =
    fileRoute && isId(fileRoute[2]) ? fileRoute[2].toLowerCase() : null;
  // A Create view on one of its files: #image/<file> (video, 3d, code too).
  const pickRoute = /^(image|video|3d|code)\/([^/]+)$/.exec(route || '');
  const pickLink =
    pickRoute && isId(pickRoute[2]) ? pickRoute[2].toLowerCase() : null;
  const view =
    linkedCanvas.id || linkedCanvas.invalid
      ? 'canvas'
      : fileRoute
        ? fileRoute[1]
        : pickRoute
          ? pickRoute[1]
          : VIEWS.includes(ALIAS[route] || route)
            ? ALIAS[route] || route
            : 'studio';
  const medium = ['image', 'video', '3d', 'code'].includes(view) ? view : null;

  // What the studio opens on: the workspace as this browser last loaded
  // it, when every file's link is still good (workspaceCache.js); it's
  // refreshed behind. Otherwise it waits for the workspace to load.
  const [start] = useState(() => keptStart(user.id));
  const opening = start.ready ? start.data : null;
  const [workspaces, setWorkspaces] = useState(start.spaces?.workspaces || []),
    [workspaceId, setWorkspaceId] = useState(start.workspaceId),
    [members, setMembers] = useState(opening?.members || []);
  const [projects, setProjects] = useState(opening?.projects || []),
    [assets, setAssets] = useState(() =>
      opening ? withLinks(opening.assets, start.links, new Map()) : [],
    ),
    // Every canvas row, those in the Trash too (canvasTrash.js).
    [canvasRows, setCanvases] = useState(opening?.canvases || []),
    // The ticket (epoch) of the last load that listed them; 0 while only
    // the ones this browser kept show.
    [listed, setListed] = useState(0),
    [jobs, setJobs] = useState(opening?.jobs || []),
    // The runs that record the file they were made from, for which files
    // are older versions (olderVersions).
    [lineage, setLineage] = useState(opening?.lineage || []),
    [stars, setStars] = useState(opening?.stars || []),
    // Each canvas's newest snapshot (canvasThumb.js); null until listed.
    [snaps, setSnaps] = useState(() => keptSnaps(opening));
  // Canvases in the Trash are listed only there, newest first; every other
  // list, link and count has the rest.
  const canvases = useMemo(
      () => canvasRows.filter((c) => !inTrash(c)),
      [canvasRows],
    ),
    binned = useMemo(
      () =>
        canvasRows
          .filter(inTrash)
          .sort((a, b) => (a.deleted_at < b.deleted_at ? 1 : -1)),
      [canvasRows],
    ),
    // The sidebar and the command menu list them most recently edited first.
    recent = useMemo(() => byLastEdit(canvases, snaps), [canvases, snaps]);
  const [scope, setScope] = useState('all'),
    [project, setProject] = useState(''),
    [libKind, setLibKind] = useState('all'),
    [libSource, setLibSource] = useState('all'),
    [search, setSearch] = useState(''),
    [homeTab, setHomeTabState] = useState(() =>
      remember.get('home.tab') === 'projects' ? 'projects' : 'canvases',
    );
  const setHomeTab = (t) => {
    setHomeTabState(t);
    remember.set('home.tab', t);
  };
  const [modal, setModal] = useState(null),
    [selected, setSelected] = useState(null),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(!start.ready),
    [sideOpen, setSideOpen] = useState(false),
    [cmdk, setCmdk] = useState(false);
  // The section Settings opens on (Settings.jsx, settingsSections.js).
  const [settingsAt, setSettingsAt] = useState('general');
  const openSettings = (at = 'general') => {
    setSettingsAt(sectionOf(at));
    setModal('settings');
  };
  // The Design tab's Fil menu (FilMenu.jsx): the command menu and Help and
  // account, over the Design tab.
  const filMenu = useRef(null);
  useEffect(() => {
    const pick = (e) => filMenu.current?.(e.detail);
    window.addEventListener('fil:menu', pick);
    return () => window.removeEventListener('fil:menu', pick);
  }, []);
  // #settings, and #settings/keys, open Settings.
  useEffect(() => {
    const at = /^settings(?:\/([a-z]+))?$/.exec(route || '');
    if (at) openSettings(at[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);
  filMenu.current = (v) => {
    if (v === 'cmdk') setCmdk(true);
    if (v === 'settings') openSettings();
    if (v === 'theme') openTheme();
  };
  const [board, setBoardState] = useState('');
  // Undefined while they're asked for, null when they couldn't be read;
  // what they were last time (workspaceCache.js) until they're answered.
  const [capabilities, setCapabilities] = useState(() => {
    const kept = keptAnswer(user.id, 'capabilities', start.workspaceId);
    return kept;
  });
  // Deleting forever, once asked: { files } | { nodes } | { trash: true }.
  const [eraseAsk, setEraseAsk] = useState(null);
  const [quoteApproval, setQuoteApproval] = useState(null);
  const capsRequest = useRef(0);
  const [canvasActionsHost, setCanvasActionsHost] = useState(null);
  // What ⌘K can do on the open canvas (WorkspaceCanvas fills it).
  const canvasCommands = useRef(null);
  const approvalQueue = useRef(Promise.resolve());
  const activeApproval = useRef(null);
  const currentWorkspace = useRef(workspaceId);
  currentWorkspace.current = workspaceId;
  useEffect(
    () => () => {
      activeApproval.current?.(false);
    },
    [workspaceId],
  );

  // What each Create view's prompt has attached, by medium (makeFrom.js):
  // library files by id, or a still of one (`file`, a video's frame or a
  // model's picture) that's added to the library when its run starts.
  // `fresh` ones were just attached, for the view to fit itself to.
  const [attached, setAttached] = useState({});
  useEffect(() => setAttached({}), [workspaceId]);

  const [canvasLink, setCanvasLink] = useState(null);
  const [linkAttempt, retryCanvasLink] = useState(0);
  // The canvas pane mounts, with the canvas last open (board), the first
  // time a canvas shows, or once the studio has shown and is idle, and
  // stays; the full view's editors and the video editor load then too, so
  // they open at once.
  const [canvasOn, setCanvasOn] = useState(false);
  if (!canvasOn && view === 'canvas') setCanvasOn(true);
  useEffect(() => {
    const t = setTimeout(() => {
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 0));
      idle(() =>
        loadCanvas()
          .then((canvas) => {
            setCanvasOn(true);
            return Promise.all([preloadEditors(), canvas.loadVideoEditor()]);
          })
          .catch(() => {}),
      );
    }, 4000);
    return () => clearTimeout(t);
  }, []);
  // Signed links this browser kept (linkCache.js).
  const kept = start.links;
  const upload = useRef(),
    uploadDone = useRef(null),
    epoch = useRef(0),
    signedUrls = useRef(kept.files),
    snapFiles = useRef({ newest: new Map(), older: [] }),
    // Snapshots' links by path: { url, at }, the kept ones to start.
    snapUrls = useRef(
      new Map(
        (opening?.snaps || []).map(([, x]) => [
          `${start.workspaceId}/canvases/${x.name}`,
          { url: x.url, at: x.at },
        ]),
      ),
    ),
    // How many times each snapshot's picture wouldn't load, by file name.
    snapFails = useRef(new Map()),
    snapsWaiting = useRef(0),
    // Whether the snapshots waiting saved any new file (saveSnapshot).
    snapsSaved = useRef(false),
    snapQueue = useRef(Promise.resolve()),
    snapTried = useRef(new Set()),
    thumbUrls = useRef(kept.thumbs),
    viewUrls = useRef(kept.views),
    smallUrls = useRef(kept.smalls),
    // SVGs' markup as links to show them by, fetched once: the files never
    // change.
    svgShown = useRef(new Map());

  const workspace = workspaces.find((w) => w.id === workspaceId) || undefined;
  const membership = members.find((m) => m.user_id === user.id);
  const memberRole = membership?.role || null;
  // Changing the workspace itself: its library, projects and canvases.
  const memberEditable = canEditRole(memberRole);
  const openCanvasId = view === 'canvas' ? linkedCanvas.id || board : '';
  const editable = memberEditable;
  // Settings on one of its sections, from somewhere that can't reach this:
  // “Add it in Settings › API keys” (filKeys.js).
  useEffect(() => {
    const on = (e) => openSettings(e.detail || 'general');
    window.addEventListener('fil:settings', on);
    return () => window.removeEventListener('fil:settings', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Your name and photo (Settings › General).
  const { profile: myProfile } = useMyProfile();
  useEffect(() => {
    loadMyProfile().catch(() => {});
  }, []);
  // As they were last time (workspaceCache.js) while it loads, so they
  // don't change a moment after the studio opens.
  const [keptMe] = useState(() => keptAnswer(user.id, 'profile', 'me'));
  useEffect(() => {
    if (myProfile)
      keepAnswer(user.id, 'profile', 'me', {
        name: myProfile.name || null,
        photo: myProfile.photo || null,
      });
  }, [myProfile, user.id]);
  const displayName = (myProfile || keptMe)?.name || 'You';
  const myAvatar = (myProfile || keptMe)?.photo || null;
  // Everything here was made by the one person whose Fil this is, or by an
  // agent working for them.
  const nameOf = useFresh((id) => (id ? 'You' : 'Someone'), []);
  // What went wrong, said once. A missing key says which, with Settings a
  // click away (filKeys.js).
  const fail = useFresh(
    (e) => {
      const msg = e?.message || String(e);
      toast(msg, {
        bad: true,
        ...(e?.provider
          ? { action: { label: 'Add key', run: () => openSettings('keys') } }
          : {}),
      });
    },
    [toast],
  );
  async function task(fn) {
    setBusy(true);
    try {
      return await fn();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  /* ---------- data ---------- */
  const openId = useRef('');
  useEffect(() => {
    openId.current = workspaceId;
  }, [workspaceId]);
  useEffect(() => hideBrokenImages(), []);
  // Its own fonts, for the library's full views (a canvas loads its own).
  useEffect(
    () => void (workspaceId && loadWorkspaceFonts(workspaceId)),
    [workspaceId],
  );
  const loadWorkspaces = useFresh(
    async (preferred) => {
      const [all, mine] = await Promise.all([
        db.from('workspaces').select('*').order('created_at'),
        db
          .from('memberships')
          .select('workspace_id,role')
          .eq('user_id', user.id),
      ]);
      const rows = unwrap(mine);
      const roleIn = Object.fromEntries(
        rows.map((m) => [m.workspace_id, m.role]),
      );
      const data = unwrap(all).filter((w) => roleIn[w.id]);
      keepSpaces(user.id, { workspaces: data, roles: roleIn });
      setWorkspaces(data);
      if (!data.length) setLoading(false);
      setWorkspaceId((current) => {
        const stored = remember.get('workspace');
        const pick = [preferred, current, stored].find((id) =>
          data.some((x) => x.id === id),
        );
        return pick || data[0]?.id || '';
      });
    },
    [toast, user.id],
  );
  // The snapshot folder as last listed, which refreshes reuse for a minute.
  const snapListing = useRef(null);
  /** Each canvas's newest snapshot (canvasThumb.js), signed for an hour so
      browsers keep the image between refreshes. A listing that fails leaves
      every card on its live miniature. Listed by canvas_snapshots, which reads
      the folder by its name index. `fresh` lists it again even if a refresh
      listed it within the minute. */
  const listSnaps = useFresh(
    async ({ fresh = true } = {}) => {
      const folder = `${workspaceId}/canvases/`;
      const kept = snapListing.current;
      let data =
        !fresh &&
        kept?.workspaceId === workspaceId &&
        Date.now() - kept.at < 60000
          ? kept.data
          : null;
      if (!data) {
        const at = Date.now();
        const listed = await db
          .rpc('canvas_snapshots', { w: workspaceId })
          .then(
            (r) => r,
            (error) => ({ error }),
          );
        data = listed.error ? null : listed.data || [];
        if (data) snapListing.current = { workspaceId, at, data };
      }
      const shots = pickSnapshots(data || []);
      snapFiles.current = { workspaceId, ...shots };
      const cache = snapUrls.current,
        at = Date.now();
      const stale = [...shots.newest.values()]
        .map((x) => folder + x.name)
        .filter((path) => !(at - (cache.get(path)?.at || 0) < 3000000));
      if (stale.length)
        (await signPaths(stale, 3600).catch(() => [])).forEach(
          (x, i) =>
            x.signedUrl && cache.set(stale[i], { url: x.signedUrl, at }),
        );
      return linkedSnaps(
        shots.newest,
        (name) => cache.get(folder + name),
        snapFails.current,
      );
    },
    [workspaceId],
  );
  // A card's snapshot wouldn't load (Snap): its link goes, and the folder is
  // listed again for what replaced the file or a new link to it, once for all
  // the cards that said so together.
  useEffect(() => {
    let wait;
    const broken = (e) => {
      const fails = snapFails.current;
      fails.set(e.detail, (fails.get(e.detail) || 0) + 1);
      snapUrls.current.delete(`${workspaceId}/canvases/${e.detail}`);
      clearTimeout(wait);
      wait = setTimeout(async () => {
        const shots = await listSnaps();
        if (openId.current !== workspaceId) return;
        setSnaps(shots);
        keepWorkspace(user.id, workspaceId, { snaps: [...shots] });
      }, 100);
    };
    window.addEventListener(SNAP_BROKEN, broken);
    return () => {
      clearTimeout(wait);
      window.removeEventListener(SNAP_BROKEN, broken);
    };
  }, [workspaceId, listSnaps, user.id]);
  // How many pages of files the workspace's last load took (allRows), so
  // the next asks for them all at once.
  const filePages = useRef({});
  // The files as last read for the workspace open, and when they were last
  // all read: the next refresh asks only for what changed (assetChanges.js).
  const filesHeld = useRef(null);
  // Its canvases and version links likewise (rowChanges.js).
  const rowsHeld = useRef(null);
  // SVGs whose markup is on its way (showSvgs).
  const svgWaiting = useRef(new Set());
  /** An SVG shows as itself, from its markup (src/backend/svg.js), fetched
      once a tab: the files never change. Tiles show its PNG, so the markup
      comes after the pictures on screen, a few at a time, and nothing
      waits for it. */
  const showSvgs = useFresh((list) => {
    const shown = svgShown.current,
      waiting = svgWaiting.current,
      cache = signedUrls.current;
    const todo = list.filter(
      (x) =>
        isSvgAsset(x) &&
        !shown.has(x.storage_path) &&
        !waiting.has(x.storage_path) &&
        cache.get(x.storage_path)?.url,
    );
    if (!todo.length) return;
    for (const x of todo) waiting.add(x.storage_path);
    const fetchOne = async (x) => {
      try {
        // Read only while it's a small SVG: a row can call a video one.
        const markup = await readSvg(cache.get(x.storage_path).url);
        if (markup) shown.set(x.storage_path, svgDataUrl(markup));
      } catch {
        // Its PNG shows until the next refresh.
      } finally {
        waiting.delete(x.storage_path);
      }
    };
    const queue = [...todo];
    const worker = async () => {
      for (let x; (x = queue.shift()); ) await fetchOne(x);
    };
    const arrived = (x) => isSvgAsset(x) && !x.url && shown.has(x.storage_path);
    new Promise((go) => setTimeout(go, 1500))
      .then(() => Promise.all([worker(), worker(), worker(), worker()]))
      .then(() =>
        setAssets((all) =>
          all.some(arrived)
            ? all.map((x) =>
                arrived(x) ? { ...x, url: shown.get(x.storage_path) } : x,
              )
            : all,
        ),
      );
  }, []);
  // The links the studio holds, by storage path (linkCache.js).
  const linkMaps = () => ({
    files: signedUrls.current,
    thumbs: thumbUrls.current,
    views: viewUrls.current,
    smalls: smallUrls.current,
  });
  // The workspace whose rows were last shown from a load, not kept ones.
  const published = useRef('');
  // Signing on its way (signFor): the next waits for it, so the same files
  // aren't signed twice.
  const signing = useRef(Promise.resolve());
  /** Signs every link files `a` need that the studio doesn't hold yet, or
      holds near their expiry, and keeps them (linkCache.js). */
  const signFor = useFresh(
    (a) =>
      (signing.current = signing.current
        .catch(() => {})
        .then(async () => {
          // Signed links are reused until they near expiry, so media keeps its
          // links and doesn't reload every refresh.
          const cache = signedUrls.current,
            at = Date.now();
          const stale = a
            .flatMap((x) =>
              isSvgAsset(x)
                ? [x.storage_path, x.storage_path + SVG_PNG]
                : [x.storage_path],
            )
            .filter((path) => !fresh(cache.get(path), at));
          // Images also get a small version, so tiles load a few hundred KB
          // instead of multi-megabyte originals. Each needs its own link; a
          // failure falls back to the original.
          const thumbs = thumbUrls.current,
            views3d = viewUrls.current,
            smalls = smallUrls.current;
          // An SVG's comes from its PNG.
          const staleThumbs = a.filter(
            (x) => x.kind === 'image' && !fresh(thumbs.get(x.storage_path), at),
          );
          // 3D models: the transparent PNG beside the file, which large models show
          // in tiles, and the lighter version a large model is shown as. Pages:
          // their picture, and videos their poster (pageThumbs.js). PDFs: their
          // cover. A Drive's files: their picture. One without one yet signs
          // to nothing.
          const models = a
            .filter((x) => x.kind === '3d')
            .map((x) => x.storage_path);
          const pagePaths = a.filter(isPageAsset).map((x) => x.storage_path);
          const pdfs = a.filter(isPdfAsset).map((x) => x.storage_path);
          const videos = a
            .filter((x) => x.kind === 'video')
            .map((x) => x.storage_path);
          // A Lottie's or Rive file's too: four moments of it (motionSheet.js).
          const driven = a
            .filter(
              (x) => drivePicture(x) || isLottieAsset(x) || isRiveAsset(x),
            )
            .map((x) => x.storage_path);
          // Large videos: their lighter copies (videoCopies.js), the small
          // one for tiles and, for a heavy file, the one its full view plays.
          const copied = a.filter(wantsCopies).map((x) => x.storage_path);
          const viewed = a.filter(wantsView).map((x) => x.storage_path);
          const staleModels = [
            [thumbs, MODEL_THUMB, models],
            [views3d, MODEL_VIEW, models],
            [thumbs, PAGE_THUMB, pagePaths],
            [thumbs, PDF_COVER, pdfs],
            [thumbs, VIDEO_POSTER, videos],
            [thumbs, DRIVE_PICTURE, driven],
            [smalls, VIDEO_SMALL, copied],
            [views3d, VIDEO_VIEW, viewed],
          ].map(([links, suffix, list]) => {
            const paths = list.filter((path) => !fresh(links.get(path), at));
            return { links, suffix, paths };
          });
          // Every kind of link at once: each is its own request (one per 1000
          // files), all on their way together.
          await Promise.all([
            // A failure leaves files without links until the next refresh, rather
            // than the whole workspace empty.
            stale.length &&
              signPaths(stale, LINK_TTL).then(
                (signed) =>
                  signed.forEach(
                    (x, i) =>
                      x.signedUrl &&
                      cache.set(stale[i], { url: x.signedUrl, at }),
                  ),
                () => {},
              ),
            // Thumbnails in one request. One that fails is tried again a few
            // minutes on, not every refresh.
            staleThumbs.length &&
              signPaths(
                staleThumbs.map((x) => rasterPath(x)),
                LINK_TTL,
                { transform: THUMB },
              ).then(
                (made) =>
                  made.forEach((r, i) =>
                    thumbs.set(staleThumbs[i].storage_path, {
                      url: r?.signedUrl || null,
                      at,
                    }),
                  ),
                () => {},
              ),
            ...staleModels.map(async ({ links, suffix, paths }) => {
              if (!paths.length) return;
              try {
                const r = await signPaths(
                  paths.map((path) => path + suffix),
                  LINK_TTL,
                );
                r.forEach((x, i) =>
                  links.set(paths[i], { url: x.signedUrl || null, at }),
                );
              } catch {
                // Tiles show the placeholder until the next refresh.
              }
            }),
          ]);
          if (
            stale.length ||
            staleThumbs.length ||
            staleModels.some((x) => x.paths.length)
          )
            keepLinks(
              { files: cache, thumbs, views: views3d, smalls },
              user.id,
            );
        })),
    [user.id],
  );
  const load = useFresh(async () => {
    if (!workspaceId) return;
    const ticket = ++epoch.current;
    // Without them (a failed read), every version is listed. A page that has
    // just opened reads from the files this browser kept, so its first read
    // asks only for what changed since (assetChanges.js).
    const kept =
      filesHeld.current?.workspaceId === workspaceId
        ? null
        : keptRecord(user.id)?.data?.[workspaceId];
    const start = heldFromKept(kept);
    // Its canvases and version links too, from the same moment
    // (rowChanges.js).
    const rows =
      rowsHeld.current?.workspaceId === workspaceId
        ? rowsHeld.current
        : {
            workspaceId,
            canvases:
              start && kept.canvases?.length
                ? { rows: kept.canvases, at: start.wholeAt }
                : null,
            links:
              start && kept.lineage?.length
                ? { rows: kept.lineage, at: start.wholeAt }
                : null,
          };
    const linksRead = readRows(db, {
      table: 'generation_jobs',
      select: 'id,source_asset,provider_request_id,updated_at',
      where: (q) =>
        q.eq('workspace_id', workspaceId).not('source_asset', 'is', null),
      order: [['id']],
      held: rows.links,
    }).catch((error) => ({ data: null, error }));
    const versionLinks = linksRead.then((r) => r.data || []);
    // The canvases' snapshots, listed meanwhile: only Home's cards show
    // them, so the rest doesn't wait for them.
    const snapshots = listSnaps({ fresh: false });
    const pages =
      filePages.current[workspaceId] ||
      Number(remember.get('pages.' + workspaceId)) ||
      1;
    const held =
      start ||
      (filesHeld.current?.workspaceId === workspaceId
        ? filesHeld.current
        : null);
    const results = await Promise.all([
      db
        .from('projects')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at'),
      // Only the files changed since the last load, when there was one
      // (assetChanges.js).
      readAssets(db, workspaceId, { held, pages }),
      db
        .from('memberships')
        // The whole profile: its photo too (Profile settings), once that's
        // set up.
        .select('*,profiles(*)')
        .eq('workspace_id', workspaceId),
      // Only the canvases changed since, likewise (rowChanges.js).
      readRows(db, {
        table: 'canvases',
        where: (q) => q.eq('workspace_id', workspaceId),
        order: [['created_at']],
        held: rows.canvases,
      }),
      db
        .from('generation_jobs')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false })
        .limit(30),
      db.from('favorites').select('asset_id'),
    ]);
    const [p, a, m, c, j, f] = results.map(unwrap);
    filesHeld.current = {
      workspaceId,
      rows: a,
      at: results[1].whole ? Date.now() : start ? start.wholeAt : held.at,
    };
    const took = Math.max(1, Math.ceil((a.length + 1) / 1000));
    if (took !== pages) remember.set('pages.' + workspaceId, String(took));
    filePages.current[workspaceId] = took;
    await signFor(a);
    const l = await versionLinks;
    if (filesHeld.current.workspaceId === workspaceId)
      rowsHeld.current = {
        workspaceId,
        canvases: heldAfter(results[3], rows.canvases),
        links: heldAfter(await linksRead, rows.links),
      };
    if (ticket !== epoch.current) return;
    const starred = f.map((x) => x.asset_id);
    setProjects(p);
    setAssets(withLinks(a, linkMaps(), svgShown.current));
    setMembers(m);
    setCanvases(c);
    setListed(ticket);
    setJobs(j);
    setLineage(l);
    setStars(starred);
    setLoading(false);
    published.current = workspaceId;
    // This browser opens on these next time (workspaceCache.js).
    keepWorkspace(user.id, workspaceId, {
      projects: p,
      assets: a,
      assetsAt: filesHeld.current.at,
      members: m,
      canvases: c,
      jobs: j,
      lineage: l,
      stars: starred,
    });
    showSvgs(a);
    const shots = await snapshots;
    if (ticket !== epoch.current) return;
    setSnaps(shots);
    keepWorkspace(user.id, workspaceId, { snaps: [...shots] });
  }, [workspaceId, listSnaps, showSvgs, signFor, user.id]);
  // When the last refresh started, and whether a change came while this
  // tab wasn't showing (it catches up when it shows again).
  const lastLoad = useRef(0);
  const missed = useRef(false);
  // One refresh at a time. Live updates, timers, focus and saves all ask for
  // them, often together; a call while one runs gets the next one, which starts
  // when that ends, so it still sees what the caller just changed.
  const refresh = useMemo(() => oneAtATime(load, lastLoad, missed), [load]);
  // Which models have a key, and what each costs: asked for when the studio
  // opens, when a key is added or removed (Settings, filKeys.js), and on
  // coming back to the tab.
  const capsAsked = useRef(0);
  const loadCapabilities = useFresh(async () => {
    const ticket = ++capsRequest.current;
    capsAsked.current = Date.now();
    try {
      const data = await api('capabilities', {
        workspaceId: workspaceId || undefined,
      });
      if (ticket !== capsRequest.current) return;
      setCapabilities(data);
      // Shown at once next time, until it's answered again.
      keepAnswer(user.id, 'capabilities', workspaceId, data);
    } catch {
      if (ticket === capsRequest.current) setCapabilities(null);
    }
  }, [workspaceId, user.id]);
  // The teleprompter follows your voice with an ElevenLabs key
  // (server/prompter.js).
  const hears = !!capabilities?.providers?.elevenlabs;
  useEffect(
    () =>
      setPrompterApi(
        hears
          ? (op, payload, opts) => api('prompter', { ...payload, op }, opts)
          : null,
      ),
    [hears],
  );
  // Asked for the workspace open, once it's known (or known to be none).
  const capsWait = !workspaceId && loading;
  useEffect(() => {
    if (capsWait) return;
    setCapabilities(keptAnswer(user.id, 'capabilities', workspaceId));
    loadCapabilities();
  }, [loadCapabilities, capsWait, user.id, workspaceId]);
  useEffect(() => {
    const back = () => {
      if (!hidden() && Date.now() - capsAsked.current > 5000)
        loadCapabilities();
    };
    addEventListener('fil:keys', loadCapabilities);
    addEventListener('focus', back);
    return () => {
      removeEventListener('fil:keys', loadCapabilities);
      removeEventListener('focus', back);
    };
  }, [loadCapabilities]);

  // Large Tripo models made before thumbnails were saved get Tripo's preview
  // render as theirs, asked for once a session.
  const thumbAsked = useRef(new Set());
  useEffect(() => {
    const missing = assets
      .filter(
        (x) =>
          x.kind === '3d' &&
          !x.thumb &&
          x.size_bytes > BIG_MODEL &&
          x.model?.startsWith('tripo/') &&
          !thumbAsked.current.has(x.id),
      )
      .slice(0, 20);
    if (!missing.length) return;
    missing.forEach((x) => thumbAsked.current.add(x.id));
    api('thumbs', { ids: missing.map((x) => x.id) })
      .then((r) => {
        if (!r?.saved?.length) return;
        for (const x of missing) thumbUrls.current.delete(x.storage_path);
        refresh();
      })
      .catch(() => {});
  }, [assets, refresh]);
  // Large models without a view version (uploads, and models stored before
  // every large one had one) get one made in the background, asked for
  // once a session; tiles show it once it's there.
  const viewsAsked = useRef(new Set());
  useEffect(() => {
    if (!memberEditable) return;
    const missing = assets
      .filter(
        (x) =>
          x.kind === '3d' &&
          !x.archived &&
          x.view === null &&
          x.size_bytes > BIG_MODEL &&
          !viewsAsked.current.has(x.id),
      )
      .slice(0, 10);
    if (!missing.length) return;
    missing.forEach((x) => viewsAsked.current.add(x.id));
    api('views', { ids: missing.map((x) => x.id) })
      .then((r) => {
        if (!r?.started?.length) return;
        // A view takes seconds to a minute; look for them twice.
        for (const wait of [25000, 75000])
          setTimeout(() => {
            for (const x of missing) thumbUrls.current.delete(x.storage_path);
            refresh();
          }, wait);
      })
      .catch(() => {});
  }, [assets, memberEditable, refresh]);
  // Pages and videos get their pictures drawn here (pageThumbs.js), the
  // ones made before too; they show once a refresh signs them, every few
  // seconds while pictures are being drawn.
  const pagesDrawn = useRef(null);
  usePageThumbs(assets, {
    can: memberEditable,
    onSaved: (asset) => {
      thumbUrls.current.delete(asset.storage_path);
      pagesDrawn.current ||= setTimeout(() => {
        pagesDrawn.current = null;
        refresh();
      }, 8000);
    },
  });
  // Large videos get their lighter copies made here (videoCopies.js): tiles
  // and full views play them once a refresh signs them. Let an active copy
  // finish, but don't start another transcode against the WebGPU editor.
  const gpuEditor = useTimelineEnabled(linkedCanvas.open?.screen === 'video');
  useVideoCopies(assets, {
    can: memberEditable && gpuEditor === false,
    onSaved: (asset) => {
      smallUrls.current.delete(asset.storage_path);
      viewUrls.current.delete(asset.storage_path);
      refresh();
    },
  });
  // A model's first full view saves its thumbnail beside the file, for tiles.
  useEffect(() => {
    setThumbSaver(async (asset, blob) => {
      const { error } = await db.storage
        .from('library')
        .upload(asset.storage_path + MODEL_THUMB, blob, {
          contentType: 'image/png',
        });
      if (error) return;
      thumbUrls.current.delete(asset.storage_path);
      refresh();
    });
    return () => setThumbSaver(null);
  }, [refresh]);
  useEffect(() => {
    loadWorkspaces().catch((e) => {
      fail(e);
      setLoading(false);
    });
  }, [loadWorkspaces, fail]);
  // The workspace the studio opened on, already showing its kept rows.
  const openedOn = useRef(start.ready ? start.workspaceId : null);
  useEffect(() => {
    if (workspaceId) remember.set('workspace', workspaceId);
    // Another workspace shows as this browser kept it (workspaceCache.js),
    // if every file's link is still good, and loads behind; else it waits
    // for the load, while the links of the files kept for it are signed
    // meanwhile, and shows them as soon as they are.
    const data = workspaceId && keptRecord(user.id)?.data?.[workspaceId];
    const show = (d) => {
      setAssets(withLinks(d.assets, linkMaps(), svgShown.current));
      setProjects(d.projects || []);
      setCanvases(d.canvases || []);
      setJobs(d.jobs || []);
      setLineage(d.lineage || []);
      setMembers(d.members || []);
      setStars(d.stars || []);
      setSnaps(keptSnaps(d));
      setLoading(false);
    };
    published.current = '';
    if (openedOn.current === workspaceId) {
      // Shown since the first render.
    } else if (data?.assets && allLinked(data.assets, linkMaps())) show(data);
    else {
      setLoading(true);
      setAssets([]);
      setProjects([]);
      setCanvases([]);
      setJobs([]);
      setLineage([]);
      setMembers([]);
      setSnaps(null);
      if (data?.assets)
        signFor(data.assets).then(() => {
          if (
            currentWorkspace.current === workspaceId &&
            published.current !== workspaceId &&
            allLinked(data.assets, linkMaps())
          )
            show(data);
        });
    }
    openedOn.current = null;
    setSelected(null);
    setBoardState('');
    setProject('');
    setScope('all');
    refresh().catch((e) => {
      fail(e);
      setLoading(false);
    });
    return () => {
      epoch.current++;
    };
  }, [refresh, workspaceId, fail]);
  useEffect(() => {
    if (!workspaceId) return;
    let disposed = false;
    // What an agent, a run or another tab changes shows here as it lands.
    const channel = db.channel(workspaceId);
    // A refresh nobody asked for (a change, the minute's, a catch-up) skips
    // a tab that isn't showing and runs when it shows again. Changes come in
    // bursts (a run writes its job and then its files), so they wait a
    // second for the rest.
    const whenShown = () => {
      if (disposed) return;
      if (document.hidden) missed.current = true;
      else refresh().catch(fail);
    };
    let soon = null;
    const changed = () => {
      soon ||= setTimeout(() => {
        soon = null;
        whenShown();
      }, 1000);
    };
    for (const table of ['assets', 'projects', 'canvases', 'generation_jobs'])
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: `workspace_id=eq.${workspaceId}`,
        },
        changed,
      );
    // A rename.
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'workspaces',
        filter: `id=eq.${workspaceId}`,
      },
      () => loadWorkspaces().catch(fail),
    );
    channel.subscribe((status) => {
      // Anything changed between the load and the channel opening comes
      // with a refresh, once the studio has shown what it loaded, rather
      // than a second load while its pictures are still arriving.
      if (!disposed && status === 'SUBSCRIBED') setTimeout(whenShown, 4000);
    });
    // And once a minute, for anything the channel missed.
    const timer = setInterval(whenShown, 60000);
    // Coming back to the tab: what changed meanwhile, unless a refresh
    // just started.
    const back = () => {
      if (document.hidden) return;
      if (!missed.current && Date.now() - lastLoad.current < 15000) return;
      refresh().catch(fail);
    };
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      disposed = true;
      clearTimeout(soon);
      clearInterval(timer);
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', back);
      db.removeChannel(channel);
    };
  }, [workspaceId, refresh, loadWorkspaces, fail]);
  useEffect(() => {
    const active = jobs.filter(
      (j) =>
        j.provider_request_id &&
        ['queued', 'in_progress', 'saving'].includes(j.status),
    );
    if (!active.length) return;
    let pending = false;
    // Asked of the tab that's showing (the server finishes runs by itself
    // every minute too), and the library reloaded only once one moved on.
    const timer = setInterval(async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const now = await Promise.all(
          active.map((j) => api('status', { id: j.id })),
        );
        if (
          !now.some(
            (r, i) =>
              r?.job?.status !== active[i].status ||
              r.job.updated_at !== active[i].updated_at,
          )
        )
          return;
        await refresh();
      } catch (e) {
        fail(e);
      } finally {
        pending = false;
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [jobs, refresh, fail]);

  /* ---------- canvases ---------- */
  // A link opens the canvas it names, never an unrelated remembered one.
  // Its items too, meanwhile, so the canvas opens as soon as its workspace
  // has loaded (canvasEarly.js).
  useEffect(() => {
    readEarly(db, linkedCanvas.id);
  }, [linkedCanvas.id]);
  useEffect(() => {
    const id = linkedCanvas.id;
    if (!id) {
      setCanvasLink(null);
      return;
    }
    let current = true;
    // Looked up again (its workspaces loaded since), it keeps its name.
    setCanvasLink((c) =>
      c?.id === id && c.status === 'ready'
        ? c
        : { id, status: 'loading', name: c?.id === id ? c.name : undefined },
    );
    // Its name, to show while it opens.
    let name = null;
    const open = (w) => {
      setCanvasLink({ id, status: 'ready', workspaceId: w, name });
      setWorkspaceId(w);
    };
    (async () => {
      const { data, error } = await db
        .from('canvases')
        .select('id,workspace_id,name')
        .eq('id', id)
        .maybeSingle();
      if (!current) return;
      if (data) {
        name = data.name;
        setCanvasLink((c) => (c?.id === id ? { ...c, name } : c));
      }
      if (data) return open(data.workspace_id);
      setCanvasLink({ id, status: error ? 'error' : 'gone' });
    })().catch(() => {
      if (current) setCanvasLink({ id, status: 'error' });
    });
    return () => {
      current = false;
    };
  }, [linkedCanvas.id, linkAttempt]);
  const setBoard = useFresh(
    (id) => {
      setBoardState(id);
      if (workspaceId && id) remember.set('board.' + workspaceId, id);
      if (id) location.hash = canvasHash(id);
    },
    [workspaceId],
  );
  useEffect(() => {
    if (linkedCanvas.id || linkedCanvas.invalid) {
      if (!loading && canvases.some((c) => c.id === linkedCanvas.id)) {
        setBoardState(linkedCanvas.id);
        remember.set('board.' + workspaceId, linkedCanvas.id);
      }
      return;
    }
    if (loading || canvases.some((c) => c.id === board)) return;
    const stored = remember.get('board.' + workspaceId);
    setBoardState(
      (canvases.find((c) => c.id === stored) || canvases[canvases.length - 1])
        ?.id || '',
    );
  }, [
    canvases,
    board,
    loading,
    workspaceId,
    linkedCanvas.id,
    linkedCanvas.invalid,
  ]);
  const linkReady =
    !linkedCanvas.id ||
    (canvasLink?.id === linkedCanvas.id &&
      canvasLink.status === 'ready' &&
      canvasLink.workspaceId === workspaceId);
  const canvas =
    linkedCanvas.invalid || !linkReady
      ? undefined
      : canvases.find((c) => c.id === (linkedCanvas.id || board));
  // A link to a canvas in the Trash says so, with Restore for those who
  // may, rather than an error.
  const linkTrashed =
    linkedCanvas.id && linkReady && !loading
      ? binned.find((c) => c.id === linkedCanvas.id)
      : undefined;
  // A linked canvas whose row was just read, but that the list doesn't have
  // yet (made a moment ago here, in a chat or by an agent, with a refresh
  // that read the list before it still landing), is opening, not missing:
  // it's unavailable only if a load that began once it was missed (after
  // `missedAt`, the epoch then) doesn't list it either.
  const unlisted = Boolean(
    linkedCanvas.id && linkReady && !loading && !canvas && !linkTrashed,
  );
  const [missedAt, setMissedAt] = useState(null);
  if (unlisted !== (missedAt !== null))
    setMissedAt(unlisted ? epoch.current : null);
  const listing = unlisted && (missedAt === null || listed <= missedAt);
  useEffect(() => {
    if (!unlisted) return;
    const id = linkedCanvas.id;
    refresh().catch(() =>
      setCanvasLink((c) => (c?.id === id ? { ...c, status: 'error' } : c)),
    );
  }, [unlisted, linkedCanvas.id, refresh]);
  const linkError = linkedCanvas.invalid
    ? 'This canvas link is invalid.'
    : canvasLink?.id === linkedCanvas.id && canvasLink?.status === 'error'
      ? 'Couldn’t load this canvas. Try again.'
      : linkedCanvas.id &&
          !linkTrashed &&
          ((canvasLink?.id === linkedCanvas.id &&
            canvasLink?.status === 'gone') ||
            (unlisted && !listing))
        ? 'This canvas isn’t here any more.'
        : null;
  useEffect(() => {
    if (
      view === 'canvas' &&
      location.hash === '#' + route &&
      !linkedCanvas.id &&
      !linkedCanvas.invalid &&
      canvas &&
      !loading
    )
      location.replace(canvasHash(canvas.id));
  }, [view, route, linkedCanvas.id, linkedCanvas.invalid, canvas, loading]);
  /** Copies canvas `c`'s address, on this computer. */
  const copyCanvasLink = (c) =>
    task(async () => {
      await navigator.clipboard.writeText(canvasUrl(location.origin, c.id));
      toast('Canvas link copied');
    });
  // A new blank canvas's prompt, to focus once it loads.
  const [focusNode, setFocusNode] = useState(null);
  // A site's home page, to open in the Design tab once its canvas loads.
  const [designNode, setDesignNode] = useState(null);
  // A picture to open on one of its edit tools once its canvas loads
  // ({ id, tool }: Split into layers from a tile, where layers are kept).
  const [editFile, setEditFile] = useState(null);
  /** PDF `file` read as a document (readPdfAsset): text longer than a
      node holds uploaded as its file (longDocs.js), and left out, the PDF
      still showing, when it can't be. */
  async function pdfDoc(file) {
    const doc = await readPdfAsset(file);
    if (doc.cut) toast(cutWords(doc));
    if (!isLongText(doc.text)) return doc;
    try {
      const [kept] = await uploadFiles([docUpload(doc, doc.text)], undefined, {
        quiet: true,
        doc: true,
      });
      keepDocText(kept.id, doc.text);
      return { ...doc, ...docFields(doc.text, kept.id), size: doc.size };
    } catch (e) {
      toast(e.message, { bad: true });
      return { ...doc, text: '' };
    }
  }
  // `stay` keeps a duplicate made from the library from opening. A `start`
  // with a `file` is a canvas holding that library file (openOnCanvas).
  async function createCanvas(source, start, stay = false) {
    // The canvas's code (which lays out files) loads
    // meanwhile: a duplicate's items don't wait for it.
    const code = loadCanvas();
    code.catch(() => {});
    const base = source
      ? source.name + ' copy'
      : start?.name || 'Untitled canvas';
    let name = base,
      i = 2;
    while (canvases.some((c) => c.name === name)) name = `${base} ${i++}`;
    // A duplicate keeps its chosen thumbnail, on the copy of that node.
    const thumb = source?.thumb_node ? crypto.randomUUID() : null;
    const c = unwrap(
      await db
        .from('canvases')
        // A duplicate keeps its source's cover.
        .insert({
          workspace_id: workspaceId,
          name,
          created_by: user.id,
          ...(source?.cover ? { cover: source.cover } : {}),
          // And its project.
          ...(source?.project_id ? { project_id: source.project_id } : {}),
          ...(thumb ? { thumb_node: thumb } : {}),
          // And its look.
          ...(source?.settings && Object.keys(source.settings).length
            ? { settings: source.settings }
            : {}),
          // A file's canvas goes in the file's project.
          ...(start?.file?.project_id
            ? { project_id: start.file.project_id }
            : {}),
        })
        .select()
        .single(),
    );
    const laid = start?.file
      ? // A PDF shows as a document, its text read for prompts.
        (await code).fileItems(
          start.file,
          isPdfAsset(start.file) ? await pdfDoc(start.file) : null,
        )
      : start && { items: [] };
    const items = source
      ? unwrap(await readItems(db, source.id, 'id,content'))
      : laid
        ? laid.items
        : (await code).starterItems();
    // Keep links pointing at the duplicated nodes.
    const ids = new Map(
      items.map((x) => [
        x.id,
        x.id === source?.thumb_node ? thumb : crypto.randomUUID(),
      ]),
    );
    const rows = [];
    for (const it of items) {
      // A video edit's captions read from its original's until it has them.
      const content = source
        ? { ...copiedContent(it.content, it.id) }
        : { ...it.content };
      // The copy has none of the original's chats.
      delete content.chat;
      if (content.type === 'edge') {
        content.from = ids.get(content.from);
        content.to = ids.get(content.to);
        if (!content.from || !content.to) continue;
      }
      rows.push({ id: ids.get(it.id), content });
    }
    // Saved together, and the canvas opens on the rows they return rather
    // than reading them back (canvasEarly.js).
    const saved = await atOnce(rows, SAVE_AT_ONCE, async (r) =>
      unwrap(
        await db.rpc('save_canvas_item', {
          board: c.id,
          item: r.id,
          expected_version: 0,
          payload: r.content,
          remove: false,
        }),
      ),
    );
    if (!stay) seedEarly(c.id, saved);
    // A live update may already have added it while the items were saving.
    setCanvases((list) =>
      list.some((x) => x.id === c.id) ? list : [...list, c],
    );
    // A refresh already under way read the list without it, and would take
    // it away again while it opens; the next one lists it.
    epoch.current++;
    refresh().catch(fail);
    if (!stay) {
      setBoard(c.id);
      // A blank canvas opens ready to type its prompt, and a file's on it.
      if (!source && (!start || start.file)) setFocusNode(ids.get(items[0].id));
    }
    toast(
      source ? `Duplicated ${source.name}` : start?.hint || 'Canvas created',
      { quiet: true },
    );
    return c;
  }
  const newCanvas = () => task(() => createCanvas());
  /** Saves a canvas's snapshot for its card when what it shows changed (see
      canvasThumb.js), one at a time. A picture that can't be read leaves the
      card on its live miniature until the canvas changes. */
  const saveSnapshot = useFresh(
    (canvasId, board, edited) => {
      if (!memberEditable) return;
      const sig = fingerprint(board);
      const key = `${canvasId}.${sig}.${edited}`;
      if (snapTried.current.has(key)) return;
      const files = snapFiles.current;
      if (files.workspaceId !== workspaceId) return;
      if (!outdated(files.newest.get(canvasId), sig, edited)) return;
      // This drawing is in the folder already, saved by a tab that had a little
      // more or less of the canvas loaded (a run's newest picture, say) and
      // whose newer one is the card's: nothing to save. Saving it again would
      // fail as a duplicate and list the folder, which would draw it again,
      // over and over.
      if (hasSnapshot(files, canvasId, sig, board.nodes.length, edited)) return;
      snapTried.current.add(key);
      snapsWaiting.current++;
      snapQueue.current = snapQueue.current.then(async () => {
        let name;
        try {
          const blob = await drawSnapshot(board);
          const ext = blob.type === 'image/webp' ? 'webp' : 'png';
          name = snapshotName(canvasId, sig, board.nodes.length, edited, ext);
          const folder = `${workspaceId}/canvases/`;
          const { error } = await db.storage
            .from('library')
            .upload(folder + name, blob, { contentType: blob.type });
          // The same drawing saved from another tab already: left as tried, so
          // it isn't drawn again, and nothing new to list.
          if (error) {
            if (!/exist|duplicate/i.test(error.message)) throw error;
          } else {
            // Older snapshots of it go.
            const old = [
              files.newest.get(canvasId)?.name,
              ...files.older.filter((n) => n.startsWith(canvasId + '.')),
            ].filter((n) => n && n !== name);
            if (old.length)
              await db.storage
                .from('library')
                .remove(old.map((n) => folder + n))
                .catch(() => {});
            // Later calls see it before the folder is listed again. A
            // drawing that saved may be drawn again if the canvas comes back
            // to it (a thumbnail chosen, then restored); one that failed
            // waits for a change.
            if (snapFiles.current.workspaceId === workspaceId)
              snapFiles.current.newest.set(canvasId, {
                name,
                ...parseSnapshot(name),
              });
            snapTried.current.delete(key);
            snapsSaved.current = true;
          }
        } catch (e) {
          console.warn('Canvas snapshot not saved:', e?.message);
        }
        // Cards switch to the new snapshots once the queue is done, when it
        // saved any.
        if (
          --snapsWaiting.current === 0 &&
          snapsSaved.current &&
          openId.current === workspaceId
        ) {
          snapsSaved.current = false;
          setSnaps(await listSnaps());
        }
      });
    },
    [memberEditable, workspaceId, listSnaps],
  );

  /* ---------- canvases in projects ---------- */
  const filing = memberEditable && canvases.length > 0;
  const projectOf = (c) =>
    c && projects.some((p) => p.id === c.project_id) ? c.project_id : '';
  const boardProject = projectOf(canvas);
  // Sidebar lists opened past their first three rows ('canvases', 'projects'
  // ).
  const [unfolded, setUnfolded] = useState(() => new Set());
  const unfold = (key) =>
    setUnfolded((was) => {
      const next = new Set(was);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  // Sidebar sections folded under their headings ('canvases', 'projects',
  // 'shared'), kept for next time.
  const [shut, setShut] = useState(
    () => new Set(remember.get('side.shut').split(',').filter(Boolean)),
  );
  const shutSection = (key, on = !shut.has(key)) => {
    if (on === shut.has(key)) return;
    const next = new Set(shut);
    if (on) next.add(key);
    else next.delete(key);
    remember.set('side.shut', [...next].join(','));
    setShut(next);
  };
  async function moveCanvas(c, to) {
    const from = projectOf(c);
    if (from === to) return;
    const set = (id) =>
      setCanvases((list) =>
        list.map((x) => (x.id === c.id ? { ...x, project_id: id || null } : x)),
      );
    set(to);
    try {
      const done = unwrap(
        await db
          .from('canvases')
          .update({ project_id: to || null })
          .eq('id', c.id)
          .select('id'),
      );
      if (!done.length) throw new Error('Only editors can move canvases.');
    } catch (e) {
      set(from);
      throw e;
    }
    const name = (id) => projects.find((p) => p.id === id)?.name;
    toast(
      to
        ? `Moved ${c.name} to ${name(to)}`
        : `Removed ${c.name} from ${name(from)}`,
      { quiet: true },
    );
  }
  /* ---------- chosen thumbnails ---------- */
  const thumbing = editable && canvases.length > 0;
  // How a canvas looks (canvasSettings.js).
  const styling = editable && canvases.length > 0;
  // Settings still saving, so changes made before the canvas re-renders
  // build on each other.
  const savingLook = useRef({});
  /** Changes how a canvas looks. */
  async function setCanvasSettings(c, patch) {
    const from = c.settings || {},
      next = { ...(savingLook.current[c.id] || from), ...patch };
    savingLook.current[c.id] = next;
    const set = (settings) =>
      setCanvases((list) =>
        list.map((x) => (x.id === c.id ? { ...x, settings } : x)),
      );
    set(next);
    // A refresh already under way read the old settings, so it's dropped;
    // this change brings the next one as a live update.
    epoch.current++;
    try {
      const done = unwrap(
        await db
          .from('canvases')
          .update({ settings: next })
          .eq('id', c.id)
          .select('id'),
      );
      if (!done.length)
        throw new Error('Only editors can change how a canvas looks.');
    } catch (e) {
      set(from);
      throw e;
    } finally {
      if (savingLook.current[c.id] === next) delete savingLook.current[c.id];
    }
  }
  /** Makes a node's result the canvas's card thumbnail (Figma's "Set as
      thumbnail"), or with no node, the whole canvas again. The open canvas
      saves the new snapshot itself; any other is drawn here from its items. */
  async function setThumbnail(c, node) {
    const from = c.thumb_node ?? null;
    const set = (id) =>
      setCanvases((list) =>
        list.map((x) => (x.id === c.id ? { ...x, thumb_node: id } : x)),
      );
    set(node);
    try {
      const done = unwrap(
        await db
          .from('canvases')
          .update({ thumb_node: node })
          .eq('id', c.id)
          .select('id'),
      );
      if (!done.length)
        throw new Error('Only editors can change a canvas’s thumbnail.');
    } catch (e) {
      set(from);
      throw e;
    }
    // The open canvas draws its own; any other is drawn from its items now.
    // Should they not load, its card keeps the old snapshot until it changes.
    const { data: rows } =
      c.id === canvas?.id
        ? {}
        : await readItems(db, c.id, 'id,content,updated_at');
    if (rows)
      saveSnapshot(
        c.id,
        layout(
          rows,
          outputsOf(assets),
          new Map(assets.map((a) => [a.id, a])),
          node,
        ),
        rows.reduce(
          (t, r) => (r.updated_at > t ? r.updated_at : t),
          c.created_at,
        ),
      );
    toast(
      node
        ? `Set the thumbnail of ${c.name}`
        : `${c.name} shows the whole canvas again`,
      { quiet: true },
    );
  }
  // A canvas is dragged from the sidebar or a project's page onto a project,
  // or onto Canvases ('') to take it out of one.
  const [dragging, setDragging] = useState(null),
    [dropOn, setDropOn] = useState(null);
  const canvasDrag = (c) =>
    filing && {
      draggable: true,
      onDragStart: (e) => {
        e.dataTransfer.setData('application/x-facet-canvas', c.id);
        e.dataTransfer.effectAllowed = 'move';
        // Changing the page as the drag starts can cancel it in Chrome.
        setTimeout(() => setDragging(c));
      },
      onDragEnd: () => {
        setDragging(null);
        setDropOn(null);
      },
    };
  const canvasDrop = (target) => ({
    onDragOver: (e) => {
      if (!dragging || projectOf(dragging) === target) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDropOn(target);
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget))
        setDropOn((on) => (on === target ? null : on));
    },
    onDrop: (e) => {
      if (!dragging) return;
      e.preventDefault();
      const c = dragging;
      setDragging(null);
      setDropOn(null);
      task(() => moveCanvas(c, target));
    },
  });
  /* ---------- the Trash ---------- */
  const binning = canvasRows.length > 0;
  const mayDelete = (c) =>
    binning && canDeleteCanvas(membership?.role, c, user.id);
  // Delete and Delete forever ask first: { canvas, forever }.
  const [binAsk, setBinAsk] = useState(null);
  /** Changes the route now, in the same render as the state changed with
      it, so a canvas that's leaving never shows as missing first. */
  const goNow = (hash) => {
    location.hash = hash;
    dispatchEvent(new HashChangeEvent('hashchange'));
  };
  /** Moves canvas `c` to the Trash (`on`) or out of it, at once here;
      Deleting the canvas this person is on takes them Home too, and Undo
      (or `reopen`) brings them back to it. */
  async function binCanvas(c, on, { reopen = false } = {}) {
    const open = on && view === 'canvas' && canvas?.id === c.id;
    const put = (fields) =>
      setCanvases((list) =>
        list.map((x) => (x.id === c.id ? { ...x, ...fields } : x)),
      );
    const was = {
      deleted_at: c.deleted_at ?? null,
      deleted_by: c.deleted_by ?? null,
    };
    // A refresh already under way read the old row.
    epoch.current++;
    if (open) goNow('studio');
    put(
      on
        ? { deleted_at: new Date().toISOString(), deleted_by: user.id }
        : { deleted_at: null, deleted_by: null },
    );
    try {
      const r = await api(on ? 'deleteCanvas' : 'restoreCanvas', {
        canvasId: c.id,
      });
      put({ deleted_at: r.canvas.deleted_at, deleted_by: r.canvas.deleted_by });
    } catch (e) {
      put(was);
      if (open) setBoard(c.id);
      throw e;
    }
    if (reopen) setBoard(c.id);
    toast(on ? `Moved ${c.name} to the Trash` : `Restored ${c.name}`, {
      action: on
        ? {
            label: 'Undo',
            run: () => task(() => binCanvas(c, false, { reopen: open })),
          }
        : reopen
          ? undefined
          : { label: 'Open', run: () => setBoard(c.id) },
    });
  }
  /** Deletes canvas `c`, in the Trash, for good. Its files stay. */
  async function eraseCanvas(c) {
    epoch.current++;
    setCanvases((list) => list.filter((x) => x.id !== c.id));
    try {
      await api('deleteCanvas', { canvasId: c.id, forever: true });
    } catch (e) {
      setCanvases((list) =>
        list.some((x) => x.id === c.id) ? list : [...list, c],
      );
      throw e;
    }
    toast(`Deleted ${c.name} forever`);
  }
  // Nodes deleted on canvases (nodeTrash.js), read while the Trash shows and
  // again as the workspace's nodes go in or out of it: undefined while
  // they load, null before the Trash has nodes.
  const [binnedNodes, setBinnedNodes] = useState(undefined);
  const nodeBin = view === 'library' && scope === 'trash' && !!workspaceId;
  const binnedIds = useRef(new Set());
  binnedIds.current = new Set((binnedNodes || []).map((r) => r.id));
  const [nodeReads, setNodeReads] = useState(0);
  const readNodes = () => setNodeReads((n) => n + 1);
  useEffect(() => setBinnedNodes(undefined), [workspaceId]);
  useEffect(() => {
    if (!nodeBin) return;
    let gone = false,
      soon = null;
    const read = () =>
      loadTrashedNodes(db, workspaceId).then(
        (rows) => !gone && setBinnedNodes(rows),
        (e) =>
          !gone &&
          (console.warn('The Trash’s nodes', e),
          setBinnedNodes((r) => r ?? null)),
      );
    read();
    const ch = db
      .channel('trash-nodes:' + workspaceId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'canvas_items',
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (p) => {
          if (!p.new?.deleted && !binnedIds.current.has(p.new?.id ?? p.old?.id))
            return;
          clearTimeout(soon);
          soon = setTimeout(read, 600);
        },
      )
      .subscribe();
    return () => {
      gone = true;
      clearTimeout(soon);
      db.removeChannel(ch);
    };
  }, [nodeBin, workspaceId, nodeReads]);
  /** Brings node `row` back from the Trash where it was, with its files. */
  async function restoreNode(row) {
    setBinnedNodes((list) => list?.filter((r) => r.id !== row.id));
    try {
      await restoreNodes(db, [row.id]);
    } catch (e) {
      readNodes();
      throw e;
    }
    refresh().catch(fail);
    const c = canvases.find((x) => x.id === row.canvas_id);
    toast(`Restored ${nodeName(row.content)}${c ? ` to ${c.name}` : ''}`, {
      action: c && {
        label: 'Open',
        run: () =>
          (location.hash = screenHash(c.id, { screen: 'node', node: row.id })),
      },
    });
  }
  // The canvas open went to the Trash, by an agent or in another window:
  // back Home, told so, rather than editing a canvas that has gone. Before
  // paint, so it never shows as missing.
  const onCanvas = useRef(null);
  useLayoutEffect(() => {
    const was = onCanvas.current;
    onCanvas.current = view === 'canvas' && canvas ? canvas.id : null;
    if (!was || view !== 'canvas' || canvas?.id === was) return;
    const gone = binned.find((c) => c.id === was);
    if (!gone) return;
    goNow('studio');
    toast(`${gone.name} was moved to the Trash`, {
      ...(mayDelete(gone)
        ? {
            action: {
              label: 'Restore',
              run: () => task(() => binCanvas(gone, false, { reopen: true })),
            },
          }
        : {}),
    });
    // Only when the canvas or the view changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, canvas, binned]);

  // A canvas's options, on its card and on its sidebar row (right-click),
  // which also make the moves without dragging. In the Trash: Restore and
  // Delete forever.
  const canvasMenu = (anchor, c) =>
    openMenu(
      anchor,
      inTrash(c)
        ? [
            { v: 'restore', label: 'Restore', icon: 'undo' },
            { sep: 1 },
            {
              v: 'erase',
              label: 'Delete forever…',
              icon: 'trash',
              danger: 1,
            },
          ]
        : [
            { v: 'open', label: 'Open', icon: 'canvas' },
            { v: 'link', label: 'Copy link', icon: 'copy' },
            { v: 'dup', label: 'Duplicate', icon: 'dup' },
            ...(filing && projects.length
              ? [
                  { sep: 1 },
                  // No value of its own: a click (a tap) opens its list.
                  {
                    label: 'Move to project',
                    icon: 'folder',
                    items: projects.map((p) => ({
                      v: 'to:' + p.id,
                      label: p.name,
                      icon: 'folder',
                      on: projectOf(c) === p.id,
                    })),
                  },
                ]
              : []),
            ...(filing && projectOf(c)
              ? [{ v: 'out', label: 'Remove from project', icon: 'x' }]
              : []),
            ...(thumbing && c.thumb_node
              ? [
                  { sep: 1 },
                  {
                    v: 'thumb',
                    label: 'Restore default thumbnail',
                    icon: 'canvas',
                  },
                ]
              : []),
            ...(mayDelete(c)
              ? [
                  { sep: 1 },
                  { v: 'trash', label: 'Delete…', icon: 'trash', danger: 1 },
                ]
              : []),
          ],
      (v) => {
        if (v === 'open') {
          setBoard(c.id);
        }
        if (v === 'link') copyCanvasLink(c);
        if (v === 'dup') task(() => createCanvas(c, null, view !== 'canvas'));
        if (v === 'out') task(() => moveCanvas(c, ''));
        if (v.startsWith('to:')) task(() => moveCanvas(c, v.slice(3)));
        if (v === 'thumb') task(() => setThumbnail(c, null));
        if (v === 'trash') setBinAsk({ canvas: c });
        if (v === 'restore') task(() => binCanvas(c, false));
        if (v === 'erase') setBinAsk({ canvas: c, forever: true });
      },
    );

  /* ---------- deleting a project ---------- */
  // Only the folder goes; its canvases and files stay, out of any project.
  const mayDeleteProject = (p) => canDeleteCanvas(membership?.role, p, user.id);
  // Delete asks first: the project.
  const [projectAsk, setProjectAsk] = useState(null);
  const projectMenu = (anchor, p) =>
    openMenu(
      anchor,
      [
        { v: 'open', label: 'Open', icon: 'folder' },
        { sep: 1 },
        { v: 'delete', label: 'Delete…', icon: 'trash', danger: 1 },
      ],
      (v) => {
        if (v === 'open') goLibrary('all', p.id);
        if (v === 'delete') setProjectAsk(p);
      },
    );
  async function deleteProject(p) {
    const gone = unwrap(
      await db.from('projects').delete().eq('id', p.id).select('id'),
    );
    if (!gone.length)
      throw new Error('Only its maker or the workspace owner can delete it.');
    setProjects((ps) => ps.filter((x) => x.id !== p.id));
    if (project === p.id) setProject('');
    toast(`Deleted ${p.name}`);
    await refresh();
  }

  /* ---------- library ---------- */
  // `onProgress({ file, sent, total })` hears each file's bytes go (`sent`
  // null once that can't be told). `of`: the video they were cut from (a
  // trim, as large as that one when it was brought in).
  async function uploadFiles(
    files,
    target = project,
    { quiet, onProgress, doc = false, of = null, raw = false } = {},
  ) {
    const added = [];
    for (const given of files) {
      // A photo storage won't keep as it is (an iPhone's HEIC or ProRAW
      // DNG, a TIFF) is drawn again as a JPEG or PNG first (photoFile.js),
      // on the server when this browser can't draw it (a HEIC in Chrome);
      // progress is still told of the file given.
      const file = raw
        ? given
        : await keepablePhoto(given, {
            onServer: (f) => {
              toast(`Opening ${f.name}…`, { quiet: true });
              return photoOnServer(f, {
                store: db.storage.from('library'),
                ask: api,
                workspaceId,
              });
            },
          });
      // An SVG is kept as code, with a PNG of it beside it (SVG_PNG).
      const svg = isSvg(file);
      if (svg && file.size > SVG_MAX)
        throw new Error(
          `SVGs must be smaller than ${SVG_MAX / 1048576} MB. Try a PNG instead.`,
        );
      const png = svg ? await svgToPng(file) : null;
      const big = fileTooBig(file.name, file.size);
      // A video larger than an upload may be comes in as an import, a piece
      // at a time (videoLinks.js). A trim of one brought in is kept the same
      // way, with where it came from.
      if (
        big &&
        /^video\/(mp4|quicktime|webm|x-m4v)$/.test(file.type) &&
        memberEditable
      ) {
        const trim = of?.kind === 'video' && of.source ? of : null;
        added.push(
          await importVideo(
            {
              name: file.name,
              size: file.size,
              type: file.type,
              read: blobReader(file),
              blob: file,
            },
            {
              source: trim ? trim.source : { from: 'file' },
              of: trim?.id,
              seconds: await audioLength(file),
              onProgress:
                onProgress &&
                ((sent, total) => onProgress({ file: given, sent, total })),
              later: true,
            },
          ),
        );
        continue;
      }
      if (big) throw new Error(big);
      const page = /\.html?$/i.test(file.name) || file.type === 'text/html';
      // A long document's text kept as its file (`doc`, longDocs.js):
      // Markdown or plain text, typed as its row will be.
      const prose = doc && Object.values(DOC_FILE_MIMES).includes(file.type);
      const sound = audioMime(file);
      // A PDF is kept whole, with its first page beside it (PDF_COVER).
      const pdf = isPdf(file);
      const cover = pdf
        ? (
            await pdfPages(file, { max: 1, long: 1200 }).catch(() => {
              throw new Error(`${file.name} couldn’t be read as a PDF.`);
            })
          ).files[0]
        : null;
      // Kept as its bytes (`raw`: a 3D scene's photographed sky, an HDR),
      // a library file of kind 'file' as a Drive's are.
      const kind = raw
        ? 'file'
        : pdf
          ? 'pdf'
          : file.type.startsWith('image/')
            ? 'image'
            : file.type.startsWith('video/')
              ? 'video'
              : sound
                ? 'audio'
                : /\.glb$/i.test(file.name)
                  ? '3d'
                  : page || prose
                    ? 'code'
                    : null;
      if (!kind)
        throw new Error(
          'Choose an image, MP4/WebM video, sound (WAV, MP3, M4A, OGG or FLAC), GLB model, HTML page or PDF.',
        );
      const path = `${workspaceId}/${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const mime = raw
        ? file.type || DRIVE_MIME
        : pdf
          ? PDF_MIME
          : kind === '3d'
            ? 'model/gltf-binary'
            : page
              ? 'text/html'
              : svg
                ? SVG_MIME
                : prose
                  ? file.type
                  : sound || file.type;
      // Pages and SVGs are stored as plain text so storage never serves them
      // as documents that could run scripts; the studio shows pages in a
      // sandboxed frame and SVGs as images. The browser labels the File
      // itself as text/html or image/svg+xml, which the bucket refuses, so
      // it's re-wrapped as plain text before uploading.
      // A PDF is stored as bytes, so storage never serves it to open (and
      // the bucket refuses application/pdf). Like a page, it's re-wrapped:
      // the upload sends a Blob with its own type, not contentType.
      const text = page || svg || prose;
      const body = text
        ? new Blob([file], { type: 'text/plain' })
        : pdf || raw
          ? new Blob([file], { type: 'application/octet-stream' })
          : file;
      const stores = {
        contentType: text
          ? 'text/plain'
          : pdf || raw
            ? 'application/octet-stream'
            : mime,
      };
      const stored = onProgress
        ? await uploadWithProgress(
            'library',
            path,
            body,
            stores,
            (sent, total) => onProgress({ file: given, sent, total }),
          )
        : await db.storage.from('library').upload(path, body, stores);
      unwrap(stored);
      // A video's lighter copies are made from it here (videoCopies.js).
      if (kind === 'video') keepSource(path, file);
      // A sound's or video's length, for the canvas, the library, video
      // edits and agents.
      const seconds =
        sound || kind === 'video' ? await audioLength(file) : null;
      const files = storagePaths({ kind, mime_type: mime, storage_path: path });
      // An SVG's PNG or a PDF's cover, beside it.
      if (png || cover) {
        const stored = await db.storage
          .from('library')
          .upload(files[1], png || cover, {
            contentType: png ? 'image/png' : 'image/jpeg',
          });
        if (stored.error) {
          await db.storage.from('library').remove([path]);
          throw stored.error;
        }
      }
      const row = {
        workspace_id: workspaceId,
        project_id: memberEditable ? target || null : null,
        name: file.name.slice(0, 200),
        kind,
        storage_path: path,
        mime_type: mime,
        size_bytes: file.size,
        created_by: user.id,
      };
      const result = await db
        .from('assets')
        .insert(
          seconds ? { ...row, duration_ms: Math.round(seconds * 1000) } : row,
        )
        .select()
        .single();
      if (result.error) {
        await db.storage.from('library').remove(files);
        throw result.error;
      }
      // A PDF's cover shows from here at once rather than loading back.
      if (cover) keepPreview(result.data.id, URL.createObjectURL(cover));
      added.push(result.data);
    }
    await refresh();
    if (!quiet)
      toast(
        added.length === 1
          ? `Added ${added[0].name}`
          : `Added ${added.length} files`,
      );
    return added;
  }
  /** A video brought in (videoLinks.js) as a library file: `file` ({ name,
      size, type, read(offset, length), blob }: a dropped file's bytes, and
      its `blob`, which its lighter copies are made from): uploaded a piece
      at a time, then kept by the server (from the stored file's own size)
      and given to node `item` of the open canvas. `source`: where it came
      from; `seconds`: its length; `title`: its node's name;
      `onProgress(sent, total)`, `signal`; `later`: the Library is read
      again by the caller; `of`: the imported video it's a trim of.
      Resolves to the file's row. */
  async function importVideo(
    file,
    {
      source,
      seconds = null,
      item = null,
      title = '',
      onProgress,
      signal,
      later = false,
      of,
    } = {},
  ) {
    if (!memberEditable)
      throw new Error('Only editors of this workspace can bring videos in.');
    if (file.size > IMPORT_MAX)
      throw new Error(
        `${file.name} is ${bytes(file.size)}: a video brought in can be up to ${bytes(IMPORT_MAX)}.`,
      );
    const type =
      /quicktime/.test(file.type) || /\.mov$/i.test(file.name)
        ? 'video/quicktime'
        : /webm/.test(file.type)
          ? 'video/webm'
          : 'video/mp4';
    const path = `${workspaceId}/${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    await uploadLarge(
      'library',
      path,
      { size: file.size, type, read: file.read },
      { onProgress, signal },
    );
    keepSource(path, file.blob);
    const { asset } = await videoImport('keep', {
      path,
      name: file.name,
      source,
      seconds,
      item,
      title,
      of,
    });
    if (!later) await refresh();
    return asset;
  }
  // Panes call pickFiles(callback) to receive the uploaded rows.
  const pickFiles = useFresh(
    (done) => {
      if (!editable) return toast('Viewers can’t upload files.', { bad: true });
      uploadDone.current = done || null;
      upload.current.click();
    },
    [editable, toast],
  );
  // `failed` hears when the upload doesn't finish; the error is shown here.
  // `options`: uploadFiles' (quiet, onProgress).
  const dropFiles = (files, done, failed, options) =>
    task(async () => {
      let added;
      try {
        added = await uploadFiles(files, undefined, options);
      } catch (e) {
        failed?.(e);
        throw e;
      }
      done?.(added);
    });
  /** Files for a Drive node (drive.js), [{ file, path }]: each kept as its
      bytes, a library file of kind 'file' named as it was, a few at a
      time, telling `onProgress({ path, sent, total })` as its bytes go and
      `onDone({ asset, path })` as each is saved. Resolves to { added:
      [{ asset, path }], failed: [{ path, error }] }. */
  async function uploadDrive(items, { onProgress, onDone } = {}) {
    const added = [],
      failed = [];
    const one = async ({ file, path }) => {
      const name = (baseName(path) || file.name || 'file').slice(0, 200);
      const big = fileTooBig(name, file.size);
      if (big) return failed.push({ path, error: big });
      const key = `${workspaceId}/${crypto.randomUUID()}/${name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'file'}`;
      // Stored as bytes whatever it is (the bucket takes those), so Storage
      // never serves a page, an SVG or a script to open.
      const body = new Blob([file], { type: DRIVE_MIME });
      const stored = await uploadWithProgress(
        'library',
        key,
        body,
        { contentType: DRIVE_MIME },
        (sent, total) => onProgress?.({ path, sent, total }),
      );
      if (stored.error)
        return failed.push({
          path,
          error: stored.error.message || 'It couldn’t be uploaded.',
        });
      const { data: asset, error } = await db
        .from('assets')
        .insert({
          workspace_id: workspaceId,
          project_id: memberEditable ? project || null : null,
          name,
          kind: 'file',
          storage_path: key,
          mime_type: driveType(file),
          size_bytes: file.size,
          created_by: user.id,
        })
        .select()
        .single();
      if (error) {
        await db.storage.from('library').remove([key]);
        return failed.push({ path, error: error.message });
      }
      added.push({ asset, path });
      onDone?.({ asset, path });
    };
    // Three at a time: a folder's small files go faster, a big one doesn't
    // hold the rest.
    const queue = items.slice();
    await Promise.all(
      Array.from({ length: Math.min(3, queue.length) }, async () => {
        while (queue.length) {
          const item = queue.shift();
          try {
            await one(item);
          } catch (e) {
            failed.push({
              path: item.path,
              error: e?.message || 'It couldn’t be uploaded.',
            });
          }
        }
      }),
    );
    if (added.length) await refresh();
    return { added, failed };
  }
  // A star lights at once (a tile's button), then is saved; only the stars
  // are read back, not the whole library.
  async function favorite(asset) {
    const was = stars.includes(asset.id);
    setStars((all) =>
      was ? all.filter((id) => id !== asset.id) : [...all, asset.id],
    );
    try {
      if (was)
        unwrap(
          await db
            .from('favorites')
            .delete()
            .eq('user_id', user.id)
            .eq('asset_id', asset.id),
        );
      else
        unwrap(
          await db
            .from('favorites')
            .insert({ asset_id: asset.id, user_id: user.id }),
        );
    } finally {
      const { data } = await db.from('favorites').select('asset_id');
      if (data) setStars(data.map((x) => x.asset_id));
    }
  }
  async function archive(asset) {
    unwrap(
      await db
        .from('assets')
        .update({ archived: !asset.archived })
        .eq('id', asset.id),
    );
    await refresh();
    toast(asset.archived ? 'Restored from trash' : 'Moved to trash', {
      quiet: true,
    });
  }
  /** Files in the Trash deleted forever (`ids`, or the whole Trash, its
      nodes too), or nodes in it (`nodes`, with the files that went with
      them). */
  async function erase({ files, trash, nodes }) {
    if (trash) return emptyTrash();
    if (nodes)
      setBinnedNodes((list) =>
        list?.filter((r) => !nodes.some((n) => n.id === r.id)),
      );
    const out = nodes
      ? await api('deleteNodes', {
          workspaceId,
          ids: nodes.map((r) => r.id),
        }).catch((e) => {
          readNodes();
          throw e;
        })
      : await api('deleteFiles', { workspaceId, ids: files.map((a) => a.id) });
    await refresh();
    if (nodes) readNodes();
    eraseToast(out, { nodes });
  }
  /** Empties the Trash a part at a time (the server deletes 100 nodes or
      files a call, so a big Trash can't time out), telling `onProgress`
      { done, total } after each until nothing is left or `stopped()`.
      The library is read again however it ends. */
  async function emptyTrash(onProgress = () => {}, stopped = () => false) {
    const w = workspaceId;
    const sum = { nodes: 0, deleted: 0 };
    let total = 0;
    try {
      for (let i = 0; i < 1000; i++) {
        const out = await api('emptyTrash', { workspaceId: w });
        sum.nodes += out.nodes || 0;
        sum.deleted += out.deleted || 0;
        const done = sum.nodes + sum.deleted;
        total = Math.max(total, done + (out.left || 0));
        onProgress({ done, total });
        if (!out.more || stopped()) break;
      }
    } finally {
      await refresh().catch(() => {});
      readNodes();
    }
    eraseToast(sum, {});
    return true;
  }
  function eraseToast(out, { nodes }) {
    // "Deleted forever", "Deleted 3 files forever", "Deleted 2 nodes and 5
    // files forever".
    const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
    const gone = [
      out.nodes > 0 && many(out.nodes, 'node'),
      !nodes && out.deleted > 0 && many(out.deleted, 'file'),
    ].filter(Boolean);
    toast(
      (out.nodes || 0) + (nodes ? 0 : out.deleted || 0) === 1
        ? 'Deleted forever'
        : gone.length
          ? `Deleted ${gone.join(' and ')} forever`
          : 'Nothing was deleted',
      { quiet: true },
    );
  }
  // The open canvas, sent with what's done on it.
  const canvasArgs = () => (openCanvasId ? { canvasId: openCanvasId } : {});
  // What the canvas pane sends, naming the canvas it holds. The pane stays
  // mounted with another view showing (canvasOn), its queues and the runs it
  // follows still going, and these requests are refused without their canvas.
  const paneArgs = () => (canvas ? { canvasId: canvas.id } : canvasArgs());
  /** A video read on the open canvas (server/videoRead.js): `op` quote,
      start (its price agreed) or load. */
  const videoRead = async (op, payload = {}) => {
    const request = { ...payload, op, workspaceId, ...paneArgs() };
    const out = await api('videoRead', request);
    return out;
  };
  /** Clips found in a read video on the open canvas (server/videoClips.js):
      `op` quote, start (its price agreed) or
      load. */
  const videoClips = async (op, payload = {}) => {
    const request = { ...payload, op, workspaceId, ...paneArgs() };
    const out = await api('videoClips', request);
    return out;
  };
  /** A read video's words in another language on the open canvas
      (server/videoTranslate.js): `op` quote, start (its price agreed, into a video edit) or status. */
  const videoTranslate = async (op, payload = {}) => {
    const request = { ...payload, op, workspaceId, ...paneArgs() };
    const out = await api('videoTranslate', request);
    return out;
  };
  /** A video coming in from a link on the open canvas (server/videoImport.js):
      `op` look, start or stop. */
  const videoImport = async (op, payload = {}) => {
    const request = { ...payload, op, workspaceId, ...canvasArgs() };
    const out = await api('videoImport', request);
    return out;
  };
  /** Variation directions for a multi-image run (Claude Sonnet 5.6). */
  const planVariations = (payload) =>
    api('vary', { ...payload, workspaceId, ...canvasArgs() });
  /** Auto: the nodes a prompt becomes, as options to confirm (Claude Sonnet 5.6). */
  const planNodes = (payload) =>
    api('plan', { ...payload, workspaceId, ...canvasArgs() });
  /** Prompts for a page's pictures (Claude Sonnet 5.6). */
  const pageImagePrompts = (payload) =>
    api('pageImagePrompts', { ...payload, workspaceId, ...canvasArgs() });
  /** A new version of a page with some pictures replaced; costs nothing. */
  async function editPage(payload) {
    const out = await api('pageEdit', {
      ...payload,
      workspaceId,
      ...canvasArgs(),
    });
    await refresh();
    return out;
  }
  /** A page or SVG changed in the Design tab, saved free as a new version
      of it (a finished run); resolves to { job, asset }. */
  /** A new version of a file from the Design tab: its text, or an earlier
      version restored (`restore`, an asset id), with a short `note`. */
  async function saveDesign({
    asset,
    text,
    restore,
    reason,
    note,
    guard,
    node,
  }) {
    const out = await api('designSave', {
      assetId: asset.id,
      workspaceId,
      ...canvasArgs(),
      ...(restore ? { restore } : { text }),
      ...(reason ? { reason } : {}),
      ...(note ? { note } : {}),
      ...(guard ? { guard: true, ...(node ? { nodeId: node } : {}) } : {}),
    });
    await refresh();
    return out;
  }
  /** A new page or design system made in the studio (codeCreate): free,
      saved as a finished run. Returns {job, asset}. */
  async function createCode(payload) {
    const out = await api('codeCreate', {
      ...payload,
      workspaceId,
      ...canvasArgs(),
    });
    await refresh();
    return out;
  }
  /** The versions of `asset`'s file, newest first: the file and the ones it
      was made from (version_chain). */
  const loadVersions = useFresh(
    async (asset) => {
      // A file known by its id alone (an older version, to go on from).
      let path = asset?.storage_path;
      if (!path && asset?.id) {
        const { data } = await db
          .from('assets')
          .select('storage_path')
          .eq('id', asset.id)
          .maybeSingle();
        path = data?.storage_path;
      }
      const head = path?.split('/')[1];
      if (!head) return [];
      const { data, error } = await db.rpc('version_chain', {
        head,
        max_rows: 200,
      });
      if (error) throw error;
      return (data || []).map((r) => ({
        jobId: r.job_id,
        assetId: r.asset_id,
        kind: r.kind,
        note: r.note,
        prompt: r.prompt,
        model: r.model,
        by: r.created_by,
        at: r.created_at,
        credits: r.credits || 0,
        status: r.status,
        // The file it was made from: where older versions go on.
        from: r.source_asset || null,
      }));
    },
    [db],
  );
  /** Asset `id` with a link to read it: from the library as loaded, or
      signed now (an old version not in the newest list). */
  const assetOf = useFresh(
    async (id) => {
      const have = assets.find((a) => a.id === id);
      if (have?.url) return have;
      const row = unwrap(
        await db.from('assets').select('*').eq('id', id).maybeSingle(),
      );
      if (!row) return null;
      const url = await signLink(row.storage_path, 300);
      if (!url) throw new Error('That file couldn’t be opened.');
      return { ...row, url };
    },
    [assets, db],
  );
  /** Sonnet 5.6's verdict on a run before it starts, with any proposal. */
  const reviewRun = (payload) =>
    api('review', { ...payload, workspaceId, ...canvasArgs() });
  // Runs sent and not in the list yet, shown ahead of it.
  const [starting, setStarting] = useState([]);
  const requests = useRef(new Map());
  /** Asks to spend up to `quote.maximum` cents on `provider`'s bill, one
      question at a time. Resolves to whether the person agreed. */
  function askToSpend(quote, ask) {
    const space = workspaceId;
    const pending = approvalQueue.current.then(() => {
      if (currentWorkspace.current !== space) return false;
      return new Promise((resolve) => {
        const finish = (yes) => {
          activeApproval.current = null;
          setQuoteApproval(null);
          resolve(yes);
        };
        activeApproval.current = finish;
        setQuoteApproval({
          maximum: quote.maximum,
          minimum: quote.minimum ?? quote.maximum,
          provider: quote.provider,
          ask: ask || null,
          resolve: finish,
        });
      });
    });
    approvalQueue.current = pending.then(() => {});
    return pending;
  }
  /** Starts a run that costs money, after the person agrees to the most it
      may cost when that's more than `maxCents` (or always without it).
      `ask` words that question for what the run does ({title, detail,
      confirm}); `onStart` runs once it's agreed, before the run is sent
      (to put its node on the canvas only then). */
  async function generate({
    projectId = null,
    maxCents,
    ask,
    onStart,
    ...job
  }) {
    const shown = {
      id: job.id,
      workspace_id: workspaceId,
      project_id: projectId,
      created_by: user.id,
      medium: job.medium,
      model: job.model,
      prompt: job.prompt,
      status: 'submitting',
      created_at: new Date().toISOString(),
    };
    setStarting((list) => [shown, ...list.filter((j) => j.id !== job.id)]);
    try {
      let request = requests.current.get(job.id);
      if (!request) {
        request = structuredClone({
          ...job,
          workspaceId,
          ...canvasArgs(),
          projectId,
        });
        let quote = await api('quote', request);
        if (!Number.isFinite(maxCents) || quote.maximum > maxCents) {
          for (;;) {
            // Asked where the run was asked for (the Design tab's agent asks
            // in its thread); else in a dialog.
            const accepted = await (ask?.approve
              ? ask.approve({ maximum: quote.maximum, minimum: quote.minimum })
              : askToSpend(quote, ask));
            if (!accepted)
              throw new Error('Stopped before it started. Nothing was spent.');
            // A question left open past its quote: priced again, and asked
            // again only if it costs more now.
            if (!quote.expires || Date.now() < quote.expires - 20_000) break;
            const fresh = await api('quote', request);
            const more = fresh.maximum > quote.maximum;
            quote = fresh;
            if (!more) break;
          }
        }
        if (currentWorkspace.current !== request.workspaceId)
          throw new Error('Workspace changed before the run started.');
        request.quote = quote.token;
        requests.current.set(job.id, request);
        onStart?.();
      }
      try {
        const out = await api('generate', request);
        // The server's row stands in until the refresh brings it.
        if (out?.job?.id === job.id)
          setJobs((list) => [
            { ...shown, ...out.job },
            ...list.filter((j) => j.id !== job.id),
          ]);
        await refresh();
      } finally {
        // The next deliberate click gets a fresh quote. The job keeps its id:
        // the server still recovers an accepted retry.
        requests.current.delete(job.id);
      }
    } finally {
      setStarting((list) => list.filter((j) => j !== shown));
    }
  }
  /** A video edit's captions on the open canvas (server/captions.js):
      `op` quote, start, status, load or save, for its node (`nodeId`).
      The price is on the button that starts them (its quote). */
  async function captions(op, payload = {}) {
    const request = { ...payload, op, workspaceId, ...paneArgs() };
    const out = await api('captions', request);
    return out;
  }
  /** The 3D editor's requests on the open canvas (server/model3d.js;
      src/backend/model3d): a file it sends (`send`, into `folder`), a
      version saved (the scene as a GLB, with its picture, or an earlier
      version restored), and its runs on Tripo (`run`:
      `op` quote or start; `result`, a run as it is now, with the model it
      made once it's done). A run's price is on the
      button that starts it. */
  const model3d = {
    send: async (blob, name, folder = crypto.randomUUID()) => {
      const path = `${workspaceId}/${folder}/${name}`;
      unwrap(
        await db.storage.from('library').upload(path, blob, {
          contentType: name.endsWith('.glb')
            ? 'model/gltf-binary'
            : name.endsWith('.jpg')
              ? 'image/jpeg'
              : name.endsWith('.json')
                ? 'text/plain'
                : 'image/png',
          upsert: true,
        }),
      );
      return path;
    },
    save: async ({ asset, glb, thumb, note, restore, guard, node }) => {
      const folder = crypto.randomUUID();
      const upload = glb ? await model3d.send(glb, 'edit.glb', folder) : null;
      // A save without its picture still saves (the tile draws one).
      const picture =
        upload && thumb
          ? await model3d.send(thumb, 'edit.png', folder).catch(() => null)
          : null;
      const out = await api('model3dSave', {
        workspaceId,
        ...paneArgs(),
        assetId: asset.id,
        ...(restore ? { restore } : { upload }),
        ...(picture ? { thumb: picture } : {}),
        ...(note ? { note } : {}),
        ...(guard ? { guard: true, ...(node ? { nodeId: node } : {}) } : {}),
      });
      await refresh();
      return out;
    },
    run: async (op, payload) => {
      const request = { ...payload, op, workspaceId, ...paneArgs() };
      const out = await api('model3dRun', request);
      return out;
    },
    result: async (id) => {
      const { job } = await api('status', { id });
      if (job?.status !== 'completed') return { job };
      const row = unwrap(
        await db
          .from('assets')
          .select('*')
          .eq('storage_path', `${job.workspace_id}/${job.id}/output-0`)
          .maybeSingle(),
      );
      const url = row ? await signLink(row.storage_path, 600) : null;
      return { job, asset: row && url ? { ...row, url } : null };
    },
  };
  /** A voice recording's clean up on the open canvas (server/cleanVoice.js):
      `op` quote, start or status, for its node (`nodeId`). The price
      is on the button that starts it. */
  async function cleanVoice(op, payload = {}) {
    const request = { ...payload, op, workspaceId, ...paneArgs() };
    const out = await api('cleanVoice', request);
    // A clip's clean sound (Studio Sound) is a library file of its own,
    // here once the library has it.
    if (
      op === 'status' &&
      out.status === 'completed' &&
      payload.job &&
      !payload.nodeId
    )
      await refresh();
    return out;
  }
  /** Finer edges on a person cut out of a video on the open canvas
      (server/matte.js, VEED on fal.ai): `op` quote, start or status, for
      a clip of a video edit (`nodeId`, `clip`), or link, a mask's. The price is
      on the button that starts it. */
  async function matte(op, payload = {}) {
    const request = { ...payload, op, workspaceId, ...paneArgs() };
    const out = await api('matte', request);
    return out;
  }
  /** Whether finer edges can be started here: an error saying why not
      (before the stretch is made and sent). */
  matte.check = () => {
    if (!editable) throw new Error('Editor access is required.');
  };
  /** The stretch of library video `asset` sent for finer edges (`blob`,
      an MP4 the editor made), put beside the file first: its name. */
  matte.upload = async (asset, blob, { onProgress, signal } = {}) => {
    const id = crypto.randomUUID();
    await uploadLarge(
      'library',
      matteSource(workspaceId, asset, id),
      {
        size: blob.size,
        type: 'video/mp4',
        read: async (o, n) =>
          new Uint8Array(await blob.slice(o, o + n).arrayBuffer()),
      },
      { onProgress, signal },
    );
    return id;
  };
  /** A long video edit's clips on the open canvas (server/videoEdits.js):
      `op` load (the file its node `nodeId` names) or save (`clips`, their
      file's name back). */
  const videoEdits = (op, payload = {}) =>
    api('videoEdit', { op, ...payload, workspaceId, ...paneArgs() });
  // The full-size view: pages and audio open here, and library tiles'
  // full-size button opens any file here.
  const [page, setPage] = useState(null);
  /** Opens a Library file full size, among the files showing there to step
      through. `opened` stays what the view was given, so neither a step nor
      a refresh of the library moves it back. */
  const openAmong = (a, files) =>
    setPage({
      ...a,
      opened: a,
      among: files.filter(opensFull).map((f) => f.id),
    });
  const pageStep = useRef(null);
  // Those files as they are now.
  const pageFiles = useMemo(() => {
    if (!page?.among) return null;
    const byId = new Map(assets.map((a) => [a.id, a]));
    return page.among.map((id) => byId.get(id)).filter(Boolean);
  }, [assets, page?.among]);
  // Where a page in the full view was opened from, for its Fil menu's Back
  // to (FilMenu.jsx).
  const pageFrom = useMemo(() => {
    const [label, icon] =
      view === 'library' && scope === 'starred'
        ? ['Starred', 'star']
        : VIEW_NAMES[view] || ['Home', 'home'];
    return { key: 'view', label, icon };
  }, [view, scope]);
  const [pageExit, pageExited] = useExit(pageFrom);
  /** Runs an edit from the full screen's Edit, outside the canvas: the
      image's marked areas (a mask in the workspace's masks folder) changed
      as described, as a run of its own, which the full view stays open on
      (followEdit) and the Image view lists at the top. An SVG made in code
      runs again in code, as an SVG, with the `marked` copy of its zones
      added to the library as a second reference, and opens in the Code
      view. Returns the run (`{ job }`), true for an SVG, or false when it
      didn't start. */
  async function editImage({
    prompt,
    mask,
    pad,
    model,
    settings,
    fit,
    asset,
    svg,
    marked,
    pictures = [],
    maxCents,
    tool,
    keepDetail,
  }) {
    const job = crypto.randomUUID();
    try {
      let path = null;
      if (mask) {
        path = `${workspaceId}/masks/${crypto.randomUUID()}.png`;
        unwrap(
          await db.storage
            .from('library')
            .upload(path, mask, { contentType: 'image/png' }),
        );
      }
      // An SVG's model is sent the marked copy; an image's has its mask.
      const copy = svg && marked ? (await uploadFiles([marked]))[0] : null;
      // Pictures added to its zones, in the order they're sent.
      const extras = [];
      for (const p of pictures)
        extras.push(
          p instanceof Blob
            ? (
                await uploadFiles([p], project || asset.project_id || null, {
                  quiet: true,
                })
              )[0]
            : p,
        );
      await generate({
        id: job,
        medium: svg ? 'code' : 'image',
        maxCents,
        prompt,
        model: model.id,
        ...settings,
        ...(fit != null ? { fit } : {}),
        references: copy
          ? [asset.id, copy.id]
          : [asset.id, ...extras.map((a) => a.id)],
        ...(path ? { mask: path } : {}),
        // An outpaint's new space around the image.
        ...(pad ? { pad } : {}),
        ...(svg ? {} : { tool: tool || 'inpaint' }),
        ...(keepDetail ? { keepDetail: true } : {}),
        projectId: project || asset.project_id || null,
      });
    } catch (e) {
      fail(e);
      return false;
    }
    if (!svg) return { job };
    setPage(null);
    location.hash = 'code';
    toast('Editing the SVG. It’s at the top of Code.', { quiet: true });
    return true;
  }
  /** The edits already made in the line `asset` is part of: a run's first
      attached file is what it was made from (generation_jobs.refs). */
  async function pastEdits(asset) {
    const runsWhere = async (filter) => {
      const { data, error } = await filter(
        db
          .from('generation_jobs')
          .select('id,refs')
          .eq('workspace_id', workspaceId)
          .eq('medium', 'image')
          .eq('status', 'completed'),
      );
      if (error) throw error;
      return data || [];
    };
    // Up to the picture they started from.
    let root = asset;
    for (let up = 0; up < 12 && jobOf(root); up++) {
      const [run] = await runsWhere((q) => q.eq('id', jobOf(root)));
      const parent = run?.refs?.[0] && assets.find((a) => a.id === run.refs[0]);
      if (!parent) break;
      root = parent;
    }
    const list = [];
    let level = [root];
    for (let depth = 0; depth < 6 && level.length; depth++) {
      const ids = level.map((a) => a.id);
      const runs = await runsWhere((q) => q.overlaps('refs', ids));
      const next = [];
      for (const run of runs) {
        const from = level.find((a) => a.id === run.refs?.[0]);
        const outs = from
          ? assets.filter(
              (a) => !a.archived && a.kind === 'image' && jobOf(a) === run.id,
            )
          : [];
        if (!outs.length) continue;
        list.push({ ref: { job: run.id }, from, label: 'Edit' });
        next.push(...outs);
      }
      level = next;
    }
    return list.slice(-MOST_PAST_EDITS);
  }
  /** How an edit the full view started outside a canvas is going
      (editSetup's `follow`): its run, and the pictures it made. */
  const followEdit = (ref) => {
    const outs = assets
      .filter((a) => !a.archived && jobOf(a) === ref?.job)
      .sort((a, b) => outputIndex(a) - outputIndex(b));
    if (outs.length) return { status: 'done', outs };
    const j = jobs.find((x) => x.id === ref?.job);
    // Finished but not yet in the library: still coming.
    if (!j || ACTIVE.includes(j.status) || j.status === 'completed')
      return { status: 'gen', outs: [] };
    const words = failureWords(j);
    return {
      status: 'failed',
      outs: [],
      error: words ? `${words.title}. ${words.detail}` : j.error || jobLabel(j),
    };
  };
  /** Keeps what Crop or Grid cut from `asset` as new files in its
      project, then shows the Library. Returns whether they were kept.
      `onProgress(sent, total)` hears a large one's bytes go. */
  async function keepEditFiles(
    files,
    asset,
    { onProgress, stay = false } = {},
  ) {
    try {
      await uploadFiles(files, project || asset.project_id || null, {
        of: asset,
        onProgress:
          onProgress && (({ sent, total }) => onProgress(sent, total)),
      });
    } catch (e) {
      fail(e);
      return false;
    }
    if (stay) return true;
    setPage(null);
    location.hash = 'library';
    return true;
  }
  /** A Drive's file (drive.js) saved to this computer: from its link when
      it's public, else from one only this person gets. */
  async function downloadDriveFile(a) {
    try {
      await downloadDrive(a);
    } catch (e) {
      fail(e);
    }
  }
  const openAsset = (asset) => {
    // A Drive's file that can't show here is for downloading.
    if (!opensFull(asset)) return downloadDriveFile(asset);
    // Pages, audio, PDFs and Drive's files have no Create view; they open in
    // the full view.
    if (['code', 'audio', 'pdf', 'file'].includes(asset.kind))
      return setPage(asset);
    setSelected(asset.id);
    location.hash = asset.kind;
  };
  /** Opens `medium`'s Create view with `asset` attached to its prompt: the
      file itself, or a still of it (makeFrom.js), the frame at `time`
      seconds of a video or the view of a model a `viewer` shows. */
  async function makeFrom(asset, medium, { time, viewer, stay = false } = {}) {
    const how = feedOf(asset, medium);
    if (!how) return;
    if (!memberEditable)
      return toast('Viewers can’t generate in this workspace.', {
        bad: true,
      });
    const ref =
      how === 'file'
        ? { key: asset.id, id: asset.id, fresh: true }
        : await task(async () => {
            const still = await stillOf(asset, { time, viewer });
            return {
              ...still,
              key: crypto.randomUUID(),
              kind: 'image',
              url: URL.createObjectURL(still.file),
              from: asset.id,
              fresh: true,
            };
          });
    if (!ref) return;
    setAttached((all) => ({
      ...all,
      [medium]: [...(all[medium] || []).filter((r) => r.key !== ref.key), ref],
    }));
    if (stay) return;
    setPage(null);
    location.hash = medium;
  }
  /** What a Create view's composer opens with, from Reuse prompt. */
  const [promptSeed, setPromptSeed] = useState(null);
  // The tab's title names the view (a canvas names itself while it shows),
  // and goes back to Fil's own when the studio closes.
  useEffect(() => {
    const was = document.title;
    return () => {
      document.title = was;
    };
  }, []);
  useEffect(() => {
    if (view === 'canvas' && canvas) return;
    const named = VIEW_NAMES[view]?.[0] || { canvas: 'Canvas' }[view] || 'Home';
    document.title = tabTitle(fileLink && page ? page.name : null, named);
  }, [view, canvas, fileLink, page?.name]);
  function reusePrompt(item, { stay = false, files = null } = {}) {
    if (!item?.prompt || !['image', 'video', '3d', 'code'].includes(item.kind))
      return;
    setPromptSeed({ medium: item.kind, text: item.prompt });
    // It comes with the files attached to it (a promise of them), in place
    // of any attached there: they're part of its prompt.
    if (files) {
      setAttached((all) => ({ ...all, [item.kind]: [] }));
      files
        .then(async (list) => {
          for (const f of list) await makeFrom(f, item.kind, { stay: true });
        })
        .catch(() => {});
    }
    if (stay) return;
    setPage(null);
    location.hash = item.kind;
  }
  // A library file full screen and the address follow each other
  // (#library/<file>): a link opens it, Back closes it, and opening one is
  // a step Back closes. A file of another workspace of theirs opens there.
  const pagePlaced = useRef(undefined),
    pageAsked = useRef(null);
  const [pageClose, setPageClose] = useState(0);
  useEffect(() => {
    const key = fileLink || '';
    if (key === pagePlaced.current) return;
    if (!fileLink) {
      pagePlaced.current = '';
      // As its ✕ closes it (asking about unsaved Design changes).
      if (page) setPageClose((n) => n + 1);
      return;
    }
    if (loading) return;
    const found = assets.find((a) => a.id === fileLink);
    if (found) {
      pagePlaced.current = key;
      return setPage(found);
    }
    if (pageAsked.current === fileLink) return;
    pageAsked.current = fileLink;
    db.from('assets')
      .select('id,workspace_id')
      .eq('id', fileLink)
      .maybeSingle()
      .then(({ data }) => {
        if (
          data &&
          data.workspace_id !== workspaceId &&
          workspaces.some((w) => w.id === data.workspace_id)
        )
          return setWorkspaceId(data.workspace_id);
        pagePlaced.current = '';
        toast('That file isn’t in your library any more.', { quiet: true });
        setAddress('#' + view);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileLink, loading, assets]);
  useEffect(() => {
    if (pagePlaced.current === undefined) return;
    // Over Home or the Library (not a canvas's).
    const paged = ['studio', 'library'].includes(view);
    const key = paged && page && isId(page.id) ? page.id : '';
    if (key === pagePlaced.current) return;
    const was = pagePlaced.current;
    pagePlaced.current = key;
    // Unless the address has gone to another view (Make from it).
    const here = location.hash.replace(/^#/, '') || 'studio';
    if (here.split('/')[0] !== view) return;
    if (key) return setAddress(`#${view}/${key}`, { push: !was });
    leaveFor('#' + view);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id, view]);
  // The Create view's file and the address follow each other in place
  // (#image/<file>), picking one being no step of its own.
  const pickPlaced = useRef(undefined);
  useEffect(() => {
    if (!pickLink || pickLink === pickPlaced.current || loading) return;
    pickPlaced.current = pickLink;
    if (assets.some((a) => a.id === pickLink && a.kind === view))
      setSelected(pickLink);
    else setAddress('#' + view);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickLink, loading]);
  useEffect(() => {
    if (!medium || loading || (pickLink && pickPlaced.current !== pickLink))
      return;
    const a =
      selected &&
      assets.find((x) => x.id === selected && x.kind === medium && !x.archived);
    const here = location.hash.replace(/^#/, '');
    if (here.split('/')[0] !== medium) return;
    pickPlaced.current = a ? a.id : null;
    setAddress(a ? `#${medium}/${a.id}` : '#' + medium);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, medium, loading]);
  const goLibrary = (s = 'all', p = '') => {
    setScope(s);
    setProject(p);
    location.hash = 'library';
  };

  const accountMenu = (anchor) =>
    openMenu(
      anchor,
      [
        { v: 'settings', label: 'Settings', icon: 'settings', kbd: '⌘,' },
        { v: 'keys', label: 'API keys', icon: 'key' },
        { v: 'trash', label: 'Trash', icon: 'trash' },
        { sep: 1 },
        // The mode and colour theme in a picker of their own.
        {
          v: 'theme',
          label: `${MODES.find((m) => m.id === look.mode)?.name || 'System'} theme`,
          icon: MODES.find((m) => m.id === look.mode)?.icon || 'sun-moon',
          kbd: (
            <>
              {look.tint !== 'fil' && themeById(look.tint).name}
              <Icon name="chev-r" />
            </>
          ),
        },
      ],
      (v) => {
        if (v === 'settings') openSettings();
        if (v === 'keys') openSettings('keys');
        if (v === 'trash') goLibrary('trash');
        if (v === 'theme') openTheme(anchor);
      },
    );

  /* ---------- keys ---------- */
  useEffect(() => {
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdk((o) => !o);
        return;
      }
      // Settings, as on a Mac (⌘,).
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key === ',' &&
        !e.shiftKey &&
        !e.altKey
      ) {
        e.preventDefault();
        openSettings();
        return;
      }
      if (e.key === 'Escape') setSideOpen(false);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
      if (document.querySelector('.scrim.on')) return;
      if (view === 'canvas') return; // the canvas owns single-key shortcuts
      const k = e.key.toLowerCase();
      const to = {
        h: 'studio',
        i: 'image',
        v: 'video',
        m: '3d',
        o: 'code',
        c: 'canvas',
        t: 'chat',
        l: 'library',
      }[k];
      if (to) location.hash = to;
      else if (k === '/' && medium) {
        e.preventDefault();
        document.querySelector('.composer textarea')?.focus();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [view, medium]);
  useEffect(() => setSideOpen(false), [view, board]);

  /* ---------- derived ---------- */
  // Canvases outside any project; the rest are in theirs (its page, and
  // Home's cards name it).
  const loose = recent.filter((c) => !projectOf(c));
  // A sidebar list's first three rows, plus any row that's open further down;
  // Show more lists the rest.
  const firstFew = (key, list, keep) => {
    const all = unfolded.has(key);
    const rows = all ? list : list.filter((x, i) => i < 3 || keep(x));
    const toggle = (all ? list.length > 3 : rows.length < list.length) && (
      <button
        type="button"
        key="more"
        className="si lv-side-more"
        aria-expanded={all}
        data-rtip={all ? 'Show less' : 'Show more'}
        onClick={() => unfold(key)}
      >
        <Icon name={all ? 'chev-u' : 'dots'} />
        {all ? 'Show less' : 'Show more'}
      </button>
    );
    return [rows, toggle];
  };
  // A sidebar section's heading: clicking it folds the section's rows away.
  const sideHead = (key, name, add, drop) => (
    <div className="side-label" {...drop}>
      <button
        type="button"
        className="lv-sec-tg"
        aria-expanded={!shut.has(key)}
        onClick={() => shutSection(key)}
      >
        {name}
        <Icon name="chev-r" />
      </button>
      {add}
    </div>
  );
  const canvasRow = (c) => (
    <a
      key={c.id}
      className={
        'si cvs' +
        (view === 'canvas' && board === c.id ? ' on' : '') +
        (dragging?.id === c.id ? ' lv-lifted' : '')
      }
      href={canvasHash(c.id)}
      data-rtip={c.name}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        setBoard(c.id);
      }}
      onContextMenu={
        memberEditable
          ? (e) => {
              e.preventDefault();
              canvasMenu(e.currentTarget, c);
            }
          : undefined
      }
      {...canvasDrag(c)}
    >
      <span className="board-sw" style={boardStyle(c, swatch(c.id))} />
      <span className="lv-ellipsis">{c.name}</span>
    </a>
  );
  const projectRow = (p) => {
    const inside = recent.filter((c) => projectOf(c) === p.id);
    // Its mark: a tile holding up to three of its canvases, then its
    // images, stacked like cards; a folder while it holds neither.
    const stack = [
      ...inside.map((c) => boardStyle(c, swatch(c.id))),
      ...live
        .filter(
          (a) =>
            a.project_id === p.id && a.kind === 'image' && (a.thumb || a.url),
        )
        .map((a) => ({
          backgroundImage: `url("${a.thumb || a.url}")`,
        })),
    ].slice(0, 3);
    return (
      <div
        key={p.id}
        className={'lv-proj' + (dropOn === p.id ? ' lv-drop' : '')}
        {...canvasDrop(p.id)}
      >
        <a
          className={
            'si cvs' +
            (view === 'library' && project === p.id ? ' on' : '') +
            // Marks the project of the open canvas, which has no row
            // of its own here.
            (view === 'canvas' && boardProject === p.id ? ' lv-holds' : '')
          }
          href="#library"
          data-rtip={p.name}
          onClick={() => {
            setProject(p.id);
            setScope('all');
          }}
          onContextMenu={
            mayDeleteProject(p)
              ? (e) => {
                  e.preventDefault();
                  projectMenu(e.currentTarget, p);
                }
              : undefined
          }
        >
          <span className="lv-pstack" aria-hidden="true">
            {stack.length ? (
              stack.map((style, k) => (
                <span key={k} className="board-sw" style={style} />
              ))
            ) : (
              <Icon name="folder" />
            )}
          </span>
          <span className="lv-ellipsis">{p.name}</span>
          <span className="count">
            {live.filter((a) => a.project_id === p.id).length}
          </span>
        </a>
      </div>
    );
  };
  // The full screen's Edit tab, for editors.
  const imageEdit = editable
    ? editSetup({
        capabilities,
        onSubmit: editImage,
        pastEdits,
        addsPictures: true,
        picturesFrom: {
          images: assets
            .filter((a) => a.kind === 'image' && a.url && !isSvgAsset(a))
            .sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
        },
        readText: (a) => api('pictureText', { workspaceId, assetId: a.id }),
        follow: followEdit,
        onFiles: keepEditFiles,
        fileMax: FILE_MAX,
        imports: memberEditable,
        toast,
      })
    : null;
  // And its Design tab, for a page or SVG outside a canvas: each save is a
  // new file in the library.
  const designSetup = editable
    ? {
        library: assets,
        onSave: async (o) => {
          const out = await saveDesign(o);
          if (!out?.moved)
            toast('Saved as a new version in your library', { quiet: true });
          return out;
        },
        // Its earlier versions, which the Library doesn't list: the files
        // it was made from, back to where it was made (a site's design
        // system or data starts there, not at its page's).
        history: {
          load: async (asset) => {
            const got = await loadVersions(asset);
            const made = got.findIndex((r) => r.kind === 'create');
            return made >= 0 ? got.slice(0, made + 1) : got;
          },
          assetOf,
          nameOf,
        },
      }
    : null;
  // And its Star, Upscale and Remove background, outside the canvas: the
  // last two ask first, then show their run at the top of the Image view.
  const { upscaleMenu, cutoutMenu } = useImageTools({
    capabilities,
    generate,
    task,
    toast,
    show: () => {
      setPage(null);
      location.hash = 'image';
    },
  });
  // Where each file shows on a canvas, for project pages and Open in
  // canvas: read again each time the library or a medium's view opens, and
  // the command menu, so its files are each one's newest version (no older
  // ones from a version history).
  const browsing = view === 'library' || !!medium || cmdk;
  const [visit, setVisit] = useState(0);
  // The first is the one the studio opens on: read once, not again at once.
  const firstVisit = useRef(true);
  useEffect(() => {
    if (firstVisit.current) firstVisit.current = false;
    else if (browsing) setVisit((v) => v + 1);
  }, [browsing, view]);
  const canvasIndex = useCanvasFiles(browsing ? canvases : [], visit);
  // The Library lists each file as it is now: older versions are in its
  // version history (the Design tab's, the full view's).
  const older = useMemo(
    () => olderVersions(assets, lineage, canvasIndex.nodes),
    [assets, lineage, canvasIndex.nodes],
  );
  const live = assets.filter((a) => !a.archived && !older.has(a.id));
  // Each file's versions, which a long document's node follows to the one
  // the Library lists (longDocs.js newestVersion).
  const docVersions = useMemo(
    () => fileVersions(assets, lineage),
    [assets, lineage],
  );
  /** Opens the canvas showing `asset`, on its node: the one at `spot`
      ({ canvas, node }) when given, else the first that uses it. */
  function openInCanvas(asset, spot) {
    const at =
      spot ||
      canvasesOf(canvasIndex, asset)[0] ||
      usesOf(canvasIndex, asset)[0];
    if (!at) return;
    setPage(null);
    setBoard(at.canvas);
    setFocusNode(at.node);
  }
  const inCanvas = (a) =>
    canvasesOf(canvasIndex, a).length ? () => openInCanvas(a) : null;
  /** Opens `asset` on a canvas: the one showing it, else a new canvas named
      after it, holding it. */
  function openOnCanvas(asset) {
    if (inCanvas(asset)) return openInCanvas(asset);
    if (!memberEditable)
      return toast('Viewers can’t create canvases.', {
        bad: true,
      });
    // A prompt-long name ends at a word, without its comma.
    let name = (asset.name || KLABEL[asset.kind]).replace(
      /\.[a-z0-9]{2,5}$/i,
      '',
    );
    if (name.length > 60)
      name = name
        .slice(0, 60)
        .replace(/\s+\S*$/, '')
        .replace(/[\s,.;:–—-]+$/, '');
    task(() =>
      createCanvas(null, {
        file: asset,
        name,
        hint: 'Opened on a new canvas',
      }),
    );
  }
  /** A Fil library item (`add`, libraryAdds.js addOf's) put on canvas
      `where` (its id), or on a new canvas named after it: it waits until
      that canvas opens, then lands as a pasted link does. */
  function addFromLibrary(add, where) {
    if (!add) return;
    if (!memberEditable)
      return toast('Viewers can’t add to canvases.', { bad: true });
    queueCanvasAdd(add);
    if (where && where !== 'new') {
      setPage(null);
      setBoard(where);
    } else
      task(() =>
        createCanvas(null, {
          name: String(add.name || 'From the Fil library').replace(
            /\.svg$/,
            '',
          ),
        }),
      );
  }
  const recentCanvases = useMemo(
    () =>
      [...canvases]
        .sort((a, b) =>
          String(b.updated_at || b.created_at || '').localeCompare(
            String(a.updated_at || a.created_at || ''),
          ),
        )
        .slice(0, 12),
    [canvases],
  );
  /** An image's edit tool picked on its tile, but Remove background and
      Upscale (each pane asks about those at the button): Split into layers
      opens it on its canvas, or a new one, where its layers are kept; the
      rest open it full screen on that tool. */
  function editOn(a, tool) {
    if (tool !== 'layers') return setPage({ ...a, editTool: tool });
    if (!memberEditable) return;
    setEditFile({ id: a.id, tool });
    openOnCanvas(a);
  }
  const fullTools = {
    inCanvas,
    starred: (a) => stars.includes(a.id),
    star: (a) => task(() => favorite(a)),
    ...(memberEditable
      ? {
          upscale: (el, a) => upscaleMenu(el, a, project),
          cutout: (el, a) => cutoutMenu(el, a, project),
          make: makeFrom,
        }
      : {}),
  };
  /** A library file's options, on its tile (right-click): open it, on its
      canvas too, and star it. */
  const fileMenu = (e, a, files) =>
    openMenu(
      { x: e.clientX, y: e.clientY },
      [
        { v: 'open', label: 'Open', icon: 'expand' },
        ...(inCanvas(a)
          ? [{ v: 'canvas', label: 'Open in canvas', icon: 'canvas' }]
          : []),
        {
          v: 'star',
          label: stars.includes(a.id) ? 'Unstar' : 'Star',
          icon: 'star',
        },
      ],
      (v) => {
        if (v === 'open')
          opensFull(a) ? openAmong(a, files) : downloadDriveFile(a);
        if (v === 'canvas') openInCanvas(a);
        if (v === 'star') fullTools.star(a);
      },
    );
  // What the details beside a file in the full view offer (FileDetails.jsx).
  const fileActs = {
    ...fullTools,
    ...(memberEditable
      ? {
          onCanvas: openOnCanvas,
          reuse: reusePrompt,
          edit: (a) => {
            setSelected(a.id);
            setModal('edit');
          },
          // Closed as by its ✕, since it's gone from the library.
          trash: (a) => {
            setPageClose((n) => n + 1);
            task(() => archive(a));
          },
        }
      : {}),
  };
  /** Starts a chat from Chat home: a canvas of its own (untitled, so the
      chat's first reply names it), its first message, then the big chat.
      Returns whether it started. */
  async function startChat(text) {
    if (!memberEditable) return false;
    try {
      const canvasId = crypto.randomUUID(),
        chatId = crypto.randomUUID();
      // The server makes the canvas with the first message, so a message
      // that can't be sent leaves no empty canvas behind.
      const out = await api('chat', {
        workspaceId,
        canvasId,
        chatId,
        messageId: crypto.randomUUID(),
        text,
        newCanvas: true,
        // For what day it is here.
        tz: hereZone(),
      });
      if (out.canvas) {
        setCanvases((list) =>
          list.some((x) => x.id === out.canvas.id)
            ? list
            : [...list, out.canvas],
        );
        // As createCanvas: a refresh under way read the list without it.
        epoch.current++;
        refresh().catch(fail);
      }
      location.hash = canvasHash(canvasId, chatId);
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }
  /** Renames canvas `c` (the server writes canvas names), at once here. */
  function renameCanvas(c, name) {
    const was = c.name;
    const put = (n) =>
      setCanvases((list) =>
        list.map((x) => (x.id === c.id ? { ...x, name: n } : x)),
      );
    put(name);
    api('renameCanvas', { canvasId: c.id, name }).catch((e) => {
      put(was);
      fail(e);
    });
  }
  // An open canvas sits under its project, or Drafts; each goes there.
  const canvasHome = canvas && projectOf(canvas);
  const crumbs =
    view === 'studio'
      ? ['Home']
      : view === 'chat'
        ? ['Chat']
        : view === 'agents'
          ? ['Agents']
          : view === 'canvas'
            ? canvas
              ? [
                  canvasHome
                    ? {
                        label: projects.find((p) => p.id === canvasHome).name,
                        go: () => {
                          setProject(canvasHome);
                          setScope('all');
                          location.hash = 'library';
                        },
                      }
                    : {
                        label: 'Drafts',
                        go: () => {
                          setHomeTab('canvases');
                          location.hash = 'studio';
                        },
                      },
                  ...(linkedCanvas.chat != null
                    ? [
                        {
                          label: canvas.name,
                          go: () => (location.hash = canvasHash(canvas.id)),
                        },
                        'Chat',
                      ]
                    : [
                        {
                          label: canvas.name,
                          rename:
                            editable && ((name) => renameCanvas(canvas, name)),
                        },
                      ]),
                ]
              : linkTrashed
                ? [
                    { label: 'Trash', go: () => goLibrary('trash') },
                    linkTrashed.name,
                  ]
                : [
                    'Canvas',
                    linkError
                      ? 'Unavailable'
                      : linkedCanvas.id
                        ? (canvasLink?.id === linkedCanvas.id &&
                            canvasLink.name) ||
                          'Opening…'
                        : 'No canvas yet',
                  ]
            : medium
              ? [
                  {
                    image: 'Image',
                    video: 'Video',
                    '3d': '3D',
                    code: 'Code',
                  }[medium],
                ]
              : [
                  'Library',
                  ...(project
                    ? [
                        projects.find((p) => p.id === project)?.name ||
                          'Project',
                      ]
                    : scope === 'starred'
                      ? ['Starred']
                      : scope === 'trash'
                        ? ['Trash']
                        : []),
                ];
  // The runs the panes show: the server's, and ahead of them those still
  // starting here.
  const shownJobs = useMemo(() => {
    const here = starting.filter(
      (s) => s.workspace_id === workspaceId && !jobs.some((j) => j.id === s.id),
    );
    return here.length ? [...here, ...jobs] : jobs;
  }, [starting, jobs, workspaceId]);
  const shared = {
    user,
    workspaceId,
    workspace,
    assets,
    jobs: shownJobs,
    projects,
    stars,
    editable,
    capabilities,
    nameOf,
    pickFiles,
    dropFiles,
    importVideo,
    task,
    toast,
    fail,
    // A file's edit tools, on its tile.
    editOn,
  };

  const content = (
    <div
      className={'view on lv-app' + (view === 'canvas' ? ' rail' : '')}
      id="v-app"
    >
      <aside className={'side' + (sideOpen ? ' open' : '')} id="side">
        <div className="ws">
          <a className="ws-btn" href="#studio" data-rtip="Fil">
            <span className="ws-av ws-logo">
              <FilMark />
            </span>
            <span className="lv-ellipsis">Fil</span>
          </a>
          <button
            type="button"
            className="icon-btn"
            aria-label="Search"
            data-tip="Search"
            data-key="⌘ K"
            onClick={() => setCmdk(true)}
          >
            <Icon name="search" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="New canvas"
            data-tip="New canvas"
            onClick={newCanvas}
          >
            <Icon name="compose" />
          </button>
        </div>
        {/* The tools (Chat, Image, Video, 3D, Code) open from Home, which
            stays lit while you're in one. */}
        <a
          className={
            'si' +
            (view === 'studio' ||
            ['chat', 'image', 'video', '3d', 'code'].includes(view)
              ? ' on'
              : '')
          }
          href="#studio"
          data-rtip="Home"
        >
          <Icon name="home" />
          Home
          <kbd>H</kbd>
        </a>
        <a
          className={
            'si' +
            (view === 'library' && scope === 'all' && !project ? ' on' : '')
          }
          href="#library"
          data-rtip="Library"
          onClick={() => {
            setScope('all');
            setProject('');
          }}
        >
          <Icon name="grid" />
          Library
          {/* Blank while the library loads, as its grid's count is. */}
          <span className="count">{loading ? '' : live.length}</span>
        </a>
        <a
          className={
            'si' + (view === 'library' && scope === 'starred' ? ' on' : '')
          }
          href="#library"
          data-rtip="Starred"
          onClick={() => {
            setScope('starred');
            setProject('');
          }}
        >
          <Icon name="star" />
          Starred
          <span className="count">
            {live.filter((a) => stars.includes(a.id)).length}
          </span>
        </a>
        <a
          className={'si' + (view === 'agents' ? ' on' : '')}
          href="#agents"
          data-rtip="Agents"
        >
          <Icon name="bot" />
          Agents
        </a>
        {sideHead(
          'canvases',
          'Canvases',
          memberEditable && (
            <button
              type="button"
              className="icon-btn"
              style={{ width: 20, height: 20 }}
              aria-label="New canvas"
              data-tip="New canvas"
              onClick={() => {
                shutSection('canvases', false);
                newCanvas();
              }}
            >
              <Icon name="plus" style={{ width: 13, height: 13 }} />
            </button>
          ),
          canvasDrop(''),
        )}
        <div className="lv-side-list">
          {
            <>
              <div
                className={
                  'lv-side-group' +
                  (dropOn === '' ? ' lv-drop' : '') +
                  (shut.has('canvases') ? ' lv-shut' : '')
                }
                {...canvasDrop('')}
              >
                {(() => {
                  const [rows, more] = firstFew(
                    'canvases',
                    loose,
                    (c) => view === 'canvas' && board === c.id,
                  );
                  return [...rows.map((c) => canvasRow(c)), more];
                })()}
                {/* Rows stand in for the canvases until they've loaded. */}
                {loading &&
                  !loose.length &&
                  SIDE_WAIT.map((w) => (
                    <span
                      key={w}
                      className="si cvs lv-side-wait"
                      aria-hidden="true"
                    >
                      <span className="board-sw lv-sk" />
                      <i className="lv-sk" style={{ width: w }} />
                    </span>
                  ))}
                {!loading && !loose.length && (
                  <p className="lv-side-empty">
                    {!canvases.length
                      ? 'No canvases yet.'
                      : dragging && projectOf(dragging)
                        ? 'Drop here to take it out of its project.'
                        : 'Every canvas is in a project.'}
                  </p>
                )}
              </div>
              {(projects.length > 0 || memberEditable) &&
                sideHead(
                  'projects',
                  'Projects',
                  memberEditable && (
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 20, height: 20 }}
                      aria-label="New project"
                      data-tip="New project"
                      onClick={() => {
                        shutSection('projects', false);
                        setModal('project');
                      }}
                    >
                      <Icon name="plus" style={{ width: 13, height: 13 }} />
                    </button>
                  ),
                )}
              <div
                className={
                  'lv-sec-rows' + (shut.has('projects') ? ' lv-shut' : '')
                }
              >
                {(() => {
                  const [rows, more] = firstFew(
                    'projects',
                    projects,
                    (p) =>
                      (view === 'canvas' && boardProject === p.id) ||
                      (view === 'library' && project === p.id),
                  );
                  return [...rows.map(projectRow), more];
                })()}
              </div>
            </>
          }
        </div>
        <div className="side-foot">
          <button
            type="button"
            className="me"
            onClick={(e) => accountMenu(e.currentTarget)}
            data-rtip={displayName}
          >
            <Avatar
              name={displayName}
              src={myAvatar}
              className="avatar lv-av"
              color={peerColor(user.id)}
            />
            <span className="lv-ellipsis">{displayName}</span>
            <Icon
              name="dots"
              style={{ marginLeft: 'auto', color: 'var(--fg-4)' }}
            />
          </button>
        </div>
      </aside>
      <div
        className="side-scrim"
        aria-hidden="true"
        onClick={() => setSideOpen(false)}
      />
      <main className="main">
        <header className="top">
          <button
            type="button"
            className="icon-btn side-toggle"
            aria-label="Menu"
            onClick={() => setSideOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <div className="crumbs">
            {crumbs
              .map((c) => (typeof c === 'string' ? { label: c } : c))
              .map((c, i) =>
                i === crumbs.length - 1 ? (
                  <CrumbTitle
                    key={canvas?.id || i}
                    name={c.label}
                    onRename={c.rename}
                  />
                ) : (
                  <span key={i} className="lv-crumb">
                    {c.go ? (
                      <button
                        type="button"
                        className="lv-crumb-go"
                        onClick={c.go}
                      >
                        {c.label}
                      </button>
                    ) : (
                      <span>{c.label}</span>
                    )}
                    <Icon name="chev-r" />
                  </span>
                ),
              )}
          </div>
          <div className="top-r">
            <button
              type="button"
              className="search-btn"
              onClick={() => setCmdk(true)}
            >
              <Icon name="search" />
              <span>Search or run a command</span>
              <kbd>⌘K</kbd>
            </button>
            {/* Until there's a key, the way to add one. */}
            {capabilities?.providers &&
              !Object.values(capabilities.providers).some(Boolean) && (
                <button
                  type="button"
                  className="btn btn-primary lv-add-key"
                  onClick={() => openSettings('keys')}
                >
                  <Icon name="key" />
                  Add an API key
                </button>
              )}
            <div
              ref={setCanvasActionsHost}
              className="lv-canvas-actions-host"
            />
          </div>
        </header>
        <CanvasPane
          on={canvasOn}
          {...shared}
          renameCanvas={(name) => canvas && renameCanvas(canvas, name)}
          favorite={(a) => task(() => favorite(a))}
          uploadDrive={uploadDrive}
          // One image of a node's gallery (or a Drive's files, a list), to
          // the trash or back from it.
          trashAsset={async (a, on) => {
            try {
              unwrap(
                await db
                  .from('assets')
                  .update({ archived: on })
                  .in(
                    'id',
                    (Array.isArray(a) ? a : [a]).map((x) => x.id),
                  ),
              );
              await refresh();
              return true;
            } catch (e) {
              fail(e);
              return false;
            }
          }}
          active={view === 'canvas'}
          actionsHost={canvasActionsHost}
          commands={canvasCommands}
          loading={
            loading ||
            listing ||
            Boolean(linkedCanvas.id && !linkReady && !linkError)
          }
          linkError={linkError}
          opening={
            canvasLink?.id === linkedCanvas.id ? canvasLink.name : undefined
          }
          openingId={linkedCanvas.id}
          retryLink={() => retryCanvasLink((n) => n + 1)}
          trashed={
            linkTrashed && {
              name: linkTrashed.name,
              at: linkTrashed.deleted_at,
              can: mayDelete(linkTrashed),
              restore: () =>
                task(() => binCanvas(linkTrashed, false, { reopen: true })),
              openTrash: () => goLibrary('trash'),
            }
          }
          canvas={canvas}
          // The big chat (#canvas/<id>/chat): the canvas with its chat
          // docked beside it.
          chatLink={linkedCanvas.chat}
          // A screen over it (#canvas/<id>/video/<node>, canvasLinks.js),
          open={linkedCanvas.open || null}
          roleKnown={!!memberRole}
          canvases={canvases}
          members={members}
          collaborationEpoch={workspace?.collaboration_epoch}
          openCanvas={setBoard}
          newCanvas={newCanvas}
          snapshots={snaps}
          saveSnapshot={saveSnapshot}
          setThumbnail={
            thumbing ? (node) => task(() => setThumbnail(canvas, node)) : null
          }
          saveSettings={
            styling
              ? (patch) => task(() => setCanvasSettings(canvas, patch))
              : null
          }
          focusNode={focusNode}
          focusNodeDone={() => setFocusNode(null)}
          designNode={designNode}
          designNodeDone={() => setDesignNode(null)}
          editFile={editFile}
          editFileDone={() => setEditFile(null)}
          duplicateCanvas={
            memberEditable ? (c) => task(() => createCanvas(c)) : null
          }
          deleteCanvas={
            canvas && mayDelete(canvas) ? () => setBinAsk({ canvas }) : null
          }
          generate={generate}
          captions={captions}
          cleanVoice={cleanVoice}
          eyeContact={null}
          matte={matte}
          videoImport={editable ? videoImport : null}
          // A trim of a video brought in is kept as large as it was
          // (videoLinks.js trimMax).
          importTrims={memberEditable}
          videoRead={videoRead}
          videoClips={videoClips}
          videoTranslate={videoTranslate}
          model3d={editable ? model3d : null}
          videoEdits={videoEdits}
          vary={planVariations}
          planNodes={planNodes}
          pageImagePrompts={pageImagePrompts}
          editPage={editPage}
          saveDesign={saveDesign}
          docVersions={docVersions}
          loadVersions={loadVersions}
          assetOf={assetOf}
          createCode={createCode}
          reviewRun={reviewRun}
          openAsset={openAsset}
        />
        {medium && (
          <CreatePane
            {...shared}
            key={medium}
            medium={medium}
            older={older}
            loading={loading}
            selected={selected}
            setSelected={setSelected}
            project={project}
            generate={generate}
            imageEdit={imageEdit}
            design={designSetup}
            inCanvas={inCanvas}
            refs={attached[medium] || []}
            setRefs={(next) =>
              setAttached((all) => ({
                ...all,
                [medium]:
                  typeof next === 'function' ? next(all[medium] || []) : next,
              }))
            }
            makeFrom={memberEditable ? makeFrom : null}
            openOnCanvas={memberEditable ? openOnCanvas : null}
            seed={promptSeed}
            takeSeed={() => setPromptSeed(null)}
            upload={(files, target) =>
              uploadFiles(files, target, { quiet: true })
            }
            favorite={(a) => task(() => favorite(a))}
            archive={(a) => task(() => archive(a))}
            displayName={displayName}
            edit={(a) => {
              setSelected(a.id);
              setModal('edit');
            }}
            cancel={(j) =>
              task(async () => {
                await api('cancel', { id: j.id });
                await refresh();
              })
            }
            retry={(j) =>
              task(async () => {
                await api('status', { id: j.id });
                await refresh();
              })
            }
          />
        )}
        {view === 'studio' && (
          <HomePane
            key={workspaceId}
            tab={homeTab}
            setTab={setHomeTab}
            loading={loading}
            canvases={canvases}
            projects={projects}
            assets={assets}
            editable={editable}
            projectOf={projectOf}
            snaps={snaps}
            saveSnapshot={saveSnapshot}
            openCanvas={setBoard}
            showProject={(id) => {
              setProject(id);
              setScope('all');
            }}
            newCanvas={newCanvas}
            newProject={() => setModal('project')}
            canvasDrag={canvasDrag}
            canvasDrop={canvasDrop}
            canvasMenu={canvasMenu}
            projectMenu={projectMenu}
            mayDeleteProject={mayDeleteProject}
            dropOn={dropOn}
            swatch={swatch}
          />
        )}
        {view === 'agents' && <AgentsPane toast={toast} fail={fail} />}
        {view === 'chat' && (
          <ChatHome
            key={workspaceId}
            workspaceId={workspaceId}
            loading={loading}
            canvases={canvases}
            assets={assets}
            snaps={snaps}
            nameOf={nameOf}
            editable={editable}
            capabilities={capabilities}
            startChat={startChat}
            swatch={swatch}
          />
        )}
        {view === 'library' && (
          <LibraryPane
            {...shared}
            generate={generate}
            canvasIndex={canvasIndex}
            older={older}
            versionsKnown={canvases.every((c) => canvasIndex.ready.has(c.id))}
            openInCanvas={openInCanvas}
            loading={loading}
            scope={scope}
            setScope={setScope}
            recentCanvases={recentCanvases}
            addToCanvas={addFromLibrary}
            kind={libKind}
            setKind={setLibKind}
            source={libSource}
            setSource={setLibSource}
            search={search}
            setSearch={setSearch}
            project={projects.find((p) => p.id === project)}
            clearProject={() => setProject('')}
            canvases={canvases.filter(
              (c) => project && projectOf(c) === project,
            )}
            binned={binned}
            trash={{
              can: mayDelete,
              restore: (c) => task(() => binCanvas(c, false)),
            }}
            // A canvas in the Trash keeps its deleted nodes inside it.
            nodes={
              binnedNodes &&
              binnedNodes.filter(
                (r) => !binned.some((c) => c.id === r.canvas_id),
              )
            }
            nodeTrash={{
              canvasName: (id) =>
                canvasRows.find((c) => c.id === id)?.name || 'A canvas',
              can: () => memberEditable,
              erasable: (r) => canEraseNode(memberRole, r, user.id),
              restore: (r) => task(() => restoreNode(r)),
              erase: (r) =>
                setEraseAsk({
                  nodes: [r],
                  bytes: assets
                    .filter((a) => a.trashed_with === r.id)
                    .reduce((t, a) => t + (a.size_bytes || 0), 0),
                }),
            }}
            filing={filing}
            snaps={snaps}
            saveSnapshot={saveSnapshot}
            openCanvas={setBoard}
            canvasDrag={canvasDrag}
            canvasDrop={canvasDrop}
            canvasMenu={canvasMenu}
            fileMenu={fileMenu}
            dropOn={dropOn}
            swatch={swatch}
            // A Drive's file is downloaded; the rest open full size.
            full={(a, files) =>
              opensFull(a) ? openAmong(a, files) : downloadDriveFile(a)
            }
            star={fullTools.star}
            makeFrom={memberEditable ? makeFrom : null}
            restore={(a) => task(() => archive(a))}
            erase={memberEditable ? setEraseAsk : null}
          />
        )}
      </main>
      {page && (
        <DesignExit.Provider value={pageExit}>
          <Guarded
            dialog={FullView}
            asset={page.opened || assets.find((a) => a.id === page.id) || page}
            // Named as files, without a node's gaps between them.
            items={pageFiles}
            groupOf={pageFiles ? () => null : undefined}
            // The address and the tab's title go to where stepping stops.
            onPlace={({ asset: a }) => {
              clearTimeout(pageStep.current);
              if (page.among && a.id !== page.id)
                pageStep.current = setTimeout(
                  () =>
                    setPage((p) =>
                      p?.among === page.among
                        ? { ...a, opened: p.opened, among: p.among }
                        : p,
                    ),
                  PAGE_STEP_WAIT,
                );
            }}
            // Opened on an edit tool from a tile (`editOn`).
            editing={!!page.editTool}
            tool={page.editTool}
            edit={imageEdit}
            design={designSetup}
            tools={fullTools}
            // Beside a picture, clip, model, sound or PDF, as the Create
            // views showed them; a page has Design and its versions.
            details={(a) =>
              a.kind === 'code' ? null : (
                <FileDetails
                  asset={a}
                  job={shownJobs.find((j) => j.id === jobOf(a))}
                  project={projects.find((p) => p.id === a.project_id)?.name}
                  acts={fileActs}
                />
              )
            }
            closeAsk={pageClose}
            onClose={() => {
              setPage(null);
              pageExited();
            }}
          />
        </DesignExit.Provider>
      )}
      <input
        ref={upload}
        type="file"
        multiple
        accept={`image/png,image/jpeg,image/webp,image/gif,image/svg+xml,video/mp4,video/webm,${AUDIO_ACCEPT},.glb,.html,.htm,text/html,.pdf,application/pdf`}
        hidden
        onChange={(e) => {
          const files = [...e.target.files];
          const done = uploadDone.current;
          uploadDone.current = null;
          e.target.value = '';
          if (files.length) dropFiles(files, done);
        }}
      />
      {cmdk && (
        <Guarded
          dialog={CommandMenu}
          close={() => setCmdk(false)}
          canvases={recent}
          canvasIndex={canvasIndex}
          snaps={snaps}
          projectName={(c) =>
            projects.find((p) => p.id === projectOf(c))?.name || 'Drafts'
          }
          assets={live}
          editable={memberEditable}
          // The open canvas's own commands, as it stands when ⌘K opens.
          canvas={view === 'canvas' ? canvasCommands.current : null}
          run={(c) => {
            setCmdk(false);
            // The canvas's own commands (video edits, the video editor's).
            if (c.cmd) canvasCommands.current?.run?.(c.cmd);
            if (c.go) location.hash = c.go;
            if (c.canvas) {
              setBoard(c.canvas);
              if (c.node) {
                setPage(null);
                setFocusNode(c.node);
              }
            }
            if (c.asset) openAsset(c.asset);
            if (c.scope) goLibrary(c.scope);
            if (c.act === 'new') newCanvas();
            if (c.act === 'upload') pickFiles();
            if (c.act === 'project') setModal('project');
            if (c.act === 'keys') openSettings('keys');
            if (c.act === 'settings') openSettings();
            if (c.act === 'theme') openTheme();
          }}
        />
      )}
      {modal === 'project' && (
        <Modal
          title={'New project'}
          onClose={() => setModal(null)}
          onSubmit={(form) => {
            const name = form.get('name').trim();
            task(async () => {
              const p = unwrap(
                await db
                  .from('projects')
                  .insert({
                    workspace_id: workspaceId,
                    name,
                    created_by: user.id,
                  })
                  .select()
                  .single(),
              );
              await refresh();
              goLibrary('all', p.id);
              setModal(null);
            });
          }}
          footer={
            <>
              <button
                type="button"
                className="btn"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button className="btn btn-primary" disabled={busy}>
                {'Create project'}
              </button>
            </>
          }
        >
          <div className="field">
            <label htmlFor="newName">Name</label>
            <input
              className="input"
              id="newName"
              name="name"
              required
              maxLength={100}
              placeholder={'Spring campaign'}
            />
          </div>
          <p className="lv-note">
            Projects group canvases and files. New uploads and generations can
            go straight into one.
          </p>
        </Modal>
      )}
      {/* Settings, on a section (settingsSections.js). */}
      {modal === 'settings' && (
        <Guarded
          dialog={Settings}
          section={settingsAt}
          workspaceId={workspaceId}
          onClose={() => setModal(null)}
        />
      )}
      {eraseAsk && (
        <Guarded
          dialog={DeleteForever}
          {...eraseAsk}
          // Where each of these files is still used, by canvas.
          uses={eraseAsk.files
            ?.map((a) => ({
              name: a.name,
              places: canvasesIn(usesOf(canvasIndex, a))
                .map((id) => canvases.find((c) => c.id === id)?.name)
                .filter(Boolean),
            }))
            .filter((u) => u.places.length)}
          nodeCount={binnedNodes?.length || 0}
          busy={busy}
          close={() => setEraseAsk(null)}
          empty={emptyTrash}
          confirm={() => {
            const what = eraseAsk;
            setEraseAsk(null);
            task(() => erase(what));
          }}
        />
      )}
      {binAsk && (
        <Guarded
          dialog={DeleteCanvas}
          {...binAsk}
          jobs={jobs}
          busy={busy}
          close={() => setBinAsk(null)}
          confirm={() => {
            const { canvas: c, forever } = binAsk;
            setBinAsk(null);
            task(() => (forever ? eraseCanvas(c) : binCanvas(c, true)));
          }}
        />
      )}
      {projectAsk && (
        <Guarded
          dialog={DeleteProject}
          project={projectAsk}
          canvases={
            canvases.filter((c) => projectOf(c) === projectAsk.id).length
          }
          files={live.filter((a) => a.project_id === projectAsk.id).length}
          busy={busy}
          close={() => setProjectAsk(null)}
          confirm={() => {
            const p = projectAsk;
            setProjectAsk(null);
            task(() => deleteProject(p));
          }}
        />
      )}
      {quoteApproval && (
        <Modal
          top
          center
          title={quoteApproval.ask?.title || 'Start this run?'}
          onClose={() => quoteApproval.resolve(false)}
        >
          {quoteApproval.ask?.points ? (
            <ul className="lv-ask-points">
              {quoteApproval.ask.points.map(([icon, text]) => (
                <li key={text}>
                  <Icon name={icon} />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          ) : (
            quoteApproval.ask?.detail && <p>{quoteApproval.ask.detail}</p>
          )}
          <p>
            This {quoteApproval.ask?.what || 'run'} costs{' '}
            {quoteApproval.minimum < quoteApproval.maximum ? '' : 'about '}
            <b>{moneyRange(quoteApproval.minimum, quoteApproval.maximum)}</b>
            {quoteApproval.provider
              ? `, billed to your ${keyProvider(quoteApproval.provider)?.name || quoteApproval.provider} account`
              : ''}
            .
          </p>
          <div className="lv-row">
            <button
              className="btn btn-primary"
              onClick={() => {
                quoteApproval.resolve(true);
              }}
            >
              {quoteApproval.ask?.confirm || 'Generate'}
            </button>
            <button
              className="btn"
              onClick={() => quoteApproval.resolve(false)}
            >
              Cancel
            </button>
          </div>
        </Modal>
      )}
      {modal === 'edit' && selected && (
        <Guarded
          dialog={EditAsset}
          asset={assets.find((a) => a.id === selected)}
          projects={projects}
          // Over the full view, when opened from its details.
          top={!!page}
          busy={busy}
          close={() => setModal(null)}
          save={(fields) =>
            task(async () => {
              unwrap(await db.from('assets').update(fields).eq('id', selected));
              await refresh();
              setModal(null);
              toast('Saved', { quiet: true });
            })
          }
        />
      )}
    </div>
  );
  return <>{content}</>;
}

/** A file's picture in the command menu: its still where it has one; code,
    and a model that has no picture yet, as the Library tile shows them, live.
    A model's first view saves its picture (media.jsx), so the next time
    it's an image. */
function FilePic({ asset }) {
  // Decided once, so a picture saved while the menu is open doesn't swap
  // the turning model for it. A large model without its lighter version
  // only loads in the full view.
  const [model] = useState(
    () =>
      asset.kind === '3d' &&
      !!asset.url &&
      !asset.thumb &&
      !!(asset.view || !(asset.size_bytes > BIG_MODEL)),
  );
  // A page shows its picture once it's drawn (pageThumbs.js).
  if (model || (asset.kind === 'code' && asset.url && !asset.thumb))
    return <Media asset={asset} fill still />;
  return <Still asset={asset} icon={KICON[asset.kind] || 'grid'} />;
}

// The command menu's grids: a row of canvases and two of files before a
// search, and more of each that match during one.
const GRID_COLS = 5;
const GRID_FOUND = 15;
function CommandMenu({
  close,
  canvases,
  canvasIndex,
  snaps,
  projectName,
  assets,
  editable,
  canvas,
  run,
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const match = (c) =>
      (!s && !c.searched) ||
      (s && c.l.toLowerCase().includes(s)) ||
      (s && c.g.toLowerCase().includes(s)) ||
      (s && c.sub?.toLowerCase().includes(s));
    // Before a search, show recent canvases and files as pictures. During
    // a search, matching nodes lead, then files on canvases, canvases,
    // other library files and commands.
    const boards = canvases
      .map((c) => ({
        g: 'Canvases',
        l: c.name,
        sub: projectName(c),
        thumb: snaps?.get(c.id)?.url || c.cover || null,
        canvas: c.id,
        grid: true,
      }))
      .filter(match)
      .slice(0, s ? GRID_FOUND : GRID_COLS);
    const file = (g) => (a) => ({
      g,
      l: a.prompt || a.name,
      sub: `${KLABEL[a.kind] || 'File'} · ${modelName(a)}`,
      asset: a,
      grid: true,
    });
    const attached = [],
      other = [];
    if (s.length > 1)
      for (const a of assets) {
        if (!(a.name + ' ' + (a.prompt || '')).toLowerCase().includes(s))
          continue;
        (canvasesOf(canvasIndex, a).length ? attached : other).push(a);
      }
    // Rank before limiting so recent library-only files cannot crowd out
    // matching files already used on a canvas. Keep the total file cap.
    const canvasFiles = attached
      .slice(0, GRID_FOUND)
      .map(file('Files on canvases'));
    const files = s
      ? other.slice(0, GRID_FOUND - canvasFiles.length).map(file('Other files'))
      : assets.slice(0, GRID_COLS * 2).map(file('Recent files'));
    const nodes = searchCanvasNodes(
      canvases,
      canvasIndex.items,
      s,
      GRID_FOUND,
    ).map((n) => ({
      g: 'Nodes',
      l: n.name,
      sub: n.canvasName,
      i: KICON[n.kind] || (n.kind === 'doc' ? 'file' : 'grid'),
      canvas: n.canvas,
      node: n.node,
    }));
    const commands = [
      { g: 'Go to', l: 'Home', i: 'home', go: 'studio', k: ['H'] },
      { g: 'Go to', l: 'Canvas', i: 'canvas', go: 'canvas', k: ['C'] },
      { g: 'Go to', l: 'Chat', i: 'comment', go: 'chat', k: ['T'] },
      { g: 'Go to', l: 'Image', i: 'image', go: 'image', k: ['I'] },
      { g: 'Go to', l: 'Video', i: 'film', go: 'video', k: ['V'] },
      { g: 'Go to', l: '3D', i: 'cube', go: '3d', k: ['M'] },
      { g: 'Go to', l: 'Code', i: 'terminal', go: 'code', k: ['O'] },
      { g: 'Go to', l: 'Library', i: 'grid', go: 'library', k: ['L'] },
      { g: 'Go to', l: 'Starred', i: 'star', scope: 'starred' },
      { g: 'Go to', l: 'Trash', i: 'trash', scope: 'trash' },
      {
        g: 'Go to',
        l: 'Agents',
        sub: 'MCP, Claude Code, Codex, Cursor',
        i: 'bot',
        go: 'agents',
      },
      ...(editable
        ? [
            { g: 'Create', l: 'New canvas', i: 'compose', act: 'new' },
            { g: 'Create', l: 'Upload files', i: 'upload', act: 'upload' },
            { g: 'Create', l: 'New project', i: 'folder', act: 'project' },
          ]
        : []),
      // The canvas's own: video edits, and the video editor's while it's
      // open (WorkspaceCanvas.jsx, video/VideoEditor.jsx).
      ...(typeof canvas?.extra === 'function' ? canvas.extra() : []),
      {
        g: 'Settings',
        l: 'Settings',
        sub: 'General, agents, usage, about',
        i: 'settings',
        act: 'settings',
      },
      {
        g: 'Settings',
        l: 'Theme',
        sub: 'System, light, dark, color themes',
        i: 'sun-moon',
        act: 'theme',
      },
      {
        g: 'Settings',
        l: 'API keys',
        sub: 'Add a key, provider, OpenAI, Anthropic, Google, Kling, ElevenLabs',
        i: 'key',
        act: 'keys',
      },
    ].filter(match);
    // What's open in the Design tab comes first.
    return [
      ...fewerLayers(commands.filter((c) => c.top)),
      ...nodes,
      ...canvasFiles,
      ...boards,
      ...files,
      ...commands.filter((c) => !c.top),
    ];
  }, [q, canvases, canvasIndex, snaps, projectName, assets, editable, canvas]);
  // The list in its groups, each item keeping its place in the whole.
  const groups = useMemo(() => {
    const out = [];
    list.forEach((c, i) => {
      if (out.at(-1)?.g !== c.g)
        out.push({ g: c.g, grid: !!c.grid, at: i, items: [] });
      out.at(-1).items.push(c);
    });
    return out;
  }, [list]);
  const cur = Math.min(sel, Math.max(0, list.length - 1));
  const ref = useRef(null);
  useEffect(() => {
    ref.current
      ?.querySelector('[data-cmd].on')
      ?.scrollIntoView({ block: 'nearest' });
  }, [cur]);
  /** The item an arrow key moves to: in a grid, left and right step along
      and up and down go a row (or on to the next group); in a list, up and
      down step. */
  const step = (key) => {
    const gi = groups.findIndex(
      (g) => cur >= g.at && cur < g.at + g.items.length,
    );
    const g = groups[gi];
    if (!g) return cur;
    const cols = g.grid
      ? getComputedStyle(
          ref.current.querySelector('.lv-cmd-grid'),
        ).gridTemplateColumns.split(' ').length
      : 1;
    const pos = cur - g.at;
    const last = list.length - 1;
    if (key === 'ArrowRight') return Math.min(last, cur + 1);
    if (key === 'ArrowLeft') return Math.max(0, cur - 1);
    const rows = (n) => Math.floor((n - 1) / cols);
    if (key === 'ArrowDown') {
      // A row down, to the last item if that row is short; past the last
      // row, into the next group, in the same column when it's a grid.
      if (Math.floor(pos / cols) < rows(g.items.length))
        return g.at + Math.min(g.items.length - 1, pos + cols);
      const next = groups[gi + 1];
      if (!next) return cur;
      return next.grid
        ? next.at + Math.min(next.items.length - 1, pos % cols)
        : next.at;
    }
    if (pos - cols >= 0) return cur - cols;
    // Up from a group's first row: into the one above, in the same column
    // of its last row when it's a grid.
    const prev = groups[gi - 1];
    if (!prev) return cur;
    if (!prev.grid) return g.at - 1;
    const lastRow = rows(prev.items.length) * cols;
    return prev.at + Math.min(prev.items.length - 1, lastRow + (pos % cols));
  };
  const item = (c, i) => (
    <button
      // A file or canvas keeps its card as the search narrows, so a page
      // shown in one doesn't load again.
      key={
        c.g +
        (c.node ? c.canvas + ':' + c.node : c.asset?.id || c.canvas || c.l + i)
      }
      type="button"
      data-cmd
      className={
        (c.grid ? 'lv-cmd-card' : 'cmdk-it') + (i === cur ? ' on' : '')
      }
      onPointerMove={() => i !== cur && setSel(i)}
      onClick={() => run(c)}
    >
      {c.grid ? (
        <>
          {/* Only ever a picture: a page or model in it can't take the
              focus from the search. */}
          <span className="lv-cmd-pic" aria-hidden="true" inert>
            {c.asset ? (
              <FilePic asset={c.asset} />
            ) : c.thumb ? (
              <img src={c.thumb} alt="" loading="lazy" />
            ) : (
              <Icon name="canvas" />
            )}
          </span>
          <span className="lv-cmd-name lv-ellipsis">{c.l}</span>
          <small className="lv-ellipsis">{c.sub}</small>
        </>
      ) : (
        <>
          <Icon name={c.i} />
          <span className="lv-ellipsis">{c.l}</span>
          {c.node && (
            <small className="lv-cmd-node-canvas lv-ellipsis">{c.sub}</small>
          )}
          {c.k && (
            <span className="r">
              {c.k.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </span>
          )}
        </>
      )}
    </button>
  );
  return (
    <div
      // Over a full view too, opened from its Fil menu (FilMenu.jsx).
      className="scrim on lv-top"
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className="cmdk lv-cmdk" role="dialog" aria-label="Command menu">
        <div className="cmdk-in">
          <Icon name="search" style={{ color: 'var(--fg-4)' }} />
          <label className="vh" htmlFor="cmdkInput">
            Command
          </label>
          <input
            id="cmdkInput"
            autoFocus
            autoComplete="off"
            placeholder="Search canvases, nodes, files and commands…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              const t = e.currentTarget;
              // Left and right move through a grid unless they'd move the
              // caret within what's typed.
              const sideways =
                (e.key === 'ArrowLeft' && t.selectionStart === 0) ||
                (e.key === 'ArrowRight' && t.selectionEnd === t.value.length);
              if (
                ['ArrowDown', 'ArrowUp'].includes(e.key) ||
                (sideways && list[cur]?.grid)
              ) {
                e.preventDefault();
                setSel(step(e.key));
              }
              if (e.key === 'Enter' && list[cur]) {
                e.preventDefault();
                run(list[cur]);
              }
              if (e.key === 'Escape') close();
            }}
          />
          <span className="tag">esc</span>
        </div>
        <div className="cmdk-list" ref={ref}>
          {list.length ? (
            groups.map((g) => (
              <section key={g.g}>
                <div className="cmdk-g">{g.g}</div>
                {g.grid ? (
                  <div className="lv-cmd-grid">
                    {g.items.map((c, k) => item(c, g.at + k))}
                  </div>
                ) : (
                  g.items.map((c, k) => item(c, g.at + k))
                )}
              </section>
            ))
          ) : (
            <div className="empty-mode">Nothing matches.</div>
          )}
        </div>
        <div className="cmdk-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            <kbd>←</kbd>
            <kbd>→</kbd>navigate
          </span>
          <span>
            <kbd>↵</kbd>run
          </span>
          <span style={{ marginLeft: 'auto' }}>
            Tip: press <kbd>I</kbd>
            <kbd>V</kbd>
            <kbd>M</kbd>
            <kbd>O</kbd> to jump to a medium
          </span>
        </div>
      </div>
    </div>
  );
}

const RUNNING = ['submitting', 'queued', 'in_progress', 'saving'];
/** Asks before deleting files forever: `files` in the Trash, the whole
    Trash (`trash`, with `nodeCount` nodes), or nodes in it (`nodes`, with
    their files' `bytes`), saying what that frees. */
function DeleteForever({
  files,
  uses,
  trash,
  nodes,
  bytes: nodeBytes = 0,
  nodeCount = 0,
  busy,
  close,
  confirm: erase,
  empty,
}) {
  // Emptying the Trash stays open and shows how far it is: null to ask,
  // then { done, total } as it goes, or { error }.
  const [state, setState] = useState(null);
  const stopped = useRef(false);
  useEffect(
    () => () => {
      stopped.current = true;
    },
    [],
  );
  const going = !!state && !state.error;
  const stop = () => {
    stopped.current = true;
    close();
  };
  const start = async () => {
    if (!trash) return erase();
    if (going) return;
    stopped.current = false;
    setState({ done: 0, total: 0 });
    try {
      await empty(
        (p) => !stopped.current && setState(p),
        () => stopped.current,
      );
      if (!stopped.current) close();
    } catch (e) {
      if (!stopped.current)
        setState({
          error: e.message || 'The Trash couldn’t be emptied. Try again.',
        });
    }
  };
  const n = nodes?.length || files?.length || 0;
  const freed = nodes
    ? nodeBytes
    : files
      ? files.reduce((t, a) => t + (a.size_bytes || 0), 0)
      : 0;
  const many = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`;
  const one = nodes ? nodeName(nodes[0].content) : files?.[0]?.name;
  const what = trash
    ? `everything in the Trash (${[nodeCount >= 500 ? '500+ nodes' : nodeCount > 0 && many(nodeCount, 'node'), (n > 0 || !nodeCount) && many(n, 'file')].filter(Boolean).join(' and ')})`
    : n === 1
      ? one
      : many(n, nodes ? 'node' : 'file');
  return (
    <Modal
      title={
        trash
          ? 'Empty the Trash?'
          : `Delete ${n === 1 ? one : many(n, nodes ? 'node' : 'file')} forever?`
      }
      onClose={stop}
      onSubmit={start}
      footer={
        <>
          <button type="button" className="btn" onClick={stop}>
            {going ? 'Stop' : 'Cancel'}
          </button>
          <button className="btn lv-danger" disabled={busy || going}>
            <Icon name="trash" />
            {!trash
              ? 'Delete forever'
              : going
                ? 'Emptying…'
                : state?.error
                  ? 'Try again'
                  : 'Empty Trash'}
          </button>
        </>
      }
    >
      <p>
        This removes <b>{what}</b>
        {nodes && !freed ? '' : `, freeing ${bytes(freed)}`}. It can’t be
        undone.
      </p>
      <p className="lv-note">
        {nodes
          ? 'The files that went to the Trash with it go too, unless another node shows them.'
          : 'Nodes on canvases that show them, and earlier versions that were them, show them as missing.'}
      </p>
      {uses?.length > 0 && (
        <div className="lv-erase-uses">
          <p>
            {n === 1
              ? 'It’s used on:'
              : uses.length === n
                ? 'They’re used on:'
                : `${many(uses.length, 'file')} of them ${uses.length === 1 ? 'is' : 'are'} used:`}
          </p>
          <ul>
            {n === 1
              ? uses[0].places.map((place, i) => <li key={i}>{place}</li>)
              : uses.slice(0, 8).map((u, i) => (
                  <li key={i}>
                    <b>{u.name}</b>
                    <span>{u.places.join(', ')}</span>
                  </li>
                ))}
            {n > 1 && uses.length > 8 && (
              <li className="more">and {many(uses.length - 8, 'more file')}</li>
            )}
          </ul>
        </div>
      )}
      {going && (
        <div className="lv-move-progress" role="status">
          <span className="lv-move-track" aria-hidden="true">
            <span
              style={{
                width: `${state.total ? Math.max(4, Math.round((100 * state.done) / state.total)) : 4}%`,
              }}
            />
          </span>
          <span className="lv-move-note">
            {state.total
              ? `Emptying the Trash… ${state.done.toLocaleString()} of ${state.total.toLocaleString()}`
              : 'Emptying the Trash…'}
          </span>
        </div>
      )}
      {state?.error && (
        <p className="lv-move-note lv-bad" role="alert">
          {state.error}
        </p>
      )}
    </Modal>
  );
}

/** Asks before deleting `canvas`: to the Trash, or (`forever`) out of it
    for good. It says what happens to what's on it: files made there stay
    in the Library, and runs still going on it finish there. */
function DeleteCanvas({ canvas: c, forever, jobs, busy, close, confirm }) {
  // Runs not finished yet, and how many of them its nodes show.
  const active = jobs
    .filter((j) => RUNNING.includes(j.status))
    .map((j) => j.id)
    .join(',');
  const [running, setRunning] = useState(0);
  useEffect(() => {
    setRunning(0);
    if (!active) return;
    let current = true;
    readItems(db, c.id, 'content').then(({ data }) => {
      if (!current || !data) return;
      const on = new Set(
        data.flatMap(({ content: x }) => x.jobs || (x.jobId ? [x.jobId] : [])),
      );
      setRunning(active.split(',').filter((id) => on.has(id)).length);
    });
    return () => {
      current = false;
    };
  }, [c.id, active]);
  return (
    <Modal
      title={forever ? `Delete ${c.name} forever?` : `Delete ${c.name}?`}
      onClose={close}
      onSubmit={confirm}
      footer={
        <>
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn lv-danger" disabled={busy}>
            <Icon name="trash" />
            {forever ? 'Delete forever' : 'Move to Trash'}
          </button>
        </>
      }
    >
      <p>
        {forever ? (
          <>
            This removes <b>{c.name}</b>, with its nodes and links. It can’t be
            undone.
          </>
        ) : (
          <>
            <b>{c.name}</b> moves to the Trash, in the Library, where it can be
            restored.
          </>
        )}
      </p>
      <p className="lv-note">
        The images, videos and other files made on it stay in the Library.
        {running > 0 &&
          ` ${running === 1 ? 'One run' : `${running} runs`} still going on it will finish there.`}
      </p>
    </Modal>
  );
}
/** Deleting a project asks first. Only the folder goes: what's in it stays,
    out of any project. */
function DeleteProject({ project: p, canvases, files, busy, close, confirm }) {
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const inside = [
    canvases && count(canvases, 'canvas', 'canvases'),
    files && count(files, 'file', 'files'),
  ].filter(Boolean);
  return (
    <Modal
      title={`Delete ${p.name}?`}
      onClose={close}
      onSubmit={confirm}
      footer={
        <>
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn lv-danger" disabled={busy}>
            <Icon name="trash" />
            Delete project
          </button>
        </>
      }
    >
      <p>
        <b>{p.name}</b> is deleted. It can’t be undone.
      </p>
      <p className="lv-note">
        {inside.length
          ? `${inside.join(' and ')} in it ${canvases + files === 1 ? 'stays' : 'stay'}, out of any project.`
          : 'It’s empty.'}
      </p>
    </Modal>
  );
}

/** The breadcrumb's last part. A canvas's name can be clicked to rename it
    in place: Enter or leaving the field saves, Esc cancels. */
function CrumbTitle({ name, onRename }) {
  const [editing, setEditing] = useState(false);
  if (!onRename) return <b className="lv-ellipsis">{name}</b>;
  if (!editing)
    return (
      <button
        type="button"
        className="lv-crumb-title lv-ellipsis"
        data-tip="Rename"
        onClick={() => setEditing(true)}
      >
        {name}
      </button>
    );
  return (
    <input
      className="lv-crumb-input"
      aria-label="Canvas name"
      defaultValue={name}
      maxLength={100}
      size={Math.max(8, name.length)}
      autoFocus
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        else if (e.key === 'Escape') {
          e.currentTarget.value = name;
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        setEditing(false);
        const next = e.target.value.replace(/\s+/g, ' ').trim();
        if (next && next !== name) onRename(next);
      }}
    />
  );
}

function EditAsset({ asset, projects, busy, close, save, top }) {
  if (!asset) return null;
  return (
    <Modal
      title="File details"
      top={top}
      onClose={close}
      onSubmit={(f) =>
        save({
          name: f.get('name').trim(),
          project_id: f.get('project') || null,
        })
      }
      footer={
        <>
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy}>
            Save changes
          </button>
        </>
      }
    >
      <div className="lv-edit-prev">
        <Media asset={asset} />
      </div>
      <div className="field">
        <label htmlFor="assetName">Name</label>
        <input
          className="input"
          id="assetName"
          name="name"
          defaultValue={asset.name}
          required
          maxLength={200}
        />
      </div>
      <div className="field">
        <label htmlFor="assetProject">Project</label>
        <select
          className="input"
          id="assetProject"
          name="project"
          defaultValue={asset.project_id || ''}
        >
          <option value="">No project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <dl className="kv">
        <dt>Model</dt>
        <dd>{modelName(asset)}</dd>
        <dt>Size</dt>
        <dd>{mb(asset.size_bytes)}</dd>
      </dl>
    </Modal>
  );
}
