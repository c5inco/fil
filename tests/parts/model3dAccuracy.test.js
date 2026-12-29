import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Bone,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Scene,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  Texture,
  Uint16BufferAttribute,
} from 'three';
import { dropOnto, relations } from '../../src/backend/model3d/measure.js';
import {
  applyOp,
  bodyPartsOf,
  changeFacts,
  displayName,
  ensureIds,
  fitCamera,
  layerRows,
  objectsBrief,
  setTitle,
  summarize,
  worldBox,
  worldTriangles,
} from '../../src/backend/model3d/scene.js';
import { verticalAngle } from '../../src/backend/model3d/shots.js';
import { cleanAgentOps, sideDir } from '../../server/model3d.js';
import {
  facingWords,
  model3dEditorText,
  model3dOfReply,
  model3dRules,
} from '../../server/model3dChat.js';

const posted = [];
let worker = null;
let loaded;
const ready = new Promise((ok) => (loaded = ok));
globalThis.self = globalThis;
globalThis.postMessage = (m) => (
  posted.push(m),
  worker?.onmessage?.({ data: m })
);
globalThis.Worker = class {
  constructor() {
    worker = this;
  }
  postMessage(m, transfer) {
    const data = structuredClone(m, { transfer });
    ready.then(() => self.onmessage({ data }));
  }
  terminate() {}
};
const { compileCode } = await import('../../src/backend/model3d/proc.js');
const first = compileCode(
  { do: 'build', code: 'return box(1, 1, 1);' },
  { root: new Scene(), anims: { current: [] }, key: 'first' },
);
await import('../../src/backend/model3d/procWorker.js');
loaded();
await first;
const run = (task, input) => {
  posted.length = 0;
  self.onmessage({ data: { id: 1, task, input } });
  return posted[0];
};

const near = (a, b, e = 0.002) => Math.abs(a - b) <= e;
const triangles = (geo, m = new Matrix4()) =>
  Float32Array.from(
    geo.toNonIndexed().applyMatrix4(m).attributes.position.array,
  );
const boxAt = (w, h, d, x, y, z) =>
  triangles(new BoxGeometry(w, h, d), new Matrix4().makeTranslation(x, y, z));

test('world triangles keep plain, instanced and morphed corners in drawing order', () => {
  const root = new Group();
  root.position.set(3, -2, 5);
  root.rotation.set(0.4, -0.7, 0.1);
  const box = new BoxGeometry(1, 2, 3);
  const plain = new Mesh(box.toNonIndexed());
  plain.scale.set(-2, 0.5, 3);
  plain.rotation.y = 0.3;
  const copies = new InstancedMesh(plain.geometry, plain.material, 2);
  const shift = new Matrix4().makeTranslation(7, 1, -4);
  copies.setMatrixAt(1, shift);
  const g = plain.geometry.clone();
  g.morphAttributes.position = [
    plain.geometry.clone().translate(0, 4, 0).attributes.position,
  ];
  const posed = new Mesh(g);
  posed.morphTargetInfluences[0] = 0.25;
  root.add(copies, plain, posed);
  root.updateMatrixWorld(true);
  const expected = Float32Array.from([
    ...triangles(box, root.matrixWorld),
    ...triangles(box, root.matrixWorld.clone().multiply(shift)),
    ...triangles(box, plain.matrixWorld),
    ...triangles(box.clone().translate(0, 1, 0), posed.matrixWorld),
  ]);
  assert.deepEqual(worldTriangles(root), expected);
  assert.deepEqual(
    worldTriangles(root, { most: 36 }),
    expected.slice(0, 36 * 9),
  );
});

test('measured on their surfaces: resting, floating, sunk, running into, over nothing', () => {
  const board = boxAt(0.4, 0.04, 0.24, 0, 0.02, 0);
  const lemon = (y, x = 0) =>
    triangles(
      new SphereGeometry(0.04, 24, 16),
      new Matrix4().makeTranslation(x, y + 0.04, 0),
    );
  const at = (y, x) =>
    relations(
      [
        { id: 'b', tris: board },
        { id: 'l', tris: lemon(y, x) },
      ],
      { floor: 0 },
    ).l;
  assert.deepEqual(at(0.04), { on: 'b', gap: 0, into: [] });
  assert.ok(at(0.07).on === 'b' && near(at(0.07).gap, 0.03));
  assert.ok(at(0.025).on === 'b' && near(at(0.025).gap, -0.015));
  assert.deepEqual(at(0, 0.5), { on: 'floor', gap: 0, into: [] });
  assert.ok(near(at(0.3, 0.5).gap, 0.3));
  const vase = boxAt(0.1, 0.3, 0.1, 0.22, 0.15, 0);
  assert.deepEqual(
    relations(
      [
        { id: 'b', tris: board },
        { id: 'v', tris: vase },
      ],
      { floor: 0 },
    ).v,
    { on: 'floor', gap: 0, into: ['b'] },
  );
  assert.ok(near(dropOnto(lemon(0.1), board, { floor: 0 }), 0.06));
  assert.ok(near(dropOnto(lemon(0.025), board, { floor: 0 }), -0.015));
  assert.equal(dropOnto(lemon(0.1, 1), board), null);
});

function counter() {
  const root = new Scene();
  const board = new Mesh(
    new BoxGeometry(0.4, 0.04, 0.24),
    new MeshStandardMaterial(),
  );
  board.position.set(0, 0.02, 0);
  board.name = 'Board';
  const lemon = new Mesh(
    new SphereGeometry(0.04, 24, 16),
    new MeshStandardMaterial(),
  );
  lemon.position.set(0.5, 0.04, 0.1);
  lemon.name = 'Lemon';
  lemon.userData.placed = 'beside';
  root.add(board, lemon);
  ensureIds(root);
  root.updateMatrixWorld(true);
  return { root, board, lemon, ids: [board.userData.fid, lemon.userData.fid] };
}

test('put on another, it rests on its surface; beside it, on a side with a gap; each one step to undo', () => {
  const { root, lemon, ids } = counter();
  const [b, l] = ids;
  const was = lemon.position.clone();
  const on = applyOp({ root }, { t: 'put', id: l, on: b });
  let box = worldBox(lemon);
  assert.ok(near(box.min.y, 0.04), `rests on the board: ${box.min.y}`);
  assert.ok(
    near((box.min.x + box.max.x) / 2, 0) &&
      near((box.min.z + box.max.z) / 2, 0),
  );
  assert.match(
    on.fact,
    /Lemon \(p\d+\) put on Board: its base at \[0, 0\.04, 0\]/,
  );
  on.undo();
  assert.ok(lemon.position.equals(was));
  on.redo();
  applyOp({ root }, { t: 'put', id: l, on: b, at: [0.1, 0.05] });
  box = worldBox(lemon);
  assert.ok(
    near((box.min.x + box.max.x) / 2, 0.1) &&
      near((box.min.z + box.max.z) / 2, 0.05) &&
      near(box.min.y, 0.04),
  );
  assert.match(
    applyOp({ root }, { t: 'put', id: l, on: b, at: [0.6, 0] }).fact,
    /resting on something else there, not on Board/,
  );
  applyOp({ root }, { t: 'put', id: l, beside: b, side: [1, 0], gap: 0.05 });
  box = worldBox(lemon);
  assert.ok(
    near(box.min.x, 0.25) &&
      near(box.min.y, 0) &&
      near((box.min.z + box.max.z) / 2, 0),
  );
  assert.throws(() => applyOp({ root }, { t: 'put', id: l, on: l }), /itself/);
});

test('beside something, it stands on what that stands on, not on a third thing in the spot', () => {
  const { root, lemon, ids } = counter();
  const [b, l] = ids;
  const apple = new Mesh(
    new BoxGeometry(0.09, 0.09, 0.09),
    new MeshStandardMaterial(),
  );
  apple.name = 'Apple';
  apple.position.set(-0.6, 0.3, 0);
  root.add(apple);
  ensureIds(root);
  const a = apple.userData.fid;
  applyOp({ root }, { t: 'put', id: l, beside: b, side: [1, 0], gap: 0.05 });
  const spot = worldBox(lemon);
  applyOp({ root }, { t: 'put', id: a, beside: b, side: [1, 0], gap: 0.05 });
  assert.ok(
    near(worldBox(apple).min.y, 0),
    `on the floor: ${worldBox(apple).min.y}`,
  );
  assert.ok(worldBox(apple).min.x < spot.max.x, 'in the same spot');
  applyOp({ root }, { t: 'put', id: l, beside: a, side: [1, 0], gap: 0.03 });
  assert.ok(
    near(worldBox(apple).min.y, 0) && near(worldBox(lemon).min.y, 0),
    'both on the floor',
  );
  const table = new Mesh(
    new BoxGeometry(2, 0.5, 2).translate(0, 0.25, 0),
    new MeshStandardMaterial(),
  );
  table.name = 'Table';
  root.add(table);
  ensureIds(root);
  applyOp({ root }, { t: 'put', id: b, on: table.userData.fid });
  const up = worldBox(root.children.find((x) => x.userData.fid === b)).min.y;
  applyOp({ root }, { t: 'put', id: a, beside: b, side: [-1, 0], gap: 0.05 });
  assert.ok(
    near(worldBox(apple).min.y, up),
    `${worldBox(apple).min.y} on the table at ${up}`,
  );
});

test('the agent reads each object and where it stands, and the check what its change did', () => {
  const { root, lemon, ids } = counter();
  const [b, l] = ids;
  assert.deepEqual(
    objectsBrief(root).map((o) => [o.id, o.on, o.gap ?? 0]),
    [
      [b, 'floor', 0],
      [l, 'floor', 0],
    ],
  );
  applyOp({ root }, { t: 'put', id: l, on: b });
  lemon.position.y += 0.03;
  lemon.updateMatrixWorld(true);
  const brief = objectsBrief(root).find((o) => o.id === l);
  assert.equal(brief.on, b);
  assert.ok(near(brief.gap, 0.03));
  assert.deepEqual(Object.keys(brief), [
    'id',
    'name',
    'bottom',
    'top',
    'on',
    'gap',
  ]);
  const [fact] = changeFacts(root, [l]);
  assert.match(
    fact,
    /^Lemon \(p\d+\) is 8 × 8 × 8 cm, its base at y 0\.07, and floats 3 cm above Board \(p\d+\)$/,
  );
  const alone = new Scene();
  alone.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
  ensureIds(alone);
  assert.deepEqual(objectsBrief(alone), []);
});

function figure() {
  const g = new BoxGeometry(0.4, 2, 0.3, 1, 8, 1).translate(0, 1, 0);
  const n = g.attributes.position.count;
  const idx = [],
    wt = [];
  for (let i = 0; i < n; i++) {
    idx.push(g.attributes.position.getY(i) > 1.2 ? 1 : 0, 0, 0, 0);
    wt.push(1, 0, 0, 0);
  }
  g.setAttribute('skinIndex', new Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new Float32BufferAttribute(wt, 4));
  const hips = new Bone();
  hips.name = 'Hips';
  const head = new Bone();
  head.name = 'Head';
  head.position.y = 1.5;
  hips.add(head);
  const mesh = new SkinnedMesh(g, new MeshStandardMaterial());
  mesh.name = 'Body';
  mesh.add(hips);
  mesh.bind(new Skeleton([hips, head]));
  const hat = new Mesh(
    new BoxGeometry(0.5, 0.3, 0.5),
    new MeshStandardMaterial(),
  );
  hat.name = 'Hat';
  hat.position.y = 0.65;
  head.add(hat);
  const root = new Scene();
  root.add(mesh);
  ensureIds(root);
  root.updateMatrixWorld(true);
  return { root, hat };
}

test('a character’s body parts as boxes, and what it wears measured beside the one it’s on', () => {
  const { root, hat } = figure();
  const body = bodyPartsOf(root);
  assert.deepEqual(Object.keys(body).sort(), ['head', 'hips']);
  assert.ok(
    near(body.head.max[1], 2) &&
      body.head.min[1] > 1.2 &&
      near(body.head.max[0], 0.2),
  );
  const [fact] = changeFacts(root, [hat.userData.fid]);
  assert.match(
    fact,
    /^Hat \(p\d+\) is 0\.5 × 0\.3 × 0\.5 \(its own units\), from y 2 to 2\.3, worn on Head; the head it's on \(as it moves with it, with its hair\) is 0\.4 × [\d.]+ × 0\.3, from y 1\.\d+ to 2: this is 1\.25× its width, [\d.]+× its height; its lowest point is 100% up the head, so it perches on top of the head: lower it by about 0\.225 so its rim sits at the brows; front to back it runs from z -0\.25 to 0\.25, the head from z -0\.15 to 0\.15$/,
  );
  hat.position.z = 2;
  root.updateMatrixWorld(true);
  assert.match(
    changeFacts(root, [hat.userData.fid])[0],
    /; it's 1\.6 clear of the head, not on it$/,
  );
});

function headOf(front, sideways = false, cheek = 0.02) {
  const pts = [];
  const idx = [];
  const wt = [];
  for (let y = 1; y <= 2.0001; y += 0.01) {
    for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
      const d =
        x === 0
          ? front(y)
          : Math.abs(x) < 0.15 && cheek > 0.02
            ? cheek
            : Math.min(front(y), 0.02);
      pts.push(...(sideways ? [d, y, x] : [x, y, d]));
      idx.push(y > 1.5 ? 1 : 0, 0, 0, 0);
      wt.push(1, 0, 0, 0);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pts, 3));
  g.setAttribute('skinIndex', new Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new Float32BufferAttribute(wt, 4));
  const bone = (name, at, parent) => {
    const b = new Bone();
    b.name = name;
    b.position.set(...at);
    parent?.add(b);
    return b;
  };
  const hips = bone('Hips', [0, 1, 0]);
  const head = bone('Head', [0, 0.6, 0], hips);
  const left = bone('LeftArm', sideways ? [0, 0.4, -0.2] : [0.2, 0.4, 0], hips);
  const right = bone(
    'RightArm',
    sideways ? [0, 0.4, 0.2] : [-0.2, 0.4, 0],
    hips,
  );
  const mesh = new SkinnedMesh(g, new MeshStandardMaterial());
  mesh.add(hips);
  mesh.bind(new Skeleton([hips, head, left, right]));
  const root = new Scene();
  root.add(mesh);
  root.updateMatrixWorld(true);
  return root;
}

test('the face is measured: the nose tip, and the eyes where its bridge dips', () => {
  const face = (y) =>
    y < 1.75
      ? 0.05 + (y - 1.5) * 0.6
      : y < 1.82
        ? 0.2 - (y - 1.75) * 1.4
        : y < 1.88
          ? 0.1 + (y - 1.82) * 0.7
          : Math.max(0, 0.142 - (y - 1.88) * 1.1);
  const { eyes, nose, mid } = bodyPartsOf(headOf(face)).head;
  assert.equal(mid, 0);
  assert.ok(
    near(nose[1], 1.75, 0.02) && near(nose[2], 0.2, 0.01) && near(nose[0], 0),
    nose.join(),
  );
  assert.ok(near(eyes, 1.83, 0.02), `eyes at ${eyes}`);
  const side = bodyPartsOf(headOf(face, true)).head;
  assert.ok(
    near(side.nose[0], 0.2, 0.01) && near(side.nose[1], 1.75, 0.02),
    side.nose.join(),
  );
  assert.ok(near(side.eyes, 1.83, 0.02), `eyes at ${side.eyes}`);
  const fringe = (y) => (y > 1.86 && y < 1.95 ? 0.25 : face(y));
  const f = bodyPartsOf(headOf(fringe)).head;
  assert.ok(near(f.nose[1], 1.75, 0.02), f.nose.join());
  const flat = bodyPartsOf(headOf(() => 0.1)).head;
  assert.equal(flat.eyes, undefined);
  assert.equal(flat.nose, undefined);
  const marks = bodyPartsOf(headOf(face, false, 0.16)).head;
  assert.ok(marks.chin < marks.eyes && marks.chin > 1, `chin at ${marks.chin}`);
  assert.ok(
    near(marks.faceWide, 0.2, 0.01) && marks.max[0] - marks.min[0] > 0.39,
    `face ${marks.faceWide}`,
  );
});

test('a close-up frames the face, not the head with its hair down to the shoulders, and front is the way it faces', () => {
  const face = (y) =>
    y < 1.75
      ? 0.05 + (y - 1.5) * 0.6
      : y < 1.82
        ? 0.2 - (y - 1.75) * 1.4
        : y < 1.88
          ? 0.1 + (y - 1.82) * 0.7
          : Math.max(0, 0.142 - (y - 1.88) * 1.1);
  const shows = (root, fit) => {
    const c = fitCamera(root, { fit, lens: 85, frame: '4:5' });
    return (
      2 *
      Math.hypot(...c.position.map((v, i) => v - c.target[i])) *
      Math.tan((verticalAngle(85, 4 / 5) * Math.PI) / 360)
    );
  };
  const root = headOf(face);
  assert.ok(
    shows(root, 'face') < shows(root, 'head') * 0.75,
    `${shows(root, 'face')} against ${shows(root, 'head')}`,
  );
  const front = fitCamera(root, { fit: 'face', from: 'front' });
  assert.ok(
    front.position[2] > front.target[2] &&
      near(front.position[0], front.target[0], 0.01),
  );
  const side = headOf(face, true);
  assert.equal(bodyPartsOf(side).head.faces, '+x');
  const seen = fitCamera(side, { fit: 'face', from: 'front' });
  assert.ok(
    seen.position[0] > seen.target[0] + 0.1 &&
      near(seen.position[2], seen.target[2], 0.01),
    seen.position.join(),
  );
  const left = fitCamera(side, { fit: 'head', from: 'left' });
  assert.ok(left.position[2] < left.target[2] - 0.1, left.position.join());
  const given = fitCamera(side, { fit: 'head', from: [0, 0, 1] });
  assert.ok(given.position[2] > given.target[2] + 0.1);
  const flat = headOf(() => 0.1);
  assert.ok(near(shows(flat, 'face'), shows(flat, 'head'), 1e-6));
});

test('what’s held says the way it lies against the forearm and where the hand is along it', () => {
  const g = new BoxGeometry(0.1, 1, 0.1, 1, 8, 1).translate(-0.3, 0.5, 0);
  const n = g.attributes.position.count;
  const idx = [],
    wt = [];
  for (let i = 0; i < n; i++) {
    idx.push(g.attributes.position.getY(i) < 0.3 ? 2 : 1, 0, 0, 0);
    wt.push(1, 0, 0, 0);
  }
  g.setAttribute('skinIndex', new Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new Float32BufferAttribute(wt, 4));
  const bone = (name, at, parent) => {
    const b = new Bone();
    b.name = name;
    b.position.set(...at);
    parent?.add(b);
    return b;
  };
  const hips = bone('Hips', [0, 1, 0]);
  const fore = bone('RightForeArm', [-0.3, -0.2, 0], hips);
  const hand = bone('RightHand', [0, -0.5, 0], fore);
  const mesh = new SkinnedMesh(g, new MeshStandardMaterial());
  mesh.add(hips);
  mesh.bind(new Skeleton([hips, fore, hand]));
  const root = new Scene();
  root.add(mesh);
  ensureIds(root);
  root.updateMatrixWorld(true);
  const sword = new Mesh(
    new BoxGeometry(0.02, 1, 0.02).translate(0, 0.5, 0),
    new MeshStandardMaterial(),
  );
  sword.name = 'Sword';
  sword.position.set(0, -0.15, 0);
  hand.add(sword);
  ensureIds(root);
  root.updateMatrixWorld(true);
  const stood = changeFacts(root, [sword.userData.fid])[0];
  assert.match(
    stood,
    /its far end points up from the hand \(\[0, 1, 0\]\), 90° above level and 0° off the forearm's line \(which hangs 90°\), the hand \d+% of the way along it: that's along the forearm, which reads as wrong\. A held blade leaves the fist across the forearm/,
  );
  assert.match(stood, /never the wrist/);
  sword.rotation.x = Math.PI / 2;
  root.updateMatrixWorld(true);
  const across = changeFacts(root, [sword.userData.fid])[0];
  assert.match(
    across,
    /its far end points forward from the hand \(\[0, 0, 1\]\), 0° above level and 90° off the forearm's line \(which hangs 90°\), the hand \d+% of the way along it$/,
  );
  sword.rotation.x = Math.PI / 2 - (70 * Math.PI) / 180;
  root.updateMatrixWorld(true);
  assert.match(
    changeFacts(root, [sword.userData.fid])[0],
    /70° above level and 20° off the forearm's line.*that's along the forearm/,
  );
  sword.rotation.x = Math.PI / 2 - (50 * Math.PI) / 180;
  root.updateMatrixWorld(true);
  assert.match(
    changeFacts(root, [sword.userData.fid])[0],
    /50° above level and 40° off the forearm's line.*that's along the forearm/,
  );
  sword.rotation.x = Math.PI / 2 + (15 * Math.PI) / 180;
  root.updateMatrixWorld(true);
  assert.doesNotMatch(
    changeFacts(root, [sword.userData.fid])[0],
    /reads as wrong|go through it/,
  );
  sword.removeFromParent();
  const rod = new Mesh(
    new CylinderGeometry(0.01, 0.01, 0.4, 12, 8)
      .rotateZ(Math.PI / 2)
      .translate(0.1, 0, 0),
    new MeshStandardMaterial(),
  );
  rod.name = 'Rod';
  rod.position.set(0, -0.15, 0.062);
  hand.add(rod);
  ensureIds(root);
  root.updateMatrixWorld(true);
  const open = changeFacts(root, [rod.userData.fid])[0];
  assert.match(
    open,
    /; \d+% of its grip under the hand shows from the front and three-quarters, so the hand reads as open on it.*curl\('rightHand'\) last of all/,
  );
  assert.doesNotMatch(open, /its guard/);
  const guard = new Mesh(
    new BoxGeometry(0.008, 0.06, 0.02, 1, 4, 1),
    new MeshStandardMaterial(),
  );
  guard.position.set(0.06, 0, 0);
  rod.add(guard);
  root.updateMatrixWorld(true);
  assert.match(
    changeFacts(root, [rod.userData.fid])[0],
    /; its guard \(where it widens past the grip\) is [\d.]+ cm past the hand, under a finger's width \([\d.]+ cm\), so it crowds the knuckles: build the grip longer, the guard body\.rightHand\.guard or more from its middle/,
  );
  guard.position.x = 0.2;
  root.updateMatrixWorld(true);
  assert.doesNotMatch(changeFacts(root, [rod.userData.fid])[0], /its guard/);
  rod.removeFromParent();
  const club = new Mesh(
    new BoxGeometry(0.2, 1, 0.2, 2, 8, 2).translate(0, 0.5, 0),
    new MeshStandardMaterial(),
  );
  club.name = 'Club';
  club.position.set(0, -0.35, 0);
  club.rotation.x = Math.PI / 2;
  hand.add(club);
  ensureIds(root);
  root.updateMatrixWorld(true);
  assert.match(
    changeFacts(root, [club.userData.fid])[0],
    /of the hand's \d+ points by its grip are inside it, so the fingers go through it: curl\('rightHand'\)/,
  );
});

test('built to be worn with no place given, it stays where its code put it', () => {
  const { root } = figure();
  const piece = (over) => {
    const m = new Mesh(
      new BoxGeometry(0.2, 0.05, 0.05).translate(0.05, 1.8, 0.2),
      new MeshStandardMaterial(),
    );
    Object.assign(m.userData, over);
    return m;
  };
  const glasses = piece({ build: { code: 'x' } });
  applyOp(
    { root, models: new Map([['g', glasses]]) },
    { t: 'model', key: 'g', name: 'Glasses', on: 'head' },
  );
  assert.equal(glasses.parent.name, 'Head');
  root.updateMatrixWorld(true);
  const b = worldBox(glasses);
  assert.ok(
    near(b.min.x, -0.05) && near(b.min.y, 1.775) && near(b.max.z, 0.225),
    `${b.min.toArray()} ${b.max.toArray()}`,
  );
  const hat = piece({ build: { code: 'x' } });
  applyOp(
    { root, models: new Map([['h', hat]]) },
    { t: 'model', key: 'h', name: 'Hat', p: [0, 2, 0], on: 'head' },
  );
  root.updateMatrixWorld(true);
  const h = worldBox(hat);
  assert.ok(
    near(h.min.y, 2) &&
      near((h.min.x + h.max.x) / 2, 0) &&
      near((h.min.z + h.max.z) / 2, 0),
    `${h.min.toArray()} ${h.max.toArray()}`,
  );
});

test('the rules say how to wear and hold things, and that Facing needs nothing', () => {
  const rules = model3dRules();
  assert.match(
    rules,
    /Worn or held, give no at \(at \[\]\): it stays exactly where its code put it/,
  );
  assert.match(rules, /keeps its own turn and place/);
  assert.match(
    rules,
    /head\.eyes \(the eyes' height, y\), head\.chin .* head\.nose .* head\.faceWide/,
  );
  assert.match(rules, /A part named Facing only turns a model to face \+z/);
  assert.match(
    rules,
    /body\.rightHand\.grip, its radius body\.rightHand\.handle, lying along body\.rightHand\.across, never along the forearm/,
  );
  assert.match(
    rules,
    /A held blade leaves the fist across the forearm, never along its line/,
  );
  assert.match(rules, /never turn the wrist/);
  assert.match(
    rules,
    /each lens a torus centred at head\.lensAt\[0\] on its left/,
  );
  assert.match(
    rules,
    /its radius head\.lens, a quarter of the distance between the pupils' middles \(not half of it/,
  );
  assert.match(rules, /turned in only 6° \(turn\(rim, 0, ±6, 0\)\)/);
  assert.match(
    rules,
    /the bridge a tube arc from the left lens's inner edge to the right lens's, .*never a hook inside a lens/,
  );
  assert.match(
    rules,
    /And close the hand on it, in the same reply and last of all, after the build and any turn/,
  );
  assert.match(
    rules,
    /gl = Math\.max\(H \* 0\.1, 2 \* body\.rightHand\.guard\)/,
  );
  assert.match(
    rules,
    /when the hand reads as open on it .* and when its guard crowds the knuckles/,
  );
  assert.match(rules, /with no test on x or z to spare what's attached/);
});

test('brushed with a colour of its own is that metal brushed gently, as brushed steel’s 0.85 smears a curved part (C1)', () => {
  const ids = new Set(['p9']);
  const op = (o) =>
    cleanAgentOps([{ op: 'material', part: 'p9', ...o }], ids, {}).ops[0];
  assert.equal(op({ finish: 'brushed', color: '#d4af37' }).anisotropy, 0.25);
  assert.equal(
    op({ finish: 'brushed', color: '#d4af37', anisotropy: 0.6 }).anisotropy,
    0.6,
  );
  assert.equal(op({ finish: 'brushed' }).anisotropy, undefined);
  assert.equal(op({ finish: 'gold', anisotropy: 0.25 }).anisotropy, 0.25);
  assert.match(
    model3dRules(),
    /brushed is brushed steel, so brushed gold is finish gold with anisotropy 0\.25/,
  );
});

test('the rules say what the real rounds got wrong: a rim opposite them, a boot cut at the knee, a hat of cylinders, an open hand', () => {
  const rules = model3dRules();
  assert.match(
    rules,
    /one straight opposite where they look grazes nothing they can see/,
  );
  assert.match(
    rules,
    /No light in front of them, whatever the first picture looks like/,
  );
  assert.match(rules, /a background gradient with the sky's colour on top/);
  assert.match(rules, /a matte sweep .* with turn their around/);
  assert.match(rules, /runs to where its colour ends, not to a joint/);
  assert.match(rules, /c\.l < 0\.42 && \(c\.s < 0\.24 \|\| c\.l < 0\.14\)/);
  assert.match(rules, /silver hair is painted a mid grey-blue/);
  assert.match(rules, /never stacked cylinders/);
  assert.match(
    rules,
    /curl\('rightHand'\) bends that hand's fingers around body\.rightHand\.grip/,
  );
  assert.match(rules, /curl\('leftHand', \{ keep: 'index' \}\)/);
  assert.match(rules, /a diamond in section, never a slab/);
  assert.match(
    rules,
    /front is the way a character in the scene faces \(head\.faces\), not \+z/,
  );
});

test('a fill light turned to a side says it still lights from all around', () => {
  const root = new Scene();
  root.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
  ensureIds(root);
  applyOp({ root }, { t: 'look', patch: { lighting: 'studio' } });
  assert.match(
    applyOp(
      { root },
      { t: 'look', patch: { light: { id: 'l1', around: -40 } } },
    ).fact,
    /^Fill \(l1\) is a fill light: it lights from all around/,
  );
  assert.equal(
    applyOp(
      { root },
      { t: 'look', patch: { light: { id: 'l2', around: -40 } } },
    ).fact,
    undefined,
  );
  assert.equal(
    applyOp(
      { root },
      { t: 'look', patch: { light: { id: 'l1', strength: 0.3 } } },
    ).fact,
    undefined,
  );
});

test('sides as they see the scene: a light from their left, a part to their right, angles that go round', () => {
  const ids = new Set(['p1', 'p2']);
  const viewer = { around: 45, height: 10 };
  const ops = (list) => cleanAgentOps(list, ids, { viewer }).ops;
  assert.equal(
    ops([{ op: 'light', id: 'l2', from: 'left' }])[0].patch.light.around,
    -45,
  );
  assert.equal(
    ops([{ op: 'light', id: 'l2', around: 315 }])[0].patch.light.around,
    -45,
  );
  assert.equal(
    ops([{ op: 'lighting', day: { from: 'back-right', height: 8 } }])[0].patch
      .day.around,
    180,
  );
  assert.equal(
    ops([
      { op: 'key_light', clip: 'Glow', time: 1, light: 'l1', from: 'right' },
    ])[0].around,
    135,
  );
  assert.deepEqual(sideDir('right', { around: 10 }), [1, 0]);
  assert.deepEqual(sideDir('left', { around: 45 }), [-0.707, 0.707]);
  assert.deepEqual(sideDir('-z', viewer), [0, -1]);
  assert.deepEqual(
    ops([{ op: 'place', part: 'p2', beside: 'p1', side: 'behind', gap: 0.02 }]),
    [{ t: 'put', id: 'p2', beside: 'p1', side: [-0.707, -0.707], gap: 0.02 }],
  );
  assert.deepEqual(
    ops([{ op: 'place', part: 'p2', on: 'p1', at: [0.1, 0.5, 0.2] }]),
    [{ t: 'put', id: 'p2', on: 'p1', at: [0.1, 0.2] }],
  );
  assert.deepEqual(
    ops([
      { op: 'place', part: 'p2', on: 'p2' },
      { op: 'place', part: 'p9', on: 'p1' },
    ]),
    [],
  );
  assert.deepEqual(ops([{ op: 'place', part: '@Bowl', on: 'p1' }]), [
    { t: 'put', id: '@Bowl', on: 'p1' },
  ]);
  const reply = model3dOfReply(
    {
      to: 1,
      summary: 'Lit',
      commands: JSON.stringify([{ op: 'light', id: 'l1', from: 'behind' }]),
      code: [{ do: 'paint', part: '@Bowl', code: "paint(() => '#ffffff')" }],
    },
    { node: 'n', ids, viewer },
  );
  assert.equal(reply.steps[0].op.patch.light.around, -135);
  assert.equal(reply.steps[1].code.part, '@Bowl');
});

test('Claude is told where they look from, and how to place, light, paint and check by it', () => {
  const text = model3dEditorText({
    n: { name: 'Liora' },
    k: 3,
    scene: { parts: [], viewer: { around: 45, height: 12 } },
    views: 3,
    check: 1,
  });
  assert.match(
    text,
    /They look from around 45° \(the front left of the model \(its own left\)\), 12° above level\. As they see it, their right is around 135°, their left -45°/,
  );
  assert.match(text, /close up on what your change touched/);
  const rules = model3dRules(3);
  for (const s of [
    '"op":"place"',
    '"from"',
    'as they see it now',
    'objects (when the scene has several)',
    'body (a character)',
    'wand(',
    'f.bone',
    '"@" and that name',
    'height 0 at the size it was built',
    'Trust the measurements',
  ])
    assert.ok(rules.includes(s), s);
});

const strip = () => {
  const pos = [],
    uv = [];
  for (let q = 0; q < 3; q++) {
    const [x0, x1, u0, u1] = [q, q + 1, q / 3, (q + 1) / 3];
    pos.push(x0, 0, 0, x1, 0, 0, x1, 1, 0, x0, 0, 0, x1, 1, 0, x0, 1, 0);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  }
  const data = new Uint8ClampedArray([
    90, 60, 40, 255, 110, 76, 52, 255, 230, 196, 176, 255,
  ]);
  const box = { min: [0, 0, 0], max: [3, 1, 0] };
  return {
    pos: new Float32Array(pos),
    index: null,
    uv: new Float32Array(uv),
    image: { width: 3, height: 1, data },
    flipY: false,
    box,
    all: box,
    roles: new Uint8Array([5, 5, 5, 5, 3, 3]),
    roleNames: ['hips', 'spine', 'chest', 'neck', 'head'],
  };
};

test('a magic wand takes the faces of one colour across the surface, and a face says what part of the body it is', () => {
  const picked = (code) => [...run('part', { code, ...strip() }).out];
  assert.deepEqual(
    picked('const hair = wand([0.5, 0.5, 0], 0.12); return pick(hair);'),
    [1, 1, 1, 1, 0, 0],
  );
  assert.deepEqual(
    picked('return pick(wand([0.5, 0.5, 0], 0.02));'),
    [1, 1, 0, 0, 0, 0],
  );
  assert.deepEqual(
    picked('return pick(wand([[0.5, 0.5, 0], [2.5, 0.5, 0]], 0.02));'),
    [1, 1, 0, 0, 1, 1],
  );
  assert.match(
    run('part', { code: 'return pick(wand("top", 0.1));', ...strip() }).error,
    /wand takes a point/,
  );
  assert.deepEqual(
    picked("return pick((f) => f.bone === 'chest');"),
    [0, 0, 0, 0, 1, 1],
  );
});

test('lightened, a dark area keeps its shading without burning out white', () => {
  const data = new Uint8ClampedArray(16 * 16 * 4);
  for (let i = 0; i < 256; i++) {
    const l = 20 + (i % 16) * 6;
    data.set([l * 1.4, l, l * 0.7, 255], i * 4);
  }
  const quad = {
    pos: new Float32Array([
      0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0,
    ]),
    index: null,
    uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]),
    image: { width: 16, height: 16, data },
    flipY: false,
    box: { min: [0, 0, 0], max: [1, 1, 0] },
    all: { min: [0, 0, 0], max: [1, 1, 0] },
  };
  const out = run('paint', {
    code: "return paint(() => '#dcdde2');",
    ...quad,
  }).out;
  assert.deepEqual(out.region, [1 / 3, 1 / 3, 0, 2 / 3, 2 / 3, 0]);
  const light = [];
  for (let i = 0; i < 256; i++) light.push(out.image.data[i * 4 + 1]);
  assert.ok(light[0] < light[15] - 35, `${light[0]} ${light[15]}`);
  assert.ok(
    light.filter((v) => v >= 254).length <= 256 * 0.07,
    `${light.filter((v) => v >= 254).length} white`,
  );
  assert.ok(Math.min(...light) > 150, 'light all over');
});

test('the check is told how many points a shape moved (once 0 of 0: the points had gone to the worker)', async () => {
  const root = new Scene();
  const mesh = new Mesh(
    new BoxGeometry(1, 1, 1, 1, 4, 1).translate(0, 0.5, 0),
    new MeshStandardMaterial(),
  );
  root.add(mesh);
  ensureIds(root);
  const out = await compileCode(
    {
      do: 'shape',
      part: mesh.userData.fid,
      name: 'Taller',
      code: 'each((p) => { if (p.y > 0.6) p.y += 0.3; });',
    },
    { root, anims: { current: [] }, key: 'k' },
  );
  assert.match(out.facts[0], /^Taller: \d+ of \d+ points moved$/);
  const [moved, of] = out.facts[0].match(/\d+/g).map(Number);
  assert.ok(moved > 0 && moved < of, out.facts[0]);
});

test('code is given the body’s boxes; what it sculpts on a cylinder or a lathe comes back (once lost)', async () => {
  const { root } = figure();
  const out = await compileCode(
    {
      do: 'build',
      name: 'Crown',
      code: "const r = body.head.size.x / 2; const a = cylinder(r, r, 0.1, mat('#d4af37')); deform(a, (p) => { p.y *= 2; }); const b = lathe([[0.05, 0], [0.05, 0.1]], mat('#d4af37')); deform(b.geometry, (p) => { p.y += 0.3; }); b.geometry.translate(0, 0.2, 0); const rim = tube([[-0.1, 0, 0], [0, 0.05, 0], [0.1, 0, 0]], 0.01, mat('#d4af37')); const plate = extrude([[0, 0], [0.1, 0], [0, 0.1]], 0.01, mat('#d4af37')); return group(a, b, rim, plate);",
    },
    { root, anims: { current: [] }, key: 'k' },
  );
  assert.ok(out.facts[0].startsWith('Crown: built'), out.facts[0]);
  const box = worldBox(out.models[0][1]);
  assert.ok(
    near(box.max.x - box.min.x, 0.4) &&
      near(box.min.y, -0.1) &&
      near(box.max.y, 0.6),
    `${box.min.toArray()} ${box.max.toArray()}`,
  );
});

test('a paint tidied in pixels: specks left out, holes like the paint filled, an eye or skin inside it left alone', () => {
  const W = 16;
  const data = new Uint8ClampedArray(W * W * 4);
  const BROWN = [90, 60, 40, 255],
    FLECK = [125, 70, 5, 255],
    SKIN = [230, 196, 176, 255];
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const hole = x >= 3 && x < 5;
      const c =
        x < 8
          ? hole && y >= 7 && y < 9
            ? FLECK
            : hole && y >= 2 && y < 4
              ? SKIN
              : BROWN
          : x >= 12 && x < 14 && y >= 7 && y < 9
            ? BROWN
            : SKIN;
      data.set(c, (y * W + x) * 4);
    }
  const box = { min: [0, 0, 0], max: [1, 1, 0] };
  const quad = {
    pos: new Float32Array([
      0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0,
    ]),
    index: null,
    uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]),
    image: { width: W, height: W, data },
    flipY: false,
    box,
    all: box,
  };
  const paint = (tidy) =>
    run('paint', {
      code: `return paint(() => '#dcdde2', (c) => like(c, '#5a3c28', 0.1)${tidy ? `, ${tidy}` : ''});`,
      ...quad,
    }).out;
  assert.equal(paint('').painted, 124);
  assert.equal(paint('{ specks: 10 }').painted, 120);
  const filled = paint('{ holes: 10 }');
  assert.equal(filled.painted, 128);
  assert.deepEqual([filled.filled, filled.unfilled], [4, 4]);
  assert.equal(paint('{ specks: 10, holes: 10 }').painted, 124);
});

test('paint says when it landed mostly on one side of a part (one eye of two)', () => {
  const W = 8;
  const data = new Uint8ClampedArray(W * W * 4).fill(128);
  const box = { min: [-1, 0, 0], max: [1, 1, 0] };
  const pos = new Float32Array([
    -1, 0, 0, -0.1, 0, 0, -0.1, 1, 0, 0.1, 0, 0, 1, 0, 0, 1, 1, 0,
  ]);
  const uv = new Float32Array([0, 0, 0.5, 0, 0.5, 1, 0.5, 0, 1, 0, 1, 1]);
  const out = run('paint', {
    code: `return paint((f) => f.p.x > 0 ? '#22e04a' : null);`,
    pos,
    index: null,
    uv,
    image: { width: W, height: W, data },
    flipY: false,
    box,
    all: box,
  }).out;
  assert.ok(out.sides[0] > 0 && out.sides[1] === 0, String(out.sides));
});

test('a camera fitted to a part fills its lens and frame from the side asked, the head for a face', () => {
  const { root } = figure();
  const shot = (o) => fitCamera(root, { lens: 85, frame: '4:5', ...o });
  const face = shot({ fit: 'face' });
  const head = bodyPartsOf(root).head;
  assert.deepEqual(
    face.target.map((v) => Math.round(v * 100) / 100),
    [0, Math.round(((head.min[1] + head.max[1]) / 2) * 100) / 100, 0],
  );
  assert.ok(
    face.position[2] > 0 &&
      near(face.position[0], 0) &&
      near(face.position[1], face.target[1]),
  );
  const d = face.position[2] - face.target[2];
  const shows = 2 * d * Math.tan((verticalAngle(85, 4 / 5) * Math.PI) / 360);
  assert.ok(
    shows > head.max[1] - head.min[1] &&
      shows < (head.max[1] - head.min[1]) * 1.6,
    `${shows}`,
  );
  const top = shot({ fit: 'all', from: 'top', frame: '16:9' });
  assert.ok(
    top.position[1] > top.target[1] &&
      Math.hypot(
        top.position[0] - top.target[0],
        top.position[2] - top.target[2],
      ) < 0.01,
  );
  assert.ok(shot({ fit: 'all' }).position[2] > face.position[2]);
  assert.throws(() => shot({ fit: 'p99' }), /nothing called p99/);
  applyOp(
    { root },
    { t: 'camAdd', cam: { name: 'Face', fit: 'face', lens: 85, frame: '4:5' } },
  );
  assert.deepEqual(root.userData.fil.cameras[0].target, face.target);
});

test('code whose numbers come out not-a-number reaches nothing: no step, no part, a plain word, through the real path', async () => {
  const { root } = figure();
  const before = [];
  root.traverse((o) => before.push(o.uuid));
  const refused = async (cmd) => {
    await assert.rejects(
      compileCode(cmd, { root, anims: { current: [] }, key: 'nan' }),
      /its numbers came out not-a-number/,
    );
  };
  await refused({
    do: 'build',
    name: 'Round glasses',
    code: 'const z = body.head.max[9] - 0.01; return at(torus(0.02, 0.002), 0, 1, z);',
  });
  await refused({
    do: 'build',
    name: 'Hat',
    code: 'const m = box(); m.scale.y = 1 / 0; return m;',
  });
  let mesh;
  root.traverse((o) => (mesh ||= o.isMesh ? o : null));
  const was = mesh.geometry.attributes.position.array.slice();
  await refused({
    do: 'shape',
    name: 'Stretch',
    part: mesh.userData.fid,
    code: 'each((p) => { p.y = p.y / 0 - p.y / 0; });',
  });
  assert.deepEqual([...mesh.geometry.attributes.position.array], [...was]);
  const after = [];
  root.traverse((o) => after.push(o.uuid));
  assert.deepEqual(after, before);
  const out = await compileCode(
    {
      do: 'build',
      name: 'Pin',
      on: 'head',
      code: 'const n = body.head.max; return at(box(0.01, 0.01, 0.01), n[0], n[1], n[2]);',
    },
    { root, anims: { current: [] }, key: 'pin' },
  );
  assert.equal(out.ops[0].t, 'model');
});

test('something built a hair above a surface is set down on it; well above, it stays', () => {
  const { root } = counter();
  const bowl = () => {
    const m = new Mesh(
      new BoxGeometry(0.12, 0.05, 0.12),
      new MeshStandardMaterial(),
    );
    m.name = 'Bowl';
    return m;
  };
  const models = new Map([
    ['b1', bowl()],
    ['b2', bowl()],
  ]);
  const near1 = applyOp(
    { root, models },
    { t: 'model', key: 'b1', name: 'Bowl', p: [0, 0.044, 0] },
  );
  assert.ok(near(worldBox(models.get('b1')).min.y, 0.04));
  assert.match(near1.fact, /^Bowl: set down 0\.4 cm onto what's under it/);
  const high = applyOp(
    { root, models },
    { t: 'model', key: 'b2', name: 'Bowl', p: [0.1, 0.2, 0] },
  );
  assert.ok(near(worldBox(models.get('b2')).min.y, 0.2));
  assert.equal(high.fact, undefined);
});

test('a key pose of bones already in place keys them as they are (once: "changed no bones")', () => {
  const { root } = figure();
  const anims = { current: [] };
  applyOp({ root, anims }, { t: 'clipNew', name: 'Nod', seconds: 1 });
  applyOp(
    { root, anims },
    {
      t: 'keyPose',
      clip: 'Nod',
      time: 0,
      do: [{ t: 'resetBone', bone: 'head' }],
    },
  );
  assert.deepEqual(Object.keys(root.userData.fil.keys.Nod.tracks), [
    'bone:Head',
  ]);
});

test('the check names two parts of one name (a sword made again beside the first), and the face has its middle line', () => {
  const { root, hat } = figure();
  const again = new Mesh(
    new BoxGeometry(0.5, 0.3, 0.5),
    new MeshStandardMaterial(),
  );
  again.name = 'Hat';
  again.position.set(1, 0, 0);
  root.add(again);
  ensureIds(root);
  const facts = changeFacts(root, [again.userData.fid]);
  assert.ok(
    facts.some(
      (f) =>
        f.startsWith(`There are 2 parts called Hat (`) &&
        f.includes(hat.userData.fid) &&
        f.includes(again.userData.fid),
    ),
    facts.join(' | '),
  );
  root.remove(again);
  assert.ok(
    !changeFacts(root, [hat.userData.fid]).some((f) =>
      f.startsWith('There are'),
    ),
  );
  root.children[0].skeleton.bones[1].position.x = 0.05;
  root.updateMatrixWorld(true);
  assert.equal(bodyPartsOf(root).head.mid, 0.05);
});

test('recoloured as a metal, a part loses its own metal and roughness maps, and gets them back on undo', () => {
  const tex = (name) => Object.assign(new Texture(), { name });
  const mat = new MeshStandardMaterial({
    map: tex('map'),
    metalnessMap: tex('metal'),
    roughnessMap: tex('rough'),
  });
  const part = new Mesh(new BoxGeometry(1, 1, 1), mat);
  const root = new Scene();
  root.add(part);
  ensureIds(root);
  const step = applyOp(
    { root },
    { t: 'mat', id: part.userData.fid, finish: 'gold', color: '#d4a537' },
  );
  assert.equal(part.material.metalnessMap, null);
  assert.equal(part.material.roughnessMap, null);
  assert.equal(part.material.metalness, 1);
  step.undo();
  assert.equal(part.material.metalnessMap.name, 'metal');
  assert.equal(part.material.roughnessMap.name, 'rough');
  applyOp({ root }, { t: 'mat', id: part.userData.fid, color: '#336699' });
  assert.equal(part.material.metalnessMap.name, 'metal');
});

test('what is worn on a bone is a part the agent can change and Layers shows (once left out, so its moves and deletes were dropped)', () => {
  const { root, hat } = figure();
  const listed = summarize(root).parts.find((p) => p.id === hat.userData.fid);
  assert.ok(listed, 'the hat on the head bone is in the scene the agent reads');
  assert.equal(listed.worn, 'Head');
  const ids = new Set(summarize(root).parts.map((p) => p.id));
  assert.deepEqual(
    cleanAgentOps([{ op: 'delete', part: hat.userData.fid }], ids).ops,
    [{ t: 'del', id: hat.userData.fid }],
  );
  assert.ok(
    layerRows(root).some((r) => r.id === hat.userData.fid && r.name === 'Hat'),
  );
  const rig = new Scene();
  const armature = Object.assign(new Group(), { name: 'Armature' });
  rig.add(armature);
  setTitle(rig, 'Liora');
  assert.equal(displayName(armature), 'Liora');
  armature.name = 'Hips';
  assert.equal(displayName(armature), 'Hips');
});

test('the scene says which way a character faces, as measured, not always +z', () => {
  assert.equal(
    facingWords('+x'),
    'the character faces +x, measured, its left is -z',
  );
  assert.equal(
    facingWords('-z'),
    'the character faces -z, measured, its left is -x',
  );
  assert.equal(
    facingWords('+z'),
    'the character faces +z, measured, its left is +x',
  );
  assert.equal(
    facingWords([0.71, 0.71]),
    'the character faces [0.71, 0, 0.71], measured, its left is [0.71, 0, -0.71]',
  );
  for (const v of [undefined, null, 'up', ['a', 1]])
    assert.equal(facingWords(v), 'the model faces +z, its left is +x');
  const text = (faces) =>
    model3dEditorText({
      n: { name: 'Summoner' },
      k: 3,
      scene: {
        parts: [],
        viewer: null,
        ...(faces ? { body: { head: { faces } } } : {}),
      },
    });
  assert.match(text('+x'), /the character faces \+x, measured, its left is -z/);
  assert.match(text(null), /the model faces \+z, its left is \+x/);
  assert.match(model3dRules(), /head\.faces, the way it faces, measured/);
});
