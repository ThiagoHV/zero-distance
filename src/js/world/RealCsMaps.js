import * as T from "../../vendor/three.module.js";
import { mergeGeometries } from "../../vendor/BufferGeometryUtils.js";

/** Source Engine units -> metres (1 inch = 0.0254m; 0.75 * 0.0254 = 0.01905m/unit) */
export const CS_UNIT_SCALE = 0.01905;

export const REAL_CS_SURF_IDS = Object.freeze([
  "surf_kitsune",
  "surf_rookie",
  "surf_beginner2",
  "surf_life_of_duck",
]);

export const REAL_CS_BHOP_IDS = Object.freeze([
  "bhop_eazy",
  "bhop_badges",
  "bhop_badges_mini",
  "bhop_fury",
]);

export const REAL_CS_MAP_IDS = Object.freeze([
  ...REAL_CS_SURF_IDS,
  ...REAL_CS_BHOP_IDS,
]);

const ASSET_BASE = new URL("../../assets/cs_maps/", import.meta.url).href;
const texLoader = new T.TextureLoader();
const dataCache = new Map();
const textureCache = new Map();
let fallbackGridTex = null;

function getFallbackGridTex() {
  if (fallbackGridTex) return fallbackGridTex;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e6e6e6";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "rgba(0,0,0,0.22)";
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1;
  for (let i = 32; i < 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  fallbackGridTex = tex;
  return tex;
}

function loadCsTexture(url, { repeat = true, srgb = true } = {}) {
  if (textureCache.has(url)) return textureCache.get(url);
  const tex = texLoader.load(url);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.flipY = false;
  tex.wrapS = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  tex.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  textureCache.set(url, tex);
  return tex;
}

function fetchCsMapFiles(id) {
  if (dataCache.has(id)) return dataCache.get(id);
  const p = Promise.all([
    fetch(`${ASSET_BASE}${id}/${id}.json`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading ${id}.json`);
      return r.json();
    }),
    fetch(`${ASSET_BASE}${id}/${id}.bin`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading ${id}.bin`);
      return r.arrayBuffer();
    }),
  ]).then(([json, bin]) => ({ json, bin }));
  dataCache.set(id, p);
  return p;
}

function normBox(minArr, maxArr) {
  const s = CS_UNIT_SCALE;
  return {
    minX: Math.min(minArr[0], maxArr[0]) * s,
    minY: Math.min(minArr[1], maxArr[1]) * s,
    minZ: Math.min(minArr[2], maxArr[2]) * s,
    maxX: Math.max(minArr[0], maxArr[0]) * s,
    maxY: Math.max(minArr[1], maxArr[1]) * s,
    maxZ: Math.max(minArr[2], maxArr[2]) * s,
  };
}

function toVec(arr, yOffset = 0.04) {
  return new T.Vector3(
    arr[0] * CS_UNIT_SCALE,
    arr[1] * CS_UNIT_SCALE + yOffset,
    arr[2] * CS_UNIT_SCALE,
  );
}

function yawRad(deg) {
  return ((Number.isFinite(deg) ? deg : 0) * Math.PI) / 180;
}

/**
 * Decodes an authentic CS:S/CS:GO map (.json + .bin + textures + baked lightmap)
 * into Three.js geometry, TriangleSpatialCollider, real teleporters, stage zones,
 * and trigger_push boosters.
 */
export function attachRealCsMap(w, id, preloaded = null) {
  w.isRealCsCourse = true;
  w.isSurfMap = REAL_CS_SURF_IDS.includes(id);
  w.isBhopMap = REAL_CS_BHOP_IDS.includes(id);
  w.mapAnimated = [];
  w.csTeleports = [];
  w.csStages = [];
  w.csPushes = [];
  w.teleporters = [];
  w.stageZones = [];
  w.checkpoints = [];
  w.rings = [];
  w.spawns = [new T.Vector3(0, 2, 0)];
  w.courseSpawn = new T.Vector3(0, 2, 0);
  w.trainingSpawn = new T.Vector3(0, 2, 0);
  w.trainingTargets = [new T.Vector3(0, 2, -12)];

  const loaderPromise = preloaded ? Promise.resolve(preloaded) : fetchCsMapFiles(id);

  const task = loaderPromise.then(({ json, bin }) => {
    if (!w.root?.parent && !preloaded) return w;

    const dv = new DataView(bin);
    const mapGroup = new T.Group();
    mapGroup.name = `real_cs_${id}`;
    const collisionGeos = [];
    const fallbackTex = getFallbackGridTex();

    for (let si = 0; si < json.surfaces.length; si++) {
      const surf = json.surfaces[si];
      const vCount = surf.vertex_count | 0;
      const iCount = surf.index_count | 0;
      if (vCount <= 0 || iCount < 3) continue;

      const positions = new Float32Array(vCount * 3);
      const normals = new Float32Array(vCount * 3);
      const uvs = new Float32Array(vCount * 2);
      const uv1s = new Float32Array(vCount * 2);

      let off = surf.vertex_offset;
      for (let v = 0; v < vCount; v++, off += 40) {
        const p3 = v * 3;
        const p2 = v * 2;
        positions[p3] = dv.getFloat32(off, true) * CS_UNIT_SCALE;
        positions[p3 + 1] = dv.getFloat32(off + 4, true) * CS_UNIT_SCALE;
        positions[p3 + 2] = dv.getFloat32(off + 8, true) * CS_UNIT_SCALE;
        normals[p3] = dv.getFloat32(off + 12, true);
        normals[p3 + 1] = dv.getFloat32(off + 16, true);
        normals[p3 + 2] = dv.getFloat32(off + 20, true);
        uvs[p2] = dv.getFloat32(off + 24, true);
        uvs[p2 + 1] = dv.getFloat32(off + 28, true);
        uv1s[p2] = dv.getFloat32(off + 32, true);
        uv1s[p2 + 1] = dv.getFloat32(off + 36, true);
      }

      // Swap i1 <-> i2 to convert Godot CW triangles into Three.js CCW outward winding
      const indices = new Uint32Array(iCount);
      let iOff = surf.index_offset;
      for (let i = 0; i + 2 < iCount; i += 3, iOff += 12) {
        indices[i] = dv.getUint32(iOff, true);
        indices[i + 1] = dv.getUint32(iOff + 8, true);
        indices[i + 2] = dv.getUint32(iOff + 4, true);
      }

      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(positions, 3));
      geo.setAttribute("normal", new T.BufferAttribute(normals, 3));
      geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
      geo.setAttribute("uv1", new T.BufferAttribute(uv1s, 2));
      geo.setIndex(new T.BufferAttribute(indices, 1));
      geo.computeBoundingSphere();

      const colArr = Array.isArray(surf.colour) ? surf.colour : [0.75, 0.78, 0.82];
      const hasTex = !!(surf.texture && typeof document !== "undefined");
      const diffMap = hasTex
        ? loadCsTexture(`${ASSET_BASE}${id}/textures/${encodeURIComponent(surf.texture)}`, { repeat: true, srgb: true })
        : fallbackTex;

      const matName = String(surf.material || "").toLowerCase();
      const texName = String(surf.texture || "").toLowerCase();
      const isNeon =
        texName.includes("grid") ||
        texName.includes("neon") ||
        texName.includes("rainbow") ||
        matName.includes("neon") ||
        matName.includes("glow") ||
        matName.includes("light");

      const baseColor = hasTex
        ? new T.Color(0xffffff)
        : new T.Color(
            Math.min(1, Math.max(0.22, colArr[0] * 1.18)),
            Math.min(1, Math.max(0.22, colArr[1] * 1.18)),
            Math.min(1, Math.max(0.22, colArr[2] * 1.18)),
          );

      const matOpts = {
        color: baseColor,
        map: diffMap || null,
        side: surf.translucent ? T.DoubleSide : T.FrontSide,
      };
      if (isNeon && diffMap) {
        matOpts.emissive = new T.Color(0xffffff);
        matOpts.emissiveMap = diffMap;
        matOpts.emissiveIntensity = 0.52;
      } else {
        // Gentle self-lit floor so shadowed walls/ramps in enclosed CS rooms never crush to black
        matOpts.emissive = baseColor.clone().multiplyScalar(0.18);
        if (diffMap) matOpts.emissiveMap = diffMap;
      }
      if (surf.translucent) {
        matOpts.transparent = true;
        matOpts.opacity = 0.48;
        matOpts.depthWrite = false;
      }

      const mat = new T.MeshLambertMaterial(matOpts);
      const mesh = new T.Mesh(geo, mat);
      mesh.frustumCulled = true;
      mapGroup.add(mesh);
      w.surfaces.push(mesh);

      // Build clean position-only non-indexed collision geometry
      const colPos = new Float32Array(iCount * 3);
      for (let i = 0; i < iCount; i++) {
        const vi = indices[i] * 3;
        const ci = i * 3;
        colPos[ci] = positions[vi];
        colPos[ci + 1] = positions[vi + 1];
        colPos[ci + 2] = positions[vi + 2];
      }
      const cGeo = new T.BufferGeometry();
      cGeo.setAttribute("position", new T.BufferAttribute(colPos, 3));
      collisionGeos.push(cGeo);
    }

    w.root.add(mapGroup);
    w.realCsGroup = mapGroup;

    if (collisionGeos.length) {
      const merged = mergeGeometries(collisionGeos, false);
      collisionGeos.forEach((g) => g.dispose());
      if (merged) w.physics.setTriangleCollider(merged);
    }

    // Helper: verify a spawn/stage/teleport destination stands ON TOP of solid geometry,
    // never underneath a platform or embedded inside a floor
    const downDir = new T.Vector3(0, -1, 0);
    const verifyDest = (vec) => {
      const out = vec.clone();
      const below = w.physics.raycast(new T.Vector3(out.x, out.y + 0.55, out.z), downDir, 3.2);
      if (below && below.normal?.y > 0.55) {
        if (out.y < below.point.y + 0.08) out.y = below.point.y + 0.12;
        return out;
      }
      // If there is no floor right below, check whether a platform sits just above (e.g. surf_kitsune STAGE zones)
      const aboveCheck = w.physics.raycast(new T.Vector3(out.x, out.y + 4.8, out.z), downDir, 5.0);
      if (aboveCheck && aboveCheck.normal?.y > 0.55 && aboveCheck.point.y > out.y - 0.25) {
        out.y = aboveCheck.point.y + 0.28;
      }
      return out;
    };

    // Spawn & camera orientation
    const spawnOrigin = json.spawn?.origin || [0, 64, 0];
    const spawnVec = verifyDest(toVec(spawnOrigin, 0.08));
    const spawnYaw = yawRad(json.spawn?.yaw || 0);
    w.spawns = [spawnVec.clone()];
    w.spawnYaw = spawnYaw;
    w.courseSpawn = spawnVec.clone();
    w.courseYaw = spawnYaw;
    w.trainingSpawn = spawnVec.clone();
    w.trainingYaw = spawnYaw;

    // Preview camera right behind/above spawn looking straight down the opening stage
    const fwdX = -Math.sin(spawnYaw);
    const fwdZ = -Math.cos(spawnYaw);
    w.preview = {
      pos: [spawnVec.x - fwdX * 3.5, spawnVec.y + 3.2, spawnVec.z - fwdZ * 3.5],
      look: [spawnVec.x + fwdX * 26, spawnVec.y - 2.0, spawnVec.z + fwdZ * 26],
    };

    // Collect real TELEPORT/RESPAWN destinations first so STAGE zones can cross-reference
    // authentic platform-top arrival coordinates (fixes surf_kitsune where STAGE.destination is 160u under the platform)
    const rawZones = Array.isArray(json.zones) ? json.zones : [];
    const tpDestinations = [];
    for (const z of rawZones) {
      if ((z.kind === "TELEPORT" || z.kind === "RESPAWN") && z.destination) {
        tpDestinations.push({
          dest: toVec(z.destination, 0.08),
          yaw: yawRad(z.destination_yaw ?? json.spawn?.yaw ?? 0),
        });
      }
    }

    // Parse real CS STAGES
    const stages = [
      {
        number: 0,
        name: "INÍCIO",
        box: null,
        dest: spawnVec.clone(),
        yaw: spawnYaw,
      },
    ];
    for (const z of rawZones) {
      if (z.kind === "STAGE" && z.destination) {
        const num = Math.max(1, Math.round(z.number || stages.length));
        let stDest = toVec(z.destination, 0.08);
        let stYaw = yawRad(z.destination_yaw ?? json.spawn?.yaw ?? 0);
        // Prefer matching real TELEPORT/RESPAWN landing point at same XZ if it sits higher (on top of platform)
        let bestMatch = null;
        for (const tp of tpDestinations) {
          const xzDist = Math.hypot(tp.dest.x - stDest.x, tp.dest.z - stDest.z);
          const dy = tp.dest.y - stDest.y;
          if (xzDist < 2.2 && dy > 0.35 && dy < 6.0) {
            if (!bestMatch || tp.dest.y > bestMatch.dest.y) bestMatch = tp;
          }
        }
        if (bestMatch) {
          stDest = bestMatch.dest.clone();
          stYaw = bestMatch.yaw;
        }
        stDest = verifyDest(stDest);
        const stg = {
          number: num,
          name: `FASE ${num}`,
          box: z.min && z.max ? normBox(z.min, z.max) : null,
          dest: stDest,
          yaw: stYaw,
        };
        // Only merge STAGE 1 into stages[0] when STAGE 1 is actually at the Spawn room!
        // On maps like surf_kitsune, Spawn room (START) and STAGE 1 (Red room) are separate rooms.
        if (num === 1 && stDest.distanceTo(spawnVec) < 10.0) {
          stages[0] = { ...stages[0], ...stg, name: "FASE 1 · INÍCIO" };
        } else {
          stages.push(stg);
        }
      }
    }
    stages.sort((a, b) => a.number - b.number);
    // Maps without explicit STAGE zones (like bhop_badges_mini & bhop_fury) get progressive checkpoints from their forward TELEPORT / RESPAWN destinations
    if (stages.length <= 1) {
      const seenPts = [spawnVec.clone()];
      const candidates = [];
      for (const z of rawZones) {
        if ((z.kind === "TELEPORT" || z.kind === "RESPAWN") && !z.finish && z.destination) {
          const d = verifyDest(toVec(z.destination, 0.08));
          if (seenPts.some((p) => p.distanceTo(d) < 3.5)) continue;
          seenPts.push(d);
          candidates.push({
            kind: z.kind,
            dest: d,
            yaw: yawRad(z.destination_yaw ?? json.spawn?.yaw ?? 0),
          });
        }
      }
      // Prefer explicit TELEPORT gates first (bhop_badges_mini); fallback to RESPAWN checkpoints (bhop_fury)
      const tpCands = candidates.filter((c) => c.kind === "TELEPORT");
      const chosen = tpCands.length ? tpCands : candidates;
      for (let ci = 0; ci < chosen.length; ci++) {
        const num = stages.length + 1;
        stages.push({
          number: num,
          name: `FASE ${num}`,
          box: null,
          dest: chosen[ci].dest,
          yaw: chosen[ci].yaw,
        });
      }
    }
    w.csStages = stages;
    w.stageZones = stages.map((st, idx) => ({
      index: idx,
      name: st.name,
      fallY: -1e9,
      respawn: st.dest.clone(),
      yaw: st.yaw,
    }));

    // Parse ALL real CS TELEPORT, RESPAWN, and END trigger AABBs
    const teleports = [];
    for (const z of rawZones) {
      if (!z.min || !z.max) continue;
      if (z.kind === "TELEPORT" || z.kind === "RESPAWN") {
        const box = normBox(z.min, z.max);
        const dest = z.destination ? verifyDest(toVec(z.destination, 0.08)) : spawnVec.clone();
        const yaw = yawRad(z.destination_yaw ?? json.spawn?.yaw ?? 0);
        const isFinish = !!z.finish;
        // Identify if destination lands at a known stage
        let targetStageIdx = -1;
        for (let si = 0; si < stages.length; si++) {
          if (stages[si].dest.distanceTo(dest) < 4.5) {
            targetStageIdx = si;
            break;
          }
        }
        teleports.push({
          ...box,
          dest,
          yaw,
          inflated: !!z.inflated,
          isRespawnZone: z.kind === "RESPAWN",
          isRespawn: z.kind === "RESPAWN" && targetStageIdx <= 0,
          isStageGate: targetStageIdx > 0 || (z.kind === "TELEPORT" && !isFinish),
          isFinish,
          stageIndex: targetStageIdx,
          label: isFinish
            ? "MAPA CONCLUÍDO! · NOVA VOLTA"
            : targetStageIdx >= 0
              ? stages[targetStageIdx].name
              : z.kind === "TELEPORT"
                ? "TELEPORTE"
                : "",
        });
      } else if (z.kind === "END") {
        const box = normBox(z.min, z.max);
        teleports.push({
          ...box,
          dest: spawnVec.clone(),
          yaw: spawnYaw,
          inflated: !!z.inflated,
          isRespawnZone: false,
          isRespawn: false,
          isStageGate: false,
          isFinish: true,
          stageIndex: 0,
          label: "MAPA CONCLUÍDO! · NOVA VOLTA",
        });
      }
    }
    w.csTeleports = teleports;

    // Parse ALL real CS trigger_push boosters
    const rawPushes = json.push_volumes || json.mechanics?.push || [];
    w.csPushes = rawPushes
      .filter((p) => p.min && p.max && Array.isArray(p.push))
      .map((p) => ({
        ...normBox(p.min, p.max),
        push: new T.Vector3(
          p.push[0] * CS_UNIT_SCALE,
          p.push[1] * CS_UNIT_SCALE,
          p.push[2] * CS_UNIT_SCALE,
        ),
        once: !!p.once,
      }));

    // Custom gameplay turbos on surf_kitsune Stage 9 final two colored ramps (Pink & Rainbow)
    // so falling low still launches smoothly across the massive finale gaps into the END portal
    if (id === "surf_kitsune") {
      const stage9Turbos = [
        {
          minX: 98, maxX: 126, minY: -234, maxY: -215, minZ: -203, maxZ: -185,
          push: new T.Vector3(0, 0, 0),
          minVel: new T.Vector3(-37, 10.6, 0),
          once: false,
          ringPos: [102, -225.2, -193.85],
          ringColor: 0x62f5ff,
        },
        {
          minX: -196, maxX: -162, minY: -240, maxY: -217, minZ: -203, maxZ: -185,
          push: new T.Vector3(0, 0, 0),
          minVel: new T.Vector3(-53, 18.0, 0),
          once: false,
          ringPos: [-189, -228.8, -193.85],
          ringColor: 0xdfff77,
        },
      ];
      for (const tb of stage9Turbos) {
        w.csPushes.push(tb);
        const ring = new T.Mesh(
          new T.TorusGeometry(3.2, 0.22, 10, 36),
          new T.MeshBasicMaterial({ color: tb.ringColor, transparent: true, opacity: 0.78 }),
        );
        ring.position.set(tb.ringPos[0], tb.ringPos[1], tb.ringPos[2]);
        ring.rotation.y = Math.PI / 2;
        mapGroup.add(ring);
        const inner = new T.Mesh(
          new T.TorusGeometry(2.1, 0.14, 8, 32),
          new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }),
        );
        inner.position.copy(ring.position);
        inner.rotation.y = Math.PI / 2;
        mapGroup.add(inner);
        w.mapAnimated.push({ type: "surfTurbo", ring, inner, phase: tb.ringPos[0] });
      }
    }

    // Bounds & void floor below the entire CS map
    const bMinY = json.bounds?.min ? Math.min(json.bounds.min[1], json.bounds.max[1]) * CS_UNIT_SCALE : -250;
    const bSpanX = json.bounds?.min ? Math.max(Math.abs(json.bounds.min[0]), Math.abs(json.bounds.max[0])) * CS_UNIT_SCALE : 350;
    const bSpanZ = json.bounds?.min ? Math.max(Math.abs(json.bounds.min[2]), Math.abs(json.bounds.max[2])) * CS_UNIT_SCALE : 350;
    w.voidStartY = bMinY - 45;
    w.voidSeconds = 0.05;
    w.aiBounds = { x: bSpanX, z: bSpanZ };
    w.regions = stages.map((st) => [st.name, st.dest.x, st.dest.y, st.dest.z]);
    w.trainingTargets = stages.slice(0, 7).map((st) => st.dest.clone());
    return w;
  });

  w.ready = task;
  return task;
}
