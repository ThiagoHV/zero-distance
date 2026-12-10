import * as T from "../../vendor/three.module.js";
import { applySkybreakTheme } from "./MapThemes.js";
// All scenery is generated locally; accents are emissive, not extra point lights.
export function dressArena(w) {
  const concrete = document.createElement("canvas");
  concrete.width = concrete.height = 256;
  const paint = concrete.getContext("2d");
  paint.fillStyle = "#bbc9c5";
  paint.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 1300; j++) {
    paint.fillStyle = j % 2 ? "#adbbb715" : "#f2f4dc20";
    paint.fillRect((j * 79) % 256, (j * 131) % 256, 2, 2);
  }
  paint.strokeStyle = "#637e8055";
  paint.lineWidth = 2;
  paint.strokeRect(2, 2, 252, 252);
  paint.strokeStyle = "#e6eddc50";
  paint.lineWidth = 1;
  paint.strokeRect(5, 5, 246, 246);
  for (const x of [10, 246])
    for (const y of [10, 246]) {
      paint.fillStyle = "#7a9290";
      paint.fillRect(x - 1, y - 1, 3, 3);
    }
  const ground = new T.CanvasTexture(concrete);
  ground.wrapS = ground.wrapT = T.RepeatWrapping;
  ground.repeat.set(16, 16);
  ground.colorSpace = T.SRGBColorSpace;
  w.material(0x526766).map = ground;
  w.groundTexture = ground;
  applySkybreakTheme(w);
  const root = w.root;
  w.animated = [];
  w.detailGroup = new T.Group();
  root.add(w.detailGroup);
  const cyan = new T.MeshBasicMaterial({ color: 0x80e9e4 });
  const gold = new T.MeshBasicMaterial({ color: 0xf0be77 });
  const trim = (x, y, z, sx, sy, sz, mat = cyan) => {
    const m = new T.Mesh(w.sharedGeo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    root.add(m);
    return m;
  };
  // Architectural seams break up large surfaces without adding collision complexity.
  for (const side of [-1, 1]) {
    for (let y = 2; y < 10; y += 2) {
      trim(side * 4.515, y, 0, 0.025, 0.035, 8);
      trim(0, y, side * 4.515, 8, 0.035, 0.025);
    }
    trim(side * 4.55, 5, -3.8, 0.14, 9, 0.14);
    trim(side * 4.55, 5, 3.8, 0.14, 9, 0.14);
    for (let j = 0; j < 4; j++)
      w.box(side * 4.55, 3 + j * 1.6, 0, 0.09, 0.8, 2.5, 0x162e40, false);
  }
  for (const z of [15, 28, 40])
    for (const x of [-2.85, 2.85]) trim(x, 8.08, z, 0.055, 0.055, 6);
  for (const [x, y, z] of [
    [18, 13, -16],
    [30, 17, -20],
    [20, 21, -32],
    [-10, 13, -16],
    [-23, 10, -23],
  ]) {
    trim(x, y + 0.06, z - 3, 6, 0.05, 0.055);
    trim(x - 3, y + 0.06, z, 0.055, 0.05, 5);
    for (const sign of [-1, 1]) {
      w.box(x + sign * 2.5, y - 1.4, z, 0.35, 2, 0.35, 0x193548, false);
      trim(x + sign * 2.5, y - 2.5, z, 0.4, 0.12, 0.4);
    }
  }
  for (let x = -48; x <= 48; x += 12) {
    w.box(x, 0.06, -47, 8, 0.12, 0.16, 0xced2b7, false);
    w.box(x, 0.06, 47, 8, 0.12, 0.16, 0xced2b7, false);
  }
  for (const [x, z] of [
    [-29, 5],
    [-19, -5],
    [-27, -5],
  ])
    for (let n = -2; n <= 2; n++) {
      w.box(x + n, 6.5, z + 2.02, 0.055, 2.6, 0.035, 0xa38d72, false);
    }
  // Local labels are shared canvas textures, drawn once at construction.
  const label = (text, sub, x, y, z, rotation = 0, width = 5) => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 160;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#102936";
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = "#8ce8dd";
    ctx.fillRect(0, 0, 7, 160);
    ctx.font = "bold 53px Arial";
    ctx.fillText(text, 28, 72);
    ctx.fillStyle = "#abb9b7";
    ctx.font = "18px Arial";
    ctx.fillText(sub, 30, 118);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(
      new T.PlaneGeometry(width, (width * 160) / 512),
      new T.MeshBasicMaterial({ map: tex }),
    );
    m.position.set(x, y, z);
    m.rotation.y = rotation;
    root.add(m);
  };
  label("SKYBREAK", "01 / CENTRAL UPLINK", 0, 7.5, 4.56, 0, 7);
  label("SECTOR 02", "INDUSTRIAL / LOWER ACCESS", -24, 3, -11.03, Math.PI, 7);
  label("MIND THE GAP", "03 / BROKEN BRIDGE", 0, 7.3, 23.47, Math.PI, 4);
  label(
    "ZERO DISTANCE",
    "OFFLINE ARENA / PRECISION IN MOTION",
    0,
    3,
    -4.56,
    Math.PI,
    7,
  );
  const ringGeo = new T.TorusGeometry(1, 0.025, 4, 32);
  for (const p of w.pads) {
    const ring = new T.Mesh(ringGeo, cyan);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.31, p.z);
    root.add(ring);
    w.animated.push({ mesh: ring, type: "pad", base: 0.31, offset: p.x });
    const arrow = new T.Mesh(new T.ConeGeometry(0.22, 0.45, 3), gold);
    arrow.position.set(p.x, 0.85, p.z);
    root.add(arrow);
    w.animated.push({ mesh: arrow, type: "arrow", base: 0.85, offset: p.z });
  }
  const antenna = new T.Mesh(new T.TorusGeometry(2, 0.045, 5, 48), cyan);
  antenna.position.set(0, 19, 0);
  antenna.rotation.x = Math.PI / 2;
  root.add(antenna);
  w.animated.push({ mesh: antenna, type: "uplink", base: 19, offset: 0 });
  // Instanced low-poly canyon shards; never raycast or collide with distant backdrop.
  const rockGeo = new T.DodecahedronGeometry(1, 0),
    rockMat = new T.MeshLambertMaterial({ color: 0x496878 });
  const rocks = new T.InstancedMesh(rockGeo, rockMat, 48),
    dummy = new T.Object3D();
  for (let j = 0; j < 48; j++) {
    const angle = (j / 48) * Math.PI * 2;
    dummy.position.set(
      Math.sin(angle) * 64,
      -2 + (j % 3),
      Math.cos(angle) * 64,
    );
    dummy.scale.set(4 + (j % 4), 5 + (j % 6), 4 + (j % 3));
    dummy.rotation.set(j * 0.13, j, 0.3);
    dummy.updateMatrix();
    rocks.setMatrixAt(j, dummy.matrix);
  }
  root.add(rocks);
  const points = new Float32Array(64 * 3);
  for (let j = 0; j < 64; j++) {
    points[j * 3] = (Math.sin(j * 431.1) * 0.5 + 0.5) * 95 - 47.5;
    points[j * 3 + 1] = 2 + (j % 14);
    points[j * 3 + 2] = (Math.cos(j * 114.8) * 0.5 + 0.5) * 95 - 47.5;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(points, 3));
  w.dust = new T.Points(
    geo,
    new T.PointsMaterial({
      color: 0xa3e2d4,
      size: 0.045,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  w.detailGroup.add(w.dust);
}
export function animateArena(w, time, settings) {
  for (const a of w.animated || []) {
    a.mesh.position.y =
      a.base + (a.type === "arrow" ? Math.sin(time * 2 + a.offset) * 0.12 : 0);
    if (a.type === "pad") a.mesh.rotation.z = time * 0.5;
    if (a.type === "uplink") {
      a.mesh.rotation.y = Math.sin(time * 0.3) * 0.2;
      a.mesh.rotation.z = time * 0.25;
    }
  }
  if (w.detailGroup) w.detailGroup.visible = settings.effects;
  if (w.dust) w.dust.rotation.y = Math.sin(time * 0.025) * 0.08;
}
