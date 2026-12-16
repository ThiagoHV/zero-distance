import { CHALLENGES, getModeRules, isCourse, isTargets } from "../systems/Rules.js";
import {
  ratingChange,
  rank,
  competitiveDifficulty,
} from "../ranking/RankSystem.js";
export class MatchManager {
  constructor(game, options) {
    this.g = game;
    this.mode = options.mode;
    this.options = { ...options };
    this.limit = options.score;
    this.duration = (options.minutes || 15) * 60;
    this.time = 0;
    const rules = getModeRules(this.mode);
    const hasWarmup = rules.warmup > 0;
    this.phase = hasWarmup ? "warmup" : "playing";
    this.phaseLeft = hasWarmup ? rules.warmup : 0;
    this.wave = 1;
    this.huntLeft = 45;
    this.upgrades = { damage: 1, speed: 1, reload: 1 };
    this.masteryKills = {};
    this.rivals = new Map();
    this.challengeProgress = 0;
    this.ghostFrames = [];
    this.ghostClock = 0;
    this.success = false;
    this.ended = false;
    this.roundDelay = 0;
    this.round = 1;
    this.rounds = [0, 0];
    this.stats = {
      shots: 0,
      hits: 0,
      headshots: 0,
      longestKill: 0,
      airshots: 0,
      noScopes: 0,
      grappleKills: 0,
      dashKills: 0,
      streak: 0,
      reactionSum: 0,
      reactionCount: 0,
    };
    this.before = game.profile.data.mmr;
    this.difficulty =
      this.mode === "competitive"
        ? competitiveDifficulty(this.before)
        : options.difficulty;
    this.lobby = this.mode === "competitive" ? this.difficulty * 520 + 260 : 0;
    this.lastKill = -10;
    this.chain = 0;
    this.checkpoint = 0;
    this.currentStage = 0;
    this.miniCheckpoint = null;
    this.loops = 0;
    this.lastTeleportAt = -10;
    this.lastRestartAt = -10;
    this.actions = new Set();
    this.courseStarted = false;
  }
  update(dt) {
    if (this.ended) return;
    const g = this.g;
    if (this.phase === "warmup" || this.phase === "countdown") {
      this.phaseLeft -= dt;
      if (this.phaseLeft <= 0) {
        if (this.phase === "warmup") {
          this.phase = "countdown"; this.phaseLeft = 3;
          g.prepareRound();
        } else this.beginLive();
      }
      return;
    }
    if (this.phase !== "playing") return;
    this.time += dt;
    if (isCourse(this) && this.ghostFrames.length < 6000) {
      this.ghostClock += dt;
      if (this.ghostClock >= 0.1) {
        this.ghostClock = 0;
        this.ghostFrames.push([this.time, ...g.player.pos.toArray(), g.player.yaw]);
      }
    }
    if (this.mode === "hunt") {
      this.huntLeft = Math.max(0, this.huntLeft - dt);
      if (this.huntLeft <= 0) this.finish();
      return;
    }
    if (this.mode === "survival") {
      if (!g.player.alive) { this.finish(); return; }
      if (g.bots.every(b => !b.alive)) {
        this.phase = "upgrade"; g.pause(); g.ui.waveUpgrade();
      }
      return;
    }
    if (this.mode === "challenges" && this.time >= CHALLENGES[this.options.challenge].duration) { this.finish(); return; }
    if (this.mode === "duel" && this.roundDelay > 0) {
      this.roundDelay -= dt;
      if (this.roundDelay <= 0) {
        if (Math.max(...this.rounds) >= Math.ceil(this.limit / 2)) {
          this.finish();
          return;
        }
        this.round++;
        g.respawn(g.player);
        g.respawn(g.bots[0]);
        g.toast(`ROUND ${this.round} · MELHOR DE ${this.limit}`);
      }
      return;
    }
    if (isCourse(this) || g.world.isRealCsCourse || g.world.teleporters?.length) {
      if (g.world.isRealCsCourse) {
        const p = g.player;
        if (p.freeFly) {
          if (isCourse(this)) return;
        } else {
        const r = p.radius || 0.3;
        const h = p.height || 1.36;
        const pMinX = p.pos.x - r, pMaxX = p.pos.x + r;
        const pMinY = p.pos.y + 0.04, pMaxY = p.pos.y + h - 0.10;
        const feetMaxY = p.pos.y + 0.45;
        const pMinZ = p.pos.z - r, pMaxZ = p.pos.z + r;

        const resetPlayerTo = (dest, yaw) => {
          p.pos.copy(dest);
          p.vel.set(0, 0, 0);
          p.yaw = yaw;
          p.grounded = false;
          p.onSurfSlope = false;
          p.surfNormal = null;
          p.crouching = false;
          p.coyote = 0;
          p.jumpBuffer = 0;
          p._lastPushIdx = -1;
          p.anchor = null;
          p.grappleState = "idle";
          p.voidTime = 0;
          g.world.rerollCourseRandoms?.();
        };

        // [R] restarts current stage (or active mini-checkpoint) cleanly on top of its platform, or void recovery
        if ((g.input.tap("reload") && this.time - this.lastRestartAt > 0.15) || p.pos.y < g.world.voidStartY) {
          this.lastRestartAt = this.time;
          this.lastTeleportAt = this.time;
          const activeMini =
            this.miniCheckpoint && this.miniCheckpoint.stageIndex === this.currentStage
              ? this.miniCheckpoint
              : null;
          const st = activeMini || g.world.csStages?.[this.currentStage] || g.world.csStages?.[0];
          const dest = st?.dest || g.world.courseSpawn || g.world.spawns[0];
          resetPlayerTo(dest, st?.yaw ?? g.world.courseYaw ?? 0);
          p.pitch = 0;
          g.audio.play("respawn", 0.4);
          if (isCourse(this)) return;
        }

        // Track entering a new CS Stage zone
        if (g.world.csStages?.length) {
          for (let si = 0; si < g.world.csStages.length; si++) {
            const st = g.world.csStages[si];
            const b = st.box;
            if (b && pMaxX >= b.minX && pMinX <= b.maxX && pMaxY >= b.minY && pMinY <= b.maxY && pMaxZ >= b.minZ && pMinZ <= b.maxZ) {
              if (this.currentStage !== si) {
                this.currentStage = si;
                this.miniCheckpoint = null;
                if (si > 0 && st.dest) {
                  g.profile.setCourseProgress(g.world.id, {
                    stage: si,
                    totalStages: g.world.csStages.length,
                    label: st.name,
                    dest: st.dest.toArray(),
                    yaw: st.yaw,
                  });
                }
              }
              break;
            }
          }
        }

        // Track entering an in-stage mini-checkpoint (e.g. stacked floors of bhop_badges Stage 1)
        if (g.world.csMiniCheckpoints?.length) {
          for (let ci = 0; ci < g.world.csMiniCheckpoints.length; ci++) {
            const cp = g.world.csMiniCheckpoints[ci];
            if (
              cp.stageIndex === this.currentStage &&
              pMaxX >= cp.minX && pMinX <= cp.maxX &&
              pMaxY >= cp.minY && pMinY <= cp.maxY &&
              pMaxZ >= cp.minZ && pMinZ <= cp.maxZ
            ) {
              if (this.miniCheckpoint?.id !== cp.id) {
                this.miniCheckpoint = cp;
                g.audio.play("head", 0.35);
              }
              break;
            }
          }
        }

        // Check ALL real CS trigger_teleport, respawn pits, and finish triggers
        if (this.time - this.lastTeleportAt > 0.16 && g.world.csTeleports?.length) {
          const px = p.pos.x, pyFeet = p.pos.y + 0.05, pz = p.pos.z;
          for (let ti = 0; ti < g.world.csTeleports.length; ti++) {
            const tp = g.world.csTeleports[ti];
            let inside = false;
            if (tp.inflated) {
              // Inflated triggers in airdrift-maps are pre-expanded by player hull: test feet point directly
              // (with tiny 0.05m horizontal forgiveness on RESPAWN pits so bhop block edges never false-trigger!)
              const pad = tp.isRespawnZone ? 0.05 : 0;
              inside =
                px >= tp.minX + pad &&
                px <= tp.maxX - pad &&
                pyFeet >= tp.minY &&
                pyFeet <= tp.maxY &&
                pz >= tp.minZ + pad &&
                pz <= tp.maxZ - pad;
            } else {
              const checkMaxY = tp.isRespawnZone ? feetMaxY : pMaxY;
              inside =
                pMaxX >= tp.minX &&
                pMinX <= tp.maxX &&
                checkMaxY >= tp.minY &&
                pMinY <= tp.maxY &&
                pMaxZ >= tp.minZ &&
                pMinZ <= tp.maxZ;
            }
            if (inside && tp.clipPlane) {
              inside = tp.clipPlane.nx * px + tp.clipPlane.nz * pz <= tp.clipPlane.maxD;
            }
            if (inside) {
              this.lastTeleportAt = this.time;
              resetPlayerTo(tp.dest, tp.yaw);
              if (tp.stageIndex >= 0) {
                if (this.currentStage !== tp.stageIndex) this.miniCheckpoint = null;
                this.currentStage = tp.stageIndex;
              }
              if (tp.isFinish) {
                this.loops++;
                this.currentStage = 0;
                this.miniCheckpoint = null;
                // Keep all unlocked stages permanently in the Level Selector after finishing a loop!
                g.profile.markCourseCompleted(g.world.id, g.world.csStages?.length || 0);
                g.audio.play("head");
                g.medal = `MAPA CONCLUÍDO! · VOLTA ${this.loops}`;
                g.medalAt = g.time;
              } else if (tp.isStageGate) {
                g.audio.play("head", 0.55);
                if (this.currentStage > 0) {
                  const st = g.world.csStages?.[this.currentStage];
                  g.profile.setCourseProgress(g.world.id, {
                    stage: this.currentStage,
                    totalStages: g.world.csStages?.length || 0,
                    label: st?.name || `FASE ${this.currentStage + 1}`,
                    dest: (st?.dest || tp.dest).toArray(),
                    yaw: st?.yaw ?? tp.yaw,
                  });
                }
              } else {
                g.audio.play("respawn", 0.35);
                if (this.currentStage > 0) {
                  const st = g.world.csStages?.[this.currentStage];
                  if (st?.dest) {
                    g.profile.setCourseProgress(g.world.id, {
                      stage: this.currentStage,
                      totalStages: g.world.csStages?.length || 0,
                      label: st.name,
                      dest: st.dest.toArray(),
                      yaw: st.yaw,
                    });
                  }
                }
              }
              break;
            }
          }
        }
        }
        if (isCourse(this)) return;
      }
      if (g.world.teleporters?.length) {
        const p = g.player;
        if (this.time - this.lastTeleportAt > 0.6) {
          for (const tp of g.world.teleporters) {
            if (p.pos.distanceTo(tp.from) < tp.radius) {
              this.lastTeleportAt = this.time;
              p.pos.copy(tp.to);
              p.vel.set(0, 0, 0);
              p.yaw = tp.yaw;
              p.anchor = null;
              p.grappleState = "idle";
              p.voidTime = 0;
              this.currentStage = tp.stageIndex % (g.world.stageZones?.length || 1);
              if (tp.isLoop) this.loops++;
              g.audio.play("head");
              g.medal = tp.label;
              g.medalAt = g.time;
              break;
            }
          }
        }
        const zone = g.world.stageZones?.[this.currentStage];
        if (zone && (p.pos.y < zone.fallY || g.input.tap("reload"))) {
          p.pos.copy(zone.respawn);
          p.vel.set(0, 0, 0);
          p.yaw = zone.yaw;
          p.anchor = null;
          p.grappleState = "idle";
          p.voidTime = 0;
          g.audio.play("respawn", 0.4);
        }
        if (isCourse(this)) return;
      }
      if (!isCourse(this)) {
        // Non-course modes (e.g. sandbox on Surf/Bhop map) continue normal match checks
      } else {
      const c = g.world.checkpoints[this.checkpoint];
      const rules = getModeRules(this.mode);
      g.world.rings.forEach((r, i) => {
        r.visible = i === this.checkpoint || i === this.checkpoint + 1;
        if (i === this.checkpoint) {
          const pulse = 1.25 + Math.sin(this.time * 6) * 0.14;
          r.scale.setScalar(pulse);
        } else if (i === this.checkpoint + 1) {
          r.scale.setScalar(0.65);
        }
      });
      if (
        c &&
        g.player.pos.distanceTo(c.p) < 3.6 &&
        (rules.courseAnyAction || c.action === "combo" || this.actions.has(c.action))
      ) {
        this.checkpoint++;
        g.player.vel.x *= 1.18;
        g.player.vel.z *= 1.18;
        g.player.grappleCD = 0;
        g.player.dashCD = 0;
        g.audio.play("head");
        g.toast(`PORTAL ${this.checkpoint}/${g.world.checkpoints.length} ✓`);
        this.challengeProgress = this.checkpoint;
        if (this.checkpoint === g.world.checkpoints.length) { this.success = true; this.finish(); }
      }
      return;
      }
    }
    if (!["challenges", "surf", "bhop"].includes(this.mode)) {
      if (
        this.time >= this.duration ||
        (!["duel", "sandbox", "training"].includes(this.mode) &&
          g.actors.some((a) => a.kills >= this.limit))
      )
        this.finish();
    }
  }
  beginLive() {
    this.phase = "playing"; this.phaseLeft = 0; this.time = 0;
    for (const key of Object.keys(this.stats)) this.stats[key] = 0;
    this.chain = 0; this.lastKill = -10; this.actions.clear(); this.checkpoint = 0; this.currentStage = 0; this.loops = 0; this.lastTeleportAt = -10; this.lastRestartAt = -10;
    this.g.flow?.reset(); this.g.replay?.reset();
    this.g.audio.play("respawn");
  }
  upgrade(kind) {
    if (this.phase !== "upgrade" || !["damage", "speed", "reload"].includes(kind)) return;
    if (kind === "reload") this.upgrades.reload = Math.max(0.4, this.upgrades.reload * 0.9);
    else this.upgrades[kind] = Math.min(2, this.upgrades[kind] + 0.1);
    this.wave++; this.phase = "playing";
    this.g.spawnWave();
    this.g.player.hp = 100; this.g.weapon.reset();
    this.g.resume();
  }
  onKill(victim, killer, zone, distance) {
    const g = this.g;
    if (this.phase !== "playing") return;
    if (victim.isPlayer && killer) {
      this.rivals.set(killer.name, (this.rivals.get(killer.name) || 0) + 1);
      this.rival = [...this.rivals].sort((a,b) => b[1]-a[1])[0][0];
    }
    if (killer?.isPlayer) {
      this.stats.longestKill = Math.max(this.stats.longestKill, distance);
      let medals = [];
      if (victim.name === this.rival) medals.push("RIVAL ABATIDO");
      if (!g.weapon.melee) {
        const id = g.profile.data.weapon;
        this.masteryKills[id] = (this.masteryKills[id] || 0) + 1;
      } else medals.push("LÂMINA LETAL");
      if (this.mode === "hunt") this.huntLeft = Math.min(120, this.huntLeft + 5 + (zone === "head" ? 4 : 0) + (!g.player.grounded ? 3 : 0) + (g.weapon.melee ? 6 : 0));
      const rules = getModeRules(this.mode);
      if (rules.healOnKill > 0 && g.player.alive) g.player.hp = Math.min(100, g.player.hp + rules.healOnKill);
      if (rules.ammoOnKill > 0 && g.weapon) {
        const cap = g.weapon.stats?.mag || 5;
        g.weapon.ammo = Math.min(cap, g.weapon.ammo + rules.ammoOnKill);
      }
      if (this.mode === "challenges") {
        if (this.options.challenge === "precision" && zone === "head") this.challengeProgress++;
        if (this.options.challenge === "aerial" && !g.player.grounded) this.challengeProgress++;
        if (this.options.challenge === "blade" && g.weapon.melee) this.challengeProgress++;
        if (this.options.challenge === "grappleAce" && (!g.player.grounded || g.time - g.player.lastGrapple < 2.2)) this.challengeProgress++;
      }
      if (zone === "head") medals.push("HEADSHOT");
      if (distance > 35) medals.push("LONGSHOT");
      if (!g.player.grounded) {
        medals.push("AIRSHOT");
        this.stats.airshots++;
      }
      if (!g.player.ads) {
        medals.push("NO SCOPE");
        this.stats.noScopes++;
      }
      if (g.time - g.player.lastGrapple < 2) {
        medals.push("GRAPPLE SHOT");
        this.stats.grappleKills++;
      }
      if (g.time - g.player.lastDash < 1.5) {
        medals.push("DASH SHOT");
        this.stats.dashKills++;
      }
      this.chain = g.time - this.lastKill < 4 ? this.chain + 1 : 1;
      this.lastKill = g.time;
      if (this.chain === 2) medals.push("DOUBLE KILL");
      if (this.chain >= 3) medals.push("TRIPLE KILL");
      if (g.lastKiller === victim) {
        medals.push("REVENGE");
        g.lastKiller = null;
      }
      g.medal = medals.join(" / ") || "ELIMINAÇÃO";
      g.medalAt = g.time;
      g.audio.play("kill");
      g.replay?.markKill(distance + (zone === "head" ? 50 : 0) + medals.length * 20, g.medal);
      if (this.mode === "challenges" && this.challengeProgress >= CHALLENGES[this.options.challenge].goal) { this.success = true; this.finish(); }
    }
    if (this.mode === "duel") {
      this.rounds[victim.isPlayer ? 1 : 0]++;
      this.roundDelay = 2.5;
    }
  }
  finish(aborted = false) {
    if (this.ended) return;
    if (this.phase === "warmup" || this.phase === "countdown") { this.ended = true; this.g.menu(); return; }
    this.ended = true;
    const g = this.g,
      p = g.profile.data,
      s = this.stats,
      before = p.mmr;
    const competitive = this.mode === "competitive";
    let win =
      this.mode === "duel"
        ? this.rounds[0] > this.rounds[1]
        : g.player.kills > Math.max(0, ...g.bots.map((b) => b.kills));
    if (["training", "movement", "surf", "bhop", "sandbox"].includes(this.mode)) win = true;
    if (this.mode === "challenges") win = this.success;
    if (aborted) win = false;
    const margin = g.player.kills - Math.max(0, ...g.bots.map((b) => b.kills));
    const delta = competitive
      ? ratingChange(
          before,
          this.lobby,
          win,
          g.player.kills,
          g.player.deaths,
          margin,
        )
      : 0;
    p.mmr = Math.max(0, before + delta);
    p.highestMMR = Math.max(p.highestMMR, p.mmr);
    const xp = Math.round(
      25 +
        g.player.kills * 35 +
        s.headshots * 10 +
        Math.min(300, this.time / 3) +
        (win ? 100 : 0),
    );
    p.xp += xp;
    for (const [id,count] of Object.entries(this.masteryKills)) p.mastery[id] = (p.mastery[id] || 0) + count;
    const previousAccuracy = p.history.length ? p.history.slice(0,5).reduce((n,h) => n+h.accuracy,0)/Math.min(5,p.history.length) : null;
    const st = p.stats;
    st.matches++;
    st.wins += win ? 1 : 0;
    st.losses += win ? 0 : 1;
    st.kills += g.player.kills;
    st.deaths += g.player.deaths;
    for (const k of [
      "shots",
      "hits",
      "headshots",
      "airshots",
      "noScopes",
      "grappleKills",
      "dashKills",
    ])
      st[k] += s[k];
    st.playtime += this.time;
    st.longestKill = Math.max(st.longestKill, s.longestKill);
    const accuracy = s.shots ? (s.hits / s.shots) * 100 : 0;
    const result = ["training", "movement", "sandbox", "hunt", "survival"].includes(this.mode)
      ? "COMPLETE"
      : win
        ? "WIN"
        : "LOSS";
    p.history.unshift({
      date: Date.now(),
      mode: this.mode,
      map: this.options.map,
      result,
      kills: g.player.kills,
      deaths: g.player.deaths,
      accuracy,
      headshots: s.headshots,
      before,
      after: p.mmr,
      rank: rank(p.mmr),
    });
    p.history = p.history.slice(0, 50);
    if (this.mode === "movement" && this.checkpoint === g.world.checkpoints.length && this.options.modifier === "standard") {
      const map=this.options.map;
      p.records.movementByMap ||= { skybreak: p.records.movement || 0, breakwater: 0 };
      p.ghosts ||= {};
      const best=p.records.movementByMap[map] || 0;
      if (!best || this.time < best) {
        p.records.movementByMap[map] = this.time;
        p.records.movement = Math.min(...Object.values(p.records.movementByMap).filter(Boolean));
        p.ghosts[map] = { map, time: this.time, frames: this.ghostFrames };
        if(map==="skybreak") p.ghost=p.ghosts[map];
      }
    }
    if (this.mode === "training")
      p.records.training = Math.max(p.records.training, g.player.kills);
    g.profile.save();
    g.profile.flush();
    g.result = {
      result,
      win,
      xp,
      before,
      after: p.mmr,
      delta: p.mmr - before,
      accuracy,
      previousAccuracy,
      tip: accuracy < 35 ? "Espere a mira estabilizar e pratique tiros únicos antes de acelerar." : s.headshots < g.player.kills * 0.3 ? "Você já conecta tiros: mantenha a mira na altura da cabeça nas travessias." : g.player.deaths > g.player.kills ? "Seu tiro está funcionando. Troque de posição após cada disparo e use cobertura." : "Bom controle. Tente conectar grapple, dash e um acerto aéreo.",
      aborted,
    };
    g.showResult();
  }
}
