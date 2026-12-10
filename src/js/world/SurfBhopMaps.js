import * as T from "../../vendor/three.module.js";
import { mergeGeometries } from "../../vendor/BufferGeometryUtils.js";

function makeWedgeMesh(start, end, halfWidth, height, mat) {
  const s = new T.Vector3(...start);
  const e = new T.Vector3(...end);
  const dir = e.clone().sub(s);
  const horiz = new T.Vector3(dir.x, 0, dir.z).normalize();
  const right = new T.Vector3(-horiz.z, 0, horiz.x).multiplyScalar(halfWidth);

  // Top ridge (apex) and left/right bottom skirts -> crisp 45-degree surf slopes on both sides!
  const sTop = s.clone().add(new T.Vector3(0, height, 0));
  const eTop = e.clone().add(new T.Vector3(0, height, 0));
  const sL = s.clone().sub(right);
  const sR = s.clone().add(right);
  const eL = e.clone().sub(right);
  const eR = e.clone().add(right);

  const verts = [
    // Left surf slope (2 tris)
    ...sL.toArray(), ...sTop.toArray(), ...eTop.toArray(),
    ...sL.toArray(), ...eTop.toArray(), ...eL.toArray(),
    // Right surf slope (2 tris)
    ...sTop.toArray(), ...sR.toArray(), ...eR.toArray(),
    ...sTop.toArray(), ...eR.toArray(), ...eTop.toArray(),
    // Bottom underside (2 tris)
    ...sR.toArray(), ...sL.toArray(), ...eL.toArray(),
    ...sR.toArray(), ...eL.toArray(), ...eR.toArray(),
    // Front cap
    ...sL.toArray(), ...sR.toArray(), ...sTop.toArray(),
    // Back cap
    ...eR.toArray(), ...eL.toArray(), ...eTop.toArray(),
  ];

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, geo, sTop, eTop };
}

function addNeonStrip(group, start, end, yOff, color) {
  const s = new T.Vector3(...start).add(new T.Vector3(0, yOff, 0));
  const e = new T.Vector3(...end).add(new T.Vector3(0, yOff, 0));
  const len = s.distanceTo(e);
  const mid = s.clone().add(e).multiplyScalar(0.5);
  const strip = new T.Mesh(
    new T.BoxGeometry(0.18, 0.18, len),
    new T.MeshBasicMaterial({ color }),
  );
  strip.position.copy(mid);
  strip.lookAt(e);
  group.add(strip);
}

function addStagePad(w, collisionGeos, x, y, z, sx, sz, mat, trimColor) {
  const geo = new T.BoxGeometry(sx, 1.2, sz);
  geo.translate(x, y - 0.6, z);
  const mesh = new T.Mesh(geo, mat);
  mesh.receiveShadow = true;
  w.root.add(mesh);
  w.surfaces.push(mesh);
  collisionGeos.push(geo.clone());

  const trim = new T.Mesh(
    new T.BoxGeometry(sx + 0.3, 0.14, sz + 0.3),
    new T.MeshBasicMaterial({ color: trimColor }),
  );
  trim.position.set(x, y + 0.04, z);
  w.root.add(trim);
}

function addBoostGate(w, x, y, z, vx, vy, vz, color = 0x5ef2df) {
  const ring = new T.Mesh(
    new T.TorusGeometry(2.6, 0.16, 8, 32),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 }),
  );
  ring.position.set(x, y, z);
  if (Math.abs(vx) > Math.abs(vz)) ring.rotation.y = Math.PI / 2;
  w.root.add(ring);
  w.pad(x, y - 1.5, z, vx, vy, vz, "BOOST", new T.Vector3(x + vx * 0.4, y + 3, z + vz * 0.4));
}

function finalizeCourseCollision(w, collisionGeos) {
  const nonIndexed = collisionGeos.map((g) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(c.attributes)) {
      if (k !== "position") c.deleteAttribute(k);
    }
    return c;
  });
  const merged = mergeGeometries(nonIndexed, false);
  nonIndexed.forEach((g) => g.dispose());
  collisionGeos.forEach((g) => g.dispose());
  if (merged) w.physics.setTriangleCollider(merged);
}

export function buildSurfNebula(w) {
  w.mapAnimated = [];
  const collisionGeos = [];
  const rampMat = new T.MeshStandardMaterial({ color: 0x1e2c42, roughness: 0.32, metalness: 0.58 });
  const stageMat = new T.MeshStandardMaterial({ color: 0x162030, roughness: 0.48, metalness: 0.45 });

  // Spawn & Stage 1 Start Platform
  addStagePad(w, collisionGeos, 0, 28, -95, 16, 16, stageMat, 0x64d8ff);

  // 8 Giant 45-degree Double-Sided Surf Ramps flowing downhill & curving S-turns
  const ramps = [
    [[0, 22, -82], [0, 14, -46], 6.5, 6.2, 0x64d8ff],
    [[-10, 14, -40], [-22, 6, -4], 6.5, 6.2, 0x8b7dff],
    [[12, 8, -2], [24, 2, 34], 6.5, 6.2, 0x64d8ff],
    [[14, 4, 40], [0, -2, 74], 7.0, 6.6, 0xff4fd8],
    [[-12, -2, 78], [-32, -8, 108], 7.0, 6.6, 0x5ef2df],
    [[-24, -8, 114], [0, -12, 146], 7.2, 6.8, 0x8b7dff],
    [[14, -10, 150], [28, -14, 184], 7.2, 6.8, 0x64d8ff],
    [[12, -14, 190], [0, -16, 224], 7.8, 7.2, 0xffd166],
  ];

  for (const [start, end, hw, h, neon] of ramps) {
    const { mesh, geo } = makeWedgeMesh(start, end, hw, h, rampMat);
    w.root.add(mesh);
    w.surfaces.push(mesh);
    collisionGeos.push(geo.clone());
    addNeonStrip(w.root, start, end, h + 0.08, neon);
  }

  // Mid-course Stage 2 & Final Finish Platform
  addStagePad(w, collisionGeos, 0, -2, 76, 12, 10, stageMat, 0xff4fd8);
  addStagePad(w, collisionGeos, 0, -16, 236, 22, 22, stageMat, 0xffd166);

  // Speed Boost Gates along key transitions
  addBoostGate(w, 0, 17, -43, -8, 11, 24, 0x64d8ff);
  addBoostGate(w, 0, 1, 76, -10, 12, 26, 0xff4fd8);
  addBoostGate(w, 0, -9, 148, 10, 12, 26, 0x5ef2df);

  finalizeCourseCollision(w, collisionGeos);

  w.spawns = [new T.Vector3(0, 28.2, -95)];
  w.spawnYaw = Math.PI; // Facing +Z down the first ramp
  w.courseSpawn = new T.Vector3(0, 28.2, -95);
  w.courseYaw = Math.PI;
  w.trainingSpawn = new T.Vector3(0, 28.2, -95);
  w.trainingYaw = Math.PI;
  w.trainingTargets = [new T.Vector3(0, 18, -50), new T.Vector3(-18, 9, -8), new T.Vector3(20, 5, 30), new T.Vector3(0, -14, 236)];
  w.voidStartY = -28;
  w.voidSeconds = 0.05;
  w.aiBounds = { x: 80, z: 260 };

  w.checkpoints = [
    { p: new T.Vector3(0, 20, -64), label: "STAGE 1 · RAMPA ALFA", action: "combo" },
    { p: new T.Vector3(-16, 10, -22), label: "STAGE 2 · CURVA ESQUERDA", action: "combo" },
    { p: new T.Vector3(18, 6, 18), label: "STAGE 3 · TRANSFERÊNCIA", action: "combo" },
    { p: new T.Vector3(0, 0, 76), label: "STAGE 4 · PORTAL NEBULA", action: "combo" },
    { p: new T.Vector3(-22, -4, 94), label: "STAGE 5 · VÓRTICE", action: "combo" },
    { p: new T.Vector3(0, -14, 236), label: "CHEGADA · SURF NEBULA", action: "combo" },
  ];
  const ringMat = new T.MeshBasicMaterial({ color: 0x64d8ff });
  w.rings = w.checkpoints.map((c) => {
    const r = new T.Mesh(new T.TorusGeometry(2.4, 0.14, 8, 28), ringMat);
    r.position.copy(c.p);
    r.visible = false;
    w.root.add(r);
    return r;
  });
  w.regions = [["INÍCIO", 0, 28, -95], ["MEIO", 0, -2, 76], ["CHEGADA", 0, -16, 236]];
}

export function buildBhopHyperion(w) {
  w.mapAnimated = [];
  const collisionGeos = [];
  const blockMat = new T.MeshStandardMaterial({ color: 0x202b38, roughness: 0.45, metalness: 0.4 });
  const stageMat = new T.MeshStandardMaterial({ color: 0x16202b, roughness: 0.52, metalness: 0.45 });

  // Start Platform
  addStagePad(w, collisionGeos, 0, 12, -85, 16, 16, stageMat, 0x5ef2df);

  // 26 Bhop blocks arranged in smooth strafe chains, wide enough to chain fast speed
  const pads = [
    [0, 12, -71, 6.2, 6.2, 0x5ef2df],
    [3.5, 12, -61, 5.8, 5.8, 0x5ef2df],
    [-3.5, 12.2, -51, 5.8, 5.8, 0x5ef2df],
    [4.5, 12.4, -41, 5.6, 5.6, 0x74d4ff],
    [13, 12.6, -32, 6.0, 6.0, 0x74d4ff],
    [22, 12.8, -22, 6.0, 6.0, 0x74d4ff],
    [24, 13.2, -10, 6.0, 6.0, 0x8b7dff],
    [16, 13.6, 1, 5.8, 5.8, 0x8b7dff],
    [5, 14.0, 10, 5.8, 5.8, 0x8b7dff],
    // Checkpoint 1 Bridge
    [-6, 14.2, 20, 11, 11, 0xffca63],
    [-16, 14.4, 32, 5.6, 5.6, 0xffca63],
    [-26, 14.6, 44, 5.6, 5.6, 0xffca63],
    [-28, 15.0, 56, 5.6, 5.6, 0xff944d],
    [-20, 15.4, 68, 5.6, 5.6, 0xff944d],
    [-9, 15.8, 78, 5.8, 5.8, 0xff944d],
    // Checkpoint 2 Arena
    [0, 16.0, 90, 12, 12, 0x52f7b8],
    [10, 16.2, 103, 5.4, 5.4, 0x52f7b8],
    [20, 16.4, 116, 5.4, 5.4, 0x52f7b8],
    [22, 16.8, 129, 5.4, 5.4, 0x5ef2df],
    [12, 17.2, 141, 5.4, 5.4, 0x5ef2df],
    [0, 17.6, 152, 5.8, 5.8, 0x5ef2df],
    [-11, 18.0, 164, 5.6, 5.6, 0xff4fd8],
    [-12, 18.4, 177, 5.6, 5.6, 0xff4fd8],
    [0, 18.8, 190, 6.4, 6.4, 0xff4fd8],
    // Final Finish Platform
    [0, 19.2, 208, 20, 20, 0xffd166],
  ];

  for (const [x, y, z, sx, sz, color] of pads) {
    addStagePad(w, collisionGeos, x, y, z, sx, sz, blockMat, color);
  }

  finalizeCourseCollision(w, collisionGeos);

  w.spawns = [new T.Vector3(0, 12.2, -85)];
  w.spawnYaw = Math.PI;
  w.courseSpawn = new T.Vector3(0, 12.2, -85);
  w.courseYaw = Math.PI;
  w.trainingSpawn = new T.Vector3(0, 12.2, -85);
  w.trainingYaw = Math.PI;
  w.trainingTargets = [new T.Vector3(0, 13, -61), new T.Vector3(22, 14, -22), new T.Vector3(-6, 15, 20), new T.Vector3(0, 20, 208)];
  w.voidStartY = -4;
  w.voidSeconds = 0.05;
  w.aiBounds = { x: 60, z: 230 };

  w.checkpoints = [
    { p: new T.Vector3(0, 13.4, -71), label: "INÍCIO · STRAFE RÁPIDO", action: "combo" },
    { p: new T.Vector3(24, 14.6, -10), label: "CURVA CYBER", action: "combo" },
    { p: new T.Vector3(-6, 15.6, 20), label: "CHECKPOINT ALFA", action: "combo" },
    { p: new T.Vector3(0, 17.4, 90), label: "CHECKPOINT BETA", action: "combo" },
    { p: new T.Vector3(0, 19.0, 152), label: "RETA FINAL", action: "combo" },
    { p: new T.Vector3(0, 20.6, 208), label: "CHEGADA · BHOP HYPERION", action: "combo" },
  ];
  const ringMat = new T.MeshBasicMaterial({ color: 0xffd166 });
  w.rings = w.checkpoints.map((c) => {
    const r = new T.Mesh(new T.TorusGeometry(2.2, 0.14, 8, 28), ringMat);
    r.position.copy(c.p);
    r.visible = false;
    w.root.add(r);
    return r;
  });
  w.regions = [["INÍCIO", 0, 12, -85], ["CHECKPOINT", 0, 16, 90], ["CHEGADA", 0, 19.2, 208]];
}

export const SURF_BHOP_MAP_IDS = Object.freeze(["surf_nebula", "bhop_hyperion"]);

export function buildSurfBhopMap(w, id) {
  if (id === "surf_nebula") buildSurfNebula(w);
  else if (id === "bhop_hyperion") buildBhopHyperion(w);
}
