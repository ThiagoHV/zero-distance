import * as T from '../../../../vendor/three.module.js';
import { updateWorldEnvMap } from './ScCsgoKnifeLoader.js';

const NON_SHADOW_CASTING_MAPS = new Set(['meridian', 'spire', 'foundry']);
const UP_DIR = new T.Vector3(0, 1, 0);

const _camPos = new T.Vector3();
const _camFwd = new T.Vector3();
const _camRight = new T.Vector3();
const _probeL = new T.Vector3();
const _probeR = new T.Vector3();
const _roofDir = new T.Vector3();
const _sunDir = new T.Vector3(0.35, 0.84, 0.28).normalize();
const _lightPos = new T.Vector3();
const _cLit = new T.Color();
const _cShadow = new T.Color();
const _cAccent = new T.Color();
const _cFinal = new T.Color();
const _cWhite = new T.Color(0xffffff);
const _tmpQuat = new T.Quaternion();

function colorLuma(c) {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

export function createViewmodelLightState() {
  return {
    mapKey: '',
    probeTimer: 0,
    targetSunVis: 1,
    targetSkyOpen: 1,
    sunVis: 1,
    skyOpen: 1,
    envBucket: -1,
    pointLights: [],
    embeddedDirLight: null,
    scannedRoot: null,
    accentColor: new T.Color(0, 0, 0),
    accentStrength: 0,
  };
}

export function resetViewmodelLightState(ls) {
  if (!ls) return;
  ls.mapKey = '';
  ls.envBucket = -1;
  ls.probeTimer = 0;
}

function scanMapLights(ls, world) {
  const root = world?.exactMapVisual || null;
  if (ls.scannedRoot === root) return;
  ls.scannedRoot = root;
  ls.pointLights.length = 0;
  ls.embeddedDirLight = null;
  if (!root) return;
  root.traverse((o) => {
    if (!o.isLight || !o.visible) return;
    if (o.isDirectionalLight && !ls.embeddedDirLight) {
      ls.embeddedDirLight = o;
    } else if (o.isPointLight || o.isSpotLight) {
      ls.pointLights.push(o);
    }
  });
}

/**
 * Dynamically couples any CS2 first-person viewmodel (arms, gloves, knife, or sniper rifle)
 * to the active arena's lights, directional sun shadows, ceilings, and nearby accent lights.
 */
export function syncViewmodelWorldLighting(g, asset, ls, dt) {
  if (!asset?.ready || !asset.ownedMaterials?.length || !ls) return;
  const world = g.world;
  const meta = world?.meta;
  if (!meta) return;

  scanMapLights(ls, world);

  if (meta.embeddedSun && ls.embeddedDirLight) {
    ls.embeddedDirLight.getWorldQuaternion(_tmpQuat);
    _sunDir.set(0, 0, 1).applyQuaternion(_tmpQuat).normalize();
    if (_sunDir.y < 0) _sunDir.negate();
  } else if (g.sun) {
    _sunDir.copy(g.sun.position).normalize();
  } else {
    _sunDir.set(0.35, 0.84, 0.28).normalize();
  }

  g.camera.getWorldPosition(_camPos);
  g.camera.getWorldDirection(_camFwd);
  _camRight.crossVectors(_camFwd, UP_DIR);
  if (_camRight.lengthSq() > 1e-6) _camRight.normalize();
  else _camRight.set(1, 0, 0);

  ls.probeTimer -= dt;
  const firstSync = ls.mapKey !== (world.id || 'default');
  if (firstSync || ls.probeTimer <= 0) {
    ls.probeTimer = 0.045;

    _probeL.copy(_camPos).addScaledVector(_camFwd, 0.34).addScaledVector(_camRight, -0.16);
    _probeL.y -= 0.14;
    _probeR.copy(_camPos).addScaledVector(_camFwd, 0.34).addScaledVector(_camRight, 0.16);
    _probeR.y -= 0.14;

    if (typeof world.cast === 'function') {
      const blockL = world.cast(_probeL, _sunDir, 110);
      const blockR = world.cast(_probeR, _sunDir, 110);
      ls.targetSunVis = ((blockL ? 0 : 1) + (blockR ? 0 : 1)) * 0.5;

      const roofUp = world.cast(_camPos, UP_DIR, 22);
      _roofDir.set(_camFwd.x * 0.35, 0.94, _camFwd.z * 0.35).normalize();
      const roofFwd = world.cast(_camPos, _roofDir, 18);

      let openness = 1.0;
      if (roofUp) openness -= 0.55 * (1 - Math.min(1, roofUp.distance / 22));
      if (roofFwd) openness -= 0.35 * (1 - Math.min(1, roofFwd.distance / 18));
      ls.targetSkyOpen = Math.max(0.15, Math.min(1, openness));
    } else {
      ls.targetSunVis = 1;
      ls.targetSkyOpen = 1;
    }

    ls.accentColor.setRGB(0, 0, 0);
    let totalAccent = 0;
    for (let i = 0; i < ls.pointLights.length; i++) {
      const pl = ls.pointLights[i];
      pl.getWorldPosition(_lightPos);
      const dist = _lightPos.distanceTo(_camPos);
      const maxDist = pl.distance > 0 ? pl.distance : 22;
      if (dist >= maxDist) continue;
      const atten = Math.pow(1 - dist / maxDist, 2) * Math.min(2.5, (pl.intensity || 1) * 0.35);
      if (atten <= 0.01) continue;
      ls.accentColor.r += pl.color.r * atten;
      ls.accentColor.g += pl.color.g * atten;
      ls.accentColor.b += pl.color.b * atten;
      totalAccent += atten;
    }
    if (totalAccent > 0.001) {
      ls.accentColor.multiplyScalar(1 / Math.max(1, totalAccent));
    }
    ls.accentStrength = Math.min(0.45, totalAccent * 0.25);

    if (firstSync) {
      ls.sunVis = ls.targetSunVis;
      ls.skyOpen = ls.targetSkyOpen;
    }
  }

  const blend = firstSync ? 1 : 1 - Math.exp(-dt * 9.5);
  ls.sunVis += (ls.targetSunVis - ls.sunVis) * blend;
  ls.skyOpen += (ls.targetSkyOpen - ls.skyOpen) * blend;

  const bucket = Math.round(ls.sunVis * 4) * 8 + Math.round(ls.skyOpen * 4);
  if (firstSync || bucket !== ls.envBucket) {
    ls.mapKey = world.id || 'default';
    ls.envBucket = bucket;

    const skyTop = meta.spaceSky ? meta.spaceSky.nebula : (meta.skyTop ?? 0x294e78);
    const horizon = meta.fog ?? meta.skyBottom ?? 0x8ea2a8;
    const ground = meta.hemiGround ?? 0x24303c;
    const sunCol = meta.sun ?? 0xffd8a5;
    const azimuth = Math.atan2(_sunDir.z, _sunDir.x);

    updateWorldEnvMap(asset.worldEnvMap, {
      skyTop,
      horizon,
      ground,
      sunColor: sunCol,
      sunAzimuth: azimuth < 0 ? azimuth + Math.PI * 2 : azimuth,
      sunElevation: Math.max(0.05, _sunDir.y),
      sunStrength: 0.14 + 0.56 * ls.sunVis,
      ambientScale: (meta.spaceSky ? 0.56 : 0.76) * (0.62 + 0.38 * ls.skyOpen),
    });
  }

  const hemiInt = g.hemi ? g.hemi.intensity : (meta.hemiIntensity ?? 1.8);
  const sunInt = meta.embeddedSun ? 1.35 : (g.sun ? g.sun.intensity : (meta.sunIntensity ?? 2.2));
  const exposure = g.renderer?.toneMappingExposure ?? (meta.exposure ?? 1.0);
  const noToneMap = g.renderer?.toneMapping === T.NoToneMapping;

  const rigEnergy = Math.max(1.6, (hemiInt + sunInt * 0.82) * exposure);
  let baseGain = (noToneMap ? 2.55 : 2.85) / rigEnergy;
  baseGain = Math.max(0.46, Math.min(0.86, baseGain));

  _cLit.set(meta.skyTop ?? 0x294e78);
  const skyDarkness = colorLuma(_cLit);
  if (meta.spaceSky || skyDarkness < 0.06) {
    baseGain *= 0.72;
  }

  const shadowsEnabled = g.profile?.data?.settings?.shadows !== 'off';
  const mapCastsHardwareShadow = shadowsEnabled && !NON_SHADOW_CASTING_MAPS.has(world.id);

  const sunShadowFactor = mapCastsHardwareShadow
    ? 0.62 + 0.38 * ls.sunVis
    : 0.38 + 0.62 * ls.sunVis;
  const roofEnclosureFactor = 0.70 + 0.30 * ls.skyOpen;

  const facingSun = _camFwd.x * _sunDir.x + _camFwd.z * _sunDir.z;
  const bodyBlockFactor = facingSun < -0.25 ? 1 + (facingSun + 0.25) * 0.16 * ls.sunVis : 1.0;

  const minGain = world?.isRealCsCourse ? 0.56 : 0.18;
  const finalGain = Math.max(
    minGain,
    baseGain * sunShadowFactor * roofEnclosureFactor * bodyBlockFactor + ls.accentStrength * 0.25
  );

  _cLit.copy(_cWhite).lerp(g.hemi ? g.hemi.color : _cWhite, 0.18);
  _cShadow.set(meta.hemiGround ?? 0x293645).lerp(_cAccent.set(meta.fog ?? 0x607080), 0.5);
  const shadowLuma = Math.max(0.12, colorLuma(_cShadow));
  _cShadow.multiplyScalar(0.72 / shadowLuma);
  _cShadow.r = Math.min(1.05, _cShadow.r);
  _cShadow.g = Math.min(1.05, _cShadow.g);
  _cShadow.b = Math.min(1.12, _cShadow.b);

  const shadowBlend = (1 - ls.sunVis) * 0.65 + (1 - ls.skyOpen) * 0.35;
  _cFinal.copy(_cLit).lerp(_cShadow, Math.min(0.85, shadowBlend));
  if (ls.accentStrength > 0.01) {
    _cFinal.lerp(ls.accentColor, Math.min(0.35, ls.accentStrength));
  }
  _cFinal.multiplyScalar(finalGain);

  const envFactor = (0.35 + 0.65 * ls.sunVis) * (0.45 + 0.55 * ls.skyOpen);

  for (let i = 0; i < asset.ownedMaterials.length; i++) {
    const mat = asset.ownedMaterials[i];
    const kind = mat.userData.partKind;
    if (kind === 'knife') {
      const bladeGain = Math.min(0.96, finalGain * 1.55);
      mat.color.copy(_cFinal).multiplyScalar(bladeGain / Math.max(0.01, finalGain));
      if (mat.userData.baseTint) mat.color.multiply(mat.userData.baseTint);
      mat.envMapIntensity = (0.52 + 0.52 * envFactor) + ls.accentStrength * 0.55;
    } else if (kind === 'glove') {
      mat.color.copy(_cFinal);
      mat.envMapIntensity = 0.08 + 0.16 * envFactor;
    } else {
      mat.color.copy(_cFinal);
      mat.envMapIntensity = 0.03 + 0.06 * envFactor;
    }
  }
}
