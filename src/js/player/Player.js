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
    this._upCheckOrigin = new T.Vector3();
    this._upDir = new T.Vector3(0, 1, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.height = 1.75;
    this.radius = 0.34;
    this.kills = 0;
    this.deaths = 0;
    this.isPlayer = true;
    this.team = "t";
    this.money = 800;
    this.armor = 0;
    this.helmet = false;
    this.hasDefuseKit = false;
    this.hasC4 = false;
    this.onLadder = null;
    this.adsFov = 38;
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
    this.onSurfSlope = false;
    this.surfNormal = null;
    this.crouching = false;
    this.freeFly = false;
    this.crouchBlend = 0;
    this._wantJump = false;
    this._lastPushIdx = -1;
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
    this.tempGravityMult = 1;
    this.tempGravityTimer = 0;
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
    if (modeRules.noGrapple || !modeRules.grappleRange) {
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
  _applyFriction(dt, friction, stopSpeed) {
    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (speed < 1e-4) {
      this.vel.x = 0;
      this.vel.z = 0;
      return;
    }
    const control = speed < stopSpeed ? stopSpeed : speed;
    const drop = control * friction * dt;
    const newSpeed = Math.max(0, speed - drop);
    const scale = newSpeed / speed;
    this.vel.x *= scale;
    this.vel.z *= scale;
  }
  _accelerate(wishDir, wishSpeed, accel, dt) {
    const curSpd = this.vel.x * wishDir.x + this.vel.z * wishDir.z;
    const addSpd = wishSpeed - curSpd;
    if (addSpd <= 0) return;
    const accelSpd = Math.min(accel * wishSpeed * dt, addSpd);
    this.vel.x += accelSpd * wishDir.x;
    this.vel.z += accelSpd * wishDir.z;
  }
  applyLook() {
    if (!this.alive) return;
    const g = this.game,
      i = g.input,
      s = g.profile.data.settings;
    if (!i.dx && !i.dy) return;
    const sense = 0.002 * s.sensitivity * (this.ads ? s.adsSensitivity : 1);
    this.yaw -= i.dx * sense;
    this.pitch = Math.max(
      -1.5,
      Math.min(1.5, this.pitch - i.dy * sense * (s.invertY ? -1 : 1)),
    );
    i.dx = 0;
    i.dy = 0;
  }
  syncCamera(dt) {
    if (!this.alive) return;
    const g = this.game,
      s = g.profile.data.settings;
    const isRealCs = !!g.world?.isRealCsCourse;
    const eyeHeight = isRealCs ? 1.22 - this.crouchBlend * 0.34 : 1.6;
    g.camera.position.copy(this.pos);
    g.camera.position.y +=
      eyeHeight - (s.cameraEffects && !s.reduceMotion ? this.landKick : 0);
    g.camera.rotation.set(
      this.pitch +
        this.recoil +
        (s.cameraEffects && !s.reduceMotion ? this.hurtKick * s.shake : 0),
      this.yaw,
      this.roll,
      "YXZ",
    );
    g.camera.updateProjectionMatrix();
  }
  update(dt) {
    const g = this.game,
      i = g.input,
      s = g.profile.data.settings;
    this.spawnProtection -= dt;
    if (!this.alive) {
      this.deathTimer -= dt;
      const age = g.time - this.deathAt;
      const isDef = getModeRules(g.match?.mode).defusal;
      const allies = isDef ? g.actors.filter((a) => a.alive && a !== this && a.team === this.team) : [];
      if (isDef && age >= 1.5 && allies.length) {
        g.spectatingC4 = null;
        if (i.tap("fire") || i.tap("jump") || i.tap("quickSwap")) {
          g.spectateIdx = ((g.spectateIdx || 0) + 1) % allies.length;
        }
        const ally = allies[(g.spectateIdx || 0) % allies.length];
        g.spectating = ally;
        const yaw = ally.group?.rotation?.y || 0;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const headOrigin = new T.Vector3(ally.pos.x, ally.pos.y + 1.58, ally.pos.z);
        const backDir = new T.Vector3(-fwdX, 0.28, -fwdZ).normalize();
        const wall = g.world?.cast?.(headOrigin, backDir, 2.8);
        const camDist = wall ? Math.max(0.4, wall.distance - 0.35) : 2.6;
        g.camera.position.copy(headOrigin).addScaledVector(backDir, camDist);
        const lookAt = ally.target?.alive
          ? new T.Vector3(ally.target.pos.x, ally.target.pos.y + 1.25, ally.target.pos.z)
          : new T.Vector3(ally.pos.x + fwdX * 14, ally.pos.y + 1.4, ally.pos.z + fwdZ * 14);
        g.camera.lookAt(lookAt);
        g.camera.fov += (s.fov - g.camera.fov) * Math.min(1, dt * 10);
        g.camera.updateProjectionMatrix();
        return;
      }
      const c4 = g.utility?.c4Planted;
      if (isDef && age >= 1.5 && this.team === "t" && c4 && !c4.exploded) {
        g.spectating = null;
        g.spectatingC4 = c4;
        const ang = g.time * 0.28;
        const c4Origin = new T.Vector3(c4.pos.x, c4.pos.y + 0.65, c4.pos.z);
        const camDir = new T.Vector3(Math.cos(ang), 0.52, Math.sin(ang)).normalize();
        const wall = g.world?.cast?.(c4Origin, camDir, 3.8);
        const camDist = wall ? Math.max(0.8, wall.distance - 0.4) : 3.4;
        g.camera.position.copy(c4Origin).addScaledVector(camDir, camDist);
        g.camera.lookAt(c4.pos.x, c4.pos.y + 0.15, c4.pos.z);
        g.camera.fov += (s.fov - g.camera.fov) * Math.min(1, dt * 10);
        g.camera.updateProjectionMatrix();
        return;
      }
      g.spectating = null;
      g.spectatingC4 = null;
      if (this.deathFrom && !s.reduceMotion) {
        const t = Math.min(1, age / 0.65);
        g.camera.position.copy(this.deathFrom);
        g.camera.position.y -= t * 0.85;
        g.camera.lookAt(this.deathLook);
        g.camera.rotateZ(Math.sin(t * Math.PI * 0.5) * 0.15);
        g.camera.fov += (72 - g.camera.fov) * (1 - Math.exp(-dt * 3));
        g.camera.updateProjectionMatrix();
      }
      if (this.deathTimer <= 0 && !isDef && (g.match.phase === "warmup" || !["duel", "survival"].includes(g.match.mode))) g.respawn(this);
      return;
    }
    g.spectating = null;
    this.applyLook();
    if (this.freeFly || g.ui?.buyMenuOpen || g.cheatMenuOpen) {
      if (g.ui?.buyMenuOpen || g.cheatMenuOpen) {
        this.vel.x = 0; this.vel.z = 0;
        this.syncCamera(dt);
        return;
      }
      this.ads = false;
      this.gliding = false;
      this.anchor = null;
      this.grappleState = "idle";
      this.vel.set(0, 0, 0);
      const front = (i.held("forward") ? 1 : 0) - (i.held("back") ? 1 : 0);
      const side = (i.held("right") ? 1 : 0) - (i.held("left") ? 1 : 0);
      const vert = (i.held("jump") ? 1 : 0) - (i.held("glide") ? 1 : 0);
      const flyMult = g.cheats?.flySpeed ?? 1;
      const flySpeed = (g.world?.isRealCsCourse ? 20 : 12) * flyMult * (i.held("sprint") ? 2.4 : 1.0);
      if (front || side || vert) {
        g.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
        g.camera.getWorldDirection(this.pull).normalize();
        const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
        this.wish.set(
          this.pull.x * front + rx * side,
          this.pull.y * front + vert,
          this.pull.z * front + rz * side,
        );
        if (this.wish.lengthSq() > 1e-6) {
          this.wish.normalize();
          this.pos.addScaledVector(this.wish, flySpeed * dt);
        }
      }
      const eyeHeightFly = g.world?.isRealCsCourse ? 1.22 : 1.6;
      g.camera.position.copy(this.pos);
      g.camera.position.y += eyeHeightFly;
      g.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
      g.camera.fov += (s.fov - g.camera.fov) * Math.min(1, dt * 16);
      g.camera.updateProjectionMatrix();
      return;
    }
    if (g.match?.phase === "freeze" || g.weapon?.isPlanting) {
      this.vel.set(0, 0, 0);
      this.syncCamera(dt);
      return;
    }
    this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.wish.set(0, 0, 0);
    const front = (i.held("forward") ? 1 : 0) - (i.held("back") ? 1 : 0),
      side = (i.held("right") ? 1 : 0) - (i.held("left") ? 1 : 0);
    const hasWish = front !== 0 || side !== 0;
    if (hasWish) {
      this.wish
        .set(
          this.forward.x * front + Math.cos(this.yaw) * side,
          0,
          this.forward.z * front - Math.sin(this.yaw) * side,
        )
        .normalize();
    }

    const modeRules = getModeRules(g.match?.mode);
    const isRealCs = !!g.world?.isRealCsCourse;
    const isDefusal = !!(modeRules.defusal || g.world?.isRealDefusalMap);
    const isSurfNow = !!(modeRules.surfSlide || g.world?.isSurfMap);
    const isBhopNow = !!(modeRules.autoBhop || g.world?.isBhopMap || g.world?.isSurfMap);
    const isMatchBhop = !isRealCs && (isDefusal || g.match?.mode === "deathmatch");
    const airStrafeNow = !!(modeRules.airStrafe || isRealCs || isMatchBhop || g.world?.isSurfMap || g.world?.isBhopMap);
    this.surfSlide = isSurfNow;

    // CS Surf / Bhop & CS2 Defusal: Ctrl acts as authentic CS Crouch instead of Glide
    const wantCrouch = !!((isRealCs || isDefusal) && modeRules.noGlide && i.held("glide"));
    if (wantCrouch) {
      this.crouching = true;
    } else if (this.crouching) {
      // Check headroom before standing back up
      this._upCheckOrigin.set(this.pos.x, this.pos.y + 0.9, this.pos.z);
      const ceilHit = g.world.cast(this._upCheckOrigin, this._upDir, 0.52);
      if (!ceilHit) this.crouching = false;
    }
    this.crouchBlend += ((this.crouching ? 1 : 0) - this.crouchBlend) * Math.min(1, dt * 16);
    const standHeight = isRealCs ? 1.36 : 1.75;
    const crouchHeight = isRealCs ? 1.00 : 1.24;
    this.height = this.crouching ? crouchHeight : standHeight;
    this.radius = isRealCs ? 0.30 : 0.32;
    const eyeHeight = isRealCs
      ? 1.22 - this.crouchBlend * 0.34
      : 1.60 - this.crouchBlend * 0.42;

    const speedMult = g.cheats?.speed ?? 1;
    const jumpMult = g.cheats?.jump ?? 1;
    const gravMult = g.cheats?.gravity ?? 1;
    const activeWepId = g.weapon.getActiveWeaponId?.() || g.profile.data.weapon;
    const activeWep = WEAPONS[activeWepId] || WEAPONS.ak47;
    const cs2Mobility = (g.weapon.melee || g.weapon.activeSlot >= 4) ? 1.0 : (activeWep?.mobility ?? 0.90);
    const normalSpeed =
      (isDefusal
        ? (i.held("sprint") ? C.WALK_SPEED : C.PLAYER_SPEED)
        : (i.held("sprint") && !this.ads ? C.SPRINT_SPEED : C.PLAYER_SPEED)) *
      cs2Mobility *
      (g.match?.upgrades?.speed || 1) *
      speedMult *
      (this.crouching && isDefusal ? 0.42 : 1) *
      (this.ads ? 0.56 : 1);
    const csBaseSpeed = (g.weapon.melee ? 5.05 : 4.85) * speedMult * (i.held("sprint") ? 1.08 : 1.0);
    const moveSpeed = isRealCs
      ? csBaseSpeed * (this.crouching && this.grounded ? 0.55 : 1.0)
      : normalSpeed;

    this.dashTime = Math.max(0, this.dashTime - dt);
    const autoBhopNow = !!((isBhopNow || isMatchBhop) && i.held("jump") && this.grounded);

    // Jump input & coyote
    this.coyote = this.grounded ? C.COYOTE : Math.max(0, this.coyote - dt);
    const jumpPressed = i.tap("jump") || ((isBhopNow || isMatchBhop) && i.held("jump"));
    this.jumpBuffer = jumpPressed ? C.JUMP_BUFFER : Math.max(0, this.jumpBuffer - dt);
    const willJump = this.jumpBuffer > 0 && this.coyote > 0;
    this._wantJump = willJump || autoBhopNow;

    if (this.grounded && !willJump && !autoBhopNow) {
      const keepMomentum = this.dashTime > 0 || this.anchor || g.time < this.momentumUntil;
      if (isRealCs) {
        // Authentic Source Engine CS:S ground friction (sv_friction 4.2, sv_stopspeed 80u, sv_accelerate 10)
        this._applyFriction(dt, 4.2, 1.52);
        if (hasWish) this._accelerate(this.wish, moveSpeed, 10.0, dt);
      } else {
        // Crisp tactical FPS ground control (stops cleanly without ice slide; preserves dash/grapple momentum briefly)
        this._applyFriction(dt, keepMomentum ? 1.8 : 8.5, 2.2);
        if (hasWish) this._accelerate(this.wish, moveSpeed, keepMomentum ? 3.0 : 14.0, dt);
      }
    } else if (!this.grounded && hasWish) {
      if (isRealCs || isBhopNow || isSurfNow) {
        // Authentic 100-tick CS:S / CS:GO Surf & Auto-Bhop PM_AirAccelerate (gamemovement.cpp)
        const wishCap = isSurfNow ? 0.65 : 0.69;
        const airAccel = isSurfNow ? 150 : 1000;
        const airWishSpeed = isRealCs ? 4.95 : moveSpeed;
        const curSpd = this.vel.x * this.wish.x + this.vel.z * this.wish.z;
        const addSpd = wishCap - curSpd;
        if (addSpd > 0) {
          const accelSpd = Math.min(airAccel * airWishSpeed * dt, addSpd);
          this.vel.x += accelSpd * this.wish.x;
          this.vel.z += accelSpd * this.wish.z;
        }
      } else if (isMatchBhop) {
        // Smooth CS2 match air-strafe (gentle airAccel for natural bhop curves)
        const wishCap = 0.62;
        const airAccel = 26;
        const curSpd = this.vel.x * this.wish.x + this.vel.z * this.wish.z;
        const addSpd = wishCap - curSpd;
        if (addSpd > 0) {
          const accelSpd = Math.min(airAccel * moveSpeed * dt, addSpd);
          this.vel.x += accelSpd * this.wish.x;
          this.vel.z += accelSpd * this.wish.z;
        }
      } else {
        // Normal maps: responsive bounded air control (can steer/adjust in mid-air up to moveSpeed,
        // NEVER phantom-accelerating to 30 m/s just from holding W in the air!)
        const curH = Math.hypot(this.vel.x, this.vel.z);
        const airCap = Math.max(moveSpeed, curH);
        const targetVx = this.wish.x * moveSpeed;
        const targetVz = this.wish.z * moveSpeed;
        const steer = Math.min(1, C.AIR_CONTROL * 0.65 * dt);
        if (curH <= moveSpeed * 1.05) {
          this.vel.x += (targetVx - this.vel.x) * steer;
          this.vel.z += (targetVz - this.vel.z) * steer;
        } else {
          // Preserve high momentum from dash/grapple/jump pad while allowing gentle directional steering
          this.vel.x += this.wish.x * moveSpeed * 1.6 * dt;
          this.vel.z += this.wish.z * moveSpeed * 1.6 * dt;
          const nextH = Math.hypot(this.vel.x, this.vel.z);
          if (nextH > airCap) {
            const sCap = airCap / nextH;
            this.vel.x *= sCap;
            this.vel.z *= sCap;
          }
        }
      }
    }

    if (willJump) {
      this.vel.y = (isRealCs ? 5.86 : C.JUMP_FORCE) * jumpMult;
      if ((isBhopNow || isMatchBhop) && hasWish) {
        const curH = Math.hypot(this.vel.x, this.vel.z);
        const cap = isRealCs ? 24 : (isMatchBhop ? 7.5 : 18);
        if (curH < (isRealCs ? 6.4 : (isMatchBhop ? 5.6 : 9.0))) {
          const kick = isRealCs ? 0.65 : (isMatchBhop ? 0.45 : 1.1);
          this.vel.x += this.wish.x * kick;
          this.vel.z += this.wish.z * kick;
        } else if (curH < cap) {
          const mul = isMatchBhop ? 1.038 : 1.028;
          this.vel.x *= mul;
          this.vel.z *= mul;
        }
      }
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.grounded = false;
      g.audio.play("jump");
      g.action("jump");
    }

    const horizontal = Math.hypot(this.vel.x, this.vel.z);
    const maxSpeed = (isRealCs
      ? 68
      : airStrafeNow
        ? 44
        : this.anchor || g.time < this.momentumUntil || this.dashTime > 0
          ? 38
          : 28) * Math.max(1, speedMult);
    if (horizontal > maxSpeed) {
      this.vel.x *= maxSpeed / horizontal;
      this.vel.z *= maxSpeed / horizontal;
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

    // Apply authentic CS trigger_push booster volumes with full player AABB overlap (catches thin floor boosters!)
    if (g.world?.csPushes?.length) {
      const pMinX = this.pos.x - this.radius,
        pMaxX = this.pos.x + this.radius;
      const pMinY = this.pos.y,
        pMaxY = this.pos.y + this.height;
      const pMinZ = this.pos.z - this.radius,
        pMaxZ = this.pos.z + this.radius;
      for (let pi = 0; pi < g.world.csPushes.length; pi++) {
        const pv = g.world.csPushes[pi];
        if (pv.enabled === false) continue;
        if (
          pMaxX >= pv.minX &&
          pMinX <= pv.maxX &&
          pMaxY >= pv.minY &&
          pMinY <= pv.maxY &&
          pMaxZ >= pv.minZ &&
          pMinZ <= pv.maxZ
        ) {
          if (pv.minVel) {
            if (this._lastPushIdx !== pi) {
              g.audio.play("dash", 0.5);
              this._lastPushIdx = pi;
            }
            if (pv.minVel.x < 0) this.vel.x = Math.min(this.vel.x, pv.minVel.x);
            else if (pv.minVel.x > 0) this.vel.x = Math.max(this.vel.x, pv.minVel.x);
            if (pv.minVel.y > 0) {
              this.vel.y = Math.max(this.vel.y, pv.minVel.y);
              this.grounded = false;
              this._wantJump = true;
            } else if (pv.minVel.y < 0) {
              this.vel.y = Math.min(this.vel.y, pv.minVel.y);
            }
            if (pv.minVel.z < 0) this.vel.z = Math.min(this.vel.z, pv.minVel.z);
            else if (pv.minVel.z > 0) this.vel.z = Math.max(this.vel.z, pv.minVel.z);
          } else if (pv.once) {
            if (this._lastPushIdx !== pi) {
              this.vel.add(pv.push);
              this._lastPushIdx = pi;
            }
          } else {
            const pLen = pv.push.length();
            if (pLen > 1e-4) {
              const along = this.vel.dot(pv.push) / pLen;
              if (along < pLen * 1.15) {
                this.vel.addScaledVector(pv.push, dt * 1.8);
              }
            }
          }
          if (pv.push.y > 1.5 || (pv.minVel && pv.minVel.y > 1.5)) this.grounded = false;
        } else if (this._lastPushIdx === pi) {
          this._lastPushIdx = -1;
        }
      }
    }

    if (this.tempGravityTimer > 0) {
      this.tempGravityTimer = Math.max(0, this.tempGravityTimer - dt);
      if (this.tempGravityTimer === 0) this.tempGravityMult = 1;
    }
    if (g.world?.csGravityPads?.length) {
      const pMinX = this.pos.x - this.radius,
        pMaxX = this.pos.x + this.radius;
      const pMinZ = this.pos.z - this.radius,
        pMaxZ = this.pos.z + this.radius;
      for (const gp of g.world.csGravityPads) {
        if (
          pMaxX >= gp.minX &&
          pMinX <= gp.maxX &&
          this.pos.y >= gp.minY &&
          this.pos.y <= gp.maxY &&
          pMaxZ >= gp.minZ &&
          pMinZ <= gp.maxZ
        ) {
          if (this.tempGravityTimer <= 0) {
            g.audio.play("dash", 0.38);
          }
          this.tempGravityMult = gp.gravityMult;
          this.tempGravityTimer = gp.duration;
        }
      }
    }

    this.gliding =
      !modeRules.noGlide &&
      i.held("glide") &&
      !this.grounded &&
      this.vel.y < 0 &&
      !g.world.isVoidFall(this.pos);
    const baseGravity = isRealCs ? 15.24 : C.GRAVITY;
    const activeTempGrav = this.tempGravityTimer > 0 ? this.tempGravityMult : 1;
    const effGravity =
      (this.gliding ? C.GLIDE_GRAVITY : baseGravity) *
      (g.match?.options.modifier === "lowGravity" ? 0.5 : 1) *
      gravMult *
      activeTempGrav;

    // Source Engine exact midpoint gravity (StartGravity -> Move -> FinishGravity)
    this.vel.y -= effGravity * 0.5 * dt;
    if (this.gliding) {
      this.vel.y = Math.max(-C.GLIDE_SPEED, this.vel.y);
      g.action("glide");
    }
    if (i.held("sprint") && hasWish) g.action("sprint");

    const wasGrounded = this.grounded;
    // CS2 Ladder climbing (Nuke, Mirage, Vertigo, Cache)
    this.onLadder = null;
    if (!isRealCs && g.world?.ladders?.length) {
      for (const l of g.world.ladders) {
        const minX = l.min ? l.min[0] : Math.min(l.top[0], l.bottom[0]);
        const maxX = l.max ? l.max[0] : Math.max(l.top[0], l.bottom[0]);
        const minY = l.min ? l.min[1] : Math.min(l.top[1], l.bottom[1]);
        const maxY = l.max ? l.max[1] : Math.max(l.top[1], l.bottom[1]);
        const minZ = l.min ? l.min[2] : Math.min(l.top[2], l.bottom[2]);
        const maxZ = l.max ? l.max[2] : Math.max(l.top[2], l.bottom[2]);
        if (
          this.pos.x >= minX - 0.55 && this.pos.x <= maxX + 0.55 &&
          this.pos.z >= minZ - 0.55 && this.pos.z <= maxZ + 0.55 &&
          this.pos.y >= minY - 0.35 && this.pos.y <= maxY + 0.25
        ) {
          this.onLadder = l;
          break;
        }
      }
    }
    let impact = 0;
    if (this.onLadder) {
      const climbDir = front !== 0 ? front * (this.pitch < -0.35 ? -1 : 1) : 0;
      this.vel.y = climbDir * 4.4;
      this.vel.x *= 0.6;
      this.vel.z *= 0.6;
      if (i.tap("jump")) {
        this.vel.x = this.onLadder.normal.x * 5.2;
        this.vel.z = this.onLadder.normal.z * 5.2;
        this.vel.y = 5.5;
        this.onLadder = null;
      }
      impact = g.world.physics.move(this, dt);
    } else {
      impact = g.world.physics.move(this, dt);
    }

    if (!this.grounded && !this.onLadder) {
      this.vel.y -= effGravity * 0.5 * dt;
      if (this.gliding) this.vel.y = Math.max(-C.GLIDE_SPEED, this.vel.y);
    }

    if (this.grounded && !wasGrounded && impact < -3) {
      this.landKick = Math.min(0.17, -impact * 0.008);
      if (!(isDefusal && i.held("sprint"))) g.audio.play("land", Math.min(1, -impact / 15));
      g.effects.burst(this.pos, 0xc2d4c8, 6, 2, 0.3, 6);
    }
    if (this.grounded && horizontal > 3.6 && !(isDefusal && i.held("sprint"))) {
      this.stepClock += dt * horizontal;
      if (this.stepClock > 3.1) {
        this.stepClock = 0;
        g.audio.play("step", 0.65);
      }
    }
    const rules = getModeRules(g.match?.mode);
    if (!rules.defusal && C.HEALTH_REGEN_RATE > 0 && this.hp < 100 && g.time - this.lastHurt > C.HEALTH_REGEN_DELAY)
      this.hp = Math.min(100, this.hp + dt * C.HEALTH_REGEN_RATE);
    if (this.grounded) {
      this.airDash = false;
      if (g.match?.phase === "playing" && g.match.options.modifier === "hotFloor" && this.pos.y < 0.4) g.damage(this, dt * 14, null, "floor", 0);
      if (impact < -18)
        g.damage(this, Math.round((-impact - 18) * 4), null, "fall", 0);
    }
    if (this.padCD <= 0)
      for (const p of g.world.pads)
        if (
          (this.pos.x - p.x) * (this.pos.x - p.x) + (this.pos.z - p.z) * (this.pos.z - p.z) < (p.radius ?? 1.7) * (p.radius ?? 1.7) &&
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
          this.momentumUntil = g.time + 0.85;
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
          if (g.world.isRealCsCourse) {
            const st = g.world.csStages?.[g.match.currentStage || 0] || g.world.csStages?.[0];
            const back = st?.dest || g.world.courseSpawn || g.world.spawns[0];
            this.pos.copy(back);
            this.vel.set(0, 0, 0);
            this.yaw = st?.yaw ?? g.world.courseYaw ?? 0;
            this.grounded = false;
            this.onSurfSlope = false;
            this.crouching = false;
            this._lastPushIdx = -1;
            this.tempGravityTimer = 0;
            this.tempGravityMult = 1;
          } else {
            const cpIdx = Math.max(0, (g.match.checkpoint || 0) - 1);
            const back = g.match.checkpoint > 0 && g.world.checkpoints?.[cpIdx]
              ? g.world.checkpoints[cpIdx].p.clone()
              : (g.world.courseSpawn || g.world.spawns[0]).clone();
            this.pos.copy(back);
            this.vel.set(0, 0, 0);
          }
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
      ? (this.adsFov || activeWep?.zoom || 34)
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
