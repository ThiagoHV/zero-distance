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
    this.transientVfx = [];
    this.drops = [];
    this.c4Drop = null; // { pos, mesh, at }
    this.c4Planted = null; // { pos, site, timer, defuser, defuseProgress, mesh, led, nextBeep }

    this.root = new T.Group();
    game.scene.add(this.root);

    this.grenadeGeo = new T.SphereGeometry(0.11, 8, 6);
    this.cylGeo = new T.CylinderGeometry(0.055, 0.055, 0.19, 10);
    this.bandGeo = new T.CylinderGeometry(0.058, 0.058, 0.04, 10);
    this.shockGeo = new T.RingGeometry(0.35, 1.0, 28);
    this.shockGeo.rotateX(-Math.PI / 2);
    this.c4Geo = new T.BoxGeometry(0.32, 0.14, 0.24);
    this.gunDropGeo = new T.BoxGeometry(0.68, 0.14, 0.12);
    this.smokeGeo = new T.SphereGeometry(1, 16, 12);
    this.fireGeo = new T.CircleGeometry(1, 20);
    this._vfxTex = null;
  }

  _getVfxTextures() {
    if (this._vfxTex) return this._vfxTex;
    if (typeof document === "undefined") {
      this._vfxTex = { smoke: null, fire: null, glow: null };
      return this._vfxTex;
    }
    const makeTex = (drawFn) => {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext("2d");
      drawFn(ctx, 128);
      const tex = new T.CanvasTexture(c);
      tex.needsUpdate = true;
      return tex;
    };
    const smoke = makeTex((ctx, sz) => {
      // Multi-octave FBM value-noise cloud puff so smoke looks billowing & volumetric, not flat circles
      const img = ctx.createImageData(sz, sz);
      const d = img.data;
      const hash = (x, y) => {
        const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return s - Math.floor(s);
      };
      const vnoise = (x, y) => {
        const ix = Math.floor(x), iy = Math.floor(y);
        const fx = x - ix, fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        const a = hash(ix, iy), b = hash(ix + 1, iy);
        const c = hash(ix, iy + 1), e = hash(ix + 1, iy + 1);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + e) * ux * uy;
      };
      const fbm = (x, y) => {
        let v = 0, amp = 0.5;
        for (let o = 0; o < 4; o++) {
          v += amp * vnoise(x, y);
          x *= 2.02; y *= 2.02; amp *= 0.5;
        }
        return v;
      };
      const half = sz * 0.5;
      for (let py = 0; py < sz; py++) {
        for (let px = 0; px < sz; px++) {
          const nx = (px - half) / half;
          const ny = (py - half) / half;
          const dist = Math.hypot(nx, ny);
          const n = fbm(px * 0.055 + 3.1, py * 0.055 + 7.4);
          const radial = Math.max(0, 1 - dist / (0.82 + n * 0.22));
          const alpha = Math.pow(radial, 1.35) * (0.55 + n * 0.45);
          const shade = Math.round(215 + (1 - ny * 0.5) * 20 + n * 18);
          const idx = (py * sz + px) * 4;
          d[idx] = Math.min(255, shade);
          d[idx + 1] = Math.min(255, shade + 2);
          d[idx + 2] = Math.min(255, shade + 5);
          d[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    });
    const fire = makeTex((ctx, sz) => {
      const g = ctx.createRadialGradient(64, 76, 4, 64, 64, 58);
      g.addColorStop(0, "rgba(255,255,230,1)");
      g.addColorStop(0.25, "rgba(255,195,60,0.92)");
      g.addColorStop(0.58, "rgba(255,85,15,0.55)");
      g.addColorStop(1, "rgba(180,20,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(64, 68, 42, 56, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    const glow = makeTex((ctx) => {
      const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.35, "rgba(255,230,180,0.65)");
      g.addColorStop(1, "rgba(255,140,40,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    });
    this._vfxTex = { smoke, fire, glow };
    return this._vfxTex;
  }

  clear() {
    for (const p of this.projectiles) this.root.remove(p.mesh);
    for (const s of this.smokes) this.root.remove(s.mesh);
    for (const f of this.fires) this.root.remove(f.mesh);
    for (const v of this.transientVfx) this.root.remove(v.obj);
    for (const d of this.drops) this.root.remove(d.mesh);
    if (this.c4Drop?.mesh) this.root.remove(this.c4Drop.mesh);
    if (this.c4Planted?.mesh) this.root.remove(this.c4Planted.mesh);
    this.projectiles.length = 0;
    this.smokes.length = 0;
    this.fires.length = 0;
    this.transientVfx.length = 0;
    this.drops.length = 0;
    this.c4Drop = null;
    this.c4Planted = null;
    if (this.g.world) this.g.world.smokes = [];
  }

  dispose() {
    this.clear();
    this.g.scene.remove(this.root);
    this.grenadeGeo.dispose();
    this.cylGeo.dispose();
    this.bandGeo.dispose();
    this.shockGeo.dispose();
    this.c4Geo.dispose();
    this.gunDropGeo.dispose();
    this.smokeGeo.dispose();
    this.fireGeo.dispose();
    if (this._vfxTex) {
      this._vfxTex.smoke?.dispose?.();
      this._vfxTex.fire?.dispose?.();
      this._vfxTex.glow?.dispose?.();
    }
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

  _buildProjectileMesh(id) {
    const grp = new T.Group();
    if (id === "hegrenade") {
      grp.add(new T.Mesh(this.grenadeGeo, new T.MeshStandardMaterial({ color: 0x4b5842, roughness: 0.55, metalness: 0.35 })));
      const cap = new T.Mesh(this.bandGeo, new T.MeshStandardMaterial({ color: 0x26292d, roughness: 0.4, metalness: 0.6 }));
      cap.position.y = 0.11;
      grp.add(cap);
    } else if (id === "molotov") {
      const bottle = new T.Mesh(this.cylGeo, new T.MeshStandardMaterial({ color: 0x7a4218, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.88 }));
      grp.add(bottle);
      const flame = new T.Mesh(this.grenadeGeo, new T.MeshBasicMaterial({ color: 0xff8822 }));
      flame.scale.setScalar(0.55);
      flame.position.y = 0.13;
      grp.add(flame);
    } else {
      const bodyCol = id === "flashbang" ? 0x8e99a4 : id === "incendiary" ? 0x8f2c26 : 0x767f87;
      const bandCol = id === "flashbang" ? 0x2f6cb0 : id === "incendiary" ? 0xd9a13b : 0x3e8c4c;
      grp.add(new T.Mesh(this.cylGeo, new T.MeshStandardMaterial({ color: bodyCol, roughness: 0.42, metalness: 0.45 })));
      const band = new T.Mesh(this.bandGeo, new T.MeshStandardMaterial({ color: bandCol, roughness: 0.4, metalness: 0.2 }));
      band.position.y = 0.02;
      grp.add(band);
    }
    return grp;
  }

  throwGrenade(owner, id, origin, dir, power = 18.5) {
    const cfg = SC_UTILITY_CATALOG[id] || SC_UTILITY_CATALOG.hegrenade;
    const mesh = this._buildProjectileMesh(id);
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
      trailTick: 0,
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
      const tex = this._getVfxTextures();
      g.effects.burst(pos, 0xffaa44, 36, 11, 0.72, 2.2);
      g.effects.burst(pos, 0x33373b, 18, 6, 0.9, 1.8);
      // 1) Ground shockwave ring
      const ring = new T.Mesh(
        this.shockGeo,
        new T.MeshBasicMaterial({
          color: 0xff9933,
          transparent: true,
          opacity: 0.85,
          side: T.DoubleSide,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      const floor = this._snapToFloor(pos);
      ring.position.set(floor.x, floor.y + 0.08, floor.z);
      this.root.add(ring);
      this.transientVfx.push({ type: "ring", obj: ring, age: 0, maxAge: 0.42 });

      // 2) Fireball core (no dynamic PointLight to avoid WebGL shader recompile lag spikes)
      const fbGroup = new T.Group();
      fbGroup.position.copy(pos);
      const fbSprites = [];
      for (let i = 0; i < 6; i++) {
        const sp = new T.Sprite(
          new T.SpriteMaterial({
            map: tex.fire,
            color: i < 2 ? 0xfff0c0 : 0xff7722,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
            blending: T.AdditiveBlending,
          }),
        );
        sp.position.set((Math.random() - 0.5) * 0.6, Math.random() * 0.5, (Math.random() - 0.5) * 0.6);
        sp.scale.setScalar(1.2 + Math.random() * 0.9);
        fbGroup.add(sp);
        fbSprites.push(sp);
      }
      this.root.add(fbGroup);
      this.transientVfx.push({ type: "fireball", obj: fbGroup, sprites: fbSprites, age: 0, maxAge: 0.45 });

      // 3) Rising dark explosion smoke plume
      const plGroup = new T.Group();
      plGroup.position.copy(pos);
      const plSprites = [];
      for (let i = 0; i < 8; i++) {
        const sp = new T.Sprite(
          new T.SpriteMaterial({
            map: tex.smoke,
            color: i % 2 === 0 ? 0x3b3f44 : 0x525860,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
          }),
        );
        const a = (i / 8) * Math.PI * 2;
        const r = 0.4 + Math.random() * 0.9;
        sp.position.set(Math.cos(a) * r, 0.25 + Math.random() * 0.7, Math.sin(a) * r);
        sp.scale.setScalar(1.6 + Math.random() * 1.1);
        plGroup.add(sp);
        plSprites.push({ sp, vy: 1.4 + Math.random() * 1.4, vx: Math.cos(a) * 0.9, vz: Math.sin(a) * 0.9 });
      }
      this.root.add(plGroup);
      this.transientVfx.push({ type: "plume", obj: plGroup, sprites: plSprites, age: 0, maxAge: 1.8 });

      const playerDist = g.player.pos.distanceTo(pos);
      if (playerDist < 14 && g.player.alive) {
        g.player.hurtKick = Math.max(g.player.hurtKick || 0, (1 - playerDist / 14) * 0.08);
      }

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
      const tex = this._getVfxTextures();
      g.effects.burst(pos, 0xffffff, 26, 7, 0.35, 3);
      const flGroup = new T.Group();
      flGroup.position.copy(pos);
      const flSprite = new T.Sprite(
        new T.SpriteMaterial({
          map: tex.glow,
          color: 0xffffff,
          transparent: true,
          opacity: 1,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      flSprite.scale.setScalar(4.8);
      flGroup.add(flSprite);
      this.root.add(flGroup);
      this.transientVfx.push({ type: "flash", obj: flGroup, sprite: flSprite, age: 0, maxAge: 0.24 });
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
      const tex = this._getVfxTextures();
      // Extinguish overlapping fires with steam hiss puff
      for (let i = this.fires.length - 1; i >= 0; i--) {
        if (this.fires[i].pos.distanceTo(pos) < 5.5) {
          g.effects.burst(this.fires[i].pos, 0xe2e8f0, 16, 4.5, 0.7, 2);
          this.root.remove(this.fires[i].mesh);
          this.fires.splice(i, 1);
        }
      }
      const floor = this._snapToFloor(pos);
      const grp = new T.Group();
      grp.position.set(floor.x, floor.y, floor.z);
      const puffs = [];
      const puffCount = 34;
      for (let i = 0; i < puffCount; i++) {
        const ring = i < 12 ? 0 : i < 24 ? 1 : 2;
        const angle = (i * 2.39996) + Math.random() * 0.35;
        const rad = ring === 0 ? 0.35 + Math.random() * 0.9 : ring === 1 ? 1.15 + Math.random() * 0.95 : 1.75 + Math.random() * 0.75;
        const py = ring === 0 ? 1.75 + Math.random() * 1.2 : ring === 1 ? 1.05 + Math.random() * 1.0 : 0.75 + Math.random() * 0.7;
        const shade = [0xc2cbd4, 0xd0d8e0, 0xb4bec8, 0xdbe2e8][i % 4];
        const sp = new T.Sprite(
          new T.SpriteMaterial({
            map: tex.smoke,
            color: shade,
            transparent: true,
            opacity: 0.94,
            depthWrite: false,
            rotation: Math.random() * Math.PI * 2,
          }),
        );
        const baseScale = ring === 0 ? 4.2 + Math.random() * 0.9 : 3.5 + Math.random() * 0.9;
        sp.position.set(Math.cos(angle) * rad, py, Math.sin(angle) * rad);
        sp.scale.setScalar(baseScale * 0.3);
        grp.add(sp);
        puffs.push({
          sp,
          baseX: sp.position.x,
          baseY: py,
          baseZ: sp.position.z,
          baseScale,
          phase: Math.random() * Math.PI * 2,
          delay: ring * 0.08,
        });
      }
      this.root.add(grp);
      const smoke = {
        pos: new T.Vector3(floor.x, floor.y + 1.85, floor.z),
        radius: 4.5,
        life: 18,
        maxLife: 18,
        active: true,
        mesh: grp,
        puffs,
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
        g.effects.burst(floor, 0xe2e8f0, 14, 4, 0.6, 2);
        return;
      }
      const tex = this._getVfxTextures();
      const grp = new T.Group();
      grp.position.set(floor.x, floor.y, floor.z);
      const baseDisc = new T.Mesh(
        this.fireGeo,
        new T.MeshBasicMaterial({
          map: tex.fire,
          color: 0xff5a18,
          transparent: true,
          opacity: 0.72,
          side: T.DoubleSide,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      baseDisc.rotation.x = -Math.PI / 2;
      baseDisc.position.y = 0.05;
      baseDisc.scale.setScalar(3.4);
      grp.add(baseDisc);

      const flames = [];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
        const r = Math.sqrt(Math.random()) * 2.9;
        const sp = new T.Sprite(
          new T.SpriteMaterial({
            map: tex.fire,
            color: i % 3 === 0 ? 0xffe08a : 0xff6a1a,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            blending: T.AdditiveBlending,
          }),
        );
        const h = 1.0 + Math.random() * 0.9;
        sp.position.set(Math.cos(a) * r, h * 0.42, Math.sin(a) * r);
        sp.scale.set(0.85 + Math.random() * 0.5, h, 1);
        grp.add(sp);
        flames.push({ sp, baseY: h * 0.42, baseH: h, baseW: sp.scale.x, phase: Math.random() * Math.PI * 2 });
      }
      const fireSmokes = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const r = 0.6 + Math.random() * 1.6;
        const sp = new T.Sprite(
          new T.SpriteMaterial({
            map: tex.smoke,
            color: 0x262422,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
          }),
        );
        sp.position.set(Math.cos(a) * r, 1.3 + Math.random() * 0.8, Math.sin(a) * r);
        sp.scale.setScalar(1.8 + Math.random() * 0.8);
        grp.add(sp);
        fireSmokes.push({ sp, baseY: sp.position.y, phase: Math.random() * Math.PI * 2 });
      }
      this.root.add(grp);
      this.fires.push({
        pos: floor,
        radius: 3.4,
        life: 7.0,
        owner: proj.owner,
        tick: 0,
        mesh: grp,
        baseDisc,
        flames,
        fireSmokes,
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
      p.mesh.rotation.x += dt * 10;
      p.mesh.rotation.z += dt * 7;
      p.trailTick -= dt;
      if (p.trailTick <= 0 && speed > 2) {
        p.trailTick = 0.05;
        g.effects.burst(p.pos, p.id === "molotov" ? 0xff7722 : 0xcbd5e1, 1, 0.4, 0.28, 0.9);
      }
      if (exploded || p.fuse <= 0) {
        this.root.remove(p.mesh);
        this.projectiles.splice(i, 1);
        this._detonate(p);
      }
    }

    // 3b. Transient HE / Flashbang VFX
    for (let i = this.transientVfx.length - 1; i >= 0; i--) {
      const v = this.transientVfx[i];
      v.age += dt;
      const t = Math.min(1, v.age / v.maxAge);
      if (v.type === "ring") {
        v.obj.scale.setScalar(0.5 + t * 7.5);
        v.obj.material.opacity = (1 - t) * 0.85;
      } else if (v.type === "fireball") {
        for (const sp of v.sprites) {
          sp.scale.addScalar(dt * 4.8);
          sp.material.opacity = Math.max(0, 1 - t * 1.15);
        }
      } else if (v.type === "plume") {
        for (const p of v.sprites) {
          p.sp.position.y += p.vy * dt * (1 - t * 0.6);
          p.sp.position.x += p.vx * dt * (1 - t * 0.5);
          p.sp.position.z += p.vz * dt * (1 - t * 0.5);
          p.sp.scale.addScalar(dt * 1.6);
          p.sp.material.opacity = Math.max(0, 0.72 * (1 - t));
        }
      } else if (v.type === "flash") {
        v.sprite.scale.setScalar(4.8 * (1 - t * 0.4));
        v.sprite.material.opacity = Math.max(0, 1 - t);
      }
      if (v.age >= v.maxAge) {
        this.root.remove(v.obj);
        this.transientVfx.splice(i, 1);
      }
    }

    // 4. Smokes expand & dissipate
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.life -= dt;
      const age = s.maxLife - s.life;
      const fade = s.life < 2.2 ? Math.max(0, s.life / 2.2) : 1;
      for (const pf of s.puffs || []) {
        const localAge = Math.max(0, age - pf.delay);
        const expand = localAge < 0.85 ? 0.3 + (localAge / 0.85) * 0.7 : 1;
        pf.sp.scale.setScalar(pf.baseScale * expand);
        pf.sp.position.x = pf.baseX + Math.sin(g.time * 0.7 + pf.phase) * 0.14;
        pf.sp.position.y = pf.baseY + Math.cos(g.time * 0.6 + pf.phase) * 0.10;
        pf.sp.material.opacity = 0.86 * fade;
      }
      s.active = s.life > 0.6;
      if (s.life <= 0) {
        this.root.remove(s.mesh);
        this.smokes.splice(i, 1);
        if (g.world?.smokes) g.world.smokes = g.world.smokes.filter((x) => x !== s);
      }
    }

    // 5. Molotov / Incendiary fire DoT & layered flame animation
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.life -= dt;
      f.tick -= dt;
      const fade = Math.min(1, f.life * 0.65);
      if (f.baseDisc) {
        f.baseDisc.material.opacity = 0.68 * fade * (0.88 + Math.sin(g.time * 16 + i) * 0.12);
      }
      for (const fl of f.flames || []) {
        const flick = 0.8 + Math.sin(g.time * 18 + fl.phase) * 0.25;
        fl.sp.scale.set(fl.baseW * (0.92 + Math.cos(g.time * 13 + fl.phase) * 0.08), fl.baseH * flick, 1);
        fl.sp.position.y = fl.baseY * flick;
        fl.sp.material.opacity = 0.86 * fade;
      }
      for (const sm of f.fireSmokes || []) {
        sm.sp.position.y = sm.baseY + ((g.time * 0.6 + sm.phase) % 1.4);
        sm.sp.material.opacity = 0.36 * fade;
      }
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
