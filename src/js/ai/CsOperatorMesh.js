import * as T from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";

const OPERATOR_GLB_URLS = {
  ct: new URL("../../assets/operators/ct_sas.glb", import.meta.url).href,
  t: new URL("../../assets/operators/tr_phoenix.glb", import.meta.url).href,
};

const GLB_CACHE = new Map();
const GLB_PROMISES = new Map();
let _loader = null;

function getGltfLoader() {
  if (!_loader) _loader = new GLTFLoader();
  return _loader;
}

export function loadOperatorGlb(team = "t") {
  const key = team === "ct" ? "ct" : "t";
  if (GLB_CACHE.has(key)) return Promise.resolve(GLB_CACHE.get(key));
  if (typeof document === "undefined") return Promise.resolve(null);
  if (GLB_PROMISES.has(key)) return GLB_PROMISES.get(key);
  const url = OPERATOR_GLB_URLS[key];
  const p = new Promise((resolve) => {
    getGltfLoader().load(
      url,
      (gltf) => {
        const scene = gltf.scene;
        scene.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(scene);
        const size = new T.Vector3();
        const center = new T.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const scale = size.y > 0.01 ? 1.75 / size.y : 1;
        const entry = {
          scene,
          scale,
          offsetX: -center.x * scale,
          offsetY: -box.min.y * scale,
          offsetZ: -center.z * scale,
        };
        GLB_CACHE.set(key, entry);
        resolve(entry);
      },
      undefined,
      () => resolve(null),
    );
  });
  GLB_PROMISES.set(key, p);
  return p;
}

export function preloadCsOperators() {
  if (typeof document === "undefined") return;
  loadOperatorGlb("ct");
  loadOperatorGlb("t");
}

function zoneForGlbMesh(name = "") {
  const n = name.toLowerCase();
  if (n.includes("head") || n.includes("lenses") || n.includes("balaclava")) return "head";
  if (n.includes("glove") || n.includes("arm")) return "arms";
  if (n.includes("leg")) return "legs";
  return "torso";
}

function cloneSkinnedOperator(entry) {
  const clone = entry.scene.clone(true);
  const boneByName = new Map();
  clone.traverse((obj) => {
    if (obj.name) boneByName.set(obj.name, obj);
  });
  const origSkinned = [];
  entry.scene.traverse((obj) => {
    if (obj.isSkinnedMesh) origSkinned.push(obj);
  });
  const clonedSkinned = [];
  clone.traverse((obj) => {
    if (obj.isSkinnedMesh) clonedSkinned.push(obj);
  });
  for (let i = 0; i < clonedSkinned.length; i++) {
    const cm = clonedSkinned[i];
    const om = origSkinned[i];
    if (om?.skeleton) {
      const bones = om.skeleton.bones.map((b) => boneByName.get(b.name) || b);
      const inverses = om.skeleton.boneInverses.map((inv) => inv.clone());
      cm.bind(new T.Skeleton(bones, inverses), om.bindMatrix.clone());
    }
    cm.frustumCulled = false;
  }
  clone.scale.setScalar(entry.scale);
  clone.position.set(entry.offsetX, entry.offsetY, entry.offsetZ);

  const findBone = (prefix) => {
    for (const [name, obj] of boneByName) {
      if (name.startsWith(prefix)) return obj;
    }
    return null;
  };
  const bones = {
    pelvis: findBone("pelvis_"),
    spine1: findBone("spine_1_"),
    spine2: findBone("spine_2_"),
    head: findBone("head_0_"),
    legUL: findBone("leg_upper_L_0"),
    legUR: findBone("leg_upper_R_0"),
    legLL: findBone("leg_lower_L_"),
    legLR: findBone("leg_lower_R_"),
    armUL: findBone("arm_upper_L_0"),
    armUR: findBone("arm_upper_R_0"),
    armLL: findBone("arm_lower_L_0"),
    armLR: findBone("arm_lower_R_0"),
    handL: findBone("hand_L_0"),
    handR: findBone("hand_R_0"),
  };
  const fingers = [];
  for (const [name, obj] of boneByName) {
    if (/^finger_(index|middle|ring|pinky)_[012]_(L|R)_/i.test(name) && !name.endsWith("_0")) {
      fingers.push({ obj, rest: obj.quaternion.clone(), isR: name.includes("_R_") });
    }
  }
  const restQuats = {};
  for (const [k, b] of Object.entries(bones)) {
    if (b) restQuats[k] = b.quaternion.clone();
  }
  return { clone, bones, restQuats, fingers, skinnedMeshes: clonedSkinned };
}

const GEO = {
  sphere: null,
  cylTorso: null,
  cylPelvis: null,
  cylThigh: null,
  cylShin: null,
  cylUpperArm: null,
  cylForearm: null,
  cylNeck: null,
  collarWrap: null,
  helmetDome: null,
  helmetRim: null,
  backpack: null,
  vestPlate: null,
  pouch: null,
  boot: null,
  bootToe: null,
  visor: null,
  headsetCup: null,
  kneePad: null,
  handPalm: null,
  shoulderJoint: null,
  hitHead: null,
  hitTorso: null,
  hitArm: null,
  hitLegs: null,
};

let HITBOX_MAT = null;
function getHitboxMat() {
  if (HITBOX_MAT) return HITBOX_MAT;
  HITBOX_MAT = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  return HITBOX_MAT;
}

function getGeo() {
  if (GEO.sphere) return GEO;
  GEO.sphere = new T.SphereGeometry(0.106, 18, 14);
  GEO.hitHead = new T.SphereGeometry(0.155, 10, 8);
  GEO.hitTorso = new T.BoxGeometry(0.38, 0.62, 0.26);
  GEO.hitArm = new T.BoxGeometry(0.14, 0.50, 0.14);
  GEO.hitLegs = new T.BoxGeometry(0.36, 0.80, 0.28);
  // Natural sloped shoulder torso taper without sharp pipe rim
  GEO.cylTorso = new T.CylinderGeometry(0.162, 0.140, 0.48, 14);
  GEO.cylPelvis = new T.CylinderGeometry(0.148, 0.140, 0.18, 12);
  GEO.cylThigh = new T.CylinderGeometry(0.082, 0.068, 0.40, 12);
  GEO.cylShin = new T.CylinderGeometry(0.066, 0.056, 0.39, 12);
  GEO.cylUpperArm = new T.CylinderGeometry(0.060, 0.052, 0.27, 10);
  GEO.cylForearm = new T.CylinderGeometry(0.052, 0.043, 0.25, 10);
  GEO.cylNeck = new T.CylinderGeometry(0.054, 0.064, 0.12, 10);
  GEO.collarWrap = new T.CylinderGeometry(0.088, 0.155, 0.085, 14);
  GEO.helmetDome = new T.SphereGeometry(0.122, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  GEO.helmetRim = new T.CylinderGeometry(0.124, 0.128, 0.032, 16, 1, true);
  GEO.backpack = new T.BoxGeometry(0.21, 0.29, 0.088);
  GEO.vestPlate = new T.BoxGeometry(0.31, 0.36, 0.22);
  GEO.pouch = new T.BoxGeometry(0.062, 0.102, 0.040);
  GEO.boot = new T.BoxGeometry(0.106, 0.112, 0.195);
  GEO.bootToe = new T.SphereGeometry(0.054, 10, 8);
  GEO.visor = new T.BoxGeometry(0.146, 0.034, 0.034);
  GEO.headsetCup = new T.CylinderGeometry(0.038, 0.038, 0.026, 10);
  GEO.kneePad = new T.CylinderGeometry(0.072, 0.066, 0.092, 10);
  GEO.handPalm = new T.BoxGeometry(0.054, 0.078, 0.072);
  GEO.shoulderJoint = new T.SphereGeometry(0.064, 12, 10);
  return GEO;
}

const MAT_CACHE = new Map();

function stdMat(key, color, roughness = 0.72, metalness = 0.12, extra = {}) {
  const fullKey = `${key}_${color.toString(16)}`;
  if (MAT_CACHE.has(fullKey)) return MAT_CACHE.get(fullKey);
  const m = new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  MAT_CACHE.set(fullKey, m);
  return m;
}

export function getOperatorPalette(team = "t") {
  const isCt = team === "ct";
  return {
    uniform: isCt ? 0x2c4257 : 0x7b694e,     // SAS steel-navy vs Phoenix olive-khaki
    pants: isCt ? 0x21303f : 0x474033,       // Cargo combat trousers
    vest: isCt ? 0x1b222b : 0x26231f,        // Matte plate carrier front & back
    pouch: isCt ? 0x2d3743 : 0x3f372d,       // Pouches & rear hydro pack
    helmet: isCt ? 0x344352 : 0x2b2926,      // FAST ballistic helmet / balaclava cap
    scarf: isCt ? 0x1d2630 : 0x6e3a2e,       // Tucked tactical neck wrap / subdued keffiyeh
    accent: isCt ? 0x3f556b : 0x5c5040,      // Subdued tactical straps
    visor: isCt ? 0x132638 : 0x1b1612,       // Real smoked/tinted ballistic lenses (NOT neon toy blocks)
    visorEmissive: isCt ? 0x071d33 : 0x1f1104,
    skin: 0xc89876,
    glove: 0x16181d,
    boot: 0x14171b,
    balaclava: 0x191d23,
  };
}

/**
 * Builds an articulated, realistic low-poly CS2 Tactical Operator rig.
 * Forward facing direction is +Z by default, or pass `facingNegZ: true` for bots.
 */
export function buildCsOperator({
  team = "t",
  facingNegZ = false,
  castShadow = true,
  tagActor = null,
  hitMeshesOut = null,
  perInstanceBodyMat = false,
  onGlbAttached = null,
} = {}) {
  const geo = getGeo();
  const pal = getOperatorPalette(team);
  const root = new T.Group();
  const body = new T.Group();
  if (facingNegZ) body.rotation.y = Math.PI;
  root.add(body);

  const uniformMat = perInstanceBodyMat
    ? new T.MeshStandardMaterial({ color: pal.uniform, roughness: 0.72, metalness: 0.1 })
    : stdMat("uni", pal.uniform, 0.72, 0.1);
  const pantsMat = perInstanceBodyMat
    ? new T.MeshStandardMaterial({ color: pal.pants, roughness: 0.78, metalness: 0.08 })
    : stdMat("pnt", pal.pants, 0.78, 0.08);
  const vestMat = stdMat("vst", pal.vest, 0.66, 0.16);
  const pouchMat = stdMat("pch", pal.pouch, 0.75, 0.12);
  const helmetMat = stdMat("hlm", pal.helmet, 0.54, 0.22);
  const scarfMat = stdMat("scr", pal.scarf, 0.85, 0.04);
  const accentMat = stdMat("acc", pal.accent, 0.55, 0.2);
  const visorMat = perInstanceBodyMat
    ? new T.MeshStandardMaterial({
        color: pal.visor,
        roughness: 0.12,
        metalness: 0.88,
        emissive: pal.visorEmissive,
        emissiveIntensity: 0.35,
      })
    : stdMat("vis", pal.visor, 0.12, 0.88, {
        emissive: pal.visorEmissive,
        emissiveIntensity: 0.35,
      });
  const skinMat = stdMat("skn", pal.skin, 0.68, 0.04);
  const gloveMat = stdMat("glv", pal.glove, 0.60, 0.15);
  const bootMat = stdMat("bot", pal.boot, 0.55, 0.2);
  const balaMat = stdMat("bal", pal.balaclava, 0.84, 0.05);

  const fallbackMeshes = [];
  const addPart = (parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, zone = null, shadow = false) => {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    if (sx !== 1 || sy !== 1 || sz !== 1) m.scale.set(sx, sy, sz);
    m.castShadow = castShadow && shadow;
    m.receiveShadow = false;
    fallbackMeshes.push(m);
    parent.add(m);
    return m;
  };

  // Pelvis / Hips overlapping seamlessly into torso & thighs
  const hips = new T.Group();
  hips.position.y = 0.89;
  body.add(hips);
  addPart(hips, geo.cylPelvis, pantsMat, 0, 0.01, 0, 1.06, 1.06, 0.78, "torso", false);
  // Tactical belt + holster + utility pouches visible 360 deg
  addPart(hips, geo.cylPelvis, gloveMat, 0, 0.055, 0, 1.12, 0.40, 0.82, "torso", false);
  addPart(hips, geo.pouch, pouchMat, -0.165, 0.02, -0.01, 0.88, 1.0, 1.5, "torso", false);
  addPart(hips, geo.pouch, vestMat, 0.165, -0.03, 0.01, 0.85, 1.35, 1.7, "torso", false);

  // Legs (wider cargo thighs, knee pads, combat shins, lace boots)
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(side * 0.108, -0.02, 0);
    hips.add(leg);
    addPart(leg, geo.cylThigh, pantsMat, 0, -0.21, 0, 1.12, 1.06, 1.12, "legs", true);
    addPart(leg, geo.pouch, pouchMat, side * 0.068, -0.22, 0, 0.52, 1.25, 1.75, "legs", false);
    addPart(leg, geo.kneePad, gloveMat, 0, -0.40, 0.015, 1.02, 1.0, 1.02, "legs", false);
    addPart(leg, geo.cylShin, pantsMat, 0, -0.60, -0.008, 1.04, 1.04, 1.05, "legs", false);
    addPart(leg, geo.boot, bootMat, 0, -0.78, 0.025, 1.02, 1.05, 1.04, "legs", false);
    addPart(leg, geo.bootToe, bootMat, 0, -0.795, 0.105, 0.98, 0.80, 1.12, "legs", false);
    legs.push(leg);
  }

  // Torso overlaps pelvis seamlessly + sloped trapezius shoulders (zero pipe edge)
  const torso = new T.Group();
  torso.position.y = 0.04;
  hips.add(torso);
  addPart(torso, geo.cylTorso, uniformMat, 0, 0.24, 0, 1.08, 1.0, 0.72, "torso", true);
  // Sloped upper chest / trapezius yoke capping top of torso cleanly
  addPart(torso, geo.sphere, uniformMat, 0, 0.435, 0, 1.65, 0.48, 0.96, "torso", false);
  // Plate carrier covers both front (+Z) and back (-Z)
  addPart(torso, geo.vestPlate, vestMat, 0, 0.255, 0.005, 1.04, 1.0, 1.04, "torso", true);
  // Front chest magazine pouches
  for (const px of [-0.09, 0, 0.09]) {
    addPart(torso, geo.pouch, pouchMat, px, 0.175, 0.128, 1.0, 1.0, 0.78, "torso", false);
    addPart(torso, geo.pouch, accentMat, px, 0.23, 0.130, 0.82, 0.22, 0.72, "torso", false);
  }
  // Rear tactical hydro pack + comms radio visible from behind
  const pack = addPart(torso, geo.backpack, pouchMat, 0, 0.275, -0.14, 1.02, 0.95, 1.0, "torso", false);
  pack.castShadow = false;
  addPart(torso, geo.pouch, gloveMat, -0.07, 0.43, -0.14, 0.52, 1.15, 0.65, "torso", false);

  // Tucked collar / keffiyeh neck wrap seated flush into shoulders (no protruding ring!)
  addPart(torso, geo.cylNeck, team === "ct" ? balaMat : skinMat, 0, 0.485, 0, 1, 1, 1, "torso", false);
  addPart(torso, geo.collarWrap, scarfMat, 0, 0.465, 0, 1.05, 1.0, 0.88, "torso", false);

  // Head (sculpted balaclava, natural brow slit, dark tactical eyewear + FAST helmet or cap/bandana)
  const head = new T.Group();
  head.position.set(0, 0.555, 0.005);
  torso.add(head);
  addPart(head, geo.sphere, balaMat, 0, 0.09, 0, 0.96, 1.08, 1.0, "head", true);
  // Exposed skin eye opening
  addPart(head, geo.cylNeck, skinMat, 0, 0.105, 0.052, 1.08, 0.42, 0.92, "head", false);
  // Low-profile smoked ballistic eyewear recessed cleanly on brow
  addPart(head, geo.visor, visorMat, 0, 0.112, 0.088, 0.94, 0.88, 0.85, "head", false);

  if (team === "ct") {
    const dome = addPart(head, geo.helmetDome, helmetMat, 0, 0.105, -0.006, 1.04, 1.05, 1.07, "head", false);
    dome.rotation.x = -0.12;
    addPart(head, geo.helmetRim, vestMat, 0, 0.132, -0.006, 1.04, 1.0, 1.08, "head", false);
    addPart(head, geo.pouch, gloveMat, 0, 0.17, 0.108, 0.62, 0.42, 0.42, "head", false);
    for (const side of [-1, 1]) {
      const cup = addPart(head, geo.headsetCup, accentMat, side * 0.112, 0.082, 0, 1, 1, 1, "head", false);
      cup.rotation.z = Math.PI / 2;
    }
  } else {
    // Subdued TR olive/charcoal tactical beanie cap + dark wrap
    const cap = addPart(head, geo.helmetDome, helmetMat, 0, 0.112, -0.005, 0.95, 0.92, 0.97, "head", false);
    cap.rotation.x = -0.10;
    addPart(head, geo.helmetRim, pouchMat, 0, 0.142, 0, 0.94, 0.80, 0.96, "head", false);
  }

  // Arms tucked seamlessly into shoulders + elbows + gloved hands
  const arms = [];
  const forearms = [];
  for (const side of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(side * 0.202, 0.405, 0.004);
    torso.add(arm);
    addPart(arm, geo.shoulderJoint, uniformMat, 0, 0, 0, 0.92, 1.0, 0.92, "arms", false);
    addPart(arm, geo.cylUpperArm, uniformMat, 0, -0.13, 0, 1.0, 1.0, 1.0, "arms", false);

    const elbow = new T.Group();
    elbow.position.set(0, -0.255, 0);
    arm.add(elbow);
    addPart(elbow, geo.cylForearm, uniformMat, 0, -0.115, 0, 1.0, 1.0, 1.0, "arms", false);
    addPart(elbow, geo.handPalm, gloveMat, 0, -0.245, 0.005, 1.0, 1.0, 1.0, "arms", false);

    arms.push(arm);
    forearms.push(elbow);
  }

  const weaponSocket = new T.Group();
  torso.add(weaponSocket);

  // Dedicated CS2 hitbox primitives (fast, exact head 4.0x / torso 1.0x / arms 0.75x / legs 0.75x)
  if (tagActor) {
    const hbMat = getHitboxMat();
    const addHitbox = (parent, geometry, x, y, z, zone) => {
      const hm = new T.Mesh(geometry, hbMat);
      hm.position.set(x, y, z);
      hm.userData = { actor: tagActor, zone };
      if (hitMeshesOut) hitMeshesOut.push(hm);
      parent.add(hm);
      return hm;
    };
    addHitbox(head, geo.hitHead, 0, 0.11, 0, "head");
    addHitbox(torso, geo.hitTorso, 0, 0.26, 0, "torso");
    addHitbox(arms[0], geo.hitArm, 0, -0.22, 0, "arms");
    addHitbox(arms[1], geo.hitArm, 0, -0.22, 0, "arms");
    addHitbox(hips, geo.hitLegs, 0, -0.44, 0, "legs");
  }

  const glbHolder = new T.Group();
  body.add(glbHolder);
  let glbData = null;
  let glbMaterials = [];
  const _tmpQuat = new T.Quaternion();
  const _tmpBodyQ = new T.Quaternion();
  const _tmpBodyInvQ = new T.Quaternion();
  const _tmpParentQ = new T.Quaternion();
  const _tmpRestWorldQ = new T.Quaternion();
  const _tmpEuler = new T.Euler(0, 0, 0, "YXZ");

  const setGlbBoneDelta = (key, rx = 0, ry = 0, rz = 0) => {
    const bone = glbData?.bones[key];
    const restLocal = glbData?.restQuats[key];
    if (!bone || !restLocal || !bone.parent) return;
    bone.parent.updateWorldMatrix(true, false);
    body.getWorldQuaternion(_tmpBodyQ);
    _tmpBodyInvQ.copy(_tmpBodyQ).invert();
    bone.parent.getWorldQuaternion(_tmpParentQ);
    _tmpEuler.set(rx, ry, rz, "YXZ");
    _tmpQuat.setFromEuler(_tmpEuler);
    // Apply delta in character body-local space so rotations never depend on bot world yaw
    _tmpQuat.premultiply(_tmpBodyQ).multiply(_tmpBodyInvQ);
    _tmpRestWorldQ.copy(_tmpParentQ).multiply(restLocal);
    _tmpQuat.multiply(_tmpRestWorldQ);
    bone.quaternion.copy(_tmpParentQ.invert().multiply(_tmpQuat));
  };

  const _ikA = new T.Vector3();
  const _ikB = new T.Vector3();
  const _ikC = new T.Vector3();
  const _ikU1 = new T.Vector3();
  const _ikU2 = new T.Vector3();
  const _ikToT = new T.Vector3();
  const _ikNorm = new T.Vector3();
  const _ikBend = new T.Vector3();
  const _ikBDes = new T.Vector3();
  const _ikQ = new T.Quaternion();
  const _ikInvBodyQ = new T.Quaternion();

  const applyBodySpaceDeltaToBone = (bone, deltaBodyQ) => {
    bone.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_tmpParentQ);
    body.getWorldQuaternion(_tmpBodyQ);
    _ikInvBodyQ.copy(_tmpBodyQ).invert();
    _tmpQuat.copy(_tmpBodyQ).multiply(deltaBodyQ).multiply(_ikInvBodyQ);
    bone.getWorldQuaternion(_tmpRestWorldQ);
    _tmpQuat.multiply(_tmpRestWorldQ);
    bone.quaternion.copy(_tmpParentQ.invert().multiply(_tmpQuat));
  };

  const solveGlbArmIK = (side, targetBody, poleBody) => {
    if (!glbData) return;
    const isR = side === "r";
    const uKey = isR ? "armUR" : "armUL";
    const lKey = isR ? "armLR" : "armLL";
    const hKey = isR ? "handR" : "handL";
    const upper = glbData.bones[uKey];
    const lower = glbData.bones[lKey];
    const hand = glbData.bones[hKey];
    const restU = glbData.restQuats[uKey];
    const restL = glbData.restQuats[lKey];
    if (!upper || !lower || !hand || !restU || !restL || !upper.parent) return;

    upper.quaternion.copy(restU);
    lower.quaternion.copy(restL);
    hand.updateWorldMatrix(true, false);

    upper.getWorldPosition(_ikA);
    lower.getWorldPosition(_ikB);
    hand.getWorldPosition(_ikC);
    body.worldToLocal(_ikA);
    body.worldToLocal(_ikB);
    body.worldToLocal(_ikC);

    const len1 = _ikA.distanceTo(_ikB);
    const len2 = _ikB.distanceTo(_ikC);
    if (len1 < 0.01 || len2 < 0.01) return;

    const rawDist = _ikA.distanceTo(targetBody);
    const dist = Math.max(Math.abs(len1 - len2) + 0.01, Math.min(len1 + len2 - 0.005, rawDist));

    _ikToT.subVectors(targetBody, _ikA).normalize();
    _ikNorm.subVectors(poleBody, _ikA).cross(_ikToT);
    if (_ikNorm.lengthSq() < 1e-6) _ikNorm.set(0, 1, 0);
    _ikNorm.normalize();
    _ikBend.crossVectors(_ikToT, _ikNorm).normalize();

    const cosA = Math.max(-1, Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)));
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    _ikBDes.copy(_ikA).addScaledVector(_ikToT, len1 * cosA).addScaledVector(_ikBend, len1 * sinA);

    _ikU1.subVectors(_ikB, _ikA).normalize();
    _ikU2.subVectors(_ikBDes, _ikA).normalize();
    _ikQ.setFromUnitVectors(_ikU1, _ikU2);
    applyBodySpaceDeltaToBone(upper, _ikQ);

    hand.updateWorldMatrix(true, false);
    lower.getWorldPosition(_ikB);
    hand.getWorldPosition(_ikC);
    body.worldToLocal(_ikB);
    body.worldToLocal(_ikC);

    _ikU1.subVectors(_ikC, _ikB).normalize();
    _ikU2.subVectors(targetBody, _ikBDes).normalize();
    _ikQ.setFromUnitVectors(_ikU1, _ikU2);
    applyBodySpaceDeltaToBone(lower, _ikQ);
  };

  const setGlbGrip = (amount = 0.55) => {
    if (!glbData?.fingers) return;
    for (const f of glbData.fingers) {
      _tmpEuler.set(0, 0, amount, "XYZ");
      _tmpQuat.setFromEuler(_tmpEuler);
      f.obj.quaternion.copy(f.rest).multiply(_tmpQuat);
    }
  };

  const applyGlbVisualState = ({ emissiveIntensity = 0, opacity = 1 } = {}) => {
    for (const m of glbMaterials) {
      if (m.emissive) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = emissiveIntensity * 0.35;
      }
      if (opacity < 0.999) {
        m.transparent = true;
        m.opacity = opacity;
        m.depthWrite = opacity > 0.8;
      } else if (m.transparent) {
        m.opacity = 1;
        m.transparent = false;
        m.depthWrite = true;
      }
    }
  };

  const attachGlb = (entry) => {
    if (!entry || glbData) return;
    const inst = cloneSkinnedOperator(entry);
    glbData = inst;
    glbMaterials = [];
    const seenMat = new Set();
    for (const m of inst.skinnedMeshes) {
      m.castShadow = castShadow;
      m.receiveShadow = false;
      if (m.material) {
        const clonedMat = m.material.clone();
        m.material = clonedMat;
        if (!seenMat.has(clonedMat)) {
          seenMat.add(clonedMat);
          glbMaterials.push(clonedMat);
        }
      }
    }
    for (const fm of fallbackMeshes) {
      fm.visible = false;
    }
    glbHolder.add(inst.clone);
    // Natural tactical rifle-ready pose in character space (right hand on grip, left hand on handguard)
    setGlbBoneDelta("armUR", -0.95, -0.32, -0.28);
    setGlbBoneDelta("armLR", -0.48, 0.55, 0.05);
    setGlbBoneDelta("armUL", -0.90, 0.42, 0.26);
    setGlbBoneDelta("armLL", -0.55, -0.45, -0.05);
    setGlbGrip(0.55);
    if (onGlbAttached) onGlbAttached();
  };

  let activeTeam = team === "ct" ? "ct" : "t";
  if (typeof document !== "undefined") {
    const cached = GLB_CACHE.get(activeTeam);
    if (cached) attachGlb(cached);
    else {
      loadOperatorGlb(activeTeam).then((entry) => {
        if (entry && activeTeam === (team === "ct" ? "ct" : "t")) attachGlb(entry);
      });
    }
  }

  const setTeamColors = (nextTeam) => {
    activeTeam = nextTeam === "ct" ? "ct" : "t";
    const p = getOperatorPalette(nextTeam);
    uniformMat.color.setHex(p.uniform);
    pantsMat.color.setHex(p.pants);
    visorMat.color.setHex(p.visor);
    visorMat.emissive.setHex(p.visorEmissive);
    if (typeof document !== "undefined") {
      while (glbHolder.children.length) glbHolder.remove(glbHolder.children[0]);
      glbData = null;
      glbMaterials = [];
      loadOperatorGlb(activeTeam).then((entry) => {
        if (entry && activeTeam === (nextTeam === "ct" ? "ct" : "t")) attachGlb(entry);
      });
    }
  };

  return {
    root,
    body,
    hips,
    torso,
    head,
    legL: legs[0],
    legR: legs[1],
    armL: arms[0],
    armR: arms[1],
    elbowL: forearms[0],
    elbowR: forearms[1],
    weaponSocket,
    uniformMat,
    visorMat,
    setTeamColors,
    get hasGlb() {
      return !!glbData;
    },
    setGlbBoneDelta,
    solveGlbArmIK,
    setGlbGrip,
    applyGlbVisualState,
    glbHolder,
  };
}
