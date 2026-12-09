import * as T from '../../../../vendor/three.module.js';
import { parseCs2Skin } from './ScCsgoSkinParser.js';
import { parseCs2Animation } from './ScCsgoAnimationParser.js';

const BASE_PATH = 'assets/knives/scscgoknives';
const textureLoader = new T.TextureLoader();

const skinCache = new Map();
const animCache = new Map();
const textureCache = new Map();
const materialCache = new Map();

let studioEnvTexture = null;

/**
 * Generates a renderer-independent procedural studio reflection map so PBR metallic
 * knife blades render with crisp steel reflections in both Garage and Arena scenes
 * without modifying arena lighting or making external network requests.
 */
export function getStudioEnvMap() {
  if (studioEnvTexture) return studioEnvTexture;
  const width = 64;
  const height = 32;
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    // v=0 bottom, v=1 top
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const phi = u * Math.PI * 2;

      // Sky-to-ground base gradient
      let r, g, b;
      if (v >= 0.5) {
        const t = (v - 0.5) * 2;
        r = 165 + 75 * t;
        g = 195 + 55 * t;
        b = 215 + 40 * t;
      } else {
        const t = v * 2;
        r = 45 + 95 * t;
        g = 62 + 105 * t;
        b = 78 + 110 * t;
      }

      // Soft studio key and rim light panels for metallic specular highlights
      const keyPanel = Math.max(0, Math.cos(phi - 0.8)) * Math.exp(-Math.pow((v - 0.68) * 4.2, 2));
      const rimPanel = Math.max(0, Math.cos(phi - 3.8)) * Math.exp(-Math.pow((v - 0.58) * 4.5, 2));

      r = Math.min(255, Math.round(r + keyPanel * 85 + rimPanel * 55));
      g = Math.min(255, Math.round(g + keyPanel * 95 + rimPanel * 50));
      b = Math.min(255, Math.round(b + keyPanel * 90 + rimPanel * 80));

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  const tex = new T.DataTexture(data, width, height, T.RGBAFormat);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  studioEnvTexture = tex;
  return tex;
}

function loadTexture(url, srgb = false) {
  if (textureCache.has(url)) return textureCache.get(url);
  const tex = textureLoader.load(url);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  textureCache.set(url, tex);
  return tex;
}

export function getPbrMaterial(
  prefix,
  { roughness = 0.78, metalness = 0.88, envMapIntensity = 1.35, aoMapIntensity = 0.85 } = {}
) {
  if (materialCache.has(prefix)) return materialCache.get(prefix);
  const map = loadTexture(`${BASE_PATH}/Textures/${prefix}.png`, true);
  const normalMap = loadTexture(`${BASE_PATH}/Textures/${prefix}_normal.png`, false);
  const ormMap = loadTexture(`${BASE_PATH}/Textures/${prefix}_orm.png`, false);

  const mat = new T.MeshStandardMaterial({
    map,
    normalMap,
    aoMap: ormMap,
    aoMapIntensity,
    roughnessMap: ormMap,
    metalnessMap: ormMap,
    roughness,
    metalness,
    envMap: getStudioEnvMap(),
    envMapIntensity,
  });
  materialCache.set(prefix, mat);
  return mat;
}

export const SC_AUDIO = Object.freeze({
  deploy: `${BASE_PATH}/Audio/knife_deploy.ogg`,
  slash: `${BASE_PATH}/Audio/knife_slash.ogg`,
  butterflyDraw: `${BASE_PATH}/Audio/butterfly_draw.ogg`,
  butterflyInspect: `${BASE_PATH}/Audio/butterfly_inspect.ogg`,
  move1: `${BASE_PATH}/Audio/movement1.ogg`,
  move2: `${BASE_PATH}/Audio/movement2.ogg`,
  move3: `${BASE_PATH}/Audio/movement3.ogg`,
});

export function preloadKnifeAudio(audioEngine) {
  if (!audioEngine?.preloadSamples) return;
  audioEngine.preloadSamples(Object.values(SC_AUDIO));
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

export function loadKnifeBundle(knifeId, { includeArms = true } = {}) {
  return Promise.all([
    includeArms ? loadCs2Skin('cs2_arms.skin') : Promise.resolve(null),
    loadCs2Skin(`${knifeId}.cs2.skin`),
    loadCs2Animation(knifeId),
  ]).then(([armsSkin, knifeSkin, animData]) => ({
    armsSkin,
    knifeSkin,
    animData,
  }));
}
