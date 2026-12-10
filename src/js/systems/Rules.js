import { MODES, WEAPONS } from '../config.js';
import { MAPS, resolveMapId } from '../world/MapCatalog.js';
export const MODIFIERS = { standard: 'PADRÃO', lowGravity: 'BAIXA GRAVIDADE', overdrive: 'DASH TURBO', hotFloor: 'CHÃO PERIGOSO' };
export const CHALLENGES = {
  precision: { name: 'CIRURGIÃO', description: 'Faça 5 headshots em 60 segundos.', duration: 60, goal: 5 },
  aerial: { name: 'ACIMA DE TODOS', description: 'Elimine 3 alvos enquanto estiver no ar em 90 segundos.', duration: 90, goal: 3 },
  sprint: { name: 'SEM FREIO', description: 'Complete os 6 portais em até 90 segundos com Grapple turbo.', duration: 90, goal: 6 },
  blade: { name: 'MESTRE DA LÂMINA', description: 'Elimine 5 inimigos usando a faca em até 75 segundos.', duration: 75, goal: 5 },
  grappleAce: { name: 'REI DO GANCHO', description: 'Elimine 4 inimigos no ar ou logo após usar o Grapple em 90s.', duration: 90, goal: 4 },
};
export const MODE_RULES = Object.freeze({
  casual:      { warmup: 10, respawn: 2.0, grappleRange: 18, grappleCD: 1.6, dashCD: 1.8, noFallDamage: false, infiniteReserve: false, healOnKill: 0,  ammoOnKill: 0, courseAnyAction: false },
  deathmatch:  { warmup: 5,  respawn: 0.8, grappleRange: 20, grappleCD: 1.3, dashCD: 1.5, noFallDamage: false, infiniteReserve: false, healOnKill: 15, ammoOnKill: 2, courseAnyAction: false },
  duel:        { warmup: 5,  respawn: 2.0, grappleRange: 18, grappleCD: 1.8, dashCD: 2.0, noFallDamage: false, infiniteReserve: false, healOnKill: 0,  ammoOnKill: 0, courseAnyAction: false },
  competitive: { warmup: 12, respawn: 2.5, grappleRange: 18, grappleCD: 1.8, dashCD: 2.0, noFallDamage: false, infiniteReserve: false, healOnKill: 0,  ammoOnKill: 0, courseAnyAction: false },
  sandbox:     { warmup: 0,  respawn: 0.4, grappleRange: 38, grappleCD: 0.3, dashCD: 0.45, noFallDamage: true, infiniteReserve: true,  healOnKill: 0,  ammoOnKill: 0, courseAnyAction: true },
  training:    { warmup: 0,  respawn: 0.5, grappleRange: 24, grappleCD: 0.8, dashCD: 1.0, noFallDamage: true,  infiniteReserve: true,  healOnKill: 0,  ammoOnKill: 0, courseAnyAction: false },
  movement:    { warmup: 0,  respawn: 0.5, grappleRange: 36, grappleCD: 0.4, dashCD: 0.65, noFallDamage: true, infiniteReserve: true,  healOnKill: 0,  ammoOnKill: 0, courseAnyAction: true, autoBhop: false, airStrafe: false, surfSlide: false },
  surf:        { warmup: 0,  respawn: 0.1, grappleRange: 0, grappleCD: 0, dashCD: 0, noDash: true, noGrapple: true, noGlide: true, noFallDamage: true, infiniteReserve: true,  healOnKill: 0,  ammoOnKill: 0, courseAnyAction: true, autoBhop: true,  airStrafe: true,  surfSlide: true },
  bhop:        { warmup: 0,  respawn: 0.1, grappleRange: 0, grappleCD: 0, dashCD: 0, noDash: true, noGrapple: true, noGlide: true, noFallDamage: true, infiniteReserve: true,  healOnKill: 0,  ammoOnKill: 0, courseAnyAction: true, autoBhop: true,  airStrafe: true,  surfSlide: false },
  challenges:  { warmup: 0,  respawn: 1.2, grappleRange: 26, grappleCD: 0.9, dashCD: 1.1, noFallDamage: true,  infiniteReserve: false, healOnKill: 10, ammoOnKill: 1, courseAnyAction: true },
  survival:    { warmup: 6,  respawn: 2.0, grappleRange: 20, grappleCD: 1.4, dashCD: 1.6, noFallDamage: false, infiniteReserve: false, healOnKill: 22, ammoOnKill: 1, courseAnyAction: false },
  hunt:        { warmup: 5,  respawn: 1.0, grappleRange: 24, grappleCD: 1.0, dashCD: 1.2, noFallDamage: true,  infiniteReserve: false, healOnKill: 12, ammoOnKill: 2, courseAnyAction: false },
});
export const getModeRules = (mode) => MODE_RULES[mode] || MODE_RULES.casual;
export function normalizeOptions(raw = {}) {
  const integer = (v, min, max, fallback) => Number.isFinite(+v) ? Math.max(min, Math.min(max, Math.round(+v))) : fallback;
  const o = { mode: Object.hasOwn(MODES, raw.mode) ? raw.mode : 'casual', difficulty: integer(raw.difficulty,0,5,2), bots: integer(raw.bots,0,20,6), score: integer(raw.score,1,100,15), minutes: integer(raw.minutes,1,30,15), modifier: Object.hasOwn(MODIFIERS, raw.modifier) ? raw.modifier : 'standard', challenge: Object.hasOwn(CHALLENGES, raw.challenge) ? raw.challenge : 'precision', seed: integer(raw.seed,1,2147483647,Math.floor(Math.random()*2147483646)+1), weapon: Object.hasOwn(WEAPONS,raw.weapon) ? raw.weapon : 'ranger', map: resolveMapId(raw.map) };
  if (o.mode === 'competitive') o.modifier = 'standard';
  if (o.mode !== 'sandbox') o.bots = Math.max(1,o.bots);
  if (o.mode === 'duel' && ![5,9,15,25].includes(o.score)) o.score = 5;
  return o;
}
export function encodeChallenge(options) {
  return 'ZD2-' + btoa(JSON.stringify(normalizeOptions(options)));
}
export function decodeChallenge(code) {
  if (typeof code !== 'string' || !code.startsWith('ZD2-') || code.length > 1500) throw Error('Código de desafio inválido.');
  let o; try { o = JSON.parse(atob(code.slice(4))); } catch { throw Error('Código corrompido.'); }
  if (!o || typeof o !== 'object' || !Object.hasOwn(MODES,o.mode) || !Number.isInteger(o.seed) || o.seed < 1 || o.seed > 2147483647) throw Error('Regras inválidas.');
  return normalizeOptions(o);
}
export function seededRandom(seed) {
  let state=seed>>>0;
  return () => { state += 0x6D2B79F5; let t=state; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; };
}
export const isCourse = m => m.mode === 'movement' || m.mode === 'surf' || m.mode === 'bhop' || (m.mode === 'challenges' && m.options.challenge === 'sprint');
export const isTargets = m => m.mode === 'training' || (m.mode === 'challenges' && !isCourse(m));
