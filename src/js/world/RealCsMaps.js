import * as T from "../../vendor/three.module.js";
import { mergeGeometries } from "../../vendor/BufferGeometryUtils.js";

/** Source Engine units -> metres (1 inch = 0.0254m; 0.75 * 0.0254 = 0.01905m/unit) */
export const CS_UNIT_SCALE = 0.01905;

export const REAL_CS_SURF_IDS = Object.freeze([
  "surf_kitsune",
  "surf_rookie",
  "surf_beginner2",
  "surf_life_of_duck",
  "surf_beginner",
  "surf_intro",
]);

export const REAL_CS_BHOP_IDS = Object.freeze([
  "bhop_eazy",
  "bhop_badges",
  "bhop_fury",
  "bhop_eazy_v2",
  "bhop_crash_egypt",
  "bhop_grove",
]);

export const REAL_CS_MAP_IDS = Object.freeze([
  ...REAL_CS_SURF_IDS,
  ...REAL_CS_BHOP_IDS,
]);

export const REAL_CS_STAGE_COUNTS = Object.freeze({
  surf_kitsune: 10,
  surf_rookie: 18,
  surf_beginner2: 7,
  surf_life_of_duck: 5,
  surf_beginner: 8,
  surf_intro: 8,
  bhop_eazy: 4,
  bhop_badges: 13,
  bhop_fury: 12,
  bhop_eazy_v2: 5,
  bhop_crash_egypt: 32,
  bhop_grove: 15,
});

const REAL_CS_SEPARATE_SPAWN_MAPS = new Set(["surf_kitsune", "surf_beginner", "surf_intro"]);

export function getRealCsStageLabel(mapId, index) {
  const i = Math.max(0, index | 0);
  if (REAL_CS_SEPARATE_SPAWN_MAPS.has(mapId)) {
    return i === 0 ? "INÍCIO" : `FASE ${i}`;
  }
  return `FASE ${i + 1}`;
}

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
  w.csMiniCheckpoints = [];
  w.csStages = [];
  w.csPushes = [];
  w.csGravityPads = [];
  w.csRandomGroups = [];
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
    const egyptDeathCells = [];
    const hasDoc = typeof document !== "undefined";
    const egyptSandTex =
      id === "bhop_crash_egypt" && hasDoc
        ? loadCsTexture(`${ASSET_BASE}${id}/textures/${encodeURIComponent("crash bandicoot 3_egypt_sand1.png")}`, { repeat: true, srgb: true })
        : null;
    const egyptLotusTex =
      id === "bhop_crash_egypt" && hasDoc
        ? loadCsTexture(`${ASSET_BASE}${id}/textures/${encodeURIComponent("crash bandicoot 3_egypt_bhop3.png")}`, { repeat: true, srgb: true })
        : null;
    const egyptLotusSideTex =
      id === "bhop_crash_egypt" && hasDoc
        ? loadCsTexture(`${ASSET_BASE}${id}/textures/${encodeURIComponent("crash bandicoot 3_egypt_border10.png")}`, { repeat: true, srgb: true })
        : null;
    const egyptWallTex =
      id === "bhop_crash_egypt" && hasDoc
        ? loadCsTexture(`${ASSET_BASE}${id}/textures/${encodeURIComponent("crash bandicoot 3_egypt_wall1.png")}`, { repeat: true, srgb: true })
        : null;
    // All 14 stage-end closed door leaves in bhop_grove sit at the midpoint Z of STAGE 2..15 boxes
    const groveDoorZs =
      id === "bhop_grove"
        ? (json.zones || [])
            .filter((z) => z.kind === "STAGE" && Number(z.number) >= 2 && z.min && z.max)
            .map((z) => (z.min[2] + z.max[2]) * 0.5 * CS_UNIT_SCALE)
        : null;

    for (let si = 0; si < json.surfaces.length; si++) {
      const surf = json.surfaces[si];
      if (String(surf.material || "").toLowerCase().includes("creepyface")) continue;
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

      // surf_rookie Stage 14 horizontal slit tunnel (X:-176.17..-155.45, Z:170.69..194.46):
      // widen the vertical opening cleanly (+1.8m ceiling, -1.5m floor -> ~9.4m tall instead of 6.1m)
      // on both visual and collision geometry so surfing through the slit is smooth and forgiving.
      if (id === "surf_rookie" && !String(surf.material || "").toLowerCase().includes("colorpanel")) {
        const CEIL_LIFT = 1.8;
        const FLOOR_DROP = 1.5;
        for (let v = 0; v < vCount; v++) {
          const p3 = v * 3;
          const x = positions[p3];
          const y = positions[p3 + 1];
          const z = positions[p3 + 2];
          if (x >= -176.25 && x <= -155.35 && z >= 170.6 && z <= 194.6) {
            const yCeil = -3.658 - 0.46875 * (x + 175.56);
            const yFloor = -9.754 - 0.46875 * Math.max(0, x + 175.56);
            if (Math.abs(y - yCeil) < 0.45 && !(x > -155.8 && Math.abs(y - (-9.75)) < 0.3)) {
              positions[p3 + 1] = y + CEIL_LIFT;
            } else if (x < -176.0 && y > -3.5 && y < -1.57) {
              positions[p3 + 1] = -1.57;
            } else if (Math.abs(y - yFloor) < 0.45) {
              positions[p3 + 1] = y - FLOOR_DROP;
            } else if (x < -176.0 && y < -9.7 && y > -11.25) {
              positions[p3 + 1] = -11.25;
            }
          }
          // Stage 15 exit platform front slope (X=102.41..112.17, Y=216.41..238.96, Z=-165.8..-141.4):
          // straighten the sloped front face into a crisp vertical wall flush at X=102.41.
          if (x >= 102.3 && x <= 112.3 && y >= 216.0 && y <= 239.2 && z >= -166.5 && z <= -140.8) {
            const xSlope = 102.41 + (238.96 - y) * 0.432816;
            if (Math.abs(x - xSlope) < 0.25) {
              positions[p3] = 102.41;
              if (surf.role === "RAMP") {
                normals[p3] = 1;
                normals[p3 + 1] = 0;
                normals[p3 + 2] = 0;
              }
            }
          }
          // Stage 18 final room (X=-68.3..-28.0, Z=-263.5..-238.8): raise the entire finish room
          // (+8.0m) so reaching the END portal requires surfing and launching off the final ramp.
          if (x >= -68.3 && x <= -28.0 && z >= -263.5 && z <= -238.8 && y >= 34.7 && y <= 75.0 && si !== 74 && si !== 76) {
            if (!(si === 84 && y <= 35.1)) {
              positions[p3 + 1] = y + 8.0;
            }
          }
        }
      }

      // bhop_badges Stage 5 (X:-215.5..-54.5, Z:-294..-277):
      // 1) Bring the 7 upside-down green-neon bhop blocks from the ceiling (Y=29.87..31.70)
      //    down onto the floor (Y=25.60..26.21) so the final bhop sequence to Stage 6 is complete.
      // 2) Raise the outer corridor ceiling & perimeter wall tops (Y=31.70 -> 36.0) for full headroom.
      const flippedBhop5 = id === "bhop_badges" && (si === 3 || si === 8);
      const flippedVerts = flippedBhop5 ? new Uint8Array(vCount) : null;
      if (id === "bhop_badges") {
        for (let v = 0; v < vCount; v++) {
          const p3 = v * 3;
          const x = positions[p3];
          const y = positions[p3 + 1];
          const z = positions[p3 + 2];
          if (x >= -215.5 && x <= -54.5 && z >= -294.0 && z <= -277.0) {
            if (si === 8 && y >= 29.5 && y <= 30.2 && x <= -180.0) {
              positions[p3 + 1] = 26.21;
              normals[p3] = 0;
              normals[p3 + 1] = 1;
              normals[p3 + 2] = 0;
              if (flippedVerts) flippedVerts[v] = 1;
            } else if (
              si === 3 &&
              x >= -211.0 && x <= -183.0 &&
              z >= -289.0 && z <= -282.0 &&
              y >= 29.5 && y <= 32.0
            ) {
              positions[p3 + 1] = y >= 30.8 ? 25.60 : 26.21;
              if (flippedVerts) flippedVerts[v] = 1;
            } else if (y >= 31.5 && y <= 32.5) {
              positions[p3 + 1] = 36.0;
            }
          }
          // Stage 7 floating blocks -> extend bottom down to floor (Y=87.78) to become solid pillars
          // and shorten the protruding Stage 7 right curb arm (X:-23.47..-22.56, Z:-85.65..-80.16) by half.
          const p2 = v * 2;
          if (
            si === 3 &&
            x >= -28.1 &&
            x <= -24.3 &&
            y >= 91.95 &&
            y <= 92.15 &&
            ((z >= -72.0 && z <= -70.65) || (z >= -76.85 && z <= -75.55) || (z >= -81.75 && z <= -80.42))
          ) {
            positions[p3 + 1] = 87.78;
            uvs[p2 + 1] -= 3.5;
          } else if (
            (si === 3 || si === 25) &&
            y >= 87.74 &&
            y <= 88.43 &&
            z >= -82.85 &&
            z <= -80.05 &&
            ((x >= -23.52 && x <= -22.51) || (x >= -13.77 && x <= -12.75))
          ) {
            positions[p3 + 2] = -82.905;
            if (si === 25) {
              uvs[p2 + 1] -= 1.124;
            } else if (Math.abs(x + 23.47) < 0.05 && Math.abs(uvs[p2] - -65.75) < 0.1) {
              uvs[p2] -= 2.25;
            } else if (Math.abs(x + 22.56) < 0.05 && Math.abs(uvs[p2] - 65.75) < 0.1) {
              uvs[p2] += 2.25;
            } else if (Math.abs(x + 13.72) < 0.05 && Math.abs(uvs[p2] - -65.75) < 0.1) {
              uvs[p2] -= 2.25;
            } else if (Math.abs(x + 12.80) < 0.05 && Math.abs(uvs[p2] - 65.75) < 0.1) {
              uvs[p2] += 2.25;
            }
          }
        }
      }

      // surf_life_of_duck Stage 4 exit cube (cs_havana/dirtfloor009c si=3,4 at X:180.44..185.32, Z:-248.72..-243.84):
      // center it in Z (+12.20m -> Z:-236.52..-231.64, center -234.08) in line with Stage 4's ramps.
      if (id === "surf_life_of_duck" && (si === 3 || si === 4)) {
        for (let v = 0; v < vCount; v++) {
          const p3 = v * 3;
          const x = positions[p3];
          const y = positions[p3 + 1];
          const z = positions[p3 + 2];
          if (x >= 178.0 && x <= 187.0 && y >= 196.0 && y <= 204.0 && z >= -250.0 && z <= -242.0) {
            positions[p3 + 2] = z + 12.2;
          }
        }
      }

      // Lift Stage 18 back-wall colorpanel hexagons (skipped by the !colorpanel guard above)
      if (id === "surf_rookie" && si === 57) {
        for (let v = 0; v < vCount; v++) {
          const p3 = v * 3;
          if (positions[p3] >= -68.3 && positions[p3] <= -28.0 && positions[p3 + 2] >= -263.5 && positions[p3 + 2] <= -238.8) {
            positions[p3 + 1] += 8.0;
          }
        }
      }

      // Swap i1 <-> i2 to convert Godot CW triangles into Three.js CCW outward winding
      const indices = new Uint32Array(iCount);
      let iOff = surf.index_offset;
      for (let i = 0; i + 2 < iCount; i += 3, iOff += 12) {
        indices[i] = dv.getUint32(iOff, true);
        indices[i + 1] = dv.getUint32(iOff + 8, true);
        indices[i + 2] = dv.getUint32(iOff + 4, true);
      }

      // Remove Stage 18's original center glass arch frame & grate (X=-79.86..-78.64, Z=-257.86..-244.45)
      // and the old mild kicker (X=-75.5..-68.4) in surf_rookie so the side-slalom walls and surfable
      // launch ramp replace them cleanly without overlap.
      let activeIndexCount = iCount;
      if (id === "surf_rookie" && (si === 0 || si === 68 || si === 82 || si === 84 || si === 85)) {
        const kept = [];
        for (let i = 0; i + 2 < iCount; i += 3) {
          const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
          const cx = (positions[a] + positions[b] + positions[c]) / 3;
          const cy = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
          const cz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
          if (cx >= -80.2 && cx <= -78.3 && cy > 35.1 && cy <= 64.0 && cz >= -258.2 && cz <= -244.1) {
            continue;
          }
          if ((si === 0 || si === 82 || si === 84) && cx >= -75.5 && cx <= -68.4 && cy >= 42.0 && cy <= 58.0 && cz > -263.2 && cz < -239.1) {
            continue;
          }
          kept.push(indices[i], indices[i + 1], indices[i + 2]);
        }
        if (kept.length !== iCount) {
          indices.set(kept);
          activeIndexCount = kept.length;
        }
      } else if (flippedVerts) {
        // Flip winding only on the 7 Stage 5 green-neon blocks moved from ceiling -> floor
        for (let i = 0; i + 2 < iCount; i += 3) {
          if (flippedVerts[indices[i]] || flippedVerts[indices[i + 1]] || flippedVerts[indices[i + 2]]) {
            const tmp = indices[i + 1];
            indices[i + 1] = indices[i + 2];
            indices[i + 2] = tmp;
          }
        }
      } else if (id === "surf_life_of_duck" && (si === 2 || si === 22)) {
        // Remove Stage 4's final ramp segment (X:160.93..173.13, Y:197.51..207.26, Z:-241.40..-226.77)
        const kept = [];
        for (let i = 0; i + 2 < iCount; i += 3) {
          const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
          const cx = (positions[a] + positions[b] + positions[c]) / 3;
          const cy = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
          const cz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
          if (cx >= 160.5 && cx <= 174.0 && cy >= 196.5 && cy <= 208.5 && cz >= -242.5 && cz <= -226.0) {
            continue;
          }
          kept.push(indices[i], indices[i + 1], indices[i + 2]);
        }
        if (kept.length !== iCount) {
          indices.set(kept);
          activeIndexCount = kept.length;
        }
      }
      if (id === "bhop_badges" && (si === 3 || si === 4 || si === 6 || si === 8 || si === 9 || si === 13 || si === 19 || si === 24 || si === 25)) {
        // 1) Remove Stage 6 lower & upper small yellow cubes
        // 2) Remove the 2 upside-down ceiling pillars above Stage 6 Floor 2 (X:-146.3..-139.6, Y:6.1..17.1)
        // 3) Remove bottom caps of Stage 7's 3 elevated blocks now extended into floor pillars
        // 4) Remove the lower 2 steps of the Stage 7 stepped wall (X>-17.68, Y:89.6..90.9, Z:-86.6..-85.6)
        // 5) Remove Stage 7 small green floor block, 2 floating horizontal blocks, center vertical block, floating blue square, and right pink banner
        const kept = [];
        for (let i = 0; i + 2 < activeIndexCount; i += 3) {
          const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
          const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
          const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
          const vx = positions[c], vy = positions[c + 1], vz = positions[c + 2];
          const cx = (ax + bx + vx) / 3;
          const cy = (ay + by + vy) / 3;
          const cz = (az + bz + vz) / 3;
          const isS6Yellow1 = (si === 3 || si === 19) && cx >= -103.85 && cx <= -102.20 && cy >= 24.42 && cy <= 25.80 && cz >= -168.45 && cz <= -166.85;
          const isS6Yellow2 =
            ((si === 19 && cy >= -0.2 && cy <= 0.2) || (si === 3 && cy >= -1.15 && cy <= 0.1)) &&
            cx >= -195.3 && cx <= -193.6 && cz >= -177.6 && cz <= -176.0;
          const isS6CeilPillars = (si === 3 || si === 8) && cx >= -146.5 && cx <= -139.4 && cy >= 5.9 && cy <= 17.2 && cz >= -175.2 && cz <= -169.3;
          const isS7PillarBottom = (si === 8 || si === 24) && cx >= -28.1 && cx <= -24.3 && cy >= 91.95 && cy <= 92.15 && cz >= -81.8 && cz <= -70.6;
          const isS7WallStepRemove =
            cz >= -86.60 && cz <= -85.60 && (
              (si === 25 && cy >= 90.15 && cy <= 90.90 && cx >= -17.75 && cx <= -10.80) ||
              (si === 24 && cy >= 89.55 && cy <= 89.66 && cx >= -19.55 && cx <= -10.80 && Math.max(ax, bx, vx) > -17.65) ||
              (si === 3 && cy >= 89.55 && cy <= 90.90 && Math.max(ax, bx, vx) > -17.65 && Math.min(ax, bx, vx) >= -19.60)
            );
          const isS7GreenFloor =
            (si === 3 || si === 9) && cx >= -13.50 && cx <= -12.10 && cy >= 87.75 && cy <= 88.45 && cz >= -76.90 && cz <= -75.50;
          const isS7HorizBlocks =
            (si === 3 || si === 8 || si === 25) &&
            cx >= -14.70 && cx <= -10.90 && cy >= 92.00 && cy <= 92.72 &&
            ((cz >= -68.95 && cz <= -67.60) || (cz >= -73.82 && cz <= -72.48));
          const isS7MidVertBlock =
            (si === 3 || si === 4) && cx >= -13.60 && cx <= -10.90 && cy >= 92.60 && cy <= 94.25 && cz >= -71.05 && cz <= -70.38;
          const isS7BlueSquare =
            si === 6 && cx >= -13.65 && cx <= -11.95 && cy >= 92.60 && cy <= 94.25 && cz >= -71.15 && cz <= -70.90;
          const isS7PinkStrip =
            si === 13 && cx >= -16.0 && cx <= -10.5 && cy >= 88.0 && cy <= 103.0 && cz >= -87.0 && cz <= -64.5;
          const isS7PinkBacking =
            (cx >= -11.06 && cx <= -10.975 && cy >= 95.95 && cy <= 102.20 && cz >= -86.60 && cz <= -65.20) ||
            (cz >= -86.56 && cz <= -86.475 && cy >= 100.85 && cy <= 102.20 && cx >= -15.30 && cx <= -10.95);
          if (
            isS6Yellow1 ||
            isS6Yellow2 ||
            isS6CeilPillars ||
            isS7PillarBottom ||
            isS7WallStepRemove ||
            isS7GreenFloor ||
            isS7HorizBlocks ||
            isS7MidVertBlock ||
            isS7BlueSquare ||
            isS7PinkStrip ||
            isS7PinkBacking
          ) {
            continue;
          }
          kept.push(indices[i], indices[i + 1], indices[i + 2]);
        }
        if (kept.length !== activeIndexCount) {
          indices.set(kept);
          activeIndexCount = kept.length;
        }
      }
      if (id === "bhop_crash_egypt" && String(surf.material || "").toLowerCase().includes("snow/box3")) {
        // Strip iron blocker crates (Fotos 11 & 15) and standalone iron blocks replaced by octagonal lotus pads (Fotos 6, 9, 10, 14)
        const ironPadCenters = [
          [-95.10, -42.67],
          [-77.42, -50.60],
          [-20.73, -123.14],
          [6.10, -74.37],
          [147.52, -68.28],
        ];
        const kept = [];
        for (let i = 0; i + 2 < activeIndexCount; i += 3) {
          const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
          const cx = (positions[a] + positions[b] + positions[c]) / 3;
          const cz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
          const isFoto11 = cx >= -6.9 && cx <= -2.9 && cz >= -83.8 && cz <= -79.7;
          const isFoto15 = cx >= 278.0 && cx <= 285.2 && cz >= -92.2 && cz <= -90.0;
          const isConvertedLotus = ironPadCenters.some(([lx, lz]) => Math.abs(cx - lx) <= 1.2 && Math.abs(cz - lz) <= 1.2);
          if (isFoto11 || isFoto15 || isConvertedLotus) continue;
          kept.push(indices[i], indices[i + 1], indices[i + 2]);
        }
        if (kept.length !== activeIndexCount) {
          indices.set(kept);
          activeIndexCount = kept.length;
        }
      }
      if (id === "bhop_grove" && si === 3 && groveDoorZs?.length) {
        // Open all 14 stage-transition doorways (STAGE 2..15) by stripping the closed door leaf panels in tilefloor021a
        const kept = [];
        for (let i = 0; i + 2 < activeIndexCount; i += 3) {
          const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
          const cx = (positions[a] + positions[b] + positions[c]) / 3;
          const cy = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
          const cz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
          if (cx >= 87.7 && cx <= 91.5 && cy >= -0.05 && cy <= 3.7 && groveDoorZs.some((dz) => Math.abs(cz - dz) <= 0.25)) {
            continue;
          }
          kept.push(indices[i], indices[i + 1], indices[i + 2]);
        }
        if (kept.length !== activeIndexCount) {
          indices.set(kept);
          activeIndexCount = kept.length;
        }
      }
      if (id === "bhop_crash_egypt") {
        const mn = String(surf.material || "").toLowerCase();
        // Exclude ONLY the protruding red platform top (plat5/plat6) and its 3 pit1 side trim faces
        // under PUSH 8 (Foto 1), keeping border2 & pit1's Z=-196.29 pit wall intact (no sky hole/floating rim).
        if (mn.includes("egypt/plat5") || mn.includes("egypt/plat6") || mn.includes("egypt/pit1")) {
          const isPit1 = mn.includes("egypt/pit1");
          const kept = [];
          for (let i = 0; i + 2 < activeIndexCount; i += 3) {
            const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
            const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
            const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
            const vx = positions[c], vy = positions[c + 1], vz = positions[c + 2];
            if (isPit1) {
              const allInTrim =
                ax >= -76.85 && ax <= -74.33 && bx >= -76.85 && bx <= -74.33 && vx >= -76.85 && vx <= -74.33 &&
                ay >= -7.96 && ay <= -7.28 && by >= -7.96 && by <= -7.28 && vy >= -7.96 && vy <= -7.28 &&
                az >= -201.22 && az <= -196.25 && bz >= -201.22 && bz <= -196.25 && vz >= -201.22 && vz <= -196.25;
              if (allInTrim) continue;
            } else {
              const cx = (ax + bx + vx) / 3, cy = (ay + by + vy) / 3, cz = (az + bz + vz) / 3;
              if (cx >= -77.0 && cx <= -74.2 && cy >= -7.5 && cy <= -7.1 && cz >= -201.4 && cz <= -196.1) {
                continue;
              }
            }
            kept.push(indices[i], indices[i + 1], indices[i + 2]);
          }
          if (kept.length !== activeIndexCount) {
            indices.set(kept);
            activeIndexCount = kept.length;
          }
        }
        // Split canyon sand1 strips surrounded by sand3 into matching cool dark grey-brown sand (Fotos 2, 3, 4)
        if (mn.includes("egypt/sand1")) {
          const kept = [];
          const darkIdx = [];
          const inDarkCanyon = (cx, cy, cz) =>
            (cx >= 115 && cx <= 178 && cy >= 10.0 && cy <= 14.5 && cz >= -288 && cz <= -255) || // NW canyon (Foto 2)
            (cx >= 180 && cx <= 208 && cy >= -11.5 && cy <= -6.5 && cz >= -120 && cz <= -106) || // Credits doorway canyon (Fotos 3, 4)
            (cx >= 265 && cx <= 295 && cy >= 6.5 && cy <= 11.5 && cz >= -255 && cz <= -118) || // NE lower canyon
            (cx >= -155 && cx <= -130 && cy >= -1.0 && cy <= 4.0 && cz >= -118 && cz <= -88); // SW canyon
          for (let i = 0; i + 2 < activeIndexCount; i += 3) {
            const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
            const cx = (positions[a] + positions[b] + positions[c]) / 3;
            const cy = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
            const cz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
            if (inDarkCanyon(cx, cy, cz)) {
              darkIdx.push(indices[i], indices[i + 1], indices[i + 2]);
            } else {
              kept.push(indices[i], indices[i + 1], indices[i + 2]);
            }
          }
          if (darkIdx.length) {
            const dNormals = new Float32Array(normals);
            const len = Math.hypot(0.35, -0.78, 0.52);
            const nx = 0.35 / len, ny = -0.78 / len, nz = 0.52 / len;
            for (let k = 0; k < darkIdx.length; k++) {
              const p3 = darkIdx[k] * 3;
              dNormals[p3] = nx;
              dNormals[p3 + 1] = ny;
              dNormals[p3 + 2] = nz;
            }
            const dGeo = new T.BufferGeometry();
            dGeo.setAttribute("position", new T.BufferAttribute(positions, 3));
            dGeo.setAttribute("normal", new T.BufferAttribute(dNormals, 3));
            dGeo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
            dGeo.setIndex(darkIdx);
            const dColColor = new T.Color(0.5442 * 0.88, 0.3984 * 0.84, 0.3075 * 0.81);
            const dMat = new T.MeshLambertMaterial({
              color: dColColor,
              map: egyptSandTex || null,
              emissive: dColColor.clone().multiplyScalar(0.14),
              emissiveMap: egyptSandTex || null,
            });
            const dMesh = new T.Mesh(dGeo, dMat);
            dMesh.frustumCulled = true;
            mapGroup.add(dMesh);
            const dColNonIdx = dGeo.toNonIndexed();
            const dCol = new T.BufferGeometry();
            dCol.setAttribute("position", dColNonIdx.getAttribute("position").clone());
            dColNonIdx.dispose();
            collisionGeos.push(dCol);
            indices.set(kept);
            activeIndexCount = kept.length;
          }
        }
        const isBlackPit = mn.includes("cs_italy/black");
        const isWaterPit = mn.includes("wateranalog/watertexture");
        if (isBlackPit || isWaterPit) {
          for (let i = 0; i + 2 < activeIndexCount; i += 3) {
            const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
            const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
            const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
            const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
            const ux = bx - ax, uy = by - ay, uz = bz - az;
            const vx = cx - ax, vy = cy - ay, vz = cz - az;
            const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            const len = Math.hypot(nx, ny, nz);
            if (len < 1e-6 || ny / len < 0.85) continue;
            const avgY = (ay + by + cy) / 3;
            if (isBlackPit && avgY > 11.5) continue;
            egyptDeathCells.push({
              minX: Math.min(ax, bx, cx),
              maxX: Math.max(ax, bx, cx),
              minZ: Math.min(az, bz, cz),
              maxZ: Math.max(az, bz, cz),
              y: avgY,
              isWater: isWaterPit,
            });
          }
        }
      }

      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(positions, 3));
      geo.setAttribute("normal", new T.BufferAttribute(normals, 3));
      geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
      geo.setAttribute("uv1", new T.BufferAttribute(uv1s, 2));
      geo.setIndex(new T.BufferAttribute(activeIndexCount === iCount ? indices : indices.subarray(0, activeIndexCount), 1));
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
      if (id === "bhop_crash_egypt") {
        if (!hasTex) {
          if (matName.includes("cs_italy/black") || matName.includes("overlays/black_gradient")) {
            matOpts.map = null;
            matOpts.color = new T.Color(0x040406);
            matOpts.emissive = new T.Color(0x000000);
            matOpts.emissiveMap = null;
          } else if (matName.includes("wateranalog/watertexture")) {
            if (egyptSandTex) {
              matOpts.map = egyptSandTex;
              matOpts.color = new T.Color(0xd8c39e);
              matOpts.emissive = new T.Color(0x221c14);
              matOpts.emissiveMap = egyptSandTex;
            } else {
              matOpts.map = null;
              matOpts.color = new T.Color(0xb8a37e);
              matOpts.emissive = new T.Color(0x000000);
              matOpts.emissiveMap = null;
            }
          } else if (matName.includes("cs_havana/white") && egyptSandTex) {
            matOpts.map = egyptSandTex;
            matOpts.color = new T.Color(0xffffff);
            matOpts.emissive = new T.Color(0x282218);
            matOpts.emissiveMap = egyptSandTex;
          }
        } else if (matName.includes("egypt/sand2") || matName.includes("egypt/sand3")) {
          // Preserve darker canyon sand tint (Fotos 3, 4, 5) instead of bleaching to bright beige
          matOpts.color = new T.Color(colArr[0] * 0.92, colArr[1] * 0.88, colArr[2] * 0.85);
          matOpts.emissive = matOpts.color.clone().multiplyScalar(0.14);
        }
      }
      const isGrateSurf =
        matName.includes("metalgrate013b") || matName.includes("nuke_metalgrate_01");
      if (surf.translucent) {
        matOpts.transparent = true;
        matOpts.opacity = 0.48;
        matOpts.depthWrite = false;
      } else if (isGrateSurf && surf.role === "FLOOR") {
        // Render glass/grate barrier panes translucent while keeping their full solid collision intact.
        matOpts.transparent = true;
        matOpts.opacity = 0.28;
        matOpts.depthWrite = false;
        matOpts.side = T.DoubleSide;
      }

      const mat = new T.MeshLambertMaterial(matOpts);
      const mesh = new T.Mesh(geo, mat);
      if (id === "bhop_crash_egypt" && matName.includes("egypt/gate2") && surf.role === "FLOOR") {
        // Open the 4 striped Egypt gates (Foto 7) so pathways are never blocked
        mesh.visible = false;
      }
      mesh.frustumCulled = true;
      mapGroup.add(mesh);
      w.surfaces.push(mesh);

      // Build clean position-only non-indexed collision geometry.
      // Exclude non-solid portals, water/lava/waterfall triggers, and decorative translucent decals/panels
      // (while preserving solid translucent glass like filter/glass50 in bhop_fury),
      // and strip internal vertical brush end-caps & upside-down undersides on surf RAMP surfaces.
      const isNonSolid =
        matName.includes("water") ||
        matName.includes("lava") ||
        matName.includes("binocoverlay") ||
        matName.includes("trigger") ||
        matName.includes("clip") ||
        (id === "bhop_crash_egypt" && (matName.includes("egypt/plat4") || (matName.includes("egypt/gate2") && surf.role === "FLOOR"))) ||
        (surf.translucent && !matName.includes("glass"));
      if (!isNonSolid) {
        const isRampSurf = surf.role === "RAMP";
        const colCoords = [];
        for (let i = 0; i + 2 < activeIndexCount; i += 3) {
          const idx0 = indices[i] * 3;
          const idx1 = indices[i + 1] * 3;
          const idx2 = indices[i + 2] * 3;
          const ax = positions[idx0], ay = positions[idx0 + 1], az = positions[idx0 + 2];
          const bx = positions[idx1], by = positions[idx1 + 1], bz = positions[idx1 + 2];
          const cx = positions[idx2], cy = positions[idx2 + 1], cz = positions[idx2 + 2];
          const abx = bx - ax, aby = by - ay, abz = bz - az;
          const acx = cx - ax, acy = cy - ay, acz = cz - az;
          const nx = aby * acz - abz * acy;
          const ny = abz * acx - abx * acz;
          const nz = abx * acy - aby * acx;
          const len = Math.hypot(nx, ny, nz);
          if (len < 1e-6) continue;
          // Strip degenerate BSP T-junction sliver triangles (altitude < 1.5 cm):
          // Source vbsp emits 1-6 mm wide seam slivers along curved surf ramps with garbage
          // perpendicular normals that act as invisible stop-walls during surf slides.
          const maxEdge = Math.max(
            Math.hypot(abx, aby, abz),
            Math.hypot(acx, acy, acz),
            Math.hypot(cx - bx, cy - by, cz - bz),
          );
          if (maxEdge > 0 && len / maxEdge < 0.015) continue;
          if (isRampSurf) {
            const uNy = ny / len;
            // Skip vertical internal segment caps (|ny| < 0.14) and upside-down undersides (ny < -0.20),
            // except our straightened Stage 15 vertical exit wall in surf_rookie.
            const keepStage15Wall =
              id === "surf_rookie" &&
              Math.abs(ax - 102.41) < 0.25 &&
              Math.abs(bx - 102.41) < 0.25 &&
              Math.abs(cx - 102.41) < 0.25 &&
              ay >= 216.0 && ay <= 239.5 &&
              az >= -166.5 && az <= -140.8;
            if (!keepStage15Wall && (Math.abs(uNy) < 0.14 || uNy < -0.20)) continue;
          }
          if (id === "bhop_fury" && ax >= -86.2 && ax <= -83.2 && az >= -95.4 && az <= -75.2) {
            const triMinY = Math.min(ay, by, cy);
            const triMaxY = Math.max(ay, by, cy);
            if (triMaxY > 16.79 && triMinY < 18.02) {
              const avgX = (ax + bx + cx) / 3;
              const avgZ = (az + bz + cz) / 3;
              const ringZs = [-93.8784, -89.6112, -85.3440, -81.0768, -76.8096];
              if (ringZs.some((rz) => Math.hypot(avgX - -84.7344, avgZ - rz) < 1.28)) continue;
            }
          }
          colCoords.push(ax, ay, az, bx, by, bz, cx, cy, cz);
        }
        if (colCoords.length >= 9) {
          const cGeo = new T.BufferGeometry();
          cGeo.setAttribute("position", new T.Float32BufferAttribute(colCoords, 3));
          collisionGeos.push(cGeo);
        }
      }
    }

    const makeWorldBoxGeo = (minX, maxX, minY, maxY, minZ, maxZ, uvScale = 1 / 1.2192) => {
      const geo = new T.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ);
      geo.translate((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
      const pos = geo.getAttribute("position");
      const norm = geo.getAttribute("normal");
      const uv = geo.getAttribute("uv");
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const nx = Math.abs(norm.getX(i)), nz = Math.abs(norm.getZ(i));
        if (nx > 0.5) uv.setXY(i, z * uvScale, y * uvScale);
        else if (nz > 0.5) uv.setXY(i, x * uvScale, y * uvScale);
        else uv.setXY(i, x * uvScale, z * uvScale);
      }
      uv.needsUpdate = true;
      return geo;
    };
    const rookieWallColor = new T.Color(0.579, 0.546, 0.504);
    const rookieWallMat =
      id === "surf_rookie"
        ? new T.MeshLambertMaterial({
            color: rookieWallColor,
            map: fallbackTex || null,
            emissive: rookieWallColor.clone().multiplyScalar(0.18),
            emissiveMap: fallbackTex || null,
          })
        : null;
    const rookieTrimTex =
      id === "surf_rookie" && typeof document !== "undefined"
        ? loadCsTexture(`${ASSET_BASE}surf_rookie/textures/${encodeURIComponent("kiiru_colors_color18.png")}`, { repeat: true, srgb: true })
        : null;
    const rookieTrimMat =
      id === "surf_rookie"
        ? new T.MeshLambertMaterial({
            color: rookieTrimTex ? new T.Color(0xffffff) : new T.Color(0xd255b8),
            map: rookieTrimTex || null,
            emissive: rookieTrimTex ? new T.Color(0x282828) : new T.Color(0x2a0f24),
            emissiveMap: rookieTrimTex || null,
          })
        : null;
    const rookieGlassMat =
      id === "surf_rookie"
        ? new T.MeshLambertMaterial({
            color: new T.Color(0xc8ecff),
            map: fallbackTex || null,
            emissive: new T.Color(0x244a5e),
            emissiveMap: fallbackTex || null,
            transparent: true,
            opacity: 0.30,
            depthWrite: false,
          })
        : null;

    if (id === "surf_rookie") {
      // Stage 18 final ramp center divider wall:
      // Full solid collision (divSeg1 + divSeg2a + divSeg2b), rendered purely as one continuous
      // seamless extruded translucent glass pane (ZERO gray border frames, ZERO internal seams)
      // stopping flush at X=-80.03 against Wall 1 / Dead-end glass, topped cleanly with pink trim.
      const divSeg1 = makeWorldBoxGeo(-117.63, -106.7, 42.70, 59.5, -251.38, -250.88);
      const divSeg2a = makeWorldBoxGeo(-106.7, -92.68, 42.70, 67.06, -251.38, -250.88);
      const divSeg2b = makeWorldBoxGeo(-92.68, -80.4, 34.75, 67.06, -251.38, -250.88);
      const divColGeo = mergeGeometries([divSeg1, divSeg2a, divSeg2b], false);
      divSeg1.dispose();
      divSeg2a.dispose();
      divSeg2b.dispose();

      const divShape = new T.Shape();
      divShape.moveTo(-117.63, 42.70);
      divShape.lineTo(-92.68, 42.70);
      divShape.lineTo(-92.68, 34.75);
      divShape.lineTo(-80.03, 34.75);
      divShape.lineTo(-80.03, 67.06);
      divShape.lineTo(-106.7, 67.06);
      divShape.lineTo(-106.7, 59.5);
      divShape.lineTo(-117.63, 59.5);
      divShape.closePath();
      const divGlassGeo = new T.ExtrudeGeometry(divShape, { depth: 0.20, bevelEnabled: false });
      divGlassGeo.translate(0, 0, -251.23);
      const dgPos = divGlassGeo.getAttribute("position");
      const dgNorm = divGlassGeo.getAttribute("normal");
      const dgUv = divGlassGeo.getAttribute("uv");
      const uvScaleG = 1 / 1.2192;
      for (let i = 0; i < dgPos.count; i++) {
        const x = dgPos.getX(i), y = dgPos.getY(i), z = dgPos.getZ(i);
        if (Math.abs(dgNorm.getX(i)) > 0.5) dgUv.setXY(i, z * uvScaleG, y * uvScaleG);
        else if (Math.abs(dgNorm.getZ(i)) > 0.5) dgUv.setXY(i, x * uvScaleG, y * uvScaleG);
        else dgUv.setXY(i, x * uvScaleG, z * uvScaleG);
      }
      dgUv.needsUpdate = true;
      const divMesh = new T.Mesh(divGlassGeo, rookieGlassMat);
      // Pink architectural trim borders:
      // 1) Top divider trim (-106.7..-80.4) + center glass junction pillar (Photo 1: X=-80.10..-79.60, Z=-251.38..-250.88)
      // 2) Overhead beam L-corners at X=-106.68 (Photo 2) & horizontal/sloped bottom edges along X=-117.04..-106.68 (Photo 3)
      const trimUvScale = 1 / 0.61;
      const applyBoxUv = (g) => {
        const pos = g.getAttribute("position");
        const norm = g.getAttribute("normal");
        const uv = g.getAttribute("uv");
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (Math.abs(norm.getX(i)) > 0.5) uv.setXY(i, z * trimUvScale, y * trimUvScale);
          else if (Math.abs(norm.getZ(i)) > 0.5) uv.setXY(i, x * trimUvScale, y * trimUvScale);
          else uv.setXY(i, x * trimUvScale, z * trimUvScale);
        }
        uv.needsUpdate = true;
        return g;
      };
      const slopeShape = new T.Shape();
      slopeShape.moveTo(-110.95, 52.38);
      slopeShape.lineTo(-117.04, 57.56);
      slopeShape.lineTo(-117.04, 58.02);
      slopeShape.lineTo(-110.95, 52.84);
      slopeShape.closePath();
      const makeSlopeTrim = (z0, z1) => {
        const g = new T.ExtrudeGeometry(slopeShape, { depth: z1 - z0, bevelEnabled: false });
        g.translate(0, 0, z0);
        return applyBoxUv(g);
      };
      const trimParts = [
        // Top divider strip
        makeWorldBoxGeo(-106.7, -80.4, 67.06, 68.28, -251.38, -250.88, trimUvScale).toNonIndexed(),
        // Vertical junction border pillar where center divider meets Wall 1 & Dead-end glass (Photo 1)
        makeWorldBoxGeo(-80.10, -79.60, 34.75, 67.06, -251.38, -250.88, trimUvScale).toNonIndexed(),
        // Overhead beam bottom corner at X=-106.68 spanning Z=-253.64..-248.36 (Photo 2 horizontal)
        makeWorldBoxGeo(-107.12, -106.64, 52.38, 52.84, -253.64, -248.36, trimUvScale).toNonIndexed(),
        // Overhead beam two vertical edges rising from Y=52.84 to top pink trim Y=67.06 (Photo 2 vertical)
        makeWorldBoxGeo(-107.12, -106.64, 52.84, 67.06, -253.64, -253.18, trimUvScale).toNonIndexed(),
        makeWorldBoxGeo(-107.12, -106.64, 52.84, 67.06, -248.82, -248.36, trimUvScale).toNonIndexed(),
        // Overhead beam horizontal bottom rails along Z sides + center glass junction (Photo 3 flat)
        makeWorldBoxGeo(-110.95, -107.12, 52.38, 52.84, -253.64, -253.18, trimUvScale).toNonIndexed(),
        makeWorldBoxGeo(-110.95, -107.12, 52.38, 52.84, -248.82, -248.36, trimUvScale).toNonIndexed(),
        makeWorldBoxGeo(-110.95, -107.12, 52.38, 52.84, -251.38, -250.88, trimUvScale).toNonIndexed(),
        // Overhead beam sloped rails from (-110.95, 52.43) up to (-117.04, 57.61) (Photo 3 angled)
        makeSlopeTrim(-253.64, -253.18),
        makeSlopeTrim(-248.82, -248.36),
        makeSlopeTrim(-251.38, -250.88),
      ];
      const divTrimGeo = mergeGeometries(trimParts, false);
      trimParts.forEach((g) => g.dispose());
      divMesh.add(new T.Mesh(divTrimGeo, rookieTrimMat));

      mapGroup.add(divMesh);
      w.surfaces.push(divMesh);
      const divCol = divColGeo.toNonIndexed();
      divColGeo.dispose();
      const divColPos = new T.BufferGeometry();
      divColPos.setAttribute("position", divCol.getAttribute("position").clone());
      divCol.dispose();
      collisionGeos.push(divColPos);

      // Stage 18 surfable launch ramp (X=-77.5..-68.5, Y=43.5->54.5, slope ~50.7 deg, normal.y ~0.633 < 0.72)
      const makeWorldWedgeGeo = (x0, x1, yBase, y0, y1, z0, z1, uvScale = 1 / 1.2192) => {
        const pos = [], norm = [], uv = [];
        const dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx, dy) || 1;
        const snx = -dy / len, sny = dx / len;
        const pushQuad = (a, b, c, d, nx, ny, nz, uvFn) => {
          for (const p of [a, b, c, a, c, d]) {
            pos.push(p[0], p[1], p[2]);
            norm.push(nx, ny, nz);
            const [u, v] = uvFn(p);
            uv.push(u * uvScale, v * uvScale);
          }
        };
        const pushTri = (a, b, c, nx, ny, nz, uvFn) => {
          for (const p of [a, b, c]) {
            pos.push(p[0], p[1], p[2]);
            norm.push(nx, ny, nz);
            const [u, v] = uvFn(p);
            uv.push(u * uvScale, v * uvScale);
          }
        };
        // Sloped top surf face
        pushQuad([x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0], snx, sny, 0, (p) => [p[0], p[2]]);
        // Back vertical face at x1
        pushQuad([x1, yBase, z1], [x1, yBase, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, (p) => [p[2], p[1]]);
        // Front vertical lip at x0
        if (y0 > yBase + 0.01) {
          pushQuad([x0, yBase, z0], [x0, yBase, z1], [x0, y0, z1], [x0, y0, z0], -1, 0, 0, (p) => [p[2], p[1]]);
        }
        // Bottom face
        pushQuad([x0, yBase, z1], [x0, yBase, z0], [x1, yBase, z0], [x1, yBase, z1], 0, -1, 0, (p) => [p[0], p[2]]);
        // Side caps at z0 and z1
        pushTri([x0, yBase, z0], [x0, y0, z0], [x1, y1, z0], 0, 0, -1, (p) => [p[0], p[1]]);
        pushTri([x0, yBase, z0], [x1, y1, z0], [x1, yBase, z0], 0, 0, -1, (p) => [p[0], p[1]]);
        pushTri([x0, yBase, z1], [x1, y1, z1], [x0, y0, z1], 0, 0, 1, (p) => [p[0], p[1]]);
        pushTri([x0, yBase, z1], [x1, yBase, z1], [x1, y1, z1], 0, 0, 1, (p) => [p[0], p[1]]);
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setAttribute("normal", new T.Float32BufferAttribute(norm, 3));
        g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        return g;
      };
      const s18RampBody = makeWorldWedgeGeo(-77.5, -67.5, 43.0, 44.0, 54.2, -263.35, -238.96);
      // Seal the old kicker wall cutouts & +8m step seam along both outer canyon walls (Z=-263.35 and Z=-238.96)
      const s18WallPatchL1 = makeWorldBoxGeo(-78.1, -68.2, 41.45, 57.61, -263.85, -263.34).toNonIndexed();
      const s18WallPatchL2 = makeWorldBoxGeo(-68.3, -59.0, 41.45, 65.61, -263.85, -263.34).toNonIndexed();
      const s18WallPatchR1 = makeWorldBoxGeo(-78.1, -68.2, 41.45, 57.61, -238.97, -238.46).toNonIndexed();
      const s18WallPatchR2 = makeWorldBoxGeo(-68.3, -59.0, 41.45, 65.61, -238.97, -238.46).toNonIndexed();
      const s18RampGeo = mergeGeometries([s18RampBody, s18WallPatchL1, s18WallPatchL2, s18WallPatchR1, s18WallPatchR2], false);
      s18RampBody.dispose();
      s18WallPatchL1.dispose();
      s18WallPatchL2.dispose();
      s18WallPatchR1.dispose();
      s18WallPatchR2.dispose();
      const s18RampMesh = new T.Mesh(s18RampGeo, rookieWallMat);
      mapGroup.add(s18RampMesh);
      w.surfaces.push(s18RampMesh);
      const s18RampCol = new T.BufferGeometry();
      s18RampCol.setAttribute("position", s18RampGeo.getAttribute("position").clone());
      collisionGeos.push(s18RampCol);
    }

    if (id === "bhop_badges") {
      // Stage 7 floor squares between the 3 extended pillars + lower cap closing Step 3 cleanly at X=-17.68
      // + back-wall & right-corner patches matching the yellow-box wall pattern (white 89.61..90.22, medium_clean 90.22..91.44)
      const pillarMat = w.surfaces[3]?.material || new T.MeshLambertMaterial({ color: 0x9aa0a6 });
      const topBlackMat = w.surfaces[25]?.material || new T.MeshLambertMaterial({ color: 0x16181c });
      const medBlackMat = w.surfaces[22]?.material || new T.MeshLambertMaterial({ color: 0x1e2024 });
      const largeBlackMat = w.surfaces[20]?.material || medBlackMat;
      const whiteWallMat = w.surfaces[32]?.material || new T.MeshLambertMaterial({ color: 0xe6e8eb });
      const badgeBoxes = [
        [-27.74, -24.69, 87.78, 88.04, -75.29, -72.24, pillarMat, 1 / 1.2192],
        [-27.74, -24.69, 88.04, 88.10, -75.29, -72.24, topBlackMat, 1 / 1.2192],
        [-27.74, -24.69, 87.78, 88.04, -80.16, -77.11, pillarMat, 1 / 1.2192],
        [-27.74, -24.69, 88.04, 88.10, -80.16, -77.11, topBlackMat, 1 / 1.2192],
        [-19.51, -17.68, 89.61, 90.83, -86.56, -85.65, pillarMat, 1 / 1.2192],
        [-17.68, -10.97, 89.61, 90.22, -86.66, -86.56, whiteWallMat, 1 / 2.4384],
        [-17.68, -10.97, 90.22, 91.44, -86.66, -86.56, medBlackMat, 1 / 2.4384],
        [-10.97, -10.87, 89.61, 90.22, -86.56, -85.65, whiteWallMat, 1 / 2.4384],
        [-10.97, -10.87, 90.22, 91.44, -86.56, -85.65, medBlackMat, 1 / 2.4384],
      ];
      // 4-step ascending parkour pillars leading up to Step 3 (Y=91.44), ~0.73m step each
      const parkourPillars = [
        [-13.01, -11.79, 88.51, -78.20, -76.98],
        [-16.56, -15.04, 89.24, -75.50, -73.98],
        [-20.80, -19.28, 89.98, -77.60, -76.08],
        [-17.40, -15.88, 90.71, -81.90, -80.38],
      ];
      for (const [x0, x1, topY, z0, z1] of parkourPillars) {
        badgeBoxes.push([x0, x1, 87.78, topY - 0.06, z0, z1, pillarMat, 1 / 1.2192]);
        badgeBoxes.push([x0, x1, topY - 0.06, topY, z0, z1, topBlackMat, 1 / 1.2192]);
      }
      for (const [x0, x1, y0, y1, z0, z1, mat, uvScale] of badgeBoxes) {
        const sqGeo = makeWorldBoxGeo(x0, x1, y0, y1, z0, z1, uvScale);
        const sqMesh = new T.Mesh(sqGeo, mat);
        sqMesh.frustumCulled = true;
        mapGroup.add(sqMesh);
        w.surfaces.push(sqMesh);
        const sqNonIdx = sqGeo.toNonIndexed();
        const sqCol = new T.BufferGeometry();
        sqCol.setAttribute("position", sqNonIdx.getAttribute("position").clone());
        sqNonIdx.dispose();
        collisionGeos.push(sqCol);
      }
      // Seal Stage 7 upper wall cutouts using s20 (wall_black_large1) with exact aligned UVs and lightmap uv1
      for (const [x0, x1, y0, y1, z0, z1] of [
        [-10.96, -10.85, 95.80, 102.25, -86.66, -65.10],
        [-15.30, -10.85, 100.70, 102.25, -86.66, -86.54],
      ]) {
        const sGeo = makeWorldBoxGeo(x0, x1, y0, y1, z0, z1, 1 / 2.4384);
        const sPos = sGeo.getAttribute("position");
        const sNorm = sGeo.getAttribute("normal");
        const sUv = sGeo.getAttribute("uv");
        const sUv1 = new Float32Array(sPos.count * 2);
        const sc = 1 / 2.4384;
        for (let i = 0; i < sPos.count; i++) {
          const x = sPos.getX(i), y = sPos.getY(i), z = sPos.getZ(i);
          const nx = Math.abs(sNorm.getX(i)), nz = Math.abs(sNorm.getZ(i));
          if (nx > 0.5) sUv.setXY(i, z * sc - 0.5, -y * sc + 0.5);
          else if (nz > 0.5) sUv.setXY(i, x * sc + 0.5, -y * sc + 0.5);
          sUv1[i * 2] = 0.0083;
          sUv1[i * 2 + 1] = 0.2504;
        }
        sUv.needsUpdate = true;
        sGeo.setAttribute("uv1", new T.BufferAttribute(sUv1, 2));
        const sMesh = new T.Mesh(sGeo, largeBlackMat);
        sMesh.frustumCulled = true;
        mapGroup.add(sMesh);
        w.surfaces.push(sMesh);
        const sNonIdx = sGeo.toNonIndexed();
        const sCol = new T.BufferGeometry();
        sCol.setAttribute("position", sNonIdx.getAttribute("position").clone());
        sNonIdx.dispose();
        collisionGeos.push(sCol);
      }
      // Walkable ramp + flat upper ledge following the base of the Stage 7 upper pink strip (X=-12.32..-10.97)
      // Start pad (Z=-66.45..-65.23, Y=96.01) -> Ramp (Z=-66.45..-85.18, Y=96.01->100.89) -> Upper flat ledge (X=-13.20..-10.97, Z=-86.53..-85.18, Y=100.89)
      for (const [x0, x1, y0, y1, z0, z1, mat, uvScale] of [
        [-12.32, -10.97, 95.69, 95.95, -66.45, -65.23, pillarMat, 1 / 1.2192],
        [-12.32, -10.97, 95.95, 96.01, -66.45, -65.23, topBlackMat, 1 / 1.2192],
        [-13.20, -10.97, 100.57, 100.83, -86.53, -85.18, pillarMat, 1 / 1.2192],
        [-13.20, -10.97, 100.83, 100.89, -86.53, -85.18, topBlackMat, 1 / 1.2192],
      ]) {
        const gBox = makeWorldBoxGeo(x0, x1, y0, y1, z0, z1, uvScale);
        const mBox = new T.Mesh(gBox, mat);
        mBox.frustumCulled = true;
        mapGroup.add(mBox);
        w.surfaces.push(mBox);
        const nonIdx = gBox.toNonIndexed();
        const col = new T.BufferGeometry();
        col.setAttribute("position", nonIdx.getAttribute("position").clone());
        nonIdx.dispose();
        collisionGeos.push(col);
      }
      // Sloped ramp segment: Z=-66.45 (Y=95.69..96.01) -> Z=-85.18 (Y=100.57..100.89), X=-12.32..-10.97
      const rampShape = new T.Shape();
      rampShape.moveTo(-66.45, 95.69);
      rampShape.lineTo(-85.18, 100.57);
      rampShape.lineTo(-85.18, 100.89);
      rampShape.lineTo(-66.45, 96.01);
      rampShape.closePath();
      const rampGeo = new T.ExtrudeGeometry(rampShape, { depth: 1.35, bevelEnabled: false });
      rampGeo.rotateY(-Math.PI / 2);
      rampGeo.translate(-10.97, 0, 0);
      const rPos = rampGeo.getAttribute("position");
      const rNorm = rampGeo.getAttribute("normal");
      const rUv = rampGeo.getAttribute("uv");
      const rScale = 1 / 1.2192;
      for (let i = 0; i < rPos.count; i++) {
        const x = rPos.getX(i), y = rPos.getY(i), z = rPos.getZ(i);
        const nx = Math.abs(rNorm.getX(i)), ny = Math.abs(rNorm.getY(i));
        if (nx > 0.5) rUv.setXY(i, z * rScale, y * rScale);
        else if (ny > 0.5) rUv.setXY(i, x * rScale, z * rScale);
        else rUv.setXY(i, x * rScale, y * rScale);
      }
      rUv.needsUpdate = true;
      const rampMesh = new T.Mesh(rampGeo, pillarMat);
      rampMesh.frustumCulled = true;
      mapGroup.add(rampMesh);
      w.surfaces.push(rampMesh);
      const rampCol = new T.BufferGeometry();
      rampCol.setAttribute("position", rPos.clone());
      collisionGeos.push(rampCol);
    }

    if (id === "bhop_fury") {
      // Replace the 5 hollow circular rings + steep center cones (Stage 3 X=-84.734, Z=-93.88..-76.81)
      // with solid flat-top 1.22m-radius collision cylinders at Y=17.374 so bhopping across them is smooth
      // without sinking into the inner moat or snagging on the center cones (visuals remain unchanged).
      for (const rz of [-93.8784, -89.6112, -85.3440, -81.0768, -76.8096]) {
        const ringCol = new T.CylinderGeometry(1.22, 1.22, 0.614, 24).toNonIndexed();
        ringCol.translate(-84.7344, 17.067, rz);
        const posOnly = new T.BufferGeometry();
        posOnly.setAttribute("position", ringCol.getAttribute("position").clone());
        ringCol.dispose();
        collisionGeos.push(posOnly);
      }
    }

    if (id === "bhop_crash_egypt") {
      // 1) Replace the 5 standalone iron cubes (Fotos 6, 9, 10, 14) with octagonal lotus bhop pads matching egypt_bhop3 + border10
      const lotusSideMat = new T.MeshLambertMaterial({
        color: egyptLotusSideTex ? new T.Color(0xffffff) : new T.Color(0x2a6646),
        map: egyptLotusSideTex || null,
        emissive: egyptLotusSideTex ? new T.Color(0x222222) : new T.Color(0x0a1c12),
        emissiveMap: egyptLotusSideTex || null,
      });
      const lotusTopMat = new T.MeshLambertMaterial({
        color: 0xffffff,
        map: egyptLotusTex || null,
        emissive: egyptLotusTex ? new T.Color(0x282828) : new T.Color(0x5a1822),
        emissiveMap: egyptLotusTex || null,
      });
      const lotusMats = [lotusSideMat, lotusTopMat, lotusSideMat];
      const ironToLotus = [
        [-95.10, 2.13, -42.67],
        [-77.42, 2.13, -50.60],
        [-20.73, 2.13, -123.14],
        [6.10, 2.13, -74.37],
        [147.52, 3.96, -68.28],
      ];
      for (const [lx, topY, lz] of ironToLotus) {
        const padH = 0.48;
        const padGeo = new T.CylinderGeometry(1.06, 1.06, padH, 8);
        const padMesh = new T.Mesh(padGeo, lotusMats);
        padMesh.position.set(lx, topY - padH * 0.5, lz);
        mapGroup.add(padMesh);
        w.surfaces.push(padMesh);

        const colGeo = new T.CylinderGeometry(1.06, 1.06, padH, 8).toNonIndexed();
        colGeo.translate(lx, topY - padH * 0.5, lz);
        const posOnly = new T.BufferGeometry();
        posOnly.setAttribute("position", colGeo.getAttribute("position").clone());
        colGeo.dispose();
        collisionGeos.push(posOnly);
      }

      // 2) Extend the red altar pillars (Fotos 5, 8, 12, 13) cleanly up to the ceiling with uniform
      //    brown/green trim bands at the base on all 4 sides and exact 45-deg orientation where rotated.
      const pillarMat = new T.MeshLambertMaterial({
        color: egyptWallTex ? new T.Color(0xffffff) : new T.Color(0xd2be9a),
        map: egyptWallTex || null,
        emissive: egyptWallTex ? new T.Color(0x241f18) : new T.Color(0x1f1912),
        emissiveMap: egyptWallTex || null,
      });
      const pillarBaseMat = new T.MeshLambertMaterial({
        color: egyptLotusSideTex ? new T.Color(0xffffff) : new T.Color(0x6b492c),
        map: egyptLotusSideTex || null,
        emissive: egyptLotusSideTex ? new T.Color(0x201812) : new T.Color(0x140d07),
        emissiveMap: egyptLotusSideTex || null,
      });
      const ceilingPillars = [
        // [cx, cz, sx, sz, y0, y1, yaw]
        [-119.48, -44.50, 2.50, 3.72, 1.83, 9.14, 0],
        [-37.80, -125.58, 2.50, 4.94, 1.83, 9.14, 0],
        [94.18, -78.94, 2.62, 5.32, 0.0, 7.32, -Math.PI / 4],
        [96.62, -70.41, 2.62, 5.32, 0.0, 7.32, -Math.PI / 4],
        [134.11, -67.06, 2.50, 4.94, 1.83, 9.14, 0],
        [279.20, -103.63, 2.62, 5.32, 3.66, 10.97, -Math.PI / 4],
      ];
      const trimH = 0.72;
      for (const [cx, cz, sx, sz, y0, y1, yaw] of ceilingPillars) {
        const totalH = y1 - y0;
        const upperH = Math.max(0.5, totalH - trimH);
        const trimGeo = new T.BoxGeometry(sx, trimH, sz).toNonIndexed();
        const bodyGeo = new T.BoxGeometry(sx, upperH, sz).toNonIndexed();
        if (yaw) {
          trimGeo.rotateY(yaw);
          bodyGeo.rotateY(yaw);
        }
        trimGeo.translate(cx, y0 + trimH * 0.5, cz);
        bodyGeo.translate(cx, y0 + trimH + upperH * 0.5, cz);

        const trimMesh = new T.Mesh(trimGeo, pillarBaseMat);
        const bodyMesh = new T.Mesh(bodyGeo, pillarMat);
        mapGroup.add(trimMesh, bodyMesh);
        w.surfaces.push(trimMesh, bodyMesh);

        const colGeo = new T.BoxGeometry(sx, totalH, sz).toNonIndexed();
        if (yaw) colGeo.rotateY(yaw);
        colGeo.translate(cx, y0 + totalH * 0.5, cz);
        const bc = new T.BufferGeometry();
        bc.setAttribute("position", colGeo.getAttribute("position").clone());
        colGeo.dispose();
        collisionGeos.push(bc);
      }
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
    // Maps without explicit STAGE zones:
    // - bhop_crash_egypt: curated ordered checkpoints from START -> END.
    // - bhop_fury / others: fall back to unique progressive checkpoints.
    if (stages.length <= 1) {
      if (id === "bhop_crash_egypt") {
        // Ordered course checkpoints from START -> END so level selection, progress saving,
        // and checkpoint arrival boxes follow the real map progression (and exclude side training rooms).
        const forwardDests = [
          [0.0, -5.25, -43.89],
          [14.63, -5.25, -58.52],
          [36.88, -4.95, -69.34],
          [34.75, -4.8, -96.93],
          [26.78, -7.24, -130.45],
          [48.77, -6.78, -160.93],
          [19.51, -6.47, -195.07],
          [2.44, -6.78, -226.77],
          [-32.92, -6.47, -215.8],
          [-85.34, -5.86, -199.95],
          [-128.02, -2.21, -208.48],
          [-140.21, -1.6, -160.93],
          [-140.21, 2.06, -107.29],
          [-138.99, 3.13, -53.64],
          [-95.1, 2.98, -42.67],
          [-69.49, 3.28, -81.69],
          [-20.73, 2.82, -123.14],
          [6.1, 2.82, -74.37],
          [60.96, 3.28, -81.69],
          [147.52, 4.8, -68.28],
          [236.52, 6.94, -68.28],
          [273.1, 9.07, -134.11],
          [287.12, 9.07, -201.17],
          [273.71, 6.94, -296.27],
          [160.93, 14.02, -271.27],
          [81.69, 10.6, -268.83],
          [80.47, 10.9, -213.97],
          [132.89, 7.55, -198.73],
          [187.76, 3.59, -173.13],
          [123.75, -0.99, -163.37],
          [124.36, -7.08, -112.78],
        ];
        const tpZones = rawZones
          .filter((z) => (z.kind === "TELEPORT" || z.kind === "RESPAWN") && !z.finish && z.destination)
          .map((z) => ({
            kind: z.kind,
            dest: verifyDest(toVec(z.destination, 0.08)),
            yaw: yawRad(z.destination_yaw ?? json.spawn?.yaw ?? 0),
          }));
        for (const target of forwardDests) {
          const tv = new T.Vector3(target[0], target[1], target[2]);
          let match = tpZones.find((c) => c.kind === "TELEPORT" && Math.hypot(c.dest.x - tv.x, c.dest.z - tv.z) < 2.2 && Math.abs(c.dest.y - tv.y) < 3.5);
          if (!match) {
            match = tpZones.find((c) => Math.hypot(c.dest.x - tv.x, c.dest.z - tv.z) < 2.2 && Math.abs(c.dest.y - tv.y) < 3.5);
          }
          const dest = match ? match.dest.clone() : tv.clone();
          const below = w.physics?.raycast(dest.clone().add(new T.Vector3(0, 0.5, 0)), new T.Vector3(0, -1, 0), 8);
          const flY = below ? below.point.y : dest.y - 0.1;
          const num = stages.length + 1;
          stages.push({
            number: num,
            name: `FASE ${num}`,
            box: {
              minX: dest.x - 2.0,
              maxX: dest.x + 2.0,
              minY: flY - 0.15,
              maxY: Math.max(flY, dest.y) + 2.1,
              minZ: dest.z - 2.0,
              maxZ: dest.z + 2.0,
            },
            dest,
            yaw: match ? match.yaw : spawnYaw,
          });
        }
      } else {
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
        if (
          id === "surf_rookie" &&
          box.minX >= -68.3 &&
          box.maxX <= -28.0 &&
          box.minZ >= -263.5 &&
          box.maxZ <= -238.8 &&
          box.minY >= 31.5 &&
          box.maxY <= 60.0 &&
          Math.abs(box.maxY - 41.76) > 0.25
        ) {
          box.minY += 8.0;
          box.maxY += 8.0;
        }
        // Center surf_life_of_duck Stage 4 exit teleport box (Z:-248.11..-244.45 -> -235.91..-232.25)
        // with the ramp line and inflate slightly around the cube so touching any face or top enters Stage 5.
        if (
          id === "surf_life_of_duck" &&
          box.minX >= 179.0 &&
          box.maxX <= 186.0 &&
          box.minY >= 196.0 &&
          box.maxY <= 203.5 &&
          box.minZ >= -250.0 &&
          box.maxZ <= -242.0
        ) {
          box.minX = 180.0;
          box.maxX = 185.7;
          box.minY = 197.2;
          box.maxY = 204.2;
          box.minZ += 12.2 - 0.5;
          box.maxZ += 12.2 + 0.5;
        }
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
        if (id === "surf_rookie" && box.minX >= -68.3 && box.maxX <= -28.0) {
          box.minY += 8.0;
          box.maxY += 8.0;
        }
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

    // bhop_fury:
    // 1) Stages 3 -> 4 and 4 -> 5 (plus 9 -> 10) happen in shared rooms where internal fail-pit RESPAWN
    //    boxes (inflated up to Y=21.34) overlapped Stage 3/9 spawns and upper Stage 4 bhop blocks,
    //    falsely warping players from Stage 3 straight to Stage 4 and knocking Stage 4 players mid-jump.
    // 2) Gate Stage 4/5/10 fail pits with minStageIndex, strip spawn-overlapping boxes, clamp Stage 4 pit
    //    ceilings below Y=20.15, attach arrival boxes to Stages 4/5/10, and place a visible Stage 4 -> 5
    //    teleport portal in the upper exit doorway so transitioning from Stage 4 to Stage 5 is unmistakable.
    if (id === "bhop_fury") {
      if (w.csStages[3]) {
        w.csStages[3].box = { minX: -106.8, maxX: -100.8, minY: 21.3, maxY: 25.0, minZ: -97.8, maxZ: -90.5 };
      }
      if (w.csStages[4]) {
        w.csStages[4].box = { minX: -61.2, maxX: -55.5, minY: 20.6, maxY: 24.5, minZ: -104.5, maxZ: -97.6 };
      }
      if (w.csStages[9]) {
        w.csStages[9].box = { minX: 43.2, maxX: 47.0, minY: -30.0, maxY: -26.5, minZ: -207.2, maxZ: -203.6 };
      }
      w.csTeleports = w.csTeleports.filter((tp) => {
        if (!tp.isRespawnZone) return true;
        // Strip inflated fail triggers overlapping Stage 3 spawn (-60.23, 19.05, -95.1) & Stage 9 spawn (43.43, -32.08, -209.09)
        if (
          tp.stageIndex === 3 &&
          tp.minX <= -57.5 && tp.maxX >= -63.2 &&
          tp.minY <= 21.2 && tp.maxY >= 18.9 &&
          tp.minZ <= -91.5 && tp.maxZ >= -96.8
        ) {
          return false;
        }
        if (
          tp.stageIndex === 9 &&
          tp.minX <= 44.5 && tp.maxX >= 42.4 &&
          tp.minY <= -29.5 && tp.maxY >= -32.4 &&
          tp.minZ <= -202.2 && tp.maxZ >= -210.0
        ) {
          return false;
        }
        if (tp.stageIndex === 2 && tp.minY <= 15.0 && tp.maxY >= 17.0) {
          // Clamp the inflated Stage 3 floor fail-pit trigger (floor Y=16.76) from maxY=17.68 down to 16.92
          // so landing on the 5 circular rings (Y=17.374) never false-triggers a fall respawn.
          tp.isStageGate = false;
          tp.isRespawn = true;
          tp.minStageIndex = 2;
          if (tp.maxY > 16.92) tp.maxY = 16.92;
        } else if (tp.stageIndex === 3) {
          tp.isStageGate = false;
          tp.isRespawn = true;
          tp.minStageIndex = 3;
          if (tp.maxY > 20.15) tp.maxY = 20.15;
        } else if (tp.stageIndex === 4) {
          tp.isStageGate = false;
          tp.isRespawn = true;
          tp.minStageIndex = 4;
        } else if (tp.stageIndex === 9) {
          tp.isStageGate = false;
          tp.isRespawn = true;
          tp.minStageIndex = 9;
        }
        return true;
      });
    }

    // bhop_grove: all 14 RESPAWN triggers reset back into their linear stage pit — never mark them
    // as stage gates (which would play the stage-clear sound instead of respawn on a floor fall).
    if (id === "bhop_grove") {
      for (const tp of w.csTeleports) {
        if (tp.isRespawnZone) {
          tp.isStageGate = false;
          tp.isRespawn = true;
        }
      }
    }

    // Helper for oversized fail-pit RESPAWN AABBs that bury elevated bhop pads / bridges inside
    // [minY, maxY] on bhop_crash_egypt: samples the volume downward
    // and caps tp.maxY just below any elevated solid walkable surface standing inside the pit.
    const clampInflatedPitPockets = (teleports, extraOptions = {}) => {
      if (!w.physics?.triangleCollider) return;
      const down = new T.Vector3(0, -1, 0);
      const origin = new T.Vector3();
      const extraList = [];
      for (const tp of teleports) {
        if (!tp.isRespawnZone) continue;
        const sx = tp.maxX - tp.minX;
        const sy = tp.maxY - tp.minY;
        const sz = tp.maxZ - tp.minZ;
        if (sy < 0.85) continue;
        // Skip small wall/doorway portals that merely teleport across rooms
        const cx = (tp.minX + tp.maxX) * 0.5;
        const cy = (tp.minY + tp.maxY) * 0.5;
        const cz = (tp.minZ + tp.maxZ) * 0.5;
        if (sx < 6 && sz < 6 && (Math.hypot(cx - tp.dest.x, cz - tp.dest.z) > 105 || Math.abs(cy - tp.dest.y) > 45)) {
          continue;
        }
        if (extraOptions.skipTrigger && extraOptions.skipTrigger(tp)) continue;
        const insetX = Math.min(0.1, sx * 0.15);
        const insetZ = Math.min(0.1, sz * 0.15);
        const x0 = tp.minX + insetX;
        const x1 = tp.maxX - insetX;
        const z0 = tp.minZ + insetZ;
        const z1 = tp.maxZ - insetZ;
        const nx = Math.max(3, Math.min(28, Math.ceil((x1 - x0) / 0.45) + 1));
        const nz = Math.max(3, Math.min(28, Math.ceil((z1 - z0) / 0.45) + 1));
        let minElevated = Infinity;
        for (let ix = 0; ix < nx; ix++) {
          const x = x0 + ((x1 - x0) * ix) / (nx - 1);
          for (let iz = 0; iz < nz; iz++) {
            const z = z0 + ((z1 - z0) * iz) / (nz - 1);
            origin.set(x, tp.maxY + 0.05, z);
            const h = w.physics.raycast(origin, down, sy + 0.3);
            if (!h) continue;
            if (h.normal.y <= 0.6) continue;
            if (h.point.y > tp.minY + 0.85 && h.point.y <= tp.maxY + 0.05) {
              if (h.point.y < minElevated) minElevated = h.point.y;
            }
          }
        }
        if (minElevated < Infinity) {
          const cappedMax = Math.max(tp.minY + 0.25, minElevated - 0.16);
          if (cappedMax < tp.maxY) tp.maxY = cappedMax;
        }
      }
      return extraList;
    };

    if (id === "bhop_crash_egypt") {
      w.csTeleports = w.csTeleports.filter((tp) => {
        // Remove the invisible corridor seal (X:-4.9..4.9, Y:-5.5..1.2, Z:-29.3..-14.6) blocking FASE 1 exit
        if (
          !tp.inflated &&
          tp.minX >= -5.3 && tp.maxX <= 5.3 &&
          tp.minZ >= -29.8 && tp.maxZ <= -14.2 &&
          tp.minY <= -4.5 && tp.maxY >= 0.8
        ) {
          return false;
        }
        // Clamp S29 pit trigger (X:68.3..124.3, Y:-14.02..-7.68, Z:-154.8..-88.4) so it doesn't swallow S30 spawn (-7.92)
        if (
          tp.isRespawnZone &&
          tp.minX >= 67.5 && tp.maxX <= 125.0 &&
          tp.minZ >= -155.5 && tp.maxZ <= -87.5 &&
          tp.minY <= -13.0 && tp.maxY >= -8.5
        ) {
          tp.maxY = Math.min(tp.maxY, -8.8);
        }
        if (tp.isRespawnZone) {
          tp.isStageGate = false;
          tp.isRespawn = true;
        }
        return true;
      });
      clampInflatedPitPockets(w.csTeleports);
      // Merge black pit bottoms (cs_italy/black) & abyssal water floors (wateranalog/watertexture) into
      // deadly stage-preserving RESPAWN triggers so falling anywhere into holes (Foto 1) or pools kills cleanly.
      const pitGroups = [];
      for (const cell of egyptDeathCells) {
        const g = pitGroups.find(
          (p) =>
            p.isWater === cell.isWater &&
            Math.abs(p.y - cell.y) < 0.08 &&
            cell.minX <= p.maxX + 0.35 &&
            cell.maxX >= p.minX - 0.35 &&
            cell.minZ <= p.maxZ + 0.35 &&
            cell.maxZ >= p.minZ - 0.35,
        );
        if (g) {
          g.minX = Math.min(g.minX, cell.minX);
          g.maxX = Math.max(g.maxX, cell.maxX);
          g.minZ = Math.min(g.minZ, cell.minZ);
          g.maxZ = Math.max(g.maxZ, cell.maxZ);
        } else {
          pitGroups.push({ ...cell });
        }
      }
      for (const pg of pitGroups) {
        const minY = pg.isWater ? pg.y - 3.5 : pg.y - 1.5;
        const maxY = pg.isWater ? pg.y + 0.45 : pg.y + 0.55;
        const touchesSpawn = w.csStages.some(
          (st) =>
            st.dest.x >= pg.minX - 0.6 &&
            st.dest.x <= pg.maxX + 0.6 &&
            st.dest.z >= pg.minZ - 0.6 &&
            st.dest.z <= pg.maxZ + 0.6 &&
            st.dest.y >= minY - 0.5 &&
            st.dest.y <= maxY + 0.5,
        );
        if (touchesSpawn) continue;
        w.csTeleports.push({
          minX: pg.minX - 0.1,
          maxX: pg.maxX + 0.1,
          minY,
          maxY,
          minZ: pg.minZ - 0.1,
          maxZ: pg.maxZ + 0.1,
          dest: spawnVec.clone(),
          yaw: spawnYaw,
          inflated: false,
          isRespawnZone: true,
          isRespawn: true,
          isStageGate: false,
          isFinish: false,
          respawnToCurrentStage: true,
          stageIndex: -1,
          label: "",
        });
      }
    }

    // surf_rookie Stage 11 vertical drop shaft (X:-165.81..-142.04, Z:-21.79..1.98) has 5 alternating
    // triangular fail platforms whose Source brush triggers were exported as full-shaft square AABBs.
    // Clip each trigger back to its exact solid triangle half + slab thickness so players can drop
    // cleanly through the open half and strafe underneath without midair false teleports.
    if (id === "surf_rookie") {
      const cX = -153.925;
      const cZ = -9.905;
      const S = Math.SQRT1_2;
      const shaftPlatforms = [
        { yTop: 255.27, nx: +S, nz: -S }, // Level 1: solid bot-left, open top-right
        { yTop: 236.98, nx: -S, nz: -S }, // Level 2: solid bot-right, open top-left
        { yTop: 214.43, nx: -S, nz: +S }, // Level 3: solid top-right, open bot-left
        { yTop: 191.87, nx: +S, nz: +S }, // Level 4: solid top-left, open bot-right
        { yTop: 169.32, nx: +S, nz: -S }, // Level 5: solid bot-left, open top-right
      ];
      for (const tp of w.csTeleports) {
        if (
          tp.isRespawnZone &&
          tp.minX <= -165.0 && tp.maxX >= -143.0 &&
          tp.minZ <= -21.0 && tp.maxZ >= 1.0 &&
          tp.maxY >= 168.0 && tp.maxY <= 257.0
        ) {
          const match = shaftPlatforms.find((p) => Math.abs(tp.maxY - p.yTop) < 1.5);
          if (match) {
            tp.minY = match.yTop - 0.85;
            tp.maxY = match.yTop + 0.25;
            tp.clipPlane = {
              nx: match.nx,
              nz: match.nz,
              maxD: match.nx * cX + match.nz * cZ - 0.45,
            };
          }
        }
        // Lower Stage 14 slit tunnel floor respawn triggers by 1.5m to match the widened floor
        if (
          tp.isRespawnZone &&
          tp.minX >= -176.8 && tp.maxX <= -154.9 &&
          tp.minZ >= 170.4 && tp.maxZ <= 194.7 &&
          tp.maxY >= -19.5 && tp.maxY <= -9.2
        ) {
          tp.minY -= 1.5;
          tp.maxY -= 1.5;
        }
        // Extend Stage 15 water floor respawn back to X=102.41 where the front slope was straightened into a vertical wall
        if (
          tp.isRespawnZone &&
          tp.minX >= 110.5 && tp.minX <= 111.6 &&
          tp.minY >= 215.5 && tp.maxY <= 220.0 &&
          tp.minZ >= -166.2 && tp.maxZ <= -141.0
        ) {
          tp.minX = 102.41;
        }
      }
    }

    // bhop_badges Stage 1 consists of 3 stacked bhop corridors (Top -> Middle -> Bottom) with a raised
    // white platform at the start of each floor. Retarget the Middle corridor fall trigger to the
    // Middle white platform (instead of kicking all the way back to Top) and register mini-checkpoints
    // on both Middle and Bottom white platforms so falling or pressing [R] keeps you on that floor.
    if (id === "bhop_badges") {
      const midSpawn = verifyDest(new T.Vector3(-128.02, 8.48, -78.6));
      const botSpawn = verifyDest(new T.Vector3(-128.02, 2.37, -132.28));
      for (const tp of w.csTeleports) {
        if (
          tp.isRespawnZone &&
          tp.minX <= -134.0 && tp.maxX >= -122.0 &&
          tp.minY >= 3.5 && tp.maxY <= 8.2 &&
          tp.minZ <= -132.0 && tp.maxZ >= -76.5
        ) {
          tp.dest = midSpawn.clone();
          tp.yaw = 0; // face -Z down the middle corridor
          tp.stageIndex = -1;
        }
      }
      const addMiniCheckpoint = (cp) => {
        w.csMiniCheckpoints.push(cp);
        const [wX, wZ] = cp.padSize;
        const frame = new T.Group();
        frame.position.set(cp.padPos[0], cp.padPos[1], cp.padPos[2]);
        const mat = new T.MeshBasicMaterial({
          color: 0x46f5ff,
          transparent: true,
          opacity: 0.72,
          side: T.DoubleSide,
          depthWrite: false,
        });
        const thick = 0.16;
        for (const [bx, bz, sw, sd] of [
          [0, -wZ / 2, wX, thick],
          [0, wZ / 2, wX, thick],
          [-wX / 2, 0, thick, wZ],
          [wX / 2, 0, thick, wZ],
        ]) {
          const strip = new T.Mesh(new T.PlaneGeometry(sw, sd), mat);
          strip.rotation.x = -Math.PI / 2;
          strip.position.set(bx, 0, bz);
          frame.add(strip);
        }
        mapGroup.add(frame);
      };
      addMiniCheckpoint({
        id: "bhop_badges_s1_mid",
        stageIndex: 0,
        minX: -134.5, maxX: -121.5, minY: 7.4, maxY: 11.0, minZ: -81.5, maxZ: -75.8,
        dest: midSpawn,
        yaw: 0,
        padPos: [-128.02, 7.96, -78.5],
        padSize: [8.4, 3.8],
        label: "CHECKPOINT · ANDAR 2",
      });
      addMiniCheckpoint({
        id: "bhop_badges_s1_bot",
        stageIndex: 0,
        minX: -134.5, maxX: -121.5, minY: 1.3, maxY: 4.8, minZ: -134.8, maxZ: -129.6,
        dest: botSpawn,
        yaw: Math.PI,
        padPos: [-128.02, 1.87, -132.28],
        padSize: [8.4, 3.8],
        label: "CHECKPOINT · ANDAR 3",
      });
    }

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

    // Helper: unmistakably readable futuristic 3D Boost Portal (outer ring + counter-rotating
    // turbine ring + outer halo + glowing vortex disc + directional speed chevrons)
    const renderBoostPortal = (tb) => {
      const r = tb.ringRadius || 3.2;
      const portal = new T.Group();
      portal.position.set(tb.ringPos[0], tb.ringPos[1], tb.ringPos[2]);
      const ldx = tb.lookDir ? tb.lookDir[0] : tb.minVel.x;
      const ldy = tb.lookDir ? tb.lookDir[1] : tb.minVel.y;
      const ldz = tb.lookDir ? tb.lookDir[2] : tb.minVel.z;
      const horizSpeed = Math.hypot(ldx, ldz);
      if (horizSpeed < 0.01 && Math.abs(ldy) > 0.01) {
        portal.up.set(1, 0, 0);
      }
      const tilt = tb.lookDir ? 1 : (tb.tiltScale ?? (horizSpeed < 0.01 ? 1 : 0.25));
      portal.lookAt(
        tb.ringPos[0] + ldx,
        tb.ringPos[1] + ldy * tilt,
        tb.ringPos[2] + ldz,
      );
      portal.userData.boostPortal = true;
      portal.userData.minVel = tb.minVel.toArray();
      const ring = new T.Mesh(
        new T.TorusGeometry(r, 0.22, 12, 44),
        new T.MeshBasicMaterial({ color: tb.ringColor, transparent: true, opacity: 0.92 }),
      );
      portal.add(ring);
      const inner = new T.Mesh(
        new T.TorusGeometry(r * 0.72, 0.13, 10, 36),
        new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 }),
      );
      portal.add(inner);
      const halo = new T.Mesh(
        new T.TorusGeometry(r * 1.18, 0.08, 8, 44),
        new T.MeshBasicMaterial({ color: tb.accentColor || tb.ringColor, transparent: true, opacity: 0.42 }),
      );
      portal.add(halo);
      const disc = new T.Mesh(
        new T.CircleGeometry(r * 0.68, 32),
        new T.MeshBasicMaterial({
          color: tb.ringColor,
          transparent: true,
          opacity: 0.16,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      portal.add(disc);
      const chevrons = [];
      for (let ci = 0; ci < 3; ci++) {
        const arrow = new T.Mesh(
          new T.ConeGeometry(r * 0.18, r * 0.42, 4),
          new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }),
        );
        arrow.rotation.x = tb.upArrows ? 0 : Math.PI / 2;
        arrow.scale.set(1.35, tb.upArrows ? 1.0 : 0.55, tb.upArrows ? 0.55 : 1.0);
        portal.add(arrow);
        chevrons.push(arrow);
      }
      if (tb.wallSize) {
        const [ww, wh] = tb.wallSize;
        const wall = new T.Mesh(
          new T.PlaneGeometry(ww, wh),
          new T.MeshBasicMaterial({
            color: tb.ringColor,
            transparent: true,
            opacity: 0.16,
            side: T.DoubleSide,
            depthWrite: false,
          }),
        );
        portal.add(wall);
      }
      mapGroup.add(portal);
      w.mapAnimated.push({
        type: "surfTurbo",
        ring,
        inner,
        halo,
        chevrons,
        upArrows: !!tb.upArrows,
        phase: tb.ringPos[0] + tb.ringPos[2],
      });
      return portal;
    };

    const addBoostPortal = (tb) => {
      w.csPushes.push(tb);
      const portal = renderBoostPortal(tb);
      return { push: tb, portal };
    };

    // Custom gameplay turbos positioned cleanly in mid-air gaps/exits along flight paths
    if (id === "surf_kitsune") {
      // Stage 7 end gap (Z=267 -> exit ledge Z=296.6, Y=-268.2) & Stage 9 Finale gaps
      const kitsuneTurbos = [
        {
          minX: 88.0, maxX: 104.5, minY: -286.0, maxY: -269.0, minZ: 268.0, maxZ: 294.0,
          push: new T.Vector3(0, 0, 0),
          minVel: new T.Vector3(0, 14.5, 28),
          once: false,
          ringPos: [96.2, -275.5, 281.5],
          ringRadius: 3.3,
          ringColor: 0x46f5ff,
          accentColor: 0xdfff77,
        },
        {
          minX: 76, maxX: 96, minY: -234, maxY: -213, minZ: -204, maxZ: -183,
          push: new T.Vector3(0, 0, 0),
          minVel: new T.Vector3(-40, 14.5, 0),
          once: false,
          ringPos: [86.0, -223.8, -193.85],
          ringRadius: 3.6,
          ringColor: 0x46f5ff,
          accentColor: 0xdfff77,
        },
        {
          minX: -218, maxX: -197, minY: -238, maxY: -216, minZ: -204, maxZ: -183,
          push: new T.Vector3(0, 0, 0),
          minVel: new T.Vector3(-52, 15.2, 0),
          once: false,
          ringPos: [-206.5, -227.5, -193.85],
          ringRadius: 3.6,
          ringColor: 0xdfff77,
          accentColor: 0x46f5ff,
        },
      ];
      kitsuneTurbos.forEach(addBoostPortal);
    } else if (id === "surf_rookie") {
      // Stage 9 ramp end (X=77.3) -> assist boost when curving around the solid X=86 glass arch onto the X=89.6 exit platform
      addBoostPortal({
        minX: 76.5, maxX: 85.6, minY: -134.5, maxY: -124.0, minZ: 57.0, maxZ: 78.5,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(32, 9.2, 0),
        once: false,
        ringPos: [83.5, -126.2, 67.65],
        ringRadius: 3.1,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 10 ramp 1 end (X=-70.66) -> centered gentle boost toward the pillar slalom
      addBoostPortal({
        minX: -69.5, maxX: -59.0, minY: -204.0, maxY: -189.0, minZ: 95.0, maxZ: 114.5,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(26, 7.2, 0),
        once: false,
        ringPos: [-63.5, -198.2, 104.55],
        ringRadius: 2.9,
        ringColor: 0xdfff77,
        accentColor: 0x46f5ff,
      });
      // Stage 10 ramp 2 end (X=28.0) -> clear the +5.2m climb across 19.5m gap onto exit ledge (X=47.5, Y=-187.1)
      addBoostPortal({
        minX: 28.5, maxX: 46.0, minY: -197.0, maxY: -185.0, minZ: 96.0, maxZ: 112.0,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(28, 10.5, 0),
        once: false,
        ringPos: [36.5, -190.2, 104.0],
        ringRadius: 2.9,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 11 ramp end (X=-216.3) -> centered gentle boost through the twin glass pillars
      addBoostPortal({
        minX: -215.5, maxX: -195.0, minY: 249.5, maxY: 263.5, minZ: -17.5, maxZ: -2.0,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(28, 7, 0),
        once: false,
        ringPos: [-207.5, 255.5, -9.9],
        ringRadius: 2.9,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 14 final gap (ramp X=-93.3 -> high exit ledge X=-75.6, Y=-19.5) -> wall-to-wall upward-only boost wall
      addBoostPortal({
        minX: -85.8, maxX: -83.0, minY: -34.8, maxY: -10.5, minZ: 151.8, maxZ: 213.4,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(0, 12.5, 0),
        lookDir: [1, 0, 0],
        upArrows: true,
        once: false,
        ringPos: [-84.4, -22.5, 182.58],
        ringRadius: 3.6,
        wallSize: [61.6, 24.0],
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 15 sideways launch ramp (X=224.9) -> boost cleanly through both glass barrier gaps (X=210.7, X=180.7) onto ramp (X=165..137)
      addBoostPortal({
        minX: 216.2, maxX: 219.4, minY: 235.5, maxY: 247.5, minZ: -164.8, maxZ: -142.4,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(-34, 3.5, 0),
        once: false,
        ringPos: [217.8, 240.5, -153.6],
        ringRadius: 3.1,
        wallSize: [22.0, 11.5],
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 16 final ramp tip (Z=13.4, Y=125.3) -> horizontal upward boost ring straight up onto high exit tower (Y=141.4)
      addBoostPortal({
        minX: 221.9, maxX: 234.1, minY: 121.0, maxY: 132.5, minZ: 5.5, maxZ: 13.4,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(0, 21, 0),
        tiltScale: 1,
        once: false,
        ringPos: [228.0, 126.8, 9.8],
        ringRadius: 2.9,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 17 Ramp 1 end (X=186.9, Y=60.7) -> gentle mini boost over the khaki ridge (X=219.5, Y=58.5) onto Ramp 2 (X=227..252)
      addBoostPortal({
        minX: 193.2, maxX: 196.8, minY: 57.5, maxY: 71.5, minZ: 42.0, maxZ: 61.0,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(24, 5, 0),
        once: false,
        ringPos: [195.0, 64.5, 51.5],
        ringRadius: 2.9,
        ringColor: 0xdfff77,
        accentColor: 0x46f5ff,
      });
      // Stage 18 final ramp (X=-106..-92.7, crest Z=-251.13) -> center divider separates left/right lanes.
      // Only ONE randomly selected side gets the boost portal; the wrong side is sealed by a solid blocker wall
      // (a dead-end room with no exit) and boost triggers sit >=0.47m away from the divider so they never leak through!
      const stripGlassEndCap = (geo, skipMinZFace, skipMaxZFace, minZ, maxZ) => {
        if (!skipMinZFace && !skipMaxZFace) return geo;
        const g = geo.toNonIndexed();
        geo.dispose();
        const pos = g.getAttribute("position");
        const norm = g.getAttribute("normal");
        const uv = g.getAttribute("uv");
        const kPos = [], kNorm = [], kUv = [];
        for (let i = 0; i < pos.count; i += 3) {
          const nz = norm.getZ(i);
          const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
          if (skipMinZFace && nz < -0.5 && Math.abs(cz - minZ) < 0.05) continue;
          if (skipMaxZFace && nz > 0.5 && Math.abs(cz - maxZ) < 0.05) continue;
          for (let k = 0; k < 3; k++) {
            kPos.push(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k));
            kNorm.push(norm.getX(i + k), norm.getY(i + k), norm.getZ(i + k));
            kUv.push(uv.getX(i + k), uv.getY(i + k));
          }
        }
        g.dispose();
        const out = new T.BufferGeometry();
        out.setAttribute("position", new T.Float32BufferAttribute(kPos, 3));
        out.setAttribute("normal", new T.Float32BufferAttribute(kNorm, 3));
        out.setAttribute("uv", new T.Float32BufferAttribute(kUv, 2));
        return out;
      };
      const addBlockerWall = (minX, maxX, minY, maxY, minZ, maxZ, trimTop = maxY + 1.22, { skipMinZFace = false, skipMaxZFace = false } = {}) => {
        const box = { minX, maxX, minY, maxY: trimTop, minZ, maxZ, enabled: false };
        w.physics.dynamicBoxes.push(box);
        const gMinX = minX + 0.37;
        const gMaxX = maxX - 0.37;
        const rawGlass = makeWorldBoxGeo(gMinX, gMaxX, minY, maxY, minZ, maxZ);
        const glassGeo = stripGlassEndCap(rawGlass, skipMinZFace, skipMaxZFace, minZ, maxZ);
        const mesh = new T.Mesh(glassGeo, rookieGlassMat);
        const trim = new T.Mesh(makeWorldBoxGeo(minX, maxX, maxY, trimTop, minZ, maxZ, 1 / 0.61), rookieTrimMat);
        mesh.add(trim);
        mesh.visible = false;
        mapGroup.add(mesh);
        return { box, mesh };
      };
      const s18Left = addBoostPortal({
        minX: -100.5, maxX: -95.2, minY: 42.0, maxY: 50.5, minZ: -258.5, maxZ: -251.85,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(38, 11.5, -12.5),
        once: false,
        ringPos: [-98.0, 46.2, -254.2],
        ringRadius: 2.5,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      s18Left.blockers = [
        // Wrong-side dead-end wall (pure seamless translucent glass sealing the right lane)
        addBlockerWall(-80.4, -79.1, 34.75, 67.06, -251.13, -238.96, 68.28, { skipMinZFace: true }),
        // Wall 1: pure translucent glass leaving only a narrow 4.2m gap on the FAR LEFT (-263.35..-259.15)
        addBlockerWall(-80.4, -79.1, 34.75, 67.06, -259.15, -251.13, 68.28, { skipMaxZFace: true }),
        // Wall 2 (before elevated finish): pure translucent glass leaving a 6.0m gap on the FAR RIGHT (-245.0..-238.96)
        addBlockerWall(-56.0, -54.5, 34.75, 75.06, -263.35, -245.0, 76.28),
      ];
      const s18Right = addBoostPortal({
        minX: -100.5, maxX: -95.2, minY: 42.0, maxY: 50.5, minZ: -250.40, maxZ: -243.7,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(38, 11.5, 12.5),
        once: false,
        ringPos: [-98.0, 46.2, -248.0],
        ringRadius: 2.5,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      s18Right.blockers = [
        // Wrong-side dead-end wall (pure seamless translucent glass sealing the left lane)
        addBlockerWall(-80.4, -79.1, 34.75, 67.06, -263.35, -251.13, 68.28, { skipMaxZFace: true }),
        // Wall 1: pure translucent glass leaving only a narrow 4.2m gap on the FAR RIGHT (-243.16..-238.96)
        addBlockerWall(-80.4, -79.1, 34.75, 67.06, -251.13, -243.16, 68.28, { skipMinZFace: true }),
        // Wall 2 (before elevated finish): pure translucent glass leaving a 6.0m gap on the FAR LEFT (-263.35..-257.25)
        addBlockerWall(-56.0, -54.5, 34.75, 75.06, -257.25, -238.96, 76.28),
      ];
      w.csRandomGroups.push([s18Left, s18Right]);
    } else if (id === "surf_beginner2") {
      // Stage 3 gap between ramp end (Z=-154.3) and high exit ledge (Z=-137.77, Y=181.66) + portal (X=12.8, Y=183.9, Z=-134.3)
      addBoostPortal({
        minX: 7.5, maxX: 18.0, minY: 170.5, maxY: 180.6, minZ: -152.5, maxZ: -140.0,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(0, 13.5, 21),
        once: false,
        ringPos: [12.8, 178.4, -146.5],
        ringRadius: 2.9,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 4 drop wall (X=-35.4) -> downward boost straight onto Stage 4 curved ramp below
      addBoostPortal({
        minX: -35.0, maxX: -27.5, minY: 97.5, maxY: 114.5, minZ: -119.5, maxZ: -104.5,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(0, -15, 0),
        tiltScale: 1,
        once: false,
        ringPos: [-31.5, 103.5, -112.17],
        ringRadius: 2.8,
        ringColor: 0xdfff77,
        accentColor: 0x46f5ff,
      });
      // Stage 5 wide boost wall at the start of the funnel before the final twin ramps -> exit ledge
      addBoostPortal({
        minX: 48.0, maxX: 64.0, minY: -30.0, maxY: 16.0, minZ: -88.0, maxZ: 22.0,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(10, 10, 0),
        once: false,
        ringPos: [56.0, -15.0, -33.55],
        ringRadius: 4.5,
        wallSize: [110, 42],
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 7 start drop chute (X=-294..-278) -> forward+downward boost cleanly past Ramp 1 nose onto curved surf face
      addBoostPortal({
        minX: -291.5, maxX: -274.0, minY: -134.0, maxY: -116.0, minZ: 25.5, maxZ: 51.5,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(18, -6, 0),
        tiltScale: 0.45,
        once: false,
        ringPos: [-281.5, -124.0, 38.4],
        ringRadius: 3.6,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
    } else if (id === "surf_life_of_duck") {
      // Stage 4: last ramp removed -> upward-only floor jumpad at the removed ramp's base level (Y=197.51)
      // launching straight up (+Y only) toward the centered exit cube (X=180.44..185.32, Z=-234.08)
      addBoostPortal({
        minX: 159.5, maxX: 175.0, minY: 196.35, maxY: 202.0, minZ: -241.5, maxZ: -226.5,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(0, 18.0, 0),
        tiltScale: 1,
        once: false,
        ringPos: [167.0, 197.51, -234.08],
        ringRadius: 4.5,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
      // Stage 5 final ramp (X=-7.9) -> cross the 25.6m gap cleanly onto the top of the exit tower (X=-33.5, Y=-204.8)
      addBoostPortal({
        minX: -29.0, maxX: -11.0, minY: -216.0, maxY: -198.0, minZ: -114.0, maxZ: -100.0,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(-30, 12.5, 0),
        once: false,
        ringPos: [-20.5, -206.5, -107.3],
        ringRadius: 3.1,
        ringColor: 0x46f5ff,
        accentColor: 0xdfff77,
      });
    } else if (id === "bhop_badges") {
      // Stage 6 blue platform (X:-117.65..-114.0, Y:24.38, Z:-174.35..-170.69): temporary 0.3x low-gravity boost for 10s
      w.csGravityPads.push({
        id: "bhop_badges_s6_lowgrav",
        minX: -117.95,
        maxX: -113.7,
        minY: 24.2,
        maxY: 25.4,
        minZ: -174.65,
        maxZ: -170.39,
        gravityMult: 0.3,
        duration: 10.0,
      });
      // Stage 6 lower blue floor pad ONLY (X:-181.66..-178.00, Y:-1.22, Z:-174.35..-170.69): temporary 0.3x low-gravity boost for 3s
      w.csGravityPads.push({
        id: "bhop_badges_s6_floor2_lowgrav",
        minX: -181.95,
        maxX: -177.7,
        minY: -1.45,
        maxY: -0.15,
        minZ: -174.65,
        maxZ: -170.4,
        gravityMult: 0.3,
        duration: 3.0,
      });
      // Stage 13 final ramp (Z=-156.7, Y=-8.1) -> clear the +6.3m high lip at Z=-150.57 into the END portal
      addBoostPortal({
        minX: -27.5, maxX: -19.0, minY: -10.5, maxY: -1.5, minZ: -157.0, maxZ: -150.8,
        push: new T.Vector3(0, 0, 0),
        minVel: new T.Vector3(0, 16.5, 11.5),
        once: false,
        ringPos: [-23.2, -5.5, -153.8],
        ringRadius: 2.5,
        ringColor: 0xdfff77,
        accentColor: 0x46f5ff,
      });
    } else if (id === "bhop_crash_egypt") {
      // Raw Source trigger_push pads had 0.08m height and push.y * 1.8 <= gravity (giving 0 lift),
      // and pool pads 1..4 sat 2.13m above non-solid water bottoms. Convert all 9 pads to working
      // bounce pads touching the pool floors and launch across gaps 7 & 8 cleanly.
      const padSpecs = [
        { minY: -7.5, maxY: -5.2, minVel: [0, 11.0, 0], ringY: -7.2, lookDir: [0, 1, 0], upArrows: true },
        { minY: -1.95, maxY: 1.5, minVel: [0, 9.8, 0], ringY: -1.72, lookDir: [0, 1, 0], upArrows: true },
        { minY: -0.1, maxY: 3.3, minVel: [0, 9.8, 0], ringY: 0.12, lookDir: [0, 1, 0], upArrows: true },
        { minY: 1.72, maxY: 5.1, minVel: [0, 9.8, 0], ringY: 1.94, lookDir: [0, 1, 0], upArrows: true },
        { minY: 3.55, maxY: 6.9, minVel: [0, 9.8, 0], ringY: 3.78, lookDir: [0, 1, 0], upArrows: true },
        { minY: 4.78, maxY: 6.6, minVel: [0, 11.8, 0], ringY: 4.98, lookDir: [0, 1, 0], upArrows: true },
        { minY: 8.43, maxY: 10.3, minVel: [0, 11.6, 0], ringY: 8.64, lookDir: [0, 1, 0], upArrows: true },
        { padXZ: 0.9, minY: -4.8, maxY: 0.5, minVel: [0, 11.2, 10.5], ringY: -2.1, lookDir: [0, 0.72, 0.69], upArrows: false },
        { padXZ: 0.9, minY: -7.5, maxY: -4.4, minVel: [-11.5, 9.8, 0], ringY: -6.2, lookDir: [-0.76, 0.65, 0], upArrows: false },
      ];
      for (let pi = 0; pi < w.csPushes.length && pi < padSpecs.length; pi++) {
        const p = w.csPushes[pi];
        const sp = padSpecs[pi];
        const padXZ = sp.padXZ ?? 0.55;
        p.minX -= padXZ;
        p.maxX += padXZ;
        p.minZ -= padXZ;
        p.maxZ += padXZ;
        p.minY = sp.minY;
        p.maxY = sp.maxY;
        p.push.set(0, 0, 0);
        p.minVel = new T.Vector3(sp.minVel[0], sp.minVel[1], sp.minVel[2]);
        p.once = false;
        p.ringPos = [(p.minX + p.maxX) * 0.5, sp.ringY, (p.minZ + p.maxZ) * 0.5];
        p.ringRadius = sp.padXZ ? 1.5 : 1.05;
        p.ringColor = 0xffcc44;
        p.accentColor = 0x3bf5ff;
        p.lookDir = sp.lookDir;
        p.upArrows = sp.upArrows;
        renderBoostPortal(p);
      }
    }

    w.rerollCourseRandoms = (forceIdx = -1) => {
      for (const grp of w.csRandomGroups) {
        if (!grp.length) continue;
        const pick = forceIdx >= 0 ? forceIdx % grp.length : Math.floor(Math.random() * grp.length);
        for (let i = 0; i < grp.length; i++) {
          const active = i === pick;
          grp[i].push.enabled = active;
          grp[i].portal.visible = active;
          if (grp[i].blockers) {
            for (const blk of grp[i].blockers) {
              blk.box.enabled = active;
              blk.mesh.visible = active;
            }
          }
        }
      }
    };
    w.rerollCourseRandoms();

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
