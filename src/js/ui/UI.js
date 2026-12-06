import { KNIFE_SKINS, resolveKnifeSkin } from "../weapons/knives/KnifeSkins.js";
import { Garage } from "./Garage.js";
import { MODIFIERS, CHALLENGES, encodeChallenge, decodeChallenge, isCourse, seededRandom } from "../systems/Rules.js";
import { MAPS, BOT_VOTER_NAMES, usesMapVote, resolveMapId } from "../world/MapCatalog.js";
import {
  CONFIG,
  WEAPONS,
  KNIVES,
  DIFFICULTIES,
  MODES,
  DEFAULT_SETTINGS,
  DEFAULT_BINDS,
  PRESETS,
} from "../config.js";
import { rank } from "../ranking/RankSystem.js";
import { freshProfile, validateSave } from "../progression/PlayerProfile.js";
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const num = (n) => Math.round(n).toLocaleString("pt-BR");
const key = (k) =>
  k
    .replace("Key", "")
    .replace("Left", "")
    .replace("Right", "")
    .replace("Mouse0", "M1")
    .replace("Mouse2", "M2")
    .replace("Space", "ESPAÃ‡O");
export class UI {
  constructor(g) {
    this.g = g;
    this.el = document.querySelector("#ui");
    this.h = document.querySelector("#hud");
    this.options = {
      mode: "casual",
      difficulty: 2,
      bots: 6,
      score: 15,
      minutes: 5,
      modifier: "standard",
      challenge: "precision",
      map: "skybreak",
    };
    this.tab = "GRAPHICS";
    this.settingOrigin = "home";
    this.hudReady = false;
    this.lastHud = -Infinity;
    this.lastHud = 0;
    ¶»§q«^