import { getModeRules, isCourse, isDefusal } from "../systems/Rules.js";
import { ratingChange, rank, competitiveDifficulty } from "../ranking/RankSystem.js";
import { awardKillMoney, defaultPistolForTeam, getLossBonusAmount } from "./Economy.js";
import { SC_UTILITY_CATALOG } from "../weapons/guns/ScCsgoGunCatalog.js";

export class MatchManager {
  constructor(game, options) {
    this.g = game;
    this.mode = options.mode;
    this.options = { ...options };
    this.limit = options.score;
    this.duration = (options.minutes || 40) * 60;
    this.time = 0;
    const rules = getModeRules(this.mode);
    const hasWarmup = rules.warmup > 0;
    this.defusal = !!rules.defusal;
    this.rules = rules;

    if (this.defusal) {
      this.phase = "freeze";
      this.phaseLeft = rules.freezeTime || 5;
    } else {
      this.phase = hasWarmup ? "warmup" : "playing";
      this.phaseLeft = hasWarmup ? rules.warmup : 0;
    }

    this.buyLeft = rules.buyTime || 20;
    this.roundTimeLeft = rules.roundTime || 115;
    this.bombPlanted = false;
    this.roundBanner = null;
    this.teamScore = { ct: 0, t: 0 };
    this.lossStreak = { ct: 1, t: 1 };
    this.teamSiteChoice = Math.random() < 0.5 ? 0 : 1;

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

    if (this.defusal) {
      this._updateDefusal(dt);
      return;
    }

    if (this.phase === "warmup" || this.phase === "countdown") {
      this.phaseLeft -= dt;
      if (this.phaseLeft <= 0) {
        if (this.phase === "warmup") {
          this.phase = "countdown";
          this.phaseLeft = 3;
          g.prepareRound();
        } else {
          this.beginLive();
        }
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
            p.tempGravityTimer = 0;
            p.tempGravityMult = 1;
            p.anchor = null;
            p.grappleState = "idle";
            p.voidTime = 0;
            g.world.rerollCourseRandoms?.();
          };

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

          if (this.time - this.lastTeleportAt > 0.16 && g.world.csTeleports?.length) {
            const px = p.pos.x, pyFeet = p.pos.y + 0.05, pz = p.pos.z;
            for (let ti = 0; ti < g.world.csTeleports.length; ti++) {
              const tp = g.world.csTeleports[ti];
              if (tp.minStageIndex != null && this.currentStage < tp.minStageIndex) continue;
              if (tp.maxStageIndex != null && this.currentStage > tp.maxStageIndex) continue;
              let inside = false;
              if (tp.inflated) {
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
                const curStageObj = tp.respawnToCurrentStage ? g.world.csStages?.[this.currentStage] : null;
                const tpDest = curStageObj?.dest || tp.dest;
                const tpYaw = curStageObj?.yaw ?? tp.yaw;
                resetPlayerTo(tpDest, tpYaw);
                if (!tp.respawnToCurrentStage && tp.stageIndex >= 0) {
                  if (this.currentStage !== tp.stageIndex) this.miniCheckpoint = null;
                  this.currentStage = tp.stageIndex;
                }
                if (tp.isFinish) {
                  this.loops++;
                  this.currentStage = 0;
                  this.miniCheckpoint = null;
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
    }

    if (this.mode === "deathmatch") {
      if (this.time >= this.duration || g.actors.some((a) => a.kills >= this.limit)) {
        this.finish();
      }
    }
  }

  _updateDefusal(dt) {
    const g = this.g;
    const rules = this.rules;

    if (this.phase === "freeze") {
      this.phaseLeft -= dt;
      if (this.phaseLeft <= 0) {
        this.phase = "playing";
        this.phaseLeft = 0;
        this.roundBanner = null;
      }
      return;
    }

    if (this.phase === "roundEnd") {
      this.phaseLeft -= dt;
      if (this.phaseLeft <= 0) {
        const half = rules.halfRounds || 12;
        const winTarget = rules.winRounds || 13;
        const maxScore = Math.max(this.teamScore.ct, this.teamScore.t);
        if (maxScore >= winTarget || this.round >= half * 2) {
          this.finish();
          return;
        }
        this.round++;
        this.startDefusalRound(this.round);
      }
      return;
    }

    if (this.phase !== "playing") return;
    this.time += dt;
    this.buyLeft = Math.max(0, this.buyLeft - dt);

    if (!this.bombPlanted) {
      this.roundTimeLeft = Math.max(0, this.roundTimeLeft - dt);
      if (this.roundTimeLeft <= 0) {
        this._endDefusalRound("ct", "TEMPO ESGOTADO", { timeout: true });
        return;
      }
    } else {
      const c4 = g.utility?.c4Planted;
      if (c4 && !c4.exploded && c4.timer <= 0) {
        c4.exploded = true;
        g.audio.playSample?.(SC_UTILITY_CATALOG.c4.sounds.explode, 0.95);
        g.effects.burst(c4.pos, 0xff7733, 60, 14, 1.1, 2);
        const radius = Math.max(24, (c4.site?.bombDamagePower || 1800) * 0.018);
        for (const a of g.actors) {
          if (!a.alive) continue;
          const d = a.pos.distanceTo(c4.pos);
          if (d < radius) {
            const dmg = Math.max(40, (1 - d / radius) * 420);
            g.damage(a, dmg, null, "bomb", d, "c4");
          }
        }
        this._endDefusalRound("t", "BOMBA DETONADA", { bombExploded: true });
        return;
      }
    }

    const aliveT = g.actors.filter((a) => a.alive && a.team === "t").length;
    const aliveCT = g.actors.filter((a) => a.alive && a.team === "ct").length;
    if (aliveCT === 0) {
      this._endDefusalRound("t", "CT ELIMINADOS");
    } else if (aliveT === 0 && !this.bombPlanted) {
      this._endDefusalRound("ct", "TERRORISTAS ELIMINADOS");
    }
  }

  startDefusalRound(roundNum) {
    const g = this.g;
    const rules = this.rules;
    const half = rules.halfRounds || 12;
    const isHalftime = roundNum === half + 1;

    if (isHalftime) {
      // Halftime side swap: CT <-> T scores swap with players, money resets to startMoney
      const prevCt = this.teamScore.ct;
      this.teamScore.ct = this.teamScore.t;
      this.teamScore.t = prevCt;
      this.lossStreak = { ct: 1, t: 1 };
      for (const a of g.actors) {
        a.team = a.team === "t" ? "ct" : "t";
        a.money = rules.startMoney;
        a.armor = 0;
        a.helmet = false;
        a.hasDefuseKit = false;
        a.hasC4 = false;
        a.primary = null;
        a.pistol = defaultPistolForTeam(a.team);
        a.grenades = [];
      }
      g.weapon?.reset(false);
    }

    for (const a of g.actors) {
      a.roundKills = 0;
      a.roundHeadshots = 0;
    }

    const tStrats = ["A_EXEC", "B_RUSH", "SPLIT_A", "SPLIT_B", "DEFAULT_HOLD"];
    const ctStrats = ["STD_212", "AGG_MID", "STACK_A", "STACK_B"];
    const pickT = tStrats[Math.floor(Math.random() * tStrats.length)];
    const pickCT = ctStrats[Math.floor(Math.random() * ctStrats.length)];
    this.teamStrats = { t: pickT, ct: pickCT };
    this.roundStartAt = g.time;
    if (!g.aiAdaptive) {
      g.aiAdaptive = {
        ct: { aim: 0, react: 0, spray: 0 },
        t: { aim: 0, react: 0, spray: 0 },
        lastContact: null,
      };
    } else {
      g.aiAdaptive.lastContact = null;
    }

    this.phase = "freeze";
    this.phaseLeft = rules.freezeTime || 8;
    this.buyLeft = rules.buyTime || 30;
    this.roundPurchases = [];
    this.roundTimeLeft = rules.roundTime || 115;
    this.bombPlanted = false;
    this.roundBanner = isHalftime
      ? { winnerTeam: "swap", title: "INTERVALO · LADOS INVERTIDOS", reason: "2º TEMPO INICIADO", until: g.time + 3.4 }
      : roundNum === 1
        ? { winnerTeam: g.player.team, title: `ROUND ${roundNum}`, reason: g.player.team === "t" ? "LEVE E PLANTE A C4 NO SITE A OU B" : "DEFENDA OS BOMBSITES A E B", until: g.time + 3.2 }
        : null;
    this.teamSiteChoice = pickT.includes("B") ? 1 : pickT.includes("A") ? 0 : (Math.random() < 0.5 ? 0 : 1);

    g.prepareDefusalRound?.(roundNum);
  }

  onC4Planted(planter, pos, site) {
    if (!this.defusal || this.bombPlanted || this.phase !== "playing") return;
    const g = this.g;
    this.bombPlanted = true;
    g.utility?.plantC4(pos, site, this.rules.bombTime || 40);
    if (planter) {
      const cap = this.rules.maxMoney || 16000;
      planter.money = Math.min(cap, (planter.money || 0) + 300);
    }
    const siteLabel = site?.name ? `BOMBSITE ${site.name}` : "BOMBSITE";
    this.roundBanner = { winnerTeam: "t", title: "A BOMBA FOI PLANTADA", reason: siteLabel, until: g.time + 2.8 };
  }

  onC4Defused(defuser) {
    if (!this.defusal || !this.bombPlanted || this.phase !== "playing") return;
    const g = this.g;
    g.audio.playSample?.(SC_UTILITY_CATALOG.c4.sounds.disarmFinish, 0.85);
    if (defuser) {
      const cap = this.rules.maxMoney || 16000;
      defuser.money = Math.min(cap, (defuser.money || 0) + 300);
    }
    this._endDefusalRound("ct", "BOMBA DESARMADA", { plantedAndDefused: true });
  }

  _endDefusalRound(winnerTeam, reason, opts = {}) {
    if (this.phase === "roundEnd" || this.ended) return;
    const g = this.g;
    const rules = this.rules;
    const loserTeam = winnerTeam === "t" ? "ct" : "t";

    this.phase = "roundEnd";
    this.phaseLeft = 3.8;
    this.teamScore[winnerTeam]++;
    g.ui?.closeBuyMenu?.();

    const winBonus = opts.bombExploded || opts.plantedAndDefused ? 3500 : 3250;
    const lossAward = getLossBonusAmount(this.lossStreak[loserTeam]);
    this.lossStreak[loserTeam] = Math.min(4, this.lossStreak[loserTeam] + 1);
    this.lossStreak[winnerTeam] = Math.max(0, this.lossStreak[winnerTeam] - 1);

    const cap = rules.maxMoney || 16000;
    const ecoMult = this.options.modifier === "overdrive" ? 4 : this.mode === "casual" ? 0.85 : 1;

    for (const a of g.actors) {
      let gain = a.team === winnerTeam ? winBonus : lossAward;
      if (opts.timeout && a.team === "t" && a.alive) gain = 0; // CS2 rule: saved T gets $0 on timeout
      if (opts.plantedAndDefused && a.team === "t") gain += 600;
      a.money = Math.min(cap, (a.money || 0) + Math.round(gain * ecoMult));
    }

    this.roundBanner = {
      winnerTeam,
      title: winnerTeam === "ct" ? "CONTRATERRORISTAS VENCERAM" : "TERRORISTAS VENCERAM",
      reason,
      until: g.time + 3.6,
    };
    g.audio.play(winnerTeam === g.player.team ? "kill" : "hurt", 0.7);
  }

  beginLive() {
    this.phase = "playing";
    this.phaseLeft = 0;
    this.time = 0;
    for (const key of Object.keys(this.stats)) this.stats[key] = 0;
    this.chain = 0;
    this.lastKill = -10;
    this.actions.clear();
    this.checkpoint = 0;
    this.currentStage = 0;
    this.loops = 0;
    this.lastTeleportAt = -10;
    this.lastRestartAt = -10;
    this.g.flow?.reset();
    this.g.replay?.reset();
    this.g.audio.play("respawn");
  }

  onKill(victim, killer, zone, distance, weaponId = null) {
    const g = this.g;
    if (this.phase !== "playing" && this.phase !== "roundEnd") return;

    if (this.defusal && killer && killer !== victim && !g.isAlly?.(killer, victim)) {
      awardKillMoney(killer, weaponId || (killer.isPlayer ? g.weapon.getActiveWeaponId() : killer.weapon), this.mode === "casual");
    }

    if (victim.isPlayer && killer) {
      this.rivals.set(killer.name, (this.rivals.get(killer.name) || 0) + 1);
      this.rival = [...this.rivals].sort((a, b) => b[1] - a[1])[0][0];
    }
    if (killer?.isPlayer && killer !== victim) {
      this.stats.longestKill = Math.max(this.stats.longestKill, distance);
      const medals = [];
      if (victim.name === this.rival) medals.push("RIVAL ABATIDO");
      if (!g.weapon.melee) {
        const id = weaponId || g.weapon.getActiveWeaponId?.() || g.profile.data.weapon;
        this.masteryKills[id] = (this.masteryKills[id] || 0) + 1;
      } else {
        medals.push("LÂMINA LETAL");
      }
      const rules = getModeRules(this.mode);
      if (rules.healOnKill > 0 && g.player.alive) g.player.hp = Math.min(100, g.player.hp + rules.healOnKill);
      if (rules.ammoOnKill > 0 && g.weapon?.spec) {
        g.weapon.ammo = Math.min(g.weapon.spec.mag, g.weapon.ammo + rules.ammoOnKill);
      }
      if (zone === "head") medals.push("HEADSHOT");
      if (distance > 35) medals.push("LONGSHOT");
      this.chain = g.time - this.lastKill < 4 ? this.chain + 1 : 1;
      this.lastKill = g.time;
      if (this.chain === 2) medals.push("DOUBLE KILL");
      if (this.chain >= 3) medals.push("TRIPLE KILL");
      if (this.chain >= 5) medals.push("ACE!");
      if (g.lastKiller === victim) {
        medals.push("REVENGE");
        g.lastKiller = null;
      }
      const killLabel = medals.join(" / ") || "ELIMINAÇÃO";
      if (!this.defusal && this.mode !== "deathmatch") {
        g.medal = killLabel;
        g.medalAt = g.time;
      }
      g.audio.play("kill");
      g.replay?.markKill(distance + (zone === "head" ? 50 : 0) + medals.length * 20, killLabel);
    }
  }

  finish(aborted = false) {
    if (this.ended) return;
    if (this.phase === "warmup" || this.phase === "countdown") {
      this.ended = true;
      this.g.menu();
      return;
    }
    this.ended = true;
    const g = this.g,
      p = g.profile.data,
      s = this.stats,
      before = p.mmr;
    const competitive = this.mode === "competitive";
    const playerTeam = g.player.team || "t";
    const oppTeam = playerTeam === "t" ? "ct" : "t";

    let win = this.defusal
      ? this.teamScore[playerTeam] > this.teamScore[oppTeam]
      : g.player.kills > Math.max(0, ...g.bots.map((b) => b.kills));
    if (["training", "surf", "bhop"].includes(this.mode)) win = true;
    if (aborted) win = false;

    const margin = this.defusal
      ? (this.teamScore[playerTeam] - this.teamScore[oppTeam]) * 2
      : g.player.kills - Math.max(0, ...g.bots.map((b) => b.kills));

    const delta = competitive
      ? ratingChange(before, this.lobby, win, g.player.kills, g.player.deaths, margin)
      : 0;
    p.mmr = Math.max(0, before + delta);
    p.highestMMR = Math.max(p.highestMMR, p.mmr);
    const xp = Math.round(
      35 + g.player.kills * 30 + s.headshots * 10 + Math.min(350, this.time / 3) + (win ? 140 : 0),
    );
    p.xp += xp;
    for (const [id, count] of Object.entries(this.masteryKills)) {
      p.mastery[id] = (p.mastery[id] || 0) + count;
    }
    const previousAccuracy = p.history.length
      ? p.history.slice(0, 5).reduce((n, h) => n + h.accuracy, 0) / Math.min(5, p.history.length)
      : null;
    const st = p.stats;
    st.matches++;
    st.wins += win ? 1 : 0;
    st.losses += win ? 0 : 1;
    st.kills += g.player.kills;
    st.deaths += g.player.deaths;
    for (const k of ["shots", "hits", "headshots", "airshots", "noScopes", "grappleKills", "dashKills"]) {
      st[k] += s[k];
    }
    st.playtime += this.time;
    st.longestKill = Math.max(st.longestKill, s.longestKill);
    const accuracy = s.shots ? (s.hits / s.shots) * 100 : 0;
    const result = this.mode === "training" || this.mode === "surf" || this.mode === "bhop"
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
    if (this.mode === "training") p.records.training = Math.max(p.records.training, g.player.kills);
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
      scoreCT: this.teamScore.ct,
      scoreT: this.teamScore.t,
      playerTeam,
      tip:
        accuracy < 35
          ? "Pare o movimento com Shift ou agache antes de disparar os primeiros tiros do spray."
          : s.headshots < g.player.kills * 0.3
            ? "Mantenha a mira sempre na altura da cabeça nos ângulos de entrada dos sites."
            : g.player.deaths > g.player.kills
              ? "Use smokes e flashbangs (tecla B / Slot 4) para abrir espaço com sua equipe."
              : "Excelente noção tática e controle de economia!",
      aborted,
    };
    g.showResult();
  }
}
