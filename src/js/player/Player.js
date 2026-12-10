import * as T from "../../vendor/three.module.js";
import { CONFIG as C, WEAPONS } from "../config.js";
import { getModeRules, isCourse } from "../systems/Rules.js";
export class Player {
  constructor(game) {
    this.game = game;
    this.pos = new T.Vector3();
    this.vel = new T.Vector3();
    this.forward = new T.Vector3();
    this.wish = new T.Vector3();
    this.pull = new T.Vector3();
    this.eye = new T.Vector3();
    this.hookPosition = new T.Vector3();
    this.hookDirection = new T.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.height = 1.75;
    this.radius = 0.34;
    this.kills = 0;
    this.deaths = 0;
    this.isPlayer = true;
    this.reset(new T.Vector3(15, 1, 15));
  }
  get name() {
    return this.game.profile.data.name;
  }
  reset(pos) {
    this.pos.copy(pos);
    this.vel.set(0, 0, 0);
    this.hp = C.PLAYER_HEALTH;
    this.alive = true;
    this.grounded = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.dashCD = 0;
    this.grappleCD = 0;
    this.airDash = false;
    this.anchor = null;
    this.grappleState = "idle";
    this.hookTravel = 0;
    this.grappleHeld = false;
    this.lastDash = -10;
    this.lastGrapple = -10;
    this.spawnProtection = 1.5;
    this.padCD = 0;
    this.voidTime = 0;
    this.gliding = false;
    this.ads = false;
    this.deathTimer = 0;
    this.recoil = 0;
    this.landKick = 0;
    this.hurtKick = 0;
    this.roll = 0;
    this.stepClock = 0;
    this.lastHurt = -20;
    this.spawnAt = this.game.time;
    this.dashTime = 0;
    this.momentumUntil = -10;
    this.grappleStarted = -10;
    this.ropeLength = 0;
  }
  retractGrapple() {
    if (this.grappleState === "idle" || this.grappleState === "retracting")
      return;
    if (this.anchor) this.momentumUntil = this.game.time + 0.65;
    this.anchor = null;
    this.grappleState = "retracting";
    const modeRules = getModeRules(this.game.match?.mode);
    this.grappleCD = modeRules.grappleCD ?? C.GRAPPLE_COOLDOWN;
  }
  updateGrapple(dt) {
    const g = this.game,
      held = g.input.held("grapple");
    const modeRules = getModeRules(g.match?.mode);
    if (modeRules.noGrapple) {
      g.grappleReady = false;
      this.anchor = null;
      this.grappleState = "idle";
      this.grappleHeld = false;
      return;
    }
    const grappleRange = modeRules.grappleRange || C.GRAPPLE_RANGE;
    const pressed = held && !this.grappleHeld;
    this.grappleHeld = held;
    g.grappleReady =
      this.grappleState === "idle" &&
      this.grappleCD <= 0 &&
      !!g.world.cast(this.eye, this.pull, grappleRange);
    if (!held) this.retractGrapple();
    if (pressed && this.grappleState === "idle" && this.grappleCD <= 0) {
      this.grappleState = "flying";
      this.hookPosition.copy(this.eye);
      this.hookDirection.copy(this.pull).normalize();
      this.hookTravel = 0;
      this.grappleStarted = g.time;
      g.audio.play("grapple");
    }
    if (this.grappleState === "flying") {
      const travel = Math.min(
        C.GRAPPLE_LAUNCH_SPEED * dt,
        grappleRange - this.hookTravel,
      );
      const hit = g.world.cast(this.hookPosition, this.hookDirection, travel);
      if (hit) {
        this.hookPosition.copy(hit.point);
        this.anchor = hit.point.clone();
        this.grappleState = "attached";
        this.ropeLength = Math.max(
          1.5,
          this.eye.distanceTo(this.anchor) * 0.75,
        );
        g.effects.burst(hit.point, 0x9af9ea, 8, 2, 0.3, 3);
        g.action("grapple");
      } else {
        this.hookPosition.addScaledVector(this.hookDirection, travel);
        this.hookTravel += travel;
        if (this.hookTravel >= grappleRange) this.retractGrapple();
      }
    }
    if (this.grappleState === "attached") {
      this.pull.subVectors(this.anchor, this.eye);
      const dist = this.pull.length();
      {
        this.ropeLength = Math.max(
          0,
          this.ropeLength - dt * C.GRAPPLE_REEL_SPEED,
        );
        this.pull.normalize();
        const radial = this.vel.dot(this.pull);
        const tension = Math.max(
          C.GRAPPLE_FORCE * 0.35,
          Math.min(
            C.GRAPPLE_FORCE * 1.6,
            (dist - this.ropeLength) * C.GRAPPLE_STIFFNESS -
              radial * C.GRAPPLE_DAMPING,
          ),
        );
        this.vel.addScaledVector(this.pull, tension * dt);
        this.vel.y += 7 * dt;
        this.lastGrapple = g.time;
      }
    }
    if (this.grappleState === "retracting") {
      this.pull.subVectors(this.eye, this.hookPosition);
      const dist = this.pull.length(),
        travel = C.GRAPPLE_RETRACT_SPEED * dt;
      if (dist <= travel) {
        this.hookPosition.copy(this.eye);
        this.grappleState = "idle";
      } else this.hookPosition.addScaledVector(this.pull, travel / dist);
    }
  }
  update(dt) {
    const g = this.game,
      i = g.input,
      s = g.profile.data.settings;
    this.spawnProtection -= dt;
    if (!this.alive) {
      this.deathTimer -= dt;
      if (this.deathFrom && !s.reduceMotion) {
        const age = g.time - this.deathAt,
          t = Math.min(1, age / 0.65);
        g.camera.position.copy(this.deathFrom);
        g.camera.position.y -= t * 0.85;
        g.camera.lookAt(this.deathLook);
        g.camera.rotateZ(Math.sin(t * Math.PI * 0.5) * 0.15);
        g.camera.fov += (72 - g.camera.fov) * (1 - Math.exp(-dt * 3));
        g.camera.updateProjectionMatrix();
      }
      if (this.deathTimer <= 0 && (g.match.phase === "warmup" || !["duel", "survival"].includes(g.match.mode))) g.respawn(this);
      return;
    }
    const sense = 0.002 * s.sensitivity * (this.ads ? s.adsSensitivity : 1);
    this.yaw -= i.dx * sense;
    this.pitch = Math.max(
      -1.5,
      Math.min(1.5, this.pitch - i.dy * sense * (s.invertY ? -1 : 1)),
    );
    this.ads = i.held("scope") && !g.weapon.reloadLeft && !g.weapon.melee && !g.weapon.swapLeft;
    this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.wish.set(0, 0, 0);
    const front = (i.held("forward") ? 1 : 0) - (i.held("back") ? 1 : 0),
      side = (i.held("right") ? 1 : 0) - (i.held("left") ? 1 : 0);
    this.wish
      .set(
        this.forward.x * front + Math.cos(this.yaw) * side,
        0,
        this.forward.z * front - Math.sin(this.yaw) * side,
      )
      .normalize();
    const speed =
      (i.held("sprint") && !this.ads ? C.SPRINT_SPEED : C.PLAYER_SPEED) *
      (g.weapon.melee ? 1.2 : WEAPONS[g.profile.data.weapon].mobility) *
      (g.match?.upgrades?.speed || 1) *
      (this.ads ? 0.6 : 1);
    const modeRules = getModeRules(g.match?.mode);
    const isRealCs = !!g.world?.isRealCsCourse;
    this.height = isRealCs ? 1.36 : 1.75;
    this.radius = isRealCs ? 0.30 : 0.34;
    const eyeHeight = isRealCs ? 1.22 : 1.6;
    const isSurfNow = !!(modeRules.surfSlide || g.world?.isSurfMap);
    const isBhopNow = !!(modeRules.autoBhop || g.world?.isBhopMap || g.world?.isSurfMap);
    const airStrafeNow = !!(modeRules.airStrafe || isRealCs || g.world?.isSurfMap || g.world?.isBhopMap);
    this.surfSlide = isSurfNow;
    const autoBhopNow = !!(isBhopNow && i.held("jump") && this.grounded);
    const moveSpeed = isRealCs
      ? (i.held("sprint") ? 6.4 : 5.2) * (g.weapon.melee ? 1.05 : 1.0)
      : speed;
    this.dashTime = Math.max(0, this.dashTime - dt);
    const accel = this.grounded && !autoBhopNow
      ? this.dashTime > 0 || this.anchor || g.time < this.momentumUntil
        ? 1.5
        : (isRealCs ? 10 : 13)
      : C.AIR_CONTROL;
    if (!this.grounded && airStrafeNow && (front || side)) {
      if (isRealCs) {
        // Authentic Source Engine AirAccelerate (sv_airaccelerate 150 surf / 110 bhop, wishCap = 30 u/s = 0.58 m/s)
        const wishSpd = isSurfNow ? 0.62 : 0.68;
        const airAccel = isSurfNow ? 160 : 110;
        const curSpd = this.vel.x * this.wish.x + this.vel.z * this.wish.z;
        const addSpd = wishSpd - curSpd;
        if (addSpd > 0) {
          const accelSpd = Math.min(airAccel * moveSpeed * dt, addSpd);
          this.vel.x += accelSpd * this.wish.x;
          this.vel.z += accelSpd * this.wish.z;
        }
      } else {
        const wishSpd = this.onSurfSlope ? 5.2 : 3.6;
        const curSpd = this.vel.x * this.wish.x + this.vel.z * this.wish.z;
        const addSpd = wishSpd - curSpd;
        if (addSpd > 0) {
          const accelSpd = Math.min((this.onSurfSlope ? 150 : 125) * dt * wishSpd, addSpd);
          this.vel.x += accelSpd * this.wish.x;
          this.vel.z += accelSpd * this.wish.z;
        }
      }
    } else {
      for (const k of ["x", "z"]) {
        if (this.grounded && !autoBhopNow) {
          this.vel[k] +=
            (this.wish[k] * moveSpeed - this.vel[k]) * Math.min(1, accel * dt);
        } else if (front || side) {
          this.vel[k] += this.wish[k] * accel * dt * 2;
        }
      }
    }
    const horizontal = Math.hypot(this.vel.x, this.vel.z);
    const maxSpeed = isRealCs ? 68 : (airStrafeNow ? 44 : (this.anchor || g.time < this.momentumUntil ? 40 : 30));
    if (horizontal > maxSpeed) {
      this.vel.x *= maxSpeed / horizontal;
      this.vel.z *= maxSpeed / horizontal;
    }
    this.coyote = this.grounded ? C.COYOTE : Math.max(0, this.coyote - dt);
    this.jumpBuffer = (i.tap("jump") || (isBhopNow && i.held("jump")))
      ? C.JUMP_BUFFER
      : Math.max(0, this.jumpBuffer - dt);
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vel.y = isRealCs ? 5.85 : C.JUMP_FORCE;
      if (isBhopNow && (front || side)) {
        const curH = Math.hypot(this.vel.x, this.vel.z);
        const cap = isRealCs ? 22 : 18.5;
        if (curH < (isRealCs ? 6.5 : 9.5)) {
          this.vel.x += this.wish.x * (isRealCs ? 0.9 : 1.4);
          this.vel.z += this.wish.z * (isRealCs ? 0.9 : 1.4);
        } else if (curH < cap) {
          this.vel.x *= 1.035;
          this.vel.z *= 1.035;
        }
      }
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.grounded = false;
      g.audio.play("jump");
      g.action("jump");
    }
    this.dashCD = Math.max(0, this.dashCD - dt);
    this.grappleCD = Math.max(0, this.grappleCD - dt);
    this.padCD = Math.max(0, this.padCD - dt);
    if (!modeRules.noDash && i.tap("dash") && this.dashCD <= 0 && (this.grounded || !this.airDash)) {
      const d = this.wish.lengthSq() ? this.wish : this.forward;
      this.vel.x = d.x * C.DASH_FORCE;
      this.vel.z = d.z * C.DASH_FORCE;
      const modeDash = getModeRules(g.match?.mode).dashCD;
      this.dashCD = g.match?.options.modifier === "overdrive" ? Math.min(0.65, modeDash) : modeDash;
      if (!this.grounded) this.airDash = true;
      this.lastDash = g.time;
      this.dashTime = C.DASH_DURATION;
      g.effects.burst(this.pos, 0x94eee8, 14, 2, 0.3, 0);
      g.audio.play("dash");
      g.action("dash");
    }
    this.eye.copy(this.pos);
    this.eye.y += eyeHeight;
    g.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    g.camera.getWorldDirection(this.pull);
    this.updateGrapple(dt);
    // Apply authentic CS trigger_push booster volumes when inside
    if (g.world?.csPushes?.length) {
      const px = this.pos.x, py = this.pos.y + this.height * 0.5, pz = this.pos.z;
      for (let pi = 0; pi < g.world.csPushes.length; pi++) {
        const pv = g.world.csPushes[pi];
        if (px >= pv.minX && px <= pv.maxX && py >= pv.minY && py <= pv.maxY && pz >= pv.minZ && pz <= pv.maxZ) {
          if (pv.once) {
            if (this._lastPushIdx !== pi) {
              this.vel.add(pv.push);
              this._lastPushIdx = pi;
            }
          } else {
            this.vel.addScaledVector(pv.push, dt * 2.6);
          }
          if (pv.push.y > 1.5) this.grounded = false;
        } else if (this._lastPushIdx === pi) {
          this._lastPushIdx = -1;
        }
      }
    }
    this.gliding = i.held("glide") && !this.grounded && this.vel.y < 0 && !g.world.isVoidFall(this.pos);
    const baseGravity = isRealCs ? 15.24 : C.GRAVITY;
    this.vel.y -= (this.gliding ? C.GLIDE_GRAVITY : baseGravity) * (g.match?.options.modifier === "lowGravity" ? 0.5 : 1) * dt;
    if (this.gliding) {
      this.vel.y = Math.max(-C.GLIDE_SPEED, this.vel.y);
      g.action("glide");
    }
    if (i.held("sprint") && (front || side)) g.action("sprint");
    const wasGrounded = this.grounded;
    const impact = g.world.physics.move(this, dt);
    if (this.grounded && !wasGrounded && impact < -3) {
      this.landKick = Math.min(0.17, -impact * 0.008);
      g.audio.play("land", Math.min(1, -impact / 15));
      g.effects.burst(this.pos, 0xc2d4c8, 6, 2, 0.3, 6);
    }
    if (this.grounded && horizontal > 2) {
      this.stepClock += dt * horizontal;
      if (this.stepClock > 3.1) {
        this.stepClock = 0;
        g.audio.play("step", 0.65);
      }
    }
    const rules = getModeRules(g.match?.mode);
    if (this.hp < 100 && (rules.noFallDamage && g.match?.mode === "sandbox" || g.time - this.lastHurt > C.HEALTH_REGEN_DELAY))
      this.hp = Math.min(100, this.hp + dt * (g.match?.mode === "sandbox" ? 80 : C.HEALTH_REGEN_RATE));
    if (this.grounded) {
      this.airDash = false;
      if (g.match?.phase === "playing" && g.match.options.modifier === "hotFloor" && this.pos.y < 0.4) g.damage(this, dt * 14, null, "floor", 0);
      if (impact < -18)
        g.damage(this, Math.round((-impact - 18) * 4), null, "fall", 0);
    }
    if (this.padCD <= 0)
      for (const p of g.world.pads)
        if (
          (this.pos.x-p.x)*(this.pos.x-p.x)+(this.pos.z-p.z)*(this.pos.z-p.z) < (p.radius??1.7)*(p.radius??1.7) &&
          Math.abs(this.pos.y - p.y) < 1.1
        ) {
          if (p.directional) {
            this.vel.x = p.velocity.x;
            this.vel.z = p.velocity.z;
          }
          this.vel.y = p.velocity?.y ?? 24;
          this.padCD = 1;
          this.grounded = false;
          this.voidTime = 0;
          g.audio.play("pad");
          g.toast(p.label || "JUMP PAD");
          break;
        }
    if (g.world.waterAt(this.pos)) {
      g.damage(this, 1000, null, "water", 0);
      return;
    }
    if (g.world.isVoidFall(this.pos)) {
      this.voidTime += dt;
      this.gliding = false;
      if (this.voidTime >= g.world.voidSeconds) {
        if (isCourse(g.match)) {
          const cpIdx = Math.max(0, (g.match.checkpoint || 0) - 1);
          const back = g.match.checkpoint > 0 && g.world.checkpoints?.[cpIdx]
            ? g.world.checkpoints[cpIdx].p.clone()
            : (g.world.courseSpawn || g.world.spawns[0]).clone();
          this.pos.copy(back);
          this.vel.set(0, 0, 0);
          this.anchor = null;
          this.grappleState = "idle";
          this.voidTime = 0;
          g.audio.play("respawn", 0.45);
          g.toast("VOLTA AO CHECKPOINT");
          return;
        }
        g.damage(this, 1000, null, "void", 0);
        return;
      }
    } else this.voidTime = 0;
    this.recoil *= Math.exp(-dt * 14);
    this.landKick *= Math.exp(-dt * 14);
    this.hurtKick *= Math.exp(-dt * 12);
    const targetRoll =
      s.cameraEffects && !s.reduceMotion
        ? -side * 0.018 * (this.ads ? 0.15 : 1) +
          (this.gliding ? Math.sin(g.time * 2) * 0.008 : 0)
        : 0;
    this.roll += (targetRoll - this.roll) * (1 - Math.exp(-dt * 8));
    let bob =
      s.headBob && !s.reduceMotion && this.grounded
        ? Math.sin(g.time * 11) * Math.min(0.035, horizontal * 0.004)
        : 0;
    g.camera.position.copy(this.pos);
    g.camera.position.y +=
      eyeHeight + bob - (s.cameraEffects && !s.reduceMotion ? this.landKick : 0);
    g.camera.rotation.set(
      this.pitch +
        this.recoil +
        (s.cameraEffects && !s.reduceMotion ? this.hurtKick * s.shake : 0),
      this.yaw,
      this.roll,
      "YXZ",
    );
    const impulse =
      s.cameraEffects && !s.reduceMotion
        ? Math.max(0, 1 - (g.time - this.lastDash) / 0.3) * 9
        : 0;
    const fov = this.ads
      ? WEAPONS[g.profile.data.weapon].zoom
      : s.fov +
        (i.held("sprint") &&
        horizontal > 7 &&
        s.cameraEffects &&
        !s.reduceMotion
          ? 4
          : 0) +
        impulse;
    g.camera.fov += (fov - g.camera.fov) * Math.min(1, dt * 16);
    g.camera.updateProjectionMatrix();
  }
}
