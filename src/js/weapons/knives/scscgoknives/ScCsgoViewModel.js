import * as T from '../../../../vendor/three.module.js';
import {
  loadKnifeBundle,
  getPbrMaterial,
  getTextureTriple,
  createWorldPbrMaterial,
  createWorldEnvMap,
} from './ScCsgoKnifeLoader.js';
import { getKnifeFinish } from './ScCsgoCatalog.js';
import {
  ScCsgoRig,
  ScCsgoSkinRunner,
  PLACEMENT_VIEWMODEL,
  PLACEMENT_GARAGE,
} from './ScCsgoRig.js';
import { ScCsgoAnimationController } from './ScCsgoAnimationController.js';

function buildDynamicMeshGeometry(skinData) {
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

  const totalIndices = skinData.primitives.reduce((sum, p) => sum + p.indices.length, 0);
  const merged = new Uint32Array(totalIndices);
  let offset = 0;
  for (let i = 0; i < skinData.primitives.length; i++) {
    const prim = skinData.primitives[i];
    merged.set(prim.indices, offset);
    if (skinData.primitives.length > 1) {
      geo.addGroup(offset, prim.indices.length, i);
    }
    offset += prim.indices.length;
  }
  geo.setIndex(new T.BufferAttribute(merged, 1));
  return { geo, posArr, normArr, posAttr, normAttr };
}

function resolveArmMaterial(materialName, isGarage, worldEnvMap, ownedMaterials) {
  const lower = String(materialName || '').toLowerCase();
  const isGlove = lower.includes('glove');

  if (isGarage) {
    return isGlove
      ? getPbrMaterial('cs2_glove', {
          roughness: 0.90,
          metalness: 0.18,
          envMapIntensity: 0.70,
          aoMapIntensity: 0.85,
        })
      : getPbrMaterial('cs2_arm', {
          roughness: 0.88,
          metalness: 0.05,
          envMapIntensity: 0.45,
          aoMapIntensity: 0.85,
        });
  }

  const mat = isGlove
    ? createWorldPbrMaterial('cs2_glove', worldEnvMap, {
        roughness: 0.86,
        metalness: 0.10,
        envMapIntensity: 0.22,
        aoMapIntensity: 1.0,
        normalStrength: 1.25,
      })
    : createWorldPbrMaterial('cs2_arm', worldEnvMap, {
        roughness: 0.88,
        metalness: 0.02,
        envMapIntensity: 0.08,
        aoMapIntensity: 1.0,
        normalStrength: 1.15,
      });

  mat.userData.partKind = isGlove ? 'glove' : 'arm';
  ownedMaterials.push(mat);
  return mat;
}

/**
 * Creates a first-person or Garage preview ScCsgoKnives viewmodel using exact CPU skinning.
 */
export function createScCsgoViewModel(
  knifeId,
  { includeArms = true, placement = 'viewmodel', finishId = 'default' } = {}
) {
  const root = new T.Group();
  root.name = `sc_knife_${knifeId}`;
  const isGarage = placement === 'garage';
  const placementMat = isGarage ? PLACEMENT_GARAGE : PLACEMENT_VIEWMODEL;
  const worldEnvMap = isGarage ? null : createWorldEnvMap();

  const state = {
    knifeId,
    finishId,
    root,
    rig: null,
    controller: null,
    skinTargets: [],
    knifeTarget: null,
    knifeMesh: null,
    knifeMaterial: null,
    geometries: [],
    ownedMaterials: [],
    worldEnvMap,
    disposed: false,
    ready: false,
  };

  state.applySkinning = () => {
    if (!state.rig || state.disposed) return;
    for (const target of state.skinTargets) {
      target.runner.skinInto(state.rig, placementMat, target.posArr, target.normArr);
      target.posAttr.needsUpdate = true;
      target.normAttr.needsUpdate = true;
    }
  };

  state.promise = loadKnifeBundle(knifeId, { includeArms }).then(({ armsSkin, knifeSkin, animData }) => {
    if (state.disposed) return state;

    const rig = new ScCsgoRig(animData);
    state.rig = rig;
    state.controller = new ScCsgoAnimationController(animData, knifeId);

    if (includeArms && armsSkin) {
      const built = buildDynamicMeshGeometry(armsSkin);
      const armsMats = armsSkin.primitives.map((p) =>
        resolveArmMaterial(p.material, isGarage, worldEnvMap, state.ownedMaterials)
      );
      const armsMesh = new T.Mesh(built.geo, armsMats.length === 1 ? armsMats[0] : armsMats);
      armsMesh.name = 'cs2_arms';
      armsMesh.frustumCulled = false;
      armsMesh.castShadow = false;
      armsMesh.receiveShadow = !isGarage;
      root.add(armsMesh);
      state.geometries.push(built.geo);
      state.skinTargets.push({
        runner: new ScCsgoSkinRunner(armsSkin),
        ...built,
      });
    }

    const knifeBuilt = buildDynamicMeshGeometry(knifeSkin);
    const finish = getKnifeFinish(knifeId, state.finishId);
    let knifeMat;
    if (isGarage) {
      knifeMat = getPbrMaterial(finish.prefix, {
        roughness: 0.76,
        metalness: 0.90,
        envMapIntensity: 1.40,
        aoMapIntensity: 0.85,
      });
    } else {
      knifeMat = createWorldPbrMaterial(finish.prefix, worldEnvMap, {
        roughness: 0.48,
        metalness: 0.66,
        envMapIntensity: 0.85,
        aoMapIntensity: 0.95,
        normalStrength: 1.18,
      });
      knifeMat.userData.partKind = 'knife';
      state.ownedMaterials.push(knifeMat);
    }

    const knifeMesh = new T.Mesh(knifeBuilt.geo, knifeMat);
    knifeMesh.name = `cs2_knife_${knifeId}`;
    knifeMesh.frustumCulled = false;
    knifeMesh.castShadow = false;
    knifeMesh.receiveShadow = !isGarage;
    root.add(knifeMesh);
    state.knifeMesh = knifeMesh;
    state.knifeMaterial = knifeMat;
    state.geometries.push(knifeBuilt.geo);
    const knifeTarget = {
      runner: new ScCsgoSkinRunner(knifeSkin),
      ...knifeBuilt,
    };
    state.skinTargets.push(knifeTarget);
    state.knifeTarget = knifeTarget;

    rig.resetToRest();
    state.applySkinning();
    state.ready = true;
    return state;
  });

  state.setFinish = (nextFinishId) => {
    state.finishId = nextFinishId;
    if (!state.knifeMesh || state.disposed) return;
    const f = getKnifeFinish(knifeId, nextFinishId);
    if (isGarage) {
      const mat = getPbrMaterial(f.prefix, {
        roughness: 0.76,
        metalness: 0.90,
        envMapIntensity: 1.40,
        aoMapIntensity: 0.85,
      });
      state.knifeMesh.material = mat;
      state.knifeMaterial = mat;
    } else if (state.knifeMaterial) {
      const { map, normalMap, ormMap } = getTextureTriple(f.prefix);
      state.knifeMaterial.map = map;
      state.knifeMaterial.normalMap = normalMap;
      state.knifeMaterial.aoMap = ormMap;
      state.knifeMaterial.roughnessMap = ormMap;
      state.knifeMaterial.metalnessMap = ormMap;
      state.knifeMaterial.needsUpdate = true;
    }
  };

  state.updatePose = (clipName, phase, dt = 0, reducedMotion = false, audioEngine = null) => {
    if (!state.ready || state.disposed) return;
    state.controller.sample(state.rig, clipName, phase, dt, reducedMotion, audioEngine);
    state.applySkinning();
  };

  state.sampleIdle = (dt = 0) => {
    if (!state.ready || state.disposed) return;
    state.controller.sample(state.rig, null, null, dt, false, null);
    state.applySkinning();
  };

  state.getKnifeBounds = () => {
    if (!state.knifeTarget) return new T.Box3();
    state.knifeTarget.geo.computeBoundingBox();
    return state.knifeTarget.geo.boundingBox
      ? state.knifeTarget.geo.boundingBox.clone()
      : new T.Box3();
  };

  state.stopAudio = (audioEngine) => {
    state.controller?.stopAudio(audioEngine);
  };

  state.dispose = () => {
    if (state.disposed) return;
    state.disposed = true;
    state.controller?.stopAudio(null);
    for (const geo of state.geometries) geo.dispose();
    for (const mat of state.ownedMaterials) mat.dispose();
    state.worldEnvMap?.dispose();
    state.geometries.length = 0;
    state.ownedMaterials.length = 0;
    state.skinTargets.length = 0;
    state.knifeTarget = null;
  };

  return state;
}
