import * as T from "../../vendor/three.module.js";
import { mergeGeometries } from "../../vendor/BufferGeometryUtils.js";

const texCache = new Map();

function makeTileTexture(key, drawFn, repeatX = 1, repeatY = 1) {
  const ck = `${key}_${repeatX}_${repeatY}`;
  if (texCache.has(ck)) return texCache.get(ck);
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  drawFn(ctx, 256);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = T.SRGBColorSpace;
  texCache.set(ck, tex);
  return tex;
}

function devTileTex(bg, line, rx = 4, ry = 4) {
  return makeTileTexture(`dev_${bg}_${line}`, (ctx, s) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = line;
    ctx.lineWidth = 4;
    for (let i = 0; i <= s; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    for (let i = 32; i < s; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
  }, rx, ry);
}

function checkerTex(rx = 8, ry = 8) {
  return makeTileTexture("checker_bw", (ctx, s) => {
    const step = s / 4;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#121318" : "#d8d6df";
        ctx.fillRect(x * step, y * step, step, step);
      }
    }
  }, rx, ry);
}

function woodPlanksTex(rx = 4, ry = 4) {
  return makeTileTexture("wood_planks", (ctx, s) => {
    ctx.fillStyle = "#c46b29";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = (y / 32) % 2 ? "#b55e20" : "#cf7632";
      ctx.fillRect(0, y, s, 30);
      ctx.fillStyle = "#4d2509";
      ctx.fillRect(0, y + 30, s, 2);
      const off = ((y / 32) % 2) * 64;
      for (let x = off; x < s; x += 128) ctx.fillRect(x, y, 2, 32);
    }
  }, rx, ry);
}

function sandstoneTex(rx = 4, ry = 4) {
  return makeTileTexture("sand_temple", (ctx, s) => {
    ctx.fillStyle = "#8a6d46";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 64) {
      const off = ((y / 64) % 2) * 64;
      for (let x = -off; x < s; x += 128) {
        ctx.fillStyle = ((x + y) / 64) % 2 ? "#9c7c52" : "#7d613d";
        ctx.fillRect(x + 2, y + 2, 124, 60);
      }
    }
  }, rx, ry);
}

function whiteBrickTex(rx = 4, ry = 4) {
  return makeTileTexture("white_brick", (ctx, s) => {
    ctx.fillStyle = "#b5bec4";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      const off = ((y / 32) % 2) * 32;
      for (let x = -off; x < s; x += 64) {
        ctx.fillStyle = "#cdd6dc";
        ctx.fillRect(x + 2, y + 2, 60, 28);
      }
    }
  }, rx, ry);
}

function makeStageWallSign(title, sub, numBadge, colorHex, bgHex = "#0c101b") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 224;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 224);
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 208);
  ctx.fillStyle = colorHex;
  ctx.font = "bold 110px Arial, sans-serif";
  ctx.fillText(String(numBadge), 28, 145);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 38px Arial, sans-serif";
  ctx.fillText(title, 130, 96);
  ctx.fillStyle = "#cfe2f5";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(sub, 132, 142);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function addWallSign(w, x, y, z, title, sub, badge, colorHex, rotY = Math.PI, width = 11) {
  const tex = makeStageWallSign(title, sub, badge, colorHex);
  w.detailTextures = w.detailTextures || [];
  w.detailTextures.push(tex);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, width * 0.43),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  w.root.add(mesh);
}

function addPortalGate(w, pos, dest, destYaw, label, color, isLoop = false) {
  const frame = new T.Mesh(
    new T.TorusGeometry(2.6, 0.22, 6, 24),
    new T.MeshBasicMaterial({ color }),
  );
  frame.position.set(pos[0], pos[1] + 2.4, pos[2]);
  const core = new T.Mesh(
    new T.CircleGeometry(2.35, 20),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.38, side: T.DoubleSide }),
  );
  core.position.copy(frame.position);
  w.root.add(frame, core);
  w.teleporters.push({
    from: new T.Vector3(pos[0], pos[1] + 2.0, pos[2]),
    radius: 3.4,
    to: new T.Vector3(...dest),
    yaw: destYaw,
    label,
    isLoop,
    stageIndex: w.teleporters.length + 1,
  });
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

  // Basic planar UVs so Source tile textures tile super crisply along every surf slope!
  const len = Math.max(1, dir.length());
  const sideSpan = Math.hypot(halfWidth, height);
  const uvs = [];
  for (let i = 0; i < 8; i++) {
    const isEnd = i >= 6;
    if (!isEnd) {
      const repZ = len / 6;
      const repX = sideSpan / 6;
      uvs.push(0, 0, repX, repZ, repX, 0);
      uvs.push(0, 0, 0, repZ, repX, repZ);
      i++;
    } else {
      uvs.push(0, 0, 1, 0, 0.5, 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(verts.length / 3 * 2), 2));
  // Compute clean world-space triplanar UVs on all vertices
  const uvArr = geo.attributes.uv.array;
  for (let i = 0; i < verts.length; i += 3) {
    const vx = verts[i], vy = verts[i + 1], vz = verts[i + 2];
    const idx = (i / 3) * 2;
    uvArr[idx] = (vx + vz) * 0.08;
    uvArr[idx + 1] = (vy + vz * 0.5) * 0.08;
  }
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, mat);
  return { mesh, geo };
}

function addBoxMesh(w, collisionGeos, x, y, z, sx, sy, sz, mat, solid = true) {
  const geo = new T.BoxGeometry(sx, sy, sz);
  geo.translate(x, y, z);
  const mesh = new T.Mesh(geo, mat);
  w.root.add(mesh);
  if (solid) {
    w.surfaces.push(mesh);
    collisionGeos.push(geo.clone());
  }
  return mesh;
}

function addStageDeck(w, collisionGeos, x, y, z, sx, sz, mat, trimColor) {
  addBoxMesh(w, collisionGeos, x, y - 0.7, z, sx, 1.4, sz, mat, true);
  if (trimColor != null) {
    const trim = new T.Mesh(
      new T.BoxGeometry(sx + 0.25, 0.12, sz + 0.25),
      new T.MeshBasicMaterial({ color: trimColor }),
    );
    trim.position.set(x, y + 0.04, z);
    w.root.add(trim);
  }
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
   8 DISTINCT BIOMES FOR BOTH SURF & BHOP (TELEPORTS & LOOPING)
   Inspired directly by classic CS Surf/Bhop servers shown in video!
   Zero lag: clean batched collision + lightweight Lambert materials!
   ============================================================ */
const LEVELS = [
  { name: "1 · AZULEJO CLÁSSICO", accent: 0xff3b30, accentHex: "#ff4f45", floor: "checker", wall: "devWhite", ramp: "devRed", pad: "devBlue", enclosed: true },
  { name: "2 · VALE DE MADEIRA", accent: 0xffa63d, accentHex: "#ffa63d", floor: "water", wall: "stoneValley", ramp: "wood", pad: "wood", enclosed: false },
  { name: "3 · TEMPLO DE AREIA", accent: 0xffca63, accentHex: "#ffca63", floor: "sand", wall: "sand", ramp: "goldSand", pad: "sand", enclosed: true },
  { name: "4 · FASE DO NÚMERO 4", accent: 0x39ff7a, accentHex: "#39ff7a", floor: "whiteBrick", wall: "whiteBrick", ramp: "devGreen", pad: "devCyan", enclosed: true },
  { name: "5 · FORJA VULCÂNICA", accent: 0xff6229, accentHex: "#ff6229", floor: "lava", wall: "obsidian", ramp: "devOrange", pad: "obsidian", enclosed: false },
  { name: "6 · ESTAÇÃO ORBITAL", accent: 0x64d8ff, accentHex: "#64d8ff", floor: "space", wall: "devBlue", ramp: "devCyan", pad: "devBlue", enclosed: false },
  { name: "7 · SYNTHWAVE NEON", accent: 0xe04fff, accentHex: "#e04fff", floor: "devPurple", wall: "devPurple", ramp: "devMagenta", pad: "devPurple", enclosed: true },
  { name: "8 · SANTUÁRIO FINAL", accent: 0xffd166, accentHex: "#ffd166", floor: "checker", wall: "goldSand", ramp: "devGold", pad: "devGold", enclosed: false },
];

function levelMats(lvl, w) {
  const getTex = (name, rx = 4, ry = 4) => {
    let t = null;
    if (name === "checker") t = checkerTex(rx, ry);
    else if (name === "devWhite") t = devTileTex("#88809c", "#d9d4eb", rx, ry);
    else if (name === "devRed") t = devTileTex("#a81c1c", "#ff6659", rx, ry);
    else if (name === "devBlue") t = devTileTex("#143fa3", "#5ea4ff", rx, ry);
    else if (name === "devGreen") t = devTileTex("#176e35", "#52ff88", rx, ry);
    else if (name === "devCyan") t = devTileTex("#126b73", "#5ef2df", rx, ry);
    else if (name === "devOrange") t = devTileTex("#9c3e12", "#ff914d", rx, ry);
    else if (name === "devPurple") t = devTileTex("#2b154d", "#9a5cff", rx, ry);
    else if (name === "devMagenta") t = devTileTex("#6e145e", "#ff5ce1", rx, ry);
    else if (name === "devGold") t = devTileTex("#8c6a1b", "#ffd566", rx, ry);
    else if (name === "wood") t = woodPlanksTex(rx, ry);
    else if (name === "sand" || name === "goldSand") t = sandstoneTex(rx, ry);
    else if (name === "whiteBrick") t = whiteBrickTex(rx, ry);
    else if (name === "stoneValley") t = devTileTex("#4c575e", "#363e42", rx, ry);
    else if (name === "obsidian") t = devTileTex("#1b1921", "#3a2926", rx, ry);
    if (t && w.detailTextures) w.detailTextures.push(t);
    return t;
  };
  return {
    ramp: new T.MeshLambertMaterial({ map: getTex(lvl.ramp, 3, 3) }),
    pad: new T.MeshLambertMaterial({ map: getTex(lvl.pad, 2, 2) }),
    wall: new T.MeshLambertMaterial({ map: getTex(lvl.wall, 8, 4) }),
    floor: new T.MeshLambertMaterial({
      color: lvl.floor === "lava" ? 0xff451a : lvl.floor === "water" ? 0x20547a : lvl.floor === "space" ? 0x0b1326 : 0xffffff,
      map: ["lava", "water", "space"].includes(lvl.floor) ? null : getTex(lvl.floor, 10, 10),
    }),
  };
}

/* ============================================================
   SURF NEBULA — 8 MULTI-BIOME TELEPORT STAGES (INFINITE LOOP!)
   ============================================================ */
export function buildSurfNebula(w) {
  w.mapAnimated = [];
  w.teleporters = [];
  w.stageZones = [];
  const collisionGeos = [];
  const checkpoints = [];

  for (let lv = 0; lv < LEVELS.length; lv++) {
    const lvl = LEVELS[lv];
    const mats = levelMats(lvl, w);
    const ox = lv * 320; // 320m horizontal separation so each level is its own isolated mini-world!
    const oy = 18;
    const oz = 0;

    // Start stage pad for this Level
    addStageDeck(w, collisionGeos, ox, oy, oz, 15, 15, mats.pad, lvl.accent);
    addWallSign(w, ox, oy + 5.2, oz + 12, lvl.name, "DESLIZE NA RAMPA E ENTRE NO PORTAL DE TELEPORTE", lv + 1, lvl.accentHex, Math.PI, 13);

    // 2 long smooth 45-degree surf ramps in each level leading cleanly to the Exit Teleport Stage!
    const r1Start = [ox, oy - 5, oz + 14];
    const r1End = [ox - (lv % 2 ? -10 : 10), oy - 13, oz + 64];
    const r2Start = [ox - (lv % 2 ? -2 : 2), oy - 14, oz + 70];
    const r2End = [ox, oy - 21, oz + 120];

    for (const [st, en] of [[r1Start, r1End], [r2Start, r2End]]) {
      const { mesh, geo } = makeWedgeMesh(st, en, 8.2, 7.6, mats.ramp);
      w.root.add(mesh);
      w.surfaces.push(mesh);
      collisionGeos.push(geo.clone());
    }

    // Enclosed room walls/ceiling for indoor levels (matching Goularte's surf_rookie / temple / white brick visuals!)
    if (lvl.enclosed) {
      addBoxMesh(w, collisionGeos, ox - 32, oy - 6, oz + 65, 1.5, 42, 155, mats.wall, false);
      addBoxMesh(w, collisionGeos, ox + 32, oy - 6, oz + 65, 1.5, 42, 155, mats.wall, false);
      addBoxMesh(w, collisionGeos, ox, oy - 27, oz + 65, 65, 1.5, 155, mats.floor, false);
      addBoxMesh(w, collisionGeos, ox, oy + 15, oz + 65, 65, 1.5, 155, mats.wall, false);
    } else {
      // Open scenic valley / lava / sky deck below
      addBoxMesh(w, collisionGeos, ox, oy - 26, oz + 65, 84, 1.0, 165, mats.floor, false);
    }

    // Exit flat platform at the end of Level `lv`
    const exitPos = [ox, oy - 22, oz + 132];
    addStageDeck(w, collisionGeos, exitPos[0], exitPos[1], exitPos[2], 18, 18, mats.pad, lvl.accent);

    // Teleport portal -> sends player smoothly to next Level (or loops Stage 8 -> Stage 1!)
    const nextLv = (lv + 1) % LEVELS.length;
    const nextOx = nextLv * 320;
    addPortalGate(
      w,
      [exitPos[0], exitPos[1], exitPos[2] + 4],
      [nextOx, oy + 0.3, oz],
      Math.PI,
      nextLv === 0 ? "VOLTA COMPLETA! RECOMEÇANDO LEVEL 1" : `TELEPORTE → ${LEVELS[nextLv].name}`,
      lvl.accent,
      nextLv === 0,
    );

    w.stageZones.push({
      index: lv,
      name: lvl.name,
      minX: ox - 50,
      maxX: ox + 50,
      fallY: oy - 24,
      respawn: new T.Vector3(ox, oy + 0.3, oz),
      yaw: Math.PI,
    });
    checkpoints.push({ p: new T.Vector3(exitPos[0], exitPos[1] + 2.0, exitPos[2] + 4), label: lvl.name, action: "combo" });
  }

  finalizeCourseCollision(w, collisionGeos);

  w.spawns = [new T.Vector3(0, 18.3, 0)];
  w.spawnYaw = Math.PI;
  w.courseSpawn = new T.Vector3(0, 18.3, 0);
  w.courseYaw = Math.PI;
  w.trainingSpawn = new T.Vector3(0, 18.3, 0);
  w.trainingYaw = Math.PI;
  w.trainingTargets = checkpoints.slice(0, 7).map((c) => c.p.clone());
  w.voidStartY = -30;
  w.voidSeconds = 0.04;
  w.aiBounds = { x: 2600, z: 220 };
  w.checkpoints = checkpoints;
  w.rings = [];
  w.regions = LEVELS.map((l, i) => [l.name, i * 320, 18, 0]);
}

/* ============================================================
   BHOP HYPERION — 8 MULTI-BIOME TELEPORT STAGES (INFINITE LOOP!)
   Different rooms & outdoor worlds (Checker Tile, Wood Valley,
   Egyptian Temple, White Brick #4, Volcanic, Orbital, Synthwave, Gold!)
   ============================================================ */
export function buildBhopHyperion(w) {
  w.mapAnimated = [];
  w.teleporters = [];
  w.stageZones = [];
  const collisionGeos = [];
  const checkpoints = [];

  for (let lv = 0; lv < LEVELS.length; lv++) {
    const lvl = LEVELS[lv];
    const mats = levelMats(lvl, w);
    const ox = lv * 320;
    const oy = 10;
    const oz = 0;

    // Start stage pad
    addStageDeck(w, collisionGeos, ox, oy, oz, 14, 14, mats.pad, lvl.accent);
    addWallSign(w, ox, oy + 4.8, oz + 12, lvl.name, "SEGURE ESPAÇO + A/D COM O MOUSE · ENTER NO PORTAL", lv + 1, lvl.accentHex, Math.PI, 12);

    // 11 varied bhop blocks per stage (easy entry -> rhythmic zigzag curves -> final portal deck!)
    let curZ = oz + 12;
    for (let bIdx = 0; bIdx < 11; bIdx++) {
      const gap = 3.2 + (bIdx % 3) * 0.65;
      const bLen = bIdx < 3 ? 5.2 : 4.4;
      const bWide = bIdx < 3 ? 6.2 : 5.0;
      const lat = bIdx < 2 ? 0 : Math.sin((bIdx + lv) * 1.15) * (3.5 + (lv % 3) * 0.9);
      const yStep = oy + bIdx * 0.35;
      curZ += gap + bLen;
      addStageDeck(w, collisionGeos, ox + lat, yStep, curZ, bWide, bLen, mats.ramp, lvl.accent);
    }

    // Enclosed/Scenic framing per level
    if (lvl.enclosed) {
      addBoxMesh(w, collisionGeos, ox - 24, oy + 4, oz + 65, 1.5, 28, 165, mats.wall, false);
      addBoxMesh(w, collisionGeos, ox + 24, oy + 4, oz + 65, 1.5, 28, 165, mats.wall, false);
      addBoxMesh(w, collisionGeos, ox, oy - 10, oz + 65, 50, 1.5, 165, mats.floor, false);
      addBoxMesh(w, collisionGeos, ox, oy + 18, oz + 65, 50, 1.5, 165, mats.wall, false);
    } else {
      addBoxMesh(w, collisionGeos, ox, oy - 10, oz + 65, 76, 1.0, 165, mats.floor, false);
    }

    // Exit portal platform
    const endY = oy + 11 * 0.35;
    const endZ = curZ + 9;
    addStageDeck(w, collisionGeos, ox, endY, endZ, 16, 16, mats.pad, lvl.accent);

    const nextLv = (lv + 1) % LEVELS.length;
    const nextOx = nextLv * 320;
    addPortalGate(
      w,
      [ox, endY, endZ + 3],
      [nextOx, oy + 0.3, oz],
      Math.PI,
      nextLv === 0 ? "VOLTA COMPLETA! RECOMEÇANDO LEVEL 1" : `TELEPORTE → ${LEVELS[nextLv].name}`,
      lvl.accent,
      nextLv === 0,
    );

    w.stageZones.push({
      index: lv,
      name: lvl.name,
      minX: ox - 45,
      maxX: ox + 45,
      fallY: oy - 6,
      respawn: new T.Vector3(ox, oy + 0.3, oz),
      yaw: Math.PI,
    });
    checkpoints.push({ p: new T.Vector3(ox, endY + 2.0, endZ + 3), label: lvl.name, action: "combo" });
  }

  finalizeCourseCollision(w, collisionGeos);

  w.spawns = [new T.Vector3(0, 10.3, 0)];
  w.spawnYaw = Math.PI;
  w.courseSpawn = new T.Vector3(0, 10.3, 0);
  w.courseYaw = Math.PI;
  w.trainingSpawn = new T.Vector3(0, 10.3, 0);
  w.trainingYaw = Math.PI;
  w.trainingTargets = checkpoints.slice(0, 7).map((c) => c.p.clone());
  w.voidStartY = -20;
  w.voidSeconds = 0.04;
  w.aiBounds = { x: 2600, z: 220 };
  w.checkpoints = checkpoints;
  w.rings = [];
  w.regions = LEVELS.map((l, i) => [l.name, i * 320, 10, 0]);
}

export const SURF_BHOP_MAP_IDS = Object.freeze(["surf_nebula", "bhop_hyperion"]);

export function buildSurfBhopMap(w, id) {
  if (id === "surf_nebula") buildSurfNebula(w);
  else if (id === "bhop_hyperion") buildBhopHyperion(w);
}
