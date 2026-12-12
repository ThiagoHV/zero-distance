import { Knife } from './Knife.js';
import * as T from '../../vendor/three.module.js';
import { WEAPONS, HITBOX } from '../config.js';
import { getModeRules } from '../systems/Rules.js';
import { createScCsgoGunViewModel, preloadGunAudio } from './guns/ScCsgoGunViewModel.js';
import { getGunConfig, getActiveGunSkin } from './guns/ScCsgoGunCatalog.js';
import { CS2_VIEWMODEL_FOV_Y } from './knives/scscgoknives/ScCsgoRig.js';
import {
  createViewmodelLightState,
  resetViewmodelLightState,
  syncViewmodelWorldLighting,
} from './knives/scscgoknives/ScCsgoWorldLighting.js';

const VM_HALF_TAN = Math.tan((CS2_VIEWMODEL_FOV_Y * Math.PI) / 360);

export class Sniper {
  constructor(g) {
    this.g = g;
    this.ray = new T.Raycaster();
    this.dir = new T.Vector3();
    this.hits = [];
    this.group = new T.Group();
    g.camera.add(this.group);

    this.rig = new T.Group();
    this.group.add(this.rig);

    // Muzzle anchor in CS2 first-person barrel position for tracer emission & flash
    this.flash = new T.Mesh(
      new T.ConeGeometry(0.055, 0.2, 6),
      new T.MeshBasicMaterial({
        color: 0xffe4a1,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    );
    this.flash.rotation.x = -Math.PI / 2;
    this.flash.position.set(0.16, -0.10, -1.05);
    this.group.add(this.flash);
    this.flash.visible = false;

    this.boltAnchor = new T.Object3D();
    this.boltAnchor.position.set(0.22, -0.14, -0.42);
    this.group.add(this.boltAnchor);

    this.muzzle = new T.Vector3();
    this.sway = new T.Vector2();
    this._lightState = createViewmodelLightState();
    this.gunAsset = null;
    this.wasScoped = false;

    this.knife = new Knife(g);
    this.reset();
  }

  reset() {
    this.melee = false;
    this.inspectLeft = 0;
    this.inspectDuration = 4.2;
    this.swapLeft = 0;
    this.swapDuration = 0.85;
    this.knife?.reset();

    const type = this.g.profile.data.weapon;
    const skin = getActiveGunSkin(this.g.profile.data, type);
    this.spec = WEAPONS[type];
    this.gunCfg = getGunConfig(type);
    this.ammo = this.spec.mag;
    this.reserve = this.spec.reserve;
    this.cooldown = 0;
    this.reloadLeft = 0;
    this.reloadDuration = this.spec.reload;
    this.kick = 0;
    this.shotAge = 10;
    this.shootClipDuration = Math.max(0.55, Math.min(1.35, this.spec.interval));
    this.boltBackPlayed = true;
    this.boltFwdPlayed = true;
    this.reloadStage = 0;
    this.adsBlend = 0;
    this.wasScoped = false;

    if (this.gunAsset) {
      this.rig.remove(this.gunAsset.root);
      this.gunAsset.dispose();
      this.gunAsset = null;
    }

    this.gunAsset = createScCsgoGunViewModel(type, skin, {
      includeArms: true,
      placement: 'viewmodel',
    });
    this.rig.add(this.gunAsset.root);
    preloadGunAudio(type, this.g.audio);
    resetViewmodelLightState(this._lightState);

    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
  }

  setSkin(skinId) {
    this.gunAsset?.setFinish(skinId);
  }

  _syncViewmodelProjection() {
    const camFov = Number.isFinite(this.g.camera?.fov) ? this.g.camera.fov : 90;
    const camHalfTan = Math.tan((camFov * Math.PI) / 360);
    const xyScale = camHalfTan / VM_HALF_TAN;
    this.rig.scale.set(xyScale, xyScale, 1);
  }

  reload() {
    if (
      this.melee ||
      this.reloadLeft ||
      this.ammo === this.spec.mag ||
      !this.reserve ||
      !this.g.player.alive
    )
      return;
    this.inspectLeft = 0;
    this.reloadLeft = this.spec.reload * (this.g.match?.upgrades?.reload || 1);
    this.reloadDuration = this.reloadLeft;
    this.reloadStage = 0;
    if (this.gunCfg?.sounds?.clipOut) {
      this.g.audio.playSample?.(this.gunCfg.sounds.clipOut, 0.72);
    } else {
      this.g.audio.play('reload');
    }
  }

  update(dt) {
    const g = this.g,
      p = g.player,
      s = g.profile.data.settings,
      motion = !s.reduceMotion && s.cameraEffects;

    if (g.photoMode) {
      this.group.visible = false;
      this.flash.visible = false;
      this.knife.update(dt, false, 0, 1, false, false);
      return;
    }

    if (p.alive && g.input.tap('quickSwap')) {
      const nextMelee = !this.melee;
      this.melee = nextMelee;
      this.swapDuration = nextMelee
        ? this.knife.getDrawDuration()
        : Math.min(0.95, this.gunAsset?.getDuration('draw') || 0.75);
      this.swapLeft = this.swapDuration;
      this.inspectLeft = 0;
      this.reloadLeft = 0;
      p.ads = false;
      this.adsBlend = 0;
      if (!nextMelee && this.gunCfg?.sounds?.draw) {
        g.audio.playSample?.(this.gunCfg.sounds.draw, 0.65);
      } else {
        g.audio.play('bolt', 0.35);
      }
    }

    if (p.alive && g.input.tap('inspect') && !this.reloadLeft && !p.ads) {
      this.inspectDuration = this.melee
        ? this.knife.getInspectDuration()
        : (this.gunAsset?.getDuration('inspect') || 4.2);
      this.inspectLeft = this.inspectDuration;
    }

    if (g.input.held('scope') || g.input.held('fire')) this.inspectLeft = 0;
    this.inspectLeft = Math.max(0, this.inspectLeft - dt);
    this.swapLeft = Math.max(0, this.swapLeft - dt);

    const inspecting =
      this.inspectLeft > 0 ? 1 - this.inspectLeft / Math.max(0.001, this.inspectDuration) : 0;
    const drawingKnife = this.swapLeft > 0 && this.melee;
    const knifeDrawPhase = drawingKnife ? 1 - this.swapLeft / Math.max(0.001, this.swapDuration) : 1;

    this.knife.update(
      dt,
      this.melee,
      inspecting,
      knifeDrawPhase,
      drawingKnife,
      this.inspectLeft > 0 && this.melee
    );

    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.melee) {
      this.group.visible = false;
      this.flash.visible = false;
      this.wasScoped = false;
      return;
    }

    const scopedNow = !!(p.ads && !this.reloadLeft && p.alive);
    if (scopedNow !== this.wasScoped && p.alive) {
      const zUrl = scopedNow ? this.gunCfg?.sounds?.zoomIn : this.gunCfg?.sounds?.zoomOut;
      if (zUrl) g.audio.playSample?.(zUrl, 0.55);
      this.wasScoped = scopedNow;
    }

    this.shotAge += dt;
    this.kick *= Math.exp(-dt * 15);

    const isBoltAction = ['scout', 'ranger'].includes(g.profile.data.weapon);
    if (!this.boltBackPlayed && this.shotAge > (isBoltAction ? 0.26 : 0.08)) {
      this.boltBackPlayed = true;
      if (isBoltAction && this.gunCfg?.sounds?.boltBack) {
        g.audio.playSample?.(this.gunCfg.sounds.boltBack, 0.68);
      }
      this.group.updateWorldMatrix(true, false);
      this.boltAnchor.getWorldPosition(this.muzzle);
      g.effects.burst(this.muzzle, 0xe6c681, 1, 2, 0.65, 9);
    }
    if (!this.boltFwdPlayed && this.shotAge > (isBoltAction ? 0.54 : 0.20)) {
      this.boltFwdPlayed = true;
      if (isBoltAction && this.gunCfg?.sounds?.boltFwd) {
        g.audio.playSample?.(this.gunCfg.sounds.boltFwd, 0.68);
      }
    }

    let reloadPhase = 0;
    if (this.reloadLeft) {
      this.reloadLeft = Math.max(0, this.reloadLeft - dt);
      reloadPhase = 1 - this.reloadLeft / Math.max(0.001, this.reloadDuration);
      const stage = Math.floor(reloadPhase * 3);
      if (stage !== this.reloadStage) {
        this.reloadStage = stage;
        if (stage === 1 && this.gunCfg?.sounds?.clipIn) {
          g.audio.playSample?.(this.gunCfg.sounds.clipIn, 0.72);
        } else if (stage === 2 && this.gunCfg?.sounds?.boltBack) {
          g.audio.playSample?.(this.gunCfg.sounds.boltBack, 0.65);
        }
      }
      if (!this.reloadLeft) {
        const count = Math.min(this.spec.mag - this.ammo, this.reserve);
        this.ammo += count;
        if (!getModeRules(g.match?.mode).infiniteReserve) this.reserve -= count;
        if (this.gunCfg?.sounds?.boltFwd) {
          g.audio.playSample?.(this.gunCfg.sounds.boltFwd, 0.7);
        } else {
          g.audio.play('bolt');
        }
      }
    }

    const blend = 1 - Math.exp(-dt * 18);
    this.adsBlend += ((scopedNow ? 1 : 0) - this.adsBlend) * blend;
    this.group.visible = p.alive && this.adsBlend < 0.65;

    if (this.group.visible) {
      this._syncViewmodelProjection();
      syncViewmodelWorldLighting(g, this.gunAsset, this._lightState, dt);

      const drawingGun = this.swapLeft > 0;
      if (this.gunAsset?.ready) {
        if (this.reloadLeft > 0) {
          this.gunAsset.updateAction('reload', reloadPhase, dt, s.reduceMotion);
        } else if (drawingGun) {
          const dPhase = 1 - this.swapLeft / Math.max(0.001, this.swapDuration);
          this.gunAsset.updateAction('draw', dPhase, dt, s.reduceMotion);
        } else if (this.shotAge < this.shootClipDuration) {
          this.gunAsset.updateAction('shoot', this.shotAge / this.shootClipDuration, dt, s.reduceMotion);
        } else if (this.inspectLeft > 0) {
          this.gunAsset.updateAction('inspect', inspecting, dt, s.reduceMotion);
        } else {
          this.gunAsset.updateAction('idle', 0, dt, s.reduceMotion);
        }
      }

      const sprint = g.input.held('sprint') && p.grounded && p.vel.length() > 7 && !p.ads;
      const speed = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 10);
      const bob = motion && p.grounded ? Math.sin(g.time * (sprint ? 15 : 10)) * speed * 0.008 : 0;
      this.sway.x += (Math.max(-0.028, Math.min(0.028, -g.input.dx * 0.0005)) - this.sway.x) * blend;
      this.sway.y += (Math.max(-0.022, Math.min(0.022, g.input.dy * 0.0005)) - this.sway.y) * blend;
      const dash = Math.max(0, 1 - (g.time - p.lastDash) / 0.3);

      this.group.position.set(
        (motion ? this.sway.x : 0) - this.adsBlend * 0.12,
        bob + (motion ? -this.sway.y * 0.5 : 0) - this.kick * 0.012,
        this.kick * 0.035 - this.adsBlend * 0.08
      );
      this.group.rotation.set(
        motion ? this.kick * 0.035 + bob * 0.5 : 0,
        0,
        motion ? this.sway.x * 0.65 + dash * 0.05 : 0
      );
    }

    this.flash.visible =
      this.group.visible && p.alive && s.effects && !s.reduceFlashes && this.shotAge < 0.045;
    this.flash.rotation.y = this.shotAge * 100;

    if (!p.alive) return;
    if (g.input.tap('reload') && !g.world?.stageZones?.length) this.reload();
    if (g.input.held('fire') || g.input.tap('fire')) this.fire();
    if (!this.ammo && s.autoReload) this.reload();
  }

  fire() {
    const g = this.g,
      p = g.player;
    if (!p.alive || this.melee || this.swapLeft || this.cooldown || this.reloadLeft || !this.ammo) return;
    this.inspectLeft = 0;
    this.ammo--;
    this.cooldown = this.spec.interval;
    g.match.stats.shots++;

    const firePool = this.gunCfg?.sounds?.fire;
    if (firePool?.length) {
      const url = firePool[Math.floor(Math.random() * firePool.length)];
      g.audio.playSample?.(url, 0.82);
      g.replay?.captureAudio?.('shot', 1, 0, g.profile.data.weapon);
    } else {
      g.audio.play('shot', 1, 0, g.profile.data.weapon);
    }

    this.kick = 1;
    this.shotAge = 0;
    this.shootClipDuration = Math.min(
      this.gunAsset?.getDuration('shoot') || 1.0,
      Math.max(0.45, this.spec.interval * 0.96)
    );
    this.boltBackPlayed = false;
    this.boltFwdPlayed = false;
    p.spawnProtection = 0;

    g.camera.getWorldDirection(this.dir);
    if (!p.ads) {
      this.dir.x += (g.random() - 0.5) * this.spec.spread;
      this.dir.y += (g.random() - 0.5) * this.spec.spread;
      this.dir.z += (g.random() - 0.5) * this.spec.spread;
      this.dir.normalize();
    }
    this.ray.set(g.camera.position, this.dir);
    this.ray.far = g.profile.data.settings.drawDistance;
    this.hits.length = 0;
    g.scene.updateMatrixWorld(true);
    this.ray.intersectObjects(g.hitMeshes, false, this.hits);
    const wall = g.world.cast(g.camera.position, this.dir, this.ray.far);
    let end = wall
      ? wall.point.clone()
      : g.camera.position.clone().addScaledVector(this.dir, this.ray.far);
    const hit = this.hits.find(
      (h) =>
        h.object.userData.actor.alive &&
        h.object.userData.actor.group.visible &&
        h.object.visible
    );
    if (hit && (!wall || hit.distance < wall.distance)) {
      end.copy(hit.point);
      const target = hit.object.userData.actor,
        zone = hit.object.userData.zone;
      g.match.stats.hits++;
      g.match.stats.streak++;
      g.match.stats.reactionSum += g.time - target.exposedAt;
      g.match.stats.reactionCount++;
      g.hitAt = g.time;
      g.headHit = zone === 'head';
      g.audio.play(zone === 'head' ? 'head' : 'hit');
      if (zone === 'head') g.match.stats.headshots++;
      g.lastDamageNumber = Math.round(this.spec.damage * HITBOX[zone]);
      g.lastHitPosition = hit.point.clone();
      g.effects.burst(
        hit.point,
        zone === 'head' ? 0xffdf9d : 0x8cf4e3,
        zone === 'head' ? 18 : 10,
        4,
        0.45
      );
      g.damage(
        target,
        this.spec.damage * HITBOX[zone] * (g.match.upgrades?.damage || 1),
        p,
        zone,
        hit.distance
      );
      if (target.training) target.respawnAt = g.time + 0.6;
    } else {
      g.match.stats.streak = 0;
      g.effects.impact(wall, 0xffcc8a);
    }

    this.group.updateWorldMatrix(true, false);
    this.flash.getWorldPosition(this.muzzle);
    g.effect(p.ads ? g.camera.position : this.muzzle, end, 0xaaffee);
    g.flashAt = g.time;

    if (g.profile.data.settings.cameraEffects && !g.profile.data.settings.reduceMotion) {
      p.recoil +=
        (g.profile.data.weapon === 'titan' || g.profile.data.weapon === 'rail' ? 0.065 : 0.04) *
        g.profile.data.settings.shake;
    }
    g.action('fire');
    if (p.ads) g.action('scope');
  }
}
