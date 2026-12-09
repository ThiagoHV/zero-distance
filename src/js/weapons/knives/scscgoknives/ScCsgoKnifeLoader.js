import * as T from '../../../../vendor/three.module.js';
import { parseCs2Skin } from './ScCsgoSkinParser.js';
import { parseCs2Animation } from './ScCsgoAnimationParser.js';

const BASE_PATH = 'assets/knives/scscgoknives';
const textureLoader = new T.TextureLoader();

const skinCache = new Map();
const animCache = new Map();
const textureCache = new Map();
const materialCache = new Map();

function loadTexture(url, srgb = false) {
  if (textureCache.has(url)) return textureCache.get(url);
  const tex = textureLoader.load(url);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.flipY = false;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  textureCache.set(url, tex);
  return tex;
}

export function getPbrMaterial(prefix, { roughness = 1, metalness = 1 } = {}) {
  if (materialCache.has(prefix)) return materialCache.get(prefix);
  const map = loadTexture(`${BASE_PATH}/Textures/${prefix}.png`, true);
  const normalMap = loadTexture(`${BASE_PATH}/Textures/${prefix}_normal.png`, false);
  const ormMap = loadTexture(`${BASE_PATH}/Textures/${prefix}_orm.png`, false);

  const mat = new T.MeshStandardMaterial({
    map,
    normalMap,
    aoMap: ormMap,
    roughnessMap: ormMap,
    metalnessMap: ormMap,
    roughness,
    metalness,
    side: T.DoubleSide,
  });
  materialCache.set(prefix, mat);
  return mat;
}

export async function loadCs2Skin(fileName) {
  if (skinCache.has(fileName)) return skinCache.get(fileName);
  const promise = fetch(`${BASE_PATH}/AnimationData/${fileName}`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading ${fileName}`);
      return r.arrayBuffer();
    })
    .then((buf) => parseCs2Skin(buf));
  skinCache.set(fileName, promise);
  return promise;
}

export async function loadCs2Animation(knifeId) {
  if (animCache.has(knifeId)) return animCache.get(knifeId);
  const promise = fetch(`${BASE_PATH}/AnimationData/${knifeId}.cs2.animation.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading ${knifeId}.cs2.animation.json`);
      return r.json();
    })
    .then((json) => parseCs2Animation(json));
  animCache.set(knifeId, promise);
  return promise;
}

export function loadKnifeBundle(knifeId) {
  return Promise.all([
    loadCs2Skin('cs2_arms.skin'),
    loadCs2Skin(`${knifeId}.cs2.skin`),
    loadCs2Animation(knifeId),
  ]).then(([armsSkin, knifeSkin, animData]) => ({
    armsSkin,
    knifeSkin,
    animData,
  }));
}
