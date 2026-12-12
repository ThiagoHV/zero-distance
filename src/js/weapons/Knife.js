import * as T from '../../vendor/three.module.js';
import { KNIVES } from '../config.js';
import { createScCsgoViewModel } from './knives/scscgoknives/ScCsgoViewModel.js';
import { resolveKnifeId, getActiveKnifeSkin } from './knives/scscgoknives/ScCsgoCatalog.js';
import { CS2_VIEWMODEL_FOV_Y } from './knives/scscgoknives/ScCsgoRig.js';
import { preloadKnifeAudio, SC_AUDIO } from './knives/scscgoknives/ScCsgoKnifeLoader.js';
import {
  createViewmodelLightState,
  resetViewmodelLightState,
  syncViewmodelWorldLighting,
} from './knives/scscgoknives/ScCsgoWorldLighting.js';

const VM_HALF_TAN = Math.tan((CS2_VIEWMODEL_FOV_Y * Math.PI) / 360);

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
    this._lightState = createViewmodelLightState();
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
    const finishId = getActiveKnifeSkin(this.g.profile.data, this.type);
    this.asset = createScCsgoViewModel(this.type, { includeArms: true, placement: 'viewmodel', finishId });
    this.root = this.model = this.asset.root;
    this.group.add(this.root);

    preloadKnifeAudio(this.g.audio);
    resetViewmodelLightState(this._lightState);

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

  setSkin(finishId) {
    this.asset?.setFinish(finishId);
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

  update(dt, active, inspectPhase, drawPhase, drawActive = false, inspectActive = false) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.attackAge += dt;
    const visible = !!(active && this.g.player.alive && !this.g.photoMode);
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
    syncViewmodelWorldLighting(this.g, this.asset, this._lightState, dt);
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
