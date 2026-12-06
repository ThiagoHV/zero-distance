import { CHALLENGES, isCourse, isTargets } from "../systems/Rules.js";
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
    this.duration = options.minutes * 60;
    this.time = 0;
    const hasWarmup = [
      "casual",
      "deathmatch",
      "duel",
      "competitive",
      "survival",
      "hunt",
    ].includes(this.mode);
    this.phase = hasWarmup ? "warmup" : "playing";
    this.phaseLeft = hasWarmup ? 60 : 0;
    this.wave = 1;
    this.huntLeft = 35;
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
    this.lobby = this.mode === "competitive" ? this.difficulty * 520 + 260 : 0¶»§q«^