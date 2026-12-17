import * as T from '../../../vendor/three.module.js';
import { OBJLoader } from '../../../vendor/OBJLoader.js';
import { parseCs2Parts } from './ScCsgoPartParser.js';
import { parseCs2Skin } from '../knives/scscgoknives/ScCsgoSkinParser.js';
import { parseCs2Animation } from '../knives/scscgoknives/ScCsgoAnimationParser.js';
import {
  ScCsgoRig,
  ScCsgoSkinRunner,
  rowMatMul,
  PLACEMENT_VIEWMODEL,
  PLACEMENT_GARAGE,
} from '../knives/scscgoknives/ScCsgoRig.js';
import {
  loadCs2Skin,
  getStudioEnvMap,
  createWorldEnvMap,
  getPbrMaterial,
  createWorldPbrMaterial,
} from '../knives/scscgoknives/ScCsgoKnifeLoader.js';
import { getGunConfig, getGunFinish, SC_UTILITY_CATALOG } from './ScCsgoGunCatalog.js';

const GUN_BASE = 'assets/guns/scscgoknives';
const ROOT_FALLBACK_BONES = ['weapon_offset', 'weapon', 'weapon_hand_r', 'wpn'];
const textureLoader = new T.TextureLoader();

const partsCache = new Map();
const gunAnimCache = new Map();
const gunTexCache = new Map();

function loadGunTexture(prefix, suffix = '', srgb = false) {
  const url = `${GUN_BASE}/Textures/${prefix}${suffix}.png`;
  if (gunTexCache.has(url)) return gunTexCache.get(url);
  const tex = textureLoader.load(url);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  gunTexCache.set(url, tex);
  return tex;
}

function buildGunMaterial(prefix, tintHex, isGarage, envMap) {
  const map = loadGunTexture(prefix, '', true);
  const normalMap = loadGunTexture(prefix, '_normal', false);
  const ormMap = loadGunTexture(prefix, '_orm', false);

  const mat = new T.MeshStandardMaterial({
    color: new T.Color(tintHex ?? 0xffffff),
    map,
    normalMap,
    normalScale: new T.Vector2(1.12, 1.12),
    aoMap: ormMap,
    aoMapIntensity: isGarage ? 0.85 : 0.96,
    roughnessMap: ormMap,
    metalnessMap: ormMap,
    roughness: isGarage ? 0.72 : 0.62,
    metalness: isGarage ? 0.82 : 0.64,
    envMap: isGarage ? getStudioEnvMap() : envMap,
    envMapIntensity: isGarage ? 1.3 : 0.75,
  });
  mat.userData.partKind = 'knife';
  mat.userData.baseTint = new T.Color(tintHex ?? 0xffffff);
  return mat;
}

function buildScopeLensMaterial(isGarage, envMap) {
  const map = loadGunTexture('cs2_scope_lens', '', true);
  const normalMap = loadGunTexture('cs2_scope_lens', '_normal', false);
  const ormMap = loadGunTexture('cs2_scope_lens', '_orm', false);
  const mat = new T.MeshStandardMaterial({
    map,
    normalMap,
    aoMap: ormMap,
    roughnessMap: ormMap,
    metalnessMap: ormMap,
    roughness: 0.15,
    metalness: 0.9,
    transparent: true,
    opacity: 0.78,
    envMap: isGarage ? getStudioEnvMap() : envMap,
    envMapIntensity: 1.4,
  });
  mat.userData.partKind = 'knife';
  mat.userData.baseTint = new T.Color(0xffffff);
  return mat;
}

const animRawCache = new Map();
const utilitySkinCache = new Map();
const objLoader = new OBJLoader();

function loadAnimJson(cs2Asset) {
  if (animRawCache.has(cs2Asset)) return animRawCache.get(cs2Asset);
  const p = fetch(`${GUN_BASE}/AnimationData/${cs2Asset}.cs2.animation.json`).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status} loading ${cs2Asset}.cs2.animation.json`);
    return r.json();
  });
  animRawCache.set(cs2Asset, p);
  return p;
}

async function loadNativeObjParts(cs2Asset) {
  const animJson = await loadAnimJson(cs2Asset);
  const bindings = animJson.Bindings || [];
  const objTexts = await Promise.all(
    bindings.map((b) =>
      fetch(`${GUN_BASE}/Models/${cs2Asset}_cs2_${b.Name}.obj`).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} loading ${cs2Asset}_cs2_${b.Name}.obj`);
        return r.text();
      }),
    ),
  );

  const jointIndexMap = new Map();
  const joints = [];
  const inverseBinds = [];
  const posList = [];
  const normList = [];
  const uvList = [];
  const parts = [];
  let vertOffset = 0;

  for (let i = 0; i < bindings.length; i++) {
    const b = bindings[i];
    let jIdx = jointIndexMap.get(b.Bone);
    if (jIdx === undefined) {
      jIdx = joints.length;
      jointIndexMap.set(b.Bone, jIdx);
      joints.push(b.Bone);
      inverseBinds.push(new Float32Array(b.RightMatrix));
    }
    const grp = objLoader.parse(objTexts[i]);
    grp.traverse((child) => {
      if (!child.isMesh || !child.geometry?.attributes?.position) return;
      const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
      if (!g.attributes.normal) g.computeVertexNormals();
      const pAttr = g.attributes.position;
      const nAttr = g.attributes.normal;
      const uAttr = g.attributes.uv;
      const count = pAttr.count;
      const indices = new Uint32Array(count);
      for (let k = 0; k < count; k++) {
        posList.push(pAttr.getX(k), pAttr.getY(k), pAttr.getZ(k));
        normList.push(nAttr.getX(k), nAttr.getY(k), nAttr.getZ(k));
        uvList.push(uAttr ? uAttr.getX(k) : 0, uAttr ? uAttr.getY(k) : 0);
        indices[k] = vertOffset + k;
      }
      vertOffset += count;
      parts.push({
        name: b.Name,
        joint: jIdx,
        boneName: b.Bone,
        material: b.Material || 'weapon',
        indices,
      });
    });
  }

  return {
    joints,
    inverseBinds,
    positions: new Float32Array(posList),
    normals: new Float32Array(normList),
    uvs: new Float32Array(uvList),
    parts,
    blended: null,
  };
}

export function loadGunParts(cs2Asset, useNativeObj = false) {
  const key = `${cs2Asset}:${useNativeObj ? 'obj' : 'parts'}`;
  if (partsCache.has(key)) return partsCache.get(key);
  const p = useNativeObj
    ? loadNativeObjParts(cs2Asset)
    : fetch(`${GUN_BASE}/AnimationData/${cs2Asset}.cs2.parts`)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status} loading ${cs2Asset}.cs2.parts`);
          return r.arrayBuffer();
        })
        .then((b) => parseCs2Parts(b));
  partsCache.set(key, p);
  return p;
}

export function loadGunAnimation(cs2Asset) {
  if (gunAnimCache.has(cs2Asset)) return gunAnimCache.get(cs2Asset);
  const p = loadAnimJson(cs2Asset).then((j) => parseCs2Animation(j));
  gunAnimCache.set(cs2Asset, p);
  return p;
}

function loadUtilitySkin(skinFile) {
  if (utilitySkinCache.has(skinFile)) return utilitySkinCache.get(skinFile);
  const p = fetch(`${GUN_BASE}/AnimationData/${skinFile}`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading ${skinFile}`);
      return r.arrayBuffer();
    })
    .then((b) => parseCs2Skin(b));
  utilitySkinCache.set(skinFile, p);
  return p;
}

export function preloadGunAudio(weaponId, audioEngine) {
  if (!audioEngine?.preloadSamples) return;
  const cfg = getGunConfig(weaponId);
  const urls = [
    ...cfg.sounds.fire,
    cfg.sounds.boltBack,
    cfg.sounds.boltFwd,
    cfg.sounds.clipOut,
    cfg.sounds.clipIn,
    cfg.sounds.draw,
    cfg.sounds.zoomIn,
    cfg.sounds.zoomOut,
  ].filter(Boolean);
  audioEngine.preloadSamples(urls);
}

function pickClip(animData, candidates) {
  for (const c of candidates) {
    const byAlias = animData.clipsByAlias.get(c);
    if (byAlias?.length) return byAlias[0];
    if (animData.clips.has(c)) return c;
  }
  for (const [name, clip] of animData.clips.entries()) {
    const low = (clip.alias || name).toLowerCase();
    if (candidates.some((k) => low.startsWith(k.toLowerCase()))) return name;
  }
  for (const [name, clip] of animData.clips.entries()) {
    const low = (clip.alias || name).toLowerCase();
    if (candidates.some((k) => low.includes(k.toLowerCase()))) return name;
  }
  return animData.defaultIdleClip;
}

const _tmpMat = new Float32Array(16);

export function createScCsgoGunViewModel(
  weaponId,
  skinId = 'default',
  { includeArms = true, placement = 'viewmodel' } = {}
) {
  const cfg = getGunConfig(weaponId);
  const finish = getGunFinish(weaponId, skinId);
  const isGarage = placement === 'garage';
  const placementMat = isGarage ? PLACEMENT_GARAGE : PLACEMENT_VIEWMODEL;
  const worldEnvMap = isGarage ? null : createWorldEnvMap();

  const root = new T.Group();
  root.name = `sc_gun_${weaponId}_${cfg.cs2Asset}`;

  const state = {
    weaponId,
    cs2Asset: cfg.cs2Asset,
    skinId,
    root,
    rig: null,
    animData: null,
    partsData: null,
    clips: { draw: null, idle: null, shoot: null, reload: null, inspect: null },
    jointMatrices: [],
    partMeshes: [],
    bodyMaterials: [],
    armsTarget: null,
    blendedTarget: null,
    geometries: [],
    ownedMaterials: [],
    worldEnvMap,
    idleTime: 0,
    ready: false,
    disposed: false,
  };

  state.computeJointMatrices = () => {
    const { partsData, rig, jointMatrices } = state;
    if (!partsData || !rig) return;

    let fallbackMat = null;
    for (const rootName of ROOT_FALLBACK_BONES) {
      const abs = rig.poseByName.get(rootName);
      if (abs) {
        const idx = partsData.joints.indexOf(rootName);
        fallbackMat = new Float32Array(16);
        if (idx >= 0) {
          rowMatMul(partsData.inverseBinds[idx], abs, _tmpMat);
          rowMatMul(_tmpMat, placementMat, fallbackMat);
        } else {
          rowMatMul(abs, placementMat, fallbackMat);
        }
        break;
      }
    }

    for (let i = 0; i < partsData.joints.length; i++) {
      const name = partsData.joints[i];
      const abs = rig.poseByName.get(name);
      const out = jointMatrices[i];
      if (abs) {
        rowMatMul(partsData.inverseBinds[i], abs, _tmpMat);
        rowMatMul(_tmpMat, placementMat, out);
      } else if (fallbackMat) {
        out.set(fallbackMat);
      } else {
        out.fill(0);
      }
    }
  };

  state.applyPoseToMeshes = () => {
    if (!state.rig || state.disposed) return;
    state.computeJointMatrices();

    for (const pm of state.partMeshes) {
      const jm = state.jointMatrices[pm.joint];
      if (jm && jm[15] !== 0) {
        pm.mesh.visible = true;
        pm.mesh.matrix.fromArray(jm);
        pm.mesh.matrixWorldNeedsUpdate = true;
      } else {
        pm.mesh.visible = false;
      }
    }

    if (state.blendedTarget) {
      const bt = state.blendedTarget;
      const { vertexCount, positions, normals, skinIndices, skinWeights } = bt.data;
      const jMats = state.jointMatrices;
      for (let v = 0; v < vertexCount; v++) {
        const p3 = v * 3, b4 = v * 4;
        const px = positions[p3], py = positions[p3 + 1], pz = positions[p3 + 2];
        const nx = normals[p3], ny = normals[p3 + 1], nz = normals[p3 + 2];
        let spx = 0, spy = 0, spz = 0, snx = 0, sny = 0, snz = 0;
        for (let k = 0; k < 4; k++) {
          const w = skinWeights[b4 + k];
          if (w <= 0) continue;
          const m = jMats[skinIndices[b4 + k]];
          if (!m || m[15] === 0) continue;
          spx += w * (px * m[0] + py * m[4] + pz * m[8] + m[12]);
          spy += w * (px * m[1] + py * m[5] + pz * m[9] + m[13]);
          spz += w * (px * m[2] + py * m[6] + pz * m[10] + m[14]);
          snx += w * (nx * m[0] + ny * m[4] + nz * m[8]);
          sny += w * (nx * m[1] + ny * m[5] + nz * m[9]);
          snz += w * (nx * m[2] + ny * m[6] + nz * m[10]);
        }
        bt.posArr[p3] = spx; bt.posArr[p3 + 1] = spy; bt.posArr[p3 + 2] = spz;
        const len = Math.hypot(snx, sny, snz) || 1;
        bt.normArr[p3] = snx / len; bt.normArr[p3 + 1] = sny / len; bt.normArr[p3 + 2] = snz / len;
      }
      bt.posAttr.needsUpdate = true;
      bt.normAttr.needsUpdate = true;
    }

    if (state.armsTarget) {
      const at = state.armsTarget;
      at.runner.skinInto(state.rig, placementMat, at.posArr, at.normArr);
      at.posAttr.needsUpdate = true;
      at.normAttr.needsUpdate = true;
    }
  };

  state.promise = Promise.all([
    includeArms ? loadCs2Skin('cs2_arms.skin') : Promise.resolve(null),
    loadGunParts(cfg.cs2Asset, !!cfg.useNativeObj),
    loadGunAnimation(cfg.cs2Asset),
  ]).then(([armsSkin, partsData, animData]) => {
    if (state.disposed) return state;

    state.partsData = partsData;
    state.animData = animData;
    state.rig = new ScCsgoRig(animData);
    state.jointMatrices = Array.from({ length: partsData.joints.length }, () => new Float32Array(16));

    state.clips.draw = pickClip(animData, ['deploy', `draw_${cfg.cs2Asset}`, 'draw_silenced', 'draw']);
    state.clips.idle = pickClip(animData, ['idle', `idle_${cfg.cs2Asset}`]);
    state.clips.shoot = pickClip(animData, ['shoot1', `shoot1_${cfg.cs2Asset}`, 'shoot']);
    state.clips.reload = pickClip(animData, ['reload', `reload_${cfg.cs2Asset}`]);
    state.clips.inspect = pickClip(animData, ['inspect', `lookat01_${cfg.cs2Asset}`, 'lookat01', 'lookat']);

    if (includeArms && armsSkin) {
      const aGeo = new T.BufferGeometry();
      const posArr = new Float32Array(armsSkin.vertexCount * 3);
      const normArr = new Float32Array(armsSkin.vertexCount * 3);
      const posAttr = new T.BufferAttribute(posArr, 3);
      const normAttr = new T.BufferAttribute(normArr, 3);
      posAttr.setUsage(T.DynamicDrawUsage);
      normAttr.setUsage(T.DynamicDrawUsage);
      aGeo.setAttribute('position', posAttr);
      aGeo.setAttribute('normal', normAttr);
      aGeo.setAttribute('uv', new T.BufferAttribute(armsSkin.uvs, 2));
      aGeo.setAttribute('uv1', new T.BufferAttribute(armsSkin.uvs, 2));

      const totalIdx = armsSkin.primitives.reduce((s, p) => s + p.indices.length, 0);
      const merged = new Uint32Array(totalIdx);
      let off = 0;
      const armMats = armsSkin.primitives.map((p, idx) => {
        merged.set(p.indices, off);
        if (armsSkin.primitives.length > 1) aGeo.addGroup(off, p.indices.length, idx);
        off += p.indices.length;
        const isGlove = String(p.material || '').toLowerCase().includes('glove');
        if (isGarage) return getPbrMaterial(isGlove ? 'cs2_glove' : 'cs2_arm');
        const m = createWorldPbrMaterial(isGlove ? 'cs2_glove' : 'cs2_arm', worldEnvMap, {
          roughness: isGlove ? 0.86 : 0.88,
          metalness: isGlove ? 0.10 : 0.02,
          envMapIntensity: isGlove ? 0.22 : 0.08,
          aoMapIntensity: 1.0,
          normalStrength: isGlove ? 1.25 : 1.15,
        });
        m.userData.partKind = isGlove ? 'glove' : 'arm';
        state.ownedMaterials.push(m);
        return m;
      });
      aGeo.setIndex(new T.BufferAttribute(merged, 1));
      const armsMesh = new T.Mesh(aGeo, armMats.length === 1 ? armMats[0] : armMats);
      armsMesh.name = 'cs2_gun_arms';
      armsMesh.frustumCulled = false;
      armsMesh.receiveShadow = !isGarage;
      root.add(armsMesh);
      state.geometries.push(aGeo);
      state.armsTarget = { runner: new ScCsgoSkinRunner(armsSkin), posArr, normArr, posAttr, normAttr };
    }

    // Shared static vertex attributes across all rigid parts of the rifle
    const sharedPos = new T.BufferAttribute(partsData.positions, 3);
    const sharedNorm = new T.BufferAttribute(partsData.normals, 3);
    const sharedUv = new T.BufferAttribute(partsData.uvs, 2);

    const bodyMat = buildGunMaterial(finish.prefix, 0xffffff, isGarage, worldEnvMap);
    state.bodyMaterials.push(bodyMat);
    state.ownedMaterials.push(bodyMat);

    let lensMat = null;

    for (let i = 0; i < partsData.parts.length; i++) {
      const part = partsData.parts[i];
      const pGeo = new T.BufferGeometry();
      pGeo.setAttribute('position', sharedPos);
      pGeo.setAttribute('normal', sharedNorm);
      pGeo.setAttribute('uv', sharedUv);
      pGeo.setAttribute('uv1', sharedUv);
      pGeo.setIndex(new T.BufferAttribute(part.indices, 1));

      const isLens = String(part.material || '').includes('scope_lens');
      if (isLens && !lensMat) {
        lensMat = buildScopeLensMaterial(isGarage, worldEnvMap);
        state.ownedMaterials.push(lensMat);
      }
      const pMesh = new T.Mesh(pGeo, isLens ? lensMat : bodyMat);
      pMesh.name = `cs2_part_${partsData.joints[part.joint]}_${i}`;
      pMesh.matrixAutoUpdate = false;
      pMesh.frustumCulled = false;
      pMesh.receiveShadow = !isGarage;
      if (isLens) pMesh.renderOrder = 2;
      root.add(pMesh);
      state.geometries.push(pGeo);
      state.partMeshes.push({ joint: part.joint, mesh: pMesh, isLens });
    }

    if (partsData.blended && partsData.blended.primitives.length > 0) {
      const bd = partsData.blended;
      const bGeo = new T.BufferGeometry();
      const posArr = new Float32Array(bd.vertexCount * 3);
      const normArr = new Float32Array(bd.vertexCount * 3);
      const posAttr = new T.BufferAttribute(posArr, 3);
      const normAttr = new T.BufferAttribute(normArr, 3);
      posAttr.setUsage(T.DynamicDrawUsage);
      normAttr.setUsage(T.DynamicDrawUsage);
      bGeo.setAttribute('position', posAttr);
      bGeo.setAttribute('normal', normAttr);
      bGeo.setAttribute('uv', new T.BufferAttribute(bd.uvs, 2));
      bGeo.setAttribute('uv1', new T.BufferAttribute(bd.uvs, 2));
      const totalIdx = bd.primitives.reduce((s, p) => s + p.indices.length, 0);
      const merged = new Uint32Array(totalIdx);
      let off = 0;
      for (const p of bd.primitives) {
        merged.set(p.indices, off);
        off += p.indices.length;
      }
      bGeo.setIndex(new T.BufferAttribute(merged, 1));
      const bMesh = new T.Mesh(bGeo, bodyMat);
      bMesh.frustumCulled = false;
      bMesh.receiveShadow = !isGarage;
      root.add(bMesh);
      state.geometries.push(bGeo);
      state.blendedTarget = { data: bd, posArr, normArr, posAttr, normAttr };
    }

    state.rig.sampleClip(state.clips.idle, 0);
    state.applyPoseToMeshes();
    state.ready = true;
    return state;
  });

  state.setFinish = (nextSkinId) => {
    state.skinId = nextSkinId;
    const f = getGunFinish(weaponId, nextSkinId);
    for (const mat of state.bodyMaterials) {
      mat.map = loadGunTexture(f.prefix, '', true);
      mat.normalMap = loadGunTexture(f.prefix, '_normal', false);
      const orm = loadGunTexture(f.prefix, '_orm', false);
      mat.aoMap = orm;
      mat.roughnessMap = orm;
      mat.metalnessMap = orm;
      mat.userData.baseTint.set(0xffffff);
      if (isGarage) mat.color.set(0xffffff);
      mat.needsUpdate = true;
    }
  };

  state.getDuration = (actionKey) => {
    const clipName = state.clips[actionKey];
    return state.animData?.clips.get(clipName)?.duration ?? 1.0;
  };

  state.updateAction = (actionKey, phase, dt = 0, reducedMotion = false) => {
    if (!state.ready || state.disposed) return;
    if (reducedMotion || !actionKey || actionKey === 'idle') {
      const dur = state.getDuration('idle');
      state.idleTime = reducedMotion ? 0 : (state.idleTime + dt) % Math.max(0.001, dur);
      state.rig.sampleClip(state.clips.idle, state.idleTime);
    } else {
      const clipName = state.clips[actionKey] || state.clips.idle;
      const dur = state.animData.clips.get(clipName)?.duration ?? 1.0;
      const t = Math.max(0, Math.min(1, phase)) * dur;
      state.rig.sampleClip(clipName, t);
    }
    state.applyPoseToMeshes();
  };

  state.sampleIdle = (dt = 0) => state.updateAction('idle', 0, dt, false);

  state.getGunBounds = () => {
    const box = new T.Box3();
    if (!state.partsData || !state.jointMatrices.length) return box;
    const pos = state.partsData.positions;
    const v = new T.Vector3();
    for (const part of state.partsData.parts) {
      const m = state.jointMatrices[part.joint];
      if (!m || m[15] === 0) continue;
      const idx = part.indices;
      // Sample every 3rd index for ultra-fast accurate bounds
      for (let i = 0; i < idx.length; i += 3) {
        const p3 = idx[i] * 3;
        const px = pos[p3], py = pos[p3 + 1], pz = pos[p3 + 2];
        v.set(
          px * m[0] + py * m[4] + pz * m[8] + m[12],
          px * m[1] + py * m[5] + pz * m[9] + m[13],
          px * m[2] + py * m[6] + pz * m[10] + m[14]
        );
        box.expandByPoint(v);
      }
    }
    return box;
  };

  state.dispose = () => {
    if (state.disposed) return;
    state.disposed = true;
    for (const geo of state.geometries) geo.dispose();
    for (const mat of state.ownedMaterials) mat.dispose();
    state.worldEnvMap?.dispose();
    state.geometries.length = 0;
    state.ownedMaterials.length = 0;
    state.partMeshes.length = 0;
  };

  return state;
}

function loadAbsolutePbrMaterial(prefixNoExt, isGarage, envMap) {
  const mk = (suf, srgb) => {
    const url = `${prefixNoExt}${suf}.png`;
    if (gunTexCache.has(url)) return gunTexCache.get(url);
    const t = textureLoader.load(url);
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.flipY = false;
    t.anisotropy = 4;
    gunTexCache.set(url, t);
    return t;
  };
  const map = mk('', true);
  const normalMap = mk('_normal', false);
  const orm = mk('_orm', false);
  const mat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map,
    normalMap,
    aoMap: orm,
    roughnessMap: orm,
    metalnessMap: orm,
    roughness: 0.72,
    metalness: 0.45,
    envMap: isGarage ? getStudioEnvMap() : envMap,
    envMapIntensity: isGarage ? 1.15 : 0.65,
  });
  mat.userData.partKind = 'knife';
  mat.userData.baseTint = new T.Color(0xffffff);
  return mat;
}

/**
 * Creates a first-person ScCsgoKnives viewmodel for C4 or utility grenades (`.cs2.skin`).
 */
export function createScCsgoUtilityViewModel(
  itemId,
  { includeArms = true, placement = 'viewmodel' } = {}
) {
  const cfg = SC_UTILITY_CATALOG[itemId] || SC_UTILITY_CATALOG.hegrenade;
  const isGarage = placement === 'garage';
  const placementMat = isGarage ? PLACEMENT_GARAGE : PLACEMENT_VIEWMODEL;
  const worldEnvMap = isGarage ? null : createWorldEnvMap();

  const root = new T.Group();
  root.name = `sc_util_${cfg.id}`;

  const state = {
    weaponId: cfg.id,
    root,
    rig: null,
    animData: null,
    clips: { draw: null, idle: null, shoot: null, reload: null, inspect: null },
    targets: [],
    geometries: [],
    ownedMaterials: [],
    worldEnvMap,
    idleTime: 0,
    ready: false,
    disposed: false,
  };

  state.applyPose = () => {
    if (!state.rig || state.disposed) return;
    for (const tgt of state.targets) {
      tgt.runner.skinInto(state.rig, placementMat, tgt.posArr, tgt.normArr);
      tgt.posAttr.needsUpdate = true;
      tgt.normAttr.needsUpdate = true;
    }
  };

  const animAsset = cfg.animFile.replace('.cs2.animation.json', '');
  state.promise = Promise.all([
    includeArms ? loadCs2Skin('cs2_arms.skin') : Promise.resolve(null),
    loadUtilitySkin(cfg.skinFile),
    loadGunAnimation(animAsset),
  ]).then(([armsSkin, itemSkin, animData]) => {
    if (state.disposed) return state;
    state.animData = animData;
    state.rig = new ScCsgoRig(animData);

    state.clips.draw = pickClip(animData, ['draw']);
    state.clips.idle = pickClip(animData, ['idle']);
    state.clips.shoot = pickClip(animData, ['plant_c4', 'throw_overhand', 'throw']);
    state.clips.reload = pickClip(animData, ['pullpin', 'plant_c4', 'throwcharge']);
    state.clips.inspect = pickClip(animData, ['lookat01', 'lookat']);

    const addSkinned = (skinData, resolveMat) => {
      if (!skinData) return;
      const geo = new T.BufferGeometry();
      const posArr = new Float32Array(skinData.vertexCount * 3);
      const normArr = new Float32Array(skinData.vertexCount * 3);
      const posAttr = new T.BufferAttribute(posArr, 3);
      const normAttr = new T.BufferAttribute(normArr, 3);
      posAttr.setUsage(T.DynamicDrawUsage);
      normAttr.setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position', posAttr);
      geo.setAttribute('normal', normAttr);
      geo.setAttribute('uv', new T.BufferAttribute(skinData.uvs, 2));
      geo.setAttribute('uv1', new T.BufferAttribute(skinData.uvs, 2));

      const totalIdx = skinData.primitives.reduce((s, p) => s + p.indices.length, 0);
      const merged = new Uint32Array(totalIdx);
      let off = 0;
      const mats = skinData.primitives.map((p, idx) => {
        merged.set(p.indices, off);
        if (skinData.primitives.length > 1) geo.addGroup(off, p.indices.length, idx);
        off += p.indices.length;
        return resolveMat(p.material);
      });
      geo.setIndex(new T.BufferAttribute(merged, 1));
      const mesh = new T.Mesh(geo, mats.length === 1 ? mats[0] : mats);
      mesh.frustumCulled = false;
      mesh.receiveShadow = !isGarage;
      root.add(mesh);
      state.geometries.push(geo);
      state.targets.push({ runner: new ScCsgoSkinRunner(skinData), posArr, normArr, posAttr, normAttr });
    };

    addSkinned(armsSkin, (matName) => {
      const isGlove = String(matName || '').toLowerCase().includes('glove');
      if (isGarage) return getPbrMaterial(isGlove ? 'cs2_glove' : 'cs2_arm');
      const m = createWorldPbrMaterial(isGlove ? 'cs2_glove' : 'cs2_arm', worldEnvMap, {
        roughness: isGlove ? 0.86 : 0.88,
        metalness: isGlove ? 0.1 : 0.02,
        envMapIntensity: isGlove ? 0.22 : 0.08,
      });
      m.userData.partKind = isGlove ? 'glove' : 'arm';
      state.ownedMaterials.push(m);
      return m;
    });

    addSkinned(itemSkin, (matName) => {
      const prefix = cfg.materials[matName] || Object.values(cfg.materials)[0];
      const m = loadAbsolutePbrMaterial(prefix, isGarage, worldEnvMap);
      state.ownedMaterials.push(m);
      return m;
    });

    state.rig.sampleClip(state.clips.idle, 0);
    state.applyPose();
    state.ready = true;
    return state;
  });

  state.getDuration = (actionKey) => {
    const clipName = state.clips[actionKey];
    return state.animData?.clips.get(clipName)?.duration ?? 0.9;
  };

  state.updateAction = (actionKey, phase, dt = 0, reducedMotion = false) => {
    if (!state.ready || state.disposed) return;
    if (reducedMotion || !actionKey || actionKey === 'idle') {
      const dur = state.getDuration('idle');
      state.idleTime = reducedMotion ? 0 : (state.idleTime + dt) % Math.max(0.001, dur);
      state.rig.sampleClip(state.clips.idle, state.idleTime);
    } else {
      const clipName = state.clips[actionKey] || state.clips.idle;
      const dur = state.animData.clips.get(clipName)?.duration ?? 0.9;
      state.rig.sampleClip(clipName, Math.max(0, Math.min(1, phase)) * dur);
    }
    state.applyPose();
  };

  state.sampleIdle = (dt = 0) => state.updateAction('idle', 0, dt, false);

  state.dispose = () => {
    if (state.disposed) return;
    state.disposed = true;
    for (const geo of state.geometries) geo.dispose();
    for (const mat of state.ownedMaterials) mat.dispose();
    state.worldEnvMap?.dispose();
    state.geometries.length = 0;
    state.ownedMaterials.length = 0;
  };

  return state;
}
