import * as T from "../../vendor/three.module.js";
import { WEAPONS } from "../config.js";
import { SC_UTILITY_CATALOG } from "./guns/ScCsgoGunCatalog.js";

const GRAVITY = 15.6;

/**
 * Handles active CS2 Defusal world entities per round:
 * - C4 dropped on floor / C4 planted & pulsing + lethal blast
 * - Thrown grenades (HE, Flashbang, Smoke, Molotov/Incendiary)
 * - Ground weapon pickups dropped on death or G press
 */
export class UtilityManager {
  constructor(game) {
    this.g = game;
    this.projectiles = [];
    this.smokes = [];
    this.fires = [];
    this.drops = [];
    this.c4Drop = null; // { pos, mesh, at }
    this.c4Planted = null; // { pos, site, timer, defuser, defuseProgress, mesh, led, nextBeep }

    this.root = new T.Group();
    game.scene.add(this.root);

    this.grenadeGeo = new T.SphereGeometry(0.11, 8, 6);
    this.c4Geo = new T.BoxGeometry(0.32, 0.14, 0.24);
    this.gunDropGeo = new T.BoxGeometry(0.68, 0.14, 0.12);
    this.smokeGeo = new T.SphereGeometry(1, 16, 12);
    this.fireGeo = new T.CircleGeometry(1, 20);
  }

  clear() {
    for (const p of this.projectiles) this.root.remove(p.mesh);
    for (const s of this.smokes) this.root.remove(s.mesh);
    for (const f of this.fires) this.root.remove(f.mesh);
    for (const d of this.drops) this.root.remove(d.mesh);
    if (this.c4Drop?.mesh) this.root.remove(this.c4Drop.mesh);
    if (this.c4Planted?.mesh) this.root.remove(this.c4Planted.mesh);
    this.projectiles.length = 0;
    this.smokes.length = 0;
    this.fires.length = 0;
    this.drops.length = 0;
    this.c4Drop = null;
    this.c4Planted = null;
    if (this.g.world) this.g.world.smokes = [];
  }

  dispose() {
    this.clear();
    this.g.scene.remove(this.root);
    this.grenadeGeo.dispose();
    this.c4Geo.dispose();
    this.gunDropGeo.dispose();
    this.smokeGeo.dispose();
    this.fireGeo.dispose();
  }

  dropWeapon(weaponId, ammo, reserve, pos, forwardVel) {
    const spec = WEAPONS[weaponId];
    if (!spec) return null;
    const mat = new T.MeshStandardMaterial({
      color: spec.color || 0x8ea2b5,
      roughness: 0.55,
      metalness: 0.4,
    });
    const mesh = new T.Mesh(this.gunDropGeo, mat);
    mesh.position.copy(pos).add(new T.Vector3(0, 0.35, 0));
    mesh.rotation.y = Math.random() * Math.PI * 2;
    this.root.add(mesh);
    const vel = (forwardVel || new T.Vector3()).clone();
    vel.y = Math.max(vel.y, 1.5);
    const entry = {
      weaponId,
      slot: spec.slot,
      ammo,
      reserve,
      pos: mesh.position.clone(),
      vel,
      mesh,
      settled: false,
      bornAt: this.g.time,
    };
    this.drops.push(entry);
    return entry;
  }

  dropC4(pos) {
    if (this.c4Planted) return;
    if (this.c4Drop?.mesh) this.root.remove(this.c4Drop.mesh);
    const mat = new T.MeshStandardMaterial({
      color: 0xd9a84e,
      emissive: 0xff3b3b,
      emissiveIntensity: 0.45,
      roughness: 0.6,
    });
    const mesh = new T.Mesh(this.c4Geo, mat);
    const ground = this._snapToFloor(pos);
    mesh.position.set(ground.x, ground.y + 0.08, ground.z);
    this.root.add(mesh);
    this.c4Drop = { pos: mesh.position.clone(), mesh, droppedAt: this.g.time };
  }

  pickupC4(actor) {
    if (!this.c4Drop || this.c4Planted || actor.team !== "t") return false;
    this.root.remove(this.c4Drop.mesh);
    this.c4Drop = null;
    actor.hasC4 = true;
    return true;
  }

  plantC4(pos, site, duration = 40) {
    if (this.c4Planted) return null;
    if (this.c4Drop?.mesh) this.root.remove(this.c4Drop.mesh);
    this.c4Drop = null;

    const grp = new T.Group();
    const box = new T.Mesh(
      this.c4Geo,
      new T.MeshStandardMaterial({ color: 0x3b443b, roughness: 0.7, metalness: 0.25 }),
    );
    const led = new T.Mesh(
      new T.SphereGeometry(0.045, 8, 6),
      new T.MeshBasicMaterial({ color: 0xff2222 }),
    );
    led.position.set(0.06, 0.09, 0);
    grp.add(box, led);

    const floor = this._snapToFloor(pos);
    grp.position.set(floor.x, floor.y + 0.08, floor.z);
    this.root.add(grp);

    this.c4Planted = {
      pos: grp.position.clone(),
      site,
      timer: duration,
      maxTimer: duration,
      defuser: null,
      defuseProgress: 0,
      mesh: grp,
      led,
      beepClock: 0,
      exploded: false,
    };
    const pSound = SC_UTILITY_CATALOG.c4.sounds.plant;
    this.g.audio.playSample?.(pSound, 0.85);
    return this.c4Planted;
  }

  throwGrenade(owner, id, origin, dir, power = 18.5) {
    const cfg = SC_UTILITY_CATALOG[id] || SC_UTILITY_CATALOG.hegrenade;
    const colorMap = {
      hegrenade: 0x5c7349,
      flashbang: 0x739cd9,
      smokegrenade: 0x9aa4ad,
      molotov: 0xff7733,
      incendiary: 0xff4433,
    };
    const mesh = new T.Mesh(
      this.grenadeGeo,
      new T.MeshStandardMaterial({ color: colorMap[id] || 0xaaaaaa, roughness: 0.5, metalness: 0.3 }),
    );
    mesh.position.copy(origin);
    this.root.add(mesh);
    const vel = dir.clone().normalize().multiplyScalar(power);
    vel.y += 2.2;
    this.projectiles.push({
      id,
      cfg,
      owner,
      team: owner.team,
      pos: origin.clone(),
      vel,
      mesh,
      fuse: id === "molotov" || id === "incendiary" ? 2.1 : 1.45,
      age: 0,
      bounces: 0,
    });
    if (cfg.sounds.throw) this.g.audio.playSample?.(cfg.sounds.throw, 0.55);
  }

  _snapToFloor(pos) {
    const w = this.g.world;
    const hit = w?.physics?.raycast(
      new T.Vector3(pos.x, pos.y + 1.2, pos.z),
      new T.Vector3(0, -1, 0),
      8,
    );
    if (hit && hit.normal?.y > 0.55) return hit.point.clone();
    return pos.clone();
  }

  _detonate(proj) {
    const g = this.g;
    const pos = proj.pos.clone();
    if (proj.cfg?.sounds?.explode) {
      const dist = pos.distanceTo(g.player.pos);
      if (dist < 65) {
        g.audio.playSample?.(proj.cfg.sounds.explode, Math.max(0.15, 0.85 - dist / 70));
      }
    }

    if (proj.id === "hegrenade") {
      g.effects.burst(pos, 0xffaa44, 34, 9, 0.65, 2);
      for (const a of g.actors) {
        if (!a.alive) continue;
        const d = a.pos.distanceTo(pos);
        if (d > 8.5) continue;
        const blocked = !g.world.visible(
          new T.Vector3(pos.x, pos.y + 0.35, pos.z),
          new T.Vector3(a.pos.x, a.pos.y + 1.0, a.pos.z),
          false,
        );
        const raw = (1 - d / 8.5) * 98 * (blocked ? 0.38 : 1);
        if (raw >= 2) g.damage(a, raw, proj.owner, "torso", d, "hegrenade");
      }
      return;
    }

    if (proj.id === "flashbang") {
      g.effects.burst(pos, 0xffffff, 22, 6, 0.35, 3);
      for (const a of g.actors) {
        if (!a.alive) continue;
        const eye = new T.Vector3(a.pos.x, a.pos.y + 1.55, a.pos.z);
        const d = eye.distanceTo(pos);
        if (d > 38) continue;
        if (!g.world.visible(pos, eye, false)) continue;
        const look = a.isPlayer
          ? g.camera.getWorldDirection(new T.Vector3())
          : new T.Vector3(-Math.sin(a.group.rotation.y), 0, -Math.cos(a.group.rotation.y));
        const toFlash = pos.clone().sub(eye).normalize();
        const dot = look.dot(toFlash);
        const scale = (dot > 0.2 ? 1.0 : dot > -0.35 ? 0.55 : 0.25) * Math.max(0.25, 1 - d / 40);
        if (a.isPlayer) {
          g.flashBlind = Math.min(1, Math.max(g.flashBlind || 0, scale * 1.15));
          g.flashBlindMax = Math.max(1.2, scale * 3.2);
        } else {
          a.blindLeft = Math.max(a.blindLeft || 0, scale * 3.8);
        }
      }
      return;
    }

    if (proj.id === "smokegrenade") {
      // Extinguish overlapping fires
      for (let i = this.fires.length - 1; i >= 0; i--) {
        if (this.fires[i].pos.distanceTo(pos) < 5.5) {
          this.root.remove(this.fires[i].mesh);
          this.fires.splice(i, 1);
        }
      }
      const floor = this._snapToFloor(pos);
      const mesh = new T.Mesh(
        this.smokeGeo,
        new T.MeshStandardMaterial({
          color: 0xc2cbd4,
          transparent: true,
          opacity: 0.88,
          roughness: 1,
          metalness: 0,
          depthWrite: false,
        }),
      );
      mesh.position.set(floor.x, floor.y + 1.85, floor.z);
      mesh.scale.set(0.5, 0.5, 0.5);
      this.root.add(mesh);
      const smoke = {
        pos: mesh.position.clone(),
        radius: 4.5,
        life: 18,
        maxLife: 18,
        active: true,
        mesh,
      };
      this.smokes.push(smoke);
      if (g.world) {
        g.world.smokes ||= [];
        g.world.smokes.push(smoke);
      }
      return;
    }

    if (proj.id === "molotov" || proj.id === "incendiary") {
      const floor = this._snapToFloor(pos);
      // Extinguished if inside existing smoke
      if (this.smokes.some((s) => s.active && s.pos.distanceTo(floor) < s.radius + 0.8)) {
        return;
      }
      const mesh = new T.Mesh(
        this.fireGeo,
        new T.MeshBasicMaterial({
          color: 0xff6222,
          transparent: true,
          opacity: 0.62,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(floor.x, floor.y + 0.06, floor.z);
      mesh.scale.setScalar(3.4);
      this.root.add(mesh);
      this.fires.push({
        pos: floor,
        radius: 3.4,
        life: 7.0,
        owner: proj.owner,
        tick: 0,
        mesh,
      });
    }
  }

  update(dt) {
    const g = this.g;
    // 1. Update dropped weapon settling & auto-pickup for C4
    for (const d of this.drops) {
      if (!d.settled) {
        d.vel.y -= GRAVITY * dt;
        d.pos.addScaledVector(d.vel, dt);
        const hit = g.world?.physics?.raycast(
          new T.Vector3(d.pos.x, d.pos.y + 0.3, d.pos.z),
          new T.Vector3(0, -1, 0),
          0.6,
        );
        if (hit && d.vel.y <= 0 && d.pos.y <= hit.point.y + 0.14) {
          d.pos.y = hit.point.y + 0.12;
          d.vel.set(0, 0, 0);
          d.settled = true;
        }
        d.mesh.position.copy(d.pos);
      }
    }

    if (this.c4Drop && !this.c4Planted) {
      this.c4Drop.mesh.rotation.y += dt * 1.4;
      for (const a of g.actors) {
        if (!a.alive || a.team !== "t") continue;
        if (g.time - (this.c4Drop.droppedAt || 0) < 0.7 && a === g.player && a._justDroppedC4) continue;
        if (a.pos.distanceTo(this.c4Drop.pos) < 1.35) {
          if (this.pickupC4(a) && a.isPlayer) {
            g.weapon.syncSlotInventory?.();
            g.toast("C4 RECUPERADA");
          }
          break;
        }
      }
    }

    // 2. Planted C4 pulse & beep
    if (this.c4Planted && !this.c4Planted.exploded) {
      const c4 = this.c4Planted;
      c4.timer = Math.max(0, c4.timer - dt);
      const frac = c4.timer / c4.maxTimer;
      const beepInterval = frac > 0.5 ? 0.95 : frac > 0.2 ? 0.5 : 0.22;
      c4.beepClock -= dt;
      if (c4.beepClock <= 0) {
        c4.beepClock = beepInterval;
        const dist = c4.pos.distanceTo(g.player.pos);
        if (dist < 65) {
          const url = frac < 0.25 ? SC_UTILITY_CATALOG.c4.sounds.beepFast : SC_UTILITY_CATALOG.c4.sounds.beep;
          g.audio.playSample?.(url, Math.max(0.12, 0.72 - dist / 80));
        }
      }
      c4.led.visible = (c4.beepClock / beepInterval) > 0.55;
    }

    // 3. Thrown grenade physics
    const nextPos = new T.Vector3();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.fuse -= dt;
      p.vel.y -= GRAVITY * dt;
      const speed = p.vel.length();
      const stepDist = speed * dt;
      let exploded = false;

      if (stepDist > 1e-4) {
        const dir = p.vel.clone().multiplyScalar(1 / speed);
        const hit = g.world.cast(p.pos, dir, stepDist + 0.12);
        if (hit && hit.distance <= stepDist + 0.1) {
          p.pos.copy(hit.point).addScaledVector(hit.normal, 0.12);
          p.bounces++;
          if ((p.id === "molotov" || p.id === "incendiary") && hit.normal.y > 0.65) {
            exploded = true;
          } else {
            const dot = p.vel.dot(hit.normal);
            p.vel.addScaledVector(hit.normal, -1.55 * dot);
            p.vel.multiplyScalar(hit.normal.y > 0.7 ? 0.55 : 0.72);
            if (p.cfg.sounds.bounce && p.bounces <= 2 && p.pos.distanceTo(g.player.pos) < 40) {
              g.audio.playSample?.(p.cfg.sounds.bounce, 0.32);
            }
          }
        } else {
          nextPos.copy(p.pos).addScaledVector(p.vel, dt);
          p.pos.copy(nextPos);
        }
      }
      p.mesh.position.copy(p.pos);
      if (exploded || p.fuse <= 0) {
        this.root.remove(p.mesh);
        this.projectiles.splice(i, 1);
        this._detonate(p);
      }
    }

    // 4. Smokes expand & dissipate
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.life -= dt;
      const age = s.maxLife - s.life;
      const expand = age < 0.75 ? 0.4 + (age / 0.75) * 0.6 : 1;
      const fade = s.life < 2.2 ? Math.max(0, s.life / 2.2) : 1;
      s.mesh.scale.setScalar(s.radius * expand);
      s.mesh.material.opacity = 0.88 * fade;
      s.active = s.life > 0.6;
      if (s.life <= 0) {
        this.root.remove(s.mesh);
        this.smokes.splice(i, 1);
        if (g.world?.smokes) g.world.smokes = g.world.smokes.filter((x) => x !== s);
      }
    }

    // 5. Molotov / Incendiary fire DoT
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.life -= dt;
      f.tick -= dt;
      f.mesh.material.opacity = Math.min(0.65, f.life * 0.35) * (0.85 + Math.sin(g.time * 18 + i) * 0.15);
      if (f.tick <= 0) {
        f.tick = 0.2;
        for (const a of g.actors) {
          if (!a.alive) continue;
          const dx = a.pos.x - f.pos.x, dz = a.pos.z - f.pos.z;
          const dy = Math.abs(a.pos.y - f.pos.y);
          if (dx * dx + dz * dz <= f.radius * f.radius && dy < 1.6) {
            g.damage(a, 9, f.owner, "fire", 0, "fire");
          }
        }
      }
      if (f.life <= 0) {
        this.root.remove(f.mesh);
        this.fires.splice(i, 1);
      }
    }
  }

  nearestPickup(pos, maxDist = 2.1) {
    let best = null;
    let bestD = maxDist;
    for (const d of this.drops) {
      const dist = d.pos.distanceTo(pos);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  takePickup(drop) {
    const idx = this.drops.indexOf(drop);
    if (idx >= 0) this.drops.splice(idx, 1);
    this.root.remove(drop.mesh);
  }
}
