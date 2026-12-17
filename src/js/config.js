import { SC_KNIVES } from './weapons/knives/scscgoknives/ScCsgoCatalog.js';

export const CONFIG = Object.freeze({
  NAME: "ZERO DISTANCE",
  VERSION: "4.0.0",
  SAVE_VERSION: 2,
  PLAYER_SPEED: 6.35, // CS2 knife run speed (~250 u/s)
  SPRINT_SPEED: 6.35,
  WALK_SPEED: 3.3,    // Shift walk (silent in CS2)
  CROUCH_SPEED: 2.35, // Ctrl crouch
  JUMP_FORCE: 7.75,
  GRAVITY: 20.5,
  AIR_CONTROL: 5,
  GLIDE_GRAVITY: 7,
  GLIDE_SPEED: 3.5,
  DASH_FORCE: 24,
  DASH_DURATION: 0.18,
  HEALTH_REGEN_DELAY: 0,
  HEALTH_REGEN_RATE: 0,
  GRAPPLE_REEL_SPEED: 6,
  GRAPPLE_STIFFNESS: 20,
  GRAPPLE_DAMPING: 2,
  DASH_COOLDOWN: 2,
  GRAPPLE_RANGE: 18,
  GRAPPLE_LAUNCH_SPEED: 24,
  GRAPPLE_RETRACT_SPEED: 32,
  GRAPPLE_FORCE: 35,
  GRAPPLE_COOLDOWN: 1.8,
  PLAYER_HEALTH: 100,
  RESPAWN_TIME: 2.5,
  BOT_LIMIT: 20,
  FOV: 90,
  ADS_FOV: 28,
  COYOTE: 0.12,
  JUMP_BUFFER: 0.15,
});

export const WEAPONS = {
  // Pistols (Slot 2)
  glock18:      { name: "GLOCK-18",      category: "pistol", slot: 2, team: "t",    price: 200,  killAward: 300, damage: 30, armorPen: 0.47, interval: 0.15, reload: 2.2, mag: 20, reserve: 120, zoom: 0,  mobility: 0.96, spread: 0.011, recoil: 0.016, auto: false, pellets: 1, headshotMult: 4.0, color: 0x9aa4b2 },
  usp_silencer: { name: "USP-S",         category: "pistol", slot: 2, team: "ct",   price: 200,  killAward: 300, damage: 35, armorPen: 0.505,interval: 0.17, reload: 2.2, mag: 12, reserve: 24,  zoom: 0,  mobility: 0.96, spread: 0.006, recoil: 0.015, auto: false, pellets: 1, headshotMult: 4.0, silenced: true, color: 0xaab4c2 },
  p250:         { name: "P250",          category: "pistol", slot: 2, team: "both", price: 300,  killAward: 300, damage: 38, armorPen: 0.64, interval: 0.15, reload: 2.2, mag: 13, reserve: 26,  zoom: 0,  mobility: 0.96, spread: 0.009, recoil: 0.019, auto: false, pellets: 1, headshotMult: 4.0, color: 0x8e99a6 },
  fiveseven:    { name: "FIVE-SEVEN",    category: "pistol", slot: 2, team: "ct",   price: 500,  killAward: 300, damage: 32, armorPen: 0.91, interval: 0.15, reload: 2.2, mag: 20, reserve: 100, zoom: 0,  mobility: 0.96, spread: 0.008, recoil: 0.017, auto: false, pellets: 1, headshotMult: 4.0, color: 0x7694b8 },
  tec9:         { name: "TEC-9",         category: "pistol", slot: 2, team: "t",    price: 500,  killAward: 300, damage: 33, armorPen: 0.90, interval: 0.12, reload: 2.5, mag: 18, reserve: 90,  zoom: 0,  mobility: 0.96, spread: 0.012, recoil: 0.020, auto: false, pellets: 1, headshotMult: 4.0, color: 0xa8927a },
  deagle:       { name: "DESERT EAGLE",  category: "pistol", slot: 2, team: "both", price: 700,  killAward: 300, damage: 63, armorPen: 0.93, interval: 0.225,reload: 2.2, mag: 7,  reserve: 35,  zoom: 0,  mobility: 0.92, spread: 0.005, recoil: 0.048, auto: false, pellets: 1, headshotMult: 4.0, color: 0xd9dee6 },

  // Mid-Tier (SMGs & Shotguns - Slot 1)
  mac10:        { name: "MAC-10",        category: "smg",    slot: 1, team: "t",    price: 1050, killAward: 600, damage: 29, armorPen: 0.57, interval: 0.075,reload: 2.6, mag: 30, reserve: 100, zoom: 0,  mobility: 0.96, spread: 0.024, recoil: 0.017, auto: true,  pellets: 1, headshotMult: 4.0, color: 0xb88b5e },
  mp9:          { name: "MP9",           category: "smg",    slot: 1, team: "ct",   price: 1250, killAward: 600, damage: 26, armorPen: 0.60, interval: 0.070,reload: 2.1, mag: 30, reserve: 120, zoom: 0,  mobility: 0.96, spread: 0.019, recoil: 0.015, auto: true,  pellets: 1, headshotMult: 4.0, color: 0x6ea6d9 },
  mp5sd:        { name: "MP5-SD",        category: "smg",    slot: 1, team: "both", price: 1500, killAward: 600, damage: 27, armorPen: 0.625,interval: 0.080,reload: 2.9, mag: 30, reserve: 120, zoom: 0,  mobility: 0.94, spread: 0.017, recoil: 0.014, auto: true,  pellets: 1, headshotMult: 4.0, silenced: true, color: 0x5ef2df },
  ump45:        { name: "UMP-45",        category: "smg",    slot: 1, team: "both", price: 1200, killAward: 600, damage: 35, armorPen: 0.65, interval: 0.090,reload: 3.5, mag: 25, reserve: 100, zoom: 0,  mobility: 0.92, spread: 0.018, recoil: 0.020, auto: true,  pellets: 1, headshotMult: 4.0, color: 0x7b8794 },
  p90:          { name: "P90",           category: "smg",    slot: 1, team: "both", price: 2350, killAward: 300, damage: 26, armorPen: 0.69, interval: 0.070,reload: 3.3, mag: 50, reserve: 100, zoom: 0,  mobility: 0.92, spread: 0.022, recoil: 0.016, auto: true,  pellets: 1, headshotMult: 4.0, color: 0x94a3b8 },
  nova:         { name: "NOVA",          category: "heavy",  slot: 1, team: "both", price: 1050, killAward: 900, damage: 26, armorPen: 0.50, interval: 0.88, reload: 3.2, mag: 8,  reserve: 32,  zoom: 0,  mobility: 0.88, spread: 0.055, recoil: 0.045, auto: false, pellets: 9, headshotMult: 4.0, color: 0xa6896b },
  xm1014:       { name: "XM1014",        category: "heavy",  slot: 1, team: "both", price: 2000, killAward: 900, damage: 20, armorPen: 0.80, interval: 0.35, reload: 2.8, mag: 7,  reserve: 32,  zoom: 0,  mobility: 0.86, spread: 0.062, recoil: 0.040, auto: true,  pellets: 6, headshotMult: 4.0, color: 0x6b7785 },

  // Rifles & Snipers (Slot 1)
  galilar:      { name: "GALIL AR",      category: "rifle",  slot: 1, team: "t",    price: 1800, killAward: 300, damage: 30, armorPen: 0.775,interval: 0.090,reload: 3.0, mag: 35, reserve: 90,  zoom: 0,  mobility: 0.86, spread: 0.012, recoil: 0.022, auto: true,  pellets: 1, headshotMult: 4.0, color: 0xd9a76a },
  famas:        { name: "FAMAS",         category: "rifle",  slot: 1, team: "ct",   price: 2050, killAward: 300, damage: 30, armorPen: 0.70, interval: 0.090,reload: 3.3, mag: 25, reserve: 90,  zoom: 0,  mobility: 0.88, spread: 0.010, recoil: 0.020, auto: true,  pellets: 1, headshotMult: 4.0, color: 0x6a9bd9 },
  ak47:         { name: "AK-47",         category: "rifle",  slot: 1, team: "t",    price: 2700, killAward: 300, damage: 36, armorPen: 0.775,interval: 0.100,reload: 2.45,mag: 30, reserve: 90,  zoom: 0,  mobility: 0.86, spread: 0.008, recoil: 0.027, auto: true,  pellets: 1, headshotMult: 4.0, color: 0xeab66c },
  m4a1s:        { name: "M4A1-S",        category: "rifle",  slot: 1, team: "ct",   price: 2900, killAward: 300, damage: 38, armorPen: 0.70, interval: 0.100,reload: 3.1, mag: 20, reserve: 80,  zoom: 0,  mobility: 0.90, spread: 0.005, recoil: 0.017, auto: true,  pellets: 1, headshotMult: 4.0, silenced: true, color: 0x64d8ff },
  m4a4:         { name: "M4A4",          category: "rifle",  slot: 1, team: "ct",   price: 3000, killAward: 300, damage: 33, armorPen: 0.70, interval: 0.090,reload: 3.1, mag: 30, reserve: 90,  zoom: 0,  mobility: 0.90, spread: 0.007, recoil: 0.021, auto: true,  pellets: 1, headshotMult: 4.0, color: 0x72b6f0 },
  sg556:        { name: "SG 553",        category: "rifle",  slot: 1, team: "t",    price: 3000, killAward: 300, damage: 30, armorPen: 1.00, interval: 0.110,reload: 2.8, mag: 30, reserve: 90,  zoom: 42, mobility: 0.84, spread: 0.007, recoil: 0.022, auto: true,  pellets: 1, headshotMult: 4.0, color: 0xa8ed78 },
  aug:          { name: "AUG",           category: "rifle",  slot: 1, team: "ct",   price: 3300, killAward: 300, damage: 28, armorPen: 0.90, interval: 0.100,reload: 3.8, mag: 30, reserve: 90,  zoom: 42, mobility: 0.88, spread: 0.006, recoil: 0.019, auto: true,  pellets: 1, headshotMult: 4.0, color: 0xb8a3ff },
  ssg08:        { name: "SSG 08",        category: "sniper", slot: 1, team: "both", price: 1700, killAward: 300, damage: 88, armorPen: 0.85, interval: 1.25, reload: 3.7, mag: 10, reserve: 90,  zoom: 38, zoom2: 18, mobility: 0.92, spread: 0.014, recoil: 0.032, auto: false, pellets: 1, headshotMult: 4.0, color: 0xdfff77 },
  awp:          { name: "AWP",           category: "sniper", slot: 1, team: "both", price: 4750, killAward: 100, damage: 115,armorPen: 0.975,interval: 1.46, reload: 3.67,mag: 5,  reserve: 30,  zoom: 34, zoom2: 14, mobility: 0.80, spread: 0.045, recoil: 0.055, auto: false, pellets: 1, headshotMult: 4.0, color: 0x72d6d0 },
  g3sg1:        { name: "G3SG1",         category: "sniper", slot: 1, team: "t",    price: 5000, killAward: 300, damage: 80, armorPen: 0.825,interval: 0.25, reload: 4.7, mag: 20, reserve: 90,  zoom: 34, zoom2: 16, mobility: 0.84, spread: 0.025, recoil: 0.036, auto: true,  pellets: 1, headshotMult: 4.0, color: 0xffa46c },
  scar20:       { name: "SCAR-20",       category: "sniper", slot: 1, team: "ct",   price: 5000, killAward: 300, damage: 80, armorPen: 0.825,interval: 0.25, reload: 3.1, mag: 20, reserve: 90,  zoom: 34, zoom2: 16, mobility: 0.84, spread: 0.025, recoil: 0.036, auto: true,  pellets: 1, headshotMult: 4.0, color: 0xffbf68 },
};

export const LEGACY_WEAPON_ALIASES = Object.freeze({
  scout: "ssg08",
  ranger: "awp",
  titan: "g3sg1",
  viper: "sg556",
  spectre: "aug",
  rail: "scar20",
});

export const resolveWeaponId = (id) =>
  Object.hasOwn(WEAPONS, id) ? id : (LEGACY_WEAPON_ALIASES[id] || "ak47");

export const KNIVES = SC_KNIVES;
export const HITBOX = { head: 4.0, torso: 1.0, stomach: 1.25, arms: 0.75, legs: 0.75 };

export const DIFFICULTIES = [
  ["RECRUTA",      1.15, 0.20, 0.12, 0.78, 0.0, 0.0, 0.32],
  ["SILVER",       0.88, 0.34, 0.24, 0.88, 0.0, 0.0, 0.24],
  ["OURO NOVA",    0.64, 0.48, 0.42, 0.96, 0.0, 0.0, 0.17],
  ["MESTRE AK",    0.46, 0.62, 0.58, 1.02, 0.0, 0.0, 0.12],
  ["SUPREMO",      0.34, 0.74, 0.74, 1.06, 0.0, 0.0, 0.08],
  ["GLOBAL ELITE", 0.25, 0.84, 0.86, 1.10, 0.0, 0.0, 0.04],
].map(([name, reaction, accuracy, prediction, movement, dash, grapple, mistake]) => ({
  name, reaction, accuracy, prediction, movement, dash, grapple, mistake,
}));

export const MODES = {
  competitive: "COMPETITIVO 5v5 · PLANT BOMB (MR12)",
  casual:      "CASUAL 5v5 · PLANT BOMB",
  deathmatch:  "DEATHMATCH CS2",
  training:    "TREINO DE MIRA CS2",
  surf:        "SURFING",
  bhop:        "BHOP",
};

export const DEFAULT_BINDS = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  jump: "Space",
  sprint: "ShiftLeft",
  glide: "ControlLeft",
  grapple: "KeyV",
  dash: "KeyC",
  use: "KeyE",
  drop: "KeyG",
  buy: "KeyB",
  reload: "KeyR",
  quickSwap: "KeyQ",
  inspect: "KeyF",
  photoMode: "KeyM",
  scoreboard: "Tab",
  pause: "Escape",
  fire: "Mouse0",
  scope: "Mouse2",
};

export const DEFAULT_SETTINGS = {
  preset: "MEDIUM",
  renderScale: 1,
  shadows: "low",
  textures: "medium",
  effects: true,
  particles: 24,
  drawDistance: 180,
  fov: 90,
  fpsCap: 120,
  antialias: true,
  showFPS: false,
  cameraEffects: true,
  sensitivity: 1,
  adsSensitivity: 0.55,
  invertY: false,
  headBob: false,
  shake: 0.35,
  reduceMotion: false,
  reduceFlashes: false,
  highContrast: false,
  colorblind: "none",
  uiScale: 1,
  crosshair: true,
  hitmarker: true,
  damageIndicator: true,
  autoReload: true,
  crosshairColor: "#5ef2df",
  crosshairSize: 6,
  crosshairOpacity: 0.9,
  master: 0.65,
  weapon: 0.65,
  effectsVolume: 0.6,
  environment: 0.18,
  ui: 0.3,
  debug: false,
};

export const PRESETS = {
  LOW:    { renderScale: 0.65, shadows: "off",  textures: "low",    effects: false, particles: 8,  drawDistance: 110, antialias: false },
  MEDIUM: { renderScale: 1,    shadows: "low",  textures: "medium", effects: true,  particles: 24, drawDistance: 180, antialias: true },
  HIGH:   { renderScale: 1.25, shadows: "high", textures: "high",   effects: true,  particles: 48, drawDistance: 260, antialias: true },
};
