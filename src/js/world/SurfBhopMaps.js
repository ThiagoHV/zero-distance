import * as T from "../../vendor/three.module.js";
import { mergeGeometries } from "../../vendor/BufferGeometryUtils.js";

function makeSignTexture(title, sub, colorHex) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#080b14";
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = colorHex;
  ctx.fillRect(18, 22, 10, 148);
  ctx.font = "bold 46px Arial, sans-serif";
  ctx.fillText(title, 44, 86);
  ctx.fillStyle = "#d9e4f2";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(sub, 44, 134);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function addSign(w, x, y, z, title, sub, colorHex, rotY, width = 11) {
  const tex = makeSignTexture(title, sub, colorHex);
  w.detailTextures = w.detailTextures || [];
  w.detailTextures.push(tex);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, width * 0.375),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, transparent: true, opacity: 0.94 }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  w.root.add(mesh);
}

function makeWedgeMesh(start, end, halfWidth, height, mat) {
  const s = new T.Vector3(...start);
  const e = new T.Vector3(...end);
  const dir = e.clone().sub(s);
  const horiz = new T.Vector3(dir.x, 0, dir.z).normalize();
  const right = new T.Vector3(-horiz.z, 0, horiz.x).multiplyScalar(halfWidth);

  const sTop = s.clone().add(new T.Vector3(0, height, 0));
  const eTop = e.clone().add(new T.Vector3(0, height, 0));
  const sL = s.clone().sub(right);
  const sR = s.clone().add(right);
  const eL = e.clone().sub(right);
  const eR = e.clone().add(right);

  const verts = [
    ...sL.toArray(), ...sTop.toArray(), ...eTop.toArray(),
    ...sL.toArray(), ...eTop.toArray(), ...eL.toArray(),
    ...sTop.toArray(), ...sR.toArray(), ...eR.toArray(),
    ...sTop.toArray(), ...eR.toArray(), ...eTop.toArray(),
    ...sR.toArray(), ...sL.toArray(), ...eL.toArray(),
    ...sR.toArray(), ...eL.toArray(), ...eR.toArray(),
    ...sL.toArray(), ...sR.toArray(), ...sTop.toArray(),
    ...eR.toArray(), ...eL.toArray(), ...eTop.toArray(),
  ];

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, mat);
  return { mesh, geo };
}

function addNeonStrip(group, start, end, yOff, color) {
  const s = new T.Vector3(...start).add(new T.Vector3(0, yOff, 0));
  const e = new T.Vector3(...end).add(new T.Vector3(0, yOff, 0));
  const len = s.distanceTo(e);
  const mid = s.clone().add(e).multiplyScalar(0.5);
  const strip = new T.Mesh(new T.BoxGeometry(0.18, 0.18, len), new T.MeshBasicMaterial({ color }));
  strip.position.copy(mid);
  strip.lookAt(e);
  group.add(strip);
}

function addStagePad(w, collisionGeos, x, y, z, sx, sz, mat, trimColor) {
  const geo = new T.BoxGeometry(sx, 1.4, sz);
  geo.translate(x, y - 0.7, z);
  const mesh = new T.Mesh(geo, mat);
  w.root.add(mesh);
  w.surfaces.push(mesh);
  collisionGeos.push(geo.clone());

  const trim = new T.Mesh(
    new T.BoxGeometry(sx + 0.25, 0.12, sz + 0.25),
    new T.MeshBasicMaterial({ color: trimColor }),
  );
  trim.position.set(x, y + 0.04, z);
  w.root.add(trim);
}

function addBoostGate(w, x, y, z, vx, vy, vz, color = 0x5ef2df) {
  const ring = new T.Mesh(
    new T.TorusGeometry(2.8, 0.16, 6, 24),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
  );
  ring.position.set(x, y + 1.8, z);
  if (Math.abs(vx) > Math.abs(vz)) ring.rotation.y = Math.PI / 2;
  w.root.add(ring);
  w.pad(x, y, z, vx, vy, vz, "SURF BOOST", new T.Vector3(x + vx * 0.4, y + 4, z + vz * 0.4));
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

/* ============================================================
   SURF NEBULA — CS2/Source-style 45° Surf Ramps with Flat Stage Pads
   Zero overlapping checkpoints + fast smooth flow!
   ============================================================ */
export function buildSurfNebula(w) {
  w.mapAnimated = [];
  const collisionGeos = [];
  const rampMat = new T.MeshLambertMaterial({ color: 0x1e304a });
  const stageMat = new T.MeshLambertMaterial({ color: 0x131d2e });

  // Spawn & Stage 0 Platform
  addStagePad(w, collisionGeos, 0, 32, -96, 16, 16, stageMat, 0x64d8ff);
  addSign(w, 0, 36.5, -88, "SURF NEBULA", "SEGURE A OU D NA RAMPA 45° · VIRE SUAVE O MOUSE", "#64d8ff", Math.PI, 12);

  // 5 Giant smooth 45-degree ramps with clean flat Stage Pads BETWEEN ramps (never overlapping!)
  const segments = [
    { start: [0, 25, -84], end: [0, 16, -34], hw: 8.0, h: 7.6, neon: 0x64d8ff, pad: [0, 15, -24], boost: [-5, 11, 22] },
    { start: [-10, 14, -14], end: [-24, 5, 36], hw: 8.2, h: 7.8, neon: 0x8b7dff, pad: [-24, 4, 46], boost: [10, 11, 22] },
    { start: [-14, 3, 56], end: [10, -5, 106], hw: 8.2, h: 7.8, neon: 0xff4fd8, pad: [10, -6, 116], boost: [7, 11, 23] },
    { start: [20, -6, 126], end: [30, -14, 176], hw: 8.4, h: 8.0, neon: 0x5ef2df, pad: [30, -15, 186], boost: [-10, 12, 23] },
    { start: [18, -15, 196], end: [0, -22, 246], hw: 8.8, h: 8.2, neon: 0xffd166, pad: [0, -23, 260], boost: null },
  ];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const { mesh, geo } = makeWedgeMesh(seg.start, seg.end, seg.hw, seg.h, rampMat);
    w.root.add(mesh);
    w.surfaces.push(mesh);
    collisionGeos.push(geo.clone());
    addNeonStrip(w.root, seg.start, seg.end, seg.h + 0.08, seg.neon);

    const isFinal = i === segments.length - 1;
    addStagePad(w, collisionGeos, seg.pad[0], seg.pad[1], seg.pad[2], isFinal ? 24 : 15, isFinal ? 24 : 15, stageMat, seg.neon);
    if (seg.boost) {
      addBoostGate(w, seg.pad[0], seg.pad[1], seg.pad[2], seg.boost[0], seg.boost[1], seg.boost[2], seg.neon);
    }
  }

  addSign(w, 0, -18, 270, "CHEGADA!", "SURF NEBULA COMPLETA", "#ffd166", Math.PI, 13);

  finalizeCourseCollision(w, collisionGeos);

  w.spawns = [new T.Vector3(0, 32.2, -96)];
  w.spawnYaw = Math.PI;
  w.courseSpawn = new T.Vector3(0, 32.2, -96);
  w.courseYaw = Math.PI;
  w.trainingSpawn = new T.Vector3(0, 32.2, -96);
  w.trainingYaw = Math.PI;
  w.trainingTargets = segments.map((s) => new T.Vector3(s.pad[0], s.pad[1] + 0.2, s.pad[2]));
  w.voidStartY = -34;
  w.voidSeconds = 0.04;
  w.aiBounds = { x: 90, z: 290 };

  w.checkpoints = [
    { p: new T.Vector3(0, 17.0, -24), label: "STAGE 1 · RAMPA ALFA", action: "combo" },
    { p: new T.Vector3(-24, 6.0, 46), label: "STAGE 2 · CURVA VIOLETA", action: "combo" },
    { p: new T.Vector3(10, -4.0, 116), label: "STAGE 3 · TRANSFERÊNCIA", action: "combo" },
    { p: new T.Vector3(30, -13.0, 186), label: "STAGE 4 · RETA FINAL", action: "combo" },
    { p: new T.Vector3(0, -21.0, 260), label: "CHEGADA · SURF NEBULA", action: "combo" },
  ];
  const ringMat = new T.MeshBasicMaterial({ color: 0x64d8ff });
  w.rings = w.checkpoints.map((c) => {
    const r = new T.Mesh(new T.TorusGeometry(2.5, 0.14, 6, 24), ringMat);
    r.position.copy(c.p);
    r.visible = false;
    w.root.add(r);
    return r;
  });
  w.regions = [["INÍCIO", 0, 32, -96], ["MEIO", 10, -6, 116], ["CHEGADA", 0, -23, 260]];
}

/* ============================================================
   BHOP ASCENT (Hyperion) — Faithful Source-scale 6-Stage Climbing Tower
   Derived cleanly from open-source MIT `bhop_ascent` architecture!
   All blocks batched into merged collision + lightweight MeshLambertMaterial!
   ============================================================ */
export function buildBhopHyperion(w) {
  w.mapAnimated = [];
  const S = 0.024; // 100 Source units = 2.4 meters (snappy CS bhop feel!)
  const TH = 56 * S;
  const DIRS = { "x+": [1, 0], "x-": [-1, 0], "z+": [0, 1], "z-": [0, -1] };
  const FACING = { "x+": -Math.PI / 2, "x-": Math.PI / 2, "z+": Math.PI, "z-": 0 };

  const collisionGeos = [];
  const matGeos = {
    deck: [],
    alt: [],
    check: [],
    finish: [],
  };
  const neonStrips = [];

  const pushBox = (cx, cz, sx, sz, topY, thickness, bucket, edgeColor) => {
    const g = new T.BoxGeometry(sx, thickness, sz);
    g.translate(cx, topY - thickness * 0.5, cz);
    bucket.push(g);
    collisionGeos.push(g.clone());
    if (edgeColor != null) {
      neonStrips.push({ x: cx, y: topY + 0.02, z: cz, sx: sx + 0.06, sz: sz + 0.06, color: edgeColor });
    }
  };

  const deck = (cx, cz, sx, sz, topY, kind = "deck", edge = 0x5ef2df) => {
    pushBox(cx * S, cz * S, sx * S, sz * S, topY * S, TH, matGeos[kind], edge);
    return { x: cx, y: topY, z: cz };
  };

  const chain = (x, z, y, dir, o) => {
    const [tx, tz] = DIRS[dir], [lx, lz] = [-tz, tx];
    let cx = x, cz = z, cy = y;
    for (let i = 0; i < o.count; i++) {
      const lat = o.lat ? o.lat(i) : 0;
      const bx = cx + lx * lat, bz = cz + lz * lat;
      deck(bx, bz, tx ? o.len : o.wide, tx ? o.wide : o.len, cy, o.kind || "deck", o.edge ?? 0x5ef2df);
      if (i === o.count - 1) { cx = bx; cz = bz; break; }
      const g = o.gap ? o.gap(i) : 140;
      cx += tx * (o.len + g);
      cz += tz * (o.len + g);
      cy += o.rise ? o.rise(i) : 0;
    }
    return { x: cx, z: cz, y: cy, half: o.len * 0.5 };
  };

  const turn = (x, z, y, from, to, R, count, riseTotal) => {
    const t0 = DIRS[from], t1 = DIRS[to];
    let end = { x, z, y };
    for (let i = 1; i <= count; i++) {
      const th = (Math.PI / 2) * (i / count);
      const px = x + R * t1[0] * (1 - Math.cos(th)) + R * t0[0] * Math.sin(th);
      const pz = z + R * t1[1] * (1 - Math.cos(th)) + R * t0[1] * Math.sin(th);
      deck(px, pz, 260, 260, y + riseTotal * (i / count), "alt", 0x8b7dff);
      end = { x: px, z: pz, y: y + riseTotal * (i / count) };
    }
    return end;
  };

  const checkpoints = [];
  const checkpoint = (x, z, y, name, colorHex, faceDir) => {
    deck(x, z, 420, 420, y, "check", 0x52f7b8);
    addSign(w, x * S, (y + 240) * S, z * S, name, `CHECKPOINT ${checkpoints.length + 1}`, colorHex, FACING[faceDir], 10);
    checkpoints.push({ p: new T.Vector3(x * S, y * S + 1.5, z * S), label: name, action: "combo" });
    return { x, y, z };
  };

  const runway = (x, z, y, dir, count = 6) => {
    const [tx, tz] = DIRS[dir];
    return chain(x + tx * 120, z + tz * 120, y, dir, {
      count,
      len: 160,
      wide: 290,
      gap: (i) => 35 + i * 12,
      kind: "alt",
      edge: 0x52f7b8,
    });
  };

  // Start room (Spawn facing +X)
  deck(-520, 0, 860, 620, 0, "check", 0x52f7b8);
  addSign(w, -130 * S, 420 * S, 0, "BHOP_ASCENT", "SEGURE ESPAÇO + A/MOUSE ESQ · D/MOUSE DIR", "#5ef2df", FACING["x+"], 12);

  // Stage 1: IGNITION
  let c = chain(0, 0, 0, "x+", {
    count: 10,
    len: 155,
    wide: 310,
    gap: (i) => 55 + i * 5,
    lat: (i) => Math.sin(i * 0.9) * 35,
    edge: 0x5ef2df,
  });
  let cp = checkpoint(c.x + c.half + 280, 0, 0, "STAGE 1 · IGNIÇÃO", "#5ef2df", "x+");

  // Turn A -> Z+
  c = runway(cp.x + 210, cp.z, cp.y, "x+");
  c = turn(c.x + c.half - 60, c.z, c.y, "x+", "z+", 740, 6, 120);

  // Stage 2: ASCENT + Launch Slope
  addSign(w, c.x * S, (c.y + 260) * S, (c.z + 520) * S, "2 — ASCENSÃO", "CADA BLOCO SOBE MAIS ALTO", "#ffca63", FACING["z+"], 10);
  c = chain(c.x, c.z + 250, c.y + 24, "z+", {
    count: 8,
    len: 170,
    wide: 270,
    gap: (i) => 45 + i * 5,
    rise: () => 26,
    kind: "alt",
    edge: 0xffca63,
  });
  // Climbing ramp
  {
    const rampStart = [c.x * S, c.y * S, (c.z + c.half + 120) * S];
    const rampEnd = [c.x * S, (c.y + 180) * S, (c.z + c.half + 640) * S];
    const rGeo = new T.BoxGeometry(340 * S, TH, 540 * S);
    const len = 540 * S;
    const rise = 180 * S;
    rGeo.rotateX(-Math.atan2(rise, len));
    rGeo.translate(c.x * S, (c.y + 90) * S - TH * 0.5, (rampStart[2] + rampEnd[2]) * 0.5);
    matGeos.alt.push(rGeo);
    collisionGeos.push(rGeo.clone());
    cp = checkpoint(c.x, c.z + c.half + 840, c.y + 180, "STAGE 2 · ASCENSÃO", "#ffca63", "z+");
  }

  // Turn B -> X-
  c = runway(cp.x, cp.z + 210, cp.y, "z+");
  c = turn(c.x, c.z + c.half - 60, c.y, "z+", "x-", 780, 6, 60);

  // Stage 3: ZIGZAG
  addSign(w, (c.x - 360) * S, (c.y + 260) * S, c.z * S, "3 — ZIGUEZAGUE", "ALTERNE A E D NO AR", "#ff4fd8", FACING["x-"], 10);
  c = chain(c.x - 280, c.z, c.y + 20, "x-", {
    count: 10,
    len: 175,
    wide: 260,
    gap: (i) => 68 + i * 2,
    rise: () => 20,
    lat: (i) => (i % 2 ? 1 : -1) * (85 + i * 2),
    kind: "alt",
    edge: 0xff4fd8,
  });
  cp = checkpoint(c.x - c.half - 320, c.z, c.y + 18, "STAGE 3 · ZIGUEZAGUE", "#ff4fd8", "x-");

  // Turn C -> Z-
  c = runway(cp.x - 210, cp.z, cp.y, "x-");
  c = turn(c.x - c.half + 60, c.z, c.y, "x-", "z-", 880, 6, 56);

  // Stage 4: THE VOID + Height Pad
  addSign(w, c.x * S, (c.y + 270) * S, (c.z - 360) * S, "4 — O ABISMO", "SALTOS LONGOS SOBRE O VAZIO", "#8b7dff", FACING["z-"], 10);
  c = chain(c.x, c.z - 300, c.y + 20, "z-", {
    count: 5,
    len: 200,
    wide: 290,
    gap: (i) => 95 + i * 10,
    rise: () => 20,
    lat: (i) => (i % 2 ? -1 : 1) * 70,
    kind: "alt",
    edge: 0x8b7dff,
  });

  // Jump pad for extra airtime
  {
    const pz = c.z - c.half - 280;
    deck(c.x, pz, 340, 340, c.y + 20, "check", 0x5ef2df);
    w.pad(c.x * S, (c.y + 20) * S, pz * S, 0, 15.5, -13, "BHOP LAUNCH", new T.Vector3(c.x * S, (c.y + 36) * S, (pz - 460) * S));
    c = deck(c.x, pz - 480, 400, 400, c.y + 34, "alt", 0x8b7dff);
    c.half = 200;
  }
  cp = checkpoint(c.x, c.z - c.half - 320, c.y + 20, "STAGE 4 · O ABISMO", "#8b7dff", "z-");

  // Turn D -> X+
  c = runway(cp.x, cp.z - 210, cp.y, "z-");
  c = turn(c.x, c.z - c.half + 60, c.y, "z-", "x+", 900, 6, 48);

  // Stage 5: THE NEEDLE & FINISH
  addSign(w, (c.x + 260) * S, (c.y + 260) * S, c.z * S, "5 — A AGULHA", "RETA FINAL ATÉ O TOPO", "#ffd166", FACING["x+"], 10);
  c = chain(c.x + 300, c.z, c.y + 20, "x+", {
    count: 8,
    len: 200,
    wide: 165,
    gap: (i) => 95 + i * 5,
    rise: () => 22,
    lat: (i) => Math.sin(i * 1.1) * 75,
    edge: 0xffffff,
  });

  const fx = c.x + c.half + 320, fy = c.y + 22, fz = c.z;
  deck(fx, fz, 540, 540, fy, "finish", 0xffd166);
  addSign(w, fx * S, (fy + 280) * S, fz * S, "CHEGADA!", "BHOP ASCENT COMPLETA!", "#ffd166", FACING["x+"], 13);
  checkpoints.push({ p: new T.Vector3(fx * S, fy * S + 1.5, fz * S), label: "CHEGADA · TOPO DA TORRE", action: "combo" });

  // Merge all geometry by material -> ONLY 4 DRAW CALLS FOR THE ENTIRE 6-STAGE MAP!
  const mats = {
    deck: new T.MeshLambertMaterial({ color: 0x1b2436 }),
    alt: new T.MeshLambertMaterial({ color: 0x242042 }),
    check: new T.MeshLambertMaterial({ color: 0x15362d }),
    finish: new T.MeshLambertMaterial({ color: 0x3b2c12 }),
  };
  for (const [k, geos] of Object.entries(matGeos)) {
    if (!geos.length) continue;
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (merged) {
      const m = new T.Mesh(merged, mats[k]);
      w.root.add(m);
      w.surfaces.push(m);
    }
  }

  // Batch all neon edges into a single wireframe strip InstancedMesh (1 draw call!)
  if (neonStrips.length) {
    const stripGeo = new T.BoxGeometry(1, 0.08, 1);
    const stripMat = new T.MeshBasicMaterial({ color: 0xffffff });
    const inst = new T.InstancedMesh(stripGeo, stripMat, neonStrips.length);
    const d = new T.Object3D();
    const col = new T.Color();
    for (let i = 0; i < neonStrips.length; i++) {
      const s = neonStrips[i];
      d.position.set(s.x, s.y, s.z);
      d.scale.set(s.sx, 1, s.sz);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
      inst.setColorAt(i, col.setHex(s.color));
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    w.root.add(inst);
  }

  // Cyber void floor grid far below
  const grid = new T.GridHelper(320, 40, 0x8b7dff, 0x2d1e54);
  grid.position.set(fx * S * 0.4, -14, fz * S * 0.4);
  w.root.add(grid);

  finalizeCourseCollision(w, collisionGeos);

  w.spawns = [new T.Vector3(-580 * S, 0.25, 0)];
  w.spawnYaw = -Math.PI / 2; // Facing +X toward START
  w.courseSpawn = new T.Vector3(-580 * S, 0.25, 0);
  w.courseYaw = -Math.PI / 2;
  w.trainingSpawn = new T.Vector3(-580 * S, 0.25, 0);
  w.trainingYaw = -Math.PI / 2;
  w.trainingTargets = checkpoints.slice(0, 4).map((cPt) => cPt.p.clone());
  w.voidStartY = -12;
  w.voidSeconds = 0.04;
  w.aiBounds = { x: 220, z: 220 };
  w.checkpoints = checkpoints;

  const ringMat = new T.MeshBasicMaterial({ color: 0xffd166 });
  w.rings = w.checkpoints.map((cPt) => {
    const r = new T.Mesh(new T.TorusGeometry(2.2, 0.14, 6, 24), ringMat);
    r.position.copy(cPt.p);
    r.visible = false;
    w.root.add(r);
    return r;
  });
  w.regions = [["INÍCIO", -520 * S, 0, 0], ["TOPO", fx * S, fy * S, fz * S]];
}

export const SURF_BHOP_MAP_IDS = Object.freeze(["surf_nebula", "bhop_hyperion"]);

export function buildSurfBhopMap(w, id) {
  if (id === "surf_nebula") buildSurfNebula(w);
  else if (id === "bhop_hyperion") buildBhopHyperion(w);
}
