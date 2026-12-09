import * as T from '../../../../vendor/three.module.js';
import { parseCs2Skin } from './ScCsgoSkinParser.js';
import { parseCs2Animation } from './ScCsgoAnimationParser.js';

const BASE_PATH = 'assets/knives/scscgoknives';
const textureLoader = new T.TextureLoader();

const skinCache = new Map();
const animCache = new Map();
const textureCache = new Map();
const garageMaterialCache = new Map();

let studioEnvTexture = null;

/**
 * Bright studio reflection map used ONLY for the 3D showcase preview in Garage.
 */
export function getStudioEnvMap() {
  if (studioEnvTexture) return studioEnvTexture;
  const width = 64;
  const height = 32;
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const phi = u * Math.PI * 2;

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

      const keyPanel = Math.max(0, Math.cos(phi - 0.8)) * Math.exp(-Math.pow((v - 0.68) * 4.2, 2));
      const rimPanel = Math.max(0, Math.cos(phi - 3.8)) * Math.exp(-Math.pow((v - 0.58) * 4.5, 2));

      const idx = (y * width + x) * 4;
      data[idx] = Math.min(255, Math.round(r + keyPanel * 85 + rimPanel * 55));
      data[idx + 1] = Math.min(255, Math.round(g + keyPanel * 95 + rimPanel * 50));
      data[idx + 2] = Math.min(255, Math.round(b + keyPanel * 90 + rimPanel * 80));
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

const _cTop = new T.Color();
const _cHorizon = new T.Color();
const _cBottom = new T.Color();
const _cSun = new T.Color();
const _cRow = new T.Color();

/**
 * Creates a dynamic 32x16 equirectangular reflection texture for first-person in-game
 * viewmodels, updated to match each arena's actual sky, fog, floor, and sun direction.
 */
export function createWorldEnvMap() {
  const width = 32;
  const height = 16;
  const data = new Uint8Array(width * height * 4);
  const tex = new T.DataTexture(data, width, height, T.RGBAFormat);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearFilter;
  updateWorldEnvMap(tex, {});
  return tex;
}

/**
 * Rebuilds the in-game viewmodel reflection map from the active arena's lighting palette.
 */
export function updateWorldEnvMap(
  tex,
  {
    skyTop = 0x294e78,
    horizon = 0x8ea2a8,
    ground = 0x24303c,
    sunColor = 0xffd8a5,
    sunAzimuth = 0.7,
    sunElevation = 0.65,
    sunStrength = 0.55,
    ambientScale = 0.75,
  } = {}
) {
  if (!tex?.image) return;
  const { data, width, height } = tex.image;
  _cTop.set(skyTop).multiplyScalar(ambientScale);
  _cHorizon.set(horizon).multiplyScalar(ambientScale * 0.85);
  _cBottom.set(ground).multiplyScalar(ambientScale * 0.65);
  _cSun.set(sunColor);

  const sunV = Math.max(0.52, Math.min(0.95, 0.5 + sunElevation * 0.45));

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    if (v >= 0.5) {
      const t = Math.pow((v - 0.5) * 2, 0.75);
      _cRow.copy(_cHorizon).lerp(_cTop, t);
    } else {
      const t = Math.pow(v * 2, 1.15);
      _cRow.copy(_cBottom).lerp(_cHorizon, t * 0.72);
    }

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const phi = u * Math.PI * 2;
      const dPhi = Math.cos(phi - sunAzimuth);
      const sunLobe =
        sunStrength > 0.001
          ? Math.pow(Math.max(0, dPhi), 6) *
            Math.exp(-Math.pow((v - sunV) * 5.0, 2)) *
            sunStrength
          : 0;

      const r = Math.min(1, _cRow.r + _cSun.r * sunLobe);
      const g = Math.min(1, _cRow.g + _cSun.g * sunLobe);
      const b = Math.min(1, _cRow.b + _cSun.b * sunLobe);

      // Encode linear->sRGB byte so SRGBColorSpace DataTexture decodes accurately
      const idx = (y * width + x) * 4;
      data[idx] = Math.min(255, Math.max(0, Math.round(Math.pow(r, 1 / 2.2) * 255)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(Math.pow(g, 1 / 2.2) * 255)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(Math.pow(b, 1 / 2.2) * 255)));
      data[idx + 3] = 255;
    }
  }
  tex.needsUpdate = true;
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

export function getTextureTriple(prefix) {
  return {
    map: loadTexture(`${BASE_PATH}/Textures/${prefix}.png`, true),
    normalMap: loadTexture(`${BASE_PATH}/Textures/${prefix}_normal.png`, false),
    ormMap: loadTexture(`${BASE_PATH}/Textures/${prefix}_orm.png`, false),
  };
}

/**
 * Cached studio material for Garage 3D preview.
 */
export function getPbrMaterial(
  prefix,
  { roughness = 0.78, metalness = 0.88, envMapIntensity = 1.35, aoMapIntensity = 0.85 } = {}
) {
  if (garageMaterialCache.has(prefix)) return garageMaterialCache.get(prefix);
  const { map, normalMap, ormMap } = getTextureTriple(prefix);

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
  garageMaterialCache.set(prefix, mat);
  return mat;
}

/**
 * Per-instance material for first-person in-game viewmodels so lighting, shadow dimming,
 * and arena-matched reflections adapt dynamically to the surrounding map without affecting Garage.
 */
export function createWorldPbrMaterial(
  prefix,
  envMap,
  {
    roughness = 0.78,
    metalness = 0.85,
    envMapIntensity = 0.65,
    aoMapIntensity = 1.0,
    normalStrength = 1.15,
  } = {}
) {
  const { map, normalMap, ormMap } = getTextureTriple(prefix);
  return new T.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new T.Vector2(normalStrength, normalStrength),
    aoMap: ormMap,
    aoMapIntensity,
    roughnessMap: ormMap,
    metalnessMap: ormMap,
    roughness,
    metalness,
    envMap,
    envMapIntensity,
  });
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
