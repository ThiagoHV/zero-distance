import * as T from "../../vendor/three.module.js";
import { DIFFICULTIES, WEAPONS, CONFIG } from "../config.js";
const NAMES = [
  "KITE",
  "VANTA",
  "ECHO",
  "FLINT",
  "NOVA",
  "ROOK",
  "SABLE",
  "AXIS",
  "IRIS",
  "GHOST",
  "EMBER",
  "ORBIT",
  "JOLT",
  "VALE",
  "RIFT",
  "DUNE",
  "FABLE",
  "ONYX",
  "TRACE",
  "LUMEN",
];
const personalities = [
  "AGGRESSIVE",
  "CAMPER",
  "MOBILE",
  "CAUTIOUS",
  "FLANKER",
  "SHARPSHOOTER",
];
export class Bot {
  constructor(g, index, difficulty, training = false) {
    Object.assign(this, {
      g,
      index,
      difficulty,
      training,
      name: NAMES[index % NAMES.length],
      personality: personalities[index % 6],
      targetType: index % 7,
      weapon: ["scout", "ranger", "titan"][index % 3],
      height: 1.75,
      radius: 0.34,
      kills: 0,
      deaths: 0,
    });
    this.pos = new T.Vector3();
    this.vel = new T.Vector3();
    this.dir = new T.Vector3();
    this.eye = new T.Vector3();
    this.aim = new T.Vector3();
    this.previous = new T.Vector3();
    this.shotPoint = new T.Vector3();
    this.shotDirection = new T.Vector3();
    this.intersection = new T.Vector3();
    this.ray = new T.Ray();
    this.targetBox = new T.Box3();
    this.min = new T.Vector3();
    this.max = new T.Vector3();
    this.group = new T.Group();
    this.meshes = [];
    this.details = [];
    this.mat = new T.MeshStandardMaterial({
      color: training ? 0xdfff77 : 0xe59b7d,
      roughness: 0.7,
      metalness: 0.15,
      emissive: 0x8cebdc,
      emissiveIntensity: 0,
    });
    this.dark = g.visorMaterial;
    this.limbs = [];
    const part = (
      parent,
      x,
      y,
      z,
      w,
      h,
      d,
      material = this.mat,
      zone = null,
    ) => {
      const m = new T.Mesh(g.botGeometry, material);
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      m.castShadow = true;
      parent.add(m);
      if (zone) {
        m.userData = { actor: this, zone };
        this.meshes.push(m);
        g.hitMeshes.push(m);
      } else this.details.push(m);
      return m;
    };
    this.torso = new T.Group();
    this.torso.position.y = 1.03;
    this.group.add(this.torso);
    part(this.torso, 0, 0, 0, 0.53, 0.62, 0.32, this.mat, "torso");
    part(this.torso, 0, 0.11, -0.18, 0.43, 0.29, 0.06, this.dark);
    part(this.torso, 0, -0.27, 0, 0.35, 0.11, 0.29, this.dark);
    this.head = new T.Group();
    this.head.position.y = 0.51;
    this.torso.add(this.head);
    part(this.head, 0, 0, 0, 0.34, 0.34, 0.34, this.mat, "head");
    part(this.head, 0, 0.025, -0.18, 0.29, 0.075, 0.025, g.botGlow);
    part(this.head, 0, -0.1, -0.17, 0.25, 0.05, 0.07, this.dark);
    for (const sign of [-1, 1]) {
      const leg = new T.Group();
      leg.position.set(sign * 0.16, 0.73, 0);
      this.group.add(leg);
      part(leg, 0, -0.34, 0, 0.21, 0.68, 0.24, this.mat, "legs");
      part(leg, 0, -0.63, -0.055, 0.23, 0.13, 0.33, this.dark);
      part(leg, 0, -0.32, -0.13, 0.15, 0.15, 0.045, this.dark);
      this.limbs.push(leg);
      const arm = new T.Group();
      arm.position.set(sign * 0.36, 0.21, 0);
      this.torso.add(arm);
      part(arm, 0, -0.22, 0, 0.18, 0.52, 0.22, this.mat, "arms");
      part(arm, 0, -0.47, -0.025, 0.19, 0.13, 0.2, this.dark);
      this.limbs.push(arm);
    }
    this.rifle = new T.Group();
    this.rifle.position.set(0.31, 0.07, -0.3);
    this.torso.add(this.rifle);
    part(this.rifle, 0, 0, -0.12, 0.11, 0.1, 0.65, this.dark);
    part(this.rifle, 0, 0.09, -0.1, 0.07, 0.07, 0.22, this.dark);
    part(this.rifle, 0, 0, -0.58, 0.04, 0.04, 0.35, this.dark);
    this.glint = part(
      this.rifle,
      0,
      0.09,
      -0.235,
      0.07,
      0.055,
      0.015,
      g.botGlow,
    );
    this.glint.visible = false;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(6), 3));
    this.laser = new T.Line(
      geo,
      new T.LineBasicMaterial({
        color: 0xffbc8b,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    );
    this.laser.visible = false;
    g.scene.add(this.laser);
    g.scene.add(this.group);
    this.reset(g.world.safeSpawn(g.actors));
  }
  reset(pos) {
    this.pos.copy(pos);
    this.vel.set(0, 0, 0);
    Object.assign(this, {
      hp: 100,
      alive: true,
      state: "PATROL",
      target: null,
      node: null,
      tick: 0.1 + this.index * 0.015,
      shootCD: 1,
      ammo: WEAPONS[this.weapon].mag,
      reloadLeft: 0,
      memoryTime: 0,
      lastSeen: null,
      aimTime: 0,
      dashCD: 0,
      grappleCD: 0,
      spawnProtection: 1.5,
      respawnAt: 0,
      exposedAt: this.g.time,
      grounded: false,
      stuck: 0,
      voidTime: 0,
      windup: 0,
      hitPulse: 0,
      shotKick: 0,
      routeTime: 0,
      strafeTime: 0,
      strafe: 1,
      deathAt: -10,
      lastAttacker: null,
      thinkSoon: false,
    });
    this.path = [];
    this.shotPoint.set(0, 0, 0);
    this.group.visible = true;
    this.group.scale.setScalar(1);
    this.group.rotation.set(0, 0, 0);
    this.group.position.copy(this.pos);
    this.mat.opacity = 1;
    this.mat.emissiveIntensity = 0;
    this.mat.transparent = false;
    this.mat.depthWrite = true;
    this.laser.visible = false;
    this.glint.visible = false;
  }
  chooseRoute(goal) {
    this.path = this.g.world.route(this.pos, goal);
    this.node = this.path.shift() || null;
    this.routeTime = this.g.time + 2.5 + this.g.random();
  }
  think() {
    const g = this.g,
      d = DIFFICULTIES[this.difficulty];
    this.eye.copy(this.pos).y += 1.5;
    let best = null,
      bestScore = Infinity;
    for (const a of g.actors) {
      if (a === this || !a.alive || a.spawnProtection > 0) continue;
      if (g.match.mode === "survival" && !a.isPlayer) continue;
      const dist = this.pos.distanceTo(a.pos);
      if (dist > 100) continue;
      this.aim.copy(a.pos).y += 1.1;
      if (!this.target && a !== this.lastAttacker && dist > 16) {
        const dx = (a.pos.x - this.pos.x) / dist,
          dz = (a.pos.z - this.pos.z) / dist;
        if (
          dx * -Math.sin(this.group.rotation.y) +
            dz * -Math.cos(this.group.rotation.y) <
          -0.3
        )
          continue;
      }
      if (!g.world.visible(this.eye, this.aim)) continue;
      const score =
        dist *
        (a === this.target ? 0.72 : 1) *
        (a === this.lastAttacker ? 0.75 : 1);
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    }
    if (best !== this.target) {
      this.aimTime = 0;
      this.windup = 0;
      this.laser.visible = false;
      this.target = best;
    }
    if (best) {
      if (!this.lastSeen) this.lastSeen = new T.Vector3();
      this.lastSeen.copy(best.pos);
      this.memoryTime = g.time + 4;
      const dist = this.pos.distanceTo(best.pos);
      this.state =
        this.hp < 35
          ? "RETREAT"
          : this.reloadLeft > 0
            ? "TAKE_COVER"
            : this.personality === "FLANKER"
              ? "FLANK"
              : dist > 42
                ? "CHASE"
                : this.aimTime > d.reaction
                  ? "AIM"
                  : "TRACK";
    } else {
      this.state =
        this.lastSeen && g.time < this.memoryTime ? "SEARCH" : "PATROL";
      this.aimTime = 0;
    }
    if (g.time > this.routeTime || (!this.node && this.path.length)) {
      let goal = null;
      if (best && ["RETREAT", "TAKE_COVER", "FLANK"].includes(this.state)) {
        let score = -Infinity;
        const enemy = this.aim.copy(best.pos);
        enemy.y += 1.5;
        for (const n of g.world.nodes) {
          const dist = n.pos.distanceTo(this.pos);
          if (dist < 3 || dist > 28) continue;
          this.previous.copy(n.pos).y += 1.5;
          const hidden = !g.world.visible(enemy, this.previous);
          const flank =
            this.state === "FLANK" ? n.pos.distanceTo(best.pos) * 0.3 : 0;
          const candidate =
            (hidden ? 30 : 0) + n.pos.y * 0.5 - dist * 0.7 + flank;
          if (candidate > score) {
            score = candidate;
            goal = n.pos;
          }
        }
      } else if (!best && this.state === "SEARCH") goal = this.lastSeen;
      else if (!best) {
        const high =
          this.personality === "CAMPER" || this.personality === "SHARPSHOOTER";
        const choices = g.world.nodes.filter(
          (n) =>
            n.navigable !== false &&
            n.pos.distanceTo(this.pos) > 8 &&
            (!high || n.tag === "HIGH_GROUND"),
        );
        const picked =
          choices[Math.floor(this.g.random() * choices.length)] ||
          g.world.nodes[0];
        if (picked) goal = picked.pos;
      }
      if (goal) this.chooseRoute(goal);
    }
    if (this.stuck > 0.6) {
      this.routeTime = 0;
      if (this.grounded) this.vel.y = 8.7;
      this.strafe *= -1;
      this.stuck = 0;
    }
  }
  update(dt) {
    const g = this.g;
    if (!this.alive) {
      this.animate(dt);
      if (g.time >= this.respawnAt && (g.match.phase === "warmup" || !["duel", "survival"].includes(g.match.mode))) g.respawn(this);
      return;
    }
    this.spawnProtection -= dt;
    this.shootCD -= dt;
    this.dashCD -= dt;
    this.grappleCD -= dt;
    if (this.reloadLeft > 0) {
      this.reloadLeft = Math.max(0, this.reloadLeft - dt);
      if (!this.reloadLeft) this.ammo = WEAPONS[this.weapon].mag;
    }
    if (this.training) {
      this.updateTarget(dt);
      this.animate(dt);
      return;
    }
    const d = DIFFICULTIES[this.difficulty];
    this.tick -= dt;
    if (this.tick <= 0 || this.thinkSoon) {
      this.thinkSoon = false;
      this.think();
      this.tick = this.pos.distanceToSquared(g.player.pos) < 1600 ? 0.13 : 0.33;
    }
    this.dir.set(0, 0, 0);
    this.strafeTime -= dt;
    if (this.strafeTime <= 0) {
      this.strafe *= -1;
      this.strafeTime = 0.65 + this.g.random() * 1.2;
    }
    const following =
      this.node &&
      (!this.target || ["TAKE_COVER", "RETREAT", "FLANK"].includes(this.state));
    if (following) {
      if (this.pos.distanceTo(this.node.pos) < 1.3) {
        this.node = this.path.shift() || null;
      }
      if (this.node) {
        this.dir.subVectors(this.node.pos, this.pos);
        if (this.dir.y > 0.3 && this.grounded) this.vel.y = 8.7;
        this.dir.y = 0;
        this.dir.normalize();
      }
    } else if (this.target?.alive) {
      this.dir.subVectors(this.target.pos, this.pos);
      const dist = this.dir.length();
      this.dir.y = 0;
      this.dir.normalize();
      const preferred = this.personality === "AGGRESSIVE" ? 15 : this.personality === "SHARPSHOOTER" ? 52 : 36;
      if (dist < preferred) {
        const x = this.dir.x,
          z = this.dir.z;
        this.dir.set(z * this.strafe, 0, -x * this.strafe);
        if (dist < 10)
          this.dir.addScaledVector(
            this.shotDirection
              .subVectors(this.pos, this.target.pos)
              .setY(0)
              .normalize(),
            0.8,
          );
        this.dir.normalize();
      }
      if (this.personality === "CAMPER" && this.shootCD < 0.5)
        this.dir.multiplyScalar(0.15);
    }
    if (this.target?.alive) {
      this.aimTime += dt;
      if (this.shootCD <= 0 && this.aimTime > d.reaction && this.windup <= 0)
        this.prepareShot();
    }
    if (this.windup > 0) {
      this.windup -= dt;
      this.updateLaser();
      this.dir.multiplyScalar(0.35);
      if (this.windup <= 0) {
        this.laser.visible = false;
        this.shoot();
      }
    }
    if (
      this.target &&
      this.dashCD <= 0 &&
      (this.hitPulse > 0.2 || this.g.random() < d.dash * dt * 0.5)
    ) {
      this.vel.addScaledVector(this.dir, 16);
      this.dashCD = 3;
      g.effects.burst(this.pos, 0x9aecdf, 8, 2, 0.3, 0);
    }
    if (
      this.node &&
      this.node.pos.y > this.pos.y + 2 &&
      this.pos.distanceTo(this.node.pos) < 10 &&
      this.grappleCD <= 0 &&
      this.g.random() < d.grapple * dt
    ) {
      this.aim.subVectors(this.node.pos, this.pos).normalize();
      this.vel.addScaledVector(this.aim, 13);
      this.vel.y += 7;
      this.grappleCD = 3;
      g.effect(
        this.pos.clone().add(new T.Vector3(0, 1.4, 0)),
        this.node.pos,
        0x78ddd6,
      );
    }
    // Separation and cliff probes avoid clumping or blindly strafing into the void.
    for (const a of g.actors) {
      if (a === this || !a.alive) continue;
      const dist = this.pos.distanceToSquared(a.pos);
      if (dist > 0.001 && dist < 1.4 && Math.abs(a.pos.y - this.pos.y) < 1.5) {
        this.dir.x += (this.pos.x - a.pos.x) * 1.4;
        this.dir.z += (this.pos.z - a.pos.z) * 1.4;
      }
    }
    const aiBounds = g.world.aiBounds || { x: 52, z: 52 };
    if (Math.abs(this.pos.x + this.dir.x * 2) > aiBounds.x)
      this.dir.x = -Math.sign(this.pos.x);
    if (Math.abs(this.pos.z + this.dir.z * 2) > aiBounds.z)
      this.dir.z = -Math.sign(this.pos.z);
    if (this.grounded && this.dir.lengthSq() > 0.01) {
      this.previous.copy(this.pos).addScaledVector(this.dir, 1.15);
      this.previous.y += 0.45;
      this.shotDirection.set(0, -1, 0);
      if (!g.world.cast(this.previous, this.shotDirection, 2.4)) {
        this.dir.multiplyScalar(-0.55);
        this.routeTime = 0;
      }
    }
    if (this.personality === "MOBILE" && this.target && this.grounded && g.time > (this.nextHop || 0)) { this.vel.y = 8.7; this.nextHop = g.time + 2.5; }
    const speed = (this.personality === "MOBILE" ? 7 : this.personality === "AGGRESSIVE" ? 5.7 : 4.4) * d.movement;
    const accel = this.dashCD > 2.8 ? 1.2 : 4;
    this.vel.x += (this.dir.x * speed - this.vel.x) * Math.min(1, dt * accel);
    this.vel.z += (this.dir.z * speed - this.vel.z) * Math.min(1, dt * accel);
    this.vel.y -= 24 * dt;
    this.previous.copy(this.pos);
    g.world.physics.move(this, dt);
    if (
      this.pos.distanceToSquared(this.previous) < 0.00005 &&
      this.dir.lengthSq() > 0.1
    )
      this.stuck += dt;
    else this.stuck = Math.max(0, this.stuck - dt * 0.4);
    for (const pad of g.world.pads)
      if (
        Math.abs(this.pos.y - pad.y) < 1.1 &&
        (this.pos.x-pad.x)*(this.pos.x-pad.x)+(this.pos.z-pad.z)*(this.pos.z-pad.z) < (pad.radius??1.5)*(pad.radius??1.5)
      ) {
        if (pad.directional) {
          this.vel.x = pad.velocity.x;
          this.vel.z = pad.velocity.z;
        }
        this.vel.y = pad.velocity?.y ?? 23;
        this.voidTime = 0;
        break;
      }
    if (g.world.waterAt(this.pos)) {
      g.damage(this, 1000, null, "water", 0);
      return;
    }
    if (g.world.isVoidFall(this.pos)) {
      this.voidTime += dt;
      if (this.voidTime >= g.world.voidSeconds) {
        g.damage(this, 1000, null, "void", 0);
        return;
      }
    } else this.voidTime = 0;
    this.animate(dt);
  }
  prepareShot() {
    if (this.reloadLeft > 0) return;
    if (!this.ammo) {
      this.reloadLeft = WEAPONS[this.weapon].reload;
      this.routeTime = 0;
      return;
    }
    const a = this.target;
    if (!a?.alive) return;
    const d = DIFFICULTIES[this.difficulty];
    this.windup = 0.12 + d.reaction * 0.22;
    this.windupMax = this.windup;
    this.shotPoint
      .copy(a.pos)
      .addScaledVector(a.vel, this.windup * d.prediction);
    this.shotPoint.y += this.g.random() < 0.15 ? 1.54 : 1.05;
    const dist = this.pos.distanceTo(a.pos);
    const spread = (1 - d.accuracy) * (0.6 + dist * 0.012);
    this.shotPoint.x += (this.g.random() - 0.5) * spread * 2;
    this.shotPoint.y += (this.g.random() - 0.5) * spread;
    this.laser.visible = true;
  }
  updateLaser() {
    const arr = this.laser.geometry.attributes.position;
    arr.setXYZ(0, this.pos.x, this.pos.y + 1.35, this.pos.z);
    arr.setXYZ(1, this.shotPoint.x, this.shotPoint.y, this.shotPoint.z);
    arr.needsUpdate = true;
    this.laser.geometry.computeBoundingSphere();
    this.laser.material.opacity = this.g.profile.data.settings.reduceFlashes
      ? 0.12
      : 0.12 + 0.18 * (1 - this.windup / this.windupMax);
    this.laser.visible = this.g.profile.data.settings.effects;
  }
  shoot() {
    const g = this.g,
      a = this.target;
    if (!a?.alive || this.reloadLeft > 0) return;
    if (!this.ammo) {
      this.reloadLeft = WEAPONS[this.weapon].reload;
      return;
    }
    this.eye.copy(this.pos).y += 1.35;
    // A shot has a locked aim point. Moving after the tell can evade it.
    if (!this.shotPoint.lengthSq()) this.shotPoint.copy(a.pos).y += 1.05;
    this.shotDirection.subVectors(this.shotPoint, this.eye).normalize();
    this.ray.set(this.eye, this.shotDirection);
    const wall = g.world.cast(this.eye, this.shotDirection, 110);
    let end = wall
      ? wall.point.clone()
      : this.eye.clone().addScaledVector(this.shotDirection, 110);
    let victim = null,
      zone = "torso",
      best = wall ? wall.distance : 110;
    for (const actor of g.actors) {
      if (actor === this || !actor.alive) continue;
      this.min.set(actor.pos.x - 0.31, actor.pos.y, actor.pos.z - 0.31);
      this.max.set(actor.pos.x + 0.31, actor.pos.y + 1.75, actor.pos.z + 0.31);
      this.targetBox.set(this.min, this.max);
      if (this.ray.intersectBox(this.targetBox, this.intersection)) {
        const dist = this.eye.distanceTo(this.intersection);
        if (dist < best) {
          best = dist;
          victim = actor;
          end.copy(this.intersection);
          zone =
            this.intersection.y - actor.pos.y > 1.38
              ? "head"
              : this.intersection.y - actor.pos.y < 0.65
                ? "legs"
                : "torso";
        }
      }
    }
    this.ammo--;
    this.shotKick = 1;
    this.state = "SHOOT";
    this.shootCD =
      WEAPONS[this.weapon].interval +
      DIFFICULTIES[this.difficulty].reaction * 0.5 +
      this.g.random() * 0.25;
    g.effect(this.eye, end, 0xffbb83);
    const distPlayer = this.pos.distanceTo(g.player.pos);
    if (distPlayer < 65) {
      const pan = Math.sin(
        Math.atan2(this.pos.x - g.player.pos.x, this.pos.z - g.player.pos.z) +
          g.player.yaw,
      );
      g.audio.play(
        "shot",
        Math.max(0.04, 0.45 - distPlayer / 160),
        pan,
        this.weapon,
      );
    }
    if (victim)
      g.damage(
        victim,
        WEAPONS[this.weapon].damage *
          (zone === "head" ? 2 : zone === "legs" ? 0.7 : 1),
        this,
        zone,
        best,
      );
    else {
      g.effects.impact(wall, 0xf6c78c);
      if (
        g.player.alive &&
        this.ray.distanceToPoint(g.camera.position) < 2.5 &&
        distPlayer < 70
      )
        g.audio.play("near", 0.5);
    }
  }
  animate(dt) {
    const g = this.g;
    this.hitPulse = Math.max(0, this.hitPulse - dt * 5);
    this.shotKick *= Math.exp(-dt * 15);
    this.mat.emissiveIntensity = g.profile.data.settings.reduceFlashes
      ? 0
      : this.hitPulse * 0.8;
    this.laser.visible =
      this.alive && this.windup > 0 && g.profile.data.settings.effects;
    if (!this.alive) {
      const age = g.time - this.deathAt,
        t = Math.min(1, age / 0.4);
      this.group.visible = age < 1.35;
      const motion = !g.profile.data.settings.reduceMotion;
      this.group.rotation.z = motion ? -t * (this.deathZone === "head" ? 1.9 : 1.45) : 0;
      this.group.rotation.x = motion ? t * 0.35 : 0;
      this.group.scale.setScalar(Math.max(0.01, 1 - Math.max(0, age - 0.3) * 1.1));
      this.torso.position.y = 1.03 + (motion ? Math.sin(t * Math.PI) * 0.2 : 0);
      this.limbs.forEach((limb,i) => { limb.rotation.z = motion ? t * (i%2 ? 0.8 : -0.8) : 0; });
      this.group.position.copy(this.pos);
      this.group.position.y += 0.1 * t;
      this.group.position.addScaledVector(
        this.deathDirection || this.dir,
        t * 0.35,
      );
      this.mat.transparent = true;
      this.mat.opacity = Math.max(0, 1 - (age - 0.7) / 0.65);
      this.mat.depthWrite = this.mat.opacity > 0.8;
      this.glint.visible = false;
      return;
    }
    const detailed = this.pos.distanceToSquared(g.player.pos) < 2500;
    for (const m of this.details) if (m !== this.glint) m.visible = detailed;
    this.group.position.copy(this.pos);
    const speed = Math.hypot(this.vel.x, this.vel.z),
      phase = g.time * (speed > 7 ? 14 : 10) + this.index;
    const walk = Math.min(1, speed / 6) * (this.grounded ? 1 : 0.2);
    const yaw = this.target
      ? Math.atan2(
          this.pos.x - this.target.pos.x,
          this.pos.z - this.target.pos.z,
        )
      : this.dir.lengthSq()
        ? Math.atan2(-this.dir.x, -this.dir.z)
        : this.group.rotation.y;
    const difference = Math.atan2(
      Math.sin(yaw - this.group.rotation.y),
      Math.cos(yaw - this.group.rotation.y),
    );
    this.group.rotation.y += difference * (1 - Math.exp(-dt * 10));
    this.group.rotation.z = 0;
    this.group.rotation.x = 0;
    this.limbs.forEach(limb => { limb.rotation.z = 0; });
    this.torso.rotation.z = Math.sin(phase) * walk * 0.035;
    this.torso.position.y = 1.03 + Math.abs(Math.sin(phase)) * walk * 0.035;
    this.torso.rotation.x = !this.grounded ? 0.12 : 0;
    this.limbs[0].rotation.x = Math.sin(phase) * walk * 0.65;
    this.limbs[2].rotation.x = -Math.sin(phase) * walk * 0.65;
    this.limbs[1].rotation.x = this.target
      ? -0.65
      : Math.sin(phase) * walk * 0.3;
    this.limbs[3].rotation.x = this.target
      ? -0.55
      : -Math.sin(phase) * walk * 0.3;
    this.rifle.position.z = -0.3 + this.shotKick * 0.12;
    this.rifle.rotation.x =
      -this.shotKick * 0.12 + (this.reloadLeft > 0 ? 0.55 : 0);
    this.head.rotation.x = this.target
      ? Math.max(
          -0.5,
          Math.min(
            0.5,
            (this.pos.y - this.target.pos.y) /
              Math.max(4, this.pos.distanceTo(this.target.pos)),
          ),
        )
      : 0;
    this.glint.visible = this.windup > 0;
    this.mat.emissiveIntensity = Math.max(
      this.mat.emissiveIntensity,
      this.spawnProtection > 0 ? 0.18 : 0,
    );
  }
  updateTarget() {
    const t = this.g.time - this.exposedAt;
    this.pos.copy(this.basePos);
    const type = this.targetType;
    this.group.scale.setScalar(type === 3 ? 0.55 : 1);
    if (type === 1 || type === 2)
      this.pos.x += Math.sin(t * (type === 2 ? 2.6 : 1)) * 4;
    if (type === 5) {
      this.pos.y += 3 + Math.sin(t * 1.7) * 2;
      this.pos.x += Math.sin(t) * 3;
    }
    if (type === 6) this.group.visible = t % 3 < 1.8;
    this.group.position.copy(this.pos);
  }
  dispose() {
    for (const m of this.meshes) {
      const i = this.g.hitMeshes.indexOf(m);
      if (i >= 0) this.g.hitMeshes.splice(i, 1);
    }
    this.g.scene.remove(this.group, this.laser);
    this.laser.geometry.dispose();
    this.laser.material.dispose();
    this.mat.dispose();
  }
}
