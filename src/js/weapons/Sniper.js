import { Knife } from "./Knife.js";
import * as T from "../../vendor/three.module.js";
import { WEAPONS, HITBOX } from "../config.js";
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
    this.material = new T.MeshStandardMaterial({
      color: 0x8cc8bf,
      roughness: 0.48,
      metalness: 0.35,
    });
    this.dark = new T.MeshStandardMaterial({
      color: 0x172632,
      roughness: 0.6,
      metalness: 0.5,
    });
    this.steel = new T.MeshStandardMaterial({
      color: 0x7e959e,
      roughness: 0.35,
      metalness: 0.75,
    });
    this.glow = new T.MeshBasicMaterial({ color: 0x91f5eb });
    this.boxGeo = new T.BoxGeometry(1, 1, 1);
    this.cylGeo = new T.CylinderGeometry(1, 1, 1, 12);
    const box = (parent, x, y, z, w, h, d, mat = this.dark) => {
      const m = new T.Mesh(this.boxGeo, mat);
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      parent.add(m);
      return m;
    };
    const cyl = (parent, x, y, z, r, len, mat) => {
      const m = new T.Mesh(this.cylGeo, mat);
      m.position.set(x, y, z);
      m.rotation.x = Math.PI / 2;
      m.scale.set(r, len, r);
      parent.add(m);
      return m;
    };
    // Receiver, split stock, handguard, barrel, muzzle brake and physical scope.
    box(this.rig, 0, 0, -0.22, 0.13, 0.12, 0.54, this.material);
    box(this.rig, 0, -0.025, 0.12, 0.14, 0.14, 0.22);
    box(this.rig, 0, -0.035, 0.26, 0.16, 0.19, 0.06);
    box(this.rig, 0, -0.12, -0.04, 0.07, 0.2, 0.11);
    this.guard = box(
      this.rig,
      0,
      -0.015,
      -0.57,
      0.115,
      0.1,
      0.3,
      this.material,
    );
    cyl(this.rig, 0, 0.015, -0.87, 0.025, 0.4, this.steel);
    cyl(this.rig, 0, 0.015, -1.1, 0.04, 0.13, this.dark);
    for (let j = 0; j < 5; j++) {
      box(this.rig, 0.061, -0.005, -0.46 - j * 0.045, 0.006, 0.036, 0.022);
      box(this.rig, -0.061, -0.005, -0.46 - j * 0.045, 0.006, 0.036, 0.022);
    }
    box(this.rig, 0, 0.085, -0.21, 0.06, 0.06, 0.28, this.steel);
    cyl(this.rig, 0, 0.145, -0.24, 0.046, 0.34, this.dark);
    cyl(this.rig, 0, 0.145, -0.43, 0.061, 0.065, this.steel);
    cyl(this.rig, 0, 0.145, -0.468, 0.049, 0.008, this.glow);
    cyl(this.rig, 0, 0.145, -0.055, 0.052, 0.07, this.dark);
    box(this.rig, 0.068, 0.015, -0.25, 0.009, 0.025, 0.18, this.glow);
    this.magazine = new T.Group();
    this.magazine.position.set(0, -0.07, -0.23);
    this.rig.add(this.magazine);
    box(this.magazine, 0, -0.075, 0, 0.08, 0.15, 0.12);
    box(this.magazine, 0, -0.155, 0, 0.095, 0.02, 0.135, this.steel);
    this.bolt = new T.Group();
    this.bolt.position.set(0.08, 0.025, -0.12);
    this.rig.add(this.bolt);
    box(this.bolt, 0.03, 0, 0, 0.1, 0.02, 0.02, this.steel);
    cyl(this.bolt, 0.085, -0.025, 0, 0.025, 0.04, this.dark);
    this.leftHand = new T.Group();
    this.rig.add(this.leftHand);
    this.leftHand.position.set(-0.02, -0.09, -0.53);
    box(this.leftHand, 0, 0, 0, 0.13, 0.09, 0.13);
    box(this.leftHand, -0.045, -0.1, 0.07, 0.115, 0.22, 0.13, this.material);
    box(this.rig, 0.01, -0.16, -0.005, 0.1, 0.1, 0.12);
    box(this.rig, 0.065, -0.29, 0.11, 0.12, 0.24, 0.17, this.material);
    this.flash = new T.Mesh(
      new T.ConeGeometry(0.07, 0.23, 5),
      new T.MeshBasicMaterial({
        color: 0xffe4a1,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    this.flash.rotation.x = -Math.PI / 2;
    this.flash.position.set(0, 0.015, -1.25);
    this.rig.add(this.flash);
    this.flash.visible = false;
    this.muzzle = new T.Vector3();
    this.sway = new T.Vector2();
    this.knife = new Knife(g);
    this.reset();
  }
  reset() {
    this.melee = false; this.inspectLeft = 0; this.inspectDuration = 1.8; this.swapLeft = 0; this.swapDuration = 0.22;
    this.knife?.reset();
    this.spec = WEAPONS[this.g.profile.data.weapon];
    this.ammo = this.spec.mag;
    this.reserve = this.spec.reserve;
    this.cooldown = 0;
    this.reloadLeft = 0;
    this.kick = 0;
    this.shotAge = 10;
    this.boltPlayed = true;
    this.reloadStage = 0;
    this.adsBlend = 0;
    this.material.color.set(
      { mint: 0x8cc8bf, ember: 0xd48652, frost: 0x99c8da, carbon: 0x46516c }[
        this.g.profile.data.skin
      ],
    );
    const type = this.g.profile.data.weapon;
    this.rig.scale.setScalar(
      type === "rail" ? 1.15 : type === "titan" ? 1.08 : ["scout", "viper"].includes(type) ? 0.9 : 1,
    );
    this.guard.scale.z = type === "rail" ? 0.5 : type === "viper" ? 0.18 : 0.3;
    this.guard.scale.x = type === "rail" ? 0.17 : 0.115;
    this.magazine.scale.y = type === "viper" ? 1.5 : type === "rail" ? 0.7 : 1;
    this.steel.color.set(type === "spectre" ? 0xb8a3cc : type === "rail" ? 0xa8a09a : 0x7e959e);
    const mastery = this.g.profile.data.mastery?.[type] || 0;
    this.glow.color.set(mastery >= 50 ? 0xffcd65 : mastery >= 15 ? 0xbba4ff : 0x91f5eb);
    this.group.position.set(0.27, -0.25, -0.46);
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
    this.g.audio.play("reload");
  }
  update(dt) {
    const g = this.g,
      p = g.player,
      s = g.profile.data.settings,
      motion = !s.reduceMotion && s.cameraEffects;
    if (p.alive && g.input.tap("quickSwap")) {
      const nextMelee = !this.melee;
      this.melee = nextMelee;
      this.swapDuration = nextMelee ? this.knife.getDrawDuration() : 0.22;
      this.swapLeft = this.swapDuration; this.inspectLeft = 0;
      this.reloadLeft = 0; p.ads = false; this.adsBlend = 0; g.audio.play("bolt",0.35);
    }
    if (p.alive && g.input.tap("inspect") && !this.reloadLeft && !p.ads) {
      this.inspectDuration = this.melee ? this.knife.getInspectDuration() : 1.8;
      this.inspectLeft = this.inspectDuration;
    }
    if (g.input.held("scope") || g.input.held("fire")) this.inspectLeft = 0;
    this.inspectLeft = Math.max(0,this.inspectLeft-dt);
    this.swapLeft = Math.max(0,this.swapLeft-dt);
    const inspecting = this.inspectLeft > 0 ? 1-this.inspectLeft/Math.max(.001,this.inspectDuration) : 0;
    const drawing = this.swapLeft > 0 && this.melee;
    const drawPhase = drawing ? 1-this.swapLeft/Math.max(.001,this.swapDuration) : 1;
    this.knife.update(dt,this.melee,inspecting,drawPhase,drawing,this.inspectLeft>0&&this.melee);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.melee) { this.group.visible = false; this.flash.visible = false; return; }
    this.shotAge += dt;
    this.kick *= Math.exp(-dt * 15);
    if (!this.boltPlayed && this.shotAge > 0.14) {
      this.boltPlayed = true;
      g.audio.play("bolt", 0.65);
      this.rig.updateWorldMatrix(true, false);
      this.bolt.getWorldPosition(this.muzzle);
      g.effects.burst(this.muzzle, 0xe6c681, 1, 2, 0.65, 9);
    }
    let reload = 0;
    if (this.reloadLeft) {
      this.reloadLeft = Math.max(0, this.reloadLeft - dt);
      reload = 1 - this.reloadLeft / this.reloadDuration;
      const stage = Math.floor(reload * 3);
      if (stage !== this.reloadStage) {
        this.reloadStage = stage;
        g.audio.play("reload", 0.7);
      }
      if (!this.reloadLeft) {
        const count = Math.min(this.spec.mag - this.ammo, this.reserve);
        this.ammo += count;
        this.reserve -= count;
        g.audio.play("bolt");
      }
    }
    const blend = 1 - Math.exp(-dt * 18);
    this.adsBlend +=
      ((p.ads && !this.reloadLeft ? 1 : 0) - this.adsBlend) * blend;
    this.group.visible = p.alive && this.adsBlend < 0.985;
    const sprint =
      g.input.held("sprint") && p.grounded && p.vel.length() > 7 && !p.ads;
    const speed = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 10);
    const bob =
      motion && p.grounded
        ? Math.sin(g.time * (sprint ? 15 : 10)) * speed * 0.012
        : 0;
    this.sway.x +=
      (Math.max(-0.045, Math.min(0.045, -g.input.dx * 0.0007)) - this.sway.x) *
      blend;
    this.sway.y +=
      (Math.max(-0.035, Math.min(0.035, g.input.dy * 0.0007)) - this.sway.y) *
      blend;
    const arc = Math.sin(Math.PI * reload);
    const dash = Math.max(0, 1 - (g.time - p.lastDash) / 0.3);
    this.group.position.set(
      0.27 * (1 - this.adsBlend) + (motion ? this.sway.x : 0),
      -0.25 + this.adsBlend * 0.1 + bob - arc * 0.12 - this.kick * 0.03,
      -0.46 + this.kick * 0.095 + arc * 0.14,
    );
    this.group.rotation.set(
      (motion ? this.kick * 0.09 + bob * 0.8 : 0) -
        arc * 0.38 +
        (sprint ? 0.13 : 0),
      arc * 0.4,
      (motion ? this.sway.x * 1.2 + dash * 0.1 : 0) -
        arc * 0.75 -
        (sprint ? 0.12 : 0),
    );
    const inspectArc = Math.sin(inspecting * Math.PI);
    this.group.position.y -= inspectArc * 0.025 + this.swapLeft * 0.7;
    this.group.position.z += inspectArc * 0.08;
    this.group.rotation.y += inspectArc * 0.7;
    this.group.rotation.z += inspectArc * 0.3;
    this.magazine.position.y =
      -0.07 -
      (reload > 0.17 && reload < 0.72
        ? Math.sin(((reload - 0.17) / 0.55) * Math.PI) * 0.28
        : 0);
    this.leftHand.position.y = -0.09 - arc * 0.08;
    this.leftHand.position.z = -0.53 + arc * 0.26;
    const boltArc =
      this.shotAge > 0.12 && this.shotAge < 0.48
        ? Math.sin(((this.shotAge - 0.12) / 0.36) * Math.PI)
        : 0;
    this.bolt.position.z = -0.12 + boltArc * 0.12;
    this.bolt.rotation.z = -boltArc * 0.7;
    this.flash.visible =
      p.alive && s.effects && !s.reduceFlashes && this.shotAge < 0.055;
    this.flash.rotation.y = this.shotAge * 100;
    if (!p.alive) return;
    if (g.input.tap("reload")) this.reload();
    if (g.input.held("fire") || g.input.tap("fire")) this.fire();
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
    g.audio.play("shot", 1, 0, g.profile.data.weapon);
    this.kick = 1;
    this.shotAge = 0;
    this.boltPlayed = false;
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
        h.object.visible,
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
      g.headHit = zone === "head";
      g.audio.play(zone === "head" ? "head" : "hit");
      if (zone === "head") g.match.stats.headshots++;
      g.lastDamageNumber = Math.round(this.spec.damage * HITBOX[zone]);
      g.lastHitPosition = hit.point.clone();
      g.effects.burst(
        hit.point,
        zone === "head" ? 0xffdf9d : 0x8cf4e3,
        zone === "head" ? 18 : 10,
        4,
        0.45,
      );
      g.damage(target, this.spec.damage * HITBOX[zone] * (g.match.upgrades?.damage || 1), p, zone, hit.distance);
      if (target.training) target.respawnAt = g.time + 0.6;
    } else {
      g.match.stats.streak = 0;
      g.effects.impact(wall, 0xffcc8a);
    }
    this.rig.updateWorldMatrix(true, false);
    this.flash.getWorldPosition(this.muzzle);
    g.effect(p.ads ? g.camera.position : this.muzzle, end, 0xaaffee);
    g.flashAt = g.time;
    if (
      g.profile.data.settings.cameraEffects &&
      !g.profile.data.settings.reduceMotion
    )
      p.recoil +=
        (g.profile.data.weapon === "titan" ? 0.065 : 0.04) *
        g.profile.data.settings.shake;
    g.action("fire");
    if (p.ads) g.action("scope");
  }
}
