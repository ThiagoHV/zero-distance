import * as T from "../../vendor/three.module.js";
import { DIFFICULTIES, WEAPONS } from "../config.js";
import { getModeRules } from "../systems/Rules.js";
import { SC_GUN_CATALOG, SC_UTILITY_CATALOG } from "../weapons/guns/ScCsgoGunCatalog.js";
import { consumeGrenade, defaultPistolForTeam } from "../modes/Economy.js";
import { buildCsOperator } from "./CsOperatorMesh.js";

const NAMES = [
  "KITE", "VANTA", "ECHO", "FLINT", "NOVA", "ROOK", "SABLE", "AXIS", "IRIS", "GHOST",
  "EMBER", "ORBIT", "JOLT", "VALE", "RIFT", "DUNE", "FABLE", "ONYX", "TRACE", "LUMEN",
];
const personalities = ["AGGRESSIVE", "CAMPER", "MOBILE", "CAUTIOUS", "FLANKER", "SHARPSHOOTER"];

export class Bot {
  constructor(g, index, difficulty, training = false, team = "t") {
    Object.assign(this, {
      g,
      index,
      difficulty,
      training,
      team,
      isBot: true,
      name: NAMES[index % NAMES.length],
      personality: personalities[index % 6],
      targetType: index % 7,
      weapon: ["ak47", "m4a4", "ssg08"][index % 3],
      primary: null,
      pistol: defaultPistolForTeam(team),
      grenades: [],
      money: 800,
      armor: 0,
      helmet: false,
      hasDefuseKit: false,
      hasC4: false,
      blindLeft: 0,
      plantClock: 0,
      defuseClock: 0,
      grenadeCD: 3 + index * 0.4,
      siteAssign: index % 2,
      height: 1.75,
      radius: 0.32,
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
    this.skill = { aimGain: 0, reactGain: 0, sprayGain: 0, burstCount: 0 };
    this.persona = ["entry", "support", "roamer", "anchor", "lurker"][index % 5];
    this._soloGoal = null;
    this._soloUntil = 0;
    this.holdingAngle = false;
    this.utilThrowCooldown = 0;
    this._progPos = new T.Vector3();
    this._progTimer = 0;
    this._recoverGoal = null;
    this._recoverUntil = 0;
    this._steerDir = new T.Vector3();
    this._steerOrigin = new T.Vector3();
    this._aimTrackPos = new T.Vector3();
    this._lastGoal = new T.Vector3();
    this._pixelYaw = null;
    this._ikTarget = new T.Vector3();
    this._ikPole = new T.Vector3();
    this._avoidTimer = 0;
    this._avoidDir = new T.Vector3();
    this._bhopCastTimer = 0;
    this._duelPhase = "STOP_BURST";
    this._duelTimer = 0;
    this._crouchCommitUntil = 0;
    this._clearAhead = false;
    this._animSkip = false;
    this.knifeOut = false;
    this.bhopping = false;
    this._pistolAmmo = null;
    this._primaryAmmo = null;
    const rig = buildCsOperator({
      team: training ? "t" : team,
      facingNegZ: true,
      castShadow: true,
      tagActor: this,
      hitMeshesOut: this.meshes,
      perInstanceBodyMat: true,
    });
    this.op = rig;
    this.mat = rig.uniformMat;
    this.visorMat = rig.visorMat;
    this.dark = g.visorMaterial;
    this.torso = rig.torso;
    this.head = rig.head;
    this.limbs = [rig.legL, rig.armL, rig.legR, rig.armR];
    this.group.add(rig.root);

    // Pose arms holding tactical rifle in combat-ready aim forward (-Z inside root)
    rig.armL.rotation.set(-0.62, 0.25, 0.15);
    rig.elbowL.rotation.set(-0.65, 0.35, 0);
    rig.armR.rotation.set(-0.55, -0.15, -0.12);
    rig.elbowR.rotation.set(-0.78, -0.25, 0);

    this.rifle = new T.Group();
    this.rifle.position.set(-0.04, 1.24, 0.30);
    rig.body.add(this.rifle);
    const part = (parent, x, y, z, w, h, d, material = this.dark) => {
      const m = new T.Mesh(g.botGeometry, material);
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      m.castShadow = false;
      parent.add(m);
      return m;
    };
    part(this.rifle, 0, 0, 0.10, 0.065, 0.095, 0.56, this.dark);
    part(this.rifle, 0, 0.07, 0.06, 0.045, 0.055, 0.20, this.dark);
    part(this.rifle, 0, 0.01, 0.44, 0.032, 0.032, 0.34, this.dark);
    this.glint = part(this.rifle, 0, 0.07, 0.17, 0.055, 0.045, 0.015, g.botGlow);
    this.glint.visible = false;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(6), 3));
    this.laser = new T.Line(
      geo,
      new T.LineBasicMaterial({ color: 0xffbc8b, transparent: true, opacity: 0.24, depthWrite: false }),
    );
    this.laser.visible = false;
    g.scene.add(this.laser);
    g.scene.add(this.group);
    if (g.hitMeshes && this.meshes.length) g.hitMeshes.push(...this.meshes);
    this.reset(g.world.safeSpawn(g.actors, [], team));
  }

  applyTeamAppearance() {
    if (this.training) return;
    this.op?.setTeamColors?.(this.team);
  }

  syncActiveWeapon() {
    if (this.primary && WEAPONS[this.primary]) this.weapon = this.primary;
    else if (this.pistol && WEAPONS[this.pistol]) this.weapon = this.pistol;
    else this.weapon = defaultPistolForTeam(this.team);
    this.ammo = WEAPONS[this.weapon]?.mag || 20;
    this._primaryAmmo = this.primary ? (WEAPONS[this.primary]?.mag || 30) : 0;
    this._pistolAmmo = WEAPONS[this.pistol || defaultPistolForTeam(this.team)]?.mag || 12;
    this.knifeOut = false;
  }

  _manageWeaponAndPickups(goal) {
    const g = this.g;
    // 1. Pick up better dropped weapon on the ground if safe
    if (g.utility?.nearestPickup && (!this.target || this.pos.distanceTo(this.target.pos) > 12)) {
      const drop = g.utility.nearestPickup(this.pos, 2.6);
      if (drop && WEAPONS[drop.weaponId]) {
        const dropSpec = WEAPONS[drop.weaponId];
        const curPrimaryPrice = this.primary && WEAPONS[this.primary] ? WEAPONS[this.primary].price : 0;
        const curPistolPrice = this.pistol && WEAPONS[this.pistol] ? WEAPONS[this.pistol].price : 0;
        if (dropSpec.slot === 1 && (!this.primary || dropSpec.price > curPrimaryPrice + 200)) {
          if (this.primary) {
            g.utility.dropWeapon(this.primary, this._primaryAmmo ?? 20, 60, this.pos, new T.Vector3());
          }
          g.utility.takePickup(drop);
          this.primary = drop.weaponId;
          this._primaryAmmo = drop.ammo || dropSpec.mag;
          this.weapon = this.primary;
          this.ammo = this._primaryAmmo;
          this.reloadLeft = 0;
          this.knifeOut = false;
        } else if (dropSpec.slot === 2 && dropSpec.price > curPistolPrice + 100) {
          g.utility.takePickup(drop);
          this.pistol = drop.weaponId;
          this._pistolAmmo = drop.ammo || dropSpec.mag;
          if (!this.primary) {
            this.weapon = this.pistol;
            this.ammo = this._pistolAmmo;
            this.reloadLeft = 0;
          }
        }
      }
    }

    // 2. Mid-round smart weapon switching:
    // - Switch to pistol immediately if primary mag hits 0 during a duel
    if (this.target?.alive && this.weapon === this.primary && this.ammo <= 0 && this.pistol) {
      const dist = this.pos.distanceTo(this.target.pos);
      if (dist < 26 && (this._pistolAmmo ?? 1) > 0) {
        this._primaryAmmo = 0;
        this.weapon = this.pistol;
        this.ammo = this._pistolAmmo ?? (WEAPONS[this.pistol]?.mag || 12);
        this.reloadLeft = 0;
        this.knifeOut = false;
        return;
      }
    }

    // - Pull out knife for speed when rotating long distance without enemies nearby
    const distGoal = goal ? this.pos.distanceTo(goal) : 0;
    const wantKnife =
      !this.target &&
      !this.holdingAngle &&
      this.state !== "SEARCH" &&
      this.reloadLeft <= 0 &&
      distGoal > 26 &&
      this.hp > 35;
    if (wantKnife) {
      this.knifeOut = true;
    } else if (this.knifeOut && (this.target || this.state === "SEARCH" || distGoal < 18 || this.holdingAngle)) {
      this.knifeOut = false;
      // Switch back to primary if we have ammo
      if (this.primary && (this._primaryAmmo ?? 1) > 0) {
        this.weapon = this.primary;
        this.ammo = this._primaryAmmo ?? (WEAPONS[this.primary]?.mag || 30);
      }
    }
    if (this.rifle) this.rifle.visible = !this.knifeOut;
  }

  reset(pos, yaw = null) {
    this.pos.copy(pos);
    this.vel.set(0, 0, 0);
    this.applyTeamAppearance();
    this.syncActiveWeapon();
    Object.assign(this, {
      hp: 100,
      alive: true,
      state: "PATROL",
      target: null,
      node: null,
      tick: 0.1 + (this.index % 10) * 0.02,
      shootCD: 0.6,
      reloadLeft: 0,
      memoryTime: 0,
      lastSeen: null,
      aimTime: 0,
      dashCD: 0,
      grappleCD: 0,
      spawnProtection: this.g.match?.defusal ? 0 : 1.5,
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
      blindLeft: 0,
      plantClock: 0,
      defuseClock: 0,
      _fakedThisBomb: false,
      _baitUntil: 0,
      _fakeTapClock: 0,
      holdingAngle: false,
      _progTimer: 0,
      _recoverGoal: null,
      _recoverUntil: 0,
      _duelPhase: "STOP_BURST",
      _cover: null,
      _coverCD: 0,
      _duelTimer: 0,
      _crouchCommitUntil: 0,
    });
    this._progPos.copy(this.pos);
    if (this.skill) this.skill.burstCount = 0;
    this.path = [];
    this.shotPoint.set(0, 0, 0);
    this.group.visible = true;
    this.group.scale.setScalar(1);
    this.group.rotation.set(0, yaw ?? 0, 0);
    this.group.position.copy(this.pos);
    this.mat.opacity = 1;
    this.mat.emissiveIntensity = 0;
    this.mat.transparent = false;
    this.mat.depthWrite = true;
    this.laser.visible = false;
    this.glint.visible = false;
  }

  _findDuelCover() {
    const g = this.g, t = this.target;
    if (!t?.alive || !g.world?.visible) return null;
    const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    const fx = dx / len, fz = dz / len, sx = -fz, sz = fx;
    const tEye = new T.Vector3(t.pos.x, t.pos.y + 1.55, t.pos.z);
    const cands = [[1, 0], [-1, 0], [1, -0.8], [-1, -0.8], [0, -1], [1.7, -0.3], [-1.7, -0.3]];
    const start = Math.floor(g.random() * cands.length);
    const R = 2.3;
    const p = new T.Vector3(), a = new T.Vector3();
    for (let i = 0; i < cands.length; i++) {
      const c = cands[(start + i) % cands.length];
      p.set(this.pos.x + sx * c[0] * R + fx * c[1] * R, this.pos.y, this.pos.z + sz * c[0] * R + fz * c[1] * R);
      a.set(p.x, p.y + 1.6, p.z);
      if (g.world.visible(tEye, a)) continue;
      a.y = p.y + 0.9;
      if (g.world.visible(tEye, a)) continue;
      if (!this._canWalkDirect(this.pos, p)) continue;
      return p.clone();
    }
    return null;
  }

  _duelFlash() {
    const g = this.g;
    if (this.grenadeCD > 0 || !this.grenades?.length || !g.utility || !this.target?.alive) return false;
    if (!this.grenades.find((gr) => gr.id === "flashbang")) return false;
    if (!consumeGrenade(this.grenades, "flashbang")) return false;
    this.grenadeCD = 5 + g.random() * 3;
    this.throwAnimLeft = 0.48;
    this.eye.copy(this.pos);
    this.eye.y += 1.38;
    const tDir = this.target.pos.clone().sub(this.eye).normalize();
    tDir.y += 0.24;
    g.utility.throwGrenade(this, "flashbang", this.eye.clone().addScaledVector(tDir, 0.5), tDir.normalize(), 19.5);
    return true;
  }

  // Step behind a wall/corner, optionally pop-flash, then shoulder-peek 2-3 times (real player duel behavior)
  _beginCover(dist, pro) {
    const g = this.g;
    const pos = this._findDuelCover();
    if (!pos) {
      this._coverCD = g.time + 1.5;
      return false;
    }
    const flashed = dist > 5 && dist < 30 && g.random() < 0.55 + pro * 0.3 && this._duelFlash();
    const hold = flashed ? 1.05 : 0.8 + g.random() * 0.55 - pro * 0.15;
    this._cover = {
      pos,
      peekPos: this.pos.clone(),
      phase: "HIDE",
      until: g.time + hold,
      expire: g.time + 9,
      peeks: 0,
      maxPeeks: 2 + (g.random() < 0.4 + pro * 0.3 ? 1 : 0),
      flashed,
      rethink: 0,
    };
    this._coverCD = g.time + 7;
    return true;
  }

  _canWalkDirect(fromPos, toPos) {
    const g = this.g;
    if (!g.world?.visible || !g.world?.cast) return false;
    if (Math.abs(toPos.y - fromPos.y) > 0.85) return false;
    const d = fromPos.distanceTo(toPos);
    if (d > 20 || d < 0.5) return d < 0.5;
    const a = new T.Vector3(fromPos.x, fromPos.y + 0.95, fromPos.z);
    const b = new T.Vector3(toPos.x, toPos.y + 0.95, toPos.z);
    if (!g.world.visible(a, b)) return false;
    a.y = fromPos.y + 0.45;
    b.y = toPos.y + 0.45;
    if (!g.world.visible(a, b)) return false;
    // Also verify solid floor at midpoint so we never shortcut over a gap/pit
    const mid = new T.Vector3((fromPos.x + toPos.x) * 0.5, Math.max(fromPos.y, toPos.y) + 0.8, (fromPos.z + toPos.z) * 0.5);
    const floor = g.world.cast(mid, new T.Vector3(0, -1, 0), 2.4);
    return !!(floor && floor.normal?.y > 0.55);
  }

  chooseRoute(goal) {
    if (!goal) return;
    this._lastGoal.copy(goal);
    if (this.g.world?.findNavPath) {
      const pts = this.g.world.findNavPath(this.pos, goal);
      this.path = pts.map((p) => ({ pos: p }));
    } else {
      this.path = this.g.world.route(this.pos, goal);
    }
    // Verified string-pulling: only skip intermediate nodes if a straight walkable line is 100% clear
    while (this.path.length > 1 && this._canWalkDirect(this.pos, this.path[1].pos)) {
      this.path.shift();
    }
    this.node = this.path.shift() || null;
    this.routeTime = this.g.time + 5.2 + this.g.random() * 1.8;
  }

  _pickOpenPixelYaw() {
    const g = this.g;
    if (!g.world?.cast) return this.group.rotation.y;
    const eye = this.eye;
    let bestYaw = this.group.rotation.y;
    let bestScore = -1;
    const prioTarget = g.utility?.c4Planted?.pos || g.aiAdaptive?.lastContact?.pos || null;
    const dir = new T.Vector3();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      dir.set(-Math.sin(a), 0, -Math.cos(a));
      const hit = g.world.cast(eye, dir, 24);
      const openDist = hit ? hit.distance : 24;
      if (openDist < 4.0) continue; // Never stare at a nearby wall or crate
      let score = openDist;
      if (prioTarget) {
        const toPrio = Math.atan2(this.pos.x - prioTarget.x, this.pos.z - prioTarget.z);
        const align = Math.cos(a - toPrio);
        score += align * 10;
      }
      if (score > bestScore) {
        bestScore = score;
        bestYaw = a;
      }
    }
    return bestYaw;
  }

  _snapToNav(pos) {
    const areas = this.g.world?.navAreas;
    if (!areas?.length || !pos) return pos;
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < areas.length; i++) {
      const c = areas[i].center;
      const dy = Math.abs(c[1] - pos.y);
      if (dy > 3.5) continue;
      const d = (c[0] - pos.x) ** 2 + (c[2] - pos.z) ** 2 + dy * dy * 3;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best ? new T.Vector3(best[0], best[1], best[2]) : pos;
  }

  _pickRecoverGoal() {
    const areas = this.g.world?.navAreas;
    if (areas?.length) {
      const cands = [];
      for (let i = 0; i < areas.length; i++) {
        const c = areas[i].center;
        if (Math.abs(c[1] - this.pos.y) > 2.6) continue;
        const d2 = (c[0] - this.pos.x) ** 2 + (c[2] - this.pos.z) ** 2;
        if (d2 > 9 && d2 < 260) cands.push(c);
      }
      if (cands.length) {
        const pick = cands[Math.floor(this.g.random() * cands.length)];
        return new T.Vector3(pick[0], pick[1], pick[2]);
      }
    }
    const nodes = this.g.world?.nodes;
    if (nodes?.length) {
      return nodes[Math.floor(this.g.random() * nodes.length)]?.pos?.clone() || null;
    }
    return null;
  }

  _pickDefusalGoal() {
    const g = this.g;
    const w = g.world;
    const sites = w.bombsites || [];
    if (!sites.length) return null;

    const c4Planted = g.utility?.c4Planted;
    const c4Drop = g.utility?.c4Drop;
    const roundAge = Math.max(0, g.time - (g.match?.roundStartAt ?? g.time));
    const strat = g.match?.teamStrats?.[this.team] || (this.team === "t" ? "A_EXEC" : "STD_212");
    const siteA = sites[0];
    const siteB = sites[1] || sites[0];
    const midPos = this._snapToNav(new T.Vector3(
      (siteA.center.x + siteB.center.x) * 0.5,
      (siteA.center.y + siteB.center.y) * 0.5,
      (siteA.center.z + siteB.center.z) * 0.5,
    ));
    const slot = this.index % 5;

    // Human-brain mid-round adaptation:
    const roundLeft = g.match?.roundTimeLeft ?? 115;
    const aliveT = g.actors.filter((a) => a.alive && a.team === "t").length;
    const aliveCT = g.actors.filter((a) => a.alive && a.team === "ct").length;
    const contact = g.aiAdaptive?.lastContact;
    const recentContact = contact && g.time - contact.at < 5.5 ? contact : null;

    if (this.team === "t") {
      // Pick up dropped C4 if closest alive T
      if (c4Drop && !c4Planted && !this.hasC4) {
        const ts = g.actors.filter((a) => a.alive && a.team === "t" && a.isBot);
        let closest = null, bestD = Infinity;
        for (const a of ts) {
          const d = a.pos.distanceTo(c4Drop.pos);
          if (d < bestD) { bestD = d; closest = a; }
        }
        if (closest === this) return c4Drop.pos;
      }
      if (c4Planted) {
        // Post-plant: Global/Supremo TRs react smartly to defuse sound instead of blindly running into fake
        const heardDefuse = c4Planted.lastDefuseSoundAt && g.time - c4Planted.lastDefuseSoundAt < 3.5;
        if (heardDefuse && (this.difficulty <= 2 || g.time - c4Planted.lastDefuseSoundAt > 0.95)) {
          return this._snapToNav(c4Planted.pos);
        }
        const phaseSlot = Math.floor(g.time / 5.0) + this.index;
        const ang = (phaseSlot * 2.1) % (Math.PI * 2);
        return this._snapToNav(new T.Vector3(
          c4Planted.pos.x + Math.cos(ang) * 6.5,
          c4Planted.pos.y,
          c4Planted.pos.z + Math.sin(ang) * 6.5,
        ));
      }
      // Trade-fragging: if teammate just fought nearby (< 16m), swing to trade
      if (recentContact && recentContact.team === "ct" && !this.hasC4 && this.pos.distanceTo(recentContact.pos) < 16) {
        return this._snapToNav(recentContact.pos);
      }
      const mainSite = sites[g.match?.teamSiteChoice ?? 0] || siteA;
      const altSite = mainSite === siteA ? siteB : siteA;

      const isSniperWeapon = this.primary === "awp" || this.primary === "ssg08" || this.primary === "g3sg1" || this.primary === "scar20";
      if (isSniperWeapon && !this.hasC4 && roundAge < 24 && roundLeft > 42 && !recentContact) {
        return midPos;
      }

      // Individualistic human-like solo plays (lurker flanks, roamer off-angles, solo mid picks)
      if (!this.hasC4 && roundLeft > 42 && this._soloGoal && g.time < this._soloUntil) {
        return this._soloGoal;
      }
      if (!this.hasC4 && roundLeft > 45 && !recentContact && (this.persona === "lurker" || (this.persona === "roamer" && g.random() < 0.08))) {
        this._soloGoal = this.persona === "lurker" ? this._snapToNav(altSite.center) : (this._pickRecoverGoal() || midPos);
        this._soloUntil = g.time + 10 + g.random() * 6;
        return this._soloGoal;
      }

      // Late-round or low-numbers commit: everyone pushes together
      if (roundLeft > 38 && aliveT > 2) {
        if (strat === "DEFAULT_HOLD" && roundAge < 15 && !this.hasC4) {
          if (slot === 0 || slot === 1) return this._snapToNav(siteA.center);
          if (slot === 2) return midPos;
          return this._snapToNav(siteB.center);
        }
        if ((strat === "SPLIT_A" || strat === "SPLIT_B") && roundAge < 12 && (slot === 1 || slot === 3) && !this.hasC4) {
          return midPos;
        }
        if (slot === 4 && !this.hasC4 && roundAge < 17) {
          return roundAge < 9 ? midPos : this._snapToNav(altSite.center);
        }
      }
      if (this.hasC4) return mainSite.center;
      const spreadAng = ((this.index % 5) - 2) * 0.55;
      return this._snapToNav(new T.Vector3(
        mainSite.center.x + Math.cos(spreadAng) * 3.0,
        mainSite.center.y,
        mainSite.center.z + Math.sin(spreadAng) * 3.0,
      ));
    }

    // CT side
    if (c4Planted) {
      // If another CT is already defusing, cover them from a crossfire angle instead of stacking on C4
      if (c4Planted.defuser && c4Planted.defuser !== this && c4Planted.defuser.alive) {
        const ang = (this.index * 1.8) % (Math.PI * 2);
        return this._snapToNav(new T.Vector3(
          c4Planted.pos.x + Math.cos(ang) * 5.8,
          c4Planted.pos.y,
          c4Planted.pos.z + Math.sin(ang) * 5.8,
        ));
      }
      return c4Planted.pos;
    }

    // Fast trade/rotate toward spotted enemy / teammate contact
    if (recentContact && recentContact.team === "t" && (slot === 2 || roundAge > 10 || this.pos.distanceTo(recentContact.pos) < 18)) {
      return this._snapToNav(recentContact.pos);
    }
    // Late round with no contact at weak site: weak anchor rotates toward mid to support
    if (roundLeft < 35 && aliveCT <= 3 && slot === 2) {
      return midPos;
    }

    const isSniperWeapon = this.primary === "awp" || this.primary === "ssg08" || this.primary === "g3sg1" || this.primary === "scar20";
    if (isSniperWeapon && !recentContact && roundAge < 22 && (this.index % 2 === 0 || strat === "STD_212")) {
      return midPos;
    }

    let assign = this.siteAssign % sites.length;
    if (strat === "STD_212") {
      if (slot === 2) return midPos;
      assign = slot < 2 ? 0 : 1;
    } else if (strat === "AGG_MID") {
      if (slot === 1 || slot === 2) return midPos;
      assign = slot === 0 ? 0 : 1;
    } else if (strat === "STACK_A") {
      assign = slot < 3 ? 0 : 1;
    } else if (strat === "STACK_B") {
      assign = slot < 2 ? 0 : 1;
    }
    const anchorSite = sites[assign % sites.length] || siteA;
    const ang = ((this.index % 5) * 1.45) + Math.floor(g.time / 14) * 0.9;
    return this._snapToNav(new T.Vector3(
      anchorSite.center.x + Math.cos(ang) * 6.5,
      anchorSite.center.y,
      anchorSite.center.z + Math.sin(ang) * 6.5,
    ));
  }

  _tryTacticalUtility(goal) {
    const g = this.g;
    if (this.grenadeCD > 0 || !this.grenades?.length || !g.utility || this.blindLeft > 0) return;

    // 1. Reactive utility when enemy is sighted at medium range (avoid friendly fire with molotov/HE)
    if (this.target?.alive) {
      const dist = this.pos.distanceTo(this.target.pos);
      const allyNearTarget = g.actors.some((a) => a.alive && a !== this && g.isAlly?.(this, a) && a.pos.distanceTo(this.target.pos) < 5.0);
      if (dist > 9 && dist < 36) {
        const prefOrder = dist < 20
          ? (allyNearTarget ? ["flashbang", "smokegrenade"] : ["flashbang", "hegrenade", "molotov", "incendiary", "smokegrenade"])
          : (allyNearTarget ? ["smokegrenade", "flashbang"] : ["smokegrenade", "molotov", "incendiary", "flashbang", "hegrenade"]);
        const pref = prefOrder.map((id) => this.grenades.find((gr) => gr.id === id)).find(Boolean);
        if (pref && consumeGrenade(this.grenades, pref.id)) {
          this.grenadeCD = 7.5 + g.random() * 4;
          this.throwAnimLeft = 0.48;
          const tDir = this.target.pos.clone().sub(this.eye).normalize();
          tDir.y += pref.id === "flashbang" ? 0.24 : 0.14 + Math.min(0.18, dist * 0.005);
          g.utility.throwGrenade(this, pref.id, this.eye.clone().addScaledVector(tDir, 0.5), tDir.normalize(), 19.5);
          return;
        }
      }
    }

    // 2. Pre-sight lineup utility when approaching a bombsite, retaking C4, or flushing lastSeen
    if (g.match?.defusal && g.match.phase === "playing") {
      const aimTarget = (this.state === "SEARCH" && this.lastSeen) ? this.lastSeen : goal;
      if (!aimTarget) return;
      const dist = this.pos.distanceTo(aimTarget);
      if (dist > 11 && dist < 28 && g.world.visible(this.eye, aimTarget.clone().setY(aimTarget.y + 1.4))) {
        const order = this.state === "SEARCH"
          ? ["hegrenade", "flashbang", "molotov", "incendiary"]
          : ["smokegrenade", "molotov", "incendiary", "flashbang"];
        const pref = order.map((id) => this.grenades.find((gr) => gr.id === id)).find(Boolean);
        if (pref && consumeGrenade(this.grenades, pref.id)) {
          this.grenadeCD = 8.5 + g.random() * 4;
          this.throwAnimLeft = 0.48;
          const tDir = aimTarget.clone().sub(this.eye).normalize();
          tDir.y += pref.id === "flashbang" ? 0.22 : 0.12 + dist * 0.006;
          g.utility.throwGrenade(this, pref.id, this.eye.clone().addScaledVector(tDir, 0.5), tDir.normalize(), 18.5);
        }
      }
    }
  }

  think() {
    const g = this.g,
      d = DIFFICULTIES[this.difficulty];
    if (this.blindLeft > 0) {
      this.target = null;
      this.windup = 0;
      this.laser.visible = false;
      return;
    }

    this.eye.copy(this.pos).y += 1.5;
    let best = null,
      bestScore = Infinity;
    for (const a of g.actors) {
      if (a === this || !a.alive || a.spawnProtection > 0) continue;
      if (g.isAlly?.(this, a)) continue;
      const dist = this.pos.distanceTo(a.pos);
      if (dist > 95) continue;
      this.aim.copy(a.pos).y += 1.2;
      if (a !== this.target && a !== this.lastAttacker) {
        const dx = (a.pos.x - this.pos.x) / Math.max(0.01, dist),
          dz = (a.pos.z - this.pos.z) / Math.max(0.01, dist);
        const dot = dx * -Math.sin(this.group.rotation.y) + dz * -Math.cos(this.group.rotation.y);
        const loudFootsteps = dist < 5.5 && Math.hypot(a.vel?.x || 0, a.vel?.z || 0) > 4.2;
        if (dot < 0.45 && !loudFootsteps) {
          continue;
        }
      }
      if (!g.world.visible(this.eye, this.aim)) continue;
      const score = dist * (a === this.target ? 0.72 : 1) * (a === this.lastAttacker ? 0.75 : 1);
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
      this._duelPhase = "STOP_BURST";
      this._duelTimer = 0.28 + this.g.random() * 0.24;
      this._crouchCommitUntil = 0;
      if (best) this._aimTrackPos.copy(best.pos);
    }

    if (best) {
      if (!this.lastSeen) this.lastSeen = new T.Vector3();
      this.lastSeen.copy(best.pos);
      this.memoryTime = g.time + 5.5;
      if (g.aiAdaptive) {
        g.aiAdaptive.lastContact = { pos: best.pos.clone(), at: g.time, team: best.team };
      }
      const dist = this.pos.distanceTo(best.pos);
      const effReact = Math.max(0.05, d.reaction - (this.skill?.reactGain || 0) - (g.aiAdaptive?.[this.team]?.react || 0));
      this.state =
        this.reloadLeft > 0
          ? "TAKE_COVER"
          : dist > 42
            ? "CHASE"
            : this.aimTime > effReact
              ? "AIM"
              : "TRACK";
    } else {
      this.state = this.lastSeen && g.time < this.memoryTime ? "SEARCH" : "PATROL";
      this.aimTime = 0;
      if (this.skill) this.skill.burstCount = 0;
    }

    let goal = null;
    if (this._recoverGoal && g.time < this._recoverUntil) {
      goal = this._recoverGoal;
    } else if (g.match?.defusal) {
      goal = this._pickDefusalGoal();
      if (!goal && this.state === "SEARCH") goal = this.lastSeen;
    } else if (best && this.state === "TAKE_COVER") {
      const picked = g.world.nodes[Math.floor(this.g.random() * g.world.nodes.length)];
      goal = picked?.pos;
    } else if (!best && this.state === "SEARCH") {
      goal = this.lastSeen;
    } else if (!best && g.world.nodes?.length) {
      const picked = g.world.nodes[Math.floor(this.g.random() * g.world.nodes.length)];
      if (picked) goal = picked.pos;
    }

    this._tryTacticalUtility(goal);
    this._manageWeaponAndPickups(goal);

    // Smart angle holding: only hold briefly on-site with a verified open sightline (never stare at crates/walls)
    const c4Planted = g.utility?.c4Planted;
    const wantHold =
      !best &&
      !(this._recoverGoal && g.time < this._recoverUntil) &&
      g.match?.defusal &&
      goal &&
      this.pos.distanceTo(goal) < 2.5 &&
      ((this.team === "ct" && !c4Planted) || (this.team === "t" && c4Planted)) &&
      (g.time % 8.5) < 4.5;
    if (wantHold && !this.holdingAngle) {
      this._pixelYaw = this._pickOpenPixelYaw();
    }
    this.holdingAngle = wantHold;

    const goalChanged = goal && goal.distanceTo(this._lastGoal) > 5.5;
    if (!this.holdingAngle && (goalChanged || g.time > this.routeTime || (!this.node && !this.path.length))) {
      if (goal) this.chooseRoute(goal);
    }

    if (this.stuck > 0.65) {
      g.world?.toggleNearestDoor?.(this.pos);
      this._recoverGoal = this._pickRecoverGoal();
      this._recoverUntil = g.time + 2.2;
      if (this._recoverGoal) this.chooseRoute(this._recoverGoal);
      else this.routeTime = 0;
      if (this.grounded) this.vel.y = 6.2;
      this.strafe *= -1;
      this.stuck = 0;
    }
  }

  update(dt) {
    const g = this.g;
    if (!this.alive) {
      this.animate(dt);
      if (!g.match?.defusal && g.time >= this.respawnAt && (g.match.phase === "warmup" || g.match.mode === "deathmatch")) {
        g.respawn(this);
      }
      return;
    }

    if (g.match?.phase === "freeze") {
      this.vel.set(0, 0, 0);
      this.animate(dt);
      return;
    }

    this.spawnProtection = Math.max(0, this.spawnProtection - dt);
    this.shootCD = Math.max(0, this.shootCD - dt);
    this.grenadeCD = Math.max(0, this.grenadeCD - dt);
    this.blindLeft = Math.max(0, this.blindLeft - dt);
    if (this.reloadLeft > 0) {
      this.reloadLeft = Math.max(0, this.reloadLeft - dt);
      if (!this.reloadLeft) this.ammo = WEAPONS[this.weapon]?.mag || 20;
    }
    if (this.training) {
      this.updateTarget(dt);
      this.animate(dt);
      return;
    }

    // Bomb Defusal plant / defuse execution
    if (g.match?.defusal && g.match.phase === "playing") {
      const c4 = g.utility?.c4Planted;
      if (this.team === "t" && this.hasC4 && !c4 && (!this.target || this.pos.distanceTo(this.target.pos) > 14)) {
        const site = (g.world.bombsites || []).find((s) => this.pos.distanceTo(s.center) < 5.2);
        if (site && this.grounded) {
          this.vel.x *= 0.5;
          this.vel.z *= 0.5;
          this.plantClock += dt;
          if (this.plantClock >= 3.2) {
            this.plantClock = 0;
            this.hasC4 = false;
            g.match.onC4Planted(this, this.pos, site);
          }
          this.animate(dt);
          return;
        }
      }
      this.plantClock = 0;

      // Only ONE CT can defuse at a time; defuser crouches, locks movement, and can fake-defuse on higher ranks
      const defuserFree = !c4?.defuser || !c4.defuser.alive || c4.defuser === this;
      if (this.team === "ct" && c4 && !c4.exploded && defuserFree && this.pos.distanceTo(c4.pos) < 2.65 && g.time >= (this._baitUntil || 0)) {
        const req = this.hasDefuseKit ? 5.0 : 10.0;
        const aliveTR = g.actors.some((a) => a.alive && a.team === "t");
        const canIgnoreEnemy = !this.target || c4.timer < req + 2.5 || this.pos.distanceTo(this.target.pos) > 13;
        if (canIgnoreEnemy) {
          this.vel.x = 0;
          this.vel.z = 0;
          c4.defuser = this;
          if (this.defuseClock === 0) {
            g.audio.playSample?.(SC_UTILITY_CATALOG.c4.sounds.disarmStart, 0.55);
            c4.lastDefuseSoundAt = g.time;
            // High-level bots (Ouro Nova+ -> Global Elite) frequently tap-fake when TRs are alive and time allows
            const fakeChance = this.difficulty >= 5 ? 0.78 : this.difficulty === 4 ? 0.62 : this.difficulty === 3 ? 0.45 : this.difficulty === 2 ? 0.30 : 0;
            if (!this._fakedThisBomb && aliveTR && c4.timer > req + 4.5 && g.random() < fakeChance) {
              this._fakeTapClock = 0.42 + g.random() * 0.25;
            } else {
              this._fakeTapClock = 0;
            }
          }
          this.defuseClock += dt;
          if (this._fakeTapClock > 0 && this.defuseClock >= this._fakeTapClock) {
            // Release defuse to bait out the TR player/bot!
            this._fakedThisBomb = true;
            this._fakeTapClock = 0;
            this.defuseClock = 0;
            c4.defuser = null;
            this._baitUntil = g.time + 2.4 + (this.difficulty >= 4 ? 0.8 : 0);
            this.holdingAngle = true;
            this._pixelYaw = this._pickOpenPixelYaw();
            this.animate(dt);
            return;
          }
          if (this.defuseClock >= req) {
            this.defuseClock = 0;
            c4.defuser = null;
            g.match.onC4Defused(this);
          }
          this.animate(dt);
          return;
        }
      }
      if (c4 && c4.defuser === this) c4.defuser = null;
      this.defuseClock = 0;
    }

    const d = DIFFICULTIES[this.difficulty];
    this.tick -= dt;
    if (this.tick <= 0 || this.thinkSoon) {
      this.thinkSoon = false;
      this.think();
      this.tick = (this.pos.distanceToSquared(g.player.pos) < 1600 ? 0.18 : 0.38) + (this.index % 3) * 0.05;
    }

    this.dir.set(0, 0, 0);
    this.strafeTime -= dt;
    if (this.strafeTime <= 0) {
      this.strafe *= -1;
      this.strafeTime = 0.65 + this.g.random() * 1.1;
    }

    const proFactor = Math.max(0, (this.difficulty - 2) / 3); // 0 at Gold Nova (avg), 1.0 at Global Elite (FalleN/donk/molodoy)
    const following = !this.holdingAngle && this.node && (!this.target || this.state === "TAKE_COVER");
    if (following) {
      if (Math.hypot(this.node.pos.x - this.pos.x, this.node.pos.z - this.pos.z) < 1.05) {
        this.node = this.path.shift() || null;
      }
      if (this.node) {
        this.dir.subVectors(this.node.pos, this.pos);
        if (this.dir.y > 0.38 && this.grounded) this.vel.y = 6.5;
        this.dir.y = 0;
        if (this.dir.lengthSq() > 1e-4) this.dir.normalize();
      }
    } else if (this.target?.alive && this.blindLeft <= 0) {
      this.dir.subVectors(this.target.pos, this.pos);
      const dist = this.dir.length();
      this.dir.y = 0;
      if (dist > 1e-4) this.dir.multiplyScalar(1 / dist);
      const tx = this.dir.x, tz = this.dir.z;
      const sx = tz * this.strafe, sz = -tx * this.strafe;
      const isSniper = this.weapon === "awp" || this.weapon === "ssg08" || this.weapon === "g3sg1" || this.weapon === "scar20";
      const isCqb = this.weapon === "mp9" || this.weapon === "mac10" || this.weapon === "mp5sd" || this.weapon === "p90" || this.weapon === "ump45" || this.weapon === "nova" || this.weapon === "xm1014";

      this._duelTimer -= dt;
      if (this._duelTimer <= 0) {
        const coverP = 0.22 + proFactor * 0.25 + (this.hp < 60 ? 0.15 : 0);
        if (!this._cover && g.time > (this._coverCD || 0) && dist > 4.5 && dist < 34 &&
            (this.reloadLeft > 0 || g.random() < coverP) && this._beginCover(dist, proFactor)) {
          this._duelPhase = "FALLBACK";
          this._duelTimer = 0.5;
        } else if (isSniper) {
          if (this.shootCD > 0.28) {
            this._duelPhase = "FALLBACK";
            this._duelTimer = 0.45 + this.g.random() * 0.45;
            this.strafe = this.g.random() < 0.5 ? 1 : -1;
          } else {
            this._duelPhase = "STOP_BURST";
            this._duelTimer = 0.28 + this.g.random() * 0.24;
          }
          this._crouchCommitUntil = 0;
        } else if (isCqb && dist < 13) {
          this._duelPhase = this.g.random() < 0.7 ? "WIDE_PEEK" : "STOP_BURST";
          this._duelTimer = this._duelPhase === "WIDE_PEEK" ? (0.42 + this.g.random() * 0.40) : (0.24 + this.g.random() * 0.20);
          if (this._duelPhase === "WIDE_PEEK") this.strafe *= -1;
          this._crouchCommitUntil = 0;
        } else if (this.hp < 36 || (this.ammo <= 3 && dist > 8)) {
          this._duelPhase = "FALLBACK";
          this._duelTimer = 0.45 + this.g.random() * 0.40;
          this._crouchCommitUntil = 0;
        } else if (this._duelPhase === "STOP_BURST") {
          // Reposition step to reset recoil & shift head angle (no robotic A-D-A-D spam)
          const r = this.g.random();
          this._duelPhase = (proFactor > 0.25 && r < 0.22) ? "JIGGLE" : (r < 0.5 && dist > 11) ? "WIDE_PEEK" : "REPOSITION";
          this._duelTimer = this._duelPhase === "JIGGLE" ? 0.35 + this.g.random() * 0.2 : 0.36 + this.g.random() * 0.34;
          this.strafe = this.g.random() < 0.65 ? -this.strafe : this.strafe;
          this._crouchCommitUntil = 0;
        } else {
          // Counter-strafe to a full stop before firing a crisp burst
          this._duelPhase = "STOP_BURST";
          this._duelTimer = (0.26 + this.g.random() * 0.26) * (0.9 + proFactor * 0.15);
          if (dist < 22 && this.hp > 35 && this.g.random() < (0.30 + proFactor * 0.20)) {
            this._crouchCommitUntil = g.time + 0.38 + this.g.random() * 0.35;
          }
        }
      }

      if (this._duelPhase === "STOP_BURST") {
        this.dir.set(0, 0, 0);
      } else if (this._duelPhase === "REPOSITION") {
        this.dir.set(sx, 0, sz);
        if (dist < 6) this.dir.addScaledVector(this.shotDirection.set(-tx, 0, -tz), 0.55);
        this.dir.normalize();
      } else if (this._duelPhase === "WIDE_PEEK") {
        this.dir.set(sx * 0.85 + tx * 0.45, 0, sz * 0.85 + tz * 0.45).normalize();
      } else if (this._duelPhase === "FALLBACK") {
        this.dir.set(sx * 0.65 - tx * 0.72, 0, sz * 0.65 - tz * 0.72).normalize();
      } else if (this._duelPhase === "JIGGLE") {
        const jig = Math.sin(g.time * 14) > 0 ? 1 : -1;
        this.dir.set(sx * jig, 0, sz * jig);
      }
    }

    // Cover-peek cycle: hide behind geometry, wait/flash, then shoulder peek again (overrides movement)
    const cv = this._cover;
    if (cv) {
      if (g.time > cv.expire || this.defuseClock > 0 || this.plantClock > 0 || this.blindLeft > 0) {
        this._cover = null;
      } else if (cv.phase === "HIDE") {
        const cdx = cv.pos.x - this.pos.x, cdz = cv.pos.z - this.pos.z;
        const cdd = Math.hypot(cdx, cdz);
        if (cdd > 0.45) this.dir.set(cdx / cdd, 0, cdz / cdd);
        else this.dir.set(0, 0, 0);
        this._duelPhase = "FALLBACK";
        if (g.time >= cv.until) {
          cv.phase = "PEEK";
          cv.until = g.time + (cv.flashed && cv.peeks === 0 ? 1.1 : 0.55 + g.random() * 0.55);
          cv.rethink = g.time + 0.2;
          this.thinkSoon = true;
          this._duelPhase = "WIDE_PEEK";
          this._duelTimer = 0.5;
        }
      } else {
        if (cv.rethink > 0 && g.time >= cv.rethink) {
          cv.rethink = 0;
          this.thinkSoon = true;
        }
        if (g.time >= cv.until) {
          cv.peeks++;
          if (cv.peeks >= cv.maxPeeks) {
            this._cover = null;
            this._coverCD = g.time + 5;
          } else {
            cv.phase = "HIDE";
            cv.until = g.time + 0.35 + g.random() * 0.6;
            cv.flashed = false;
          }
        } else if (!this.target?.alive) {
          const pdx = cv.peekPos.x - this.pos.x, pdz = cv.peekPos.z - this.pos.z;
          const pdd = Math.hypot(pdx, pdz);
          if (pdd > 0.4) this.dir.set(pdx / pdd, 0, pdz / pdd);
          else this.dir.set(0, 0, 0);
        }
      }
    }

    const effReaction = Math.max(0.14, d.reaction * (1.15 - proFactor * 0.45) - Math.min(0.08, (this.skill?.reactGain || 0) + (g.aiAdaptive?.[this.team]?.react || 0)));
    const curSpeed = Math.hypot(this.vel.x, this.vel.z);
    const isCqbGun = this.weapon === "mp9" || this.weapon === "mac10" || this.weapon === "mp5sd" || this.weapon === "p90" || this.weapon === "ump45" || this.weapon === "nova" || this.weapon === "xm1014";
    const settledToShoot = this._duelPhase === "STOP_BURST" || curSpeed < 2.2 || isCqbGun;
    if (this.target?.alive && this.blindLeft <= 0) {
      this._aimTrackPos.lerp(this.target.pos, Math.min(1, dt * (6.0 + proFactor * 8.5)));
      this.aimTime += dt;
      if (this.shootCD <= 0 && this.aimTime > effReaction && this.windup <= 0 && settledToShoot) {
        this.prepareShot();
      }
    }
    if (this.windup > 0) {
      this.windup -= dt;
      this.updateLaser();
      // Counter-strafe to stop for crisp CS2 accuracy before firing
      this.dir.multiplyScalar(0.08);
      if (this.windup <= 0) {
        this.laser.visible = false;
        this.shoot();
      }
    }

    for (const a of g.actors) {
      if (a === this || !a.alive) continue;
      const distSq = this.pos.distanceToSquared(a.pos);
      if (distSq > 0.001 && distSq < 1.2 && Math.abs(a.pos.y - this.pos.y) < 1.5) {
        this.dir.x += (this.pos.x - a.pos.x) * 1.4;
        this.dir.z += (this.pos.z - a.pos.z) * 1.4;
      }
    }

    // Local wall-avoidance whiskers (throttled to 10Hz to save BVH raycasts)
    this._avoidTimer -= dt;
    if (this.dir.lengthSq() > 0.05 && !this.holdingAngle && g.world?.cast) {
      if (this._avoidTimer <= 0) {
        this._avoidTimer = 0.10;
        this._avoidDir.set(0, 0, 0);
        this._steerOrigin.set(this.pos.x, this.pos.y + 0.9, this.pos.z);
        const fwdHit = g.world.cast(this._steerOrigin, this.dir, 1.15);
        if (fwdHit && fwdHit.distance < 1.15) {
          const ang = 0.66;
          const c = Math.cos(ang), s = Math.sin(ang);
          const lx = this.dir.x * c - this.dir.z * s;
          const lz = this.dir.x * s + this.dir.z * c;
          const rx = this.dir.x * c + this.dir.z * s;
          const rz = -this.dir.x * s + this.dir.z * c;
          this._steerDir.set(lx, 0, lz);
          const lHit = g.world.cast(this._steerOrigin, this._steerDir, 1.4);
          this._steerDir.set(rx, 0, rz);
          const rHit = g.world.cast(this._steerOrigin, this._steerDir, 1.4);
          const lDist = lHit ? lHit.distance : 1.5;
          const rDist = rHit ? rHit.distance : 1.5;
          if (lDist > rDist + 0.1) {
            this._avoidDir.set(lx, 0, lz);
          } else if (rDist > lDist + 0.1) {
            this._avoidDir.set(rx, 0, rz);
          } else {
            const sideSign = this.strafe >= 0 ? 1 : -1;
            this._avoidDir.set(-this.dir.z * sideSign, 0, this.dir.x * sideSign);
          }
        }
      }
      if (this._avoidDir.lengthSq() > 0.05) this.dir.copy(this._avoidDir);
    }

    const mob = this.knifeOut ? 1.12 : (WEAPONS[this.weapon]?.mobility || 0.9);

    // Contextual Bhop: only when rotating far, retaking C4 in time, or evading fire while reloading
    const distGoal = this._lastGoal?.lengthSq() ? this.pos.distanceTo(this._lastGoal) : 0;
    const c4Active = !!g.utility?.c4Planted;
    const wantBhop =
      !this.holdingAngle &&
      !this.target &&
      !this._recoverGoal &&
      this.dir.lengthSq() > 0.4 &&
      ((c4Active && this.team === "ct" && distGoal > 16) ||
        distGoal > 24 ||
        (this.reloadLeft > 0 && this.hp < 55));
    this._bhopCastTimer -= dt;
    if (wantBhop && g.world?.cast && this._bhopCastTimer <= 0) {
      this._bhopCastTimer = 0.12;
      this._steerOrigin.set(this.pos.x, this.pos.y + 0.9, this.pos.z);
      const bHit = g.world.cast(this._steerOrigin, this.dir, 2.4);
      this._clearAhead = !bHit || bHit.distance > 2.3;
    }
    this.bhopping = wantBhop && this._clearAhead;
    if (this.bhopping && this.grounded && Math.hypot(this.vel.x, this.vel.z) > 3.2) {
      this.vel.y = 6.9;
    }

    const baseSpeed = 5.4 * mob * d.movement * (this.windup > 0 ? 0.5 : 1);
    const speed = this.bhopping ? Math.max(baseSpeed, 7.25 * d.movement) : baseSpeed;
    const isCounterStopping = this.grounded && this.target?.alive && this.dir.lengthSq() < 0.01;
    const accel = this.grounded ? (isCounterStopping ? 16 : 6.5) : (this.bhopping ? 4.5 : 2.5);
    let moveX = this.dir.x;
    let moveZ = this.dir.z;
    if (this.bhopping && !this.grounded) {
      // Subtle air-strafe sway like a real CS bhopper
      const sway = Math.sin(g.time * 7.5 + this.index) * 0.16;
      const cs = Math.cos(sway), sn = Math.sin(sway);
      moveX = this.dir.x * cs - this.dir.z * sn;
      moveZ = this.dir.x * sn + this.dir.z * cs;
    }
    this.vel.x += (moveX * speed - this.vel.x) * Math.min(1, dt * accel);
    this.vel.z += (moveZ * speed - this.vel.z) * Math.min(1, dt * accel);
    this.vel.y -= 20.5 * dt;
    this.previous.copy(this.pos);
    g.world.physics.move(this, dt);

    // 1.1-second progress check catches bots sliding/wedged against corners
    this._progTimer += dt;
    if (this._progTimer >= 1.1) {
      if (!this.holdingAngle && !this.target && this.dir.lengthSq() > 0.1) {
        if (this.pos.distanceTo(this._progPos) < 0.85) {
          this.stuck = Math.max(this.stuck, 0.8);
          this.thinkSoon = true;
        }
      }
      this._progPos.copy(this.pos);
      this._progTimer = 0;
    }
    if (this.pos.distanceToSquared(this.previous) < 0.00005 && this.dir.lengthSq() > 0.1) {
      this.stuck += dt;
    } else {
      this.stuck = Math.max(0, this.stuck - dt * 0.5);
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
    if (this.reloadLeft > 0 || this.blindLeft > 0) return;
    if (this.knifeOut) {
      this.knifeOut = false;
      if (this.rifle) this.rifle.visible = true;
    }
    const wSpec = WEAPONS[this.weapon] || WEAPONS.ak47;
    if (!this.ammo) {
      this.reloadLeft = wSpec.reload;
      this.routeTime = 0;
      return;
    }
    const a = this.target;
    if (!a?.alive) return;
    const d = DIFFICULTIES[this.difficulty];
    const proFactor = Math.max(0, (this.difficulty - 2) / 3);
    const teamAdapt = this.g.aiAdaptive?.[this.team] || { aim: 0, react: 0, spray: 0 };
    const aimGain = Math.min(0.16, (this.skill?.aimGain || 0) + teamAdapt.aim * 0.5);
    const reactGain = Math.min(0.08, (this.skill?.reactGain || 0) + teamAdapt.react * 0.5);
    const sprayGain = Math.min(0.30, (this.skill?.sprayGain || 0) + teamAdapt.spray * 0.5 + proFactor * 0.12);

    this.windup = Math.max(0.06, 0.14 - proFactor * 0.06 + d.reaction * 0.18 - reactGain * 0.4);
    this.windupMax = this.windup;
    const trackBase = this._aimTrackPos?.lengthSq() ? this._aimTrackPos : a.pos;
    this.shotPoint.copy(trackBase).addScaledVector(a.vel, this.windup * Math.min(0.95, d.prediction * (0.75 + proFactor * 0.25) + aimGain * 0.2));
    const hsChance = Math.min(0.38, 0.08 + proFactor * 0.24 + aimGain * 0.4);
    this.shotPoint.y += this.g.random() < hsChance ? 1.56 : 1.06;
    const dist = this.pos.distanceTo(a.pos);
    const effAcc = Math.min(0.88, d.accuracy * (0.82 + proFactor * 0.22) + aimGain * 0.6);
    const burstPenalty = Math.max(0, ((this.skill?.burstCount || 0) - 1) * (0.075 * (1 - sprayGain)));
    const settleErr = this.aimTime < (0.42 - proFactor * 0.16) ? (0.20 - proFactor * 0.10) : 0;
    const spread = Math.max(0.07, (1 - effAcc) * (0.72 + dist * 0.015) + burstPenalty + settleErr);
    this.shotPoint.x += (this.g.random() - 0.5) * spread * 2;
    this.shotPoint.y += (this.g.random() - 0.5) * spread;
    this.laser.visible = false;
  }

  updateLaser() {
    this.laser.visible = false;
  }

  shoot() {
    const g = this.g,
      a = this.target;
    const wSpec = WEAPONS[this.weapon] || WEAPONS.ak47;
    if (!a?.alive || this.reloadLeft > 0 || this.blindLeft > 0) return;
    if (!this.ammo) {
      this.reloadLeft = wSpec.reload;
      return;
    }
    this.eye.copy(this.pos).y += 1.38;
    if (!this.shotPoint.lengthSq()) this.shotPoint.copy(a.pos).y += 1.05;
    this.shotDirection.subVectors(this.shotPoint, this.eye).normalize();
    this.ray.set(this.eye, this.shotDirection);
    const wall = g.world.cast(this.eye, this.shotDirection, 110);
    let end = wall ? wall.point.clone() : this.eye.clone().addScaledVector(this.shotDirection, 110);
    let victim = null,
      zone = "torso",
      best = wall ? wall.distance : 110;
    for (const actor of g.actors) {
      if (actor === this || !actor.alive || g.isAlly?.(this, actor)) continue;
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
    if (this.weapon === this.primary) this._primaryAmmo = this.ammo;
    else if (this.weapon === this.pistol) this._pistolAmmo = this.ammo;
    this.shotKick = 1;
    this.state = "SHOOT";
    if (this.skill) {
      this.skill.burstCount = (this.skill.burstCount || 0) + 1;
      this.skill.sprayGain = Math.min(0.35, (this.skill.sprayGain || 0) + 0.006);
      this.skill.reactGain = Math.min(0.18, (this.skill.reactGain || 0) + 0.005);
    }
    const targetDist = this.pos.distanceTo(a.pos);
    const isBurstPause = targetDist > 24 && (this.skill?.burstCount || 0) >= 2;
    if (isBurstPause && this.skill) this.skill.burstCount = 0;
    const reactFactor = Math.max(0.05, DIFFICULTIES[this.difficulty].reaction - (this.skill?.reactGain || 0));
    this.shootCD = isBurstPause
      ? Math.max(0.24, wSpec.interval * 2.4)
      : Math.max(wSpec.interval, (wSpec.auto ? wSpec.interval * 1.25 : wSpec.interval) + reactFactor * 0.18);

    if (!wSpec.silenced) g.effect(this.eye, end, 0xffbb83);
    const distPlayer = this.pos.distanceTo(g.player.pos);
    if (distPlayer < 65) {
      const gunCfg = SC_GUN_CATALOG[this.weapon];
      const fireUrl = gunCfg?.sounds?.fire?.[0];
      const vol = Math.max(0.04, (wSpec.silenced ? 0.25 : 0.45) - distPlayer / 150);
      if (fireUrl) g.audio.playSample?.(fireUrl, vol);
      else g.audio.play("shot", vol, 0, this.weapon);
    }
    if (victim) {
      if (this.skill) {
        this.skill.aimGain = Math.min(0.32, (this.skill.aimGain || 0) + 0.025);
      }
      const ta = g.aiAdaptive?.[this.team];
      if (ta) {
        ta.aim = Math.min(0.16, ta.aim + 0.008);
        ta.react = Math.min(0.08, ta.react + 0.004);
        ta.spray = Math.min(0.18, ta.spray + 0.006);
      }
      const mult = zone === "head" ? 2.0 : zone === "legs" ? 0.75 : 1.0;
      g.damage(victim, wSpec.damage * mult, this, zone, best, this.weapon);
    } else {
      g.effects.impact(wall, 0xf6c78c);
    }
  }

  animate(dt) {
    const g = this.g;
    this.hitPulse = Math.max(0, this.hitPulse - dt * 5);
    this.shotKick *= Math.exp(-dt * 15);
    this.mat.emissiveIntensity = g.profile.data.settings.reduceFlashes ? 0 : this.hitPulse * 0.8;
    if (this.op?.hasGlb) {
      this.op.applyGlbVisualState({
        emissiveIntensity: g.profile.data.settings.reduceFlashes ? 0 : this.hitPulse,
        opacity: this.alive ? 1 : Math.max(0, 1 - (g.time - this.deathAt - 0.7) / 0.65),
      });
    }
    this.laser.visible = false;
    if (!this.alive) {
      const age = g.time - this.deathAt,
        t = Math.min(1, age / 0.4);
      this.group.visible = age < 1.35;
      const motion = !g.profile.data.settings.reduceMotion;
      this.group.rotation.z = motion ? -t * (this.deathZone === "head" ? 1.9 : 1.45) : 0;
      this.group.rotation.x = motion ? t * 0.35 : 0;
      this.group.scale.setScalar(Math.max(0.01, 1 - Math.max(0, age - 0.3) * 1.1));
      this.torso.position.y = 0.04 + (motion ? Math.sin(t * Math.PI) * 0.14 : 0);
      this.limbs.forEach((limb, i) => { limb.rotation.z = motion ? t * (i % 2 ? 0.8 : -0.8) : 0; });
      if (this.op?.hasGlb && motion) {
        this.op.setGlbBoneDelta("spine1", t * 0.45, 0, 0);
        this.op.setGlbBoneDelta("legUL", -t * 0.65, 0, 0);
        this.op.setGlbBoneDelta("legLL", t * 1.1, 0, 0);
        this.op.setGlbBoneDelta("legUR", -t * 0.35, 0, 0);
        this.op.setGlbBoneDelta("armUR", 0.25 * t, -0.2 * t, 0.25);
        this.op.setGlbBoneDelta("armUL", 0.25 * t, 0.2 * t, -0.25);
      }
      this.group.position.copy(this.pos);
      this.group.position.y += 0.1 * t;
      this.group.position.addScaledVector(this.deathDirection || this.dir, t * 0.35);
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
    const lookNode = this.path?.[0]?.pos || this.node?.pos;
    const yaw = this.target
      ? Math.atan2(this.pos.x - this.target.pos.x, this.pos.z - this.target.pos.z)
      : (this._cover && this.lastSeen)
        ? Math.atan2(this.pos.x - this.lastSeen.x, this.pos.z - this.lastSeen.z)
        : this.holdingAngle && this._pixelYaw !== null
        ? this._pixelYaw
        : lookNode && this.dir.lengthSq() > 0.05
          ? Math.atan2(this.pos.x - lookNode.x, this.pos.z - lookNode.z)
          : this.dir.lengthSq()
            ? Math.atan2(-this.dir.x, -this.dir.z)
            : this.group.rotation.y;
    const difference = Math.atan2(Math.sin(yaw - this.group.rotation.y), Math.cos(yaw - this.group.rotation.y));
    this.group.rotation.y += difference * (1 - Math.exp(-dt * 12));
    this.group.rotation.z = 0;
    this.group.rotation.x = 0;
    this.limbs.forEach((limb) => { limb.rotation.z = 0; });
    this.torso.rotation.z = Math.sin(phase) * walk * 0.035;
    this.torso.position.y = 0.04 + Math.abs(Math.sin(phase)) * walk * 0.025;
    this.torso.rotation.x = !this.grounded ? 0.10 : 0;
    this.limbs[0].rotation.x = Math.sin(phase) * walk * 0.65;
    this.limbs[2].rotation.x = -Math.sin(phase) * walk * 0.65;
    this.limbs[1].rotation.x = -0.62 + (this.target ? -0.1 : Math.sin(phase) * walk * 0.15);
    this.limbs[3].rotation.x = -0.55 + (this.target ? -0.1 : -Math.sin(phase) * walk * 0.15);
    this.head.rotation.x = this.target
      ? Math.max(-0.5, Math.min(0.5, (this.pos.y - this.target.pos.y) / Math.max(4, this.pos.distanceTo(this.target.pos))))
      : 0;
    const distPlayerSq = this.pos.distanceToSquared(g.camera.position);
    if (this.op?.hasGlb && distPlayerSq < 2200) {
      this._animSkip = !this._animSkip;
      if (distPlayerSq > 700 && this._animSkip) {
        this.glint.visible = false;
        return;
      }
      const crouchCommit = this.grounded && this.target?.alive && this._duelPhase === "STOP_BURST" && g.time < (this._crouchCommitUntil || 0);
      const crouchHold = this.grounded && this.holdingAngle && (this.index % 5 === 0);
      const wantCrouch = !!(this.defuseClock > 0 || this.plantClock > 0 || crouchCommit || crouchHold);
      this.crouched = wantCrouch;
      this.crouchBlend = (this.crouchBlend || 0) + ((wantCrouch ? 1 : 0) - (this.crouchBlend || 0)) * Math.min(1, dt * 12);
      this.airBlend = (this.airBlend || 0) + ((!this.grounded ? 1 : 0) - (this.airBlend || 0)) * Math.min(1, dt * 14);
      const cb = this.crouchBlend;
      const ab = this.airBlend;
      if (this.op.hips) this.op.hips.position.y = 0.89 - cb * 0.34;
      if (this.op.glbHolder) this.op.glbHolder.position.y = -cb * 0.36;

      const stride = Math.sin(phase) * walk * 0.52 * (1 - cb * 0.45);
      const kick = this.shotKick * 0.24;
      const bobY = Math.abs(Math.sin(phase)) * walk * 0.025;
      this.op.setGlbBoneDelta("legUL", stride - cb * 0.82 - ab * 0.55, 0, 0);
      this.op.setGlbBoneDelta("legUR", -stride - cb * 0.72 - ab * 0.35, 0, 0);
      this.op.setGlbBoneDelta("legLL", Math.max(0, -stride) * 0.7 + cb * 1.35 + ab * 0.95, 0, 0);
      this.op.setGlbBoneDelta("legLR", Math.max(0, stride) * 0.7 + cb * 1.20 + ab * 0.65, 0, 0);
      this.op.setGlbBoneDelta("spine1", cb * 0.14 - kick * 0.35, 0, Math.sin(phase) * walk * 0.025);
      this.op.setGlbBoneDelta("head", this.head.rotation.x * 0.75 - cb * 0.08, 0, 0);

      const baseY = 1.22 - cb * 0.34 + bobY;
      this.rifle.position.set(-0.04, baseY + 0.02, 0.30 - kick * 0.12);
      this.rifle.rotation.set(-kick * 0.18 + (this.reloadLeft > 0 ? -0.35 : 0), 0.12, 0);

      if (this.throwAnimLeft > 0) {
        this.throwAnimLeft = Math.max(0, this.throwAnimLeft - dt);
        const tp = 1 - this.throwAnimLeft / 0.48;
        const swing = tp < 0.35 ? -0.18 * (tp / 0.35) : -0.18 + 0.45 * ((tp - 0.35) / 0.65);
        this.op.solveGlbArmIK("r", this._ikTarget.set(-0.18, baseY + 0.28 - swing * 0.3, 0.18 + swing), this._ikPole.set(-0.32, baseY - 0.05, 0.04));
        this.op.solveGlbArmIK("l", this._ikTarget.set(0.03, baseY, 0.38), this._ikPole.set(0.28, baseY - 0.22, 0.08));
      } else if (this.reloadLeft > 0) {
        const rp = Math.sin(g.time * 9) * 0.05;
        this.op.solveGlbArmIK("r", this._ikTarget.set(-0.10, baseY - 0.02, 0.20), this._ikPole.set(-0.30, baseY - 0.24, 0.04));
        this.op.solveGlbArmIK("l", this._ikTarget.set(0.02, baseY - 0.14 + rp, 0.28), this._ikPole.set(0.26, baseY - 0.30, 0.06));
      } else {
        this.op.solveGlbArmIK("r", this._ikTarget.set(-0.10, baseY - 0.01, 0.20 - kick * 0.12), this._ikPole.set(-0.30, baseY - 0.24, 0.04));
        this.op.solveGlbArmIK("l", this._ikTarget.set(0.03, baseY + 0.01, 0.40 - kick * 0.12), this._ikPole.set(0.28, baseY - 0.22, 0.08));
      }
    } else if (!this.op?.hasGlb) {
      this.rifle.position.set(0.05, 1.18, 0.26 - this.shotKick * 0.08);
      this.rifle.rotation.set(this.shotKick * 0.08 + (this.reloadLeft > 0 ? -0.45 : 0), 0, 0);
    }
    this.glint.visible = false;
  }

  updateTarget() {
    const t = this.g.time - this.exposedAt;
    this.pos.copy(this.basePos);
    const type = this.targetType;
    this.group.scale.setScalar(type === 3 ? 0.55 : 1);
    if (type === 1 || type === 2) this.pos.x += Math.sin(t * (type === 2 ? 2.6 : 1)) * 4;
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
    this.visorMat.dispose();
  }
}
