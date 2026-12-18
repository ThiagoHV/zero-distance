import { MODES, resolveWeaponId } from '../config.js';
import { resolveMapId } from '../world/MapCatalog.js';

export const MODIFIERS = {
  standard: 'PADRÃO CS2',
  lowGravity: 'BAIXA GRAVIDADE',
  overdrive: 'ECO LIVRE ($16K)',
};

export const CHALLENGES = {};

export const MODE_RULES = Object.freeze({
  competitive: {
    defusal: true,
    mr12: true,
    winRounds: 13,
    halfRounds: 12,
    freezeTime: 8,
    buyTime: 30,
    roundTime: 115,
    bombTime: 40,
    warmup: 0,
    respawn: 999,
    noDash: true,
    noGrapple: true,
    noGlide: true,
    noFallDamage: false,
    infiniteReserve: false,
    healOnKill: 0,
    ammoOnKill: 0,
    freeArmor: false,
    maxMoney: 16000,
    startMoney: 800,
    courseAnyAction: false,
  },
  casual: {
    defusal: true,
    mr12: false,
    winRounds: 8,
    halfRounds: 7,
    freezeTime: 6,
    buyTime: 40,
    roundTime: 135,
    bombTime: 40,
    warmup: 0,
    respawn: 999,
    noDash: true,
    noGrapple: true,
    noGlide: true,
    noFallDamage: false,
    infiniteReserve: false,
    healOnKill: 0,
    ammoOnKill: 0,
    freeArmor: true,
    maxMoney: 10000,
    startMoney: 1000,
    courseAnyAction: false,
  },
  deathmatch: {
    defusal: false,
    warmup: 4,
    respawn: 1.5,
    noDash: true,
    noGrapple: true,
    noGlide: true,
    noFallDamage: false,
    infiniteReserve: true,
    healOnKill: 25,
    ammoOnKill: 30,
    freeArmor: true,
    courseAnyAction: false,
  },
  training: {
    defusal: false,
    warmup: 0,
    respawn: 0.5,
    noDash: true,
    noGrapple: true,
    noGlide: true,
    noFallDamage: true,
    infiniteReserve: true,
    healOnKill: 0,
    ammoOnKill: 0,
    freeArmor: true,
    courseAnyAction: false,
  },
  surf: {
    warmup: 0,
    respawn: 0.1,
    grappleRange: 0,
    grappleCD: 0,
    dashCD: 0,
    noDash: true,
    noGrapple: true,
    noGlide: true,
    noFallDamage: true,
    infiniteReserve: true,
    healOnKill: 0,
    ammoOnKill: 0,
    courseAnyAction: true,
    autoBhop: true,
    airStrafe: true,
    surfSlide: true,
  },
  bhop: {
    warmup: 0,
    respawn: 0.1,
    grappleRange: 0,
    grappleCD: 0,
    dashCD: 0,
    noDash: true,
    noGrapple: true,
    noGlide: true,
    noFallDamage: true,
    infiniteReserve: true,
    healOnKill: 0,
    ammoOnKill: 0,
    courseAnyAction: true,
    autoBhop: true,
    airStrafe: true,
    surfSlide: false,
  },
});

export const getModeRules = (mode) => MODE_RULES[mode] || MODE_RULES.competitive;

export function normalizeOptions(raw = {}) {
  const integer = (v, min, max, fallback) =>
    Number.isFinite(+v) ? Math.max(min, Math.min(max, Math.round(+v))) : fallback;
  const legacyMode = { duel: 'competitive', survival: 'competitive', hunt: 'deathmatch', challenges: 'training', movement: 'bhop', sandbox: 'deathmatch' };
  const rawMode = Object.hasOwn(MODES, raw.mode) ? raw.mode : (legacyMode[raw.mode] || 'competitive');
  const o = {
    mode: rawMode,
    difficulty: integer(raw.difficulty, 0, 5, 2),
    team: raw.team === 'ct' ? 'ct' : 't', // Player starting side (T=terrorista plant, CT=defuse)
    bots: integer(raw.bots, 0, 20, rawMode === 'competitive' || rawMode === 'casual' ? 9 : 9),
    score: integer(raw.score, 1, 100, rawMode === 'competitive' ? 13 : rawMode === 'casual' ? 8 : 30),
    minutes: integer(raw.minutes, 1, 60, rawMode === 'competitive' ? 40 : 15),
    modifier: Object.hasOwn(MODIFIERS, raw.modifier) ? raw.modifier : 'standard',
    seed: integer(raw.seed, 1, 2147483647, Math.floor(Math.random() * 2147483646) + 1),
    weapon: resolveWeaponId(raw.weapon || 'ak47'),
    map: resolveMapId(raw.map),
  };
  if (o.mode === 'competitive' || o.mode === 'casual') {
    o.bots = 9; // 4 aliados + 5 inimigos = 5v5 CS2 oficial
    o.score = o.mode === 'competitive' ? 13 : 8;
  }
  if (o.mode === 'competitive') o.modifier = 'standard';
  if (o.mode === 'surf' && !o.map.startsWith('surf_')) o.map = 'surf_kitsune';
  if (o.mode === 'bhop' && !o.map.startsWith('bhop_')) o.map = 'bhop_eazy';
  return o;
}

export function encodeChallenge(options) {
  return 'ZD2-' + btoa(JSON.stringify(normalizeOptions(options)));
}

export function decodeChallenge(code) {
  if (typeof code !== 'string' || !code.startsWith('ZD2-') || code.length > 1500)
    throw Error('Código de desafio inválido.');
  let o;
  try {
    o = JSON.parse(atob(code.slice(4)));
  } catch {
    throw Error('Código corrompido.');
  }
  if (!o || typeof o !== 'object' || !Number.isInteger(o.seed) || o.seed < 1 || o.seed > 2147483647)
    throw Error('Regras inválidas.');
  return normalizeOptions(o);
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isCourse = (m) => m.mode === 'surf' || m.mode === 'bhop';
export const isDefusal = (m) => m.mode === 'competitive' || m.mode === 'casual';
export const isTargets = (m) => m.mode === 'training';
