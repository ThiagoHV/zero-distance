import * as T from "../../vendor/three.module.js";
import { mergeGeometries } from "../../vendor/BufferGeometryUtils.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";
import { KTX2Loader } from "../../vendor/KTX2Loader.js";
import { MeshoptDecoder } from "../../vendor/meshopt_decoder.module.js";

export const SOURCE_INCH = 0.0254;
export const REAL_DEFUSAL_MAP_IDS = Object.freeze([
  "de_dust2",
  "de_mirage",
  "de_vertigo",
  "de_cache",
  "de_nuke",
  "de_inferno",
]);

const SHORT_ID = {
  de_dust2: "dust2",
  de_mirage: "mirage",
  de_vertigo: "vertigo",
  de_cache: "cache",
  de_nuke: "nuke",
  de_inferno: "inferno",
};

const RADAR_FALLBACK = {
  de_dust2: { pos_x: -2476, pos_y: 3239, scale: 4.4 },
  de_mirage: { pos_x: -3230, pos_y: 1713, scale: 5.0 },
  de_vertigo: { pos_x: -3168, pos_y: 1762, scale: 4.0 },
  de_cache: { pos_x: -2000, pos_y: 3250, scale: 5.5 },
  de_nuke: { pos_x: -3453, pos_y: 2887, scale: 7.0 },
  de_inferno: { pos_x: -2087, pos_y: 3870, scale: 4.9 },
};

const ASSET_BASE = new URL("../../assets/de_maps/", import.meta.url).href;
const BASIS_PATH = new URL("../../vendor/basis/", import.meta.url).href;

const dataCache = new Map();
let sharedKtx2 = null;

function getKtx2Loader(renderer) {
  if (typeof document === "undefined") return null;
  if (!sharedKtx2) {
    sharedKtx2 = new KTX2Loader();
    sharedKtx2.setTranscoderPath(BASIS_PATH);
  }
  if (renderer) sharedKtx2.detectSupport(renderer);
  return sharedKtx2;
}

async function gunzipBuffer(ab) {
  const bytes = new Uint8Array(ab);
  // Check gzip magic 0x1f 0x8b
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) return ab;
  if (typeof DecompressionStream !== "undefined") {
    const ds = new DecompressionStream("gzip");
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return await new Response(stream).arrayBuffer();
  }
  const { gunzipSync } = await import("zlib");
  const out = gunzipSync(bytes);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}

async function fetchJsonOptional(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

async function fetchGzipGlb(url, renderer = null, withKtx2 = true) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} loading ${url}`);
  const ab = await gunzipBuffer(await r.arrayBuffer());
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  if (withKtx2) {
    const ktx2 = getKtx2Loader(renderer);
    if (ktx2) loader.setKTX2Loader(ktx2);
  }
  return await loader.parseAsync(ab, url.slice(0, url.lastIndexOf("/") + 1));
}

function getInteractFlags(obj) {
  const flags = [];
  let p = obj;
  while (p) {
    if (Array.isArray(p.userData?.InteractAs)) {
      for (const f of p.userData.InteractAs) flags.push(String(f));
    }
    p = p.parent;
  }
  return flags;
}

function extractColliderGeometry(scene, navBounds) {
  const playerGeos = [];
  const bulletGeos = [];
  const hasBounds = Array.isArray(navBounds) && navBounds.length >= 4;
  const bMinX = hasBounds ? navBounds[0] - 28 : -Infinity;
  const bMinZ = hasBounds ? navBounds[1] - 28 : -Infinity;
  const bMaxX = hasBounds ? navBounds[2] + 28 : Infinity;
  const bMaxZ = hasBounds ? navBounds[3] + 28 : Infinity;
  const _va = new T.Vector3();
  const _vb = new T.Vector3();
  const _vc = new T.Vector3();
  scene.updateMatrixWorld(true);
  let totalSceneTris = 0;
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const idx = obj.geometry.getIndex();
    totalSceneTris += idx ? Math.floor(idx.count / 3) : Math.floor(obj.geometry.getAttribute("position").count / 3);
  });
  const filterMicroSlivers = totalSceneTris > 600000;
  const _ab = new T.Vector3();
  const _ac = new T.Vector3();
  const _cross = new T.Vector3();

  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const flags = getInteractFlags(obj);
    if (flags.includes("sky") || flags.includes("csgo_grenadeclip")) return;
    if (flags.includes("npcclip") && !flags.includes("playerclip")) return;
    if (flags.includes("ladder") && flags.length === 1) return;

    const srcPos = obj.geometry.getAttribute("position");
    const index = obj.geometry.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(srcPos.count / 3);
    const mw = obj.matrixWorld;
    const kept = [];
    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      _va.set(srcPos.getX(i0), srcPos.getY(i0), srcPos.getZ(i0)).applyMatrix4(mw);
      _vb.set(srcPos.getX(i1), srcPos.getY(i1), srcPos.getZ(i1)).applyMatrix4(mw);
      _vc.set(srcPos.getX(i2), srcPos.getY(i2), srcPos.getZ(i2)).applyMatrix4(mw);
      const tMaxX = Math.max(_va.x, _vb.x, _vc.x), tMinX = Math.min(_va.x, _vb.x, _vc.x);
      const tMaxZ = Math.max(_va.z, _vb.z, _vc.z), tMinZ = Math.min(_va.z, _vb.z, _vc.z);
      if (tMaxX < bMinX || tMinX > bMaxX || tMaxZ < bMinZ || tMinZ > bMaxZ) continue;
      if (tMaxX - tMinX > 120 || tMaxZ - tMinZ > 120) continue;
      if (filterMicroSlivers) {
        _ab.subVectors(_vb, _va);
        _ac.subVectors(_vc, _va);
        _cross.crossVectors(_ab, _ac);
        if (_cross.lengthSq() < 1.6e-5) continue;
      }
      kept.push(_va.x, _va.y, _va.z, _vb.x, _vb.y, _vb.z, _vc.x, _vc.y, _vc.z);
    }
    if (kept.length < 9) return;

    const posOnly = new T.BufferGeometry();
    posOnly.setAttribute("position", new T.Float32BufferAttribute(kept, 3));

    const isClipOnly = flags.includes("playerclip") || flags.includes("passbullets");
    playerGeos.push(posOnly);
    if (!isClipOnly) {
      const bClone = new T.BufferGeometry();
      bClone.setAttribute("position", posOnly.getAttribute("position").clone());
      bulletGeos.push(bClone);
    }
  });

  let playerCol = null;
  let bulletCol = null;
  if (playerGeos.length) {
    playerCol = mergeGeometries(playerGeos, false);
    playerGeos.forEach((g) => g.dispose());
  }
  if (bulletGeos.length) {
    bulletCol = mergeGeometries(bulletGeos, false);
    bulletGeos.forEach((g) => g.dispose());
  }
  return { playerCol, bulletCol };
}

function buildNavSpatialGrid(areas) {
  const cell = 4;
  const grid = new Map();
  const byId = new Map();
  for (let i = 0; i < areas.length; i++) {
    const a = areas[i];
    byId.set(a.id, i);
    const r = a.rect;
    if (!r || r.length < 4) continue;
    const x0 = Math.floor(Math.min(r[0], r[2]) / cell);
    const x1 = Math.floor(Math.max(r[0], r[2]) / cell);
    const z0 = Math.floor(Math.min(r[1], r[3]) / cell);
    const z1 = Math.floor(Math.max(r[1], r[3]) / cell);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const k = `${x},${z}`;
        let list = grid.get(k);
        if (!list) {
          list = [];
          grid.set(k, list);
        }
        list.push(i);
      }
    }
  }
  return { cell, grid, byId };
}

function findNearestNavIdx(areas, navMeta, pos) {
  if (!areas?.length) return -1;
  const { cell, grid } = navMeta;
  const cx = Math.floor(pos.x / cell);
  const cz = Math.floor(pos.z / cell);
  let best = -1;
  let bestScore = Infinity;
  for (let rad = 0; rad <= 3; rad++) {
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dz = -rad; dz <= rad; dz++) {
        if (rad > 0 && Math.abs(dx) < rad && Math.abs(dz) < rad) continue;
        const list = grid.get(`${cx + dx},${cz + dz}`);
        if (!list) continue;
        for (const idx of list) {
          const a = areas[idx];
          const dy = Math.abs(pos.y - a.center[1]);
          if (dy > 4.2 && rad < 2) continue;
          const d =
            (pos.x - a.center[0]) ** 2 +
            (pos.z - a.center[2]) ** 2 +
            dy * dy * 4;
          if (d < bestScore) {
            bestScore = d;
            best = idx;
          }
        }
      }
    }
    if (best >= 0 && bestScore < 16) return best;
  }
  if (best >= 0) return best;
  for (let i = 0; i < areas.length; i++) {
    const a = areas[i];
    const d =
      (pos.x - a.center[0]) ** 2 +
      (pos.z - a.center[2]) ** 2 +
      ((pos.y - a.center[1]) * 2.2) ** 2;
    if (d < bestScore) {
      bestScore = d;
      best = i;
    }
  }
  return best;
}

function aStarNavPath(areas, navMeta, fromPos, toPos, maxNodes = 450) {
  if (!areas?.length) return [];
  const startIdx = findNearestNavIdx(areas, navMeta, fromPos);
  const goalIdx = findNearestNavIdx(areas, navMeta, toPos);
  if (startIdx < 0 || goalIdx < 0) return [];
  if (startIdx === goalIdx) return [new T.Vector3(toPos.x, toPos.y, toPos.z)];

  const { byId } = navMeta;
  const gScore = new Float32Array(areas.length).fill(Infinity);
  const fScore = new Float32Array(areas.length).fill(Infinity);
  const cameFrom = new Int32Array(areas.length).fill(-1);
  const closed = new Uint8Array(areas.length);

  const gc = areas[goalIdx].center;
  const h = (idx) => {
    const c = areas[idx].center;
    return Math.hypot(c[0] - gc[0], c[1] - gc[1], c[2] - gc[2]);
  };

  gScore[startIdx] = 0;
  fScore[startIdx] = h(startIdx);
  const open = [startIdx];
  const inOpen = new Uint8Array(areas.length);
  inOpen[startIdx] = 1;

  let visited = 0;
  let bestFallback = startIdx;
  let bestFallbackH = fScore[startIdx];

  while (open.length && visited < maxNodes) {
    let bestPos = 0;
    for (let i = 1; i < open.length; i++) {
      if (fScore[open[i]] < fScore[open[bestPos]]) bestPos = i;
    }
    const cur = open[bestPos];
    open[bestPos] = open[open.length - 1];
    open.pop();
    inOpen[cur] = 0;

    if (cur === goalIdx) {
      bestFallback = cur;
      break;
    }
    closed[cur] = 1;
    visited++;

    const ch = h(cur);
    if (ch < bestFallbackH) {
      bestFallbackH = ch;
      bestFallback = cur;
    }

    const curArea = areas[cur];
    const links = curArea.links || [];
    for (let i = 0; i < links.length; i++) {
      const nbIdx = byId.get(links[i]);
      if (nbIdx === undefined || closed[nbIdx]) continue;
      const nb = areas[nbIdx];
      const step = Math.hypot(
        nb.center[0] - curArea.center[0],
        (nb.center[1] - curArea.center[1]) * 1.4,
        nb.center[2] - curArea.center[2],
      );
      const tentG = gScore[cur] + step;
      if (tentG < gScore[nbIdx]) {
        cameFrom[nbIdx] = cur;
        gScore[nbIdx] = tentG;
        fScore[nbIdx] = tentG + h(nbIdx);
        if (!inOpen[nbIdx]) {
          open.push(nbIdx);
          inOpen[nbIdx] = 1;
        }
      }
    }
  }

  const endIdx = cameFrom[goalIdx] >= 0 ? goalIdx : bestFallback;
  const pts = [];
  let trace = endIdx;
  const guard = new Set();
  while (trace >= 0 && trace !== startIdx && !guard.has(trace)) {
    guard.add(trace);
    const c = areas[trace].center;
    pts.push(new T.Vector3(c[0], c[1], c[2]));
    trace = cameFrom[trace];
  }
  pts.reverse();
  if (endIdx === goalIdx) {
    pts.push(new T.Vector3(toPos.x, toPos.y, toPos.z));
  }
  return pts;
}

function sourceBoundsToWorldBox(sb) {
  // Source [x, y, z] -> Three.js [x * S, z * S, -y * S]
  const ax = sb[0] * SOURCE_INCH;
  const ay = sb[2] * SOURCE_INCH;
  const az = -sb[1] * SOURCE_INCH;
  const bx = sb[3] * SOURCE_INCH;
  const by = sb[5] * SOURCE_INCH;
  const bz = -sb[4] * SOURCE_INCH;
  return {
    minX: Math.min(ax, bx),
    minY: Math.min(ay, by),
    minZ: Math.min(az, bz),
    maxX: Math.max(ax, bx),
    maxY: Math.max(ay, by),
    maxZ: Math.max(az, bz),
  };
}

function parseBombsites(nav, bombSrc) {
  const sites = [];
  const siteLabels = ["A", "B"];
  if (Array.isArray(nav?.triggers?.sites) && nav.triggers.sites.length >= 2) {
    for (let i = 0; i < 2; i++) {
      const s = nav.triggers.sites[i];
      const hulls = (s.hulls || []).map((h) => ({
        minX: Math.min(h.min[0], h.max[0]),
        minY: Math.min(h.min[1], h.max[1]),
        minZ: Math.min(h.min[2], h.max[2]),
        maxX: Math.max(h.min[0], h.max[0]),
        maxY: Math.max(h.min[1], h.max[1]),
        maxZ: Math.max(h.min[2], h.max[2]),
      }));
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (const h of hulls) {
        minX = Math.min(minX, h.minX);
        minY = Math.min(minY, h.minY);
        minZ = Math.min(minZ, h.minZ);
        maxX = Math.max(maxX, h.maxX);
        maxY = Math.max(maxY, h.maxY);
        maxZ = Math.max(maxZ, h.maxZ);
      }
      const centerArr = nav.sites?.[i];
      const center = centerArr
        ? new T.Vector3(centerArr[0], centerArr[1], centerArr[2])
        : new T.Vector3((minX + maxX) * 0.5, minY, (minZ + maxZ) * 0.5);
      sites.push({
        index: i,
        name: siteLabels[i] || String(i + 1),
        center,
        hulls,
        minX,
        minY,
        minZ,
        maxX,
        maxY,
        maxZ,
        bombDamagePower: s.bombDamagePower || 1800,
      });
    }
    return sites;
  }

  // Dust II & fallback: use bomb-source bombsites or nav.sites
  const rawSites = bombSrc?.bombsites || [];
  for (let i = 0; i < 2; i++) {
    const sb = rawSites[i];
    const centerArr = nav?.sites?.[i];
    let box;
    if (sb && sb.length >= 6) {
      box = sourceBoundsToWorldBox(sb);
    } else if (centerArr) {
      box = {
        minX: centerArr[0] - 5.2,
        minY: centerArr[1] - 1.2,
        minZ: centerArr[2] - 5.2,
        maxX: centerArr[0] + 5.2,
        maxY: centerArr[1] + 2.6,
        maxZ: centerArr[2] + 5.2,
      };
    } else {
      box = { minX: -4, minY: -2, minZ: -4, maxX: 4, maxY: 2, maxZ: 4 };
    }
    const center = centerArr
      ? new T.Vector3(centerArr[0], centerArr[1], centerArr[2])
      : new T.Vector3((box.minX + box.maxX) * 0.5, box.minY, (box.minZ + box.maxZ) * 0.5);
    sites.push({
      index: i,
      name: siteLabels[i] || String(i + 1),
      center,
      hulls: [box],
      ...box,
      bombDamagePower: sb?.[6] || 1800,
    });
  }
  return sites;
}

function parseBuyZones(nav, dustBuyZones) {
  const raw = nav?.triggers?.zones?.length ? nav.triggers.zones : dustBuyZones?.zones || [];
  return raw.map((z) => ({
    team: z.team === "ct" ? "ct" : "t",
    minX: Math.min(z.min[0], z.max[0]),
    minY: Math.min(z.min[1], z.max[1]),
    minZ: Math.min(z.min[2], z.max[2]),
    maxX: Math.max(z.min[0], z.max[0]),
    maxY: Math.max(z.min[1], z.max[1]),
    maxZ: Math.max(z.min[2], z.max[2]),
  }));
}

const MAP_OPTIONAL_FILES = {
  de_dust2: { overview: "dust2-overview.json", bombSrc: "dust2-bomb-source.json", dustBuy: "dust2-buy-zones.json" },
  de_mirage: { cfg: "mirage-config.json", bombSrc: "mirage-bomb-source.json" },
  de_vertigo: { cfg: "vertigo-config.json", bombSrc: "vertigo-bomb-source.json", doors: "vertigo-doors.json" },
  de_cache: { cfg: "cache-config.json", doors: "cache-doors.json" },
  de_nuke: { cfg: "nuke-config.json", bombSrc: "nuke-bomb-source.json", doors: "nuke-doors.json" },
  de_inferno: { cfg: "inferno-config.json", doors: "inferno-doors.json" },
};

export async function loadDefusalBundle(mapId, renderer = null, preloaded = null) {
  const short = SHORT_ID[mapId];
  if (!short) throw new Error(`Unknown CS2 defusal map: ${mapId}`);
  const dirUrl = `${ASSET_BASE}${mapId}/`;
  const mf = MAP_OPTIONAL_FILES[mapId] || {};

  const [nav, cfg, overview, bombSrc, dustBuy, doorsJson, physicsGltf, visualGltf] = await Promise.all([
    preloaded?.nav ?? fetchJsonOptional(`${dirUrl}${short}-nav.json`),
    preloaded?.cfg ?? (mf.cfg ? fetchJsonOptional(`${dirUrl}${mf.cfg}`) : null),
    preloaded?.overview ?? (mf.overview ? fetchJsonOptional(`${dirUrl}${mf.overview}`) : null),
    preloaded?.bombSrc ?? (mf.bombSrc ? fetchJsonOptional(`${dirUrl}${mf.bombSrc}`) : null),
    preloaded?.dustBuy ?? (mf.dustBuy ? fetchJsonOptional(`${dirUrl}${mf.dustBuy}`) : null),
    preloaded?.doorsJson ?? (mf.doors ? fetchJsonOptional(`${dirUrl}${mf.doors}`) : null),
    preloaded?.physicsGltf ?? fetchGzipGlb(`${dirUrl}${short}-physics.glb.gz`, renderer, false),
    preloaded?.visualGltf ?? (typeof document !== "undefined" ? fetchGzipGlb(`${dirUrl}${short}.glb.gz`, renderer, true) : null),
  ]);

  return { short, dirUrl, nav, cfg, overview, bombSrc, dustBuy, doorsJson, physicsGltf, visualGltf };
}

function toFastMapMaterial(m, cache) {
  if (!m) return m;
  if (cache.has(m.uuid)) return cache.get(m.uuid);
  if (m.map && "anisotropy" in m.map) m.map.anisotropy = 1;
  if (!m.isMeshStandardMaterial) {
    cache.set(m.uuid, m);
    return m;
  }
  const lam = new T.MeshLambertMaterial({
    color: m.color ? m.color.clone() : new T.Color(0xffffff),
    map: m.map || null,
    alphaMap: m.alphaMap || null,
    alphaTest: m.alphaTest || 0,
    transparent: !!m.transparent,
    opacity: m.opacity ?? 1,
    side: m.side ?? T.FrontSide,
    emissive: m.emissive ? m.emissive.clone() : new T.Color(0x000000),
    emissiveMap: m.emissiveMap || null,
    emissiveIntensity: m.emissiveIntensity ?? 1,
    vertexColors: !!m.vertexColors,
    flatShading: true,
  });
  cache.set(m.uuid, lam);
  return lam;
}

function optimizeDefusalVisuals(visRoot, doorsJson, mapId, nav = null) {
  const doorRenderNames = new Set();
  for (const d of doorsJson?.doors || []) {
    for (const rn of d.renderNames || []) doorRenderNames.add(rn);
  }
  visRoot.updateMatrixWorld(true);
  const isHeavyMap = mapId !== "de_dust2";
  const bnd = Array.isArray(nav?.bounds) && nav.bounds.length >= 4 ? nav.bounds : null;
  let playMinY = Infinity;
  let playMaxY = -Infinity;
  if (Array.isArray(nav?.areas)) {
    for (const a of nav.areas) {
      const y = a?.center?.[1];
      if (Number.isFinite(y)) {
        if (y < playMinY) playMinY = y;
        if (y > playMaxY) playMaxY = y;
      }
    }
  }
  const hasPlayY = Number.isFinite(playMinY) && Number.isFinite(playMaxY);
  const matCache = new Map();
  const batches = new Map();
  const toRemove = [];
  const _box = new T.Box3();
  const _size = new T.Vector3();
  const _center = new T.Vector3();
  const CELL = 36;

  visRoot.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    if (doorRenderNames.has(o.name)) {
      o.castShadow = false;
      o.receiveShadow = true;
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => toFastMapMaterial(m, matCache))
        : toFastMapMaterial(o.material, matCache);
      return;
    }
    o.frustumCulled = true;
    o.castShadow = false;
    o.matrixAutoUpdate = false;

    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const isDecalOrFoliage = mats.some(
      (m) => m && (m.transparent || (m.alphaTest && m.alphaTest > 0) || m.alphaMap),
    );

    _box.setFromObject(o);
    _box.getSize(_size);
    _box.getCenter(_center);
    const diag = _size.length();
    const outOfBounds =
      bnd &&
      (_center.x < bnd[0] - 12 ||
        _center.x > bnd[2] + 12 ||
        _center.z < bnd[1] - 12 ||
        _center.z > bnd[3] + 12);
    const outOfHeight =
      hasPlayY && (_box.min.y > playMaxY + 7.5 || _box.max.y < playMinY - 3.5);

    // Strip all non-gameplay clutter (small props, decals/foliage, skybox & out-of-bounds meshes)
    if (isDecalOrFoliage || diag < 1.15 || outOfBounds || outOfHeight) {
      o.visible = false;
      toRemove.push(o);
      return;
    }
    o.receiveShadow = diag >= 4.0;

    if (Array.isArray(o.material)) {
      o.material = o.material.map((m) => toFastMapMaterial(m, matCache));
      return;
    }
    o.material = toFastMapMaterial(o.material, matCache);
    if (!o.material || o.isSkinnedMesh) return;

    const vCount = o.geometry.attributes.position.count;
    if (vCount > 8000) return;
    const cx = isHeavyMap ? Math.floor(_center.x / CELL) : 0;
    const cz = isHeavyMap ? Math.floor(_center.z / CELL) : 0;
    const attrNames = Object.keys(o.geometry.attributes).sort().join(",");
    const key = `${o.material.uuid}|${o.geometry.index ? 1 : 0}|${attrNames}|${cx},${cz}`;
    let list = batches.get(key);
    if (!list) {
      list = { mat: o.material, items: [], verts: 0 };
      batches.set(key, list);
    }
    if (list.verts + vCount <= 45000) {
      list.items.push(o);
      list.verts += vCount;
    }
  });

  const mergedGroup = new T.Group();
  mergedGroup.name = "cs2_batched_static";
  mergedGroup.matrixAutoUpdate = false;
  for (const { mat, items } of batches.values()) {
    if (items.length < 3) continue;
    const geos = [];
    for (const m of items) {
      const g = m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new T.Mesh(merged, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = !isHeavyMap;
    mesh.frustumCulled = true;
    mesh.matrixAutoUpdate = false;
    mergedGroup.add(mesh);
    for (const m of items) toRemove.push(m);
  }

  for (const m of toRemove) {
    m.parent?.remove(m);
    m.geometry?.dispose?.();
  }
  if (mergedGroup.children.length) visRoot.add(mergedGroup);
}

export function attachRealDefusalMap(w, mapId, options = {}) {
  const short = SHORT_ID[mapId];
  const isNode = typeof document === "undefined";
  w.isRealDefusalMap = true;
  w.isRealCsCourse = false;
  w.csStages = [];
  w.csTeleports = [];
  w.csPushes = [];

  const task = (async () => {
    const bundle = await loadDefusalBundle(mapId, options.renderer || null, options.preloaded || null);
    const { nav, cfg, overview, bombSrc, dustBuy, doorsJson, physicsGltf, visualGltf } = bundle;

    // 1. Visual CS2 map mesh (batched by material for 60+ FPS)
    if (visualGltf?.scene) {
      const visRoot = visualGltf.scene;
      visRoot.name = `cs2_visual_${mapId}`;
      optimizeDefusalVisuals(visRoot, doorsJson, mapId, nav);
      w.root.add(visRoot);
      w.exactMapVisual = visRoot;
    }

    // 2. Collision mesh from CS2 physics GLB
    if (physicsGltf?.scene) {
      const { playerCol, bulletCol } = extractColliderGeometry(physicsGltf.scene, nav?.bounds);
      if (playerCol) w.physics.setTriangleCollider(playerCol);
      if (bulletCol) w.physics.setBulletCollider(bulletCol);
    }

    // 3. Verify spawns on top of solid floor
    const downDir = new T.Vector3(0, -1, 0);
    const verifyFloor = (arr) => {
      const v = new T.Vector3(arr[0], arr[1] + 0.05, arr[2]);
      const hit = w.physics.raycast(new T.Vector3(v.x, v.y + 0.65, v.z), downDir, 3.0);
      if (hit && hit.normal?.y > 0.55) v.y = hit.point.y + 0.04;
      return v;
    };

    const tSpawns = (nav?.spawns?.t || []).map((s, i) => ({
      pos: verifyFloor(s),
      yaw: ((nav.spawnAngles?.t?.[i] ?? 0) * Math.PI) / 180 - Math.PI / 2,
    }));
    const ctSpawns = (nav?.spawns?.ct || []).map((s, i) => ({
      pos: verifyFloor(s),
      yaw: ((nav.spawnAngles?.ct?.[i] ?? 0) * Math.PI) / 180 - Math.PI / 2,
    }));
    w.teamSpawns = { t: tSpawns, ct: ctSpawns };
    w.spawns = [...tSpawns.map((s) => s.pos.clone()), ...ctSpawns.map((s) => s.pos.clone())];
    w.spawnYaw = tSpawns[0]?.yaw ?? 0;
    w.trainingSpawn = (ctSpawns[0]?.pos || tSpawns[0]?.pos || new T.Vector3()).clone();
    w.trainingYaw = ctSpawns[0]?.yaw ?? 0;
    w.trainingTargets = (ctSpawns.length ? ctSpawns : tSpawns).slice(0, 5).map((s) => s.pos.clone());

    // 4. Bombsites A & B, Buy Zones, Ladders, NAV A*
    w.bombsites = parseBombsites(nav, bombSrc);
    w.buyZones = parseBuyZones(nav, dustBuy);
    w.inBuyZone = (pos, team) => {
      for (const z of w.buyZones) {
        if (z.team !== team) continue;
        if (
          pos.x >= z.minX - 0.3 &&
          pos.x <= z.maxX + 0.3 &&
          pos.y >= z.minY - 0.5 &&
          pos.y <= z.maxY + 1.5 &&
          pos.z >= z.minZ - 0.3 &&
          pos.z <= z.maxZ + 0.3
        ) {
          return true;
        }
      }
      return false;
    };
    w.ladders = (nav?.ladders || []).map((l) => {
      const normals = [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ];
      const n = normals[l.direction] || [0, 1];
      return {
        ...l,
        topVec: new T.Vector3(...l.top),
        bottomVec: new T.Vector3(...l.bottom),
        normal: new T.Vector3(n[0], 0, n[1]),
      };
    });

    const areas = nav?.areas || [];
    const navMeta = buildNavSpatialGrid(areas);
    w.navAreas = areas;
    w.findNavPath = (fromPos, toPos) => aStarNavPath(areas, navMeta, fromPos, toPos);
    w.getPlaceName = (pos) => {
      const idx = findNearestNavIdx(areas, navMeta, pos);
      return idx >= 0 ? areas[idx].place || "" : "";
    };

    // 5. Doors (dynamic AABB toggleable with E key on Nuke, Vertigo, Cache, Inferno)
    w.doors = [];
    if (Array.isArray(doorsJson?.doors)) {
      const visByName = new Map();
      w.exactMapVisual?.traverse((o) => {
        if (o.name) visByName.set(o.name, o);
      });
      const physByName = new Map();
      physicsGltf?.scene?.traverse((o) => {
        if (o.name) physByName.set(o.name, o);
      });
      for (const d of doorsJson.doors) {
        const meshes = (d.renderNames || []).map((n) => visByName.get(n)).filter(Boolean);
        const box = new T.Box3();
        for (const pName of d.physicsNames || []) {
          const po = physByName.get(pName);
          if (po) box.expandByObject(po);
        }
        if (box.isEmpty()) {
          for (const mo of meshes) box.expandByObject(mo);
        }
        if (!box.isEmpty()) {
          const dyn = {
            minX: box.min.x,
            minY: box.min.y,
            minZ: box.min.z,
            maxX: box.max.x,
            maxY: box.max.y,
            maxZ: box.max.z,
            enabled: true,
          };
          w.physics.dynamicBoxes.push(dyn);
          w.doors.push({
            id: d.id,
            group: d.group,
            pivot: new T.Vector3(...d.pivot),
            open: false,
            angle: 0,
            maxAngle: ((d.distance || 89) * Math.PI) / 180,
            locked: !!d.locked,
            meshes,
            dynBox: dyn,
            origRotY: meshes.map((m) => m.rotation.y),
          });
        }
      }
    }
    w.toggleNearestDoor = (pos) => {
      let best = null;
      let bestD = 3.2;
      for (const d of w.doors) {
        if (d.locked) continue;
        const dist = pos.distanceTo(d.pivot);
        if (dist < bestD) {
          bestD = dist;
          best = d;
        }
      }
      if (!best) return false;
      const targetState = !best.open;
      for (const d of w.doors) {
        if (d === best || (best.group && d.group === best.group)) {
          d.open = targetState;
          d.dynBox.enabled = !d.open;
        }
      }
      return true;
    };
    w.updateDefusal = (dt) => {
      for (const d of w.doors) {
        const target = d.open ? d.maxAngle : 0;
        const diff = target - d.angle;
        if (Math.abs(diff) > 0.005) {
          d.angle += diff * Math.min(1, dt * 8);
          for (let i = 0; i < d.meshes.length; i++) {
            d.meshes[i].rotation.y = d.origRotY[i] + d.angle;
          }
        }
      }
    };

    // 6. Radar & bounds metadata
    const rMeta = cfg?.radar || overview || RADAR_FALLBACK[mapId] || { pos_x: -2500, pos_y: 2500, scale: 5 };
    w.radar = {
      url: `${ASSET_BASE}${mapId}/${short}-radar.png`,
      lowerUrl: short === "nuke" || short === "vertigo" ? `${ASSET_BASE}${mapId}/${short}-lower-radar.png` : null,
      lowerAlt: short === "nuke" ? -12.573 : short === "vertigo" ? 297.18 : null,
      pos_x: rMeta.pos_x,
      pos_y: rMeta.pos_y,
      scale: rMeta.scale,
    };
    w.sunConfig = cfg?.sun || null;
    w.ambientConfig = cfg?.ambient || null;
    w.aiBounds = { x: 110, z: 110 };
    w.voidStartY = (nav?.bounds?.[1] ?? -40) - 25;
    w.voidSeconds = 0.5;
    w.nodes = areas
      .filter((_, idx) => idx % 8 === 0)
      .slice(0, 120)
      .map((a) => ({ pos: new T.Vector3(...a.center), links: [] }));
    // Pick an open, unobstructed nav area 10-24m from Bombsite A for the CS2 Panorama menu backdrop
    const siteA = w.bombsites[0]?.center;
    let menuPreviewPos = tSpawns[0]
      ? [tSpawns[0].pos.x, tSpawns[0].pos.y + 2.4, tSpawns[0].pos.z]
      : [0, 8, 16];
    let menuPreviewLook = siteA
      ? [siteA.x, siteA.y + 1.1, siteA.z]
      : [0, 1.5, 0];
    if (siteA && areas.length) {
      let bestScore = -Infinity;
      const aimPos = new T.Vector3(siteA.x, siteA.y + 1.1, siteA.z);
      const candPos = new T.Vector3();
      const rayDir = new T.Vector3();
      for (let i = 0; i < areas.length; i++) {
        const c = areas[i].center;
        const dy = Math.abs(c[1] - siteA.y);
        if (dy > 3.5) continue;
        const dist = Math.hypot(c[0] - siteA.x, c[2] - siteA.z);
        if (dist < 10 || dist > 26) continue;
        candPos.set(c[0], c[1] + 2.1, c[2]);
        rayDir.subVectors(aimPos, candPos);
        const totalD = rayDir.length();
        rayDir.multiplyScalar(1 / totalD);
        const hit = w.physics.raycast(candPos, rayDir, totalD - 1.2);
        if (hit) continue;
        const score = 20 - Math.abs(dist - 15) - dy;
        if (score > bestScore) {
          bestScore = score;
          menuPreviewPos = [candPos.x, candPos.y, candPos.z];
          menuPreviewLook = [aimPos.x, aimPos.y, aimPos.z];
        }
      }
    }
    w.preview = { pos: menuPreviewPos, look: menuPreviewLook };

    return w;
  })();

  w.ready = task;
  return task;
}
