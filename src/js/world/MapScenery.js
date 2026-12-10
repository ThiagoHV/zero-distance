import * as T from "../../vendor/three.module.js";
import { MAP_THEMES } from "./MapThemes.js";

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getBounds(w, root) {
  if (root) {
    root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(root);
    if (!box.isEmpty() && Number.isFinite(box.min.x)) {
      const rx = Math.max(24, (box.max.x - box.min.x) * 0.5);
      const rz = Math.max(24, (box.max.z - box.min.z) * 0.5);
      return {
        minX: box.min.x,
        maxX: box.max.x,
        minY: box.min.y,
        maxY: box.max.y,
        minZ: box.min.z,
        maxZ: box.max.z,
        cx: (box.min.x + box.max.x) * 0.5,
        cz: (box.min.z + box.max.z) * 0.5,
        rx,
        rz,
        outerR: Math.hypot(rx, rz),
      };
    }
  }
  const bx = w.aiBounds?.x || 48;
  const bz = w.aiBounds?.z || 48;
  return { minX: -bx, maxX: bx, minY: 0, maxY: 20, minZ: -bz, maxZ: bz, cx: 0, cz: 0, rx: bx, rz: bz, outerR: Math.hypot(bx, bz) };
}

function pushOutsideRect(x, z, b, margin = 6) {
  const minX = b.minX - margin, maxX = b.maxX + margin;
  const minZ = b.minZ - margin, maxZ = b.maxZ + margin;
  if (x > minX && x < maxX && z > minZ && z < maxZ) {
    const dx = Math.min(x - minX, maxX - x);
    const dz = Math.min(z - minZ, maxZ - z);
    if (dx < dz) x = (x < b.cx) ? minX : maxX;
    else z = (z < b.cz) ? minZ : maxZ;
  }
  return [x, z];
}

function makeGlowTex(colorHex) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const col = new T.Color(colorHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.25, `rgba(${r},${g},${b},0.85)`);
  grad.addColorStop(0.65, `rgba(${r},${g},${b},0.25)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeHoloTexture(title, sub, accentHex, bgHex = "#07131c") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = accentHex;
  ctx.fillRect(20, 22, 10, 148);
  ctx.font = "bold 52px Arial, sans-serif";
  ctx.fillText(title, 48, 88);
  ctx.fillStyle = "#dbe9f4";
  ctx.font = "bold 22px Arial, sans-serif";
  ctx.fillText(sub, 50, 136);
  for (let y = 0; y < 192; y += 8) {
    ctx.fillStyle = "rgba(255,255,255,0.035)";
    ctx.fillRect(0, y, 512, 2);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function addParticles(w, group, { count = 120, radius = 75, minY = 0, maxY = 34, color = 0xffffff, size = 0.45, mode = "fall", speed = 2.2, seed = 101 }) {
  const actualCount = Math.min(count, 140);
  const rand = seeded(seed);
  const pos = new Float32Array(actualCount * 3);
  const vel = new Float32Array(actualCount * 3);
  for (let i = 0; i < actualCount; i++) {
    pos[i * 3] = (rand() - 0.5) * radius * 2;
    pos[i * 3 + 1] = minY + rand() * (maxY - minY);
    pos[i * 3 + 2] = (rand() - 0.5) * radius * 2;
    vel[i * 3] = (rand() - 0.5) * 0.85;
    vel[i * 3 + 1] = mode === "rise" ? (0.6 + rand() * 0.8) * speed : mode === "fall" ? -(0.6 + rand() * 0.7) * speed : (rand() - 0.5) * 0.35 * speed;
    vel[i * 3 + 2] = (rand() - 0.5) * 0.85;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  const tex = makeGlowTex(color);
  w.detailTextures?.push(tex);
  const mat = new T.PointsMaterial({
    color,
    map: tex,
    size,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: T.AdditiveBlending,
    sizeAttenuation: true,
  });
  const pts = new T.Points(geo, mat);
  pts.frustumCulled = true;
  group.add(pts);
  w.sceneryAnimated.push({ type: "particles", pts, vel, minY, maxY, radius, mode });
  return pts;
}

function addSkyBeacons(group, corners, height, color, width = 0.48) {
  const geo = new T.CylinderGeometry(width * 0.35, width, height, 8, 1, true);
  const mat = new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.16,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  for (const [x, y, z] of corners) {
    const beam = new T.Mesh(geo, mat);
    beam.position.set(x, y + height * 0.5, z);
    group.add(beam);
  }
}

function addMountainRing(group, count, minR, maxR, baseY, minH, maxH, color, snowCap = false, seed = 77) {
  const actualCount = Math.min(count, 24);
  const rand = seeded(seed);
  const geo = new T.ConeGeometry(1, 1, 5);
  const mat = new T.MeshLambertMaterial({ color, flatShading: true });
  const mesh = new T.InstancedMesh(geo, mat, actualCount);
  const capGeo = snowCap ? new T.ConeGeometry(0.46, 0.42, 5) : null;
  const capMat = snowCap ? new T.MeshLambertMaterial({ color: 0xeef6ff, flatShading: true }) : null;
  const capMesh = snowCap ? new T.InstancedMesh(capGeo, capMat, actualCount) : null;
  const d = new T.Object3D();
  for (let i = 0; i < actualCount; i++) {
    const a = (i / actualCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const r = minR + rand() * (maxR - minR);
    const h = minH + rand() * (maxH - minH);
    const w = 15 + rand() * 26;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    d.position.set(x, baseY + h * 0.45, z);
    d.rotation.set(0, rand() * Math.PI, 0);
    d.scale.set(w, h, w * (0.8 + rand() * 0.4));
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    if (capMesh) {
      d.position.set(x, baseY + h * 0.76, z);
      d.scale.set(w * 0.98, h, w * (0.8 + rand() * 0.4));
      d.updateMatrix();
      capMesh.setMatrixAt(i, d.matrix);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
  if (capMesh) {
    capMesh.instanceMatrix.needsUpdate = true;
    group.add(capMesh);
  }
}

function addMesaRing(group, count, minR, maxR, baseY, minH, maxH, color, seed = 88) {
  const actualCount = Math.min(count, 24);
  const rand = seeded(seed);
  const geo = new T.CylinderGeometry(0.68, 1.0, 1, 6);
  const mat = new T.MeshLambertMaterial({ color, flatShading: true });
  const mesh = new T.InstancedMesh(geo, mat, actualCount);
  const d = new T.Object3D();
  for (let i = 0; i < actualCount; i++) {
    const a = (i / actualCount) * Math.PI * 2 + (rand() - 0.5) * 0.15;
    const r = minR + rand() * (maxR - minR);
    const h = minH + rand() * (maxH - minH);
    const w = 16 + rand() * 28;
    d.position.set(Math.cos(a) * r, baseY + h * 0.46, Math.sin(a) * r);
    d.rotation.set(0, rand() * Math.PI, 0);
    d.scale.set(w, h, w * (0.7 + rand() * 0.5));
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
}

function addPineTrees(group, count, minR, maxR, baseY, snow = false, seed = 55) {
  const actualCount = Math.min(count, 40);
  const rand = seeded(seed);
  const trunkGeo = new T.CylinderGeometry(0.25, 0.4, 3.2, 5);
  const trunkMat = new T.MeshLambertMaterial({ color: 0x473323 });
  const leafGeo = new T.ConeGeometry(2.1, 6.2, 5);
  const leafMat = new T.MeshLambertMaterial({ color: snow ? 0x2b4a3d : 0x26442c, flatShading: true });
  const trunks = new T.InstancedMesh(trunkGeo, trunkMat, actualCount);
  const leaves = new T.InstancedMesh(leafGeo, leafMat, actualCount);
  const capGeo = snow ? new T.ConeGeometry(1.4, 2.8, 5) : null;
  const capMat = snow ? new T.MeshLambertMaterial({ color: 0xecf6ff, flatShading: true }) : null;
  const caps = snow ? new T.InstancedMesh(capGeo, capMat, actualCount) : null;
  const d = new T.Object3D();
  for (let i = 0; i < actualCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = minR + rand() * (maxR - minR);
    const s = 0.85 + rand() * 1.15;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    d.position.set(x, baseY + 1.5 * s, z);
    d.rotation.set(0, rand() * Math.PI, 0);
    d.scale.setScalar(s);
    d.updateMatrix();
    trunks.setMatrixAt(i, d.matrix);
    const hScale = s * (1 + rand() * 0.35);
    d.position.set(x, baseY + 5.2 * s, z);
    d.scale.set(s, hScale, s);
    d.updateMatrix();
    leaves.setMatrixAt(i, d.matrix);
    if (caps) {
      d.position.set(x, baseY + 6.9 * s, z);
      d.scale.set(s, hScale, s);
      d.updateMatrix();
      caps.setMatrixAt(i, d.matrix);
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true;
  group.add(trunks, leaves);
  if (caps) {
    caps.instanceMatrix.needsUpdate = true;
    group.add(caps);
  }
}

function addFlameBrazier(w, group, x, y, z, color = 0xff7722, scale = 1) {
  const bowl = new T.Mesh(
    new T.CylinderGeometry(1.1 * scale, 0.7 * scale, 0.9 * scale, 8),
    new T.MeshStandardMaterial({ color: 0x3b332d, roughness: 0.75, metalness: 0.35 }),
  );
  bowl.position.set(x, y + 0.45 * scale, z);
  group.add(bowl);

  const flame = new T.Mesh(
    new T.ConeGeometry(0.65 * scale, 2.2 * scale, 7),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
  );
  flame.position.set(x, y + 1.75 * scale, z);
  group.add(flame);

  const inner = new T.Mesh(
    new T.ConeGeometry(0.36 * scale, 1.4 * scale, 6),
    new T.MeshBasicMaterial({ color: 0xfff0aa, transparent: true, opacity: 0.95 }),
  );
  inner.position.set(x, y + 1.45 * scale, z);
  group.add(inner);

  w.sceneryAnimated.push({ type: "flame", flame, inner, baseY: y + 1.75 * scale, innerY: y + 1.45 * scale, phase: x * 0.3 + z * 0.7 });
}

function addRadarTower(w, group, x, y, z, accent = 0x74d4ff, height = 14) {
  const steelMat = new T.MeshStandardMaterial({ color: 0x394959, roughness: 0.55, metalness: 0.5 });
  const mast = new T.Mesh(new T.CylinderGeometry(0.45, 0.85, height, 8), steelMat);
  mast.position.set(x, y + height * 0.5, z);
  group.add(mast);

  const head = new T.Group();
  head.position.set(x, y + height + 0.4, z);
  const dish = new T.Mesh(new T.CylinderGeometry(2.6, 0.6, 1.1, 14), steelMat);
  dish.rotation.x = Math.PI * 0.34;
  dish.position.z = 0.7;
  const tip = new T.Mesh(new T.SphereGeometry(0.35, 10, 8), new T.MeshBasicMaterial({ color: accent }));
  tip.position.set(0, 0.9, 1.6);
  head.add(dish, tip);
  group.add(head);
  w.sceneryAnimated.push({ type: "spin", mesh: head, speed: 0.75 });
}

function addHelipad(group, x, y, z, accent = 0x74d4ff) {
  const pad = new T.Mesh(
    new T.CylinderGeometry(7.2, 7.6, 0.4, 24),
    new T.MeshStandardMaterial({ color: 0x26313b, roughness: 0.72, metalness: 0.25 }),
  );
  pad.position.set(x, y + 0.2, z);
  const ring = new T.Mesh(
    new T.RingGeometry(5.2, 5.8, 32),
    new T.MeshBasicMaterial({ color: accent, side: T.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, y + 0.42, z);
  const h1 = new T.Mesh(new T.BoxGeometry(0.8, 0.05, 4.4), new T.MeshBasicMaterial({ color: accent }));
  h1.position.set(x - 1.4, y + 0.43, z);
  const h2 = h1.clone();
  h2.position.set(x + 1.4, y + 0.43, z);
  const hBar = new T.Mesh(new T.BoxGeometry(2.8, 0.05, 0.8), new T.MeshBasicMaterial({ color: accent }));
  hBar.position.set(x, y + 0.43, z);
  group.add(pad, ring, h1, h2, hBar);
}

/**
 * Adds rich, zero-lag instanced architectural framing, overhead trusses, perimeter supply crates,
 * and glowing sector beacons to EVERY arena so the inside looks detailed from any angle.
 */
function addArenaArchitecturalFrame(w, group, id, b) {
  const theme = MAP_THEMES[id];
  const accentHex = theme?.accent || "#5ef2df";
  const accent = new T.Color(accentHex);
  const darkMetal = new T.MeshLambertMaterial({ color: 0x1d252e });
  const crateMat = new T.MeshLambertMaterial({ color: 0x3b4854 });
  const glowMat = new T.MeshBasicMaterial({ color: accent });

  // 1) 20 Perimeter architectural light pylons (2 instanced draw calls)
  const pylonCount = 20;
  const mastGeo = new T.BoxGeometry(0.7, 10.5, 0.7);
  const headGeo = new T.BoxGeometry(1.6, 0.34, 0.8);
  const masts = new T.InstancedMesh(mastGeo, darkMetal, pylonCount);
  const heads = new T.InstancedMesh(headGeo, glowMat, pylonCount);
  const d = new T.Object3D();
  const padX = b.rx + 2.4;
  const padZ = b.rz + 2.4;
  for (let i = 0; i < pylonCount; i++) {
    const side = Math.floor(i / 5);
    const t = ((i % 5) + 0.5) / 5 * 2 - 1;
    let x = 0, z = 0, rotY = 0;
    if (side === 0) { x = t * b.rx * 0.9; z = b.cz - padZ; rotY = 0; }
    else if (side === 1) { x = t * b.rx * 0.9; z = b.cz + padZ; rotY = Math.PI; }
    else if (side === 2) { x = b.cx - padX; z = t * b.rz * 0.9; rotY = Math.PI * 0.5; }
    else { x = b.cx + padX; z = t * b.rz * 0.9; rotY = -Math.PI * 0.5; }
    d.position.set(x, b.minY + 5.25, z);
    d.rotation.set(0, rotY, 0);
    d.scale.setScalar(1);
    d.updateMatrix();
    masts.setMatrixAt(i, d.matrix);

    d.position.set(x + Math.sin(rotY) * 0.65, b.minY + 10.4, z + Math.cos(rotY) * 0.65);
    d.rotation.set(0.2, rotY, 0);
    d.updateMatrix();
    heads.setMatrixAt(i, d.matrix);
  }
  masts.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  group.add(masts, heads);

  // 2) Glowing perimeter trim rails framing all 4 edges
  const railW = (b.maxX - b.minX) + 4.2;
  const railD = (b.maxZ - b.minZ) + 4.2;
  const railY = b.minY + 0.28;
  for (const [rx, rz, sx, sz] of [
    [b.cx, b.cz - padZ, railW, 0.16],
    [b.cx, b.cz + padZ, railW, 0.16],
    [b.cx - padX, b.cz, 0.16, railD],
    [b.cx + padX, b.cz, 0.16, railD],
  ]) {
    const rail = new T.Mesh(new T.BoxGeometry(sx, 0.18, sz), glowMat);
    rail.position.set(rx, railY, rz);
    group.add(rail);
  }

  // 3) Overhead structural sky-trusses spanning well above combat height (creates epic FPS framing)
  if (b.rx < 140) {
    const spanX = (b.maxX - b.minX) + 5;
    const archY = Math.max(b.maxY + 8.5, b.minY + 18);
    for (const frac of [-0.45, 0, 0.45]) {
      const gz = b.cz + (b.maxZ - b.minZ) * frac;
      const beam = new T.Mesh(new T.BoxGeometry(spanX, 0.85, 0.95), darkMetal);
      beam.position.set(b.cx, archY, gz);
      const strip = new T.Mesh(new T.BoxGeometry(spanX - 2, 0.16, 0.24), glowMat);
      strip.position.set(b.cx, archY - 0.45, gz);
      group.add(beam, strip);
    }
  }

  // 4) Instanced tactical crates & fuel barrels strictly outside the rectangular arena perimeter
  const rand = seeded(id.charCodeAt(0) * 97 + id.length * 31);
  const crateGeo = new T.BoxGeometry(1.7, 1.4, 1.7);
  const barrelGeo = new T.CylinderGeometry(0.55, 0.55, 1.45, 10);
  const crates = new T.InstancedMesh(crateGeo, crateMat, 24);
  const barrels = new T.InstancedMesh(barrelGeo, new T.MeshStandardMaterial({ color: accent, roughness: 0.45, metalness: 0.45 }), 16);
  const rectEdge = (idx, total, offset) => {
    const side = Math.floor((idx / total) * 4) % 4;
    const t = ((idx % (total / 4)) + 0.5) / (total / 4) * 2 - 1;
    if (side === 0) return [b.cx + t * b.rx, b.cz - padZ - offset];
    if (side === 1) return [b.cx + t * b.rx, b.cz + padZ + offset];
    if (side === 2) return [b.cx - padX - offset, b.cz + t * b.rz];
    return [b.cx + padX + offset, b.cz + t * b.rz];
  };
  for (let i = 0; i < 24; i++) {
    const [cx, cz] = rectEdge(i, 24, 2.8 + rand() * 3.0);
    d.position.set(cx, b.minY + 0.7, cz);
    d.rotation.set(0, rand() * Math.PI, 0);
    d.scale.set(0.85 + rand() * 0.6, 0.8 + rand() * 0.9, 0.85 + rand() * 0.6);
    d.updateMatrix();
    crates.setMatrixAt(i, d.matrix);
  }
  for (let i = 0; i < 16; i++) {
    const [bx, bz] = rectEdge(i, 16, 2.4 + rand() * 2.4);
    d.position.set(bx, b.minY + 0.72, bz);
    d.rotation.set(0, 0, 0);
    d.scale.setScalar(1);
    d.updateMatrix();
    barrels.setMatrixAt(i, d.matrix);
  }
  crates.instanceMatrix.needsUpdate = true;
  barrels.instanceMatrix.needsUpdate = true;
  group.add(crates, barrels);

  // 5) Sector holographic banner on North & South perimeter
  const bannerTex = makeHoloTexture(theme?.badge || id.toUpperCase(), "ZERO DISTANCE • ZONA DE COMBATE", accentHex);
  w.detailTextures?.push(bannerTex);
  const bannerMat = new T.MeshBasicMaterial({ map: bannerTex, side: T.DoubleSide, transparent: true, opacity: 0.88 });
  const northSign = new T.Mesh(new T.PlaneGeometry(12, 4.4), bannerMat);
  northSign.position.set(b.cx, b.minY + 12.2, b.cz - padZ - 1.5);
  const southSign = northSign.clone();
  southSign.position.set(b.cx, b.minY + 12.2, b.cz + padZ + 1.5);
  southSign.rotation.y = Math.PI;
  group.add(northSign, southSign);
}

function buildSkybreakScenery(w, group) {
  const accent = 0x5ef2df;
  const gold = 0xf0be77;
  // Layered cloud deck far below the floating citadel
  const cloudMat = new T.MeshBasicMaterial({ color: 0xc2d9de, transparent: true, opacity: 0.24 });
  const cloudGeo = new T.CircleGeometry(1, 14);
  const clouds = new T.InstancedMesh(cloudGeo, cloudMat, 28);
  const rand = seeded(12);
  const d = new T.Object3D();
  for (let i = 0; i < 28; i++) {
    const a = rand() * Math.PI * 2;
    const r = 18 + rand() * 110;
    d.position.set(Math.cos(a) * r, -16 - rand() * 14, Math.sin(a) * r);
    d.rotation.set(-Math.PI / 2, 0, 0);
    d.scale.setScalar(18 + rand() * 28);
    d.updateMatrix();
    clouds.setMatrixAt(i, d.matrix);
  }
  clouds.instanceMatrix.needsUpdate = true;
  group.add(clouds);

  // Dual rotating orbital halo rings high above
  const halo = new T.Mesh(
    new T.TorusGeometry(64, 1.2, 10, 72),
    new T.MeshStandardMaterial({ color: 0x1e3c4a, roughness: 0.35, metalness: 0.75, emissive: accent, emissiveIntensity: 0.5 }),
  );
  halo.rotation.x = Math.PI * 0.47;
  halo.position.set(0, 44, 0);
  group.add(halo);
  w.sceneryAnimated.push({ type: "spin", mesh: halo, speed: 0.08 });

  const innerRing = new T.Mesh(
    new T.TorusGeometry(30, 0.5, 8, 56),
    new T.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.75 }),
  );
  innerRing.rotation.x = Math.PI * 0.42;
  innerRing.rotation.y = 0.35;
  innerRing.position.set(0, 34, 0);
  group.add(innerRing);
  w.sceneryAnimated.push({ type: "spin", mesh: innerRing, speed: -0.22 });

  // 48 Aerospace megatowers in 2 skyline rings with cyan window trims
  const towerGeo = new T.BoxGeometry(1, 1, 1);
  const towerMat = new T.MeshStandardMaterial({ color: 0x182b36, roughness: 0.5, metalness: 0.5 });
  const trimMat = new T.MeshBasicMaterial({ color: accent });
  const towers = new T.InstancedMesh(towerGeo, towerMat, 48);
  const trims = new T.InstancedMesh(towerGeo, trimMat, 48);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = 78 + (i % 5) * 14;
    const h = 36 + rand() * 56;
    const wdt = 7 + rand() * 8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    d.position.set(x, h * 0.32 - 16, z);
    d.rotation.set(0, -a, 0);
    d.scale.set(wdt, h, wdt);
    d.updateMatrix();
    towers.setMatrixAt(i, d.matrix);
    d.position.set(x, h * 0.82 - 16, z);
    d.scale.set(wdt + 0.25, 0.7, wdt + 0.25);
    d.updateMatrix();
    trims.setMatrixAt(i, d.matrix);
  }
  towers.instanceMatrix.needsUpdate = true;
  trims.instanceMatrix.needsUpdate = true;
  group.add(towers, trims);

  // Orbiting aerospace patrol drones
  const droneGeo = new T.BoxGeometry(2.6, 0.5, 1.1);
  for (let i = 0; i < 6; i++) {
    const drone = new T.Mesh(droneGeo, new T.MeshBasicMaterial({ color: i % 2 ? accent : gold }));
    group.add(drone);
    w.sceneryAnimated.push({ type: "orbit", mesh: drone, radius: 56 + (i % 3) * 10, y: 22 + (i % 3) * 5, speed: (i % 2 ? 1 : -1) * (0.28 + i * 0.04), phase: i * 1.05 });
  }

  addSkyBeacons(group, [[48, 0, 48], [-48, 0, 48], [48, 0, -48], [-48, 0, -48]], 75, accent, 0.6);
  addParticles(w, group, { count: 220, radius: 64, minY: 1, maxY: 36, color: accent, size: 0.42, mode: "rise", speed: 1.5, seed: 101 });
}

function buildBreakwaterScenery(w, group, b) {
  const accent = 0x74d4ff;
  // Double-layer snow-capped alpine mountain ridge strictly outside the corner diagonal
  addMountainRing(group, 34, b.outerR + 46, b.outerR + 82, b.minY - 6, 22, 42, 0x3b4f63, true, 202);
  addMountainRing(group, 36, b.outerR + 84, b.outerR + 145, b.minY - 8, 42, 78, 0x2a394a, true, 205);

  // 48 Snow-dusted alpine pines & 48 translucent glacial ice crystals strictly outside
  addPineTrees(group, 48, b.outerR + 10, b.outerR + 42, b.minY - 0.5, true, 206);
  const rand = seeded(203);
  const cryGeo = new T.ConeGeometry(1, 1, 5);
  const cryMat = new T.MeshStandardMaterial({
    color: 0x9ce3ff,
    emissive: 0x1a5b80,
    emissiveIntensity: 0.4,
    roughness: 0.18,
    metalness: 0.15,
    transparent: true,
    opacity: 0.82,
    flatShading: true,
  });
  const crystals = new T.InstancedMesh(cryGeo, cryMat, 48);
  const d = new T.Object3D();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = b.outerR + 8 + rand() * 18;
    const [cx, cz] = pushOutsideRect(b.cx + Math.cos(a) * r, b.cz + Math.sin(a) * r, b, 8);
    const h = 4 + rand() * 9;
    d.position.set(cx, b.minY + h * 0.4, cz);
    d.rotation.set((rand() - 0.5) * 0.45, rand() * Math.PI, (rand() - 0.5) * 0.45);
    d.scale.set(1.2 + rand() * 1.4, h, 1.2 + rand() * 1.4);
    d.updateMatrix();
    crystals.setMatrixAt(i, d.matrix);
  }
  crystals.instanceMatrix.needsUpdate = true;
  group.add(crystals);

  addHelipad(group, b.minX - 15, b.minY, b.cz, accent);
  addRadarTower(w, group, b.minX - 9, b.minY, b.minZ - 9, accent, 16);
  addRadarTower(w, group, b.maxX + 9, b.minY, b.maxZ + 9, 0xff6b52, 16);

  const snowApron = new T.Mesh(
    new T.RingGeometry(b.outerR + 4, b.outerR + 165, 48),
    new T.MeshStandardMaterial({ color: 0xdbe9f5, roughness: 0.92, metalness: 0.02 }),
  );
  snowApron.rotation.x = -Math.PI / 2;
  snowApron.position.set(b.cx, b.minY - 0.15, b.cz);
  group.add(snowApron);

  addSkyBeacons(group, [[-b.rx - 4, b.minY, b.rz + 4], [b.rx + 4, b.minY, -b.rz - 4]], 60, accent, 0.5);
  addParticles(w, group, { count: 380, radius: 58, minY: b.minY, maxY: b.maxY + 28, color: 0xeaf6ff, size: 0.5, mode: "fall", speed: 2.7, seed: 204 });
}

function buildFacilityScenery(w, group, b) {
  const accent = 0x52f7b8;
  const frameMat = new T.MeshStandardMaterial({ color: 0x1e2c30, roughness: 0.42, metalness: 0.68 });
  const glassMat = new T.MeshStandardMaterial({
    color: 0x2df5b0,
    emissive: accent,
    emissiveIntensity: 0.55,
    roughness: 0.15,
    transparent: true,
    opacity: 0.52,
  });

  // 8 Giant Bio-Containment Vats framing the facility
  const vatSpots = [
    [b.minX - 7, b.minZ - 7],
    [b.maxX + 7, b.minZ - 7],
    [b.minX - 7, b.maxZ + 7],
    [b.maxX + 7, b.maxZ + 7],
    [b.cx, b.minZ - 8],
    [b.cx, b.maxZ + 8],
    [b.minX - 8, b.cz],
    [b.maxX + 8, b.cz],
  ];
  for (const [vx, vz] of vatSpots) {
    const base = new T.Mesh(new T.CylinderGeometry(2.8, 3.1, 1.4, 16), frameMat);
    base.position.set(vx, b.minY + 0.7, vz);
    const tube = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 12, 16), glassMat);
    tube.position.set(vx, b.minY + 7.4, vz);
    const cap = new T.Mesh(new T.CylinderGeometry(3.0, 2.8, 1.2, 16), frameMat);
    cap.position.set(vx, b.minY + 13.9, vz);
    const coreRing = new T.Mesh(new T.TorusGeometry(2.45, 0.15, 8, 28), new T.MeshBasicMaterial({ color: 0x9effdb }));
    coreRing.rotation.x = Math.PI / 2;
    coreRing.position.set(vx, b.minY + 7.4, vz);
    group.add(base, tube, cap, coreRing);
    w.sceneryAnimated.push({ type: "bob", mesh: coreRing, baseY: b.minY + 7.4, amp: 2.5, speed: 1.4, phase: vx + vz });
  }

  // Geodesic containment dome ribs arching completely outside the arena perimeter
  for (let i = 0; i < 4; i++) {
    const arch = new T.Mesh(
      new T.TorusGeometry(b.outerR + 14, 0.55, 8, 40, Math.PI),
      frameMat,
    );
    arch.position.set(b.cx, b.minY, b.cz);
    arch.rotation.y = (i / 4) * Math.PI;
    group.add(arch);
  }

  const holoTex = makeHoloTexture("BIO-SECTOR 03", "CONTENÇÃO NÍVEL ALFA • ACESSO RESTRITO", "#52f7b8", "#071f1a");
  w.detailTextures?.push(holoTex);
  const sign = new T.Mesh(new T.PlaneGeometry(14, 5.2), new T.MeshBasicMaterial({ map: holoTex, side: T.DoubleSide, transparent: true, opacity: 0.92 }));
  sign.position.set(b.cx, b.maxY + 4.8, b.minZ - 9);
  group.add(sign);

  addParticles(w, group, { count: 240, radius: 48, minY: b.minY + 0.5, maxY: b.maxY + 14, color: accent, size: 0.42, mode: "float", speed: 1.1, seed: 303 });
}

function buildHighlandsScenery(w, group, b) {
  const gold = 0xffca63;
  // Triple-ring rotating golden Sun Astrolabe above the ziggurat
  const astroGroup = new T.Group();
  astroGroup.position.set(b.cx, b.maxY + 16, b.cz);
  const ringMat = new T.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.28, metalness: 0.85, emissive: 0x805410, emissiveIntensity: 0.48 });
  const r1 = new T.Mesh(new T.TorusGeometry(7.2, 0.42, 10, 48), ringMat);
  const r2 = new T.Mesh(new T.TorusGeometry(5.1, 0.3, 10, 40), ringMat);
  r2.rotation.x = Math.PI * 0.38;
  const r3 = new T.Mesh(new T.TorusGeometry(3.2, 0.22, 8, 32), ringMat);
  r3.rotation.y = Math.PI * 0.4;
  const sunCore = new T.Mesh(new T.OctahedronGeometry(2.2, 1), new T.MeshBasicMaterial({ color: 0xffe49e }));
  astroGroup.add(r1, r2, r3, sunCore);
  group.add(astroGroup);
  w.sceneryAnimated.push({ type: "spin", mesh: astroGroup, speed: 0.35 });
  w.sceneryAnimated.push({ type: "spinX", mesh: r2, speed: 0.65 });

  // 12 Carved Sandstone Obelisks with flaming braziers outside the corner diagonal
  const stoneMat = new T.MeshStandardMaterial({ color: 0x9c825a, roughness: 0.84, metalness: 0.06 });
  const goldTrim = new T.MeshBasicMaterial({ color: gold });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = b.outerR + 7;
    const ox = b.cx + Math.cos(a) * r;
    const oz = b.cz + Math.sin(a) * r;
    const col = new T.Mesh(new T.CylinderGeometry(1.1, 1.5, 11.5, 6), stoneMat);
    col.position.set(ox, b.minY + 5.75, oz);
    const band = new T.Mesh(new T.CylinderGeometry(1.24, 1.24, 0.48, 6), goldTrim);
    band.position.set(ox, b.minY + 9.6, oz);
    group.add(col, band);
    addFlameBrazier(w, group, ox, b.minY + 11.5, oz, 0xffaa33, 1.05);
  }

  // Distant pyramids & sandstone mesas
  addMesaRing(group, 32, b.outerR + 42, b.outerR + 108, b.minY - 5, 22, 48, 0x8f734a, 404);
  addParticles(w, group, { count: 220, radius: 54, minY: b.minY + 0.5, maxY: b.maxY + 20, color: 0xffdf94, size: 0.4, mode: "rise", speed: 0.9, seed: 405 });
}

function buildWarehouseScenery(w, group, b) {
  // Harbor ocean plane strictly outside dock
  const water = new T.Mesh(
    new T.RingGeometry(b.outerR + 5, b.outerR + 165, 48),
    new T.MeshStandardMaterial({ color: 0x163142, roughness: 0.2, metalness: 0.68 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(b.cx, b.minY - 0.85, b.cz);
  group.add(water);

  // Giant docked cargo ship silhouette in the harbor
  const hullMat = new T.MeshStandardMaterial({ color: 0x262e38, roughness: 0.65, metalness: 0.4 });
  const redHullMat = new T.MeshStandardMaterial({ color: 0x7d2922, roughness: 0.7 });
  const ship = new T.Group();
  ship.position.set(b.cx, b.minY - 0.4, b.minZ - 58);
  const shipBody = new T.Mesh(new T.BoxGeometry(74, 8, 18), hullMat);
  shipBody.position.y = 4;
  const shipTrim = new T.Mesh(new T.BoxGeometry(75, 2.2, 18.4), redHullMat);
  shipTrim.position.y = 0.6;
  const bridge = new T.Mesh(new T.BoxGeometry(12, 14, 15), new T.MeshStandardMaterial({ color: 0xd9dfe6, roughness: 0.5 }));
  bridge.position.set(24, 15, 0);
  const funnel = new T.Mesh(new T.CylinderGeometry(2.2, 2.8, 7, 10), new T.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.5 }));
  funnel.position.set(24, 24, 0);
  ship.add(shipBody, shipTrim, bridge, funnel);
  group.add(ship);

  // 3 Towering Harbor Gantry Cranes
  const craneMat = new T.MeshStandardMaterial({ color: 0xd9862b, roughness: 0.52, metalness: 0.42 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x2f3742, roughness: 0.58, metalness: 0.5 });
  for (const [cx, cz, dir] of [[-b.rx - 12, -10, -1], [b.rx + 12, 10, 1], [-b.rx - 12, 18, -1]]) {
    const leg1 = new T.Mesh(new T.BoxGeometry(1.4, 25, 1.4), craneMat);
    leg1.position.set(cx, b.minY + 12.5, cz - 7);
    const leg2 = new T.Mesh(new T.BoxGeometry(1.4, 25, 1.4), craneMat);
    leg2.position.set(cx, b.minY + 12.5, cz + 7);
    const boom = new T.Mesh(new T.BoxGeometry(36, 1.7, 2.2), craneMat);
    boom.position.set(cx - dir * 9, b.minY + 24.5, cz);
    const cab = new T.Mesh(new T.BoxGeometry(4.2, 3.2, 3.2), steelMat);
    cab.position.set(cx - dir * 3, b.minY + 22, cz);
    const beacon = new T.Mesh(new T.SphereGeometry(0.5, 8, 8), new T.MeshBasicMaterial({ color: 0xff8033 }));
    beacon.position.set(cx - dir * 25, b.minY + 25.6, cz);
    group.add(leg1, leg2, boom, cab, beacon);
  }

  // 64 Stacked shipping containers strictly outside dock perimeter
  const rand = seeded(505);
  const cGeo = new T.BoxGeometry(6.4, 2.9, 2.6);
  const palette = [0x8f3929, 0x264b6e, 0xc77e28, 0x2c6358];
  for (let p = 0; p < palette.length; p++) {
    const mat = new T.MeshStandardMaterial({ color: palette[p], roughness: 0.6, metalness: 0.35 });
    const inst = new T.InstancedMesh(cGeo, mat, 16);
    const d = new T.Object3D();
    for (let i = 0; i < 16; i++) {
      const a = ((p * 16 + i) / 64) * Math.PI * 2;
      const r = b.outerR + 9 + (i % 3) * 6;
      const [cx, cz] = pushOutsideRect(b.cx + Math.cos(a) * r, b.cz + Math.sin(a) * r, b, 9);
      const stack = i % 3;
      d.position.set(cx, b.minY + 1.45 + stack * 2.95, cz);
      d.rotation.set(0, a + (rand() > 0.5 ? 0 : Math.PI * 0.5), 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  addSkyBeacons(group, [[b.minX - 4, b.minY, b.minZ - 4], [b.maxX + 4, b.minY, b.maxZ + 4]], 45, 0xffaa55, 0.45);
  addParticles(w, group, { count: 180, radius: 46, minY: b.minY + 1, maxY: b.maxY + 14, color: 0xffbe78, size: 0.36, mode: "float", speed: 0.9, seed: 506 });
}

function buildRuinsScenery(w, group, b) {
  // Full 32-column Roman marble coliseum with 2-tier seating & crimson banners
  const marbleMat = new T.MeshStandardMaterial({ color: 0xc2b299, roughness: 0.68, metalness: 0.08 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xe6b85c, roughness: 0.32, metalness: 0.78 });
  const bannerMat = new T.MeshStandardMaterial({ color: 0x991f28, roughness: 0.8 });
  const count = 32;
  const colGeo = new T.CylinderGeometry(0.95, 1.15, 14, 12);
  const colInst = new T.InstancedMesh(colGeo, marbleMat, count);
  const capInst = new T.InstancedMesh(new T.BoxGeometry(2.9, 1.1, 2.9), goldMat, count);
  const banInst = new T.InstancedMesh(new T.BoxGeometry(1.4, 5.5, 0.14), bannerMat, count);
  const d = new T.Object3D();
  const radius = b.outerR + 7;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = b.cx + Math.cos(a) * radius;
    const z = b.cz + Math.sin(a) * radius;
    d.position.set(x, b.minY + 7, z);
    d.rotation.set(0, -a, 0);
    d.scale.setScalar(1);
    d.updateMatrix();
    colInst.setMatrixAt(i, d.matrix);
    d.position.set(x, b.minY + 14.4, z);
    d.updateMatrix();
    capInst.setMatrixAt(i, d.matrix);
    d.position.set(b.cx + Math.cos(a) * (radius - 1.2), b.minY + 10.5, b.cz + Math.sin(a) * (radius - 1.2));
    d.rotation.set(0, -a + Math.PI * 0.5, 0);
    d.updateMatrix();
    banInst.setMatrixAt(i, d.matrix);
  }
  colInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  banInst.instanceMatrix.needsUpdate = true;
  group.add(colInst, capInst, banInst);

  const crown = new T.Mesh(new T.TorusGeometry(radius, 0.95, 8, 56), marbleMat);
  crown.rotation.x = Math.PI / 2;
  crown.position.set(b.cx, b.minY + 15.2, b.cz);
  group.add(crown);

  for (const [fx, fz] of [[b.minX - 4, b.minZ - 4], [b.maxX + 4, b.minZ - 4], [b.minX - 4, b.maxZ + 4], [b.maxX + 4, b.maxZ + 4]]) {
    addFlameBrazier(w, group, fx, b.minY + 2, fz, 0xff8822, 1.35);
  }
  addPineTrees(group, 48, radius + 8, radius + 48, b.minY - 1, false, 606);
}

function buildWastelandScenery(w, group, b) {
  addMesaRing(group, 38, b.outerR + 42, b.outerR + 115, b.minY - 6, 30, 74, 0x85553b, 707);

  const rustMat = new T.MeshStandardMaterial({ color: 0x6e4733, roughness: 0.78, metalness: 0.45 });
  const bladeMat = new T.MeshStandardMaterial({ color: 0xa68972, roughness: 0.65, metalness: 0.35 });
  const spots = [[b.minX - 24, b.minZ - 24], [b.maxX + 24, b.minZ - 24], [b.minX - 24, b.maxZ + 24], [b.maxX + 24, b.maxZ + 24], [b.cx, b.minZ - 30], [b.cx, b.maxZ + 30], [b.minX - 30, b.cz], [b.maxX + 30, b.cz]];
  for (const [wx, wz] of spots) {
    const tower = new T.Mesh(new T.CylinderGeometry(0.9, 1.9, 36, 8), rustMat);
    tower.position.set(wx, b.minY + 18, wz);
    group.add(tower);
    const rotor = new T.Group();
    rotor.position.set(wx, b.minY + 35, wz);
    for (let k = 0; k < 3; k++) {
      const blade = new T.Mesh(new T.BoxGeometry(1.1, 15, 0.35), bladeMat);
      blade.position.y = 7.5;
      const arm = new T.Group();
      arm.rotation.z = (k / 3) * Math.PI * 2;
      arm.add(blade);
      rotor.add(arm);
    }
    group.add(rotor);
    w.sceneryAnimated.push({ type: "spinZ", mesh: rotor, speed: 0.7 + (wx % 3) * 0.15 });
  }

  addParticles(w, group, { count: 340, radius: 145, minY: b.minY + 0.5, maxY: b.maxY + 24, color: 0xe6a873, size: 0.65, mode: "float", speed: 2.9, seed: 708 });
}

function buildMeridianScenery(w, group, b) {
  const cyan = 0x64d8ff;
  const planetGroup = new T.Group();
  planetGroup.position.set(115, 42, -135);
  const planet = new T.Mesh(
    new T.SphereGeometry(44, 32, 24),
    new T.MeshStandardMaterial({ color: 0x1d4f8a, roughness: 0.72, metalness: 0.1, emissive: 0x0c2447, emissiveIntensity: 0.5 }),
  );
  const planetRing = new T.Mesh(
    new T.RingGeometry(54, 82, 64),
    new T.MeshBasicMaterial({ color: 0x73ccff, side: T.DoubleSide, transparent: true, opacity: 0.42 }),
  );
  planetRing.rotation.x = Math.PI * 0.42;
  planetRing.rotation.y = 0.25;
  planetGroup.add(planet, planetRing);
  group.add(planetGroup);
  w.sceneryAnimated.push({ type: "spin", mesh: planetGroup, speed: 0.03 });

  const ringMat = new T.MeshStandardMaterial({ color: 0x293b54, roughness: 0.38, metalness: 0.7, emissive: cyan, emissiveIntensity: 0.45 });
  const orbitalRing = new T.Mesh(new T.TorusGeometry(b.outerR + 18, 0.95, 10, 64), ringMat);
  orbitalRing.rotation.x = Math.PI * 0.46;
  orbitalRing.position.set(b.cx, b.minY + 12, b.cz);
  group.add(orbitalRing);
  w.sceneryAnimated.push({ type: "spin", mesh: orbitalRing, speed: 0.09 });

  // 72 Floating asteroids outside the station
  const rand = seeded(808);
  const rockGeo = new T.DodecahedronGeometry(1, 0);
  const rockMat = new T.MeshStandardMaterial({ color: 0x5c687a, roughness: 0.85, metalness: 0.2, flatShading: true });
  const rocks = new T.InstancedMesh(rockGeo, rockMat, 72);
  const d = new T.Object3D();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = b.outerR + 22 + rand() * 52;
    const s = 1.4 + rand() * 4.6;
    d.position.set(Math.cos(a) * r, b.minY - 12 + rand() * 44, Math.sin(a) * r);
    d.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    d.scale.set(s, s * 0.78, s * 1.15);
    d.updateMatrix();
    rocks.setMatrixAt(i, d.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  group.add(rocks);

  addParticles(w, group, { count: 260, radius: 78, minY: b.minY - 8, maxY: b.maxY + 28, color: cyan, size: 0.42, mode: "float", speed: 1.0, seed: 809 });
}

function buildSpireScenery(w, group, b) {
  const neonColors = [0x73ccff, 0x9b6bff, 0xff4fd8];
  const rand = seeded(909);
  const towerGeo = new T.BoxGeometry(1, 1, 1);
  const towerMat = new T.MeshStandardMaterial({ color: 0x10182b, roughness: 0.45, metalness: 0.55 });
  const trimMat = new T.MeshBasicMaterial({ color: 0x8b7dff });
  const towers = new T.InstancedMesh(towerGeo, towerMat, 60);
  const trims = new T.InstancedMesh(towerGeo, trimMat, 60);
  const d = new T.Object3D();
  const radiusBase = b.outerR + 24;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r = radiusBase + (i % 5) * 18;
    const h = 45 + rand() * 85;
    const wdt = 8 + rand() * 11;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    d.position.set(x, b.minY + h * 0.25 - 24, z);
    d.rotation.set(0, -a, 0);
    d.scale.set(wdt, h, wdt);
    d.updateMatrix();
    towers.setMatrixAt(i, d.matrix);
    d.position.set(x, b.minY + h * 0.72 - 24, z);
    d.scale.set(wdt + 0.3, 0.75, wdt + 0.3);
    d.updateMatrix();
    trims.setMatrixAt(i, d.matrix);
  }
  towers.instanceMatrix.needsUpdate = true;
  trims.instanceMatrix.needsUpdate = true;
  group.add(towers, trims);

  const holo1 = makeHoloTexture("HALCYON SPIRE", "SETOR CIBERNÉTICO • NÍVEL OMEGA", "#8b7dff", "#090b1f");
  const holo2 = makeHoloTexture("ZERO DISTANCE", "ZONA DE COMBATE NEON-NOIR", "#73ccff", "#071124");
  w.detailTextures?.push(holo1, holo2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = Math.max(b.rx, b.rz) + 15;
    const billboard = new T.Mesh(
      new T.PlaneGeometry(18, 6.8),
      new T.MeshBasicMaterial({ map: i % 2 === 0 ? holo1 : holo2, side: T.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    billboard.position.set(Math.cos(a) * r, b.maxY + 8, Math.sin(a) * r);
    billboard.lookAt(b.cx, b.maxY + 8, b.cz);
    group.add(billboard);
  }

  const droneGeo = new T.BoxGeometry(2.4, 0.45, 0.95);
  for (let i = 0; i < 10; i++) {
    const drone = new T.Mesh(droneGeo, new T.MeshBasicMaterial({ color: neonColors[i % 3] }));
    group.add(drone);
    w.sceneryAnimated.push({ type: "orbit", mesh: drone, radius: Math.max(b.rx, b.rz) + 12 + (i % 4) * 7, y: b.maxY + 3 + (i % 4) * 4, speed: (i % 2 ? 1 : -1) * (0.35 + i * 0.04), phase: i * 0.8 });
  }

  addSkyBeacons(group, [[b.minX - 6, b.minY, b.minZ - 6], [b.maxX + 6, b.minY, b.maxZ + 6], [b.minX - 6, b.minY, b.maxZ + 6], [b.maxX + 6, b.minY, b.minZ - 6]], 95, 0x8b7dff, 0.55);
  addParticles(w, group, { count: 280, radius: 66, minY: b.minY, maxY: b.maxY + 32, color: 0x73ccff, size: 0.36, mode: "fall", speed: 3.5, seed: 910 });
}

function buildFoundryScenery(w, group, b) {
  const lavaColor = 0xff5a1f;
  const lavaSea = new T.Mesh(new T.CircleGeometry(180, 48), new T.MeshBasicMaterial({ color: lavaColor }));
  lavaSea.rotation.x = -Math.PI / 2;
  lavaSea.position.set(b.cx, b.minY - 8.5, b.cz);
  group.add(lavaSea);

  addMountainRing(group, 36, b.outerR + 46, b.outerR + 96, b.minY - 9, 22, 52, 0x1c1414, false, 1010);

  const steelMat = new T.MeshStandardMaterial({ color: 0x2b2220, roughness: 0.6, metalness: 0.6 });
  const glowMat = new T.MeshBasicMaterial({ color: 0xff7b29 });
  for (const [cx, cz] of [[b.minX - 9, b.cz], [b.maxX + 9, b.cz], [b.cx, b.minZ - 9], [b.cx, b.maxZ + 9], [b.minX - 9, b.minZ - 9], [b.maxX + 9, b.maxZ + 9]]) {
    const pot = new T.Mesh(new T.CylinderGeometry(3.5, 2.5, 6.5, 12), steelMat);
    pot.position.set(cx, b.minY + 4, cz);
    const moltenTop = new T.Mesh(new T.CylinderGeometry(3.2, 3.2, 0.4, 12), glowMat);
    moltenTop.position.set(cx, b.minY + 7.2, cz);
    group.add(pot, moltenTop);
    addFlameBrazier(w, group, cx, b.minY + 7.4, cz, 0xff621a, 1.65);
  }

  addParticles(w, group, { count: 420, radius: 64, minY: b.minY - 5, maxY: b.maxY + 28, color: 0xff8833, size: 0.48, mode: "rise", speed: 2.6, seed: 1011 });
}

function buildOutpostScenery(w, group, b) {
  addMountainRing(group, 36, b.outerR + 46, b.outerR + 108, b.minY - 5, 26, 56, 0x3b4738, false, 1111);
  addPineTrees(group, 90, b.outerR + 10, b.outerR + 54, b.minY - 0.5, false, 1112);
  addHelipad(group, b.cx, b.minY, b.minZ - 14, 0xa8e06c);
  addRadarTower(w, group, b.minX - 9, b.minY, b.minZ - 9, 0xa8e06c, 17);
  addRadarTower(w, group, b.maxX + 9, b.minY, b.maxZ + 9, 0xffaa44, 17);
  addParticles(w, group, { count: 180, radius: 78, minY: b.minY + 1, maxY: b.maxY + 18, color: 0xd6e6bd, size: 0.36, mode: "float", speed: 1.2, seed: 1113 });
}

function buildBadlandsScenery(w, group, b) {
  addMesaRing(group, 36, b.outerR + 44, b.outerR + 112, b.minY - 5, 24, 58, 0x9c4830, 1212);

  const archMat = new T.MeshStandardMaterial({ color: 0xa64e33, roughness: 0.88, metalness: 0.04, flatShading: true });
  for (const [ax, az, rot] of [[b.cx, b.minZ - 34, 0], [b.cx, b.maxZ + 34, 0], [b.minX - 34, b.cz, Math.PI / 2], [b.maxX + 34, b.cz, Math.PI / 2]]) {
    const arch = new T.Mesh(new T.TorusGeometry(16, 3.6, 7, 16, Math.PI), archMat);
    arch.position.set(ax, b.minY - 1, az);
    arch.rotation.y = rot;
    group.add(arch);
  }

  const rand = seeded(1213);
  const cactusMat = new T.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.82 });
  const cGeo = new T.CylinderGeometry(0.45, 0.55, 5.2, 7);
  const cacti = new T.InstancedMesh(cGeo, cactusMat, 60);
  const d = new T.Object3D();
  for (let i = 0; i < 60; i++) {
    const a = rand() * Math.PI * 2;
    const r = b.outerR + 9 + rand() * 38;
    const [cx, cz] = pushOutsideRect(b.cx + Math.cos(a) * r, b.cz + Math.sin(a) * r, b, 9);
    const s = 0.8 + rand() * 0.95;
    d.position.set(cx, b.minY + 2.4 * s, cz);
    d.rotation.set(0, rand() * Math.PI, 0);
    d.scale.setScalar(s);
    d.updateMatrix();
    cacti.setMatrixAt(i, d.matrix);
  }
  cacti.instanceMatrix.needsUpdate = true;
  group.add(cacti);

  addParticles(w, group, { count: 240, radius: 88, minY: b.minY + 0.5, maxY: b.maxY + 20, color: 0xffb978, size: 0.44, mode: "float", speed: 1.9, seed: 1214 });
}

const SCENERY_BUILDERS = {
  skybreak: buildSkybreakScenery,
  breakwater: buildBreakwaterScenery,
  facility: buildFacilityScenery,
  highlands: buildHighlandsScenery,
  warehouse: buildWarehouseScenery,
  ruins: buildRuinsScenery,
  wasteland: buildWastelandScenery,
  meridian: buildMeridianScenery,
  spire: buildSpireScenery,
  foundry: buildFoundryScenery,
  outpost: buildOutpostScenery,
  badlands: buildBadlandsScenery,
  surf_nebula: (w, group) => {
    addParticles(w, group, { count: 90, radius: 70, minY: -10, maxY: 36, color: 0x64d8ff, size: 0.45, mode: "float", speed: 1.0, seed: 1313 });
  },
  surf_mesa_chill: (w, group) => {
    addMesaRing(group, 18, 160, 260, -25, 40, 85, 0x9c4830, 1515);
    addParticles(w, group, { count: 110, radius: 120, minY: 0, maxY: 110, color: 0xffc278, size: 0.5, mode: "float", speed: 1.4, seed: 1516 });
  },
  bhop_hyperion: (w, group) => {
    addParticles(w, group, { count: 90, radius: 70, minY: 0, maxY: 32, color: 0xffd166, size: 0.45, mode: "rise", speed: 1.1, seed: 1414 });
  },
  bhop_forest_chill: (w, group) => {
    addPineTrees(group, 28, 85, 165, 2, false, 1616);
    addParticles(w, group, { count: 100, radius: 100, minY: 4, maxY: 32, color: 0xd8ffd4, size: 0.42, mode: "float", speed: 1.0, seed: 1617 });
  },
};

export function attachMapScenery(w, id, visualRoot = null) {
  if (!w?.root || w.sceneryAttached) return;
  w.sceneryAttached = true;
  w.sceneryAnimated = w.sceneryAnimated || [];
  w.detailTextures = w.detailTextures || [];

  const group = new T.Group();
  group.name = `scenery_${id}`;
  w.root.add(group);
  w.sceneryGroup = group;

  const bounds = getBounds(w, visualRoot);
  if (!["surf_nebula", "surf_mesa_chill", "bhop_hyperion", "bhop_forest_chill"].includes(id)) addArenaArchitecturalFrame(w, group, id, bounds);
  const fn = SCENERY_BUILDERS[id];
  if (fn) fn(w, group, bounds);
}

export function animateMapScenery(w, time) {
  const list = w?.sceneryAnimated;
  if (!list?.length) return;
  for (const a of list) {
    if (a.type === "spin") a.mesh.rotation.y = time * a.speed;
    else if (a.type === "spinX") a.mesh.rotation.x = time * a.speed;
    else if (a.type === "spinZ") a.mesh.rotation.z = time * a.speed;
    else if (a.type === "bob") a.mesh.position.y = a.baseY + Math.sin(time * a.speed + a.phase) * a.amp;
    else if (a.type === "orbit") {
      const ang = time * a.speed + a.phase;
      a.mesh.position.set(Math.cos(ang) * a.radius, a.y + Math.sin(time * 1.4 + a.phase) * 1.2, Math.sin(ang) * a.radius);
      a.mesh.rotation.y = -ang;
    } else if (a.type === "flame") {
      const s = 0.88 + Math.sin(time * 11 + a.phase) * 0.16 + Math.cos(time * 17 + a.phase) * 0.08;
      a.flame.scale.set(1, s, 1);
      a.flame.position.y = a.baseY + (s - 1) * 0.6;
      a.inner.scale.set(1, s * 0.95, 1);
      a.inner.position.y = a.innerY + (s - 1) * 0.4;
    } else if (a.type === "particles") {
      const attr = a.pts.geometry.attributes.position;
      const arr = attr.array;
      const vel = a.vel;
      const dt = 0.016;
      const spanY = a.maxY - a.minY;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += vel[i] * dt;
        arr[i + 1] += vel[i + 1] * dt;
        arr[i + 2] += vel[i + 2] * dt;
        if (arr[i + 1] < a.minY) arr[i + 1] += spanY;
        else if (arr[i + 1] > a.maxY) arr[i + 1] -= spanY;
      }
      attr.needsUpdate = true;
    }
  }
}
