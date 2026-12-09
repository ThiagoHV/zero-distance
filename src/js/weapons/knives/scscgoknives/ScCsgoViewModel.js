import * as T from '../../../../vendor/three.module.js';
import { loadKnifeBundle, getPbrMaterial } from './ScCsgoKnifeLoader.js';
import { ScCsgoRig } from './ScCsgoRig.js';
import { ScCsgoAnimationController } from './ScCsgoAnimationController.js';

function buildSkinnedGeometry(skinData) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(skinData.positions, 3));
  geo.setAttribute('normal', new T.BufferAttribute(skinData.normals, 3));
  geo.setAttribute('uv', new T.BufferAttribute(skinData.uvs, 2));
  geo.setAttribute('uv2', new T.BufferAttribute(skinData.uvs, 2));
  geo.setAttribute('skinIndex', new T.Uint8BufferAttribute(skinData.skinIndices, 4));
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(skinData.skinWeights, 4));

  const totalIndices = skinData.primitives.reduce((sum, p) => sum + p.indices.length, 0);
  const merged = new Uint32Array(totalIndices);
  let offset = 0;
  for (const prim of skinData.primitives) {
    merged.set(prim.indices, offset);
    geo.addGroup(offset, prim.indices.length, skinData.primitives.indexOf(prim));
    offset += prim.indices.length;
  }
  geo.setIndex(new T.BufferAttribute(merged, 1));
  return geo;
}

function resolveArmMaterial(materialName) {
  const lower = String(materialName || '').toLowerCase();
  if (lower.includes('glove')) return getPbrMaterial('cs2_glove', { roughness: 1, metalness: 0.2 });
  return getPbrMaterial('cs2_arm', { roughness: 1, metalness: 0.1 });
}

/**
 * Creates a first-person or preview ScCsgoKnives viewmodel (arms + knife + shared rig).
 */
export function createScCsgoViewModel(knifeId, { includeArms = true } = {}) {
  const root = new T.Group();
  root.name = `sc_knife_${knifeId}`;

  const state = {
    knifeId,
    root,
    rig: null,
    controller: null,
    meshes: [],
    geometries: [],
    skeletons: [],
    disposed: false,
    ready: false,
  };

  state.promise = loadKnifeBundle(knifeId).then(({ armsSkin, knifeSkin, animData }) => {
    if (state.disposed) return state;

    const rig = new ScCsgoRig(animData);
    state.rig = rig;
    state.controller = new ScCsgoAnimationController(animData);
    root.add(rig.root);

    if (includeArms && armsSkin) {
      const armsGeo = buildSkinnedGeometry(armsSkin);
      const armsMats = armsSkin.primitives.map((p) => resolveArmMaterial(p.material));
      const armsMesh = new T.SkinnedMesh(armsGeo, armsMats.length === 1 ? armsMats[0] : armsMats);
      armsMesh.name = 'cs2_arms';
      armsMesh.frustumCulled = false;
      const armsSkel = rig.createSkeletonForSkin(armsSkin);
      armsMesh.bind(armsSkel, new T.Matrix4());
      rig.root.add(armsMesh);
      state.meshes.push(armsMesh);
      state.geometries.push(armsGeo);
      state.skeletons.push(armsSkel);
    }

    const knifeGeo = buildSkinnedGeometry(knifeSkin);
    const knifeMat = getPbrMaterial(`${knifeId}_cs2`, { roughness: 1, metalness: 1 });
    const knifeMesh = new T.SkinnedMesh(knifeGeo, knifeMat);
    knifeMesh.name = `cs2_knife_${knifeId}`;
    knifeMesh.frustumCulled = false;
    const knifeSkel = rig.createSkeletonForSkin(knifeSkin);
    knifeMesh.bind(knifeSkel, new T.Matrix4());
    rig.root.add(knifeMesh);
    state.meshes.push(knifeMesh);
    state.geometries.push(knifeGeo);
    state.skeletons.push(knifeSkel);

    rig.resetToRest();
    state.ready = true;
    return state;
  });

  state.sampleIdle = () => {
    if (!state.ready || state.disposed) return;
    state.controller.sample(state.rig, null, null, 0, false);
  };

  state.dispose = () => {
    if (state.disposed) return;
    state.disposed = true;
    for (const skel of state.skeletons) skel.dispose();
    for (const geo of state.geometries) geo.dispose();
    state.meshes.length = 0;
    state.geometries.length = 0;
    state.skeletons.length = 0;
  };

  return state;
}
