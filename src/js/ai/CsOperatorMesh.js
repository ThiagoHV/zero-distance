import * as T from "../../vendor/three.module.js";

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
};

function getGeo() {
  if (GEO.sphere) return GEO;
  GEO.sphere = new T.SphereGeometry(0.106, 18, 14);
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

  const addPart = (parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, zone = null, shadow = false) => {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    if (sx !== 1 || sy !== 1 || sz !== 1) m.scale.set(sx, sy, sz);
    m.castShadow = castShadow && shadow;
    m.receiveShadow = false;
    if (tagActor && zone) {
      m.userData = { actor: tagActor, zone };
      if (hitMeshesOut) hitMeshesOut.push(m);
    }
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

  const setTeamColors = (nextTeam) => {
    const p = getOperatorPalette(nextTeam);
    uniformMat.color.setHex(p.uniform);
    pantsMat.color.setHex(p.pants);
    visorMat.color.setHex(p.visor);
    visorMat.emissive.setHex(p.visorEmissive);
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
  };
}
