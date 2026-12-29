import {
  Box3,
  CanvasTexture,
  MeshPhysicalMaterial,
  Quaternion,
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from 'three';
import { clone as cloneDeep } from 'three/addons/utils/SkeletonUtils.js';
import { boneRoles } from './bones.js';
import { handFrame, handWords } from './hands.js';
import { applyLookPatch, lookOf } from './look.js';
import { normalCurve } from './curves.js';
import {
  atClipTime,
  bake,
  EASES,
  inPlaceClip,
  keysFromClip,
  layerClips,
  loopClip,
  mapKey,
  retargetClip,
  scaleKeys,
  speedClip,
  trackId,
  valueAt,
  valueNow,
  withKey,
} from './anim.js';
import {
  bodyOf,
  clipOverlaps,
  fixable,
  fixOverlaps,
  overlapShort,
  overlapWords,
} from './overlaps.js';
import { holdFeetStep, legsApart, plantFeet } from './motionPass.js';
import { settleStep } from './settle.js';
import { bendsWithBody, bindStep, unbindStep } from './bind.js';
import { jointsFor, rigHumanoid, unrigHumanoid } from './rigBuild.js';
import {
  addSwing,
  clothOf,
  removeSwing,
  swingHolder,
  swingSettings,
} from './springs.js';
import { pushOut, growToClear, stiffOnHead } from './fitBody.js';
import { curlHandMesh } from './meshGrip.js';
import { motionNamed, motionsOf } from './partMotions.js';
import {
  finishValues,
  needsPhysical,
  PHYSICAL,
  PHYSICAL_KEYS,
} from './finishes.js';
import {
  simplifyGeometry,
  subdivideGeometry,
  MAX_TRIANGLES,
} from './detail.js';
import { fitStep, mapWords, shrinkMaps } from './budget.js';
import { mergeStep } from './merge.js';
import {
  aimBone,
  mirrorPose,
  poseOf,
  posePreset,
  reach,
  resetBone,
  setBlendShape,
  setPose,
  skeletonOf,
  turnBone,
} from './pose.js';
import { fingersOf, shapeHand } from './fingers.js';
import {
  camerasOf,
  findCamera,
  nextCameraId,
  normalCamera,
  ratioOf,
  verticalAngle,
} from './shots.js';
import {
  ALIGN_TO,
  AXES,
  COPIES_MOST,
  DROP_MOST,
  normalScatter,
  random,
  scatterPlaces,
} from './arrange.js';
import { lowerOnto, settle, shellOf } from './physics.js';
import { dropOnto, relations } from './measure.js';
import {
  COMBINE_MODES,
  normalShapeParams,
  paramsFromSize,
  shapeBrief,
  SHAPE_KINDS,
} from './shapeKinds.js';
import {
  hasFont,
  liveTextData,
  makeShape,
  paramsOf,
  reshape,
  shapeGeometry,
  textData,
  textKey,
} from './shapes.js';
import { liveFont } from './liveText.js';
import {
  ANIMATED_TEXTS_MOST,
  normalTextAnim,
  textAnimLength,
  textAnimWords,
  textsOf,
} from './textKinds.js';
import {
  normalVideo,
  VIDEO_MODES,
  VIDEOS_MOST,
  videosOf,
  videoWords,
} from './videoKinds.js';
import {
  EMITTERS_MOST,
  emitterSize,
  normalParticle,
  PARTICLE_MODES,
  PARTICLE_PRESETS,
  particlesOf,
  particleWords,
  waitingFact,
} from './particleKinds.js';
import { normalWeb, WEBS_MOST, websOf, webWords } from './webKinds.js';
import {
  BODIES_MOST,
  bodyWords,
  normalBody,
  normalPhysics,
  normalPlayer,
  physicsFacts,
  playerWords,
} from './physicsKinds.js';
import { combineParts, intoParent } from './csg.js';
import {
  normalPartShader,
  normalShaders,
  partShaderLabel,
  patchPartShader,
  SHADED_PARTS_MOST,
  SHADER_OBJECTS,
} from './shaderKinds.js';
import {
  addLayer,
  findLayer,
  keepingTextures,
  LAYER_FILES_MOST,
  LAYER_PRESET_ORDER,
  LAYERS_MOST,
  moveLayer,
  normalStack,
  normalStacks,
  patchLayer,
  presetStack,
  removeLayer,
  STACKED_PARTS_MOST,
  stackWords,
} from './layerKinds.js';
import {
  EVENTS_MOST,
  eventsOf,
  nextId,
  normalEvent,
  normalState,
  STATES_MOST,
  stateOf,
  statesOf,
  stateValues,
  stateWords,
} from './states.js';
import {
  normalVar,
  renameVarIn,
  soundsOf,
  SOUNDS_MOST,
  VAR_KINDS,
  varName,
  varsIn,
  varsOf,
  VARS_MOST,
} from './logic.js';
import {
  findTimeline,
  keyable,
  LENGTH,
  MAIN,
  mapKey as mapTimelineKey,
  MARKERS_MOST,
  nearTurn,
  nextTimelineId,
  normalTimeline,
  normalValue,
  partValue,
  PROPS,
  shiftKeys,
  TIMELINES_MOST,
  timelineOf,
  timelinesOf,
  trackId as timelineTrack,
  valueAt as tlValueAt,
  withKey as withTimelineKey,
  withoutTracks,
} from './timeline.js';
import { PRESETS, presetKeys } from './timelinePresets.js';
import { rebuildStep, regrowStep } from './regrow.js';
import {
  keepOriginShares,
  originShares,
  pivotNow,
  pivotStep,
} from './pivot.js';
import { editStep } from './meshEdit.js';

/* The 3D editor's scene (ModelEditor.jsx): the model being edited as a
   tree of parts, each known by a short id kept in the file (`fid`, in its
   glTF extras) so an agent's turn and the next version still name the same
   part; what an agent reads of it (summarize); and every change to it as
   an op, applied with its undo (applyOp). Ops are plain data, so the
   agent's (server/model3d.js) and the inspector's are the same. */

/** The parts' ids, given to those that have none yet. */
export function ensureIds(root, { opening = false } = {}) {
  const taken = new Set();
  root.traverse((o) => {
    if (o.userData?.fid) taken.add(o.userData.fid);
  });
  let n = 1;
  root.traverse((o) => {
    // (A text's letters, while its animation plays, are no part: textAnim.js.)
    if (o === root || o.isBone || o.userData?.fid || o.userData?.letterOf)
      return;
    if (idRun && !opening) {
      o.userData.fid = runPartId(taken);
    } else {
      // (A file opening: every copy of it names its parts the same.)
      while (taken.has('p' + n)) n++;
      o.userData.fid = 'p' + n;
    }
    taken.add(o.userData.fid);
  });
}

/* New ids while it's edited: from a run of numbers of this tab's own (a part's
   p184001, within the six digits a part's id may have; the three of a light, a
   camera, a state or a timeline), so two tabs' new parts don't meet in the
   file, and an edit made again on a newer version (a step's `idFrom`) names
   what it makes as it did the first time. Off, they count from 1. */
let idRun = null;
const idBase = () => 100 + Math.floor(Math.random() * 900);
export function startIdRun() {
  idRun = { base: idBase(), next: 1 };
}
export function stopIdRun() {
  idRun = null;
}
export const idMark = () => (idRun ? { ...idRun } : null);
export function setIdMark(mark) {
  if (idRun && mark) Object.assign(idRun, mark);
}
function runPartId(taken) {
  for (;;) {
    if (idRun.next > 999) idRun = { base: idBase(), next: 1 };
    const id = `p${idRun.base}${String(idRun.next++).padStart(3, '0')}`;
    if (!taken.has(id)) return id;
  }
}
/** Where a light's, camera's, state's or timeline's new id starts counting. */
export const idStart = () =>
  idRun ? ((idRun.base + idRun.next++) % 900) + 100 : 1;

/** The part with id `id` under `root`, or null. */
export function byId(root, id) {
  if (!id) return null;
  let found = null;
  root.traverse((o) => {
    if (!found && o.userData?.fid === id) found = o;
  });
  return found;
}

const meshesIn = (o) => {
  const out = [];
  o.traverse((x) => {
    if (x.isMesh) out.push(x);
  });
  return out;
};
/** Whether `o` draws anything: a mesh, a group holding one, or an emitter
    (Add › Particles: an empty part, its particles what it draws). */
export const drawsSomething = (o) =>
  !o.isBone &&
  !o.userData?.letterOf &&
  (!!o.userData?.emitter || meshesIn(o).length > 0);

// Names tools give parts that say nothing to a person.
const BLAND =
  /^(tripo_node_[\w-]+|mesh_?\d*|node_?\d*|object_?\d*|geometry_?\d*|root(node)?|scene|group_?\d*|gltf_?scene|sketchfab_model|default|untitled)$/i;
// The model's own name, by its scene: what a nameless group at its top
// is called (Tripo's RootNode reads as the model).
const titles = new WeakMap();
export const setTitle = (root, name) =>
  titles.set(root, String(name || '').slice(0, 60));
/** What a part is called in Layers and to the agent. */
export function displayName(o) {
  const name = String(o.name || '').trim();
  // A rig's group (what a character wears on its bones shows under it): the
  // character, by the model's name.
  // (A second rig's comes back from its file as Armature_1.)
  if (/^armature([._ ]\d+)?$/i.test(name) && !o.isMesh) {
    for (let p = o.parent; p; p = p.parent)
      if (titles.get(p)) return titles.get(p);
    return 'Character';
  }
  // EyeInner, plate_pauldron_l: spaced out; a name with spaces already
  // stays as it is ("iPhone 18 Pro", not "i Phone").
  if (name && !BLAND.test(name))
    return (
      /\s/.test(name)
        ? name
        : name.replace(/_/g, ' ').replace(/([a-z]{2})([A-Z])/g, '$1 $2')
    )
      .replace(/\s+/g, ' ')
      .slice(0, 60);
  if (!o.isMesh && titles.get(o.parent)) return titles.get(o.parent);
  if (o.userData?.shape) return SHAPE_KINDS[o.userData.shape]?.label || 'Shape';
  if (o.isMesh) return 'Part';
  return 'Group';
}

/** The parts locked (Layers' lock), by id: kept in the file's extras
    (`fil.locked`), never on the parts, so the GLB elsewhere is as it was. */
export const lockedIds = (root) =>
  Array.isArray(root?.userData?.fil?.locked)
    ? root.userData.fil.locked.filter((id) => typeof id === 'string')
    : [];
/** Whether part `o` is locked, or is in a locked group: the view's clicks
    and boxes pass through it, and only Layers picks it. */
export function isLocked(root, o) {
  const ids = lockedIds(root);
  if (!ids.length) return false;
  for (let x = o; x && x !== root; x = x.parent)
    if (x.userData?.fid && ids.includes(x.userData.fid)) return true;
  return false;
}

/** What draws something among `o`'s children, through bones to what's
    worn on them (a hat on the head bone). */
const shownChildren = (o) =>
  o.children.flatMap((c) =>
    c.isBone ? shownChildren(c) : drawsSomething(c) ? [c] : [],
  );

/** The tree Layers shows: what draws something, bones and empty nodes left
    out (what's worn on a bone shown under the part above it), a wrapper
    with one child shown as that child. Each row: { id, name, depth, mesh,
    visible, skinned, locked }. */
export function layerRows(root) {
  const rows = [];
  const locks = new Set(lockedIds(root));
  const walk = (o, depth) => {
    for (const c of shownChildren(o)) {
      const kids = shownChildren(c);
      // A bare wrapper around one part (Tripo's RootNode) reads as it.
      if (
        !c.isMesh &&
        kids.length === 1 &&
        !c.userData.shape &&
        !c.userData.model &&
        !c.userData.scatter
      ) {
        walk(c, depth);
        continue;
      }
      // A scatter is one row: its copies, however many meshes they are.
      const scatter = c.userData.scatter ? scatterCount(c) : 0;
      rows.push({
        id: c.userData.fid,
        name: displayName(c),
        depth,
        mesh: !!c.isMesh,
        visible: c.visible,
        skinned: !!c.isSkinnedMesh,
        ...(locks.has(c.userData.fid) ? { locked: true } : {}),
        ...(c.userData.emitter ? { emitter: true } : {}),
        kids: scatter ? 0 : kids.length,
        ...(scatter ? { scatter } : {}),
      });
      if (!scatter) walk(c, depth + 1);
    }
  };
  walk(root, 0);
  return rows;
}

const r3 = (v) => Math.round(v * 1000) / 1000;
const deg = (v) => Math.round(MathUtils.radToDeg(v) * 10) / 10;
const hex = (c) => '#' + c.getHexString();
const trianglesOf = (mesh) => {
  const g = mesh.geometry;
  return Math.floor(
    (g.index ? g.index.count : g.attributes.position?.count || 0) / 3,
  );
};
/** A part's box in the world, as drawn (a skinned mesh in its pose). */
export function worldBox(o) {
  const box = new Box3();
  // updateMatrixWorld, not updateWorldMatrix, below `o`: only it keeps a
  // skinned mesh's inverse bind matrix in step with where it is now.
  o.updateWorldMatrix(true, false);
  o.updateMatrixWorld(true);
  o.traverse((x) => {
    if (!x.isMesh || !x.visible) return;
    if (x.isSkinnedMesh) {
      // Its bones' matrices as posed now (a copy not drawn yet has none).
      x.skeleton?.update();
      x.computeBoundingBox();
      box.union(x.boundingBox.clone().applyMatrix4(x.matrixWorld));
    } else box.expandByObject(x, true);
  });
  // An emitter has nothing to measure: as large as where they leave from.
  if (box.isEmpty() && o.userData?.emitter) {
    const [sx, sy, sz] = o.userData.emitter.size || [0.1, 0.1, 0.1];
    box.min.set(-sx / 2, -sy / 2, -sz / 2);
    box.max.set(sx / 2, sy / 2, sz / 2);
    box.applyMatrix4(o.matrixWorld);
  }
  return box;
}
const materialOf = (m) => {
  const mat = Array.isArray(m.material) ? m.material[0] : m.material;
  if (!mat) return null;
  return {
    color: mat.color ? hex(mat.color) : null,
    metalness: mat.metalness != null ? r3(mat.metalness) : null,
    roughness: mat.roughness != null ? r3(mat.roughness) : null,
    ...(mat.emissive && mat.emissive.getHex()
      ? {
          emissive: hex(mat.emissive),
          emissiveIntensity: r3(mat.emissiveIntensity ?? 1),
        }
      : {}),
    ...(mat.opacity < 1 ? { opacity: r3(mat.opacity) } : {}),
    ...(mat.map ? { texture: true } : {}),
    // Clearcoat, sheen, glass… where they're on.
    ...(mat.isMeshPhysicalMaterial
      ? Object.fromEntries(
          PHYSICAL_KEYS.filter(
            (k) => finite(mat[k]) && mat[k] !== PHYSICAL[k].off,
          ).map((k) => [k, r3(mat[k])]),
        )
      : {}),
  };
};

/** Every part's shader the file keeps ({ part id: shader }). */
export const shadersOf = (root) => normalShaders(root?.userData?.fil?.shaders);
/** Every part's stack of material layers the file keeps ({ part id: layers }). */
export const stacksOf = (root) => normalStacks(root?.userData?.fil?.matLayers);

const MAP_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'sheenColorMap',
  'transmissionMap',
  'specularColorMap',
  'specularIntensityMap',
  'iridescenceMap',
  'anisotropyMap',
];
/** What the model is made of, as it would ship (hidden parts are left out
    of a save): triangles, vertices, meshes, draw calls (one a mesh and
    material), materials, textures (how many, the largest side and about
    how much GPU memory they take with their mipmaps), bones, morph
    targets and skinned meshes. */
export function statsOf(root) {
  const out = {
    triangles: 0,
    vertices: 0,
    meshes: 0,
    drawCalls: 0,
    materials: 0,
    textures: 0,
    maxTexture: 0,
    textureBytes: 0,
    bones: 0,
    morphs: 0,
    skinned: 0,
    instances: 0,
  };
  if (!root) return out;
  const mats = new Set();
  const maps = new Set();
  const bones = new Set();
  root.traverseVisible((o) => {
    if (o.isBone) bones.add(o);
    if (!o.isMesh) return;
    out.meshes += 1;
    // A scatter's mesh draws each of its copies (in one draw call).
    const copies = o.isInstancedMesh ? o.count : 1;
    if (o.isInstancedMesh) out.instances += o.count;
    out.triangles += trianglesOf(o) * copies;
    out.vertices += (o.geometry.attributes.position?.count || 0) * copies;
    out.morphs +=
      Object.values(o.geometry.morphAttributes || {})[0]?.length || 0;
    if (o.isSkinnedMesh) {
      out.skinned += 1;
      for (const b of o.skeleton?.bones || []) bones.add(b);
    }
    const list = Array.isArray(o.material) ? o.material : [o.material];
    out.drawCalls += Array.isArray(o.material)
      ? Math.max(1, o.geometry.groups.length)
      : 1;
    for (const m of list) {
      if (!m) continue;
      mats.add(m);
      for (const k of MAP_KEYS) if (m[k]?.isTexture) maps.add(m[k]);
    }
  });
  for (const t of maps) {
    const w = t.image?.width || 0;
    const h = t.image?.height || 0;
    out.maxTexture = Math.max(out.maxTexture, w, h);
    out.textureBytes += Math.round(
      w * h * 4 * (t.generateMipmaps === false ? 1 : 4 / 3),
    );
  }
  out.materials = mats.size;
  out.textures = maps.size;
  out.bones = bones.size;
  return out;
}

/** The part in front of flat part `id`'s face, seen from `eye` (a dark
    glass over a phone's display), hiding what it shows: the part (its
    own id) most of five rays toward the face hit first, unless it's see-
    through; null when nothing covers it. */
export function coverOf(root, id, eye) {
  const part = byId(root, id);
  if (!part || !eye) return null;
  part.updateWorldMatrix(true, true);
  const box = new Box3().setFromObject(part);
  if (box.isEmpty()) return null;
  const d = box.getSize(new Vector3()).toArray();
  const thin = d.indexOf(Math.min(...d));
  const face = Math.max(...d);
  if (d[thin] > face * 0.1) return null;
  const mid = box.getCenter(new Vector3());
  const side = Math.sign(eye.getComponent(thin) - mid.getComponent(thin)) || 1;
  const meshes = [];
  root.traverse(
    (o) =>
      o.isMesh &&
      o.visible &&
      !o.userData?.helper &&
      !o.userData?.letterOf &&
      meshes.push(o),
  );
  const ray = new Raycaster();
  const dir = new Vector3().setComponent(thin, -side);
  const across = [0, 1, 2].filter((k) => k !== thin);
  const hits = new Map();
  for (const [a, b] of [
    [0, 0],
    [0.25, 0.25],
    [-0.25, 0.25],
    [0.25, -0.25],
    [-0.25, -0.25],
  ]) {
    const from = mid.clone();
    from.setComponent(
      across[0],
      mid.getComponent(across[0]) + a * d[across[0]],
    );
    from.setComponent(
      across[1],
      mid.getComponent(across[1]) + b * d[across[1]],
    );
    from.setComponent(
      thin,
      (side > 0 ? box.max : box.min).getComponent(thin) + side * face * 0.2,
    );
    ray.set(from, dir);
    const first = ray.intersectObjects(meshes, false)[0];
    if (!first || inside(first.object, part)) continue;
    const m = Array.isArray(first.object.material)
      ? first.object.material[0]
      : first.object.material;
    if (!m || m.opacity < 0.5 || m.transmission > 0.5) continue;
    let o = first.object;
    while (o && !o.userData?.fid) o = o.parent;
    if (o) hits.set(o, (hits.get(o) || 0) + 1);
  }
  const [best, n] = [...hits].sort((x, y) => y[1] - x[1])[0] || [];
  return n >= 3 ? best : null;
}
/** Where flat part `o`'s face looks from: a point well out along its
    thinnest axis on the side its triangles face, by their winding (a
    display drawn without normals too), weighted by area; the model's front
    (+z) or up when they face both ways, as a slab's do. Null when it isn't
    flat, or with `sheet` when it doesn't face one way (a slab, a body). */
export function faceEye(o, { sheet = false } = {}) {
  const box = new Box3().setFromObject(o);
  if (box.isEmpty()) return null;
  const d = box.getSize(new Vector3()).toArray();
  const thin = d.indexOf(Math.min(...d));
  const face = Math.max(...d);
  if (d[thin] > face * 0.1) return null;
  let sum = 0;
  let all = 0;
  const [a, b, c, n] = [
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
  ];
  o.traverse((x) => {
    const pos = x.isMesh && x.geometry?.attributes?.position;
    if (!pos) return;
    const idx = x.geometry.index;
    const count = idx ? idx.count : pos.count;
    // At most 20,000 of its triangles, spread over it.
    const step = Math.max(1, Math.ceil(count / 3 / 20000)) * 3;
    for (let i = 0; i + 2 < count; i += step) {
      const at = (k) => (idx ? idx.getX(i + k) : i + k);
      a.fromBufferAttribute(pos, at(0)).applyMatrix4(x.matrixWorld);
      b.fromBufferAttribute(pos, at(1)).applyMatrix4(x.matrixWorld);
      c.fromBufferAttribute(pos, at(2)).applyMatrix4(x.matrixWorld);
      // (Its normal as three's Triangle has it: front where it winds counter-clockwise.)
      n.subVectors(c, b).cross(a.sub(b));
      sum += n.getComponent(thin);
      all += n.length();
    }
  });
  if (sheet && !(all && Math.abs(sum) > all * 0.5)) return null;
  const side = all && Math.abs(sum) > all * 0.2 ? Math.sign(sum) : 1;
  return box
    .getCenter(new Vector3())
    .setComponent(
      thin,
      (side > 0 ? box.max : box.min).getComponent(thin) + side * face * 2,
    );
}
/** The sheets a video or a web page would go on (a screen, a sign: a
    face looking one way, at least two fifths of the scene's size, not words)
    that another part hides from the side they face, by id: the part in
    front. */
function coveredFaces(root, ids, most = 6) {
  const all = worldBox(root).getSize(new Vector3());
  const big = Math.max(all.x, all.y, all.z) * 0.4;
  const out = {};
  let n = 0;
  for (const id of ids) {
    const o = byId(root, id);
    if (!o?.isMesh || o.userData.shape === 'text' || n >= most) continue;
    const s = worldBox(o).getSize(new Vector3()).toArray();
    if (Math.max(...s) < big) continue;
    const eye = faceEye(o, { sheet: true });
    if (!eye) continue;
    n += 1;
    const cover = coverOf(root, id, eye);
    // A layer over the whole face (a glass), not a smaller piece on it.
    const cs = cover && worldBox(cover).getSize(new Vector3()).toArray();
    const thin = s.indexOf(Math.min(...s));
    if (cover && [0, 1, 2].every((k) => k === thin || cs[k] >= s[k] * 0.9))
      out[id] = cover.userData.fid;
  }
  return out;
}

/** How video `v` sits on part `o`'s face (as videoPlay.js faceOf turns
    it, flat): what filling it cuts off, or fitting it leaves empty, by
    side; '' when they're the same shape or it wraps the surface. */
function videoCrop(o, v) {
  if (v.wrap === 'surface' || !v.w || !v.h || v.fit === 'stretch') return '';
  const d = worldBox(o).getSize(new Vector3()).toArray();
  const thin = d.indexOf(Math.min(...d));
  const face = d[thin === 0 ? 2 : 0] / Math.max(1e-6, d[thin === 1 ? 2 : 1]);
  const turned = v.turn === 90 || v.turn === 270;
  const shape = turned ? v.h / v.w : v.w / v.h;
  const wide = shape > face;
  const share = 1 - (wide ? face / shape : shape / face);
  const pc = Math.round((share / 2) * 100);
  if (pc < 2) return '';
  return v.fit === 'contain'
    ? `; it fits inside the face with ${pc}% of it empty ${wide ? 'above and below' : 'at each side'}`
    : `; filling the face cuts ${pc}% off ${wide ? 'each side' : 'its top and bottom'} of the video`;
}

// The most code the agent is shown of parts made by code, in all.
const CODE_SHOWN = 16000;
/** What the agent reads of the scene: each part (at most `most`) with its
    parent, place, size and look, in metres and degrees. */
/** Text part `o`'s letters kept for the variables its words show
    ({score}: fil.liveTexts, liveText.js), as it's set now, or taken off
    when they show none: whether that changed fil (root.userData.fil is
    the new one). */
function liveTextFil(root, o) {
  const was = root.userData.fil;
  const id = o.userData.fid;
  const p = paramsOf(o);
  const shows = o.isMesh && varsIn(p.text).length > 0;
  const had = was?.liveTexts?.[id];
  if (!shows && !had) return false;
  if (shows && had?.key === textKey(p)) return false;
  const all = { ...(was?.liveTexts || {}) };
  if (shows) all[id] = liveTextData(p);
  else delete all[id];
  root.userData.fil = { ...(was || {}), liveTexts: all };
  return true;
}

export function summarize(root, { most = 160 } = {}) {
  const parts = [];
  let codeShown = 0;
  const locks = new Set(lockedIds(root));
  const all = worldBox(root);
  const size = all.getSize(new Vector3());
  // Linked copies: parts drawing the same mesh.
  const byGeometry = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.userData.fid) return;
    if (!byGeometry.has(o.geometry)) byGeometry.set(o.geometry, []);
    byGeometry.get(o.geometry).push(o.userData.fid);
  });
  const walk = (o, parent, worn = null) => {
    for (const c of o.children) {
      // Through a skeleton's bones to what's worn on them (a hat on the
      // head, a sword in a hand): parts too, to move, change or delete.
      if (c.isBone) {
        if (parts.length < most) walk(c, parent, c.name);
        continue;
      }
      if (!drawsSomething(c) || parts.length >= most) continue;
      const b = worldBox(c);
      const bs = b.getSize(new Vector3());
      const bc = b.getCenter(new Vector3());
      const p = {
        id: c.userData.fid,
        name: displayName(c),
        ...(parent ? { parent } : {}),
        ...(worn ? { worn } : {}),
        type: c.isSkinnedMesh ? 'skinned mesh' : c.isMesh ? 'mesh' : 'group',
        // Clothes bent with the body (bind.js): skinned to its bones.
        ...(c.userData.bends ? { bendsWithBody: true } : {}),
        ...(c.visible ? {} : { hidden: true }),
        // Locked: they can't pick it in the view, only in Layers.
        ...(locks.has(c.userData.fid) ? { locked: true } : {}),
        position: c.position.toArray().map(r3),
        rotation: [c.rotation.x, c.rotation.y, c.rotation.z].map(deg),
        scale: c.scale.toArray().map(r3),
        size: bs.toArray().map(r3),
        center: bc.toArray().map(r3),
      };
      if (SHAPE_KINDS[c.userData.shape]) {
        p.shape = c.userData.shape;
        p.settings = shapeBrief(c.userData.shape, paramsOf(c));
      }
      // Its shape edited by hand (meshEdit.js), so many times.
      if (c.userData.edited) p.editedByHand = c.userData.edited;
      // Its pivot moved (set_pivot): position is that place.
      if (c.userData.pivot)
        p.pivot = {
          spot: pivotNow(c).name?.toLowerCase() || 'a place of its own',
          at: c.getWorldPosition(new Vector3()).toArray().map(r3),
        };
      if (c.userData.build) {
        // Made by code: its settings and its code, to build it again.
        const b = c.userData.build;
        const room = Math.max(0, CODE_SHOWN - codeShown);
        p.madeByCode = {
          settings: Object.fromEntries(
            Object.entries(b.settings || {}).map(([k, x]) => [
              k,
              x.kind === 'number'
                ? `${b.values?.[k] ?? x.value} (${x.min}–${x.max})`
                : x.kind === 'choice'
                  ? `${b.values?.[k] ?? x.value} (${x.options.join('|')})`
                  : (b.values?.[k] ?? x.value),
            ]),
          ),
          code:
            String(b.code || '').length <= room
              ? b.code
              : '(long: regrow it with its settings, or build it again with new code)',
        };
        codeShown += Math.min(room, String(b.code || '').length);
      }
      const shader = shadersOf(root)[c.userData.fid];
      if (shader) p.shader = shader;
      const stack = stacksOf(root)[c.userData.fid];
      if (stack) p.materialLayers = stack;
      const anim = textsOf(root)[c.userData.fid];
      if (anim) p.textAnimation = textAnimWords(anim);
      const video = videosOf(root)[c.userData.fid];
      if (video) p.video = videoWords(video);
      const spray = particlesOf(root)[c.userData.fid];
      if (spray) p.particles = particleWords(spray);
      if (c.userData.emitter) p.type = 'particle emitter';
      const web = websOf(root)[c.userData.fid];
      if (web) p.webPage = webWords(web);
      const body = root.userData.fil?.physics?.bodies?.[c.userData.fid];
      if (body) p.physics = bodyWords(normalBody(body));
      if (root.userData.fil?.physics?.player?.part === c.userData.fid)
        p.player = true;
      const states = statesOf(root)[c.userData.fid];
      if (states?.length)
        p.states = states.map((st) => ({
          id: st.id,
          name: st.name,
          changes: stateWords(st, baseOf(c)),
        }));
      if (c.isMesh) {
        p.triangles = trianglesOf(c);
        p.material = materialOf(c);
        const linked = (byGeometry.get(c.geometry) || []).filter(
          (id) => id !== c.userData.fid,
        );
        if (linked.length) p.linkedWith = linked.slice(0, 20);
      }
      if (c.isInstancedMesh) {
        p.type = 'instanced mesh';
        p.instances = c.count;
      }
      if (c.userData.scatter) {
        const m = c.children.find((k) => k.isInstancedMesh);
        p.type = 'scatter';
        p.scatter = { ...c.userData.scatter, count: scatterCount(c) };
        if (m) {
          p.triangles = c.children.reduce(
            (n, k) => n + (k.isInstancedMesh ? trianglesOf(k) : 0),
            0,
          );
          p.material = materialOf(m);
        }
        parts.push(p);
        continue;
      }
      parts.push(p);
      walk(c, c.userData.fid);
    }
  };
  walk(root, null);
  // A screen with a dark glass in front of it (a phone's Display): what it
  // shows goes on the part in front.
  const covered = coveredFaces(
    root,
    parts.map((p) => p.id),
  );
  for (const p of parts) if (covered[p.id]) p.coveredBy = covered[p.id];
  // Its physics: gravity, the floor, the player (each part's is on it).
  const physics = physicsFacts(root.userData.fil?.physics, (id) =>
    displayName(byId(root, id) || { name: id }),
  );
  return {
    size: size.toArray().map(r3),
    min: all.min.toArray().map(r3),
    up: 'y',
    front: '+z',
    floor: r3(all.isEmpty() ? 0 : all.min.y),
    ...(physics ? { physics } : {}),
    parts,
  };
}

/** How many copies scatter `g` has. */
export const scatterCount = (g) =>
  g.children.find((k) => k.isInstancedMesh)?.count || 0;

/* Shapes the agent and Add make, at 1 unit (a metre) unless sized: what
   a scatter copies by a size ([x, y, z]); words and drawings aren't
   scattered. A shape part keeps its settings (shapes.js). */
export const SHAPES = Object.fromEntries(
  Object.entries(SHAPE_KINDS)
    .filter(([k]) => k !== 'text' && k !== 'svg')
    .map(([k, s]) => [
      k,
      {
        label: s.label,
        make: (size = []) =>
          shapeGeometry(k, normalShapeParams(k, paramsFromSize(k, size))),
      },
    ]),
);

const clamp01 = (v) => Math.min(1, Math.max(0, Number(v)));
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const vec3 = (v) => Array.isArray(v) && v.length === 3 && v.every(finite);
const COLOR = /^#[0-9a-f]{6}$/i;

/* Materials: a part's own copy before it changes, so a material shared
   with other parts (one material for a whole Tripo model) changes only
   here. */
const ownedBy = new WeakMap();
function ownMaterials(mesh) {
  const swap = (mat) => {
    if (ownedBy.get(mat) === mesh) return mat;
    const copy = mat.clone();
    ownedBy.set(copy, mesh);
    return copy;
  };
  const was = mesh.material;
  mesh.material = Array.isArray(was) ? was.map(swap) : swap(was);
  return was;
}
const MAT_KEYS = [
  'color',
  'metalness',
  'roughness',
  'emissive',
  'emissiveIntensity',
  'opacity',
  'transparent',
  'map',
  'metalnessMap',
  'roughnessMap',
  'sheenColor',
  ...PHYSICAL_KEYS,
];
const readMat = (mat) => ({
  color: mat.color?.clone(),
  metalness: mat.metalness,
  roughness: mat.roughness,
  emissive: mat.emissive?.clone(),
  emissiveIntensity: mat.emissiveIntensity,
  opacity: mat.opacity,
  transparent: mat.transparent,
  map: mat.map,
  metalnessMap: mat.metalnessMap,
  roughnessMap: mat.roughnessMap,
  sheenColor: mat.sheenColor?.clone(),
  ...Object.fromEntries(PHYSICAL_KEYS.map((k) => [k, mat[k]])),
});
/** A plain (standard) material as a physical one, for clearcoat, sheen,
    glass and the rest: everything it had, and the physical settings
    plain. (The standard copy resets the defines a physical one needs.) */
function physicalOf(mat) {
  if (mat.isMeshPhysicalMaterial || !mat.isMeshStandardMaterial) return mat;
  const out = new MeshPhysicalMaterial();
  MeshStandardMaterial.prototype.copy.call(out, mat);
  out.defines = { STANDARD: '', PHYSICAL: '' };
  out.name = mat.name;
  return out;
}
const writeMat = (mat, v) => {
  for (const k of MAT_KEYS) {
    if (v[k] === undefined) continue;
    if (mat[k]?.isColor && v[k]?.isColor) mat[k].copy(v[k]);
    else mat[k] = v[k];
  }
  if (v.detail && mat.map) mat.map = detailOf(mat.map);
  mat.needsUpdate = true;
};
/* A picture's detail without its colour or darkness: grey, its middle
   light, its scratches and seams kept, so a colour multiplied by it (gold
   over black armour) shows as that colour, not darkened by the old one. */
const details = new WeakMap();
function detailOf(map) {
  if (details.has(map) || typeof document === 'undefined')
    return details.get(map) || map;
  const img = map.image;
  const W = img?.width,
    H = img?.height;
  if (!W || !H) return map;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (img.data)
    g.putImageData(new ImageData(new Uint8ClampedArray(img.data), W, H), 0, 0);
  else g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, W, H);
  const d = px.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4)
    sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  const mean = sum / (d.length / 4);
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const v = Math.max(0, Math.min(255, 215 + (l - mean) * 0.6));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  g.putImageData(px, 0, 0);
  const t = map.clone();
  t.source = new CanvasTexture(c).source;
  t.needsUpdate = true;
  details.set(map, t);
  return t;
}
/** A material change `set` ({ finish, color, metalness, roughness,
    emissive, emissiveIntensity, opacity, map: false, clearcoat,
    clearcoatRoughness, sheen, sheenColor, sheenRoughness, transmission,
    ior, iridescence, anisotropy }) as values to write; a finish's values
    under those given. */
function materialValues(given) {
  const set = given.finish
    ? {
        ...(finishValues(given.finish) || {}),
        ...Object.fromEntries(
          Object.entries(given).filter(
            ([k, x]) => k !== 'finish' && x !== undefined,
          ),
        ),
      }
    : given;
  const v = {};
  if (COLOR.test(set.color || '')) v.color = new Color(set.color);
  if (COLOR.test(set.sheenColor || ''))
    v.sheenColor = new Color(set.sheenColor);
  for (const [k, p] of Object.entries(PHYSICAL))
    if (finite(set[k])) v[k] = Math.min(p.max, Math.max(p.min, set[k]));
  if (finite(set.metalness)) v.metalness = clamp01(set.metalness);
  if (finite(set.roughness)) v.roughness = clamp01(set.roughness);
  if (COLOR.test(set.emissive || '')) v.emissive = new Color(set.emissive);
  if (finite(set.emissiveIntensity))
    v.emissiveIntensity = Math.min(20, Math.max(0, set.emissiveIntensity));
  if (finite(set.opacity)) {
    v.opacity = clamp01(set.opacity);
    v.transparent = v.opacity < 1;
  }
  // Its picture taken off, so a colour shows as it is.
  if (set.map === false) v.map = null;
  // Recoloured as a metal (gold, chrome): its picture keeps only its
  // detail, and its own metal and roughness maps go, so the metalness and
  // roughness asked for are what shows.
  else if (v.color && (v.metalness ?? 0) >= 0.5) {
    v.detail = true;
    v.metalnessMap = null;
    v.roughnessMap = null;
  }
  return v;
}

/** The mesh a skinned part follows most (the bone weighing most on its
    vertices), so a part put in its place moves with it. */
export function mainBone(mesh) {
  const sk = mesh.skeleton;
  const idx = mesh.geometry.attributes.skinIndex;
  const w = mesh.geometry.attributes.skinWeight;
  if (!sk || !idx || !w) return null;
  const sum = new Float64Array(sk.bones.length);
  for (let i = 0; i < idx.count; i++)
    for (let k = 0; k < 4; k++) {
      const b = idx.getComponent(i, k);
      if (b < sum.length) sum[b] += w.getComponent(i, k);
    }
  let best = -1;
  for (let i = 0; i < sum.length; i++)
    if (best < 0 || sum[i] > sum[best]) best = i;
  return best >= 0 ? sk.bones[best] : null;
}

/** `obj`, put where part `old` is: as large as it at its largest side,
    centred on it, under the same parent (a skinned part's: under the bone
    it follows most, so it moves with it). */
export function fitInPlace(obj, old, root) {
  const box = worldBox(old);
  const want = box.getSize(new Vector3());
  const at = box.getCenter(new Vector3());
  const holder = old.isSkinnedMesh ? mainBone(old) || old.parent : old.parent;
  root.add(obj);
  obj.position.set(0, 0, 0);
  obj.quaternion.identity();
  obj.scale.set(1, 1, 1);
  const own = worldBox(obj);
  const have = own.getSize(new Vector3());
  const k =
    Math.max(want.x, want.y, want.z) / Math.max(have.x, have.y, have.z, 1e-6);
  obj.scale.setScalar(k);
  const now = worldBox(obj).getCenter(new Vector3());
  obj.position.add(at.sub(now));
  obj.updateMatrixWorld(true);
  (holder || root).attach(obj);
  return obj;
}

/** `obj` beside what's there: on the floor, to the right of the scene. */
export function placeBeside(obj, root) {
  const all = worldBox(root);
  root.add(obj);
  const own = worldBox(obj);
  if (all.isEmpty() || own.isEmpty()) return obj;
  const gap = Math.max(0.05, all.getSize(new Vector3()).x * 0.1);
  obj.position.x += all.max.x + gap - own.min.x;
  obj.position.y += all.min.y - own.min.y;
  obj.position.z +=
    all.getCenter(new Vector3()).z - own.getCenter(new Vector3()).z;
  return obj;
}

/* Geometry: one mesh's faces split into two meshes (a painted region made
   a part of its own), and a mesh's loose pieces made parts. */

/** A copy of `g` holding only faces `faces` (indices of its triangles),
    with only the vertices they use. */
export function subGeometry(g, faces) {
  const index = g.index;
  const vert = (f, k) => (index ? index.getX(f * 3 + k) : f * 3 + k);
  const remap = new Map();
  const order = [];
  const tris = new Uint32Array(faces.length * 3);
  let t = 0;
  for (const f of faces)
    for (let k = 0; k < 3; k++) {
      const v = vert(f, k);
      let to = remap.get(v);
      if (to === undefined) {
        to = order.length;
        remap.set(v, to);
        order.push(v);
      }
      tris[t++] = to;
    }
  const out = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const Arr = a.array.constructor;
    const b = new BufferAttribute(
      new Arr(order.length * a.itemSize),
      a.itemSize,
      a.normalized,
    );
    for (let i = 0; i < order.length; i++)
      for (let k = 0; k < a.itemSize; k++)
        b.setComponent(i, k, a.getComponent(order[i], k));
    out.setAttribute(name, b);
  }
  out.setIndex(
    new BufferAttribute(order.length > 65535 ? tris : new Uint16Array(tris), 1),
  );
  // Faces keep their material: groups rebuilt from the faces' own.
  if (g.groups.length > 1) {
    const matOf = (f) =>
      g.groups.find((gr) => f * 3 >= gr.start && f * 3 < gr.start + gr.count)
        ?.materialIndex ?? 0;
    let start = 0;
    for (let i = 1; i <= faces.length; i++) {
      if (i === faces.length || matOf(faces[i]) !== matOf(faces[start])) {
        out.addGroup(start * 3, (i - start) * 3, matOf(faces[start]));
        start = i;
      }
    }
  }
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}
const faceCount = (g) =>
  (g.index ? g.index.count : g.attributes.position.count) / 3;

/** A mesh like `mesh` (skinned to the same skeleton) drawing `geometry`. */
function sibling(mesh, geometry) {
  const mat = Array.isArray(mesh.material)
    ? mesh.material.map((m) => m.clone())
    : mesh.material.clone();
  let out;
  if (mesh.isSkinnedMesh) {
    out = new SkinnedMesh(geometry, mat);
    out.bind(mesh.skeleton, mesh.bindMatrix);
    out.bindMode = mesh.bindMode;
  } else out = new Mesh(geometry, mat);
  out.position.copy(mesh.position);
  out.quaternion.copy(mesh.quaternion);
  out.scale.copy(mesh.scale);
  out.castShadow = mesh.castShadow;
  out.receiveShadow = mesh.receiveShadow;
  return out;
}

/** Mesh `mesh`'s faces grouped into its loose pieces (welded by position,
    so seams in its texture don't split it), largest first; pieces past
    `most` join the last. */
export function loosePieces(mesh, most = 24) {
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const n = faceCount(g);
  const index = g.index;
  const vert = (f, k) => (index ? index.getX(f * 3 + k) : f * 3 + k);
  // Vertices at one place are one vertex.
  g.computeBoundingBox();
  const span = g.boundingBox.getSize(new Vector3()).length() || 1;
  const q = 1e5 / span;
  const keyOf = new Map();
  const weld = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * q)},${Math.round(pos.getY(i) * q)},${Math.round(pos.getZ(i) * q)}`;
    let id = keyOf.get(key);
    if (id === undefined) keyOf.set(key, (id = keyOf.size));
    weld[i] = id;
  }
  const parent = new Int32Array(keyOf.size).map((_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) x = parent[x] = parent[parent[x]];
    return x;
  };
  for (let f = 0; f < n; f++) {
    const a = find(weld[vert(f, 0)]);
    for (let k = 1; k < 3; k++) {
      const b = find(weld[vert(f, k)]);
      if (a !== b) parent[b] = a;
    }
  }
  const groups = new Map();
  for (let f = 0; f < n; f++) {
    const r = find(weld[vert(f, 0)]);
    let list = groups.get(r);
    if (!list) groups.set(r, (list = []));
    list.push(f);
  }
  const pieces = [...groups.values()].sort((a, b) => b.length - a.length);
  if (pieces.length > most) {
    const rest = pieces.splice(most - 1).flat();
    pieces.push(rest);
  }
  return pieces;
}

/** The character's own parts: everything at the scene's top but shapes and
    models put beside it (props). */
export const characterParts = (root) =>
  root.children.filter(
    (c) => !c.userData?.shape && c.userData?.placed !== 'beside',
  );
/** Whether the scene has a skeleton (a skinned mesh). */
export function hasSkeleton(root) {
  let skinned = false;
  root.traverse((o) => (skinned ||= !!o.isSkinnedMesh));
  return skinned;
}

/** A copy of `obj` as it's drawn now, for sending on (to Tripo): its
    meshes in the world, a skinned one in its pose, with no skeleton. */
export function staticCopy(obj) {
  const out = new Group();
  out.name = obj.name || displayName(obj);
  obj.updateWorldMatrix(true, true);
  const v = new Vector3();
  obj.traverseVisible((m) => {
    if (!m.isMesh) return;
    const g = m.geometry.clone();
    g.deleteAttribute('skinIndex');
    g.deleteAttribute('skinWeight');
    for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
    const pos = m.geometry.attributes.position;
    const flat = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      m.getVertexPosition(i, v);
      v.applyMatrix4(m.matrixWorld);
      flat[i * 3] = v.x;
      flat[i * 3 + 1] = v.y;
      flat[i * 3 + 2] = v.z;
    }
    g.setAttribute('position', new BufferAttribute(flat, 3));
    if (g.attributes.normal) g.computeVertexNormals();
    const mat = Array.isArray(m.material)
      ? m.material.map((x) => x.clone())
      : m.material.clone();
    const copy = new Mesh(g, mat);
    copy.name = m.name;
    out.add(copy);
  });
  return out;
}

/* A part copied off its skeleton (partClip.js), pasted: `src` its mesh as it
   rests on the bones (its points and their bones' weights), `skin` { bones
   (names), inverses (each bone's inverse bind matrix, 16 numbers apiece),
   bind (the mesh's bind matrix), pose (each bone where it was in the world) }. */
const matrixAt = (list, i) => new Matrix4().fromArray(list, i * 16);
/** The part bound to `bones` (this scene's, by the names it had): it moves
    with them as it did with its own. */
function reboundMesh(src, skin, bones) {
  const mesh = new SkinnedMesh(src.geometry.clone(), src.material);
  mesh.name = src.name;
  mesh.userData = JSON.parse(JSON.stringify(src.userData || {}));
  mesh.bind(
    new Skeleton(
      bones,
      bones.map((_, i) => matrixAt(skin.inverses, i)),
    ),
    new Matrix4().fromArray(skin.bind),
  );
  mesh.frustumCulled = false;
  return mesh;
}
/** Where a part bound to the skeleton with bone `bone` goes: beside a mesh
    already on it, else beside its top bone. */
function rigHolder(bone, root) {
  let found = null;
  root.traverse((x) => {
    if (!found && x.isSkinnedMesh && x.skeleton?.bones.includes(bone))
      found = x.parent;
  });
  if (found) return found;
  let top = bone;
  while (top.parent?.isBone) top = top.parent;
  return top.parent || root;
}
/** The part as it stood on its old skeleton, still: its points where its
    bones had them, in the world, and no skin. */
function stillMesh(src, skin) {
  const g = src.geometry.clone();
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const si = g.attributes.skinIndex;
  const sw = g.attributes.skinWeight;
  const bind = new Matrix4().fromArray(skin.bind);
  const mats = (skin.bones || []).map((_, i) =>
    matrixAt(skin.pose, i).multiply(matrixAt(skin.inverses, i)).multiply(bind),
  );
  const out = new Float32Array(pos.count * 3);
  const normals = nrm ? new Float32Array(pos.count * 3) : null;
  const m = new Matrix4();
  const nm = new Matrix3();
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    m.elements.fill(0);
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const w = si && sw ? sw.getComponent(i, k) : 0;
      const b = w ? mats[si.getComponent(i, k)] : null;
      if (!b) continue;
      total += w;
      for (let e = 0; e < 16; e++) m.elements[e] += b.elements[e] * w;
    }
    // (Points on no bone stay where the mesh had them.)
    if (!total) m.copy(bind);
    else if (Math.abs(total - 1) > 1e-4)
      for (let e = 0; e < 16; e++) m.elements[e] /= total;
    v.fromBufferAttribute(pos, i)
      .applyMatrix4(m)
      .toArray(out, i * 3);
    if (normals)
      v.fromBufferAttribute(nrm, i)
        .applyMatrix3(nm.setFromMatrix4(m))
        .normalize()
        .toArray(normals, i * 3);
  }
  g.setAttribute('position', new BufferAttribute(out, 3));
  if (normals) g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.deleteAttribute('skinIndex');
  g.deleteAttribute('skinWeight');
  g.deleteAttribute('tangent');
  for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
  g.computeBoundingBox();
  g.computeBoundingSphere();
  const mesh = new Mesh(g, src.material);
  mesh.name = src.name;
  mesh.userData = JSON.parse(JSON.stringify(src.userData || {}));
  return mesh;
}

/* Several models in one scene: what moves when a part is moved, the
   floor they stand on, a part's triangles as drawn, and what a scatter
   copies. */

/** What moves when part `o` is moved: a skinned mesh's armature with it
    (the mesh alone, moved, moves nothing it draws). */
export function movableOf(o, root) {
  // A part that bends with the body moves as the body does: with its rig.
  if (o?.userData?.bends && !o.isSkinnedMesh) {
    let skin = null;
    o.traverse((x) => (skin ||= x.isSkinnedMesh ? x : null));
    if (skin) o = skin;
  }
  if (!o?.isSkinnedMesh || !o.skeleton?.bones.length) return o;
  const bone = o.skeleton.bones[0];
  for (let x = o.parent; x && x !== root; x = x.parent)
    for (let y = bone; y; y = y.parent) if (y === x) return x;
  return o;
}
const inside = (o, outer) => {
  for (let x = o; x; x = x.parent) if (x === outer) return true;
  return false;
};
/** The box of what draws in the scene but `skip` (objects), or empty. */
function restBox(root, skip = []) {
  const box = new Box3();
  root.updateMatrixWorld(true);
  root.traverseVisible((m) => {
    if (m.isMesh && !skip.some((s) => inside(m, s))) box.union(worldBox(m));
  });
  return box;
}
/** The floor under parts `ids`: the lowest point of everything else that
    draws, or 0 (the ground) when there's nothing else. */
export function floorOf(root, ids = []) {
  const box = restBox(
    root,
    ids
      .map((id) => byId(root, id))
      .filter(Boolean)
      .map((o) => movableOf(o, root)),
  );
  return box.isEmpty() ? 0 : box.min.y;
}
/** The scene's objects, each moved as one: what was put in it (library
    models, shapes, code's builds, scatters) each on its own, and the
    model's own parts together; [] when there's only the model. Each
    { id (the model's own several: 'model'), name, objs }. */
export function objectsOf(root) {
  const own = [];
  const out = [];
  for (const c of root.children) {
    if (!drawsSomething(c) || c.userData.emitter) continue;
    if (
      c.userData.placed === 'beside' ||
      c.userData.shape ||
      c.userData.scatter
    )
      out.push({ id: c.userData.fid, name: displayName(c), objs: [c] });
    else own.push(c);
  }
  if (!out.length) return [];
  if (own.length)
    out.unshift(
      own.length === 1
        ? { id: own[0].userData.fid, name: displayName(own[0]), objs: own }
        : { id: 'model', name: 'the model', objs: own },
    );
  return out;
}
const meshesUnder = (objs) => {
  const out = [];
  for (const o of objs) o.traverseVisible((m) => m.isMesh && out.push(m));
  return out;
};
/** Where the scene's objects stand (measure.js), by id: what each rests
    on (another's id, 'floor' (the scene's lowest point) or null), how far
    off it (metres: above 0 floating, below sunk in) and what it runs into. */
export function relationsOf(root, objects = objectsOf(root)) {
  if (objects.length < 2) return {};
  root.updateMatrixWorld(true);
  const all = worldBox(root);
  return relations(
    objects.map((o) => ({
      id: o.id,
      tris: worldTriangles(meshesUnder(o.objs), { most: 300000 }),
    })),
    { floor: all.isEmpty() ? 0 : all.min.y },
  );
}
const cm = (v) => `${Math.round(v * 1000) / 10} cm`;
const sizeCm = (b) => {
  const s = b.getSize(new Vector3());
  return `${[s.x, s.y, s.z].map((v) => Math.round(v * 1000) / 10).join(' × ')} cm`;
};
const where = (rel, nameOf) =>
  !rel?.on
    ? 'over nothing'
    : `${rel.gap > 0 ? `floats ${cm(rel.gap)} above` : rel.gap < 0 ? `is sunk ${cm(-rel.gap)} into` : 'rests on'} ${rel.on === 'floor' ? 'the floor' : nameOf(rel.on)}${rel.into?.length ? `, and runs into ${rel.into.map(nameOf).join(', ')}` : ''}`;
/** The scene's objects for the agent: each one's id, name, its bottom and
    top, and where it stands ([] with only the model). */
export function objectsBrief(root) {
  const objs = objectsOf(root);
  if (!objs.length) return [];
  const rel = relationsOf(root, objs);
  return objs.map((o) => {
    const b = new Box3();
    for (const x of o.objs) b.union(worldBox(x));
    const r = rel[o.id] || {};
    return {
      id: o.id,
      name: o.name,
      bottom: r3(b.min.y),
      top: r3(b.max.y),
      on: r.on ?? null,
      ...(r.gap ? { gap: r3(r.gap) } : {}),
      ...(r.into?.length ? { into: r.into } : {}),
    };
  });
}
/** What parts `ids` (a change's) are now, measured, for the agent's check:
    each object they're in, its size and where it stands; one worn on a
    bone, its size beside that part of the body. */
export function changeFacts(root, ids, { pupils = null } = {}) {
  const objs = objectsOf(root);
  const rel = objs.length > 1 ? relationsOf(root, objs) : {};
  const nameOf = (id) => {
    const o = objs.find((x) => x.id === id);
    return o ? `${o.name} (${id})` : id;
  };
  const body = bodyPartsOf(root);
  const out = [];
  const seen = new Set();
  for (const id of ids) {
    const part = byId(root, id);
    if (!part) continue;
    // Worn on a bone: beside the body part it's on.
    let bone = null;
    for (let x = part.parent; x && !bone; x = x.parent) if (x.isBone) bone = x;
    const obj = !bone && objs.find((o) => o.objs.some((x) => inside(part, x)));
    if (obj && obj.id !== 'model' && !seen.has(obj.id)) {
      seen.add(obj.id);
      const b = new Box3();
      for (const x of obj.objs) b.union(worldBox(x));
      // The floor is the scene's lowest point: one put below everything
      // else would "rest on" it. Said as it is: sunk below their floor.
      const rest = restBox(root, obj.objs);
      const under =
        !rest.isEmpty() &&
        rel[obj.id]?.on === 'floor' &&
        b.min.y < rest.min.y - 0.003;
      out.push(
        `${obj.name} (${obj.id}) is ${sizeCm(b)}, its base at y ${r3(b.min.y)}, and ${under ? `sunk ${cm(rest.min.y - b.min.y)} below the floor everything else stands on (y ${r3(rest.min.y)}), so the floor cuts through it: lift it above y ${r3(rest.min.y)}, or lift the rest onto it if it's a base for them` : where(rel[obj.id], nameOf)}`,
      );
    } else if (bone && !seen.has(id)) {
      seen.add(id);
      const b = worldBox(part);
      const bones = [];
      root.traverse((x) => x.isBone && bones.push(x));
      const roles = boneRoles(
        bones.map((x) => x.name),
        bones,
      );
      let role = null;
      for (let x = bone; x && !role; x = x.parent)
        role =
          Object.keys(roles).find((r) => roles[r] === x.name && body[r]) ||
          null;
      const bp = role && body[role];
      const pb = bp && new Box3(new Vector3(...bp.min), new Vector3(...bp.max));
      // In the model's own units (a character a unit tall isn't in metres),
      // and as a share of the body part it's on.
      const sz = (x) => x.getSize(new Vector3()).toArray().map(r3).join(' × ');
      const times = (a, c) =>
        `${Math.round((a / Math.max(c, 1e-6)) * 100) / 100}×`;
      const [ws, ps] = [b.getSize(new Vector3()), pb?.getSize(new Vector3())];
      out.push(
        `${displayName(part)} (${id}) is ${sz(b)} (its own units), from y ${r3(b.min.y)} to ${r3(b.max.y)}, worn on ${bone.name}` +
          (pb
            ? `; the ${role} it's on (as it moves with it, with its hair) is ${sz(pb)}, from y ${r3(pb.min.y)} to ${r3(pb.max.y)}: this is ${times(ws.x, ps.x)} its width, ${times(ws.y, ps.y)} its height`
            : '') +
          // On the head, how far up it its lowest point is (a brim at the
          // brows is about 70%; at 95% it perches on top of the hair).
          (pb && role === 'head'
            ? `; its lowest point is ${Math.round(((b.min.y - pb.min.y) / Math.max(ps.y, 1e-6)) * 100)}% up the head` +
              seatFact(part, b, pb, bp)
            : '') +
          (pb ? wornDepth(b, pb, bp, role) : '') +
          (pb && role === 'head' && pupils ? onEyes(part, bp, pupils) : '') +
          (pb && /Hand$/.test(role)
            ? heldFact(part, b, ws, pb, root, roles, role, body.head?.faces)
            : '') +
          scaleFact(
            part,
            ws,
            ps,
            role,
            body,
            Object.keys(roles).find((r) => roles[r] === bone.name) || null,
          ),
      );
    }
    if (out.length >= 6) break;
  }
  // What's on them: their material layers, top first, so what it stacked is
  // read back with its ids.
  const stacks = stacksOf(root);
  for (const id of new Set(ids)) {
    const part = byId(root, id);
    if (part && stacks[id] && out.length < 8)
      out.push(
        `${displayName(part)} (${id}) wears material layers, top first: ${stackWords(stacks[id])}${shadersOf(root)[id] ? `, all over its ${partShaderLabel(shadersOf(root)[id])} shader` : ''}`,
      );
  }
  // Words: what they read and how their letters move, so a title asked to
  // come in moving and left still is seen.
  const texts = textsOf(root);
  for (const id of new Set(ids)) {
    const part = byId(root, id);
    if (part?.userData.shape !== 'text' || out.length >= 8) continue;
    out.push(
      `${displayName(part)} (${id}) reads “${String(paramsOf(part).text || '').slice(0, 60)}”; its letters' animation: ${texts[id] ? textAnimWords(texts[id]) : 'none (they stand still)'}`,
    );
  }
  // Two parts of one name (a sword made again beside the first): say so,
  // so a leftover is deleted.
  const named = new Map();
  root.traverse((o) => {
    if (!o.userData?.fid || o === root || o.isBone) return;
    const k = displayName(o);
    if (k === 'Part' || k === 'Group') return;
    (named.get(k) || named.set(k, []).get(k)).push(o);
  });
  for (const id of ids) {
    const part = byId(root, id);
    const same =
      part &&
      (named.get(displayName(part)) || []).filter(
        (o) => !o.parent || !inside(o.parent, part),
      );
    const tops = same?.filter(
      (o) => !same.some((x) => x !== o && inside(o, x)),
    );
    if (tops?.length > 1 && out.length < 7)
      out.push(
        `There are ${tops.length} parts called ${displayName(part)} (${tops.map((o) => o.userData.fid).join(', ')}): if one is left over from before, delete it`,
      );
  }
  return out;
}
/** What's worn, front to back and how far off the body part it's on, where
    a picture is hard to read: glasses sunk in a head and glasses floating
    off it look much alike from the front. */
function wornDepth(b, pb, bp, role) {
  const off = Math.hypot(
    ...['x', 'y', 'z'].map((k) =>
      Math.max(pb.min[k] - b.max[k], 0, b.min[k] - pb.max[k]),
    ),
  );
  const marks = [
    bp.eyes !== undefined ? `the eyes at y ${bp.eyes}` : '',
    bp.nose ? `the nose tip at z ${bp.nose[2]}` : '',
    bp.faceWide ? `the face ${bp.faceWide} wide at the eyes` : '',
    bp.ears ? `the ears at z ${r3((bp.ears[0][2] + bp.ears[1][2]) / 2)}` : '',
  ]
    .filter(Boolean)
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1');
  return (
    `; front to back it runs from z ${r3(b.min.z)} to ${r3(b.max.z)}, the ${role} from z ${r3(pb.min.z)} to ${r3(pb.max.z)}` +
    (marks ? `, ${marks}` : '') +
    (off > 1e-3 ? `; it's ${r3(off)} clear of the ${role}, not on it` : '')
  );
}
/** A part's points in the world, at most about `most` of them. */
function pointsIn(o, most = 6000) {
  const out = [];
  let n = 0;
  o.traverse(
    (x) =>
      x.isMesh &&
      x.visible &&
      x.geometry?.attributes.position &&
      (n += x.geometry.attributes.position.count),
  );
  const step = Math.max(1, Math.ceil(n / most));
  o.updateMatrixWorld(true);
  o.traverse((x) => {
    const p = x.isMesh && x.visible && x.geometry?.attributes.position;
    if (!p) return;
    for (let i = 0; i < p.count; i += step)
      out.push(
        new Vector3().fromBufferAttribute(p, i).applyMatrix4(x.matrixWorld),
      );
  });
  return out;
}
/** Where something worn on the face (glasses) sits against the eyes, from
    the front: on each side of the face's middle line, its ring's own middle
    (halfway between its top and its bottom, which lie over its middle however
    it's turned in) against that eye (`pupils`, proc.js eyesOf, or a function
    for them), and how big the ring is against a lens's size there, a quarter
    of the distance between the pupils. The middle of the glasses' front read
    9 mm off on big rings turned in, as that front is their inner half. Only
    for what spans both eyes. */
function onEyes(part, bp, pupils) {
  const eyes = typeof pupils === 'function' ? pupils() : pupils;
  if (!eyes || !bp.nose) return '';
  const [fx, fz] =
    { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[bp.faces] ||
    (Array.isArray(bp.faces) ? bp.faces : [0, 1]);
  const [lx, lz] = [fz, -fx];
  const pts = pointsIn(part);
  if (pts.length < 8) return '';
  const side = (p) => (p.x - bp.nose[0]) * lx + (p.z - bp.nose[2]) * lz;
  const deep = (p) => (p.x - bp.nose[0]) * fx + (p.z - bp.nose[2]) * fz;
  const [eL, eR] = eyes.map((e) => new Vector3(...e));
  const spacing = eL.distanceTo(eR);
  const words = [];
  const turns = [];
  for (const [e, sgn, who] of [
    [eL, 1, 'left'],
    [eR, -1, 'right'],
  ]) {
    const own = pts.filter(
      (p) => Math.sign(side(p)) === sgn && p.distanceTo(e) < spacing,
    );
    if (own.length < 4) return '';
    const ys = own.map((p) => p.y);
    const [hi, lo] = [Math.max(...ys), Math.min(...ys)];
    const tol = (hi - lo) * 0.08;
    const mean = (list) =>
      list.reduce((a, p) => a.add(p), new Vector3()).divideScalar(list.length);
    const c = mean([
      mean(own.filter((p) => p.y >= hi - tol)),
      mean(own.filter((p) => p.y <= lo + tol)),
    ]);
    const out = (side(c) - side(e)) * sgn;
    const up = c.y - e.y;
    // How far it's turned from the face's front: its ring's points (about
    // its radius from its middle, from the front; a bridge or an arm leaves
    // that band) lie flattest across the way it faces.
    const r = (hi - lo) / 2;
    const ring = own.filter((p) => {
      const d = Math.hypot(side(p) - side(c), p.y - c.y);
      return d > r * 0.8 && d < r * 1.05;
    });
    const n = ring.length >= 8 ? flattest(ring) : null;
    const turn = n
      ? Math.round(
          (Math.acos(Math.min(1, Math.abs(n.x * fx + n.z * fz))) * 180) /
            Math.PI,
        )
      : null;
    if (turn !== null) turns.push(turn);
    words.push(
      `its ${who} ring's middle ${cm(Math.abs(out))} ${out >= 0 ? 'out from' : 'in from'} and ${cm(Math.abs(up))} ${up >= 0 ? 'above' : 'below'} the eye's and ${cm(deep(c) - deep(e))} in front of it, ${cm(r)} in radius${turn === null ? '' : `, turned ${turn}° from the face's front`}`,
    );
  }
  const edgeOn = turns.some((t) => t > 12)
    ? `; turned more than about 8°, the far lens goes edge-on from three-quarters: build them nearly flat in one frame, turned in 6°`
    : '';
  return `; from the front, ${words.join('; ')} (head.lensAt: each ring centred on its eye within a few millimetres, just clear of the bridge of the nose; a lens here is about ${cm(spacing / 4)} in radius, head.lens, a quarter of the distance between the pupils)${edgeOn}`;
}
/** The way points `pts` (a ring's) lie flattest across: the least of their
    spread's three axes. */
function flattest(pts) {
  const m = pts
    .reduce((a, p) => a.add(p), new Vector3())
    .divideScalar(pts.length);
  const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const p of pts) {
    const q = [p.x - m.x, p.y - m.y, p.z - m.z];
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) C[a * 3 + b] += q[a] * q[b];
  }
  // The largest axis of (trace - C) is C's smallest.
  const tr = C[0] + C[4] + C[8];
  let v = [0.3, 0.2, 0.93];
  for (let k = 0; k < 60; k++) {
    const x = [0, 1, 2].map(
      (a) =>
        tr * v[a] -
        (C[a * 3] * v[0] + C[a * 3 + 1] * v[1] + C[a * 3 + 2] * v[2]),
    );
    const l = Math.hypot(...x) || 1;
    v = x.map((t) => t / l);
  }
  return new Vector3(...v);
}
/** The main line of points `pts`: their middle and the way they run most. */
function mainLine(pts) {
  const c = pts
    .reduce((a, p) => a.add(p), new Vector3())
    .divideScalar(pts.length);
  let d = new Vector3(0.31, 0.53, 0.79);
  for (let k = 0; k < 24; k++) {
    const n = new Vector3();
    for (const p of pts) {
      const q = p.clone().sub(c);
      n.addScaledVector(q, q.dot(d));
    }
    if (n.lengthSq() < 1e-18) break;
    d = n.normalize();
  }
  return { c, d };
}
/** The points of a character's skinned meshes that move with body part
    `want` (a role: rightHand, its fingers with it), in the world as posed. */
function pointsOfRole(root, want) {
  const out = [];
  const v = new Vector3();
  root.traverseVisible((m) => {
    if (!m.isSkinnedMesh || !m.skeleton) return;
    const bones = m.skeleton.bones;
    const roles = boneRoles(
      bones.map((b) => b.name),
      bones,
    );
    const target = bones.find((b) => b.name === roles[want]);
    if (!target) return;
    const under = bones.map((b) => {
      for (let x = b; x; x = x.parent) if (x === target) return true;
      return false;
    });
    const si = m.geometry.attributes.skinIndex,
      sw = m.geometry.attributes.skinWeight,
      pos = m.geometry.attributes.position;
    if (!si || !sw) return;
    for (let i = 0; i < pos.count; i++) {
      let best = 0,
        w = -1;
      for (let k = 0; k < 4; k++)
        if (sw.getComponent(i, k) > w)
          ((w = sw.getComponent(i, k)), (best = si.getComponent(i, k)));
      if (under[best])
        out.push(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).clone());
    }
  });
  return out;
}
/** The triangles of a character's skinned meshes that move with body part
    `want` (a role), as posed, as one plain mesh in the world, for rays. */
function meshOfRole(root, want) {
  const pos = [];
  const tri = [];
  const v = new Vector3();
  root.traverseVisible((m) => {
    if (!m.isSkinnedMesh || !m.skeleton) return;
    const bones = m.skeleton.bones;
    const roles = boneRoles(
      bones.map((b) => b.name),
      bones,
    );
    const target = bones.find((b) => b.name === roles[want]);
    if (!target) return;
    const under = bones.map((b) => {
      for (let x = b; x; x = x.parent) if (x === target) return true;
      return false;
    });
    const g = m.geometry,
      si = g.attributes.skinIndex,
      sw = g.attributes.skinWeight;
    if (!si || !sw) return;
    const n = g.attributes.position.count;
    const mine = (i) => {
      let best = 0,
        w = -1;
      for (let k = 0; k < 4; k++)
        if (sw.getComponent(i, k) > w)
          ((w = sw.getComponent(i, k)), (best = si.getComponent(i, k)));
      return under[best];
    };
    const index = g.index ? g.index.array : null;
    const count = index ? index.length : n;
    const at = new Map();
    const put = (i) => {
      if (!at.has(i)) {
        at.set(i, pos.length / 3);
        m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
        pos.push(v.x, v.y, v.z);
      }
      return at.get(i);
    };
    const flags = new Uint8Array(n);
    for (let i = 0; i < n; i++) flags[i] = mine(i) ? 1 : 0;
    for (let f = 0; f + 2 < count; f += 3) {
      const [a, b, c] = index
        ? [index[f], index[f + 1], index[f + 2]]
        : [f, f + 1, f + 2];
      if (flags[a] || flags[b] || flags[c]) tri.push(put(a), put(b), put(c));
    }
  });
  if (!tri.length) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(tri);
  const mesh = new Mesh(g, new MeshStandardMaterial({ side: 2 }));
  mesh.updateMatrixWorld(true);
  return mesh;
}
/** How something held lies (`part`, on hand `role`, on a character facing
    `faces`): the way its far end points from the hand, its angle to the
    forearm's line, where the hand is along it, how much of the hand is
    inside its grip, how much of its grip under the hand shows from the front
    and three-quarters (an open hand shows it running between the thumb and
    the fingers; a fist hides it), and how far past the hand its guard is
    against a finger's width. */
export function heldLie(root, part, role, roles = null, faces = null) {
  const pts = pointsIn(part);
  if (pts.length < 8) return null;
  const { c, d } = mainLine(pts);
  const ts = pts.map((p) => p.clone().sub(c).dot(d));
  const [lo, hi] = [Math.min(...ts), Math.max(...ts)];
  if (hi - lo < 1e-6) return null;
  // As wide as it's long isn't something held by a handle.
  const wide = Math.max(
    ...pts.map((p) =>
      p.clone().sub(c).addScaledVector(d, -p.clone().sub(c).dot(d)).length(),
    ),
  );
  if (hi - lo < wide * 3) return null;
  if (!roles) {
    const bones = [];
    root.traverse((x) => x.isBone && bones.push(x));
    roles = boneRoles(
      bones.map((x) => x.name),
      bones,
    );
  }
  const bone = (r) => {
    let o = null;
    root.traverse((x) => (o ||= x.isBone && x.name === roles[r] ? x : null));
    return o;
  };
  const side = role.replace('Hand', '');
  const [fore, wrist] = [bone(side + 'Forearm'), bone(role)];
  if (!fore || !wrist) return null;
  const [e, w] = [
    fore.getWorldPosition(new Vector3()),
    wrist.getWorldPosition(new Vector3()),
  ];
  const arm = w.clone().sub(e).normalize();
  const hand = pointsOfRole(root, role);
  const palm = hand.length
    ? hand.reduce((a, p) => a.add(p), new Vector3()).divideScalar(hand.length)
    : w;
  // The hand along it, and the far end's way from there.
  const at = palm.clone().sub(c).dot(d);
  const way = hi - at >= at - lo ? d.clone() : d.clone().negate();
  const angle =
    (Math.acos(Math.min(1, Math.abs(way.dot(arm)))) * 180) / Math.PI;
  // Its grip by the hand: the middle line of what's within a hand's
  // reach along it, its radius their middle distance from that line.
  const reach = Math.max(
    0.02,
    hand.length ? Math.max(...hand.map((p) => p.distanceTo(palm))) * 0.6 : 0.03,
  );
  const grip = pts.filter(
    (p) => Math.abs(p.clone().sub(c).dot(d) - at) < reach,
  );
  let inside = 0,
    by = 0,
    radius = 0;
  if (grip.length >= 8) {
    const gc = grip
      .reduce((a, p) => a.add(p), new Vector3())
      .divideScalar(grip.length);
    const off = (p) =>
      p.clone().sub(gc).addScaledVector(d, -p.clone().sub(gc).dot(d)).length();
    const rs = grip.map(off).sort((x, y) => x - y);
    radius = rs[rs.length >> 1];
    for (const p of hand) {
      if (Math.abs(p.clone().sub(gc).dot(d)) > reach) continue;
      by++;
      if (off(p) < radius * 0.85) inside++;
    }
  }
  const deg = (v) =>
    Math.round((Math.asin(Math.max(-1, Math.min(1, v))) * 180) / Math.PI);
  const out = {
    way: way.toArray().map(r3),
    angle: Math.round(angle),
    rise: deg(way.y),
    hang: deg(-arm.y),
    along: Math.max(
      0,
      Math.min(100, Math.round(((at - lo) / (hi - lo)) * 100)),
    ),
    inside,
    by,
    radius: r3(radius),
  };
  if (grip.length < 8 || !hand.length || !(radius > 0)) return out;
  // The hand round its grip: its points within a few radii of the line.
  const gc = grip
    .reduce((a, p) => a.add(p), new Vector3())
    .divideScalar(grip.length);
  const tOf = (p) => p.clone().sub(gc).dot(d);
  const offOf = (p) => p.clone().sub(gc).addScaledVector(d, -tOf(p)).length();
  const round = hand
    .filter((p) => offOf(p) < radius * 5 && Math.abs(tOf(p)) < reach * 2)
    .map(tOf)
    .sort((a, b) => a - b);
  if (round.length < 2) return out;
  const [hLo, hHi] = [
    round[Math.floor(round.length * 0.15)],
    round[Math.floor(round.length * 0.85)],
  ];
  // From the front and 30° to either side, a little above, a hand's length
  // times eight off: the share of its grip's surface under the hand that
  // the hand leaves showing.
  const handMesh = meshOfRole(root, role);
  const [fx, fz] =
    { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[faces] ||
    (Array.isArray(faces) ? faces : [0, 1]);
  const under = grip.filter(
    (p) => tOf(p) > hLo && tOf(p) < hHi && offOf(p) < radius * 1.3,
  );
  if (handMesh && under.length >= 8) {
    const far = Math.max(...hand.map((p) => p.distanceTo(palm))) * 8;
    const ray = new Raycaster();
    const step = Math.max(1, Math.floor(under.length / 40));
    let seen = 0,
      n = 0;
    for (const yaw of [-30, 0, 30]) {
      const a = (yaw * Math.PI) / 180;
      const dir = new Vector3(
        fx * Math.cos(a) + fz * Math.sin(a),
        0.25,
        fz * Math.cos(a) - fx * Math.sin(a),
      ).normalize();
      const cam = gc.clone().addScaledVector(dir, far);
      for (let i = 0; i < under.length; i += step) {
        const p = under[i];
        ray.set(cam, p.clone().sub(cam).normalize());
        ray.far = cam.distanceTo(p) - radius * 0.1;
        n++;
        if (!ray.intersectObject(handMesh, false).length) seen++;
      }
    }
    handMesh.geometry.dispose();
    out.shows = Math.round((100 * seen) / Math.max(1, n));
  }
  // The guard: past the hand toward the far end, the first of it standing
  // out from its line more than twice the grip's radius; against a finger's
  // width on this hand (its frame's), at least the grip's thickness.
  const sgn = way.dot(d) >= 0 ? 1 : -1;
  const edge = sgn > 0 ? round[round.length - 1] : -round[0];
  const wider = pts
    .filter((p) => tOf(p) * sgn > edge * 0.5 && offOf(p) > radius * 1.8)
    .map((p) => tOf(p) * sgn);
  if (wider.length) {
    const hips = bone('hips');
    const flat = [];
    for (const p of hand) flat.push(p.x, p.y, p.z);
    const frame = handFrame(
      flat,
      w.toArray(),
      hips ? hips.getWorldPosition(new Vector3()).toArray() : null,
      [fx, fz],
    );
    out.guard = r3(Math.min(...wider) - edge);
    out.finger = r3(
      Math.max(frame ? 2 * (frame.reach - frame.handle) : 0, radius * 2),
    );
  }
  return out;
}
/* Out of scale: what a character holds or wears against the whole character, so
   a sword longer than the hero or a helmet three heads wide is said, with how
   much to scale it. Only on a whole person (a head and feet to measure its
   height by). */
const HELD = [
  // [what, its name, the share of its wielder's height it reads as at most and at least, the share to aim for, in words]
  [
    'pole',
    /staff|spear|lance|pike|polearm|halberd|glaive|scythe|trident|banner|flag|pole|wand of|quarterstaff/,
    1.3,
    0.5,
    1,
    'a staff or a spear is about 0.8 to 1.2 of its wielder’s height',
  ],
  [
    'two',
    /great ?sword|claymore|zweih|great ?axe|maul|war ?hammer|two.?hand|longbow/,
    0.95,
    0.35,
    0.7,
    'a two-handed sword or axe is about 0.6 to 0.8 of its wielder’s height',
  ],
  [
    'one',
    /./,
    0.72,
    0.1,
    0.55,
    'a sword is about 0.45 to 0.6 of its wielder’s height, an axe or a mace 0.35 to 0.5, a dagger about 0.2',
  ],
];
// What's worn on the head, by its name: [name, the most and least it is
// across against the head, the width to aim for, in words].
const HEADWEAR = [
  [
    /(^|\b)(hat|brim|sombrero|witch|wizard|cowboy|fedora|bonnet|bicorne|tricorne)/,
    2.6,
    0.9,
    1.8,
    'a hat with a brim is up to about 2.4 of the head\u2019s width',
  ],
  [
    /helm|hood|cap\b|crown|circlet|tiara|coronet|diadem|mask|headband|cowl|bandana|turban|goggles|visor/,
    1.6,
    0.75,
    1.25,
    'a helmet, a hood or a crown sits close, about 1.1 to 1.4 of the head\u2019s width',
  ],
  [
    /./,
    2.0,
    0.6,
    1.3,
    'what\u2019s worn on the head is about 1.1 to 1.5 of its width, a hat with a brim up to 2.4',
  ],
];
const r2 = (v) => Math.round(v * 100) / 100;
function scaleFact(part, ws, ps, role, body, on = null) {
  const feet = [body.leftFoot, body.rightFoot].filter(Boolean);
  if (!body.head || !feet.length) return '';
  const tall = body.head.max[1] - Math.min(...feet.map((f) => f.min[1]));
  if (!(tall > 1e-6)) return '';
  const long = Math.max(ws.x, ws.y, ws.z);
  const share = long / tall;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const name = displayName(part).toLowerCase();
  // Held: on a hand's bone (whether or not the hand has points of its own).
  if (/Hand$/.test(on || role || '')) {
    const [, , most, least, aim, says] = HELD.find(([, re]) => re.test(name));
    if (share > most)
      return `; it's ${r3(long)} long, ${pct(share)} of the character's height (${r3(tall)}): too big for what it is (${says}), so it reads as a giant's: scale it by about ${r2(aim / share)} about its grip`;
    if (share < least)
      return `; it's ${r3(long)} long, ${pct(share)} of the character's height (${r3(tall)}): too small for what it is (${says}), so it reads as a toy: scale it by about ${r2(aim / share)} about its grip`;
    return '';
  }
  // Worn: against the part of the body it's on.
  if (!ps) return '';
  // (Across, whichever way the character faces: the wider of its sides.)
  const wide = Math.max(ws.x, ws.z) / Math.max(ps.x, ps.z, 1e-6),
    high = ws.y / Math.max(ps.y, 1e-6);
  if (role === 'head') {
    // By what it is: what sits close (a helmet, a hood, a crown) or a hat
    // with a brim, which may reach well past the head.
    const [most, least, aim, says] = HEADWEAR.find(([re]) =>
      re.test(name),
    ).slice(1);
    if (wide > most || (wide > most * 0.85 && high > 1.6))
      return `; it's ${r2(wide)}× the head's width: too big for the head (${says}), so scale it by about ${r2(aim / wide)} about where it sits`;
    if (wide < least)
      return `; it's ${r2(wide)}× the head's width: too small for the head (${says}), so scale it by about ${r2(aim / wide)} about where it sits`;
    return '';
  }
  // Anything worn taller than the whole character is out of scale with it.
  if (ws.y > tall * 1.1)
    return `; it's taller than the character (${pct(ws.y / tall)} of its height): too big for it, so scale it by about ${r2((tall * 0.5) / ws.y)}`;
  return '';
}
/* Where a helmet or a hat sits on the head (one sized right can still sit with
   its rim over the eyes): its rim at the brows, about 60 to 70% up the head
   (the head's box takes in the hair), not over the face nor perched on top. A
   mask, a visor, a hood or a full helm comes down further, so it's left be. */
const SEATED =
  /hat|brim|helm|crown|circlet|tiara|coronet|diadem|cap\b|headband|witch|wizard|cowboy|fedora|bonnet/;
const LOW_ON_PURPOSE =
  /mask|visor|hood|cowl|full|great ?helm|barbute|goggles|bandana|veil/;
/** The lowest of piece `part`'s points over the brows (above the eyes, a
    little to each side of the vertical line through the nose's tip,
    `bp.nose`, not on it, where a nose guard runs down): a helmet's edge at
    the brow; null when none are there or the face isn't known. */
function browEdge(part, bp) {
  const nose = bp?.nose;
  if (
    !Array.isArray(nose) ||
    !Number.isFinite(bp?.eyes) ||
    !Number.isFinite(bp?.faceWide)
  )
    return null;
  part.updateMatrixWorld(true);
  const [near, far] = [bp.faceWide * 0.12, bp.faceWide * 0.45];
  const v = new Vector3();
  let low = Infinity;
  part.traverse((m) => {
    const pos =
      m.isMesh && m.visible !== false && m.geometry?.attributes?.position;
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 40000));
    for (let i = 0; i < pos.count; i += step) {
      (m.isSkinnedMesh
        ? m.getVertexPosition(i, v)
        : v.fromBufferAttribute(pos, i)
      ).applyMatrix4(m.matrixWorld);
      const d = Math.hypot(v.x - nose[0], v.z - nose[2]);
      if (v.y > bp.eyes && d > near && d < far) low = Math.min(low, v.y);
    }
  });
  return Number.isFinite(low) ? low : null;
}
function seatFact(part, b, pb, bp = null) {
  const name = displayName(part).toLowerCase();
  if (!SEATED.test(name) || LOW_ON_PURPOSE.test(name)) return '';
  const tall = Math.max(pb.max.y - pb.min.y, 1e-6);
  // Its rim: where a piece made in code says it is (gearKit.js: below it,
  // cheek guards hang lower), else its edge over the face (a helmet whose
  // guards run down past the jaw, as Tripo makes them, isn't seated by their
  // tips), else its lowest point.
  const rim = Number.isFinite(part.userData?.rim)
    ? part.localToWorld(new Vector3(0, part.userData.rim, 0)).y
    : (browEdge(part, bp) ?? b.min.y);
  // The brows: from the eyes and the face's width when they're found (a
  // head's box takes in its hair, a tall braid lifting its top), else
  // about 62% up the head.
  if (Number.isFinite(bp?.eyes) && Number.isFinite(bp?.faceWide)) {
    const brow = bp.eyes + bp.faceWide * 0.28;
    if (rim < brow - bp.faceWide * 0.12)
      return `, so its rim comes down over the eyes (the eyes at y ${r3(bp.eyes)}, the brows about y ${r3(brow)}): lift it by about ${r3(brow - rim)}`;
    if (rim > brow + bp.faceWide * 0.45)
      return `, so it perches on top of the head, its rim ${r3(rim - brow)} over the brows (about y ${r3(brow)}): lower it by about ${r3(rim - brow)}`;
    return '';
  }
  const low = (rim - pb.min.y) / tall;
  if (low < 0.45)
    return `, so its rim comes down over the face (a helmet's or a hat's rim sits at the brows, about 60 to 70% up the head): lift it by about ${r3((0.62 - low) * tall)}`;
  if (low > 0.92)
    return `, so it perches on top of the head: lower it by about ${r3((low - 0.7) * tall)} so its rim sits at the brows`;
  return '';
}
/** Which hand bone `holder` is, or is on (a bone or two under the hand):
    'left', 'right' or null. */
function handSide(root, holder) {
  const { roles } = skeletonOf(root);
  for (let x = holder, i = 0; x?.isBone && i < 3; x = x.parent, i++) {
    if (x === roles.rightHand) return 'right';
    if (x === roles.leftHand) return 'left';
  }
  return null;
}
/** Piece `obj` just put on `holder`: when that's a hand with fingers
    (fingers.js) and it's held by a handle (long and thin, heldLie), the
    fingers closed round it as a grip. { undo, redo, fact }, or null. */
function gripIn(root, holder, obj) {
  const side = handSide(root, holder);
  const fingers = side ? fingersOf(root)[side] : null;
  if (!side) return null;
  if (!fingers || Object.keys(fingers).length < 4) {
    // No finger bones (most game characters): the hand's mesh bent round it.
    root.updateMatrixWorld(true);
    if (!heldLie(root, obj, `${side}Hand`)) return null;
    const bent = curlHandMesh(root, side, obj, { faces: facingOf(root) });
    return bent
      ? {
          mesh: true,
          undo: bent.undo,
          redo: bent.redo,
          fact: `the ${side} hand closes round it: it has no finger bones, so the fingers in its mesh are bent round the grip`,
        }
      : null;
  }
  root.updateMatrixWorld(true);
  if (!heldLie(root, obj, `${side}Hand`)) return null;
  const names = Object.values(fingers)
    .flat()
    .map((b) => b.name);
  const only = (p) =>
    Object.fromEntries(names.filter((n) => p[n]).map((n) => [n, p[n]]));
  const before = only(poseOf(root));
  shapeHand(root, side, 'grip');
  const after = only(poseOf(root));
  return {
    undo: () => setPose(root, before),
    redo: () => setPose(root, after),
    fact: `the ${side} hand's fingers close round it (a grip; {"op":"hand","hand":"${side}","shape":"open"} opens them, "fist" closes them tighter)`,
  };
}
/** What's held, beside the hand: the way it lies against the forearm and
    where along it the hand is. A sword stood along the arm, or gripped by
    its very end, reads as right to a box. */
function heldFact(part, b, ws, pb, root, roles, role, faces) {
  // (Long and thin by its own points, not its box: a blade at a slant has a
  // box nearly as deep as it's long.)
  const lie = heldLie(root, part, role, roles, faces);
  if (!lie) return '';
  // Its way in the character's own words: forward is the way it faces.
  const [fx, fz] =
    { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[faces] ||
    (Array.isArray(faces) ? faces : [0, 1]);
  const [x, y, z] = lie.way;
  const ways = [
    [x * fx + z * fz, 'forward', 'back'],
    [y, 'up', 'down'],
    [x * fz - z * fx, 'to its left', 'to its right'],
  ].sort((p, q) => Math.abs(q[0]) - Math.abs(p[0]));
  const said = ways
    .filter(([v], i) => !i || Math.abs(v) > 0.2)
    .map(
      ([v, a, n], i) =>
        (i && Math.abs(v) < 0.45 ? 'a little ' : '') + (v >= 0 ? a : n),
    )
    .join(' and ');
  const through = lie.inside > Math.max(3, lie.by * 0.02);
  // What closes the hand: its finger bones when it has them, else its mesh bent.
  const side = role.startsWith('left') ? 'left' : 'right';
  const close =
    Object.keys(fingersOf(root)[side] || {}).length >= 4
      ? `{"op":"hand","hand":"${side}","shape":"grip"}`
      : `curl('${role}')`;
  // Along the forearm: near its line, or rising steeply from a hand that hangs.
  const along = lie.angle < 45 || (lie.hang > 45 && lie.rise > 30);
  return (
    `; its far end points ${said} from the hand ([${lie.way.join(', ')}]), ${lie.rise}° ${lie.rise >= 0 ? 'above' : 'below'} level and ${lie.angle}° off the forearm's line (which hangs ${lie.hang}°), the hand ${lie.along}% of the way along it` +
    (along
      ? `: that's along the forearm, which reads as wrong. A held blade leaves the fist across the forearm (on an arm that hangs, forward and a little down): turn what's held about its grip, never the wrist, which brings it back onto the forearm's line`
      : '') +
    (through
      ? `; ${lie.inside} of the hand's ${lie.by} points by its grip are inside it, so the fingers go through it: ${close} once it's in place closes them round it`
      : '') +
    (!through && lie.shows > 35
      ? `; ${lie.shows}% of its grip under the hand shows from the front and three-quarters, so the hand reads as open on it, the grip between the thumb and the fingers: ${close} last of all, once it's built and turned, closes it into a fist round it`
      : '') +
    (lie.guard !== undefined && lie.guard < lie.finger * 0.9
      ? `; its guard (where it widens past the grip) is ${cm(Math.max(0, lie.guard))} past the hand, under a finger's width (${cm(lie.finger)}), so it crowds the knuckles: build the grip longer, the guard body.${role}.guard or more from its middle`
      : '')
  );
}
/** The face on a head's points (x, y, z, …), looking along `f` with `at` on
    its middle line: the nose tip, what comes furthest forward down that
    line with a dip above it, and the eyes' height, at the bottom of that dip
    (the bridge of the nose), the brow coming forward again above it. {} when
    nothing stands out (a helmet, a flat face). */
/** Which way direction `f` on the floor is, as the agent is told it: an axis
    ('+x', '-z') when it's near one, else [x, z]. */
function facesWord(f) {
  const near = 0.92;
  if (Math.abs(f.x) > near) return f.x > 0 ? '+x' : '-x';
  if (Math.abs(f.z) > near) return f.z > 0 ? '+z' : '-z';
  return [+f.x.toFixed(2), +f.z.toFixed(2)];
}
function faceOf(pts, f, at, box) {
  const across = new Vector3(0, 1, 0).cross(f);
  const N = 64;
  const h = box.max[1] - box.min[1];
  if (!(h > 0)) return {};
  const wide = Math.hypot(box.max[0] - box.min[0], box.max[2] - box.min[2]);
  const front = new Array(N).fill(null);
  const tips = new Array(N).fill(null);
  const p = new Vector3();
  for (let i = 0; i < pts.length; i += 3) {
    p.set(pts[i] - at.x, pts[i + 1] - at.y, pts[i + 2] - at.z);
    if (Math.abs(p.dot(across)) > wide * 0.07) continue;
    const bin = Math.min(
      N - 1,
      Math.floor(((pts[i + 1] - box.min[1]) / h) * N),
    );
    if (bin < 0) continue;
    const d = p.dot(f);
    if (front[bin] === null || d > front[bin])
      ((front[bin] = d), (tips[bin] = [pts[i], pts[i + 1], pts[i + 2]]));
  }
  // Each height's front, the middle of it and its neighbours: a stray point
  // (a lock behind the rest) is dropped.
  const eased = front.map((_, i) => {
    const near = [front[i - 1], front[i], front[i + 1]]
      .filter((x) => x !== null && x !== undefined)
      .sort((a, c) => a - c);
    return near.length ? near[near.length >> 1] : null;
  });
  let best = null;
  // In the head's middle, past hair falling below the chin or a crown.
  for (let i = Math.floor(N * 0.2); i < N * 0.8; i++) {
    if (eased[i] === null) continue;
    let deep = -1;
    let rise = 0;
    for (let k = i + 1; k <= Math.min(N - 1, i + Math.ceil(N * 0.22)); k++) {
      if (eased[k] === null) continue;
      if (eased[k] > eased[i]) break;
      if (deep < 0 || eased[k] < eased[deep]) ((deep = k), (rise = 0));
      else rise = Math.max(rise, eased[k] - eased[deep]);
    }
    if (deep < 0 || rise < h * 0.002) continue;
    const dip = eased[i] - eased[deep];
    if (dip >= h * 0.012 && (!best || dip > best.dip)) best = { i, deep, dip };
  }
  if (!best) return {};
  // The tip itself, among the heights around it; the eyes just above the
  // deepest point (within 3% of the head).
  const round = [best.i - 1, best.i, best.i + 1]
    .filter((k) => front[k] !== null && front[k] !== undefined)
    .sort((a, c) => front[c] - front[a])[0];
  const eyes = box.min[1] + ((best.deep + 0.5) / N + 0.02) * h;
  // How wide the face is at the eyes: what's near the front there on each
  // side of the middle line, the narrower side twice over (a lock of hair
  // falls forward on one). The head's box, with its hair, is far wider, so
  // glasses sized by it ran past the face.
  const tip = front[round];
  let back = tip;
  let [toL, toR] = [0, 0];
  for (let i = 0; i < pts.length; i += 3) {
    p.set(pts[i] - at.x, pts[i + 1] - at.y, pts[i + 2] - at.z);
    back = Math.min(back, p.dot(f));
  }
  for (let i = 0; i < pts.length; i += 3) {
    if (Math.abs(pts[i + 1] - eyes) > h * 0.05) continue;
    p.set(pts[i] - at.x, pts[i + 1] - at.y, pts[i + 2] - at.z);
    if (p.dot(f) < tip - (tip - back) * 0.3) continue;
    const s = p.dot(across);
    toL = Math.max(toL, s);
    toR = Math.max(toR, -s);
  }
  const faceWide = 2 * Math.min(toL, toR);
  // Where a glasses arm runs on each side (temples), and where it rests on
  // each ear (ears, its last point): at the eyes' height, from just behind
  // the lenses back to about two thirds of the way from the nose tip to the
  // back of the head there (over the ear, where three fifths meets its front).
  // It keeps to the narrower side's surface at each depth, both sides alike, so
  // where hair covers one side (a lock by the face, hair over an ear) the arm
  // runs under it rather than out past it, and it ends a little in from the
  // ear's outside. Arms that stopped at the temple read as short; a hinge as
  // wide as the face stood out past a lock of hair.
  let backAt = tip;
  for (let i = 0; i < pts.length; i += 3) {
    if (Math.abs(pts[i + 1] - eyes) > h * 0.06) continue;
    p.set(pts[i] - at.x, pts[i + 1] - at.y, pts[i + 2] - at.z);
    backAt = Math.min(backAt, p.dot(f));
  }
  const depth = tip - backAt;
  const from = faceWide * 0.12;
  const ear = depth * 0.65;
  const M = 5;
  // Each depth behind the tip, the head's furthest out on each side there.
  const sides = Array.from({ length: M }, (_, k) => ({
    d: from + ((ear - from) * k) / (M - 1),
    L: -Infinity,
    R: -Infinity,
  }));
  const near = Math.max((ear - from) / (M - 1) / 2, depth * 0.03);
  for (let i = 0; i < pts.length; i += 3) {
    if (Math.abs(pts[i + 1] - eyes) > h * 0.05) continue;
    p.set(pts[i] - at.x, pts[i + 1] - at.y, pts[i + 2] - at.z);
    const d = tip - p.dot(f);
    const s = p.dot(across);
    for (const x of sides)
      if (Math.abs(d - x.d) <= (x === sides[M - 1] ? depth * 0.08 : near)) {
        x.L = Math.max(x.L, s);
        x.R = Math.max(x.R, -s);
      }
  }
  const pointAt = (d, s) =>
    [
      at.x + f.x * (tip - d) + across.x * s,
      eyes,
      at.z + f.z * (tip - d) + across.z * s,
    ].map(r3);
  const ok = faceWide > 0 && sides.every((x) => x.L > 0 && x.R > 0);
  // A side wider by the temple than the other is hair over the face there
  // (a lock by the face): its arm goes a little into it, so it's hidden, where
  // the other side's lies on the skin and shows.
  const hairy = ok
    ? [
        sides[1].L - sides[1].R > faceWide * 0.05,
        sides[1].R - sides[1].L > faceWide * 0.05,
      ]
    : [false, false];
  const way = ok
    ? sides.map((x, k) => {
        const n = Math.min(x.L, x.R);
        const [l, r] = hairy.map((under) =>
          k === M - 1
            ? n - faceWide * (under ? 0.1 : 0.05)
            : Math.max(
                n + faceWide * (under && k ? -0.06 : 0.01),
                faceWide * 0.28,
              ),
        );
        return [pointAt(x.d, l), pointAt(x.d, -r)];
      })
    : [];
  const ears = ok
    ? {
        ears: way[M - 1],
        temples: [way.map((x) => x[0]), way.map((x) => x[1])],
      }
    : {};
  // The chin: about four fifths as far below the eyes as the head's top is above them.
  return {
    eyes: r3(eyes),
    chin: r3(eyes - (box.max[1] - eyes) * 0.8),
    nose: tips[round].map(r3),
    ...(faceWide > 0 ? { faceWide: r3(faceWide) } : {}),
    ...ears,
  };
}
/** Which way a character faces on the floor, from its shoulders (or hips):
    its left one less its right, turned a quarter (`at(role)` a bone's place). */
const shoulderFacing = (at) => {
  const [l, r] = [
    at('leftUpperArm') || at('leftThigh'),
    at('rightUpperArm') || at('rightThigh'),
  ];
  return l && r
    ? l
        .sub(r)
        .setY(0)
        .cross(new Vector3(0, 1, 0))
        .normalize()
    : new Vector3(0, 0, 1);
};
/** The way a character in the scene faces, on the floor ([x, z], on an axis
    when it's within about 23° of one), as bodyPartsOf's head.faces says;
    null without one (the views' front is then +z). Its bones alone: quick
    enough for a key press. */
export function facingOf(root) {
  const meshes = [];
  root?.traverseVisible((o) => o.isSkinnedMesh && o.skeleton && meshes.push(o));
  if (!meshes.length) return null;
  root.updateMatrixWorld(true);
  const bones = [...new Set(meshes.flatMap((m) => m.skeleton.bones))];
  const roles = boneRoles(
    bones.map((b) => b.name),
    bones,
  );
  if (!roles.head) return null;
  const f = shoulderFacing((r) =>
    bones.find((b) => b.name === roles[r])?.getWorldPosition(new Vector3()),
  );
  if (f.lengthSq() < 0.5) return null;
  const word = facesWord(f);
  return Array.isArray(word)
    ? word
    : { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[word];
}
/** A character's body as it stands, by role: the box of the points each
    of its head (with its hair), hands, feet, chest and hips moves with
    most, in the world: { head: { min, max }, … } ({} without a skeleton);
    and its torso, the chest's, spine's and collarbones' own points without
    the neck, arms or pelvis. */
export function bodyPartsOf(root) {
  const meshes = [];
  // (The body's own: not clothes bent with it, bind.js.)
  root.traverseVisible(
    (o) => o.isSkinnedMesh && o.skeleton && !bendsWithBody(o) && meshes.push(o),
  );
  if (!meshes.length) return {};
  root.updateMatrixWorld(true);
  const bones = [...new Set(meshes.flatMap((m) => m.skeleton.bones))];
  const roles = boneRoles(
    bones.map((b) => b.name),
    bones,
  );
  // Each bone's role: its own, or the nearest above it with one of these
  // (a hair or jaw bone is the head's, a finger the hand's).
  const WANT = [
    'head',
    'leftHand',
    'rightHand',
    'leftFoot',
    'rightFoot',
    'chest',
    'hips',
  ];
  const roleOf = new Map();
  const named = new Map(
    Object.entries(roles)
      .filter(([r]) => WANT.includes(r))
      .map(([r, n]) => [n, r]),
  );
  for (const b of bones) {
    for (let x = b; x; x = x.parent) {
      if (named.has(x.name)) {
        roleOf.set(b, named.get(x.name));
        break;
      }
      // The chest's and the hips' own points only, not every limb's.
      if (x !== b && ['chest', 'hips'].includes(named.get(x.parent?.name)))
        break;
    }
  }
  // The torso's own bones: the chest and the spine below it, down to the
  // hips, and the collarbones over it (not the neck, the arms or the
  // pelvis), what a breastplate or a top is sized to (wear.js).
  const torsoBones = new Set(
    bones.filter(
      (b) => b.name === roles.leftShoulder || b.name === roles.rightShoulder,
    ),
  );
  const chestBone = bones.find((b) => b.name === roles.chest);
  for (let x = chestBone; x?.isBone && x.name !== roles.hips; x = x.parent)
    torsoBones.add(x);
  const boxes = {};
  const headPoints = [];
  const handPoints = { leftHand: [], rightHand: [] };
  const v = new Vector3();
  for (const m of meshes) {
    const si = m.geometry.attributes.skinIndex;
    const sw = m.geometry.attributes.skinWeight;
    if (!si || !sw) continue;
    const pos = m.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 60000));
    for (let i = 0; i < pos.count; i += step) {
      let best = 0,
        w = -1;
      for (let k = 0; k < 4; k++)
        if (sw.getComponent(i, k) > w)
          ((w = sw.getComponent(i, k)), (best = si.getComponent(i, k)));
      const role = roleOf.get(m.skeleton.bones[best]);
      const torso = torsoBones.has(m.skeleton.bones[best]);
      if (!role && !torso) continue;
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      if (torso) (boxes.torso ||= new Box3()).expandByPoint(v);
      if (!role) continue;
      (boxes[role] ||= new Box3()).expandByPoint(v);
      if (role === 'head') headPoints.push(v.x, v.y, v.z);
      if (handPoints[role]) handPoints[role].push(v.x, v.y, v.z);
    }
  }
  const out = Object.fromEntries(
    Object.entries(boxes).map(([r, b]) => [
      r,
      { min: b.min.toArray().map(r3), max: b.max.toArray().map(r3) },
    ]),
  );
  // Where the chest and hips bones are, to measure the torso from inside.
  const hipsBone = bones.find((b) => b.name === roles.hips);
  if (out.torso && chestBone)
    out.torso.at = chestBone.getWorldPosition(v).toArray().map(r3);
  if (out.torso && hipsBone)
    out.torso.hips = hipsBone.getWorldPosition(v).toArray().map(r3);
  // The face's middle line: the head bone's x, which hair to one side
  // doesn't push off as it does the head box's middle.
  const headBone = bones.find((b) => b.name === roles.head);
  if (out.head && headBone) {
    out.head.mid = r3(headBone.getWorldPosition(v).x);
    // Which way it faces, from its shoulders (or hips): not every model
    // faces +z. And the face on the head, measured, to put things on it.
    const at = (r) =>
      bones.find((b) => b.name === roles[r])?.getWorldPosition(new Vector3());
    const f = shoulderFacing(at);
    if (f.lengthSq() > 0.5) {
      Object.assign(
        out.head,
        faceOf(
          headPoints,
          f,
          headBone.getWorldPosition(new Vector3()),
          out.head,
        ),
      );
      out.head.faces = facesWord(f);
    }
    // Where a hand holds a handle, measured on the hand: its box's middle is
    // in the palm, and across the palm is not always along an axis.
    const hips = at('hips')?.toArray() || null;
    for (const role of Object.keys(handPoints)) {
      if (out[role])
        Object.assign(
          out[role],
          handWords(
            handFrame(handPoints[role], at(role)?.toArray(), hips, [f.x, f.z]),
          ),
        );
    }
  }
  return out;
}
/* Where a camera goes to frame something (`fit`: 'all', a part's id or a
   list of them, or a body part such as 'head' or 'face'), seen `from` a
   side ('front' the way a character in the scene faces, else +z; 'back',
   'left' its own left, 'right', 'top', 'three-quarter', or a direction
   [x, y, z]), its lens and frame filled but for `margin` (a share); a frame
   the view's shape, as a square. */
const FROM = {
  front: [0, 0, 1],
  back: [0, 0, -1],
  left: [1, 0, 0],
  right: [-1, 0, 0],
  top: [0, 1, 0.0005],
  'three-quarter': [0.6, 0.28, 1],
};
/** The way `word` (head.faces: '+x', '-z' or [x, z]) points, on the floor. */
const faceWay = (word) =>
  Array.isArray(word)
    ? word
    : { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[word] || [
        0, 1,
      ];
/** A face and not the head with its long hair: from a little over the top
    of the head to the chin (about four fifths as far below the eyes as the
    top is above them), as wide as the face. A close-up framed on the head's
    box, its hair down to the shoulders, showed head and chest with the face
    a third of the frame. Null when the face wasn't found on it. */
function faceBox(h) {
  if (h.eyes === undefined) return null;
  const up = h.max[1] - h.eyes;
  const wide = h.faceWide ? h.faceWide * 0.55 : up * 0.75;
  const mid = h.mid ?? (h.min[0] + h.max[0]) / 2;
  return new Box3(
    new Vector3(mid - wide, h.chin ?? h.eyes - up * 0.8, h.min[2]),
    new Vector3(mid + wide, h.max[1] + up * 0.05, h.max[2]),
  );
}
export function fitCamera(
  root,
  {
    fit = 'all',
    from = 'front',
    lens = 50,
    frame = 'view',
    margin = 0.08,
  } = {},
) {
  const box = new Box3();
  const body = bodyPartsOf(root);
  const roles = { face: 'head' };
  const list = Array.isArray(fit) ? fit : [fit];
  for (const f of list) {
    const bp = body[roles[f] || f];
    const face = f === 'face' && bp ? faceBox(bp) : null;
    if (face) box.union(face);
    else if (bp)
      box.union(new Box3(new Vector3(...bp.min), new Vector3(...bp.max)));
    else if (f === 'all') box.union(worldBox(root));
    else {
      const o = byId(root, f);
      if (o) box.union(worldBox(o));
    }
  }
  if (box.isEmpty())
    throw fail(`There's nothing called ${list.join(', ')} to frame.`);
  const d = new Vector3(
    ...(Array.isArray(from) && from.length === 3
      ? from
      : FROM[from] || FROM.front),
  ).normalize();
  // A side in words is the character's own: its front is the way it faces,
  // which isn't always +z (one facing +x would have "front" frame its side).
  if (!Array.isArray(from) && body.head?.faces) {
    const [fx, fz] = faceWay(body.head.faces);
    const l = Math.hypot(fx, fz) || 1;
    d.set(
      d.x * (fz / l) + d.z * (fx / l),
      d.y,
      -d.x * (fx / l) + d.z * (fz / l),
    );
  }
  const up =
    Math.abs(d.y) > 0.98 ? new Vector3(0, 0, -1) : new Vector3(0, 1, 0);
  const right = up.clone().cross(d).normalize();
  const upv = d.clone().cross(right).normalize();
  const c = box.getCenter(new Vector3());
  let hw = 0,
    hh = 0,
    near = 0;
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) {
        const v = new Vector3(x, y, z).sub(c);
        hw = Math.max(hw, Math.abs(v.dot(right)));
        hh = Math.max(hh, Math.abs(v.dot(upv)));
        near = Math.max(near, v.dot(d));
      }
  // A frame of the view's own shape is seen at any (a wide window, a story
  // page's column, a phone): fitted as a square, it fits them all.
  const ratio = ratioOf(frame, 1);
  const tv = Math.tan((verticalAngle(lens, ratio) * Math.PI) / 360);
  const dist =
    Math.max(hh / tv, hw / (tv * ratio)) * (1 + Math.max(0, margin)) + near;
  return {
    position: c.clone().addScaledVector(d, dist).toArray().map(r3),
    target: c.toArray().map(r3),
  };
}
/** Parts `ids` as the objects to move: each once, none inside another. */
function partsOf(root, ids) {
  const objs = [
    ...new Set((ids || []).map((id) => movableOf(need(root, id), root))),
  ];
  return objs.filter((o) => !objs.some((x) => x !== o && inside(o, x)));
}
const placeOf = (o) => [
  o.position.clone(),
  o.quaternion.clone(),
  o.scale.clone(),
];
/** A step moving `objs` (`fn` moves them): their places before and after. */
function moved(objs, fn, ids = []) {
  const before = objs.map((o) => [o, ...placeOf(o)]);
  fn();
  const after = objs.map((o) => [o, ...placeOf(o)]);
  const put = (list) =>
    list.forEach(
      ([o, p, q, s]) => (
        o.position.copy(p),
        o.quaternion.copy(q),
        o.scale.copy(s)
      ),
    );
  return { undo: () => put(before), redo: () => put(after), ids };
}
/** `o` moved by `d` in the world. */
function shiftWorld(o, d) {
  o.updateWorldMatrix(true, false);
  const at = new Vector3().setFromMatrixPosition(o.matrixWorld).add(d);
  o.position.copy(o.parent ? o.parent.worldToLocal(at) : at);
  o.updateMatrixWorld(true);
}
/** `o` put where world matrix `m` says, under its own parent. */
function putWorld(o, m) {
  const local = o.parent
    ? new Matrix4().copy(o.parent.matrixWorld).invert().multiply(m)
    : m.clone();
  local.decompose(o.position, o.quaternion, o.scale);
  o.updateMatrixWorld(true);
}
/** Each triangle drawn under `o` (or by meshes `o`, a list), in the
    world (a skinned mesh as posed, each copy of a scatter's): 9 numbers
    each. */
export function worldTriangles(o, { most = 3e6 } = {}) {
  const all = [];
  if (Array.isArray(o)) all.push(...o);
  else {
    o.updateWorldMatrix(true, true);
    o.traverseVisible((m) => m.isMesh && all.push(m));
  }
  const meshes = [];
  let total = 0;
  for (const m of all) {
    const tris = Math.floor(
      (m.geometry.index
        ? m.geometry.index.count
        : m.geometry.attributes.position.count) / 3,
    );
    const copies = m.isInstancedMesh ? m.count : 1;
    if (total + tris * copies > most) continue;
    meshes.push(m);
    total += tris * copies;
  }
  const out = new Float32Array(total * 9);
  const v = new Vector3();
  const mat = new Matrix4();
  let at = 0;
  for (const m of meshes) {
    const g = m.geometry;
    const pos = g.attributes.position;
    const idx = g.index;
    const n = idx ? idx.count : pos.count;
    // Plain triangles are already in output order. Write them directly
    // only when the mesh draws the stored positions and the matrix is
    // affine. Leave poses, custom attributes and copies to Three.js below.
    const e = m.matrixWorld.elements;
    if (
      !idx &&
      !m.isInstancedMesh &&
      !g.morphAttributes?.position &&
      m.getVertexPosition === Mesh.prototype.getVertexPosition &&
      pos instanceof BufferAttribute &&
      pos.getX === BufferAttribute.prototype.getX &&
      pos.getY === BufferAttribute.prototype.getY &&
      pos.getZ === BufferAttribute.prototype.getZ &&
      pos.itemSize === 3 &&
      !pos.normalized &&
      pos.array instanceof Float32Array &&
      n % 3 === 0 &&
      e[3] === 0 &&
      e[7] === 0 &&
      e[11] === 0 &&
      e[15] === 1
    ) {
      const a = pos.array;
      for (let i = 0; i < n * 3; i += 3) {
        const x = a[i],
          y = a[i + 1],
          z = a[i + 2];
        out[at++] = e[0] * x + e[4] * y + e[8] * z + e[12];
        out[at++] = e[1] * x + e[5] * y + e[9] * z + e[13];
        out[at++] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      continue;
    }
    const local = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      // A scatter's copies are its matrices; anything else as drawn.
      if (m.isInstancedMesh) v.fromBufferAttribute(pos, i);
      else m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      local[i * 3] = v.x;
      local[i * 3 + 1] = v.y;
      local[i * 3 + 2] = v.z;
    }
    const copies = m.isInstancedMesh ? m.count : 1;
    for (let c = 0; c < copies; c++) {
      if (m.isInstancedMesh) {
        m.getMatrixAt(c, mat);
        mat.premultiply(m.matrixWorld);
      }
      for (let f = 0; f < n; f++) {
        const i = (idx ? idx.getX(f) : f) * 3;
        if (m.isInstancedMesh) {
          v.set(local[i], local[i + 1], local[i + 2]).applyMatrix4(mat);
          out[at++] = v.x;
          out[at++] = v.y;
          out[at++] = v.z;
        } else {
          out[at++] = local[i];
          out[at++] = local[i + 1];
          out[at++] = local[i + 2];
        }
      }
    }
  }
  return out;
}
/** What a scatter copies, from part or model `o` as it's drawn: its meshes
    (a skinned one posed), standing on their base at the middle, as large
    as they are (or `height` tall). */
function templateOf(o, { height = 0 } = {}) {
  const copy = staticCopy(o);
  const box = new Box3();
  for (const m of copy.children) {
    m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox);
  }
  if (box.isEmpty()) throw fail('There’s nothing there to scatter.');
  const c = box.getCenter(new Vector3());
  const k = height > 0 ? height / Math.max(box.max.y - box.min.y, 1e-6) : 1;
  return copy.children.map((m) => {
    const g = m.geometry.translate(-c.x, -box.min.y, -c.z).scale(k, k, k);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return { geometry: g, material: m.material, name: m.name };
  });
}
/** A scatter's copies at their footprint (scale 1): half across, at most. */
const footprintOf = (template) =>
  Math.max(
    1e-4,
    ...template.map(
      ({ geometry: g }) =>
        Math.hypot(
          g.boundingBox.max.x - g.boundingBox.min.x,
          g.boundingBox.max.z - g.boundingBox.min.z,
        ) / 2,
    ),
  );
/** Scatter group `g` filled with copies of `template` as settings `set`
    (arrange.js) place them, over the floor of the rest of the scene or a
    part's surface: one InstancedMesh a mesh (`fids` keeps their ids). */
function scatterInto(root, g, template, set, fids = []) {
  const rest = restBox(root, [g]);
  const floor = rest.isEmpty() ? 0 : rest.min.y;
  const mid = rest.getCenter(new Vector3());
  const span = rest.isEmpty()
    ? 2
    : Math.max(rest.max.x - rest.min.x, rest.max.z - rest.min.z, 0.2);
  // Off what stands on the floor (models, shapes), by their footprints.
  const avoid = [];
  for (const c of root.children) {
    if (c === g || c.userData.scatter || !c.visible || !drawsSomething(c))
      continue;
    const b = worldBox(c);
    if (!b.isEmpty() && b.min.y < floor + (rest.max.y - floor) * 0.5)
      avoid.push([b.min.x, b.min.z, b.max.x, b.max.z]);
  }
  const surface = set.on !== 'floor' ? byId(root, set.on) : null;
  if (set.on !== 'floor' && !surface)
    throw fail(`There's no part ${set.on} to scatter on.`);
  const places = scatterPlaces(set, {
    floor,
    area: {
      center: rest.isEmpty() ? [0, 0] : [mid.x, mid.z],
      spread: [span * 3, span * 3],
    },
    avoid,
    tris: surface ? worldTriangles(surface) : null,
    radius: footprintOf(template),
  });
  g.updateWorldMatrix(true, false);
  const inv = new Matrix4().copy(g.matrixWorld).invert();
  const up = new Vector3(0, 1, 0);
  const rad = MathUtils.degToRad;
  const mats = places.map((pl) => {
    const q = new Quaternion();
    if (set.align && surface)
      q.setFromUnitVectors(up, new Vector3(...pl.n).normalize());
    const axis = new Vector3(
      Math.cos(rad(pl.tiltAround)),
      0,
      Math.sin(rad(pl.tiltAround)),
    );
    q.multiply(new Quaternion().setFromAxisAngle(axis, rad(pl.tilt))).multiply(
      new Quaternion().setFromAxisAngle(up, rad(pl.turn)),
    );
    return new Matrix4()
      .compose(
        new Vector3(...pl.p),
        q,
        new Vector3(pl.scale, pl.scale, pl.scale),
      )
      .premultiply(inv);
  });
  template.forEach((t, i) => {
    const im = new InstancedMesh(
      t.geometry,
      t.material,
      Math.max(1, mats.length),
    );
    im.name = t.name || g.name;
    mats.forEach((m, k) => im.setMatrixAt(k, m));
    im.count = mats.length;
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingBox();
    im.computeBoundingSphere();
    if (fids[i]) im.userData.fid = fids[i];
    g.add(im);
  });
  ensureIds(root);
  return mats.length;
}

/** A part's own place, turn (degrees) and size, as a state keeps them. */
export const baseOf = (o) => ({
  p: o.position.toArray().map((v) => Math.round(v * 1e5) / 1e5),
  r: [o.rotation.x, o.rotation.y, o.rotation.z].map(
    (v) => Math.round(MathUtils.radToDeg(v) * 1000) / 1000,
  ),
  s: o.scale.toArray().map((v) => Math.round(v * 1e5) / 1e5),
});
/** A state's values from `given` over `from` (its values so far, or the
    part's own): absolute p, r, s, or relative move (added), turn (degrees
    added) and grow (times, one number or three); a colour, opacity or glow
    of null takes it off. */
function valuesFrom(from, given = {}) {
  const v = { ...from };
  const n3 = (x) => (vec3(x) ? x : null);
  if (n3(given.p)) v.p = given.p;
  if (n3(given.r)) v.r = given.r;
  if (n3(given.s)) v.s = given.s;
  if (n3(given.move)) v.p = v.p.map((x, i) => x + given.move[i]);
  if (n3(given.turn)) v.r = v.r.map((x, i) => x + given.turn[i]);
  const grow = finite(given.grow)
    ? [given.grow, given.grow, given.grow]
    : n3(given.grow);
  if (grow) v.s = v.s.map((x, i) => x * grow[i]);
  for (const k of ['color', 'opacity', 'glow', 'visible']) {
    if (given[k] === null) delete v[k];
    else if (given[k] !== undefined) v[k] = given[k];
  }
  return stateValues(v);
}

/* Ops. Each returns its undo (and redo, which applies it again); a turn of
   several is one step in history. `ctx`: { root, models (id → loaded
   object, for addModel), select }. */

const fail = (message) => Object.assign(new Error(message), { op: true });
/** `o` back under `parent`, at `at` among its children. */
const insertAt = (parent, o, at) => {
  parent.add(o);
  const kids = parent.children;
  kids.splice(kids.indexOf(o), 1);
  kids.splice(Math.min(at, kids.length), 0, o);
};
const need = (root, id) => {
  const o = byId(root, id);
  if (!o) throw fail(`There's no part ${id}.`);
  return o;
};
/** A place as an edit gives it ({ p, q, s }, each three's own or plain numbers,
    { x, y, z } or a list): the numbers, or null when any isn't one. A Quaternion
    sent as JSON comes out a list that .copy() reads as NaN, and a part with NaN
    in its place vanishes, on every screen and in the file. */
function placeIn(x) {
  const nums = (v, keys) =>
    Array.isArray(v) ? v.slice(0, keys.length) : keys.map((k) => v?.[k]);
  const p = nums(x?.p, ['x', 'y', 'z']);
  const q = nums(x?.q, ['x', 'y', 'z', 'w']);
  const s = nums(x?.s, ['x', 'y', 'z']);
  if (
    ![...p, ...q, ...s].every(Number.isFinite) ||
    p.length < 3 ||
    q.length < 4 ||
    s.length < 3
  )
    return null;
  return {
    p: new Vector3(...p),
    q: new Quaternion(...q),
    s: new Vector3(...s),
  };
}
/** The bone named `name`, or playing role `name` (bones.js: rightHand…). */
export function boneOf(root, name) {
  const bones = [];
  root.traverse((o) => o.isBone && bones.push(o));
  const by = (n) => bones.find((b) => b.name === n) || null;
  return (
    by(name) ||
    by(
      boneRoles(
        bones.map((b) => b.name),
        bones,
      )[name],
    )
  );
}

/** A key's values as the part or light is now, with what `op` gives
    over them: a part's position, rotation (degrees) and scale; a light's
    strength, around, height and colour. */
function keyValue(root, op, target) {
  const v = valueNow(root, op.kind, target, lookOf(root));
  if (op.kind === 'part') {
    if (vec3(op.position)) v.splice(0, 3, ...op.position);
    if (vec3(op.rotation))
      v.splice(
        3,
        4,
        ...new Quaternion()
          .setFromEuler(new Euler(...op.rotation.map(MathUtils.degToRad)))
          .toArray(),
      );
    if (vec3(op.scale)) v.splice(7, 3, ...op.scale);
  } else if (op.kind === 'light') {
    if (finite(op.strength)) v[0] = op.strength;
    if (finite(op.around)) v[1] = op.around;
    if (finite(op.height)) v[2] = op.height;
    if (COLOR.test(op.color || '')) {
      const c = new Color(op.color);
      v.splice(3, 3, c.r, c.g, c.b);
    }
  }
  return v;
}

/* The scene timeline's values as they are now, and its settings. */
/** What `kind` `target` has for `prop` now: a part's own, a light's or
    the look's (the camera's has to be given). */
function timelineValueNow(root, kind, target, prop) {
  if (kind === 'part') return partValue(byId(root, target), prop);
  const look = lookOf(root);
  if (kind === 'light') return look.lights.find((l) => l.id === target)?.[prop];
  if (kind === 'look')
    return prop === 'background' ? look.background.color : look[prop];
  throw new Error(
    'Say where the camera is: one of the scene’s cameras, or a place and where it looks.',
  );
}
/** A camera key's value: one of the scene's cameras by its id or name, or
    a view ({ position, target, lens }). */
function timelineShot(root, v) {
  const ref = typeof v === 'string' ? v : v?.camera;
  if (ref !== undefined) {
    const c = findCamera(camerasOf(root), ref);
    if (!c) throw new Error(`There's no camera ${ref}.`);
    return { camera: c.id };
  }
  if (!normalValue('shot', v))
    throw new Error(
      'A camera key needs a camera, or a place and where it looks.',
    );
  return v;
}
/** A motion block's value: one of the scene's motions (`clips`, by its
    name, any case), played `len` seconds (as long as it is, unless
    given) at `speed`. */
/** A text animation block for text part `id` (in or out, as `v` says),
    as long as its animation takes. */
function textBlock(root, id, v) {
  const anim = textsOf(root)[id];
  if (!anim)
    throw new Error(
      `${displayName(byId(root, id))} has no text animation yet: give it one first (Part › Text animation).`,
    );
  const mode = v === 'out' || v?.mode === 'out' ? 'out' : 'in';
  return { mode, len: Math.max(0.1, textAnimLength(anim)) };
}
function timelineMotion(clips, v) {
  const ref = typeof v === 'string' ? v : v?.clip;
  const want = String(ref ?? '')
    .trim()
    .toLowerCase();
  const c =
    clips.find((x) => x.name === ref) ||
    clips.find((x) => x.name.toLowerCase() === want);
  if (!c)
    throw new Error(
      ref ? `There's no motion ${ref}.` : 'Say which motion plays.',
    );
  const speed = finite(v?.speed) ? Math.min(4, Math.max(0.1, v.speed)) : 1;
  return {
    clip: c.name,
    len: finite(v?.len)
      ? v.len
      : Math.max(0.1, Math.round((c.duration / speed) * 100) / 100),
    speed,
  };
}
/** Fil extras `fil` with timeline `id` now `tl` (null takes one of the
    others away). */
function withTimeline(fil, id, tl) {
  if (!id || id === MAIN) return { ...(fil || {}), timeline: tl };
  const list = (fil?.timelines || []).filter(Boolean);
  return {
    ...(fil || {}),
    timelines: tl
      ? list.map((t) => (t.id === id ? { ...tl, id } : t))
      : list.filter((t) => t.id !== id),
  };
}
/** Name `name` made one none of `list`'s other timelines has ("Open 2"). */
function freeName(list, name, except) {
  const taken = new Set(
    list.filter((t) => t.id !== except).map((t) => t.name.toLowerCase()),
  );
  let out = name;
  for (let n = 2; taken.has(out.toLowerCase()); n++) out = `${name} ${n}`;
  return out;
}
/** Timeline `tl` with settings `set`: { length (seconds; keys past a
    shorter one go, unless `stretch` moves every key with it), loop,
    autoplay, frame }. */
function timelineSet(tl, set) {
  let out = { ...tl };
  if (typeof set.loop === 'boolean') out.loop = set.loop;
  if (typeof set.autoplay === 'boolean') out.autoplay = set.autoplay;
  if (typeof set.frame === 'string') out.frame = set.frame;
  if (finite(set.length)) {
    const length = Math.min(LENGTH.max, Math.max(LENGTH.min, set.length));
    const k = length / tl.length;
    const tracks = {};
    for (const [id, tr] of Object.entries(tl.tracks)) {
      const keys = set.stretch
        ? tr.keys.map((x) => ({ ...x, t: Math.round(x.t * k * 1e4) / 1e4 }))
        : tr.keys.filter((x) => x.t <= length + 1e-6);
      if (keys.length) tracks[id] = { ...tr, keys };
    }
    // Markers move with a stretch; past a shorter end they go.
    const markers = set.stretch
      ? (tl.markers || []).map((m) => ({
          ...m,
          t: Math.round(m.t * k * 1e4) / 1e4,
        }))
      : tl.markers;
    out = { ...out, length, tracks, markers };
  }
  return normalTimeline(out);
}

/** Applies op `op` to the scene; returns { undo, redo, ids } (`ids`: the
    parts it made, for selecting them). */
export function applyOp(ctx, op) {
  const { root } = ctx;
  switch (op?.t) {
    case 'xf': {
      const o = need(root, op.id);
      const was = {
        p: o.position.clone(),
        q: o.quaternion.clone(),
        s: o.scale.clone(),
      };
      const set = () => {
        if (vec3(op.p))
          op.rel
            ? o.position.add(new Vector3(...op.p))
            : o.position.set(...op.p);
        if (vec3(op.r)) {
          const e = new Euler(...op.r.map(MathUtils.degToRad));
          if (op.rel)
            o.rotation.set(
              o.rotation.x + e.x,
              o.rotation.y + e.y,
              o.rotation.z + e.z,
            );
          else o.rotation.copy(e);
        }
        if (vec3(op.s) && op.s.every((v) => Math.abs(v) > 1e-6))
          op.rel
            ? o.scale.multiply(new Vector3(...op.s))
            : o.scale.set(...op.s);
      };
      const now = () => {
        o.position.copy(was.p);
        o.quaternion.copy(was.q);
        o.scale.copy(was.s);
        set();
        return {
          p: o.position.clone(),
          q: o.quaternion.clone(),
          s: o.scale.clone(),
        };
      };
      const after = now();
      return {
        undo: () => (
          o.position.copy(was.p),
          o.quaternion.copy(was.q),
          o.scale.copy(was.s)
        ),
        redo: () => (
          o.position.copy(after.p),
          o.quaternion.copy(after.q),
          o.scale.copy(after.s)
        ),
        ids: [op.id],
      };
    }
    // A transform given whole (Move, Rotate, Scale in the viewport, once let
    // go): its place before and after.
    case 'place': {
      const o = need(root, op.id);
      const [a, b] = [placeIn(op.from), placeIn(op.to)];
      if (!b) throw fail('That move has no place in it.');
      const put = (x) => (
        o.position.copy(x.p),
        o.quaternion.copy(x.q),
        o.scale.copy(x.s)
      );
      // (Let go of a drag, it's there already, and came from where it says;
      // made in its turn on another screen, it comes from where it is there.)
      const at = {
        p: o.position.clone(),
        q: o.quaternion.clone(),
        s: o.scale.clone(),
      };
      const was =
        a && at.p.equals(b.p) && at.q.equals(b.q) && at.s.equals(b.s) ? a : at;
      put(b);
      return { undo: () => put(was), redo: () => put(b), ids: [op.id] };
    }
    case 'mat': {
      const o = need(root, op.id);
      const values = materialValues(op);
      if (!Object.keys(values).length)
        throw fail('That material change has nothing in it.');
      const meshes = meshesIn(o);
      const before = meshes.map((m) => {
        const was = m.material;
        const prior = (Array.isArray(was) ? was : [was]).map(readMat);
        return { m, was, prior };
      });
      const physical = needsPhysical(values);
      const apply = () => {
        for (const { m } of before) {
          ownMaterials(m);
          // Clearcoat, sheen, glass and the rest need a physical material.
          if (physical) {
            const up = (mat) => {
              const p = physicalOf(mat);
              if (p !== mat) ownedBy.set(p, m);
              return p;
            };
            m.material = Array.isArray(m.material)
              ? m.material.map(up)
              : up(m.material);
          }
          for (const mat of Array.isArray(m.material)
            ? m.material
            : [m.material])
            writeMat(mat, values);
        }
      };
      apply();
      const after = before.map(({ m }) => ({
        m,
        mat: m.material,
        vals: (Array.isArray(m.material) ? m.material : [m.material]).map(
          readMat,
        ),
      }));
      return {
        undo: () => {
          for (const { m, was, prior } of before) {
            m.material = was;
            (Array.isArray(was) ? was : [was]).forEach((mat, i) =>
              writeMat(mat, prior[i]),
            );
          }
        },
        redo: () => {
          for (const { m, mat, vals } of after) {
            m.material = mat;
            (Array.isArray(mat) ? mat : [mat]).forEach((x, i) =>
              writeMat(x, vals[i]),
            );
          }
        },
        ids: [op.id],
      };
    }
    // A part's shader (shaderKinds.js), kept in the file's extras and laid
    // over its materials as it's drawn (shaderLib.js): one put on or
    // changed (`shader`, a patch: another type starts from its own), or
    // taken off (null).
    case 'shader': {
      const o = need(root, op.id);
      const was = root.userData.fil;
      const all = { ...shadersOf(root) };
      const next =
        op.shader === null ? null : patchPartShader(all[op.id], op.shader);
      if (op.shader !== null && !next) throw fail('Say which shader it wears.');
      if (next && !all[op.id] && Object.keys(all).length >= SHADED_PARTS_MOST)
        throw fail(
          `A model keeps shaders on up to ${SHADED_PARTS_MOST} parts.`,
        );
      if (next) all[op.id] = next;
      else delete all[op.id];
      // Materials of its own, so a material shared with another part stays as it was there.
      o.traverse((m) => m.isMesh && ownMaterials(m));
      const now = { ...(was || {}), shaders: all };
      // A shader in place of its video (each draws over its material).
      const showed = next && (was?.videos?.[op.id] || was?.webs?.[op.id]);
      if (showed) {
        now.videos = Object.fromEntries(
          Object.entries(was.videos || {}).filter(([id]) => id !== op.id),
        );
        now.webs = Object.fromEntries(
          Object.entries(was.webs || {}).filter(([id]) => id !== op.id),
        );
      }
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [op.id],
        fact: next
          ? `${displayName(o)} wears the ${partShaderLabel(next)} shader${showed ? ` in place of its ${was?.videos?.[op.id] ? 'video' : 'web page'}` : ''}`
          : `${displayName(o)}: shader taken off`,
      };
    }
    // A part's stack of material layers (layerKinds.js), kept in the file's
    // extras and drawn over its materials (layerLib.js): a whole one
    // (`layers`, or null for none), a preset, a layer added (`add`, at place
    // `at`), or one (`layer`: its id, or its kind) changed (`set`), moved
    // (`to`: its place from the top) or removed.
    case 'layers': {
      const o = need(root, op.id);
      const was = root.userData.fil;
      const all = { ...stacksOf(root) };
      const had = all[op.id] || [];
      // On a part with textures (a character's skin and clothes), a colour or
      // a gradient that doesn't say multiplies, so they stay under it.
      let textured = false;
      o.traverse((m) => {
        if (m.isMesh)
          for (const x of Array.isArray(m.material) ? m.material : [m.material])
            textured ||= !!x?.map;
      });
      let next;
      if (op.preset !== undefined) {
        next = presetStack(op.preset);
        if (!next)
          throw fail(`Starting points are ${LAYER_PRESET_ORDER.join(', ')}.`);
        if (textured) next = keepingTextures(next);
      } else if (op.layers !== undefined)
        next = op.layers === null ? [] : normalStack(op.layers);
      else if (op.add) {
        if (had.filter((l) => l.type !== 'lighting').length >= LAYERS_MOST)
          throw fail(`A part keeps up to ${LAYERS_MOST} layers.`);
        if (op.add.src && had.filter((l) => l.src).length >= LAYER_FILES_MOST)
          throw fail(
            `A part shows up to ${LAYER_FILES_MOST} pictures in its layers.`,
          );
        next = addLayer(
          had,
          textured &&
            !op.add.blend &&
            (op.add.type === 'color' || op.add.type === 'gradient')
            ? { ...op.add, blend: 'multiply' }
            : op.add,
          op.at ?? null,
        );
        if (!next) throw fail('Say which layer to add.');
      } else {
        const l = findLayer(had, op.layer);
        if (!l) throw fail(`${displayName(o)} has no layer ${op.layer ?? ''}.`);
        if (op.remove) {
          if (l.type === 'lighting')
            throw fail('A stack keeps its lighting: hide it instead.');
          next = removeLayer(had, l.id);
        } else if (op.to !== undefined)
          next = moveLayer(had, l.id, Number(op.to) || 0);
        else next = had.map((x) => (x === l ? patchLayer(x, op.set) : x));
      }
      if (
        next.length &&
        !had.length &&
        Object.keys(all).length >= STACKED_PARTS_MOST
      )
        throw fail(
          `A model keeps layers on up to ${STACKED_PARTS_MOST} parts.`,
        );
      if (next.length) all[op.id] = next;
      else delete all[op.id];
      // Materials of its own, so a material shared with another part stays as it was there.
      if (next.length) o.traverse((m) => m.isMesh && ownMaterials(m));
      const now = { ...(was || {}), matLayers: all };
      // Layers in place of its video or web page (each draws its own program).
      const showed =
        next.length &&
        (was?.videos?.[op.id]
          ? 'video'
          : was?.webs?.[op.id]
            ? 'web page'
            : null);
      if (showed) {
        now.videos = Object.fromEntries(
          Object.entries(was.videos || {}).filter(([id]) => id !== op.id),
        );
        now.webs = Object.fromEntries(
          Object.entries(was.webs || {}).filter(([id]) => id !== op.id),
        );
      }
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [op.id],
        fact: !next.length
          ? `${displayName(o)}: material layers taken off`
          : `${displayName(o)}: ${op.add ? 'a layer added' : op.remove ? 'a layer removed' : op.to !== undefined ? 'a layer moved' : op.layer ? 'a layer changed' : `material layers, top first: ${stackWords(next)}`}${showed ? `, in place of its ${showed}` : ''}`,
      };
    }
    // A video shown on a part (videoKinds.js), its settings changed, or
    // (null) taken off.
    case 'video': {
      const o = need(root, op.id);
      const was = root.userData.fil;
      const all = { ...videosOf(root) };
      const had = all[op.id] || null;
      let next = null;
      if (op.video !== null) {
        if (!op.video || typeof op.video !== 'object')
          throw fail('Say which video it shows.');
        next = normalVideo(op.video, had);
        if (!next) throw fail('Say which video it shows: one in the library.');
        if (!had && Object.keys(all).length >= VIDEOS_MOST)
          throw fail(
            `A scene shows up to ${VIDEOS_MOST} videos: browsers play only so many at once.`,
          );
        all[op.id] = next;
      } else delete all[op.id];
      // Materials of its own, so a material shared with another part stays as it was there.
      if (next) o.traverse((m) => m.isMesh && ownMaterials(m));
      const now = { ...(was || {}), videos: all };
      // Its video in place of a shader (each draws over its material).
      const shaded = next && was?.shaders?.[op.id];
      if (shaded)
        now.shaders = Object.fromEntries(
          Object.entries(was.shaders).filter(([id]) => id !== op.id),
        );
      const paged = next && was?.webs?.[op.id];
      if (paged)
        now.webs = Object.fromEntries(
          Object.entries(was.webs).filter(([id]) => id !== op.id),
        );
      // (And its material layers, which draw over the material too.)
      if (next && was?.matLayers?.[op.id])
        now.matLayers = Object.fromEntries(
          Object.entries(was.matLayers).filter(([id]) => id !== op.id),
        );
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [op.id],
        fact: next
          ? `${displayName(o)} shows ${videoWords(next)}${shaded ? ', in place of its shader' : paged ? ', in place of its web page' : ''}${videoCrop(o, next)}`
          : `${displayName(o)}: video taken off`,
      };
    }
    // Particles from a part (particleKinds.js), their settings changed, or
    // (null) taken off. New on a part with a shape, they leave its surface.
    case 'particles': {
      const o = need(root, op.id);
      const was = root.userData.fil;
      const all = { ...particlesOf(root) };
      const had = all[op.id] || null;
      const boxWas = o.userData.emitter;
      let next = null;
      if (op.particles !== null) {
        if (!op.particles || typeof op.particles !== 'object')
          throw fail('Say what particles it gives off.');
        const fresh = had
          ? null
          : {
              unit: Number(op.unit) > 0 ? op.unit : undefined,
              ...(o.userData.emitter ? {} : { from: 'surface' }),
            };
        next = normalParticle({ ...fresh, ...op.particles }, had);
        if (!next) throw fail('Say what particles it gives off.');
        if (
          !had &&
          Object.keys(all).filter((id) => byId(root, id)).length >=
            EMITTERS_MOST
        )
          throw fail(
            `A scene gives off particles from up to ${EMITTERS_MOST} places.`,
          );
        all[op.id] = next;
      } else delete all[op.id];
      const boxNow =
        next && o.userData.emitter ? { size: emitterSize(next) } : boxWas;
      if (boxNow) o.userData.emitter = boxNow;
      const now = { ...(was || {}), particles: all };
      root.userData.fil = now;
      return {
        undo: () => {
          root.userData.fil = was;
          if (boxWas) o.userData.emitter = boxWas;
        },
        redo: () => {
          root.userData.fil = now;
          if (boxNow) o.userData.emitter = boxNow;
        },
        ids: [op.id],
        fact: next
          ? `${displayName(o)} gives off ${particleWords(next)}${waitingFact(next)}`
          : `${displayName(o)} gives off no particles`,
      };
    }
    // An emitter (Add › Particles): an empty part where a preset's particles
    // come from, `unit` a new shape's size: beside what's there, in its middle,
    // over it or filling it, as wide as it for those that fill it, or at `p`
    // (`dropped` there: only what doesn't fill the scene takes it).
    case 'addParticles': {
      const k = Object.hasOwn(PARTICLE_PRESETS, op.preset)
        ? PARTICLE_PRESETS[op.preset]
        : null;
      if (!k && !op.particles)
        throw fail(
          `Particles can start from ${Object.keys(PARTICLE_PRESETS).join(', ')}.`,
        );
      if (
        Object.keys(particlesOf(root)).filter((id) => byId(root, id)).length >=
        EMITTERS_MOST
      )
        throw fail(
          `A scene gives off particles from up to ${EMITTERS_MOST} places.`,
        );
      const u = Number(op.unit) > 0 ? Math.min(1000, Number(op.unit)) : 1;
      const box = restBox(root);
      const none = box.isEmpty();
      const c = none ? new Vector3() : box.getCenter(new Vector3());
      const size = none
        ? new Vector3(u * 2, u * 2, u * 2)
        : box.getSize(new Vector3());
      const at = k?.at || 'beside';
      const area = k?.wide
        ? at === 'around'
          ? [(size.x * 1.5) / u, (size.y * 1.3) / u, (size.z * 1.5) / u]
          : [
              (Math.max(size.x, size.z) * 2) / u,
              0,
              (Math.max(size.x, size.z) * 2) / u,
            ]
        : null;
      const spec = normalParticle({
        ...(k ? { preset: op.preset } : {}),
        unit: u,
        ...(area
          ? {
              area: area.map((v, i) =>
                i === 1 && at !== 'around'
                  ? 0
                  : Math.max(Math.round(v * 10) / 10, 1),
              ),
            }
          : {}),
        ...(op.particles || {}),
      });
      if (!spec) throw fail('Say what particles it gives off.');
      const mark = new Group();
      mark.name = String(op.name || k?.label || 'Particles').slice(0, 60);
      mark.userData.emitter = { size: emitterSize(spec) };
      // (A picture upright in front of it, its foot off the floor.)
      const tall = emitterSize(spec)[1];
      const place =
        vec3(op.p) && !(op.dropped && k?.wide)
          ? op.p
          : at === 'front'
            ? none
              ? [0, tall / 2 + u * 0.1, 0]
              : [
                  c.x,
                  Math.max(c.y, box.min.y + tall / 2 + u * 0.05),
                  box.max.z + Math.max(u * 0.5, size.z * 0.25),
                ]
            : at === 'middle' || at === 'around'
              ? [c.x, c.y, c.z]
              : at === 'over'
                ? [c.x, none ? u * 2 : box.max.y + size.y * 0.35, c.z]
                : none
                  ? [0, 0, 0]
                  : [
                      box.max.x + Math.max(u * 0.8, size.x * 0.15),
                      box.min.y,
                      c.z,
                    ];
      mark.position.set(...place);
      if (vec3(op.r)) mark.rotation.set(...op.r.map(MathUtils.degToRad));
      root.add(mark);
      ensureIds(root);
      const filWas = root.userData.fil;
      const filNow = {
        ...(filWas || {}),
        particles: { ...(filWas?.particles || {}), [mark.userData.fid]: spec },
      };
      root.userData.fil = filNow;
      return {
        undo: () => (mark.parent?.remove(mark), (root.userData.fil = filWas)),
        redo: () => (root.add(mark), (root.userData.fil = filNow)),
        ids: [mark.userData.fid],
        fact: `${mark.name}: an emitter (${mark.userData.fid}) at ${place.map(r3).join(', ')} gives off ${particleWords(spec)}${waitingFact(spec)}`,
      };
    }
    // A web page shown on a part (webKinds.js), its settings changed, or
    // (null) taken off: in place of a video or a shader.
    case 'web': {
      const o = need(root, op.id);
      const was = root.userData.fil;
      const all = { ...websOf(root) };
      const had = all[op.id] || null;
      let next = null;
      if (op.web !== null) {
        if (!op.web || typeof op.web !== 'object')
          throw fail('Say which page it shows.');
        next = normalWeb(op.web, had);
        if (!next)
          throw fail('Say which page it shows: its address, https://….');
        if (!had && Object.keys(all).length >= WEBS_MOST)
          throw fail(
            `A scene shows up to ${WEBS_MOST} web pages: each is a browser of its own on its page.`,
          );
        all[op.id] = next;
      } else delete all[op.id];
      if (next) o.traverse((m) => m.isMesh && ownMaterials(m));
      const now = { ...(was || {}), webs: all };
      const other =
        next &&
        (was?.shaders?.[op.id]
          ? 'shader'
          : was?.videos?.[op.id]
            ? 'video'
            : null);
      if (other) {
        now.shaders = Object.fromEntries(
          Object.entries(was.shaders || {}).filter(([id]) => id !== op.id),
        );
        now.videos = Object.fromEntries(
          Object.entries(was.videos || {}).filter(([id]) => id !== op.id),
        );
      }
      if (next && was?.matLayers?.[op.id])
        now.matLayers = Object.fromEntries(
          Object.entries(was.matLayers).filter(([id]) => id !== op.id),
        );
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [op.id],
        fact: next
          ? `${displayName(o)} shows the web page ${webWords(next)}${other ? `, in place of its ${other}` : ''}`
          : `${displayName(o)}: web page taken off`,
      };
    }
    case 'vis': {
      const o = need(root, op.id);
      const was = o.visible;
      o.visible = !!op.v;
      return {
        undo: () => (o.visible = was),
        redo: () => (o.visible = !!op.v),
        ids: [op.id],
      };
    }
    // A part locked (`v` true) or let go: the view's clicks and boxes pass
    // through it, Layers still picks it. Kept in the file's extras.
    case 'lock': {
      const o = need(root, op.id);
      const was = root.userData.fil;
      const list = lockedIds(root).filter(
        (id) => id !== op.id && byId(root, id),
      );
      if (op.v !== false) list.push(op.id);
      const now = { ...(was || {}), locked: list };
      if (!list.length) delete now.locked;
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [op.id],
        fact: `${displayName(o)}: ${op.v === false ? 'unlocked' : 'locked, so it can only be picked in Layers'}`,
      };
    }
    case 'name': {
      const o = need(root, op.id);
      const was = o.name;
      const name = String(op.name || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60);
      if (!name) throw fail('A part needs a name.');
      o.name = name;
      return {
        undo: () => (o.name = was),
        redo: () => (o.name = name),
        ids: [op.id],
      };
    }
    case 'del': {
      const o = need(root, op.id);
      const parent = o.parent;
      const at = parent.children.indexOf(o);
      parent.remove(o);
      return {
        undo: () => insertAt(parent, o, at),
        redo: () => parent.remove(o),
        ids: [],
      };
    }
    case 'dup': {
      const o = need(root, op.id);
      const copy = cloneDeep(o);
      // (Not a text's letters, if it's animating: textAnim.js.)
      const letters = [];
      copy.traverse((x) => x.userData?.letterOf && letters.push(x));
      for (const x of letters) {
        // The text drawn as itself in the copy.
        x.parent?.layers.set(0);
        x.removeFromParent();
      }
      // Its parts' shaders, onto the copy's parts once they have ids.
      const had = [];
      copy.traverse((x) => {
        had.push([x, x.userData?.fid]);
        if (x.userData) delete x.userData.fid;
      });
      // Named as Layers names it (a tool's name says nothing), or as it is.
      copy.name =
        (o.name && !BLAND.test(o.name.trim()) ? o.name : displayName(o)) +
        ' copy';
      // Materials of its own, so changing one changes one.
      copy.traverse((x) => {
        if (x.isMesh)
          x.material = Array.isArray(x.material)
            ? x.material.map((m) => m.clone())
            : x.material.clone();
      });
      o.parent.add(copy);
      if (vec3(op.p)) copy.position.add(new Vector3(...op.p));
      ensureIds(root);
      const filWas = root.userData.fil;
      const shaders = shadersOf(root);
      const worn = had.filter(([x, id]) => shaders[id] && x.userData?.fid);
      let filNow = worn.length
        ? {
            ...filWas,
            shaders: {
              ...shaders,
              ...Object.fromEntries(
                worn.map(([x, id]) => [x.userData.fid, shaders[id]]),
              ),
            },
          }
        : filWas;
      // And its material layers.
      const stacks = stacksOf(root);
      const stacked = had.filter(([x, id]) => stacks[id] && x.userData?.fid);
      if (stacked.length)
        filNow = {
          ...filNow,
          matLayers: {
            ...stacks,
            ...Object.fromEntries(
              stacked.map(([x, id]) => [x.userData.fid, stacks[id]]),
            ),
          },
        };
      // And its texts' animations.
      const texts = filWas?.texts || {};
      const animated = had.filter(([x, id]) => texts[id] && x.userData?.fid);
      if (animated.length)
        filNow = {
          ...filNow,
          texts: {
            ...texts,
            ...Object.fromEntries(
              animated.map(([x, id]) => [x.userData.fid, texts[id]]),
            ),
          },
        };
      // And its videos, as many as a scene shows.
      const videos = filWas?.videos || {};
      const shown = had
        .filter(([x, id]) => videos[id] && x.userData?.fid)
        .slice(0, Math.max(0, VIDEOS_MOST - Object.keys(videos).length));
      if (shown.length)
        filNow = {
          ...filNow,
          videos: {
            ...videos,
            ...Object.fromEntries(
              shown.map(([x, id]) => [x.userData.fid, videos[id]]),
            ),
          },
        };
      // And its web pages, as many as a scene shows.
      const webs = filWas?.webs || {};
      const paged = had
        .filter(([x, id]) => webs[id] && x.userData?.fid)
        .slice(0, Math.max(0, WEBS_MOST - Object.keys(webs).length));
      if (paged.length)
        filNow = {
          ...filNow,
          webs: {
            ...webs,
            ...Object.fromEntries(
              paged.map(([x, id]) => [x.userData.fid, webs[id]]),
            ),
          },
        };
      // And its particles, from as many places as a scene has.
      const sprays = filWas?.particles || {};
      const sprayed = had
        .filter(([x, id]) => sprays[id] && x.userData?.fid)
        .slice(0, Math.max(0, EMITTERS_MOST - Object.keys(sprays).length));
      if (sprayed.length)
        filNow = {
          ...filNow,
          particles: {
            ...sprays,
            ...Object.fromEntries(
              sprayed.map(([x, id]) => [x.userData.fid, sprays[id]]),
            ),
          },
        };
      // And its physics (a box that falls, copied, falls too; never as the player).
      const bodies = filWas?.physics?.bodies || {};
      const moving = had
        .filter(([x, id]) => bodies[id] && x.userData?.fid)
        .slice(0, Math.max(0, BODIES_MOST - Object.keys(bodies).length));
      if (moving.length)
        filNow = {
          ...filNow,
          physics: {
            ...filWas.physics,
            bodies: {
              ...bodies,
              ...Object.fromEntries(
                moving.map(([x, id]) => [x.userData.fid, bodies[id]]),
              ),
            },
          },
        };
      root.userData.fil = filNow;
      return {
        undo: () => (copy.parent?.remove(copy), (root.userData.fil = filWas)),
        redo: () => (o.parent.add(copy), (root.userData.fil = filNow)),
        ids: [copy.userData.fid],
      };
    }
    // Parts pasted (⌘V; partClip.js copied them): `key` the copied parts,
    // loaded beforehand ({ scene, meta }), each put where it was in the
    // world (on a bone of the same name, if it was worn on one), with what
    // the file kept of it (its shader, layers, letters, video, page,
    // particles, states) under its new id, and its interactions, those of
    // their actions naming parts, cameras, timelines or motions this scene
    // hasn't left out. A part bound to a skeleton comes bound to this one's
    // when it has every bone it was bound to, by name; else still, in the
    // pose it had.
    case 'paste': {
      const got = ctx.models?.get(op.key);
      if (!got?.scene || !Array.isArray(got.meta?.parts))
        throw fail('Those parts aren’t loaded.');
      const { scene: from, meta } = got;
      root.updateMatrixWorld(true);
      const bones = new Map();
      root.traverse(
        (x) => x.isBone && !bones.has(x.name) && bones.set(x.name, x),
      );
      const toRoot = new Matrix4().copy(root.matrixWorld).invert();
      const made = [];
      let still = 0;
      let bound = 0;
      meta.parts.forEach((part, i) => {
        const src = from.children.find((c) => c.userData?.clipPart === i);
        if (!src) return;
        let obj;
        let holder = root;
        if (part.skin) {
          const list = (part.skin.bones || []).map((n) => bones.get(n));
          if (list.length && list.every(Boolean)) {
            obj = reboundMesh(src, part.skin, list);
            holder = rigHolder(list[0], root);
            bound++;
          } else {
            obj = stillMesh(src, part.skin);
            obj.applyMatrix4(toRoot);
            still++;
          }
        } else {
          obj = cloneDeep(src);
          obj.applyMatrix4(toRoot);
        }
        obj.visible = !part.hidden;
        delete obj.userData.clipPart;
        obj.traverse((x) => {
          if (!x.userData?.fid) return;
          x.userData.copiedFrom = x.userData.fid;
          delete x.userData.fid;
        });
        holder.add(obj);
        // Worn on a bone this scene has too (a sword in a hand): on it, where it is.
        const on = !part.skin && part.worn ? bones.get(part.worn) : null;
        if (on) {
          on.attach(obj);
          holder = on;
        }
        made.push([obj, holder]);
      });
      if (!made.length) throw fail('Nothing copied could be pasted.');
      ensureIds(root);
      const ids = {};
      for (const [obj] of made)
        obj.traverse((x) => {
          if (x.userData?.copiedFrom)
            ids[x.userData.copiedFrom] = x.userData.fid;
          delete x.userData?.copiedFrom;
        });
      const filWas = root.userData.fil;
      const filNow = { ...(filWas || {}) };
      const kept = meta.fil || {};
      // What the file kept by part, under the new ids, as many as a scene has.
      for (const [k, most] of [
        ['shaders', SHADED_PARTS_MOST],
        ['matLayers', STACKED_PARTS_MOST],
        ['texts', ANIMATED_TEXTS_MOST],
        ['videos', VIDEOS_MOST],
        ['webs', WEBS_MOST],
        ['particles', EMITTERS_MOST],
      ]) {
        const have = filNow[k] || {};
        const add = Object.entries(kept[k] || {})
          .filter(([id]) => ids[id])
          .slice(0, Math.max(0, most - Object.keys(have).length));
        if (add.length)
          filNow[k] = {
            ...have,
            ...Object.fromEntries(add.map(([id, v]) => [ids[id], v])),
          };
      }
      // States, each a new id (a scene names each once), and what pointed at them.
      const states = { ...statesOf(root) };
      const stateIds = {};
      for (const [id, list] of Object.entries(kept.states || {})) {
        if (!ids[id] || !Array.isArray(list)) continue;
        const now = (states[ids[id]] = []);
        for (const st of list.slice(0, STATES_MOST)) {
          const sid = nextId(Object.values(states).flat(), 's', idStart());
          stateIds[`${ids[id]} ${st.id}`] = sid;
          now.push({ ...st, id: sid });
        }
      }
      if (Object.keys(stateIds).length) filNow.states = states;
      // Interactions on the parts pasted; an action pointing at what isn't here goes.
      const cams = new Set(camerasOf(root).map((c) => c.id));
      const clips = ctx.anims?.current
        ? new Set(ctx.anims.current.map((c) => c.name))
        : null;
      const events = eventsOf(root).map((e) => ({ ...e }));
      // A part not pasted, here by the same id and name (pasted back into
      // the model it came from); another model's part of that id isn't it.
      const here = (pid) => {
        const o = byId(root, pid);
        return o && displayName(o) === meta.names?.[pid] ? pid : null;
      };
      let dropped = 0;
      for (const e of Array.isArray(meta.events) ? meta.events : []) {
        const part = ids[e.part];
        if (!part || events.length >= EVENTS_MOST) continue;
        const actions = (e.actions || [])
          .map((a) => {
            const who = a.part ? ids[a.part] || here(a.part) : part;
            if (!who) return null;
            if (a.do === 'state' && a.state !== 'base') {
              const sid =
                stateIds[`${who} ${a.state}`] ||
                (!ids[a.part || e.part] && stateOf(root, who, a.state)?.id);
              return sid
                ? { ...a, ...(a.part ? { part: who } : {}), state: sid }
                : null;
            }
            if (a.do === 'camera' && !cams.has(a.camera)) return null;
            if (a.do === 'timeline' && !findTimeline(root, a.timeline))
              return null;
            if (a.do === 'clip' && clips && !clips.has(a.name)) return null;
            return a.part ? { ...a, part: who } : a;
          })
          .filter(Boolean);
        if (actions.length < (e.actions || []).length) dropped++;
        const ev = normalEvent(
          { ...e, part, actions },
          nextId(events, 'e', idStart()),
        );
        if (ev) events.push(ev);
      }
      if (events.length !== eventsOf(root).length) filNow.events = events;
      root.userData.fil = filNow;
      const n = made.length;
      const facts = [
        `${n === 1 ? displayName(made[0][0]) : `${n} parts`} pasted`,
      ];
      if (bound)
        facts.push(
          `${bound === n ? (n === 1 ? 'on' : 'all on') : `${bound} on`} this model's skeleton`,
        );
      if (still)
        facts.push(
          `${still === n ? (n === 1 ? 'still' : 'all still') : `${still} still`}, as ${still === 1 ? 'it' : 'they'} stood: this model hasn't the bones ${still === 1 ? 'it was' : 'they were'} bound to`,
        );
      if (dropped)
        facts.push(
          `${dropped === 1 ? 'an interaction' : `${dropped} interactions`} without what pointed at parts, cameras, timelines or motions this model hasn't`,
        );
      return {
        undo: () => {
          for (const [obj] of made) obj.parent?.remove(obj);
          root.userData.fil = filWas;
        },
        redo: () => {
          for (const [obj, holder] of made) holder.add(obj);
          root.userData.fil = filNow;
        },
        ids: made.map(([obj]) => obj.userData.fid),
        fact: facts.join(', '),
        still,
      };
    }
    case 'add': {
      const kind = SHAPE_KINDS[op.shape];
      if (!kind)
        throw fail(`Shapes can be ${Object.keys(SHAPE_KINDS).join(', ')}.`);
      // Its settings, or (as the agent first sized shapes) the box it fills.
      const size = vec3(op.size)
        ? op.size.map((v) => Math.min(1000, Math.max(0.001, Math.abs(v))))
        : null;
      const params = {
        ...(size ? paramsFromSize(op.shape, size) : {}),
        ...(op.params && typeof op.params === 'object' ? op.params : {}),
      };
      const mat = new MeshStandardMaterial({
        color: COLOR.test(op.color || '') ? op.color : '#d9d9de',
        metalness: 0,
        roughness: 0.6,
      });
      const mesh = makeShape(op.shape, params, mat);
      const values = materialValues(op);
      // A drawing brings its own colours; a colour given paints them all.
      if (mesh.isMesh) writeMat(mat, values);
      else if (COLOR.test(op.color || ''))
        mesh.traverse((x) => x.isMesh && writeMat(x.material, values));
      mesh.name = String(
        op.name ||
          (op.shape === 'text'
            ? mesh.userData.shapeParams.text
                .split('\n')[0]
                .trim()
                .slice(0, 40) || kind.label
            : kind.label),
      ).slice(0, 60);
      const parent = (op.parent && byId(root, op.parent)) || root;
      // Beside what's there, measured without it (placeBeside adds it).
      if (vec3(op.p) || op.parent) {
        parent.add(mesh);
        if (vec3(op.p)) mesh.position.set(...op.p);
      } else placeBeside(mesh, root);
      if (vec3(op.r)) mesh.rotation.set(...op.r.map(MathUtils.degToRad));
      if (vec3(op.s)) mesh.scale.set(...op.s);
      // Standing at the place given (dropped on a table), not halfway into it.
      if (op.base && vec3(op.p)) {
        const b = worldBox(mesh);
        if (!b.isEmpty()) mesh.position.y += op.p[1] - b.min.y;
      }
      ensureIds(root);
      // Showing a video (Add › Video: a screen its shape).
      const filWas = root.userData.fil;
      let filNow = filWas;
      if (op.video) {
        const v = normalVideo(op.video);
        if (!v) throw fail('Say which video it shows: one in the library.');
        if (Object.keys(videosOf(root)).length >= VIDEOS_MOST)
          throw fail(
            `A scene shows up to ${VIDEOS_MOST} videos: browsers play only so many at once.`,
          );
        filNow = {
          ...(filWas || {}),
          videos: { ...(filWas?.videos || {}), [mesh.userData.fid]: v },
        };
        root.userData.fil = filNow;
      } else if (op.web) {
        // (Add › Web page: a screen showing a page.)
        const p = normalWeb(op.web);
        if (!p) throw fail('Say which page it shows: its address, https://….');
        if (Object.keys(websOf(root)).length >= WEBS_MOST)
          throw fail(
            `A scene shows up to ${WEBS_MOST} web pages: each is a browser of its own on its page.`,
          );
        filNow = {
          ...(filWas || {}),
          webs: { ...(filWas?.webs || {}), [mesh.userData.fid]: p },
        };
        root.userData.fil = filNow;
      } else if (op.shader) {
        // (Add › Shaders: a shape wearing a shader.)
        const s = normalPartShader(op.shader);
        if (!s) throw fail('Say which shader it wears.');
        if (Object.keys(shadersOf(root)).length >= SHADED_PARTS_MOST)
          throw fail(
            `A model keeps shaders on up to ${SHADED_PARTS_MOST} parts.`,
          );
        filNow = {
          ...(filWas || {}),
          shaders: { ...shadersOf(root), [mesh.userData.fid]: s },
        };
        root.userData.fil = filNow;
      }
      // Words showing variables ({score}) keep their letters for them.
      if (op.shape === 'text' && liveTextFil(root, mesh))
        filNow = root.userData.fil;
      return {
        undo: () => (mesh.parent?.remove(mesh), (root.userData.fil = filWas)),
        redo: () => (parent.add(mesh), (root.userData.fil = filNow)),
        ids: [mesh.userData.fid],
      };
    }
    // A shape made to wear a shader (Add › Shaders, SHADER_OBJECTS), its
    // lengths in `unit`s (a new shape's size): beside what's there, under
    // it (a floor as wide as it, and more), around it (fog) or over it (a
    // beam as tall), measured without the other shader objects (a floor
    // or fog there), or where it's dropped (`p`); its shader as the object has it, changed by
    // `shader`. It keeps what it was made as (userData.shaderObject).
    case 'shaderObject': {
      const k = Object.hasOwn(SHADER_OBJECTS, op.object)
        ? SHADER_OBJECTS[op.object]
        : null;
      if (!k)
        throw fail(
          `Shader objects are ${Object.keys(SHADER_OBJECTS).join(', ')}.`,
        );
      const u = Number(op.unit) > 0 ? Math.min(1000, Number(op.unit)) : 1;
      const others = [];
      root.traverse((o) => o.userData?.shaderObject && others.push(o));
      // (Beside what's there, not past a floor or fog around it.)
      const all = restBox(
        root,
        others.filter((o) => SHADER_OBJECTS[o.userData.shaderObject]?.at),
      );
      const subject = restBox(root, others);
      const c = subject.isEmpty()
        ? new Vector3()
        : subject.getCenter(new Vector3());
      const size = subject.isEmpty()
        ? new Vector3()
        : subject.getSize(new Vector3());
      const wide = Math.max(size.x, size.z);
      const lens = SHAPE_KINDS[k.shape].params;
      const params = Object.fromEntries(
        Object.entries(k.params).map(([key, v]) => [
          key,
          lens[key].type === 'len' ? r3(v * u) : v,
        ]),
      );
      const at = vec3(op.p) ? 'dropped' : k.at || 'beside';
      if (at === 'under')
        params.width = params.depth = r3(Math.max(params.width, wide * 2.5));
      else if (at === 'around')
        params.diameter = r3(Math.max(params.diameter, wide * 2));
      else if (at === 'over') {
        params.height = r3(Math.max(params.height, size.y * 1.5));
        params.diameter = r3(Math.max(params.diameter, wide * 1.3));
      }
      const floor = subject.isEmpty()
        ? all.isEmpty()
          ? 0
          : all.min.y
        : subject.min.y;
      // A floor a hair over the ground, not flickering in it.
      const up =
        at === 'under'
          ? Math.max(0.001, params.width * 0.0005)
          : (k.up || 0) * u;
      const p = vec3(op.p)
        ? [op.p[0], op.p[1] + up, op.p[2]]
        : [c.x, floor + up, c.z];
      const shader = patchPartShader(
        k.shader,
        op.shader && typeof op.shader === 'object' ? op.shader : {},
      );
      const name =
        String(op.name || '')
          .trim()
          .slice(0, 60) || k.label;
      const step = applyOp(ctx, {
        t: 'add',
        shape: k.shape,
        name,
        params,
        color: '#2a2b31',
        p,
        base: true,
        shader,
        ...(k.r ? { r: k.r } : {}),
        ...(k.s ? { s: k.s } : {}),
      });
      const o = byId(root, step.ids[0]);
      o.userData.shaderObject = op.object;
      if (at === 'beside' && !all.isEmpty()) {
        const own = worldBox(o);
        o.position.x +=
          all.max.x +
          Math.max(0.05, all.getSize(new Vector3()).x * 0.1) -
          own.min.x;
        o.position.z +=
          all.getCenter(new Vector3()).z - own.getCenter(new Vector3()).z;
      }
      const where = {
        beside: 'beside the rest',
        under: 'under everything, fading out past it',
        around: 'around everything on the ground',
        over: 'over everything, from the ground up',
        dropped: 'where it was put',
      }[at];
      return {
        ...step,
        fact: `${displayName(o)} (${step.ids[0]}): a ${SHAPE_KINDS[k.shape].label.toLowerCase()} wearing the ${partShaderLabel(shader)} shader, ${where}`,
      };
    }
    // A shape's settings changed (its size, how round, its words...): its
    // geometry made again from them, its material kept.
    case 'shapeSet': {
      const o = need(root, op.id);
      if (!SHAPE_KINDS[o.userData.shape])
        throw fail(
          `${displayName(o)} isn’t a shape: only shapes made here have settings.`,
        );
      if (!op.params || typeof op.params !== 'object')
        throw fail('Say which settings to change.');
      // A pivot moved stays at the same share of its box (a door's hinge on
      // its left as it's made wider).
      const shares = o.userData.pivot ? originShares(o) : null;
      const step = reshape(o, op.params);
      if (shares) {
        keepOriginShares(o, shares);
        const [g, redo] = [o.geometry, step.redo];
        step.redo = () => {
          redo();
          if (o.isMesh) o.geometry = g;
        };
      }
      ensureIds(root);
      // An animated text keeps its letters as they're set now.
      const fil = root.userData.fil;
      const anim = o.userData.shape === 'text' && fil?.texts?.[op.id];
      if (anim)
        root.userData.fil = {
          ...fil,
          texts: {
            ...fil.texts,
            [op.id]: { ...anim, data: textData(paramsOf(o)) },
          },
        };
      // So does a text showing variables ({score}).
      const live = o.userData.shape === 'text' && liveTextFil(root, o);
      if (!anim && !live) return { ...step, ids: [op.id] };
      const now = root.userData.fil;
      return {
        undo: () => (step.undo(), (root.userData.fil = fil)),
        redo: () => (step.redo(), (root.userData.fil = now)),
        ids: [op.id],
      };
    }
    // A text's animation (textKinds.js), kept in the file's extras with its
    // letters (textData), played wherever the scene plays (textAnim.js):
    // one set or changed (`anim`, over what it had: another style starts
    // from its own feel), or taken off (null).
    case 'textAnim': {
      const o = need(root, op.id);
      if (o.userData.shape !== 'text' || !o.isMesh)
        throw fail(
          `${displayName(o)} isn’t text: only text made here animates by its letters.`,
        );
      const was = root.userData.fil;
      const all = { ...(was?.texts || {}) };
      const had = all[op.id] ? normalTextAnim(all[op.id]) : null;
      let next = null;
      if (op.anim !== null) {
        if (!op.anim || typeof op.anim !== 'object')
          throw fail('Say how its letters come in.');
        // Its letters as they were, unless the text changed since.
        const p = paramsOf(o);
        next = normalTextAnim(
          {
            ...op.anim,
            data: had?.data?.key === textKey(p) ? had.data : textData(p),
          },
          had,
        );
        if (!next)
          throw fail(
            'Say how its letters come in: type, fade, rise, pop, wave, blur, scramble or count.',
          );
        if (!had && Object.keys(all).length >= ANIMATED_TEXTS_MOST)
          throw fail(
            `A model keeps animations on up to ${ANIMATED_TEXTS_MOST} texts.`,
          );
        all[op.id] = next;
      } else delete all[op.id];
      const now = { ...(was || {}), texts: all };
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [op.id],
        fact: next
          ? `${displayName(o)} animates: ${textAnimWords(next)}`
          : `${displayName(o)}: text animation taken off`,
      };
    }
    // Parts combined into one (csg.js): joined, the rest cut out of the
    // first, or only their overlap; put where the first was, named as it.
    case 'combine': {
      const ids = [...new Set(Array.isArray(op.ids) ? op.ids : [])];
      const objs = ids.map((x) => need(root, x));
      if (objs.some((o, i) => objs.some((p, k) => k !== i && inside(o, p))))
        throw fail('Combine parts that aren’t inside one another.');
      const first = objs[0];
      const parent = first.parent;
      const was = objs.map((o) => ({
        o,
        parent: o.parent,
        at: o.parent.children.indexOf(o),
      }));
      const mesh = intoParent(combineParts(objs, op.mode), parent);
      mesh.name = String(op.name || displayName(first)).slice(0, 60);
      mesh.userData.combined = {
        mode: op.mode,
        of: objs.map((o) => displayName(o)).slice(0, 20),
      };
      const put = () => {
        insertAt(parent, mesh, was[0].at);
        for (const w of was) w.parent.remove(w.o);
      };
      // Its own id, not one of the parts it takes the place of.
      insertAt(parent, mesh, was[0].at);
      ensureIds(root);
      put();
      return {
        undo: () => {
          mesh.parent?.remove(mesh);
          // (Lowest place first: each goes back where it was among the others.)
          for (const w of [...was].sort((a, b) => a.at - b.at))
            insertAt(w.parent, w.o, w.at);
        },
        redo: put,
        ids: [mesh.userData.fid],
        fact: `${COMBINE_MODES[op.mode] || 'Combined'}: ${mesh.userData.combined.of.join(', ')} → ${mesh.name}, ${trianglesOf(mesh).toLocaleString('en-US')} triangles`,
      };
    }
    // A part's states (states.js), kept in the file's extras: a new one
    // (from its own place unless given), one changed, or one taken away
    // (with what the interactions did with it).
    case 'stateAdd':
    case 'stateSet':
    case 'stateDel': {
      const o = need(root, op.id);
      const was = root.userData.fil;
      const all = Object.fromEntries(
        Object.entries(statesOf(root)).map(([k, list]) => [
          k,
          list.map((x) => ({ ...x })),
        ]),
      );
      const list = all[op.id] || [];
      const base = baseOf(o);
      let sid;
      let st;
      if (op.t === 'stateAdd') {
        if (list.length >= STATES_MOST)
          throw fail(`${displayName(o)} has ${STATES_MOST} states already.`);
        sid = nextId(Object.values(all).flat(), 's', idStart());
        st = normalState(
          {
            name: op.name || `State ${list.length + 1}`,
            ...valuesFrom(base, op.values),
          },
          sid,
        );
        list.push(st);
      } else {
        const had = stateOf(root, op.id, op.state);
        if (!had) throw fail(`${displayName(o)} has no state ${op.state}.`);
        sid = had.id;
        const i = list.findIndex((x) => x.id === sid);
        if (op.t === 'stateDel') list.splice(i, 1);
        else {
          const { id: _id, name, ...own } = list[i];
          st = normalState(
            {
              name: op.name || name,
              ...valuesFrom({ ...base, ...own }, op.values),
            },
            sid,
          );
          list[i] = st;
        }
      }
      if (list.length) all[op.id] = list;
      else delete all[op.id];
      // A state gone: the interactions that went to it don't.
      const kept = (e) => (a) =>
        a.do !== 'state' || (a.part || e.part) !== op.id || a.state !== sid;
      const events =
        op.t !== 'stateDel'
          ? eventsOf(root)
          : eventsOf(root)
              .map((e) => ({
                ...e,
                actions: e.actions.filter(kept(e)),
                ...(e.else ? { else: e.else.filter(kept(e)) } : {}),
              }))
              .filter(
                (e) =>
                  e.on === 'follow' ||
                  e.on === 'drag' ||
                  e.actions.length ||
                  e.else?.length,
              );
      // A colour, glow or opacity changes this part's own materials only.
      if (st && (st.color || st.glow || st.opacity !== undefined))
        o.traverse((m) => m.isMesh && ownMaterials(m));
      const now = { ...(was || {}), states: all, events };
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
        state: sid,
        fact:
          op.t === 'stateDel'
            ? `${displayName(o)}: state taken away`
            : `${displayName(o)}, state ${st.name} (${sid}): ${stateWords(st, base)}`,
      };
    }
    // Interactions (states.js): one added, changed or taken away. A state
    // named in an action may be its id or its name (the agent's, made in
    // the same reply), or base.
    case 'eventAdd':
    case 'eventSet':
    case 'eventDel': {
      const was = root.userData.fil;
      const list = eventsOf(root).map((e) => ({ ...e }));
      let id = op.id;
      let made = null;
      // A variable named in it (logic.js) is one the scene has.
      const vars = new Set(varsOf(root).map((v) => v.name));
      const known = (name) => {
        const n = varName(name);
        if (n && !vars.has(n))
          throw fail(
            `The scene has no variable ${n}: add it first (Part › Variables).`,
          );
        return n;
      };
      const action = (e) => (a) => {
        // A timeline by its id, named or not.
        if (a?.do === 'timeline') {
          const tid = findTimeline(root, a.timeline);
          if (!tid) throw fail(`There's no timeline ${a.timeline}.`);
          return { ...a, timeline: tid };
        }
        if (a?.do === 'set') return { ...a, variable: known(a.variable) };
        if (a?.do === 'sound' && a.from) need(root, a.from);
        if (a?.do !== 'state') return a;
        const part = a.part || e.part;
        if (!part) throw fail('Say which part goes to that state.');
        need(root, part);
        if (String(a.state).toLowerCase() === 'base')
          return { ...a, state: 'base' };
        const st = stateOf(root, part, a.state);
        if (!st)
          throw fail(
            `${displayName(byId(root, part))} has no state ${a.state}.`,
          );
        return { ...a, state: st.id };
      };
      const resolved = (e) => {
        if (e.part) need(root, e.part);
        if (e.on === 'change') known(e.variable);
        for (const c of Array.isArray(e.if) ? e.if : []) known(c?.variable);
        return {
          ...e,
          actions: (Array.isArray(e.actions) ? e.actions : []).map(action(e)),
          ...(Array.isArray(e.else) ? { else: e.else.map(action(e)) } : {}),
        };
      };
      if (op.t === 'eventAdd') {
        if (list.length >= EVENTS_MOST)
          throw fail(`A model keeps up to ${EVENTS_MOST} interactions.`);
        id = nextId(list, 'e', idStart());
        made = normalEvent(resolved(op.event || {}), id);
        if (!made) throw fail('That interaction has nothing to do.');
        list.push(made);
      } else {
        const i = list.findIndex((e) => e.id === op.id);
        if (i < 0) throw fail(`There's no interaction ${op.id}.`);
        if (op.t === 'eventDel') list.splice(i, 1);
        else {
          made = normalEvent(
            resolved({ ...list[i], ...(op.set || {}) }),
            op.id,
          );
          if (!made) throw fail('That interaction would have nothing to do.');
          list[i] = made;
        }
      }
      // So many sounds and no more: each a file that goes with it.
      const sounds = soundsOf(list);
      if (
        sounds.length > SOUNDS_MOST &&
        sounds.length > soundsOf(eventsOf(root)).length
      )
        throw fail(`A scene plays up to ${SOUNDS_MOST} sounds.`);
      const now = { ...(was || {}), events: list };
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
        event: id,
      };
    }
    // The scene's variables (logic.js): one added or changed (its kind,
    // its start value, renamed `to`), or taken away with what the
    // interactions did with it (set it, waited on it, asked about it).
    case 'varSet':
    case 'varDel': {
      const was = root.userData.fil;
      const list = varsOf(root);
      const name = varName(op.name);
      const i = list.findIndex((v) => v.name === name);
      const had = i >= 0 ? list[i] : null;
      let events = eventsOf(root);
      let fact;
      // Interactions `events` with variable `from` called `to` (null: gone).
      const swap = (from, to) => {
        const one = (a) =>
          a.do === 'set' && a.variable === from
            ? to
              ? { ...a, variable: to }
              : null
            : a;
        return events
          .filter((e) => to || !(e.on === 'change' && e.variable === from))
          .map((e) => {
            const out = {
              ...e,
              ...(e.variable === from ? { variable: to } : {}),
              actions: e.actions.map(one).filter(Boolean),
              ...(e.else ? { else: e.else.map(one).filter(Boolean) } : {}),
            };
            if (!e.if) return out;
            const ifs = e.if
              .map((c) =>
                c.variable === from ? (to ? { ...c, variable: to } : null) : c,
              )
              .filter(Boolean);
            if (ifs.length)
              return {
                ...out,
                if: ifs,
                ...(ifs.length < 2 ? { join: undefined } : {}),
              };
            const { if: _if, join: _join, else: _else, ...rest } = out;
            return rest;
          })
          .map((e) =>
            Object.fromEntries(
              Object.entries(e).filter(([, v]) => v !== undefined),
            ),
          )
          .filter(
            (e) =>
              e.on === 'follow' ||
              e.on === 'drag' ||
              e.actions.length ||
              e.else?.length,
          );
      };
      if (op.t === 'varDel') {
        if (!had) throw fail(`The scene has no variable ${op.name}.`);
        list.splice(i, 1);
        events = swap(name, null);
        fact = `Variable ${name} taken away, with what set it, waited on it or asked about it`;
      } else {
        if (!name) throw fail('Say the variable’s name: a word, like score.');
        if (!had && list.length >= VARS_MOST)
          throw fail(`A scene keeps up to ${VARS_MOST} variables.`);
        const to = op.to !== undefined ? varName(op.to) : name;
        if (!to) throw fail('Say the variable’s new name: a word, like score.');
        if (to !== name && list.some((v) => v.name === to))
          throw fail(`The scene has a variable ${to} already.`);
        const kind = Object.hasOwn(VAR_KINDS, op.kind) ? op.kind : had?.kind;
        const next = normalVar({
          name: to,
          kind,
          start: Object.hasOwn(op, 'start')
            ? op.start
            : kind && had && kind !== had.kind
              ? undefined
              : had?.start,
        });
        if (had) list[i] = next;
        else list.push(next);
        if (had && to !== name) events = swap(name, to);
      }
      const now = { ...(was || {}), vars: list, events };
      // Renamed: the texts showing it ({score}) say its new name, their
      // letters with them, from their font or (not loaded) the glyphs
      // they keep for it.
      const steps = [];
      const retexted = [];
      if (op.t === 'varSet' && had && list[i].name !== name) {
        const to = list[i].name;
        const retexts = [];
        root.traverse(
          (o) =>
            o.isMesh &&
            o.userData?.shape === 'text' &&
            varsIn(paramsOf(o).text).includes(name) &&
            retexts.push(o),
        );
        for (const o of retexts) {
          const id = o.userData.fid;
          const p = paramsOf(o);
          const kept = now.liveTexts?.[id];
          const font = hasFont(p) ? null : kept?.font ? liveFont(kept) : null;
          if (!font && !hasFont(p)) continue;
          steps.push(
            reshape(o, { text: renameVarIn(p.text, name, to) }, { font }),
          );
          retexted.push(id);
          const q = paramsOf(o);
          now.liveTexts = { ...now.liveTexts, [id]: liveTextData(q, font) };
          if (now.texts?.[id])
            now.texts = {
              ...now.texts,
              [id]: { ...now.texts[id], data: textData(q, '', font) },
            };
        }
      }
      if (op.t === 'varSet') {
        const next = list[i >= 0 ? i : list.length - 1];
        const texts = [];
        root.traverse(
          (o) =>
            o.userData?.shape === 'text' &&
            varsIn(paramsOf(o).text).includes(next.name) &&
            texts.push(displayName(o)),
        );
        fact = `Variable ${next.name} (${VAR_KINDS[next.kind].toLowerCase()}), starting at ${JSON.stringify(next.start)}${had && next.name !== name ? `, renamed from ${name}` : ''}${texts.length ? `; shown in ${texts.join(', ')}${had && next.name !== name ? `, which now say {${next.name}}` : ''}` : ''}`;
      }
      root.userData.fil = now;
      return {
        undo: () => {
          for (const st of [...steps].reverse()) st.undo();
          root.userData.fil = was;
        },
        redo: () => {
          for (const st of steps) st.redo();
          root.userData.fil = now;
        },
        ids: retexted,
        fact,
      };
    }
    // A Three.js scene's model grown again with other settings (regrow.js).
    case 'regrow':
      return regrowStep(ctx, op);
    // A part made by code built again from its code and settings, in place.
    // What of it bends with the body is made stiff first and bent again
    // after, the new build's weights moved over afresh.
    case 'rebuild': {
      const o = byId(root, op.id);
      const bent = [];
      if (o) {
        let top = null;
        for (let x = o; x && x !== root; x = x.parent)
          if (x.userData?.bends) top = x;
        if (top) bent.push(top.userData.fid);
        else
          o.traverse(
            (x) =>
              x.userData?.bends &&
              x.userData.fid &&
              !bendsWithBody(x.parent) &&
              bent.push(x.userData.fid),
          );
      }
      if (!bent.length) return rebuildStep(ctx, op);
      const done = [];
      try {
        for (const id of bent) done.push(unbindStep(root, byId(root, id)));
        done.push(rebuildStep(ctx, op));
        for (const id of bent)
          if (byId(root, id)) done.push(bindStep(root, byId(root, id)));
      } catch (e) {
        for (const d of done.reverse()) d.undo();
        throw fail(e.message);
      }
      const build = done[bent.length];
      return {
        ...build,
        undo: () => [...done].reverse().forEach((d) => d.undo()),
        redo: () => done.forEach((d) => d.redo()),
      };
    }
    // A model put in (from the library, or made for this scene): loaded by
    // the editor beforehand (ctx.models), beside what's there, at a place
    // and height, in a part's place (`into`), or in place of everything
    // (`whole`: the model split or retextured as a whole).
    case 'model': {
      const obj = ctx.models?.get(op.key);
      if (!obj) throw fail('That model isn’t loaded.');
      obj.name = String(op.name || obj.name || 'Model').slice(0, 60);
      obj.userData.model = op.asset || true;
      // Where it went: in a part's place or the model's, it's the model's
      // own; beside the scene, a prop (not rigged with the character).
      obj.userData.placed = op.into
        ? 'into'
        : op.whole || op.character
          ? 'whole'
          : 'beside';
      if (op.whole || op.character) {
        // A newly rigged character takes the place of the character's
        // parts; the props around it (shapes, models put beside) stay.
        const was = op.character ? characterParts(root) : [...root.children];
        const clips = op.character
          ? ctx.models?.get(op.key + ':clips') || []
          : null;
        const anims = ctx.anims;
        const before = anims ? anims.current : null;
        const filWas = root.userData.fil;
        const holder = new Group();
        for (const c of was) holder.add(c);
        root.add(holder);
        fitInPlace(obj, holder, root);
        root.remove(holder);
        for (const c of was) root.add(c);
        for (const c of was) root.remove(c);
        ensureIds(root);
        const filNow = op.character
          ? { ...(filWas || {}), roles: undefined, ...(op.fil || {}) }
          : filWas;
        const swap = (on) => {
          if (!op.character) return;
          if (anims) anims.current = on ? clips : before;
          root.userData.fil = on ? filNow : filWas;
        };
        swap(true);
        return {
          undo: () => {
            root.remove(obj);
            for (const c of was) root.add(c);
            swap(false);
          },
          redo: () => {
            for (const c of was) root.remove(c);
            root.add(obj);
            swap(true);
          },
          ids: [obj.userData.fid],
        };
      }
      if (op.into) {
        const old = need(root, op.into);
        const parent = old.parent;
        const at = parent.children.indexOf(old);
        fitInPlace(obj, old, root);
        const holder = obj.parent;
        parent.remove(old);
        ensureIds(root);
        // The new part keeps the id of the one it replaced, so the agent's
        // next turn still knows it.
        const id = old.userData.fid;
        obj.userData.fid = id;
        old.userData.fid = id;
        return {
          undo: () => {
            holder.remove(obj);
            insertAt(parent, old, at);
          },
          redo: () => {
            parent.remove(old);
            holder.add(obj);
          },
          ids: [id],
        };
      }
      // At a height (metres), standing on its own base.
      if (finite(op.height) && op.height > 0) {
        const s = worldBox(obj).getSize(new Vector3());
        obj.scale.multiplyScalar(op.height / Math.max(s.y, 1e-6));
      } else if (op.match) {
        // A model in other units than the scene (centimetres beside
        // metres: a hundred times off) is brought to the scene's size; one
        // only smaller or larger (a lemon by a board) stays as it is.
        const have = worldBox(obj).getSize(new Vector3());
        const want = worldBox(root).getSize(new Vector3());
        const k =
          Math.max(want.x, want.y, want.z) /
          Math.max(have.x, have.y, have.z, 1e-6);
        if (
          Number.isFinite(k) &&
          !worldBox(root).isEmpty() &&
          (k > 20 || k < 0.05)
        )
          obj.scale.multiplyScalar(k);
      }
      let fact = '';
      if (vec3(op.p)) {
        root.add(obj);
        obj.position.set(...op.p);
        const box = worldBox(obj);
        if (!box.isEmpty()) {
          // Its base at the place given (its middle, with `centre`).
          const c = box.getCenter(new Vector3());
          obj.position.x += op.p[0] - c.x;
          obj.position.z += op.p[2] - c.z;
          obj.position.y += op.p[1] - (op.centre ? c.y : box.min.y);
          // Standing on its own (not worn), a hair above or into what's under
          // it (a board's top lower in its middle than at its rim): set down
          // on it, as it was meant to be.
          if (!op.on && !op.centre) {
            obj.updateMatrixWorld(true);
            const others = [];
            root.traverseVisible(
              (m) => m.isMesh && !inside(m, obj) && others.push(m),
            );
            const rest = restBox(root, [obj]);
            const h = box.max.y - box.min.y;
            const gap = dropOnto(
              worldTriangles(obj),
              worldTriangles(others, { most: 1.5e6 }),
              { floor: rest.isEmpty() ? 0 : rest.min.y },
            );
            if (
              gap !== null &&
              gap !== 0 &&
              Math.abs(gap) <= Math.min(0.03, h * 0.15)
            ) {
              shiftWorld(obj, new Vector3(0, -gap, 0));
              fact = `${obj.name}: set down ${Math.round(Math.abs(gap) * 1000) / 10} cm ${gap > 0 ? 'onto' : 'out of'} what's under it, to rest on it`;
            }
          }
        }
      } else if (op.keep || (op.on && obj.userData.build)) root.add(obj);
      // (Built to be worn, with no place given: its code's points are in the
      // world, so it stays where they are. Beside the scene it's on nothing.)
      else placeBeside(obj, root);
      if (vec3(op.s)) obj.scale.set(...op.s);
      // Worn by a part or a bone (a hat on a head, a sword in a hand), it
      // moves with it (a skinned part's main bone); it stays where it was
      // put.
      const on = op.on ? byId(root, op.on) || boneOf(root, op.on) : null;
      const holder = on ? (on.isSkinnedMesh ? mainBone(on) || on : on) : root;
      if (on) holder.attach(obj);
      ensureIds(root);
      // Held in a hand with fingers (a sword, a staff): they close round it.
      const gripped = on ? gripIn(root, holder, obj) : null;
      const said = [fact, gripped?.fact].filter(Boolean).join('; ');
      return {
        undo: () => (obj.parent?.remove(obj), gripped?.undo()),
        redo: () => (holder.add(obj), gripped?.redo()),
        ids: [obj.userData.fid],
        ...(said ? { fact: said } : {}),
        ...(gripped && !gripped.mesh ? { pose: true } : {}),
      };
    }
    // Clothes that bend with the body (bind.js): a part worn on a rigged
    // character skinned to its skeleton, the body's weights moved over
    // where it lies on it, as it stands now; or made stiff again, riding
    // one bone.
    case 'bind':
    case 'unbind': {
      const o = need(root, op.id);
      let step;
      try {
        step = op.t === 'bind' ? bindStep(root, o) : unbindStep(root, o);
      } catch (e) {
        throw fail(e.message);
      }
      return {
        undo: step.undo,
        redo: step.redo,
        ids: [step.top.userData.fid],
        fact: step.fact,
      };
    }
    // A mesh's points moved (the agent's code, proc.js): its geometry
    // swapped for the one made (`key`, loaded beforehand).
    case 'geo': {
      const o = need(root, op.id);
      const g = ctx.models?.get(op.key);
      if (!o.isMesh || !g?.isBufferGeometry)
        throw fail('That shape isn’t ready.');
      const was = o.geometry;
      o.geometry = g;
      return {
        undo: () => (o.geometry = was),
        redo: () => (o.geometry = g),
        ids: [op.id],
      };
    }
    // A mesh repainted (proc.js): its texture swapped for the one made, or
    // its points' colours set (`key` → { map } or { colors }).
    case 'tex': {
      const o = need(root, op.id);
      const made = ctx.models?.get(op.key);
      if (!o.isMesh || !made) throw fail('That paint isn’t ready.');
      const was = { material: o.material, geometry: o.geometry };
      ownMaterials(o);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      let geometry = o.geometry;
      // (A repaint's names the texture it replaces: a mesh's other maps stay.
      // Made again on a newer version of the file, it's that version's own
      // copy of the texture, if the mesh has only the one to tell it by.)
      const own =
        made.from && ctx.again
          ? new Set(mats.map((m) => m.map?.source || m.map).filter(Boolean))
          : null;
      if (own && own.size > 1)
        throw fail('That paint can’t be told which texture it was for.');
      if (made.map)
        for (const m of mats)
          if (
            m.map &&
            (!made.from || own || (m.map.source || m.map) === made.from)
          )
            m.map = made.map;
      if (made.colors) {
        geometry = o.geometry.clone();
        geometry.setAttribute('color', new BufferAttribute(made.colors, 3));
        o.geometry = geometry;
        for (const m of mats) m.vertexColors = true;
      }
      for (const m of mats) m.needsUpdate = true;
      const after = { material: o.material, geometry };
      return {
        undo: () => ((o.material = was.material), (o.geometry = was.geometry)),
        redo: () => (
          (o.material = after.material),
          (o.geometry = after.geometry)
        ),
        ids: [op.id],
      };
    }
    // Clips put on the character (ctx.anims, the scene's animations): its
    // new motions (`key`, loaded beforehand), one renamed or taken off.
    case 'clips': {
      const anims = ctx.anims;
      const add = ctx.models?.get(op.key);
      if (!anims || !Array.isArray(add) || !add.length)
        throw fail('Those motions aren’t loaded.');
      const before = anims.current;
      const names = new Set(before.map((c) => c.name));
      for (const c of add) {
        let name = c.name || 'Motion';
        for (let n = 2; names.has(name); n++) name = `${c.name} ${n}`;
        c.name = name;
        names.add(name);
      }
      const after = [...before, ...add];
      anims.current = after;
      return {
        undo: () => (anims.current = before),
        redo: () => (anims.current = after),
        ids: [],
        clips: add.map((c) => c.name),
      };
    }
    case 'clipname': {
      const anims = ctx.anims;
      const c = anims?.current.find((x) => x.name === op.name);
      const to = String(op.to || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60);
      if (!c) throw fail(`There's no animation ${op.name}.`);
      if (!to || anims.current.some((x) => x !== c && x.name === to))
        throw fail('Give it a name no other animation has.');
      const was = c.name;
      const fil = root.userData.fil;
      // A role it plays (Play's walk, run…) and its keys follow its name.
      const roles =
        fil?.roles &&
        Object.fromEntries(
          Object.entries(fil.roles).map(([k, v]) => [k, v === was ? to : v]),
        );
      const keys =
        fil?.keys?.[was] &&
        Object.fromEntries(
          Object.entries(fil.keys).map(([k, v]) => [k === was ? to : k, v]),
        );
      const now = fil && {
        ...fil,
        ...(roles ? { roles } : {}),
        ...(keys ? { keys } : {}),
      };
      const put = (name, f) => {
        c.name = name;
        if (fil) root.userData.fil = f;
      };
      put(to, now);
      return { undo: () => put(was, fil), redo: () => put(to, now), ids: [] };
    }
    case 'clipdel': {
      const anims = ctx.anims;
      const before = anims?.current || [];
      if (!before.some((x) => x.name === op.name))
        throw fail(`There's no animation ${op.name}.`);
      const after = before.filter((x) => x.name !== op.name);
      const fil = root.userData.fil;
      const keys =
        fil?.keys?.[op.name] &&
        Object.fromEntries(
          Object.entries(fil.keys).filter(([k]) => k !== op.name),
        );
      const now = keys ? { ...fil, keys } : fil;
      const put = (c, f) => ((anims.current = c), f && (root.userData.fil = f));
      put(after, now);
      return {
        undo: () => put(before, fil),
        redo: () => put(after, now),
        ids: [],
      };
    }
    // Keyed clips (anim.js): keys on bones, parts, lights and the camera,
    // kept in the file beside the clip they bake to. A new one, one made
    // from a clip's frames to edit, or keys set, moved, eased or taken off.
    case 'clipNew':
    case 'clipKeys':
    case 'key':
    case 'keyPose':
    case 'keyDel':
    case 'keyMove':
    case 'keyEase':
    case 'clipLength': {
      const anims = ctx.anims;
      if (!anims) throw fail('Motions aren’t open here.');
      const was = root.userData.fil;
      const before = anims.current;
      const keysOf = (n) => was?.keys?.[n];
      let name = op.clip || op.name;
      let data;
      try {
        if (op.t === 'clipNew') {
          const want =
            String(op.name || 'Clip')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 60) || 'Clip';
          name = want;
          for (let n = 2; before.some((c) => c.name === name); n++)
            name = `${want} ${n}`;
          data = {
            length: Math.min(
              60,
              Math.max(0.2, finite(op.seconds) ? op.seconds : 2),
            ),
            tracks: {},
          };
        } else if (op.t === 'clipKeys') {
          const c = before.find((x) => x.name === name);
          if (!c) throw new Error(`There's no animation ${name}.`);
          if (keysOf(name)) throw new Error(`${name} has keys already.`);
          data = keysFromClip(root, c, finite(op.every) ? op.every : 0.1);
        } else {
          data = keysOf(name);
          if (!data)
            throw new Error(
              before.some((c) => c.name === name)
                ? `${name} isn't keyed: make it editable first.`
                : `There's no keyed clip ${name}.`,
            );
          const t = Math.min(60, Math.max(0, finite(op.time) ? op.time : 0));
          // A bone by its role (leftHand) or name.
          const target =
            op.kind === 'bone'
              ? boneOf(root, op.target)?.name || op.target
              : op.kind === 'camera'
                ? 'view'
                : op.target;
          const id = trackId(op.kind, target);
          if (op.t === 'key') {
            const v =
              Array.isArray(op.value) && op.value.every(finite)
                ? op.value
                : keyValue(root, op, target);
            data = withKey(data, { kind: op.kind, target, t, v, e: op.ease });
          } else if (op.t === 'keyPose') {
            // A pose made at that time (the clip's own pose there, then
            // `do`: aims, turns, presets…), keyed on the bones it changed.
            const clip = before.find((c) => c.name === name);
            const changes = atClipTime(root, clip, t, () => {
              const at = poseOf(root);
              for (const d of op.do || []) applyOp(ctx, d);
              const now = poseOf(root);
              const changed = Object.keys(now).filter((b) =>
                now[b].some((x, j) => Math.abs(x - at[b][j]) > 1e-4),
              );
              // Bones the commands name, keyed as they are.
              const named = (op.do || [])
                .map((d) => d?.bone && boneOf(root, d.bone)?.name)
                .filter(Boolean);
              // A bone named is keyed though another moved: an arm aimed where
              // it already is, as the forearm goes on, is a hold, and with no
              // key there it would drift to its next one. A preset that moved
              // nothing (rest at the start, already at rest) keys them all.
              const asked = [...new Set([...changed, ...named])];
              let pick =
                op.bones === 'all' ||
                (!asked.length && op.do?.some((d) => d?.t === 'posePreset'))
                  ? Object.keys(now)
                  : Array.isArray(op.bones)
                    ? op.bones.map((b) => boneOf(root, b)?.name).filter(Boolean)
                    : asked;
              // Held (the agent's keys, made in time order): a bone the clip
              // keys before this time and not after is keyed as it is here,
              // so an arm raised at one key stays up through the keys that
              // follow until one moves it, rather than sliding all the way
              // down to the last key from the first.
              if (op.hold && !op.bones && pick.length)
                pick = [
                  ...new Set([
                    ...pick,
                    ...Object.values(data.tracks)
                      .filter(
                        (tr) =>
                          tr.kind === 'bone' &&
                          tr.keys.length &&
                          tr.keys[tr.keys.length - 1].t < t - 1e-3 &&
                          now[tr.target],
                      )
                      .map((tr) => tr.target),
                  ]),
                ];
              const sk = skeletonOf(root);
              return pick.map((b) => [
                b,
                [...now[b], ...sk.byName.get(b).position.toArray()],
              ]);
            });
            if (!changes.length)
              throw new Error('That pose changed no bones to key.');
            for (const [b, v] of changes)
              data = withKey(data, {
                kind: 'bone',
                target: b,
                t,
                v,
                e: op.ease,
              });
          } else if (op.t === 'keyDel') data = mapKey(data, id, t, () => null);
          else if (op.t === 'keyMove')
            data = mapKey(data, id, t, (k) => ({
              ...k,
              t: Math.min(60, Math.max(0, op.to)),
            }));
          else if (op.t === 'keyEase')
            data = mapKey(data, id, t, (k) => ({
              ...k,
              e: EASES[op.ease] ? op.ease : normalCurve(op.ease) || 'linear',
            }));
          else
            data = { ...data, length: Math.min(60, Math.max(0.2, op.seconds)) };
          if (op.t === 'keyMove')
            data = { ...data, length: Math.max(data.length, op.to) };
        }
      } catch (e) {
        throw fail(e.message);
      }
      const baked = bake(root, name, data);
      const after = before.some((c) => c.name === name)
        ? before.map((c) => (c.name === name ? baked : c))
        : [...before, baked];
      const now = {
        ...(was || {}),
        keys: { ...(was?.keys || {}), [name]: data },
      };
      const put = (c, f) => ((anims.current = c), (root.userData.fil = f));
      put(after, now);
      return {
        undo: () => put(before, was),
        redo: () => put(after, now),
        ids: [],
        clips: [name],
      };
    }
    // Clip tools (anim.js): faster or slower, looping without a jump, in
    // place; and new clips, one layered over another, or one from another
    // rig (`key`: its model, loaded beforehand). A keyed clip keeps its keys.
    case 'clipSpeed':
    case 'clipLoop':
    case 'clipInPlace':
    case 'clipFix':
    case 'clipLayer':
    case 'clipRetarget': {
      const anims = ctx.anims;
      if (!anims) throw fail('Motions aren’t open here.');
      const was = root.userData.fil;
      const before = anims.current;
      const find = (n) =>
        before.find((c) => c.name === n) ||
        before.find(
          (c) => c.name.toLowerCase() === String(n || '').toLowerCase(),
        );
      const unique = (want) => {
        let n =
          String(want).replace(/\s+/g, ' ').trim().slice(0, 60) || 'Motion';
        for (let i = 2; before.some((c) => c.name === n); i++)
          n = `${String(want).slice(0, 56)} ${i}`;
        return n;
      };
      let clip;
      let data = null;
      let fact = '';
      let shoes = null;
      let cloth = null;
      try {
        if (op.t === 'clipLayer' || op.t === 'clipRetarget') {
          if (op.t === 'clipLayer') {
            const base = find(op.base);
            const over = find(op.over);
            if (!base || !over)
              throw new Error(
                `There's no animation ${base ? op.over : op.base}.`,
              );
            clip = layerClips(root, base, over, {
              mask: op.mask,
              mode: op.mode,
              weight: finite(op.weight)
                ? Math.min(1, Math.max(0, op.weight))
                : 1,
              name: unique(op.name || `${base.name} + ${over.name}`),
            });
          } else {
            const from = ctx.models?.get(op.key);
            const src =
              from?.clips?.find((c) => c.name === op.clip) ||
              from?.clips?.find(
                (c) => c.name.toLowerCase() === String(op.clip).toLowerCase(),
              );
            if (!from || !src)
              throw new Error(`That model has no motion ${op.clip}.`);
            clip = retargetClip(
              from.root,
              src,
              root,
              unique(op.name || src.name),
            );
          }
        } else {
          const c = find(op.name);
          if (!c) throw new Error(`There's no animation ${op.name}.`);
          const keyed = was?.keys?.[c.name];
          if (op.t === 'clipSpeed') {
            const speed = Math.min(
              8,
              Math.max(0.125, finite(op.speed) ? op.speed : 1),
            );
            if (keyed) data = scaleKeys(keyed, 1 / speed);
            else clip = speedClip(c, speed);
          } else if (op.t === 'clipFix') {
            // The motion pass on it (motionPass.js): the shoes made one piece
            // (once, for every clip), a leg keyed apart from the other, hands
            // and what they hold lifted out of the body and legs, the body
            // out of the floor, and the cloth of a sit hanging from the seat
            // (settle.js; not on a keyed clip, which bakes from its keys).
            const found = clipOverlaps(root, c).filter(fixable);
            shoes = holdFeetStep(root);
            const body = bodyOf(root);
            const feet = plantFeet(root, legsApart(root, c, { body }).clip, {
              body,
            });
            clip = fixOverlaps(root, feet.clip, { body }).clip;
            if (!keyed) {
              cloth = settleStep(root, [clip]);
              clip = cloth.clips[0];
              if (!cloth.shapes) cloth = null;
            }
            if (!found.length && !shoes && !cloth && !feet.planted)
              throw new Error(`${c.name} has no overlaps to fix.`);
            if (keyed && found.length) data = keysFromClip(root, clip, 0.1);
            const left = clipOverlaps(root, clip);
            const n = found.length;
            const held = [
              shoes ? 'the shoes hold together' : '',
              feet.planted ? 'the feet stand flat as it sits' : '',
              cloth ? 'the cloth hangs as it sits' : '',
            ]
              .filter(Boolean)
              .join('; ');
            fact = `${c.name}: ${n ? `fixed ${n === 1 ? 'an overlap' : `${n} overlaps`}, the deepest ${overlapShort(found[0])}` : ''}${n && held ? '; ' : ''}${held}${left.length ? `; still there: ${left.map(overlapWords).join('; ')}` : ''}`;
          } else if (op.t === 'clipLoop') {
            if (keyed) {
              // Each track ends as it starts.
              data = keyed;
              for (const tr of Object.values(keyed.tracks))
                data = withKey(data, {
                  kind: tr.kind,
                  target: tr.target,
                  t: keyed.length,
                  v: tr.keys[0].v,
                  e: 'linear',
                });
            } else clip = loopClip(c, finite(op.blend) ? op.blend : 0.3);
          } else {
            const hips = skeletonOf(root).roles.hips;
            const tr =
              keyed && hips && keyed.tracks[trackId('bone', hips.name)];
            if (keyed && tr) {
              const a = valueAt(tr, 0);
              const z = valueAt(tr, keyed.length);
              data = {
                ...keyed,
                tracks: {
                  ...keyed.tracks,
                  [trackId('bone', hips.name)]: {
                    ...tr,
                    keys: tr.keys.map((k) => ({
                      ...k,
                      v: k.v.map((x, j) =>
                        j === 4 || j === 6
                          ? x - (z[j] - a[j]) * (k.t / keyed.length)
                          : x,
                      ),
                    })),
                  },
                },
              };
            } else {
              const out = inPlaceClip(root, c);
              clip = out.clip;
              fact = `${c.name} travelled ${Math.round(out.travel * 100) / 100} m; now in place`;
            }
          }
          if (data) clip = bake(root, c.name, data);
        }
      } catch (e) {
        throw fail(e.message);
      }
      // A fixed motion says so: what overlaps it still shows, Fix has had a
      // go at (Motion leaves them without the button).
      if (op.t === 'clipFix')
        clip.userData = { ...(clip.userData || {}), fixed: true };
      const replace = op.t !== 'clipLayer' && op.t !== 'clipRetarget';
      const after = replace
        ? before.map((c) => (c.name === clip.name ? clip : c))
        : [...before, clip];
      const now = data
        ? { ...(was || {}), keys: { ...(was?.keys || {}), [clip.name]: data } }
        : was;
      const put = (c, f) => ((anims.current = c), (root.userData.fil = f));
      put(after, now);
      return {
        undo: () => (put(before, was), shoes?.undo(), cloth?.undo()),
        redo: () => (put(after, now), shoes?.redo(), cloth?.redo()),
        ids: [],
        clips: [clip.name],
        ...(fact ? { fact } : {}),
      };
    }
    // Every motion fixed in one step (Fix all): the shoes made one piece,
    // then each clip with overlaps through the motion pass as clipFix does,
    // and the cloth settled in the clips that sit.
    case 'motionFix': {
      const anims = ctx.anims;
      if (!anims) throw fail('Motions aren’t open here.');
      const was = root.userData.fil;
      const before = anims.current;
      const shoes = holdFeetStep(root);
      const body = bodyOf(root);
      const keys = { ...(was?.keys || {}) };
      let n = 0;
      const changed = [];
      let planted = false;
      let after = before.map((c) => {
        const found = clipOverlaps(root, c, { body }).filter(fixable);
        const feet = plantFeet(root, legsApart(root, c, { body }).clip, {
          body,
        });
        if (!found.length && !feet.planted) return c;
        n += found.length;
        planted ||= feet.planted > 0;
        changed.push(c.name);
        const fixed = fixOverlaps(root, feet.clip, { body }).clip;
        if (!was?.keys?.[c.name]) return fixed;
        keys[c.name] = keysFromClip(root, fixed, 0.1);
        return bake(root, c.name, keys[c.name]);
      });
      const free = after.filter((c) => !was?.keys?.[c.name]);
      let cloth = settleStep(root, free);
      if (cloth.shapes) {
        const settled = new Map(free.map((c, i) => [c, cloth.clips[i]]));
        after = after.map((c) => {
          const s = settled.get(c);
          if (s && s !== c && !changed.includes(c.name)) changed.push(c.name);
          return s || c;
        });
      } else cloth = null;
      if (!n && !shoes && !cloth && !planted)
        throw fail('Its motions have no overlaps to fix.');
      after = after.map((c) => {
        if (
          c === before.find((b) => b.name === c.name) &&
          !changed.includes(c.name)
        )
          return c;
        c.userData = { ...(c.userData || {}), fixed: true };
        return c;
      });
      const now = was?.keys ? { ...was, keys } : was;
      const put = (c, f) => ((anims.current = c), (root.userData.fil = f));
      put(after, now);
      const fact = [
        n
          ? `Fixed ${n === 1 ? 'an overlap' : `${n} overlaps`} in ${changed.join(', ')}`
          : '',
        shoes ? 'the shoes hold together' : '',
        planted ? 'the feet stand flat as it sits' : '',
        cloth ? 'the cloth hangs as it sits' : '',
      ]
        .filter(Boolean)
        .join('; ');
      return {
        undo: () => (put(before, was), shoes?.undo(), cloth?.undo()),
        redo: () => (put(after, now), shoes?.redo(), cloth?.redo()),
        ids: [],
        clips: changed,
        fact,
      };
    }
    // What the editor keeps in the model's file about the character (its
    // Meshy rig, the clip for each of Play's roles), changed.
    // The model's cameras (shots.js), kept in its file: one added (`cam`,
    // its fields; `id` back), changed (`id` or its name, `set`), or taken
    // out.
    case 'camAdd':
    case 'camSet':
    case 'camDel': {
      const was = root.userData.fil;
      const list = camerasOf(root).map((c) => ({ ...c }));
      let id;
      if (op.t === 'camAdd') {
        if (list.length >= 12) throw fail('A model keeps up to 12 cameras.');
        id = nextCameraId(list, idStart());
        const name = op.cam?.name || `Camera ${id.slice(1)}`;
        const placed = op.cam?.fit
          ? fitCamera(root, { ...op.cam, lens: op.cam.lens || 50 })
          : {};
        list.push(normalCamera({ ...op.cam, ...placed, name }, id));
      } else {
        const c = findCamera(list, op.id);
        if (!c) throw fail(`There's no camera ${op.id}.`);
        id = c.id;
        const i = list.indexOf(c);
        if (op.t === 'camDel') list.splice(i, 1);
        else {
          // A move of another kind starts from that kind's own amount and length.
          const m = op.set?.move;
          const move = !m
            ? c.move
            : m.kind && m.kind !== c.move.kind
              ? m
              : { ...c.move, ...m };
          const placed = op.set?.fit
            ? fitCamera(root, { ...c, ...op.set })
            : {};
          list[i] = normalCamera(
            {
              ...c,
              ...op.set,
              ...placed,
              move,
              dof: { ...c.dof, ...(op.set?.dof || {}) },
            },
            c.id,
          );
        }
      }
      const now = { ...(was || {}), cameras: list };
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
        camera: id,
      };
    }
    // The scene timeline (timeline.js): a key set, taken off, moved, eased
    // or made a cut; its length, loop, start and frame; tracks taken off.
    case 'tlKey':
    case 'tlDel':
    case 'tlMove':
    case 'tlEase':
    case 'tlCut':
    case 'tlSet':
    case 'tlDrop': {
      const was = root.userData.fil;
      // Which timeline (`tl`, its id or name): the first unless said.
      const tid =
        op.tl === undefined || op.tl === null || op.tl === MAIN
          ? MAIN
          : findTimeline(root, op.tl);
      if (!tid) throw fail(`There's no timeline ${op.tl}.`);
      let tl =
        tid === MAIN
          ? normalTimeline(was?.timeline || {})
          : timelineOf(root, tid);
      const named = tid === MAIN ? '' : `${tl.name || 'Timeline'}: `;
      let fact = null;
      try {
        if (op.t === 'tlSet') tl = timelineSet(tl, op.set || {});
        else if (op.t === 'tlDrop')
          tl = op.all
            ? { ...tl, tracks: {} }
            : withoutTracks(
                tl,
                (tr) =>
                  tr.kind === op.kind &&
                  (op.kind === 'look' ||
                    op.kind === 'camera' ||
                    op.kind === 'motion' ||
                    tr.target === op.target) &&
                  (!op.prop || tr.prop === op.prop),
              );
        else {
          const kind = op.kind;
          const target =
            kind === 'look' || kind === 'motion'
              ? 'scene'
              : kind === 'camera'
                ? 'view'
                : op.target;
          const prop =
            kind === 'camera'
              ? 'shot'
              : kind === 'motion'
                ? 'clip'
                : kind === 'text'
                  ? 'play'
                  : kind === 'video'
                    ? 'video'
                    : kind === 'particles'
                      ? 'particles'
                      : op.prop;
          if (!keyable(kind, prop))
            throw new Error(`A ${kind || 'key'} can’t key ${prop}.`);
          if (
            kind === 'part' ||
            kind === 'text' ||
            kind === 'video' ||
            kind === 'particles'
          )
            need(root, target);
          if (
            kind === 'particles' &&
            op.t === 'tlKey' &&
            !particlesOf(root)[target]
          )
            throw new Error(
              `${displayName(byId(root, target))} gives off no particles yet: give it some first (Part › Particles).`,
            );
          if (kind === 'video' && op.t === 'tlKey' && !videosOf(root)[target])
            throw new Error(
              `${displayName(byId(root, target))} shows no video yet: give it one first (Part › Video).`,
            );
          if (
            kind === 'light' &&
            !lookOf(root).lights.some((l) => l.id === target)
          )
            throw new Error(`There's no light ${target}.`);
          const id = timelineTrack(kind, target, prop);
          const time = Math.min(
            LENGTH.max,
            Math.max(0, finite(op.time) ? op.time : 0),
          );
          if (op.t === 'tlKey') {
            let v =
              kind === 'motion'
                ? timelineMotion(ctx.anims?.current || [], op.value)
                : kind === 'text'
                  ? textBlock(root, target, op.value)
                  : kind === 'video'
                    ? {
                        mode: Object.hasOwn(
                          VIDEO_MODES,
                          op.value?.mode ?? op.value,
                        )
                          ? (op.value?.mode ?? op.value)
                          : 'play',
                      }
                    : kind === 'particles'
                      ? {
                          mode: Object.hasOwn(
                            PARTICLE_MODES,
                            op.value?.mode ?? op.value,
                          )
                            ? (op.value?.mode ?? op.value)
                            : 'play',
                        }
                      : op.value === undefined
                        ? timelineValueNow(root, kind, target, prop)
                        : op.value;
            if (prop === 'shot') v = timelineShot(root, v);
            // A turn read off the part goes on from the turn keyed there.
            if (prop === 'rotation' && op.value === undefined && tl.tracks[id])
              v = nearTurn(v, tlValueAt(tl.tracks[id], time));
            // A track's first key after the start: what it was before the
            // change keyed at the start too, so it moves to the new value.
            if (!tl.tracks[id] && op.from !== undefined && time > 0.01)
              tl = withTimelineKey(tl, {
                kind,
                target,
                prop,
                t: 0,
                v: prop === 'shot' ? timelineShot(root, op.from) : op.from,
                e: op.ease,
              });
            tl = withTimelineKey(tl, {
              kind,
              target,
              prop,
              t: time,
              v,
              e: op.ease,
              cut: op.cut,
            });
            // A colour, opacity or glow changes this part's own materials only.
            if (kind === 'part' && ['color', 'opacity', 'glow'].includes(prop))
              need(root, target).traverse((m) => m.isMesh && ownMaterials(m));
            const on =
              kind === 'part' ||
              kind === 'text' ||
              kind === 'video' ||
              kind === 'particles'
                ? displayName(need(root, target))
                : kind === 'light'
                  ? lookOf(root).lights.find((l) => l.id === target).name
                  : kind === 'look'
                    ? 'The look'
                    : 'The camera';
            fact =
              kind === 'motion'
                ? `${named || 'Timeline: '}${v.clip} plays at ${Math.round(time * 100) / 100} s for ${v.len} s`
                : kind === 'text'
                  ? `${named || 'Timeline: '}${on}’s letters animate ${v.mode} at ${Math.round(time * 100) / 100} s, for ${v.len} s`
                  : kind === 'video'
                    ? `${named || 'Timeline: '}${on}’s video ${{ play: 'plays', pause: 'pauses', stop: 'stops' }[v.mode]} at ${Math.round(time * 100) / 100} s`
                    : kind === 'particles'
                      ? `${named || 'Timeline: '}${on}’s particles ${{ play: 'start', stop: 'stop', pause: 'pause', clear: 'clear' }[v.mode]} at ${Math.round(time * 100) / 100} s`
                      : `${named || 'Timeline: '}${on}${kind === 'camera' ? '' : ` ${PROPS[kind][prop].toLowerCase()}`} keyed at ${Math.round(time * 100) / 100} s`;
          } else if (op.t === 'tlDel')
            tl = mapTimelineKey(tl, id, time, () => null);
          else if (op.t === 'tlMove') {
            const to = Math.min(
              LENGTH.max,
              Math.max(0, finite(op.to) ? op.to : time),
            );
            tl = mapTimelineKey(tl, id, time, (k) => ({ ...k, t: to }));
            const block =
              kind === 'motion' || kind === 'text'
                ? tl.tracks[id]?.keys.find((k) => Math.abs(k.t - to) < 1e-3)?.v
                    .len || 0
                : 0;
            tl = {
              ...tl,
              length: Math.min(LENGTH.max, Math.max(tl.length, to + block)),
            };
          } else if (op.t === 'tlEase')
            tl = mapTimelineKey(tl, id, time, (k) => ({
              ...k,
              e: EASES[op.ease] ? op.ease : normalCurve(op.ease) || 'linear',
            }));
          else
            tl = mapTimelineKey(tl, id, time, (k) => ({ ...k, cut: !!op.cut }));
        }
      } catch (e) {
        throw fail(e.message);
      }
      const now = withTimeline(
        was,
        tid,
        tid === MAIN ? tl : { ...tl, id: tid },
      );
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
        timeline: true,
        fact,
      };
    }
    // Many keys at once: moved and stretched together (picked, or every
    // key between two times, of one part or all), a part's keys copied to
    // another, a preset's keys put on a part, and the markers.
    case 'tlShift':
    case 'tlCopy':
    case 'tlPreset':
    case 'tlMark': {
      const was = root.userData.fil;
      const tid =
        op.tl === undefined || op.tl === null || op.tl === MAIN
          ? MAIN
          : findTimeline(root, op.tl);
      if (!tid) throw fail(`There's no timeline ${op.tl}.`);
      let tl =
        tid === MAIN
          ? normalTimeline(was?.timeline || {})
          : timelineOf(root, tid);
      const named = tid === MAIN ? 'Timeline: ' : `${tl.name || 'Timeline'}: `;
      const sec = (t) => `${Math.round(t * 100) / 100} s`;
      const time = (v, or) =>
        finite(v) ? Math.min(LENGTH.max, Math.max(0, v)) : or;
      let fact = null;
      if (op.t === 'tlShift') {
        // Which keys: those named, else those between `from` and `to`.
        const track = (k) => {
          const kind = k?.kind;
          const target =
            kind === 'look' || kind === 'motion'
              ? 'scene'
              : kind === 'camera'
                ? 'view'
                : k?.target;
          return timelineTrack(
            kind,
            target,
            kind === 'camera' ? 'shot' : kind === 'motion' ? 'clip' : k?.prop,
          );
        };
        let picks;
        if (Array.isArray(op.keys))
          picks = op.keys
            .filter((k) => finite(k?.time))
            .map((k) => ({ id: track(k), t: k.time }));
        else {
          const lo = time(op.from, 0);
          const hi = time(op.to, LENGTH.max);
          picks = Object.entries(tl.tracks)
            .filter(
              ([, tr]) =>
                (!op.kind || tr.kind === op.kind) &&
                (!op.target || tr.target === op.target),
            )
            .flatMap(([id, tr]) =>
              tr.keys
                .filter((k) => k.t >= lo - 1e-3 && k.t <= hi + 1e-3)
                .map((k) => ({ id, t: k.t })),
            );
        }
        picks = picks.filter((p) =>
          tl.tracks[p.id]?.keys.some((k) => Math.abs(k.t - p.t) < 1e-3),
        );
        if (!picks.length) throw fail('There are no keys there.');
        const lo = Math.min(...picks.map((p) => p.t));
        const scale =
          finite(op.scale) && op.scale > 0
            ? Math.min(100, Math.max(0.01, op.scale))
            : 1;
        // Never before the start: the earliest stops at 0.
        const pivot = finite(op.pivot) ? op.pivot : lo;
        const by = Math.max(
          finite(op.by) ? op.by : 0,
          -(pivot + (lo - pivot) * scale),
        );
        tl = shiftKeys(tl, picks, { by, scale, pivot });
        const n = picks.length === 1 ? 'A key' : `${picks.length} keys`;
        fact =
          `${named}${n} ${scale !== 1 ? `stretched ${Math.round(scale * 100) / 100}×` : ''}${scale !== 1 && by ? ' and ' : ''}${by ? `moved ${by > 0 ? 'later' : 'earlier'} by ${sec(Math.abs(by))}` : ''}`.trim();
      } else if (op.t === 'tlCopy') {
        // Part `from`'s keys (between `range` times, or all) onto part `to`
        // (itself unless said), the first at `at` (where it was unless said).
        const src = need(root, op.from);
        const dst = need(root, op.to ?? op.from);
        const sid = src.userData.fid;
        const did = dst.userData.fid;
        const [lo, hi] = Array.isArray(op.range)
          ? [time(op.range[0], 0), time(op.range[1], LENGTH.max)]
          : [0, LENGTH.max];
        const list = Object.values(tl.tracks)
          .filter(
            (tr) =>
              tr.kind === 'part' &&
              tr.target === sid &&
              (!op.props || op.props.includes(tr.prop)),
          )
          .flatMap((tr) =>
            tr.keys
              .filter((k) => k.t >= lo - 1e-3 && k.t <= hi + 1e-3)
              .map((k) => ({ prop: tr.prop, k })),
          );
        if (!list.length) throw fail(`${displayName(src)} has no keys there.`);
        const first = Math.min(...list.map((x) => x.k.t));
        const start = time(op.at, first);
        for (const { prop, k } of list)
          tl = withTimelineKey(tl, {
            kind: 'part',
            target: did,
            prop,
            t: start + (k.t - first),
            v: k.v,
            e: k.e,
          });
        if (list.some((x) => ['color', 'opacity', 'glow'].includes(x.prop)))
          dst.traverse((m) => m.isMesh && ownMaterials(m));
        fact = `${named}${list.length} of ${displayName(src)}’s keys copied${did !== sid ? ` to ${displayName(dst)}` : ''} at ${sec(start)}`;
      } else if (op.t === 'tlPreset') {
        const p = PRESETS[op.preset];
        if (!p)
          throw fail(
            `There's no preset ${op.preset}: ${Object.keys(PRESETS).join(', ')}.`,
          );
        const o = need(root, op.target);
        const fid = o.userData.fid;
        const t0 = time(op.time, 0);
        // How it is where the preset starts: on the timeline there, or itself.
        const now = (prop) => {
          const tr = tl.tracks[timelineTrack('part', fid, prop)];
          return tr ? tlValueAt(tr, t0) : partValue(o, prop);
        };
        const box = new Box3().setFromObject(o);
        const ws = o.parent
          ? o.parent.getWorldScale(new Vector3())
          : new Vector3(1, 1, 1);
        const dim = box.isEmpty()
          ? new Vector3(1, 1, 1)
          : box.getSize(new Vector3());
        const size =
          Math.max(
            dim.x / (ws.x || 1),
            dim.y / (ws.y || 1),
            dim.z / (ws.z || 1),
          ) || 1;
        const keys = presetKeys(
          op.preset,
          {
            position: now('position'),
            rotation: now('rotation'),
            scale: now('scale'),
            opacity: now('opacity'),
          },
          {
            length: finite(op.length)
              ? Math.min(30, Math.max(0.1, op.length))
              : undefined,
            size,
          },
        );
        const end = t0 + Math.max(...keys.map((k) => k.t));
        // What those tracks keyed inside it goes.
        for (const prop of new Set(keys.map((k) => k.prop))) {
          const id = timelineTrack('part', fid, prop);
          for (const k of tl.tracks[id]?.keys.filter(
            (x) => x.t >= t0 - 1e-3 && x.t <= end + 1e-3,
          ) || [])
            tl = mapTimelineKey(tl, id, k.t, () => null);
        }
        for (const k of keys)
          tl = withTimelineKey(tl, {
            kind: 'part',
            target: fid,
            prop: k.prop,
            t: Math.round((t0 + k.t) * 1e4) / 1e4,
            v: k.v,
            e: k.e,
          });
        if (keys.some((k) => k.prop === 'opacity'))
          o.traverse((m) => m.isMesh && ownMaterials(m));
        fact = `${named}${displayName(o)} ${p.label.toLowerCase()} from ${sec(t0)} to ${sec(end)}`;
      } else {
        // A marker added at a time, or one (by `marker`, its name, else at
        // `time`) moved `to` a time, renamed or taken off.
        const list = [...(tl.markers || [])];
        const words = (v) =>
          typeof v === 'string' && v.trim()
            ? v.trim().replace(/\s+/g, ' ').slice(0, 40)
            : '';
        const ref = words(op.marker).toLowerCase();
        const i = ref
          ? list.findIndex((m) => m.name.toLowerCase() === ref)
          : finite(op.time)
            ? list.findIndex((m) => Math.abs(m.t - op.time) < 1e-3)
            : -1;
        const free = (name) => {
          const taken = new Set(
            list.map((m, j) => (j === i ? '' : m.name.toLowerCase())),
          );
          let out = name;
          for (let n = 2; taken.has(out.toLowerCase()); n++)
            out = `${name} ${n}`;
          return out;
        };
        if (op.do === 'add') {
          if (!finite(op.time)) throw fail('Say when the marker is.');
          const t = Math.min(tl.length, Math.max(0, op.time));
          const at = list.findIndex((m) => Math.abs(m.t - t) < 1e-3);
          if (at < 0 && list.length >= MARKERS_MOST)
            throw fail(`A timeline keeps up to ${MARKERS_MOST} markers.`);
          const name = free(words(op.name) || `Marker ${list.length + 1}`);
          if (at >= 0) list[at] = { ...list[at], name };
          else list.push({ t: Math.round(t * 1e4) / 1e4, name });
          fact = `${named}marker ${name} at ${sec(t)}`;
        } else {
          if (i < 0)
            throw fail(
              op.marker
                ? `There's no marker ${op.marker}.`
                : 'There’s no marker there.',
            );
          if (op.do === 'del') list.splice(i, 1);
          else if (op.do === 'move') {
            if (!finite(op.to)) throw fail('Say where the marker goes.');
            const t =
              Math.round(Math.min(tl.length, Math.max(0, op.to)) * 1e4) / 1e4;
            // One already there gives way.
            const there = list.findIndex(
              (m, j) => j !== i && Math.abs(m.t - t) < 1e-3,
            );
            list[i] = { ...list[i], t };
            if (there >= 0) list.splice(there, 1);
          } else if (op.do === 'name') {
            if (!words(op.name)) throw fail('Give the marker a name.');
            list[i] = { ...list[i], name: free(words(op.name)) };
          } else throw fail('Add, move, rename or delete a marker.');
        }
        tl = normalTimeline({ ...tl, markers: list });
      }
      const now = withTimeline(
        was,
        tid,
        tid === MAIN ? tl : { ...tl, id: tid },
      );
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
        timeline: true,
        fact,
      };
    }
    // Timelines added (empty, or a copy of one), renamed or taken away
    // (not the first: its keys come off instead), and the interactions
    // that play one taken away with it.
    case 'tlAdd':
    case 'tlName':
    case 'tlRemove': {
      const was = root.userData.fil;
      const list = timelinesOf(root);
      const words = (v) =>
        typeof v === 'string' && v.trim()
          ? v.trim().replace(/\s+/g, ' ').slice(0, 40)
          : '';
      let now;
      let fact = null;
      let made = null;
      if (op.t === 'tlAdd') {
        if (list.length >= TIMELINES_MOST)
          throw fail(`A scene keeps up to ${TIMELINES_MOST} timelines.`);
        const from = op.copy !== undefined ? findTimeline(root, op.copy) : null;
        if (op.copy !== undefined && !from)
          throw fail(`There's no timeline ${op.copy}.`);
        made =
          /^t\d{1,3}$/.test(op.id || '') && !list.some((t) => t.id === op.id)
            ? op.id
            : nextTimelineId(root, idStart());
        const name = freeName(
          list,
          words(op.name) ||
            (from
              ? `${list.find((t) => t.id === from).name} copy`
              : `Timeline ${list.length + 1}`),
        );
        let tl = {
          ...(from ? list.find((t) => t.id === from) : normalTimeline({})),
          id: made,
          name,
          autoplay: false,
        };
        if (op.set) tl = timelineSet(tl, op.set);
        now = {
          ...(was || {}),
          timelines: [
            ...(was?.timelines || []).filter(Boolean),
            { ...tl, id: made, name },
          ],
        };
        fact = `Timeline ${name} added`;
      } else {
        const tid = findTimeline(root, op.tl);
        if (!tid) throw fail(`There's no timeline ${op.tl}.`);
        if (op.t === 'tlName') {
          if (!words(op.name)) throw fail('Give the timeline a name.');
          const name = freeName(list, words(op.name), tid);
          now =
            tid === MAIN
              ? {
                  ...(was || {}),
                  timeline: { ...normalTimeline(was?.timeline || {}), name },
                }
              : withTimeline(was, tid, { ...timelineOf(root, tid), name });
        } else {
          if (tid === MAIN)
            throw fail('The first timeline stays: take its keys off instead.');
          now = withTimeline(was, tid, null);
          const events = eventsOf(root)
            .map((e) => ({
              ...e,
              actions: e.actions.filter(
                (a) => !(a.do === 'timeline' && a.timeline === tid),
              ),
            }))
            .filter((e) => e.on === 'follow' || e.actions.length);
          if (was?.events) now.events = events;
        }
      }
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
        timeline: true,
        newTimeline: made,
        fact,
      };
    }
    // Physics (physicsKinds.js): a part's body, its shape, mass, bounce and
    // friction (null or body off: none); the scene's gravity and floor;
    // which part is the player and how it plays (null: none).
    case 'physics':
    case 'physicsWorld':
    case 'player': {
      const was = root.userData.fil;
      const phys = normalPhysics(was?.physics);
      let fact;
      if (op.t === 'physics') {
        const o = need(root, op.id);
        const had = phys.bodies[op.id] || null;
        const next =
          op.body === null ? null : normalBody(op.body, had, o.userData.shape);
        if (op.body !== null && op.body?.body === undefined && !had)
          throw fail(
            `Say how ${displayName(o)} moves: fixed, dynamic, kinematic or area.`,
          );
        if (next && !had && Object.keys(phys.bodies).length >= BODIES_MOST)
          throw fail(`A scene has physics on up to ${BODIES_MOST} parts.`);
        if (next) phys.bodies[op.id] = next;
        else delete phys.bodies[op.id];
        if (next && phys.player?.part === op.id)
          throw fail(
            `${displayName(o)} is the player: it moves by its keys, not as a body.`,
          );
        fact = `${displayName(o)}: ${bodyWords(next)}`;
      } else if (op.t === 'physicsWorld') {
        const set = op.set || {};
        if (set.gravity !== undefined)
          phys.gravity = normalPhysics({ gravity: set.gravity }).gravity;
        if (set.floor !== undefined) phys.floor = set.floor !== false;
        if (set.solid !== undefined) phys.solid = set.solid !== false;
        fact = `gravity ${phys.gravity} m/s², the floor ${phys.floor ? 'collides' : 'lets things fall'}, everything else ${phys.solid ? 'solid' : 'passes through'}`;
      } else {
        if (op.player === null) phys.player = null;
        else {
          const part = op.player?.part || phys.player?.part;
          const o = need(root, part);
          if (o === root || o.isBone)
            throw fail('The player is a part of the scene.');
          phys.player = normalPlayer(
            { ...op.player, part },
            phys.player?.part === part ? phys.player : null,
          );
          // The player moves by its keys: no body of its own.
          delete phys.bodies[part];
        }
        fact = playerWords(phys.player, (id) =>
          displayName(byId(root, id) || { name: id }),
        );
      }
      const now = { ...(was || {}), physics: phys };
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: op.id ? [op.id] : [],
        fact,
      };
    }
    case 'fil': {
      const was = root.userData.fil;
      const now = { ...(was || {}), ...(op.set || {}) };
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
      };
    }
    // Fewer triangles (`keep` of them, or about `target`), or each split in
    // four (`smooth`): every mesh in part `id`, or in the whole model with
    // 'all' (detail.js), its points' attributes and skin kept.
    case 'simplify':
    case 'subdivide': {
      const meshes = (
        op.id === 'all' ? meshesIn(root) : meshesIn(need(root, op.id))
      ).filter((m) => m.visible && m.geometry?.attributes.position);
      if (!meshes.length) throw fail('There’s no mesh there to change.');
      if (op.t === 'subdivide') {
        const now = meshes.reduce((n, m) => n + trianglesOf(m), 0);
        if (now * 4 > MAX_TRIANGLES)
          throw fail(
            `Subdividing would make ${(now * 4).toLocaleString('en-US')} triangles, more than ${MAX_TRIANGLES.toLocaleString('en-US')}. Simplify first, or pick one part.`,
          );
      }
      // A geometry shared by meshes changes once.
      const made = new Map();
      const keep = Math.min(1, Math.max(0.01, finite(op.keep) ? op.keep : 0.5));
      const total = meshes.reduce((n, m) => n + trianglesOf(m), 0);
      const changes = meshes.map((m) => {
        if (!made.has(m.geometry)) {
          // A target for the whole is shared out by each mesh's size.
          const target =
            finite(op.target) && op.target > 0
              ? Math.round((op.target * trianglesOf(m)) / Math.max(1, total))
              : 0;
          made.set(
            m.geometry,
            op.t === 'simplify'
              ? simplifyGeometry(m.geometry, { keep, target })
              : subdivideGeometry(m.geometry, { smooth: op.smooth !== false }),
          );
        }
        return [m, m.geometry, made.get(m.geometry)];
      });
      const put = (i) => {
        for (const c of changes) c[0].geometry = c[i];
      };
      put(2);
      return {
        undo: () => put(1),
        redo: () => put(2),
        ids: op.id === 'all' ? [] : [op.id],
      };
    }
    // Fitted for a target (budget.js): its triangles shared out over its
    // meshes and its maps no larger than the target's, as one step.
    case 'fit': {
      const made = fitStep(root, op.for, {
        face: () => bodyPartsOf(root).head,
        facing: () => facingOf(root),
      });
      return { undo: made.undo, redo: made.redo, ids: [], fact: made.fact };
    }
    // Parts merged into one mesh with one material over an atlas of their
    // textures (merge.js), or the whole model's ('all'), as one step; what
    // can't join stays as it is, said why.
    case 'merge': {
      const ids =
        op.ids === 'all'
          ? 'all'
          : [...new Set(Array.isArray(op.ids) ? op.ids : [])];
      if (ids !== 'all') for (const x of ids) need(root, x);
      if (!ids.length) throw fail('Say which parts to merge, or all of them.');
      const made = mergeStep(root, ids, {
        size: op.size,
        anims: ctx.anims?.current || [],
        name: displayName,
        title: titles.get(root) || 'Model',
        ensureIds,
      });
      return {
        undo: made.undo,
        redo: made.redo,
        ids: made.ids,
        fact: made.fact,
      };
    }
    // Its maps no larger than `most` px on a side (budget.js), in place.
    case 'maps': {
      const most = finite(op.most)
        ? Math.min(8192, Math.max(64, 2 ** Math.round(Math.log2(op.most))))
        : 2048;
      const made = shrinkMaps(root, most);
      const words = mapWords(made);
      if (!made.redo)
        throw fail(
          words.length
            ? `Nothing shrank: ${words.join('; ')}.`
            : `Its textures are within ${most.toLocaleString('en-US')} px already.`,
        );
      return {
        undo: made.undo,
        redo: made.redo,
        ids: [],
        fact: `Textures shrunk: ${words.join('; ')}`,
      };
    }
    // The pose (pose.js): bones turned, as one step. `bones` given whole
    // (`from` what they were: the viewport's gizmo and IK handles), a
    // preset or saved pose, a bone aimed or turned, a hand or foot reaching
    // a point, or one side mirrored onto the other.
    case 'pose':
    case 'posePreset':
    case 'aim':
    case 'reach':
    case 'turnBone':
    case 'resetBone':
    case 'handPose':
    case 'mirrorPose': {
      if (!skeletonOf(root).list.length)
        throw fail('This model has no skeleton to pose.');
      const before = op.from || poseOf(root);
      try {
        if (op.t === 'pose') setPose(root, op.bones);
        else if (op.t === 'posePreset') {
          const saved =
            op.saved &&
            (root.userData.fil?.poses || []).find(
              (p) => p.name.toLowerCase() === String(op.saved).toLowerCase(),
            );
          if (op.saved && !saved)
            throw new Error(`There's no saved pose ${op.saved}.`);
          if (saved) setPose(root, saved.bones);
          else posePreset(root, op.preset);
        } else if (op.t === 'aim') aimBone(root, op.bone, op.dir);
        else if (op.t === 'reach') reach(root, op.limb, op.to);
        else if (op.t === 'turnBone') turnBone(root, op.bone, op.axis, op.deg);
        else if (op.t === 'resetBone') resetBone(root, op.bone);
        // A fist, a grip, pointing… on a rig with finger bones (fingers.js).
        else if (op.t === 'handPose')
          shapeHand(root, op.hand || 'both', op.shape, op.amount ?? 1);
        else mirrorPose(root, op.mode);
      } catch (e) {
        setPose(root, before);
        throw fail(e.message);
      }
      const after = poseOf(root);
      return {
        undo: () => setPose(root, before),
        redo: () => setPose(root, after),
        ids: [],
        pose: true,
      };
    }
    // Poses kept in the file (root.userData.fil.poses), to put on again.
    case 'savePose':
    case 'delPose': {
      const name = String(op.name || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40);
      if (!name) throw fail('A pose needs a name.');
      const was = root.userData.fil;
      const list = (was?.poses || []).filter(
        (p) => p.name.toLowerCase() !== name.toLowerCase(),
      );
      if (op.t === 'delPose' && list.length === (was?.poses || []).length)
        throw fail(`There's no saved pose ${name}.`);
      if (op.t === 'savePose') {
        if (!skeletonOf(root).list.length)
          throw fail('This model has no skeleton to pose.');
        list.push({ name, bones: poseOf(root) });
      }
      const now = { ...(was || {}), poses: list.slice(-24) };
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
      };
    }
    // A blend shape (a morph target: a smile, a blink) set on every mesh
    // that has it.
    case 'morph': {
      if (!finite(op.value)) throw fail('A blend shape needs a value.');
      let was;
      try {
        was = setBlendShape(root, op.name, op.value);
      } catch (e) {
        throw fail(e.message);
      }
      const now = was.map(([o, i]) => [o, i, o.morphTargetInfluences[i]]);
      const put = (list) =>
        list.forEach(([o, i, v]) => (o.morphTargetInfluences[i] = v));
      return { undo: () => put(was), redo: () => put(now), ids: [] };
    }
    // Which motion Play uses for a role (idle, walk, run, jump).
    case 'role': {
      const role = String(op.role || '').toLowerCase();
      if (!['idle', 'walk', 'run', 'jump'].includes(role))
        throw fail(`Play has no ${op.role}.`);
      const clip = (ctx.anims?.current || []).find(
        (c) => c.name.toLowerCase() === String(op.name || '').toLowerCase(),
      );
      if (!clip) throw fail(`There's no motion ${op.name}.`);
      const was = root.userData.fil;
      const now = {
        ...(was || {}),
        roles: { ...(was?.roles || {}), [role]: clip.name },
      };
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
      };
    }
    // How the scene looks (look.js): lights, sky, background, effects,
    // kept in the file beside the model, never in it.
    case 'look': {
      const was = root.userData.fil;
      const now = {
        ...(was || {}),
        look: applyLookPatch(
          was?.look,
          op.patch?.light?.add
            ? { ...op.patch, light: { ...op.patch.light, at: idStart() } }
            : op.patch,
        ),
      };
      root.userData.fil = now;
      // A fill lights from all around: turned to a side, it still does.
      const l = op.patch?.light;
      const fill =
        l?.id &&
        (l.around !== undefined || l.height !== undefined) &&
        now.look.lights.find((x) => x.id === l.id && x.kind === 'fill');
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
        ...(fill
          ? {
              fact: `${fill.name} (${fill.id}) is a fill light: it lights from all around, so its around and height don't move it; for light from one side, add a sun or a spot there`,
            }
          : {}),
      };
    }
    // A garment pushed out of the body where it cuts in (fitBody.js).
    // A part's own motion played round and round (partMotions.js): a
    // character added to the scene walking, idling or running by itself;
    // off, it stands as it was made.
    case 'partMotion': {
      const o = need(root, op.id);
      const own = motionsOf(o);
      if (!own.length)
        throw fail(
          `${displayName(o)} has no motions of its own: a character added from the library brings its own (Walk, Run, Idle…).`,
        );
      const c = op.off ? null : motionNamed(o, op.clip);
      if (!op.off && !c)
        throw fail(
          `${displayName(o)} has no motion like “${op.clip}”: it has ${own
            .slice(0, 14)
            .map((x) => x.name)
            .join(', ')}.`,
        );
      const was = o.userData.motion;
      const speed = Math.min(
        4,
        Math.max(0.1, Number.isFinite(op.speed) ? op.speed : 1),
      );
      const next = op.off
        ? { ...(was || {}), off: true }
        : { clip: c.name, speed };
      o.userData.motion = next;
      return {
        undo: () =>
          was ? (o.userData.motion = was) : delete o.userData.motion,
        redo: () => (o.userData.motion = next),
        ids: [op.id],
        fact: op.off
          ? `${displayName(o)} stands still`
          : `${displayName(o)} plays ${c.name} round and round${speed !== 1 ? ` at ${speed}×` : ''} (its own motion, beside anything else that moves)`,
      };
    }
    case 'fitBody': {
      const o = need(root, op.id);
      let out;
      try {
        // A stiff piece on the head grows to clear it, evenly; cloth is pushed out.
        if (stiffOnHead(root, o)) {
          // Never past 1.4 of the head's width (the size check's top for a helmet), nor a quarter bigger.
          const head = bodyPartsOf(root).head;
          const pw = new Box3().setFromObject(o).getSize(new Vector3());
          const hw = head
            ? Math.max(head.max[0] - head.min[0], head.max[2] - head.min[2])
            : 0;
          const most = hw
            ? Math.max(
                1,
                Math.min(1.25, (1.4 * hw) / Math.max(pw.x, pw.z, 1e-6)),
              )
            : 1.25;
          const grown = growToClear(root, o, { most });
          return {
            undo: grown.undo,
            redo: grown.redo,
            ids: [op.id],
            fact:
              grown.scale > 1
                ? `${displayName(o)} fitted over the head: made ${Math.round((grown.scale - 1) * 1000) / 10}% bigger, evenly about its rim, so none of it cuts in`
                : `${displayName(o)} doesn't cut into the head anywhere: nothing to fit`,
          };
        }
        out = pushOut(root, o, {
          offset: typeof op.offset === 'number' ? op.offset : null,
        });
      } catch (e) {
        throw fail(e.message);
      }
      return {
        undo: out.undo,
        redo: out.redo,
        ids: [op.id],
        fact: out.moved
          ? `${displayName(o)} fitted to the body: ${out.moved.toLocaleString('en-US')} of its ${out.of.toLocaleString('en-US')} points pushed out to ${Math.round(out.offset * 1000)} mm from it`
          : `${displayName(o)} doesn't cut into the body anywhere: nothing to fit`,
      };
    }
    // Hair, a scarf or a cape that swings (springs.js): a chain of bones
    // down a worn piece, the piece skinned to it; or its settings, or off.
    // A rigged character itself: its own cloth (a cape made with it, as one
    // model) swings from its hips.
    case 'swing': {
      const o = need(root, op.id);
      const h = swingHolder(o);
      const was = h.userData.springs ? { ...h.userData.springs } : null;
      if (was) {
        const now =
          op.on === false
            ? { ...was, off: true }
            : { ...was, ...swingSettings(op, was), off: false };
        if (op.on === true || op.on === undefined) delete now.off;
        h.userData.springs = now;
        return {
          undo: () => (h.userData.springs = was),
          redo: () => (h.userData.springs = now),
          ids: [op.id],
        };
      }
      if (op.on === false) throw fail(`${displayName(o)} doesn't swing.`);
      // What's worn swings: on a bone, or bending with the body. A
      // character's own mesh: what of it hangs clear behind its legs.
      let worn = bendsWithBody(o);
      for (let x = o.parent; x && !worn; x = x.parent) worn = !!x.isBone;
      let cloth = null;
      if (!worn) {
        let rigged = false;
        o.traverse((x) => (rigged ||= !!x.isSkinnedMesh));
        if (!rigged)
          throw fail(
            `${displayName(o)} isn't worn on the character: put it on a bone (on "head") or make it bend with the body first.`,
          );
        cloth = clothOf(root, o);
        if (!cloth)
          throw fail(
            `Nothing of ${displayName(o)} hangs clear behind its legs below the hips to swing as cloth (a cape or a long coat made with it). A piece worn on it swings once it's on a bone or bending with the body.`,
          );
      }
      let made;
      try {
        made = addSwing(root, o, swingSettings(op), cloth);
      } catch (e) {
        throw fail(e.message);
      }
      const how = `${made.chains?.length > 1 ? `${made.chains.length} chains of ${made.chain.length} bones side by side (it's wide)` : `a chain of ${made.chain.length} bones`} from ${made.anchor.name}`;
      const settings = `stiffness ${swingSettings(op).stiffness}, drag ${swingSettings(op).drag}, gravity ${swingSettings(op).gravity}`;
      return {
        undo: () => removeSwing(o, made),
        redo: () => {
          made = addSwing(root, o, swingSettings(op), cloth);
        },
        ids: [op.id],
        fact: cloth
          ? `${displayName(o)}’s own cloth swings now: ${how} (its hips) down what hangs clear behind its legs, ${cloth.count.toLocaleString('en-US')} of its points (a cape or a coat's back), played as it moves; the rest of it stays as rigged (${settings})`
          : `${displayName(o)} swings now: ${how} down it, played as the character moves (${settings})`,
      };
    }
    // A person built in code rigged (rigBuild.js): a skeleton with
    // Mixamo's names put in the part, its meshes skinned to it.
    case 'rigHumanoid': {
      const o = need(root, op.id);
      if (o.isBone)
        throw fail('Pick the part the person is built in, not a bone.');
      let rigged = false;
      o.traverse((x) => (rigged ||= !!x.isSkinnedMesh || !!x.isBone));
      if (rigged) throw fail(`${displayName(o)} has a skeleton already.`);
      o.updateMatrixWorld(true);
      const box = new Box3().setFromObject(o);
      if (box.isEmpty()) throw fail(`${displayName(o)} has nothing to rig.`);
      const got = jointsFor({ min: box.min, max: box.max }, op.joints);
      if (got.why) throw fail(`Its joints: ${got.why}.`);
      let rig = rigHumanoid(o, got.joints);
      if (!rig.made.length) {
        unrigHumanoid(rig);
        throw fail(`${displayName(o)} has no meshes to skin.`);
      }
      // A character now, not a prop set beside one: what's worn binds to it.
      const placed = o.userData.placed;
      delete o.userData.placed;
      return {
        undo: () => {
          unrigHumanoid(rig);
          if (placed !== undefined) o.userData.placed = placed;
        },
        redo: () => {
          rig = rigHumanoid(o, got.joints);
          delete o.userData.placed;
        },
        ids: [op.id],
        fact: `rigged ${displayName(o)} as a person: ${rig.made.length} ${rig.made.length === 1 ? 'mesh' : 'meshes'} skinned to a skeleton of ${rig.bones.length} bones with Mixamo's names (hips, spine, neck, head, shoulders, arms, forearms, hands, thighs, shins, feet, toes); it poses and takes motions now`,
      };
    }
    // The concept it's matched against (concept.js): a library picture,
    // kept beside the model, never in it; null takes it off.
    case 'reference': {
      const was = root.userData.fil;
      const r = op.ref;
      const now = { ...(was || {}) };
      if (r && typeof r.src === 'string' && r.src)
        now.reference = {
          src: r.src.slice(0, 300),
          name: String(r.name || 'Concept').slice(0, 120),
          ...(r.corner === false ? { corner: false } : {}),
        };
      else delete now.reference;
      root.userData.fil = now;
      return {
        undo: () => (root.userData.fil = was),
        redo: () => (root.userData.fil = now),
        ids: [],
      };
    }
    // Faces `faces` of mesh `id` made a part of their own (Paint a part).
    case 'split': {
      const o = need(root, op.id);
      if (!o.isMesh) throw fail('Only a mesh can be split.');
      const g = o.geometry;
      const n = faceCount(g);
      const mine = new Uint8Array(n);
      for (const f of op.faces) if (f >= 0 && f < n) mine[f] = 1;
      const picked = [],
        rest = [];
      for (let f = 0; f < n; f++) (mine[f] ? picked : rest).push(f);
      if (!picked.length || !rest.length)
        throw fail('Paint some of the part, not all of it.');
      const part = sibling(o, subGeometry(g, picked));
      const left = subGeometry(g, rest);
      part.name = String(op.name || 'Painted part').slice(0, 60);
      o.parent.add(part);
      o.geometry = left;
      ensureIds(root);
      return {
        undo: () => {
          part.parent?.remove(part);
          o.geometry = g;
        },
        redo: () => {
          o.parent.add(part);
          o.geometry = left;
        },
        ids: [part.userData.fid],
      };
    }
    // Mesh `id`'s loose pieces made parts of a group in its place.
    case 'loose': {
      const o = need(root, op.id);
      if (!o.isMesh) throw fail('Only a mesh can be split into its pieces.');
      const pieces = loosePieces(o);
      if (pieces.length < 2)
        throw fail('This part is one piece: paint the part you want instead.');
      const parent = o.parent;
      const at = parent.children.indexOf(o);
      const made = pieces.map((faces, i) => {
        const m = sibling(o, subGeometry(o.geometry, faces));
        m.name = `${displayName(o)} ${i + 1}`;
        return m;
      });
      parent.remove(o);
      for (const m of made) parent.add(m);
      ensureIds(root);
      return {
        undo: () => {
          for (const m of made) parent.remove(m);
          insertAt(parent, o, at);
        },
        redo: () => {
          parent.remove(o);
          for (const m of made) parent.add(m);
        },
        ids: made.map((m) => m.userData.fid),
      };
    }
    // Arrange: parts lined up on an axis (with part `with` staying put, or
    // one part against the rest of the scene), spaced out, stood on the
    // floor (the lowest point of the rest, or 0).
    case 'align': {
      const objs = partsOf(root, op.ids);
      const ax = AXES.indexOf(op.axis);
      if (!objs.length || ax < 0) throw fail('Align parts on x, y or z.');
      const to = Object.hasOwn(ALIGN_TO, op.to) ? op.to : 'center';
      const ref = op.with ? movableOf(need(root, op.with), root) : null;
      const target = ref
        ? worldBox(ref)
        : objs.length > 1
          ? objs.reduce((b, o) => b.union(worldBox(o)), new Box3())
          : restBox(root, objs);
      if (target.isEmpty()) target.set(new Vector3(), new Vector3());
      const at = (b) =>
        to === 'min'
          ? b.min.getComponent(ax)
          : to === 'max'
            ? b.max.getComponent(ax)
            : (b.min.getComponent(ax) + b.max.getComponent(ax)) / 2;
      const want = at(target);
      const moving = objs.filter((o) => o !== ref);
      return moved(
        moving,
        () => {
          for (const o of moving) {
            const b = worldBox(o);
            if (b.isEmpty()) continue;
            shiftWorld(o, new Vector3().setComponent(ax, want - at(b)));
          }
        },
        op.ids,
      );
    }
    case 'distribute': {
      const objs = partsOf(root, op.ids);
      const ax = AXES.indexOf(op.axis);
      const gap = finite(op.gap) ? op.gap : null;
      if (ax < 0 || objs.length < (gap === null ? 3 : 2))
        throw fail(
          gap === null
            ? 'Space out three parts or more (or two, with a gap).'
            : 'Space out two parts or more.',
        );
      const lo = (b) => b.min.getComponent(ax);
      const hi = (b) => b.max.getComponent(ax);
      const list = objs
        .map((o) => ({ o, b: worldBox(o) }))
        .sort((a, b) => lo(a.b) + hi(a.b) - lo(b.b) - hi(b.b));
      // Even gaps between the first and the last, or `gap` from the first on.
      const sizes = list.reduce((n, x) => n + hi(x.b) - lo(x.b), 0);
      const even =
        gap ?? (hi(list.at(-1).b) - lo(list[0].b) - sizes) / (list.length - 1);
      return moved(
        objs,
        () => {
          let edge = hi(list[0].b);
          for (const x of list.slice(1, gap === null ? -1 : undefined)) {
            const d = edge + even - lo(x.b);
            shiftWorld(x.o, new Vector3().setComponent(ax, d));
            edge = hi(x.b) + d;
          }
        },
        op.ids,
      );
    }
    case 'floor': {
      const objs = partsOf(root, op.ids);
      if (!objs.length) throw fail('Pick the parts to put on the floor.');
      const y = finite(op.y) ? op.y : floorOf(root, op.ids);
      return moved(
        objs,
        () => {
          for (const o of objs) {
            const b = worldBox(o);
            if (!b.isEmpty()) shiftWorld(o, new Vector3(0, y - b.min.y, 0));
          }
        },
        op.ids,
      );
    }
    // A part rested on another's surface (`on`, at `at` [x, z] or its
    // middle; 'floor' the floor alone), or stood `beside` one on `side`
    // ([x, z] on the ground) with `gap` between their boxes, on what's under
    // it there: lowered until it touches (measure.js), turned as it was.
    case 'put': {
      const [o] = partsOf(root, [op.id]);
      const ref = op.on && op.on !== 'floor' ? op.on : op.beside;
      const t = ref ? movableOf(need(root, ref), root) : null;
      if (t && (t === o || inside(t, o) || inside(o, t)))
        throw fail('A part can’t be put on or beside itself or what it’s in.');
      const name = displayName(o);
      let fact = '';
      const step = moved(
        [o],
        () => {
          const b = worldBox(o);
          if (b.isEmpty()) throw fail(`${name} draws nothing to put.`);
          const c = b.getCenter(new Vector3());
          let [x, z] = [c.x, c.z];
          let tb = null;
          if (t) {
            tb = worldBox(t);
            const tc = tb.getCenter(new Vector3());
            [x, z] = [tc.x, tc.z];
            if (op.beside) {
              const [dx, dz] = (Array.isArray(op.side) ? op.side : [1, 0]).map(
                Number,
              );
              const l = Math.hypot(dx, dz) || 1;
              const [ux, uz] = [dx / l, dz / l];
              // Half of each box across the side, then the gap.
              const reach = (bb) =>
                (Math.abs(ux) * (bb.max.x - bb.min.x) +
                  Math.abs(uz) * (bb.max.z - bb.min.z)) /
                2;
              const k = reach(tb) + reach(b) + (finite(op.gap) ? op.gap : 0);
              [x, z] = [tc.x + ux * k, tc.z + uz * k];
            }
          }
          if (Array.isArray(op.at) && op.at.length === 2 && op.at.every(finite))
            [x, z] = op.at;
          // Over all else, then down onto what's under it there.
          const others = [];
          root.traverseVisible(
            (m) => m.isMesh && !inside(m, o) && others.push(m),
          );
          const rest = restBox(root, [o]);
          const floor = rest.isEmpty() ? 0 : rest.min.y;
          const over = rest.isEmpty() ? floor : rest.max.y;
          shiftWorld(o, new Vector3(x - c.x, over + 0.01 - b.min.y, z - c.z));
          // Stood beside something, it stands on what that stands on: not on
          // a third thing that happens to be in the spot (an apple beside the
          // board landed on the lemon there, then floated when the lemon was
          // moved aside in the same reply). The check says if they run into
          // each other.
          const ground =
            op.beside && tb
              ? others.filter((m) => worldBox(m).max.y <= tb.min.y + 0.005)
              : others;
          const under =
            op.on === 'floor'
              ? new Float32Array(0)
              : worldTriangles(ground, { most: 1.5e6 });
          const drop = dropOnto(worldTriangles(o), under, { floor }) ?? 0;
          shiftWorld(o, new Vector3(0, -drop, 0));
          const now = worldBox(o);
          const p = [
            (now.min.x + now.max.x) / 2,
            now.min.y,
            (now.min.z + now.max.z) / 2,
          ].map(r3);
          // Whether it came to rest on the part it was put on.
          const gap =
            op.on && op.on !== 'floor'
              ? dropOnto(worldTriangles(o), worldTriangles(meshesUnder([t])), {
                  floor: -Infinity,
                })
              : 0;
          const onIt = gap !== null && Math.abs(gap) < 0.002;
          fact = `${name} (${op.id}) put ${op.on === 'floor' ? 'on the floor' : op.on ? `on ${displayName(t)}` : op.beside ? `beside ${displayName(t)}` : 'there'}: its base at [${p.join(', ')}]${onIt ? '' : `, resting on something else there, not on ${displayName(t)}`}`;
        },
        [op.id],
      );
      return { ...step, fact };
    }
    // The point a part turns and sizes about moved (pivot.js): its real
    // origin, nothing moving, what's keyed on it following.
    case 'pivot':
      return pivotStep(ctx, op, { need, fail, displayName });
    // A mesh's shape edited by hand (meshEdit.js): points moved, faces
    // extruded, inset or taken out, edges bevelled, points merged, faces
    // flipped; a shape becomes a plain mesh.
    case 'mesh':
      return editStep(ctx, op, { need, displayName });
    // Parts put in a group of their own (its origin at the middle of their
    // base), or a group's parts put back in its place.
    case 'group': {
      const objs = partsOf(root, op.ids);
      if (!objs.length) throw fail('Pick the parts to group.');
      const parents = new Set(objs.map((o) => o.parent));
      const parent = parents.size === 1 ? [...parents][0] : root;
      const at =
        parents.size === 1
          ? Math.min(...objs.map((o) => parent.children.indexOf(o)))
          : root.children.length;
      const was = objs
        .map((o) => [o, o.parent, o.parent.children.indexOf(o), ...placeOf(o)])
        .sort((a, b) => a[2] - b[2]);
      const box = objs.reduce((b, o) => b.union(worldBox(o)), new Box3());
      const g = new Group();
      // (Not plain "Group", which reads as the model's own name.)
      g.name =
        String(op.name || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60) || `Group of ${objs.length}`;
      if (
        objs.every(
          (o) =>
            o.userData.shape ||
            o.userData.scatter ||
            o.userData.placed === 'beside',
        )
      )
        g.userData.placed = 'beside';
      const make = () => {
        insertAt(parent, g, at);
        g.updateMatrixWorld(true);
        for (const o of objs) g.attach(o);
      };
      parent.add(g);
      parent.updateMatrixWorld(true);
      const base = box.isEmpty()
        ? new Vector3()
        : new Vector3(
            (box.min.x + box.max.x) / 2,
            box.min.y,
            (box.min.z + box.max.z) / 2,
          );
      g.position.copy(parent.worldToLocal(base));
      parent.remove(g);
      make();
      ensureIds(root);
      return {
        undo: () => {
          parent.remove(g);
          for (const [o, from, i, p, q, sc] of was) {
            insertAt(from, o, i);
            o.position.copy(p);
            o.quaternion.copy(q);
            o.scale.copy(sc);
          }
        },
        redo: make,
        ids: [g.userData.fid],
      };
    }
    case 'ungroup': {
      const g = need(root, op.id);
      if (g.isMesh || g.isBone || !g.children.length)
        throw fail(`${displayName(g)} isn’t a group.`);
      if (g.userData.scatter)
        throw fail(
          'A scatter is one part: change its copies with its settings.',
        );
      const parent = g.parent;
      const at = parent.children.indexOf(g);
      const kids = [...g.children];
      const local = kids.map((k) => placeOf(k));
      const apply = () => {
        parent.updateMatrixWorld(true);
        kids.forEach((k, i) => {
          parent.attach(k);
          const list = parent.children;
          list.splice(list.indexOf(k), 1);
          list.splice(at + i, 0, k);
        });
        parent.remove(g);
      };
      apply();
      return {
        undo: () => {
          for (const k of kids) parent.remove(k);
          insertAt(parent, g, at);
          kids.forEach((k, i) => {
            g.add(k);
            k.position.copy(local[i][0]);
            k.quaternion.copy(local[i][1]);
            k.scale.copy(local[i][2]);
          });
        },
        redo: apply,
        ids: kids.map((k) => k.userData.fid).filter(Boolean),
      };
    }
    // Linked copies of a part: drawing its very mesh and materials (one
    // mesh in the file, however many), each a part to move; in a row
    // (`offset` apart in the world) or around a middle (`ring`: its
    // `center`, `face` turning each to face it the same way).
    case 'copies': {
      const o = movableOf(need(root, op.id), root);
      const n = Math.round(Number(op.count));
      if (!(n >= 1 && n <= COPIES_MOST))
        throw fail(`Make 1 to ${COPIES_MOST} copies.`);
      if (o.userData.scatter)
        throw fail('A scatter has its own count: change it in its settings.');
      const parent = o.parent;
      const label =
        o.name && !BLAND.test(o.name.trim()) ? o.name.trim() : displayName(o);
      o.updateWorldMatrix(true, true);
      const W = o.matrixWorld.clone();
      const ring = op.ring && typeof op.ring === 'object' ? op.ring : null;
      const own = new Vector3().setFromMatrixPosition(W);
      const mid =
        ring && vec3(ring.center)
          ? new Vector3(...ring.center)
          : (() => {
              const b = restBox(root, [o]);
              return b.isEmpty() ? new Vector3() : b.getCenter(new Vector3());
            })();
      let rigged = false;
      o.traverse((x) => (rigged ||= !!x.isSkinnedMesh));
      const made = [];
      for (let k = 1; k <= n; k++) {
        const c = rigged ? cloneDeep(o) : o.clone(true);
        c.traverse((x) => x.userData && delete x.userData.fid);
        c.name = `${label} ${k + 1}`.slice(0, 60);
        parent.add(c);
        let m;
        if (ring) {
          const turn = new Matrix4().makeRotationY((k * 2 * Math.PI) / (n + 1));
          const about = new Matrix4()
            .makeTranslation(mid.x, 0, mid.z)
            .multiply(turn)
            .multiply(new Matrix4().makeTranslation(-mid.x, 0, -mid.z));
          if (ring.face === false) {
            const to = own.clone().applyMatrix4(about);
            m = new Matrix4()
              .makeTranslation(to.x - own.x, to.y - own.y, to.z - own.z)
              .multiply(W);
          } else m = about.multiply(W);
        } else {
          const d = vec3(op.offset)
            ? new Vector3(...op.offset)
            : new Vector3(worldBox(o).getSize(new Vector3()).x * 1.2, 0, 0);
          m = new Matrix4()
            .makeTranslation(d.x * k, d.y * k, d.z * k)
            .multiply(W);
        }
        putWorld(c, m);
        made.push(c);
      }
      ensureIds(root);
      return {
        undo: () => made.forEach((c) => c.parent?.remove(c)),
        redo: () => made.forEach((c) => parent.add(c)),
        ids: made.map((c) => c.userData.fid),
      };
    }
    // A scatter: copies of a part (taken into it), of a model loaded
    // beforehand (`key`) or of a shape, over the floor or a part, as one
    // part whose settings (arrange.js) are kept in its extras; each mesh
    // an InstancedMesh (EXT_mesh_gpu_instancing in the GLB).
    case 'scatter': {
      const set = normalScatter(op);
      let src = null;
      let template;
      let label;
      if (op.source) {
        src = movableOf(need(root, op.source), root);
        if (src.userData.scatter)
          throw fail(
            'That’s a scatter already: change its count in its settings.',
          );
        label =
          src.name && !BLAND.test(src.name.trim())
            ? src.name.trim()
            : displayName(src);
        template = templateOf(src, { height: op.height });
      } else if (op.key) {
        const model = ctx.models?.get(op.key);
        if (!model) throw fail('That model isn’t loaded.');
        label = String(op.label || model.name || 'Model').slice(0, 60);
        template = templateOf(model, { height: op.height });
      } else {
        const shape = SHAPES[op.shape];
        if (!shape)
          throw fail(
            `Scatter a part, a model or a shape (${Object.keys(SHAPES).join(', ')}).`,
          );
        const size = vec3(op.size)
          ? op.size.map((v) => Math.min(1000, Math.max(0.001, Math.abs(v))))
          : [];
        const mat = new MeshStandardMaterial({
          color: COLOR.test(op.color || '') ? op.color : '#d9d9de',
          metalness: 0,
          roughness: 0.6,
        });
        writeMat(mat, materialValues(op));
        label = shape.label;
        template = templateOf(new Mesh(shape.make(size), mat), {
          height: op.height,
        });
      }
      const g = new Group();
      g.name =
        String(op.name || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60) || `${label} scatter`.slice(0, 60);
      g.userData.scatter = { ...set, of: label };
      g.userData.placed = 'beside';
      const from = src?.parent;
      const at = from ? from.children.indexOf(src) : 0;
      // The scatter keeps the id of the part it was made from.
      if (src) {
        g.userData.fid = src.userData.fid;
        from.remove(src);
      }
      root.add(g);
      let count;
      try {
        count = scatterInto(root, g, template, set);
      } catch (e) {
        root.remove(g);
        if (src) insertAt(from, src, at);
        throw e;
      }
      const made = {
        undo: () => {
          root.remove(g);
          if (src) insertAt(from, src, at);
        },
        redo: () => {
          if (src) from.remove(src);
          root.add(g);
        },
        ids: [g.userData.fid],
        fact: `scattered ${count} of ${label}${set.on === 'floor' ? ' over the floor' : ` over ${displayName(byId(root, set.on))}`}`,
      };
      if (!op.drop) return made;
      // Dropped as they're made: each lifted up to its own height, then let
      // fall onto what they're over and each other.
      const rnd = random(set.seed + 1);
      const m = new Matrix4();
      const tall = Math.max(
        ...template.map((t) => t.geometry.boundingBox.max.y),
      );
      for (let i = 0; i < count; i++)
        for (const im of g.children) {
          im.getMatrixAt(i, m);
          const lift = tall * set.scale[1] * (0.3 + rnd());
          im.setMatrixAt(
            i,
            m.premultiply(new Matrix4().makeTranslation(0, lift, 0)),
          );
        }
      for (const im of g.children) im.instanceMatrix.needsUpdate = true;
      const fell = dropOp(root, { ids: [g.userData.fid] });
      return {
        undo: () => {
          fell.undo();
          made.undo();
        },
        redo: () => {
          made.redo();
          fell.redo();
        },
        ids: made.ids,
        fact: `${made.fact}, and ${fell.fact}`,
        frames: fell.frames,
        replay: fell.replay,
      };
    }
    case 'scatterSet': {
      const g = need(root, op.id);
      if (!g.userData.scatter) throw fail(`${displayName(g)} isn’t a scatter.`);
      const was = g.userData.scatter;
      const kids = [...g.children];
      const ims = kids.filter((k) => k.isInstancedMesh);
      const template = ims.map((k) => ({
        geometry: k.geometry,
        material: k.material,
        name: k.name,
      }));
      const { of, dropped, ...set } = { ...was, ...(op.set || {}) };
      const now = { ...normalScatter(set), of: was.of };
      for (const k of kids) g.remove(k);
      g.userData.scatter = now;
      try {
        scatterInto(
          root,
          g,
          template,
          now,
          ims.map((k) => k.userData.fid),
        );
      } catch (e) {
        for (const k of [...g.children]) g.remove(k);
        for (const k of kids) g.add(k);
        g.userData.scatter = was;
        throw e;
      }
      const made = [...g.children];
      const put = (out, keep, s) => {
        for (const k of out) g.remove(k);
        for (const k of keep) g.add(k);
        g.userData.scatter = s;
      };
      return {
        undo: () => put(made, kids, was),
        redo: () => put(kids, made, now),
        ids: [op.id],
      };
    }
    // Drop: parts (or a scatter's copies) let fall onto the floor and each
    // other till they rest (physics.js), as one step; `replay` shows it
    // falling, from where they were to where they rest.
    case 'settle':
      return dropOp(root, op);
  }
  throw fail(`Unknown change ${op?.t}.`);
}

/** A mesh's triangles in its own space (9 numbers each). */
function localTriangles(g) {
  const pos = g.attributes.position;
  const idx = g.index;
  const n = idx ? idx.count : pos.count;
  const out = new Float32Array(n * 3);
  for (let f = 0; f < n; f++) {
    const i = idx ? idx.getX(f) : f;
    out[f * 3] = pos.getX(i);
    out[f * 3 + 1] = pos.getY(i);
    out[f * 3 + 2] = pos.getZ(i);
  }
  return out;
}
const moveTris = (tris, m) => {
  const out = new Float32Array(tris.length);
  const v = new Vector3();
  for (let i = 0; i < tris.length; i += 3) {
    v.set(tris[i], tris[i + 1], tris[i + 2]).applyMatrix4(m);
    out[i] = v.x;
    out[i + 1] = v.y;
    out[i + 2] = v.z;
  }
  return out;
};
/** A move settle found (from, to, q) as a world matrix, lowered by `dy`. */
const moveMatrix = ({ from, to, q }, dy = 0) =>
  new Matrix4()
    .makeTranslation(to[0], to[1] - dy, to[2])
    .multiply(new Matrix4().makeRotationFromQuaternion(new Quaternion(...q)))
    .multiply(new Matrix4().makeTranslation(-from[0], -from[1], -from[2]));

/** Drop (op settle): parts `op.ids`, or a scatter's copies, each a body
    let fall in physics.js onto the floor (floorOf), what stays drawn and
    each other, until they rest (`op.seconds` at most); then lowered onto
    what's under them. One step to undo, with `replay(frame)` for the
    editor to show the fall (`frames` of it, thirty a second). */
function dropOp(root, op) {
  const objs = partsOf(root, op.ids);
  if (!objs.length) throw fail('Pick what to drop.');
  root.updateMatrixWorld(true);
  const bodies = [];
  const scatters = [];
  for (const o of objs) {
    if (o.userData.scatter) {
      const ims = o.children.filter((k) => k.isInstancedMesh);
      if (!ims.length || !ims[0].count) continue;
      scatters.push({
        g: o,
        ims,
        was: o.userData.scatter,
        before: ims.map((im) => im.instanceMatrix.array.slice()),
      });
      const tmpl = ims.map((im) => localTriangles(im.geometry));
      const size = tmpl.reduce((n, t) => n + t.length, 0);
      const m = new Matrix4();
      for (let i = 0; i < ims[0].count; i++) {
        ims[0].getMatrixAt(i, m);
        const world = m.clone().premultiply(ims[0].matrixWorld);
        const tris = new Float32Array(size);
        let at = 0;
        for (const t of tmpl) {
          tris.set(moveTris(t, world), at);
          at += t.length;
        }
        bodies.push({ ims, i, before: world, tris });
      }
    } else
      bodies.push({
        o,
        before: o.matrixWorld.clone(),
        tris: worldTriangles(o),
      });
  }
  if (!bodies.length) throw fail('There’s nothing there to drop.');
  if (bodies.length > DROP_MOST)
    throw fail(
      `Drop up to ${DROP_MOST} things at once (each copy in a scatter is one).`,
    );
  // Particles as fine as the smallest thing dropped needs.
  const span = (t) => {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < t.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], t[i]);
      hi[i % 3] = Math.max(hi[i % 3], t[i]);
    }
    return { lo, hi, size: [0, 1, 2].map((k) => Math.max(0, hi[k] - lo[k])) };
  };
  const spans = bodies.map((b) => span(b.tris));
  let h = Infinity;
  for (const { size } of spans) {
    const small = Math.min(...size);
    const big = Math.max(...size, 1e-4);
    h = Math.min(h, Math.min(Math.max(small / 2.5, big / 12), big / 4));
  }
  const shells = bodies.map((b) => shellOf(b.tris, h, 300));
  const r = h * 0.55;
  // What stays: the rest of what draws, near enough to be landed on.
  const lo = [0, 1, 2].map((k) => Math.min(...spans.map((s) => s.lo[k])));
  const hi = [0, 1, 2].map((k) => Math.max(...spans.map((s) => s.hi[k])));
  const reach = Math.max(hi[0] - lo[0], hi[2] - lo[2], r * 8);
  const near = new Box3(
    new Vector3(lo[0] - reach, -Infinity, lo[2] - reach),
    new Vector3(hi[0] + reach, hi[1] + r * 4, hi[2] + reach),
  );
  const stay = [];
  root.traverseVisible((m) => {
    if (
      m.isMesh &&
      !objs.some((o) => inside(m, o)) &&
      worldBox(m).intersectsBox(near)
    )
      stay.push(m);
  });
  const statics = worldTriangles(stay);
  const floor = floorOf(root, op.ids);
  // A scene in centimetres falls in centimetres.
  const scale = worldBox(root).getSize(new Vector3()).y > 40 ? 100 : 1;
  const out = settle({
    bodies: shells,
    statics,
    floor,
    scale,
    r,
    seconds: finite(op.seconds) ? op.seconds : 6,
    record: true,
  });
  const drops = lowerOnto({
    bodies: bodies.map((b, i) => moveTris(b.tris, moveMatrix(out.moves[i]))),
    statics,
    floor,
    reach: r * 3,
  });
  const place = (mats) => {
    bodies.forEach((b, i) => {
      if (b.o) putWorld(b.o, mats[i]);
      else {
        const local = mats[i]
          .clone()
          .premultiply(new Matrix4().copy(b.ims[0].matrixWorld).invert());
        for (const im of b.ims) im.setMatrixAt(b.i, local);
      }
    });
    for (const s of scatters)
      for (const im of s.ims) {
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingBox();
        im.computeBoundingSphere();
      }
  };
  const loose = objs.filter((o) => !o.userData.scatter);
  const before = loose.map((o) => [o, ...placeOf(o)]);
  place(
    bodies.map((b, i) => moveMatrix(out.moves[i], drops[i]).multiply(b.before)),
  );
  const after = loose.map((o) => [o, ...placeOf(o)]);
  const afterMats = scatters.map((s) =>
    s.ims.map((im) => im.instanceMatrix.array.slice()),
  );
  const put = (list, mats, done) => {
    list.forEach(
      ([o, p, q, sc]) => (
        o.position.copy(p),
        o.quaternion.copy(q),
        o.scale.copy(sc)
      ),
    );
    scatters.forEach((s, k) => {
      s.ims.forEach((im, j) => {
        im.instanceMatrix.array.set(mats ? mats[k][j] : s.before[j]);
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingBox();
        im.computeBoundingSphere();
      });
      s.g.userData.scatter = done ? { ...s.was, dropped: true } : s.was;
    });
  };
  put(after, afterMats, true);
  const what =
    bodies.length === 1
      ? displayName(objs[0])
      : scatters.length && objs.length === 1
        ? `the ${bodies.length} copies of ${displayName(objs[0])}`
        : `${bodies.length} parts`;
  return {
    undo: () => put(before, null, false),
    redo: () => put(after, afterMats, true),
    ids: op.ids,
    fact: out.rested
      ? `dropped ${what}: at rest after ${out.seconds} s`
      : `dropped ${what}: still moving after ${out.seconds} s, kept as they were then`,
    frames: out.frames.length,
    // The fall: frame `k` of it, from where they were.
    replay: (k) => {
      const f = out.frames[Math.max(0, Math.min(out.frames.length - 1, k))];
      place(
        bodies.map((b, i) =>
          moveMatrix({
            from: out.moves[i].from,
            to: f[i][0],
            q: f[i][1],
          }).multiply(b.before),
        ),
      );
    },
  };
}

/** Applies `ops` as one step: all of them, or none (a failing op undoes
    those before it). Returns { undo, redo, ids, skipped }; an op the scene
    can't take (a part that isn't there) is skipped, with why, rather than
    failing the rest. */
export function applyOps(ctx, ops) {
  const idFrom = idMark();
  const done = [];
  const skipped = [];
  for (const op of ops) {
    try {
      done.push(applyOp(ctx, op));
    } catch (e) {
      if (!e.op) {
        for (const d of done.reverse()) d.undo();
        throw e;
      }
      skipped.push({ op, why: e.message });
    }
  }
  return {
    undo: () => [...done].reverse().forEach((d) => d.undo()),
    redo: () => done.forEach((d) => d.redo()),
    // What was asked, to make it again on a newer version of the file
    // (ModelEditor.jsx bringIn), its new ids from where they started.
    ops,
    idFrom,
    ids: done.flatMap((d) => d.ids),
    count: done.length,
    // Bones turned: the viewport keeps the pose as the one to come back to.
    pose: done.some((d) => d.pose),
    // What clip tools measured (a walk's travel taken out).
    facts: done.map((d) => d.fact).filter(Boolean),
    // The cameras added or changed, by id.
    cameras: done.map((d) => d.camera).filter(Boolean),
    // The scene timeline changed, and a timeline added (its id).
    timeline: done.some((d) => d.timeline),
    newTimeline:
      done
        .map((d) => d.newTimeline)
        .filter(Boolean)
        .at(-1) || null,
    // Drops to show falling (replay a frame, then rest where they landed).
    replays: done
      .filter((d) => d.replay)
      .map((d) => ({ replay: d.replay, frames: d.frames, rest: d.redo })),
    // What the Edit tool has picked after a shape edited by hand.
    meshPick:
      done
        .map((d) => d.meshPick)
        .filter(Boolean)
        .at(-1) || null,
    skipped,
  };
}
