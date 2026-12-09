import * as T from '../../vendor/three.module.js';
import { KNIVES } from '../config.js';
import { createScCsgoViewModel } from './knives/scscgoknives/ScCsgoViewModel.js';
import { resolveKnifeId } from './knives/scscgoknives/ScCsgoCatalog.js';
import { CS2_VIEWMODEL_FOV_Y } from './knives/scscgoknives/ScCsgoRig.js';
import {
  preloadKnifeAudio,
  SC_AUDIO,
  updateWorldEnvMap,
} from './knives/scscgoknives/ScCsgoKnifeLoader.js';

const VM_HALF_TAN = Math.tan((CS2_VIEWMODEL_FOV_Y * Math.PI) / 360);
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

export function buildKnife(type) {
  return createScCsgoViewModel(resolveKnifeId(type), { includeArms: true, placement: 'viewmodel' }).root;
}

export function disposeModel(root) {
  const geometries = new Set();
  const materials = new Set();
  root.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    if (o.material) for (const m of [o.material].flat()) materials.add(m);
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export class Knife {
  constructor(g) {
    this.g = g;
    this.group = new T.Group();
    g.camera.add(this.group);
    this.ray = new T.Raycaster();
    this.direction = new T.Vector3();

    this._lightState = {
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

    this.reset();
  }

  reset() {
    if (this.asset) {
      this.asset.stopAudio(this.g.audio);
      this.group.remove(this.asset.root);
      this.asset.dispose();
    }
    this.group.position.set(0, 0, 0);
    this.group.scale.set(1, 1, 1);
    this.group.rotation.set(0, 0, 0);

    this.type = resolveKnifeId(this.g.profile.data.knife);
    this.spec = KNIVES[this.type];
    this.asset = createScCsgoViewModel(this.type, { includeArms: true, placement: 'viewmodel' });
    this.root = this.model = this.asset.root;
    this.group.add(this.root);

    preloadKnifeAudio(this.g.audio);

    this._lightState.mapKey = '';
    this._lightState.envBucket = -1;
    this._lightState.probeTimer = 0;

    this.cooldown = 0;
    this.attackAge = 99;
    this.attackDuration = 1.0;
    this.attackName = null;
    this.attackHeavy = false;
    this.drawName = null;
    this.inspectName = null;
    this.drawCount = 0;
    this.inspectCount = 0;
    this.attackCount = 0;
    this.drawPrepared = false;
    this.inspectPrepared = false;
    this.wasDrawActive = false;
    this.wasInspectActive = false;
    this.wasVisible = false;
    this.group.visible = false;
  }

  getDrawDuration() {
    if (!this.asset?.ready) return 1.0;
    this.drawName = this.asset.controller.selectDraw(this.drawCount++);
    this.drawPrepared = true;
    return this.asset.controller.getDuration(this.drawName);
  }

  getInspectDuration() {
    if (!this.asset?.ready) return 4.5;
    this.inspectName = this.asset.controller.selectInspect(this.inspectCount++);
    this.inspectPrepared = true;
    return this.asset.controller.getDuration(this.inspectName);
  }

  _syncViewmodelProjection() {
    const camFov = Number.isFinite(this.g.camera?.fov) ? this.g.camera.fov : 90;
    const camHalfTan = Math.tan((camFov * Math.PI) / 360);
    const xyScale = camHalfTan / VM_HALF_TAN;
    this.group.scale.set(xyScale, xyScale, 1);
  }

  _scanMapLights(world) {
    const ls = this._lightState;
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
   * Adapts first-person arm, glove, and blade PBR lighting and reflections to the
   * surrounding map theme, directional sunlight, physical shadows, overhead roofs,
   * and nearby accent lights without altering viewmodel position or arena lights.
   */
  _updateWorldLighting(dt) {
    const asset = this.asset;
    if (!asset?.ready || !asset.ownedMaterials?.length) return;

    const g = this.g;
    const world = g.world;
    const meta = world?.meta;
    if (!meta) return;

    const ls = this._lightState;
    this._scanMapLights(world);

    // Resolve active sun direction and color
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

    // Probe world shadows, overhead ceiling enclosure, and nearby point lights at ~22 Hz
    ls.probeTimer -= dt;
    const firstSync = ls.mapKey !== (world.id || 'default');
    if (firstSync || ls.probeTimer <= 0) {
      ls.probeTimer = 0.045;

      // Left and right hand probe points ~0.34m in front of chest/eyes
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

      // Sample nearby point/spot lights (e.g. Spire / Foundry / Meridian indoor fixtures)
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

    // Refresh the dynamic map-matched equirectangular reflection texture when map or shadow state shifts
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

    // Calibrate viewmodel PBR reflectance to the active map's light rig and exposure
    const hemiInt = g.hemi ? g.hemi.intensity : (meta.hemiIntensity ?? 1.8);
    const sunInt = meta.embeddedSun ? 1.35 : (g.sun ? g.sun.intensity : (meta.sunIntensity ?? 2.2));
    const exposure = g.renderer?.toneMappingExposure ?? (meta.exposure ?? 1.0);
    const noToneMap = g.renderer?.toneMapping === T.NoToneMapping;

    const rigEnergy = Math.max(1.6, (hemiInt + sunInt * 0.82) * exposure);
    let baseGain = (noToneMap ? 2.55 : 2.85) / rigEnergy;
    baseGain = Math.max(0.46, Math.min(0.86, baseGain));

    // Dark space / sci-fi interior arenas (Spire, Meridian, Foundry) have dark surfaces despite high rig numbers
    _cLit.set(meta.skyTop ?? 0x294e78);
    const skyDarkness = colorLuma(_cLit);
    if (meta.spaceSky || skyDarkness < 0.06) {
      baseGain *= 0.72;
    }

    // Shadow dimming:
    // - Maps with non-shadow-casting GLB walls (Spire, Meridian, Foundry) or shadows disabled need full sun+ambient dimming.
    // - Hardware-shadowed maps already zero out DirectionalLight via receiveShadow=true, so we dim the unshadowed HemisphereLight ambient.
    const shadowsEnabled = g.profile?.data?.settings?.shadows !== 'off';
    const mapCastsHardwareShadow = shadowsEnabled && !NON_SHADOW_CASTING_MAPS.has(world.id);

    const sunShadowFactor = mapCastsHardwareShadow
      ? 0.62 + 0.38 * ls.sunVis
      : 0.38 + 0.62 * ls.sunVis;
    const roofEnclosureFactor = 0.70 + 0.30 * ls.skyOpen;

    // Subtle body self-shadowing when player's back blocks a low-angle sun
    const facingSun = _camFwd.x * _sunDir.x + _camFwd.z * _sunDir.z;
    const bodyBlockFactor = facingSun < -0.25 ? 1 + (facingSun + 0.25) * 0.16 * ls.sunVis : 1.0;

    const finalGain = Math.max(
      0.18,
      baseGain * sunShadowFactor * roofEnclosureFactor * bodyBlockFactor + ls.accentStrength * 0.25
    );

    // Lit tint blends neutral white with subtle sun/sky atmosphere; shadow tint picks up map ground/fog bounce
    _cLit.copy(_cWhite).lerp(g.hemi ? g.hemi.color : _cWhite, 0.18);
    _cShadow.set(meta.hemiGround ?? 0x293645).lerp(_cAccent.set(meta.fog ?? 0x607080), 0.5);
    // Normalize shadow chromaticity so it tints without double-multiplying luma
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
        mat.envMapIntensity = (0.52 + 0.52 * envFactor) + ls.accentStrength * 0.55;
      } else if (kind === 'glove') {
        mat.color.copy(_cFinal);
        mat.envMapIntensity = 0.08 + 0.16 * envFactor;
      } else {
        // Skin
        mat.color.copy(_cFinal);
        mat.envMapIntensity = 0.03 + 0.06 * envFactor;
      }
    }
  }

  update(dt, active, inspectPhase, drawPhase, drawActive = false, inspectActive = false) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.attackAge += dt;
    const visible = !!(active && this.g.player.alive);
    this.group.visible = visible;

    if (!visible) {
      if (this.wasVisible) {
        this.asset?.stopAudio(this.g.audio);
        this.attackName = null;
        this.attackAge = 99;
      }
      this.wasVisible = false;
      this.wasDrawActive = drawActive;
      this.wasInspectActive = inspectActive;
      return;
    }

    this.wasVisible = true;
    this._syncViewmodelProjection();
    this._updateWorldLighting(dt);
    const reduced = this.g.profile.data.settings.reduceMotion;

    if (this.asset?.ready) {
      const ctrl = this.asset.controller;
      if (drawActive && !this.wasDrawActive) {
        if (this.drawPrepared) this.drawPrepared = false;
        else this.drawName = ctrl.selectDraw(this.drawCount++);
        ctrl.beginAction(this.drawName, this.g.audio);
        if (!ctrl.animData.clips.get(this.drawName)?.events?.length) {
          this.g.audio.playSample?.(
            this.type === 'butterfly' ? SC_AUDIO.butterflyDraw : SC_AUDIO.deploy,
            0.7
          );
        }
      }
      if (inspectActive && !this.wasInspectActive) {
        if (this.inspectPrepared) this.inspectPrepared = false;
        else this.inspectName = ctrl.selectInspect(this.inspectCount++);
        ctrl.beginAction(this.inspectName, this.g.audio);
      }

      if (this.attackName && this.attackAge < this.attackDuration) {
        this.asset.updatePose(
          this.attackName,
          this.attackAge / this.attackDuration,
          dt,
          reduced,
          this.g.audio
        );
      } else if (inspectActive) {
        this.asset.updatePose(this.inspectName, inspectPhase, dt, reduced, this.g.audio);
      } else if (drawActive) {
        this.asset.updatePose(this.drawName, drawPhase, dt, reduced, this.g.audio);
      } else {
        this.asset.updatePose(null, null, dt, reduced, null);
      }
    }

    this.wasDrawActive = drawActive;
    this.wasInspectActive = inspectActive;

    const light = this.g.input.held('fire') || this.g.input.tap('fire');
    const heavy = this.g.input.held('scope') || this.g.input.tap('scope');
    if (light) this.fire(false);
    else if (heavy) this.fire(true);
  }

  fire(heavy = false) {
    const g = this.g;
    const p = g.player;
    if (this.cooldown || g.weapon.swapLeft > 0 || !p.alive) return;

    g.weapon.inspectLeft = 0;
    this.wasInspectActive = false;

    g.camera.getWorldDirection(this.direction);
    this.ray.set(g.camera.position, this.direction);
    this.ray.far = this.spec.range;
    g.scene.updateMatrixWorld(true);

    const hit = this.ray
      .intersectObjects(g.hitMeshes, false)
      .find((h) => h.object.visible && h.object.userData.actor.alive && h.object.userData.actor.group.visible);
    const wall = g.world.cast(g.camera.position, this.direction, this.spec.range);
    const actorHit = hit && (!wall || hit.distance < wall.distance) ? hit : null;
    const connected = !!actorHit || !!wall;

    const attackIndex = this.attackCount++;
    this.attackHeavy = heavy;
    if (this.asset?.ready) {
      const ctrl = this.asset.controller;
      this.attackName = ctrl.selectAttack(attackIndex, { heavy, hit: connected });
      this.attackDuration = ctrl.getDuration(this.attackName);
      ctrl.beginAction(this.attackName, g.audio);
      if (!ctrl.animData.clips.get(this.attackName)?.events?.length) {
        g.audio.playSample?.(SC_AUDIO.slash, heavy ? 0.85 : 0.65);
      }
    } else {
      this.attackName = null;
      this.attackDuration = Math.min(0.58, Math.max(0.30, this.spec.interval * 0.9));
      g.audio.playSample?.(SC_AUDIO.slash, heavy ? 0.85 : 0.65);
    }

    this.attackAge = 0;
    this.cooldown = this.spec.interval;
    p.spawnProtection = 0;
    g.match.stats.shots++;

    const damageAmount = Math.round(this.spec.damage * (heavy ? 1.35 : 1));

    if (actorHit) {
      g.match.stats.hits++;
      g.hitAt = g.time;
      g.headHit = false;
      g.lastDamageNumber = damageAmount;
      g.lastHitPosition = actorHit.point.clone();
      g.effects.burst(actorHit.point, this.spec.color, 12, 4, 0.4);
      g.audio.play('hit');
      g.damage(
        actorHit.object.userData.actor,
        damageAmount * (g.match.upgrades?.damage || 1),
        p,
        'torso',
        actorHit.distance
      );
    } else if (wall) {
      g.effects.burst(wall.point, 0x9fb6c3, 6, 2.5, 0.25);
      g.audio.play('bolt', 0.28);
    }
  }
}
