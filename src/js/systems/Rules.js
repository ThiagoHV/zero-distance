import { MODES, WEAPONS } from '../config.js';
import { MAPS, resolveMapId } from '../world/MapCatalog.js';
export const MODIFIERS = { standard: 'PADRÃO', lowGravity: 'BAIXA GRAVIDADE', overdrive: 'DASH TURBO', hotFloor: 'CHÃO PERIGOSO' };
export const CHALLENGES = {
  precision: { name: 'CIRURGIÃO', description: 'Faça 5 headshots em 60 segundos.', duration: 60, goal: 5 },
  aerial: { name: 'ACIMA DE TODOS', description: 'Elimine 3 alvos enquanto estiver no ar em 90 segundos.', duration: 90, goal: 3 },
  sprint: { name: 'SEM FREIO', description: 'Complete os 6 portais em até 90 segundos.', duration: 90, goal: 6 },
};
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
export const isCourse = m => m.mode === 'movement' || (m.mode === 'challenges' && m.options.challenge === 'sprint');
export const isTargets = m => m.mode === 'training' || (m.mode === 'challenges' && !isCourse(m));
