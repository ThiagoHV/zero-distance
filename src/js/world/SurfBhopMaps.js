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
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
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
    ctx.fillStyle = "#c86d28";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = (y / 32) % 2 ? "#b85f1f" : "#d47934";
      ctx.fillRect(0, y, s, 30);
      ctx.fillStyle = "#4d2408";
      ctx.fillRect(0, y + 30, s, 2);
      const off = ((y / 32) % 2) * 64;
      for (let x = off; x < s; x += 128) ctx.fillRect(x, y, 2, 32);
    }
  }, rx, ry);
}

function sandstoneTex(rx = 4, ry = 4) {
  return makeTileTexture("sand_temple", (ctx, s) => {
    ctx.fillStyle = "#8f7148";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 64) {
      const off = ((y / 64) % 2) * 64;
      for (let x = -off; x < s; x += 128) {
        ctx.fillStyle = ((x + y) / 64) % 2 ? "#a38255" : "#80633e";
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
        ctx.fillStyle = "#d0d9df";
        ctx.fillRect(x + 2, y + 2, 60, 28);
      }
    }
  }, rx, ry);
}

function hazardTex(rx = 4, ry = 4) {
  return makeTileTexture("hazard_steel", (ctx, s) => {
    ctx.fillStyle = "#2d333b";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "#e0a92b";
    for (let i = -s; i < s * 2; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 20, 0);
      ctx.lineTo(i - 40, s);
      ctx.lineTo(i - 60, s);
      ctx.closePath();
      ctx.fill();
    }
  }, rx, ry);
}

function marbleTex(rx = 4, ry = 4) {
  return makeTileTexture("marble_gold", (ctx, s) => {
    ctx.fillStyle = "#dad5cb";
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = "#b5a68c";
    ctx.lineWidth = 3;
    for (let i = 0; i <= s; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
  }, rx, ry);
}

function makeStageWallSign(title, sub, numBadge, colorHex, bgHex = "#0b0f19") {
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
  ctx.font = "bold 96px Arial, sans-serif";
  ctx.fillText(String(numBadge), 24, 142);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px Arial, sans-serif";
  ctx.fillText(title, 142, 98);
  ctx.fillStyle = "#cfe2f5";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(sub, 142, 142);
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

function addPortalGate(w, pos, dest, destYaw, label, color, isLoop = false, stageIndex = 0) {
  const frame = new T.Mesh(
    new T.TorusGeometry(3.0, 0.26, 6, 22),
    new T.MeshBasicMaterial({ color }),
  );
  frame.position.set(pos[0], pos[1] + 2.7, pos[2]);
  const core = new T.Mesh(
    new T.CircleGeometry(2.75, 18),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.36, side: T.DoubleSide }),
  );
  core.position.copy(frame.position);
  w.root.add(frame, core);
  w.teleporters.push({
    from: new T.Vector3(pos[0], pos[1] + 2.2, pos[2]),
    radius: 4.5,
    to: new T.Vector3(...dest),
    yaw: destYaw,
    label,
    isLoop,
    stageIndex,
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

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  const uvArr = new Float32Array((verts.length / 3) * 2);
  for (let i = 0; i < verts.length; i += 3) {
    const vx = verts[i], vy = verts[i + 1], vz = verts[i + 2];
    const idx = (i / 3) * 2;
    uvArr[idx] = (vx + vz) * 0.08;
    uvArr[idx + 1] = (vy + vz * 0.5) * 0.08;
  }
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvArr, 2));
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

function addStageProps(w, ox, oy, oz, lvl) {
  const propMat = new T.MeshLambertMaterial({ color: lvl.propColor || lvl.accent });
  const glowMat = new T.MeshBasicMaterial({ color: lvl.accent });

  if (lvl.decor === "torii") {
    for (const zOff of [35, 85]) {
      const p1 = new T.Mesh(new T.CylinderGeometry(0.6, 0.7, 16, 6), propMat);
      p1.position.set(ox - 13, oy - 4, oz + zOff);
      const p2 = p1.clone(); p2.position.x = ox + 13;
      const top = new T.Mesh(new T.BoxGeometry(30, 1.5, 1.8), propMat);
      top.position.set(ox, oy + 4.5, oz + zOff);
      const sub = new T.Mesh(new T.BoxGeometry(26, 0.9, 1.2), glowMat);
      sub.position.set(ox, oy + 2.2, oz + zOff);
      w.root.add(p1, p2, top, sub);
    }
  } else if (lvl.decor === "arches") {
    for (const zOff of [36, 78, 114]) {
      const arch = new T.Mesh(new T.TorusGeometry(15, 1.1, 6, 16, Math.PI), propMat);
      arch.position.set(ox, oy - 10, oz + zOff);
      w.root.add(arch);
    }
  } else if (lvl.decor === "crystals") {
    const geo = new T.ConeGeometry(1.8, 10, 5);
    const inst = new T.InstancedMesh(geo, glowMat, 12);
    const d = new T.Object3D();
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      d.position.set(ox + side * 20, oy - 12 + (i % 3) * 3, oz + 18 + i * 10);
      d.rotation.set(0, i, -side * 0.35);
      d.scale.setScalar(0.8 + (i % 3) * 0.35);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    w.root.add(inst);
  } else if (lvl.decor === "pillars") {
    const pGeo = new T.CylinderGeometry(1.1, 1.3, 24, 7);
    const capGeo = new T.BoxGeometry(2.6, 0.8, 2.6);
    const pInst = new T.InstancedMesh(pGeo, propMat, 10);
    const cInst = new T.InstancedMesh(capGeo, glowMat, 10);
    const d = new T.Object3D();
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const px = ox + side * 19;
      const pz = oz + 18 + Math.floor(i / 2) * 24;
      d.position.set(px, oy - 8, pz);
      d.rotation.set(0, 0, 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      pInst.setMatrixAt(i, d.matrix);
      d.position.set(px, oy + 4.4, pz);
      d.updateMatrix();
      cInst.setMatrixAt(i, d.matrix);
    }
    pInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    w.root.add(pInst, cInst);
  } else if (lvl.decor === "synthSun") {
    const sun = new T.Mesh(new T.CircleGeometry(18, 24), new T.MeshBasicMaterial({ color: 0xff5ce1, side: T.DoubleSide }));
    sun.position.set(ox, oy + 2, oz + 150);
    w.root.add(sun);
  } else if (lvl.decor === "rings") {
    for (const zOff of [35, 72, 108]) {
      const ring = new T.Mesh(new T.TorusGeometry(16, 0.42, 6, 24), glowMat);
      ring.position.set(ox, oy - 6, oz + zOff);
      w.root.add(ring);
    }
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
   16 UNIQUE THEMED LEVELS (380m APART -> ZERO-LAG FRUSTUM CULLING!)
   Each level has bespoke textures, architecture, and multiple routes!
   ============================================================ */
const LEVELS_16 = [
  { name: "AZULEJO CLÁSSICO", accent: 0xff3b30, accentHex: "#ff4f45", floor: "checker", wall: "devWhite", ramp: "devRed", pad: "devBlue", enclosed: true, decor: "rings", split: false },
  { name: "VALE DE MADEIRA", accent: 0xffa63d, accentHex: "#ffa63d", floor: "water", wall: "stoneValley", ramp: "wood", pad: "wood", enclosed: false, decor: "arches", propColor: 0x5c666d, split: true },
  { name: "TEMPLO EGÍPCIO", accent: 0xffca63, accentHex: "#ffca63", floor: "sand", wall: "sand", ramp: "goldSand", pad: "sand", enclosed: true, decor: "pillars", propColor: 0x99794c, split: false },
  { name: "TIJOLO NEON #4", accent: 0x39ff7a, accentHex: "#39ff7a", floor: "whiteBrick", wall: "whiteBrick", ramp: "devGreen", pad: "devCyan", enclosed: true, decor: "rings", split: true },
  { name: "CÂNION VERMELHO", accent: 0xff7854, accentHex: "#ff7854", floor: "canyon", wall: "canyon", ramp: "devOrange", pad: "canyon", enclosed: false, decor: "arches", propColor: 0x9c4830, split: false },
  { name: "FORJA VULCÂNICA", accent: 0xff5a1f, accentHex: "#ff5a1f", floor: "lava", wall: "obsidian", ramp: "devOrange", pad: "obsidian", enclosed: false, decor: "pillars", propColor: 0x261d1c, split: true },
  { name: "CAVERNA DE GELO", accent: 0x74d4ff, accentHex: "#74d4ff", floor: "ice", wall: "ice", ramp: "devCyan", pad: "ice", enclosed: true, decor: "crystals", split: false },
  { name: "JARDIM SAKURA", accent: 0xff7eb9, accentHex: "#ff7eb9", floor: "water", wall: "sakura", ramp: "wood", pad: "sakura", enclosed: false, decor: "torii", propColor: 0xb8252a, split: true },
  { name: "ESTAÇÃO ORBITAL", accent: 0x64d8ff, accentHex: "#64d8ff", floor: "space", wall: "devBlue", ramp: "devCyan", pad: "devBlue", enclosed: false, decor: "rings", split: false },
  { name: "SYNTHWAVE NEON", accent: 0xe04fff, accentHex: "#e04fff", floor: "devPurple", wall: "devPurple", ramp: "devMagenta", pad: "devPurple", enclosed: true, decor: "synthSun", split: true },
  { name: "AQUEDUTO ROMANO", accent: 0xf4c86a, accentHex: "#f4c86a", floor: "water", wall: "marble", ramp: "marble", pad: "marble", enclosed: false, decor: "arches", propColor: 0xd9d2c5, split: false },
  { name: "SELVA ESMERALDA", accent: 0x52f7b8, accentHex: "#52f7b8", floor: "water", wall: "jungle", ramp: "devGreen", pad: "jungle", enclosed: false, decor: "pillars", propColor: 0x2b5734, split: true },
  { name: "FÁBRICA INDUSTRIAL", accent: 0xf0be42, accentHex: "#f0be42", floor: "obsidian", wall: "hazard", ramp: "hazard", pad: "obsidian", enclosed: true, decor: "pillars", propColor: 0x3b444f, split: false },
  { name: "PALÁCIO DE CRISTAL", accent: 0x9cf0ff, accentHex: "#9cf0ff", floor: "marble", wall: "marble", ramp: "devCyan", pad: "marble", enclosed: true, decor: "crystals", split: true },
  { name: "ILHAS NAS NUVENS", accent: 0xb8f2ff, accentHex: "#b8f2ff", floor: "clouds", wall: "devWhite", ramp: "devBlue", pad: "devWhite", enclosed: false, decor: "rings", split: true },
  { name: "SANTUÁRIO DOURADO", accent: 0xffd166, accentHex: "#ffd166", floor: "checker", wall: "goldSand", ramp: "devGold", pad: "devGold", enclosed: false, decor: "arches", propColor: 0xd4a438, split: true },
];

function levelMats(lvl, w) {
  const getTex = (name, rx = 4, ry = 4) => {
    let t = null;
    if (name === "checker") t = checkerTex(rx, ry);
    else if (name === "devWhite") t = devTileTex("#8c84a1", "#e0dbf2", rx, ry);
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
    else if (name === "hazard") t = hazardTex(rx, ry);
    else if (name === "marble") t = marbleTex(rx, ry);
    else if (name === "stoneValley") t = devTileTex("#4c575e", "#363e42", rx, ry);
    else if (name === "obsidian") t = devTileTex("#1b1921", "#3a2926", rx, ry);
    else if (name === "canyon") t = devTileTex("#964a32", "#c76c4a", rx, ry);
    else if (name === "ice") t = devTileTex("#5e9cc2", "#c2ebff", rx, ry);
    else if (name === "sakura") t = devTileTex("#59324a", "#ffa6cf", rx, ry);
    else if (name === "jungle") t = devTileTex("#2a4d34", "#55a86a", rx, ry);
    if (t && w.detailTextures) w.detailTextures.push(t);
    return t;
  };
  const solidFloors = { lava: 0xff451a, water: 0x1e5c82, space: 0x0a1326, clouds: 0xd8ecf5 };
  return {
    ramp: new T.MeshLambertMaterial({ map: getTex(lvl.ramp, 3, 3) }),
    pad: new T.MeshLambertMaterial({ map: getTex(lvl.pad, 2, 2) }),
    wall: new T.MeshLambertMaterial({ map: getTex(lvl.wall, 8, 4) }),
    floor: new T.MeshLambertMaterial({
      color: solidFloors[lvl.floor] ?? 0xffffff,
      map: solidFloors[lvl.floor] ? null : getTex(lvl.floor, 10, 10),
    }),
  };
}

/* ============================================================
   1. SURF NEBULA — 16 BIOMAS COM TELEPORTES + ROTAS BIFURCADAS
   ============================================================ */
export function buildSurfNebula(w) {
  w.isSurfMap = true;
  w.mapAnimated = [];
  w.teleporters = [];
  w.stageZones = [];
  const collisionGeos = [];
  const checkpoints = [];

  for (let lv = 0; lv < LEVELS_16.length; lv++) {
    const lvl = LEVELS_16[lv];
    const mats = levelMats(lvl, w);
    const ox = lv * 380;
    const oy = 20;
    const oz = 0;

    addStageDeck(w, collisionGeos, ox, oy, oz, 16, 16, mats.pad, lvl.accent);
    addWallSign(w, ox, oy + 9.2, oz + 18, lvl.name, lvl.split ? "2 ROTAS PARALELAS · ESCOLHA ESQUERDA OU DIREITA" : "CAIA NA RAMPA 45° E SEGURE A OU D", lv + 1, lvl.accentHex, Math.PI, 14);
    addStageProps(w, ox, oy, oz, lvl);

    if (lvl.split) {
      // Entry ridges sit 1.0m below deck (oy - 8.8 + 7.8 = oy - 1.0) so players drop cleanly onto either slope
      const ramps = [
        [[ox - 10.5, oy - 8.8, oz + 11], [ox - 13.5, oy - 15.0, oz + 60]],
        [[ox + 10.5, oy - 8.8, oz + 11], [ox + 13.5, oy - 15.0, oz + 60]],
        [[ox - 12.0, oy - 16.5, oz + 66], [ox - 5.5, oy - 23.0, oz + 118]],
        [[ox + 12.0, oy - 16.5, oz + 66], [ox + 5.5, oy - 23.0, oz + 118]],
      ];
      for (const [st, en] of ramps) {
        const { mesh, geo } = makeWedgeMesh(st, en, 8.2, 7.8, mats.ramp);
        w.root.add(mesh);
        w.surfaces.push(mesh);
        collisionGeos.push(geo.clone());
      }
    } else {
      const dir = lv % 2 ? 1 : -1;
      // Offset ramp 1 center so walking straight forward drops directly onto its smooth 45° face
      const ramps = [
        [[ox - dir * 5.2, oy - 8.8, oz + 11], [ox + dir * 2.0, oy - 14.2, oz + 54]],
        [[ox + dir * 6.5, oy - 16.5, oz + 58], [ox - dir * 2.5, oy - 21.5, oz + 100]],
        [[ox - dir * 5.5, oy - 23.0, oz + 104], [ox, oy - 26.5, oz + 134]],
      ];
      for (const [st, en] of ramps) {
        const { mesh, geo } = makeWedgeMesh(st, en, 8.4, 7.8, mats.ramp);
        w.root.add(mesh);
        w.surfaces.push(mesh);
        collisionGeos.push(geo.clone());
      }
    }

    if (lvl.enclosed) {
      addBoxMesh(w, collisionGeos, ox - 36, oy - 8, oz + 74, 1.5, 48, 184, mats.wall, false);
      addBoxMesh(w, collisionGeos, ox + 36, oy - 8, oz + 74, 1.5, 48, 184, mats.wall, false);
      addBoxMesh(w, collisionGeos, ox, oy - 33, oz + 74, 74, 1.5, 184, mats.floor, false);
      addBoxMesh(w, collisionGeos, ox, oy + 17, oz + 74, 74, 1.5, 184, mats.wall, false);
    } else {
      addBoxMesh(w, collisionGeos, ox, oy - 32, oz + 74, 100, 1.0, 190, mats.floor, false);
    }

    const exitZ = lvl.split ? oz + 132 : oz + 144;
    const exitY = lvl.split ? oy - 23.5 : oy - 24.0;
    const exitPos = [ox, exitY, exitZ];
    addStageDeck(w, collisionGeos, exitPos[0], exitPos[1], exitPos[2], 24, 24, mats.pad, lvl.accent);

    const nextLv = (lv + 1) % LEVELS_16.length;
    const nextOx = nextLv * 380;
    addPortalGate(
      w,
      [exitPos[0], exitPos[1], exitPos[2] + 5],
      [nextOx, oy + 0.3, oz],
      Math.PI,
      nextLv === 0 ? "VOLTA COMPLETA! FASE 1" : `FASE ${nextLv + 1} · ${LEVELS_16[nextLv].name}`,
      lvl.accent,
      nextLv === 0,
      nextLv,
    );

    w.stageZones.push({
      index: lv,
      name: LEVELS_16[lv].name,
      fallY: oy - 30,
      respawn: new T.Vector3(ox, oy + 0.3, oz),
      yaw: Math.PI,
    });
    checkpoints.push({ p: new T.Vector3(exitPos[0], exitPos[1] + 2.0, exitPos[2] + 5), label: lvl.name, action: "combo" });
  }

  finalizeCourseCollision(w, collisionGeos);
  w.spawns = [new T.Vector3(0, 20.3, 0)];
  w.spawnYaw = Math.PI;
  w.courseSpawn = new T.Vector3(0, 20.3, 0);
  w.courseYaw = Math.PI;
  w.trainingSpawn = new T.Vector3(0, 20.3, 0);
  w.trainingYaw = Math.PI;
  w.trainingTargets = checkpoints.slice(0, 7).map((c) => c.p.clone());
  w.voidStartY = -36;
  w.voidSeconds = 0.04;
  w.aiBounds = { x: 6400, z: 220 };
  w.checkpoints = checkpoints;
  w.rings = [];
  w.regions = LEVELS_16.map((l, i) => [l.name, i * 380, 20.3, 0]);
}

/* ============================================================
   2. SURF MESA CHILL — DESCIDA CONTÍNUA ABERTA GIGANTE (2 ROTAS!)
   ============================================================ */
export function buildSurfMesaChill(w) {
  w.isSurfMap = true;
  w.mapAnimated = [];
  w.teleporters = [];
  w.stageZones = [];
  const collisionGeos = [];

  const canyonMat = new T.MeshLambertMaterial({ map: devTileTex("#9c492c", "#d97a54", 3, 3) });
  const altMat = new T.MeshLambertMaterial({ map: devTileTex("#1f4d7a", "#64d8ff", 3, 3) });
  const woodMat = new T.MeshLambertMaterial({ map: woodPlanksTex(3, 3) });
  const padMat = new T.MeshLambertMaterial({ map: sandstoneTex(2, 2) });

  addStageDeck(w, collisionGeos, 0, 96, 0, 20, 20, padMat, 0xffa63d);
  addWallSign(w, 0, 105.5, 22, "SURF MESA CHILL", "DESCIDA ABERTA CONTÍNUA · 2 ROTAS INFINITAS", "∞", "#ffa63d", Math.PI, 15);

  const flowRamps = [
    // Entry ridge at 87 + 8 = 95 < 96, offset in X so dropping forward lands right on the 45° slope
    [[-5.2, 87.0, 13], [0, 79.0, 66], 9.0, 8.0, canyonMat],
    [[-12, 77.0, 72], [-22, 68.5, 126], 9.2, 8.2, canyonMat],
    [[12, 77.0, 72], [22, 68.5, 126], 9.2, 8.2, altMat],
    [[-14, 66.5, 132], [-4, 58.0, 184], 9.4, 8.2, woodMat],
    [[14, 66.5, 132], [4, 58.0, 184], 9.4, 8.2, altMat],
    [[-4.5, 53.0, 202], [14, 44.5, 256], 9.4, 8.4, canyonMat],
    [[12, 42.5, 262], [-10, 33.5, 318], 9.6, 8.4, woodMat],
    [[-8, 31.5, 324], [12, 22.5, 380], 9.6, 8.6, canyonMat],
    [[10, 20.5, 386], [-8, 11.5, 442], 9.8, 8.6, altMat],
    [[-4, 9.5, 448], [0, 1.5, 508], 10.4, 8.8, woodMat],
  ];

  for (const [st, en, hw, h, mat] of flowRamps) {
    const { mesh, geo } = makeWedgeMesh(st, en, hw, h, mat);
    w.root.add(mesh);
    w.surfaces.push(mesh);
    collisionGeos.push(geo.clone());
  }

  addStageDeck(w, collisionGeos, 0, 56, 192, 22, 16, padMat, 0x64d8ff);
  addStageDeck(w, collisionGeos, 0, 1, 526, 30, 30, padMat, 0xffd166);
  addPortalGate(w, [0, 1, 534], [0, 96.3, 0], Math.PI, "NOVA DESCIDA · SURF MESA", 0xffd166, true, 0);

  const archMat = new T.MeshLambertMaterial({ color: 0xa64e33 });
  for (const [ax, ay, az] of [[0, 74, 65], [0, 52, 192], [6, 28, 318], [0, 0, 448]]) {
    const arch = new T.Mesh(new T.TorusGeometry(24, 2.2, 6, 16, Math.PI), archMat);
    arch.position.set(ax, ay, az);
    w.root.add(arch);
  }

  finalizeCourseCollision(w, collisionGeos);
  w.spawns = [new T.Vector3(0, 96.3, 0)];
  w.spawnYaw = Math.PI;
  w.courseSpawn = new T.Vector3(0, 96.3, 0);
  w.courseYaw = Math.PI;
  w.trainingSpawn = new T.Vector3(0, 96.3, 0);
  w.trainingYaw = Math.PI;
  w.trainingTargets = [new T.Vector3(0, 56.3, 192), new T.Vector3(0, 1.3, 526)];
  w.stageZones = [{ index: 0, name: "SURF MESA CHILL", fallY: -18, respawn: new T.Vector3(0, 96.3, 0), yaw: Math.PI }];
  w.voidStartY = -22;
  w.voidSeconds = 0.04;
  w.aiBounds = { x: 140, z: 580 };
  w.checkpoints = [{ p: new T.Vector3(0, 3, 534), label: "SURF MESA CHILL", action: "combo" }];
  w.rings = [];
  w.regions = [["TOPO", 0, 96.3, 0], ["MEIO", 0, 56.3, 192], ["BASE", 0, 1.3, 526]];
}

/* ============================================================
   3. BHOP HYPERION — 16 BIOMAS COM TELEPORTES + ROTAS DUPLAS!
   ============================================================ */
export function buildBhopHyperion(w) {
  w.isBhopMap = true;
  w.mapAnimated = [];
  w.teleporters = [];
  w.stageZones = [];
  w.bhopStages = [];
  const collisionGeos = [];
  const checkpoints = [];

  for (let lv = 0; lv < LEVELS_16.length; lv++) {
    const lvl = LEVELS_16[lv];
    const mats = levelMats(lvl, w);
    const ox = lv * 380;
    const oy = 10;
    const oz = 0;

    addStageDeck(w, collisionGeos, ox, oy, oz, 15, 15, mats.pad, lvl.accent);
    addWallSign(w, ox, oy + 6.4, oz + 14, lvl.name, lvl.split ? "ROTA ESQUERDA (RELAX) OU DIREITA (RÁPIDA)" : "SEGURE ESPAÇO + A/D COM O MOUSE", lv + 1, lvl.accentHex, Math.PI, 12);
    addStageProps(w, ox, oy, oz, lvl);

    // Track exact platform front/back edges so every jump gap is strictly <= 2.9m
    let prevBackZ = oz + 7.5;
    let prevX = ox;
    const stagePlats = [{ x: ox, y: oy, z: oz, w: 15, d: 15 }];

    for (let bIdx = 0; bIdx < 12; bIdx++) {
      const zGap = 2.2 + (bIdx % 3) * 0.32;
      const bLen = bIdx < 2 ? 5.2 : 4.6;
      const yStep = oy + bIdx * 0.24;
      const centerZ = prevBackZ + zGap + bLen * 0.5;
      prevBackZ = centerZ + bLen * 0.5;

      if (lvl.split && bIdx === 2) {
        // Wide fork platform so both left and right branches are comfortably reachable
        addStageDeck(w, collisionGeos, ox, yStep, centerZ, 11.5, bLen, mats.pad, lvl.accent);
        stagePlats.push({ x: ox, y: yStep, z: centerZ, w: 11.5, d: bLen });
        prevX = ox;
      } else if (lvl.split && bIdx >= 3 && bIdx <= 8) {
        const spread = 4.8 + Math.sin(((bIdx - 3) / 5) * Math.PI) * 1.8;
        addStageDeck(w, collisionGeos, ox - spread, yStep, centerZ, 5.4, bLen, mats.ramp, lvl.accent);
        addStageDeck(w, collisionGeos, ox + spread, yStep + 0.2, centerZ, 4.8, bLen, mats.pad, 0xffffff);
        stagePlats.push({ x: ox - spread, y: yStep, z: centerZ, w: 5.4, d: bLen, branch: "L" });
        stagePlats.push({ x: ox + spread, y: yStep + 0.2, z: centerZ, w: 4.8, d: bLen, branch: "R" });
      } else if (lvl.split && bIdx === 9) {
        // Wide merge platform uniting both left & right routes cleanly
        addStageDeck(w, collisionGeos, ox, yStep, centerZ, 12.5, bLen, mats.pad, lvl.accent);
        stagePlats.push({ x: ox, y: yStep, z: centerZ, w: 12.5, d: bLen });
        prevX = ox;
      } else {
        const bWide = bIdx < 2 ? 6.4 : 5.4;
        const targetLat = bIdx < 2 || bIdx === 11 ? 0 : Math.sin((bIdx + lv) * 0.95) * 3.4;
        const nextX = ox + Math.max(prevX - ox - 2.4, Math.min(prevX - ox + 2.4, targetLat));
        addStageDeck(w, collisionGeos, nextX, yStep, centerZ, bWide, bLen, mats.ramp, lvl.accent);
        stagePlats.push({ x: nextX, y: yStep, z: centerZ, w: bWide, d: bLen });
        prevX = nextX;
      }
    }

    if (lvl.enclosed) {
      addBoxMesh(w, collisionGeos, ox - 26, oy + 4, oz + 70, 1.5, 30, 180, mats.wall, false);
      addBoxMesh(w, collisionGeos, ox + 26, oy + 4, oz + 70, 1.5, 30, 180, mats.wall, false);
      addBoxMesh(w, collisionGeos, ox, oy - 10, oz + 70, 54, 1.5, 180, mats.floor, false);
      addBoxMesh(w, collisionGeos, ox, oy + 19, oz + 70, 54, 1.5, 180, mats.wall, false);
    } else {
      addBoxMesh(w, collisionGeos, ox, oy - 10, oz + 70, 88, 1.0, 180, mats.floor, false);
    }

    const endY = oy + 12 * 0.24;
    const endZ = prevBackZ + 2.5 + 9;
    addStageDeck(w, collisionGeos, ox, endY, endZ, 18, 18, mats.pad, lvl.accent);
    stagePlats.push({ x: ox, y: endY, z: endZ, w: 18, d: 18 });
    w.bhopStages.push(stagePlats);

    const nextLv = (lv + 1) % LEVELS_16.length;
    const nextOx = nextLv * 380;
    addPortalGate(
      w,
      [ox, endY, endZ + 4],
      [nextOx, oy + 0.3, oz],
      Math.PI,
      nextLv === 0 ? "VOLTA COMPLETA! FASE 1" : `FASE ${nextLv + 1} · ${LEVELS_16[nextLv].name}`,
      lvl.accent,
      nextLv === 0,
      nextLv,
    );

    w.stageZones.push({
      index: lv,
      name: LEVELS_16[lv].name,
      fallY: oy - 6,
      respawn: new T.Vector3(ox, oy + 0.3, oz),
      yaw: Math.PI,
    });
    checkpoints.push({ p: new T.Vector3(ox, endY + 2.0, endZ + 4), label: lvl.name, action: "combo" });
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
  w.aiBounds = { x: 6400, z: 220 };
  w.checkpoints = checkpoints;
  w.rings = [];
  w.regions = LEVELS_16.map((l, i) => [l.name, i * 380, 10.3, 0]);
}

/* ============================================================
   4. BHOP WOODLAND — VALE ABERTO COM RIO, MADEIRA E TÚNEIS!
   ============================================================ */
export function buildBhopForestChill(w) {
  w.isBhopMap = true;
  w.mapAnimated = [];
  w.teleporters = [];
  w.stageZones = [];
  w.bhopStages = [];
  const collisionGeos = [];

  const woodMat = new T.MeshLambertMaterial({ map: woodPlanksTex(2, 2) });
  const stoneMat = new T.MeshLambertMaterial({ map: devTileTex("#556066", "#3d464a", 6, 4) });
  const grassMat = new T.MeshLambertMaterial({ color: 0x3b6e35 });
  const riverMat = new T.MeshLambertMaterial({ color: 0x1e5c8a });

  addStageDeck(w, collisionGeos, 0, 10, 0, 16, 16, woodMat, 0xffa63d);
  addWallSign(w, 0, 16.5, 16, "BHOP WOODLAND", "VALE ABERTO · PONTES DE MADEIRA E TÚNEIS DE PEDRA", "∞", "#82e874", Math.PI, 13);

  addBoxMesh(w, collisionGeos, 0, 2, 160, 56, 0.8, 370, riverMat, false);
  addBoxMesh(w, collisionGeos, -36, 14, 160, 18, 26, 370, stoneMat, false);
  addBoxMesh(w, collisionGeos, 36, 14, 160, 18, 26, 370, stoneMat, false);
  addBoxMesh(w, collisionGeos, -55, 28, 160, 32, 34, 370, grassMat, false);
  addBoxMesh(w, collisionGeos, 55, 28, 160, 32, 34, 370, grassMat, false);

  for (const tz of [65, 155, 245]) {
    const tunnel = new T.Mesh(new T.TorusGeometry(20, 3.2, 6, 16, Math.PI), stoneMat);
    tunnel.position.set(0, 6, tz);
    w.root.add(tunnel);
  }

  let prevBackZ = 8;
  let prevX = 0;
  const stagePlats = [{ x: 0, y: 10, z: 0, w: 16, d: 16 }];

  for (let i = 0; i < 34; i++) {
    const zGap = 2.3 + (i % 4) * 0.25;
    const len = i % 7 === 0 ? 6.6 : 4.8;
    const y = 10 + Math.sin(i * 0.25) * 1.4;
    const centerZ = prevBackZ + zGap + len * 0.5;
    prevBackZ = centerZ + len * 0.5;

    if (i === 9) {
      // Wide wooden bridge fork
      addStageDeck(w, collisionGeos, 0, y, centerZ, 12.5, len, woodMat, 0xffa63d);
      stagePlats.push({ x: 0, y, z: centerZ, w: 12.5, d: len });
      prevX = 0;
    } else if (i >= 10 && i <= 18) {
      const spread = 5.2 + Math.sin(((i - 10) / 8) * Math.PI) * 2.2;
      addStageDeck(w, collisionGeos, -spread, y, centerZ, 5.6, len, woodMat, 0xffa63d);
      addStageDeck(w, collisionGeos, spread, y + 0.25, centerZ, 5.6, len, woodMat, 0x82e874);
      stagePlats.push({ x: -spread, y, z: centerZ, w: 5.6, d: len, branch: "L" });
      stagePlats.push({ x: spread, y: y + 0.25, z: centerZ, w: 5.6, d: len, branch: "R" });
    } else if (i === 19) {
      // Wide wooden merge bridge
      addStageDeck(w, collisionGeos, 0, y, centerZ, 13.0, len, woodMat, 0x82e874);
      stagePlats.push({ x: 0, y, z: centerZ, w: 13.0, d: len });
      prevX = 0;
    } else {
      const targetLat = i < 3 || i >= 32 ? 0 : Math.sin(i * 0.55) * 4.2;
      const nextX = Math.max(prevX - 2.4, Math.min(prevX + 2.4, targetLat));
      addStageDeck(w, collisionGeos, nextX, y, centerZ, 6.0, len, woodMat, 0xffa63d);
      stagePlats.push({ x: nextX, y, z: centerZ, w: 6.0, d: len });
      prevX = nextX;
    }
  }

  const endZ = prevBackZ + 2.5 + 11;
  addStageDeck(w, collisionGeos, 0, 10, endZ, 22, 22, woodMat, 0x82e874);
  stagePlats.push({ x: 0, y: 10, z: endZ, w: 22, d: 22 });
  w.bhopStages.push(stagePlats);
  addPortalGate(w, [0, 10, endZ + 5], [0, 10.3, 0], Math.PI, "NOVA VOLTA · BHOP WOODLAND", 0x82e874, true, 0);

  finalizeCourseCollision(w, collisionGeos);
  w.spawns = [new T.Vector3(0, 10.3, 0)];
  w.spawnYaw = Math.PI;
  w.courseSpawn = new T.Vector3(0, 10.3, 0);
  w.courseYaw = Math.PI;
  w.trainingSpawn = new T.Vector3(0, 10.3, 0);
  w.trainingYaw = Math.PI;
  w.trainingTargets = [new T.Vector3(0, 10.3, endZ)];
  w.stageZones = [{ index: 0, name: "BHOP WOODLAND", fallY: 4, respawn: new T.Vector3(0, 10.3, 0), yaw: Math.PI }];
  w.voidStartY = 0;
  w.voidSeconds = 0.04;
  w.aiBounds = { x: 80, z: endZ + 40 };
  w.checkpoints = [{ p: new T.Vector3(0, 12, endZ + 5), label: "BHOP WOODLAND", action: "combo" }];
  w.rings = [];
  w.regions = [["INÍCIO DO VALE", 0, 10.3, 0], ["FIM DO VALE", 0, 10.3, endZ]];
}

export const SURF_BHOP_MAP_IDS = Object.freeze(["surf_nebula", "surf_mesa_chill", "bhop_hyperion", "bhop_forest_chill"]);

export function buildSurfBhopMap(w, id) {
  if (id === "surf_nebula") buildSurfNebula(w);
  else if (id === "surf_mesa_chill") buildSurfMesaChill(w);
  else if (id === "bhop_hyperion") buildBhopHyperion(w);
  else if (id === "bhop_forest_chill") buildBhopForestChill(w);
}
