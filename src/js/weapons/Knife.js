import * as T from '../../vendor/three.module.js';
import { KNIVES } from '../config.js';
import { createScCsgoViewModel } from './knives/scscgoknives/ScCsgoViewModel.js';
import { resolveKnifeId } from './knives/scscgoknives/ScCsgoCatalog.js';

export function buildKnife(type) {
  return createScCsgoViewModel(resolveKnifeId(type), { includeArms: true }).root;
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
    this.reset();
  }

  reset() {
    if (this.asset) {
      this.group.remove(this.asset.root);
      this.asset.dispose();
    }
    this.group.position.set(0, 0, 0);
    this.group.scale.setScalar(1);
    this.group.rotation.set(0, 0, 0);

    this.type = resolveKnifeId(this.g.profile.data.knife);
    this.spec = KNIVES[this.type];
    this.asset = createScCsgoViewModel(this.type, { includeArms: true });
    this.root = this.model = this.asset.root;
    this.group.add(this.root);

    this.cooldown = 0;
    this.attackAge = 99;
    this.attackDuration = 0.42;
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
    this.group.visible = false;
  }

  getDrawDuration() {
    if (!this.asset?.ready) return 1.0;
    this.drawName = this.asset.controller.selectDraw(this.drawCount++);
    this.drawPrepared = true;
    return this.asset.controller.getDuration(this.drawName);
  }

  getInspectDuration() {
    if (!this.asset?.ready) return 4.0;
    this.inspectName = this.asset.controller.selectInspect(this.inspectCount++);
    this.inspectPrepared = true;
    return this.asset.controller.getDuration(this.inspectName);
  }

  update(dt, active, inspectPhase, drawPhase, drawActive = false, inspectActive = false) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.attackAge += dt;
    this.group.visible = active && this.g.player.alive;

    if (!this.group.visible) {
      this.wasDrawActive = drawActive;
      this.wasInspectActive = inspectActive;
      return;
    }

    const reduced = this.g.profile.data.settings.reduceMotion;

    if (this.asset?.ready) {
      const ctrl = this.asset.controller;
      if (drawActive && !this.wasDrawActive) {
        if (this.drawPrepared) this.drawPrepared = false;
        else this.drawName = ctrl.selectDraw(this.drawCount++);
      }
      if (inspectActive && !this.wasInspectActive) {
        if (this.inspectPrepared) this.inspectPrepared = false;
        else this.inspectName = ctrl.selectInspect(this.inspectCount++);
      }

      if (this.attackName && this.attackAge < this.attackDuration) {
        ctrl.sample(this.asset.rig, this.attackName, this.attackAge / this.attackDuration, dt, reduced);
      } else if (inspectActive) {
        ctrl.sample(this.asset.rig, this.inspectName, inspectPhase, dt, reduced);
      } else if (drawActive) {
        ctrl.sample(this.asset.rig, this.drawName, drawPhase, dt, reduced);
      } else {
        ctrl.sample(this.asset.rig, null, null, dt, reduced);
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
      this.attackName = this.asset.controller.selectAttack(attackIndex, { heavy, hit: connected });
      this.attackDuration = Math.min(0.65, this.asset.controller.getDuration(this.attackName));
    } else {
      this.attackName = null;
      this.attackDuration = Math.min(0.58, Math.max(0.30, this.spec.interval * 0.9));
    }
    this.attackAge = 0;
    this.cooldown = this.spec.interval;
    p.spawnProtection = 0;
    g.audio.play('dash', 0.25);
    g.match.stats.shots++;

    if (actorHit) {
      g.match.stats.hits++;
      g.hitAt = g.time;
      g.headHit = false;
      g.lastDamageNumber = this.spec.damage;
      g.lastHitPosition = actorHit.point.clone();
      g.effects.burst(actorHit.point, this.spec.color, 12, 4, 0.4);
      g.audio.play('hit');
      g.damage(
        actorHit.object.userData.actor,
        this.spec.damage * (g.match.upgrades?.damage || 1),
        p,
        'torso',
        actorHit.distance
      );
    }
  }
}
