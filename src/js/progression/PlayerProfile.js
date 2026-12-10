import { resolveKnifeId, resolveKnifeFinishId, SC_KNIFE_IDS } from "../weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { resolveGunFinishId } from "../weapons/guns/ScCsgoGunCatalog.js";
import { CONFIG, DEFAULT_SETTINGS, DEFAULT_BINDS, WEAPONS, KNIVES } from "../config.js";
import { rank } from "../ranking/RankSystem.js";
import { MAP_IDS, resolveMapId } from "../world/MapCatalog.js";
export const SAVE_KEY = "zero-distance.v1";
export const freshProfile = () => ({
  saveVersion: CONFIG.SAVE_VERSION,
  name: "PLAYER",
  settings: { ...DEFAULT_SETTINGS },
  keybinds: { ...DEFAULT_BINDS },
  weapon: "ranger",
  skin: "default",
  gunSkins: {},
  knife: "tactical",
  knifeSkins: {},
  mastery: {},
  ghost: null,
  ghosts: {},
  xp: 0,
  mmr: 600,
  highestMMR: 600,
  tutorial: false,
  history: [],
  records: { movement: 0, training: 0, movementByMap: Object.fromEntries(MAP_IDS.map(id => [id, 0])) },
  presets: [],
  stats: {
    matches: 0,
    wins: 0,
    losses: 0,
    kills: 0,
    deaths: 0,
    headshots: 0,
    shots: 0,
    hits: 0,
    longestKill: 0,
    airshots: 0,
    noScopes: 0,
    grappleKills: 0,
    dashKills: 0,
    playtime: 0,
  },
});
export function validateSave(x) {
  if (!x || typeof x !== "object" || Array.isArray(x) || x.saveVersion !== 1)
    throw Error("Versão de save inválida ou incompatível.");
  const d = freshProfile();
  if (typeof x.name !== "string" || !x.name.trim() || x.name.length > 24)
    throw Error("Nome inválido.");
  d.name = x.name.trim();
  for (const k of ["xp", "mmr", "highestMMR"]) {
    if (!Number.isFinite(x[k]) || x[k] < 0 || x[k] > 1e9)
      throw Error("Progresso inválido: " + k);
    d[k] = x[k];
  }
  if (!Object.hasOwn(WEAPONS, x.weapon))
    throw Error("Equipamento inválido.");
  d.knife = resolveKnifeId(x.knife ?? "tactical");
  if (!Object.hasOwn(KNIVES, d.knife)) throw Error("Faca inválida.");
  const rawGunSkins = x.gunSkins && typeof x.gunSkins === "object" && !Array.isArray(x.gunSkins) ? x.gunSkins : {};
  for (const wid of Object.keys(WEAPONS)) {
    const candidate = rawGunSkins[wid] ?? (wid === x.weapon ? x.skin : undefined);
    const resolved = resolveGunFinishId(wid, candidate);
    if (resolved !== "default") d.gunSkins[wid] = resolved;
  }
  const rawKnifeSkins = x.knifeSkins && typeof x.knifeSkins === "object" && !Array.isArray(x.knifeSkins) ? x.knifeSkins : {};
  for (const kid of SC_KNIFE_IDS) {
    if (rawKnifeSkins[kid] != null) {
      const resolved = resolveKnifeFinishId(kid, rawKnifeSkins[kid]);
      if (resolved !== "default") d.knifeSkins[kid] = resolved;
    }
  }
  for (const id of Object.keys(WEAPONS)) {
    const value = x.mastery?.[id] ?? 0;
    if (!Number.isInteger(value) || value < 0 || value > 10000000) throw Error("Domínio inválido.");
    if (value) d.mastery[id] = value;
  }
  if (x.ghost != null) {
    if (!Number.isFinite(x.ghost.time) || x.ghost.time <= 0 || !Array.isArray(x.ghost.frames) || x.ghost.frames.length > 6000) throw Error("Fantasma inválido.");
    let previous = -1;
    const frames = x.ghost.frames.map(frame => {
      if (!Array.isArray(frame) || frame.length !== 5 || frame.some(v => !Number.isFinite(v) || Math.abs(v) > 100000) || frame[0] <= previous) throw Error("Trajeto inválido.");
      previous = frame[0]; return [...frame];
    });
    d.ghost = { map: resolveMapId(x.ghost.map), time: x.ghost.time, frames };
  }
  if (x.ghosts && typeof x.ghosts === "object" && !Array.isArray(x.ghosts)) {
    for (const id of MAP_IDS) {
      const ghost=x.ghosts[id];
      if (ghost == null) continue;
      if (!Number.isFinite(ghost.time) || ghost.time <= 0 || !Array.isArray(ghost.frames) || ghost.frames.length > 6000) throw Error("Fantasma inválido.");
      let previous=-1;
      const frames=ghost.frames.map(frame=>{
        if (!Array.isArray(frame) || frame.length !== 5 || frame.some(v=>!Number.isFinite(v)||Math.abs(v)>100000) || frame[0] <= previous) throw Error("Trajeto inválido.");
        previous=frame[0]; return [...frame];
      });
      d.ghosts[id]={map:id,time:ghost.time,frames};
    }
  }
  if (d.ghost && !d.ghosts[d.ghost.map]) d.ghosts[d.ghost.map]=d.ghost;
  d.weapon = x.weapon;
  d.skin = resolveGunFinishId(x.weapon, d.gunSkins[x.weapon] ?? x.skin);
  if (
    !x.settings ||
    !x.keybinds ||
    !x.stats ||
    !Array.isArray(x.history) ||
    x.history.length > 50
  )
    throw Error("Estrutura de save inválida.");
  const limits = {
    renderScale: [0.4, 1.5],
    particles: [0, 64],
    drawDistance: [80, 300],
    fov: [65, 110],
    fpsCap: [30, 240],
    sensitivity: [0.1, 3],
    adsSensitivity: [0.1, 2],
    shake: [0, 1],
    uiScale: [0.8, 1.4],
    crosshairSize: [2, 18],
    crosshairOpacity: [0.1, 1],
    master: [0, 1],
    weapon: [0, 1],
    effectsVolume: [0, 1],
    environment: [0, 1],
    ui: [0, 1],
  };
  const enums = {
    preset: ["LOW", "MEDIUM", "HIGH", "CUSTOM"],
    shadows: ["off", "low", "high"],
    textures: ["low", "medium", "high"],
    colorblind: ["none", "protanopia", "deuteranopia", "tritanopia"],
  };
  for (const [k, v] of Object.entries(d.settings)) {
    const a = x.settings[k] ?? v;
    if (typeof a !== typeof v) throw Error("Configuração inválida: " + k);
    if (
      limits[k] &&
      (!Number.isFinite(a) || a < limits[k][0] || a > limits[k][1])
    )
      throw Error("Configuração fora do limite: " + k);
    if (enums[k] && !enums[k].includes(a)) throw Error("Opção inválida: " + k);
    if (k === "crosshairColor" && !/^#[0-9a-f]{6}$/i.test(a))
      throw Error("Cor inválida.");
    d.settings[k] = a;
  }
  const used = new Set();
  for (const k of Object.keys(d.keybinds)) {
    let v = x.keybinds[k];
    if (v == null && ["quickSwap", "inspect"].includes(k)) {
      v = [DEFAULT_BINDS[k], "KeyV", "KeyB", "KeyN", "KeyJ", "KeyK", "KeyL"].find(code => !used.has(code) && !Object.values(x.keybinds).includes(code));
    }
    if (
      typeof v !== "string" ||
      !/^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight|Tab|Escape|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Mouse[0-4]|Backspace|Enter|CapsLock|BracketLeft|BracketRight|Backquote|Minus|Equal|Comma|Period|Slash|Semicolon|Quote)$/.test(
        v,
      ) ||
      used.has(v)
    )
      throw Error("Controles inválidos ou duplicados.");
    used.add(v);
    d.keybinds[k] = v;
  }
  for (const k of Object.keys(d.stats)) {
    if (!Number.isFinite(x.stats[k]) || x.stats[k] < 0 || x.stats[k] > 1e12)
      throw Error("Estatística inválida.");
    d.stats[k] = x.stats[k];
  }
  d.history = x.history.map((h) => {
    if (
      !h ||
      !Number.isFinite(h.date) ||
      typeof h.mode !== "string" ||
      !["WIN", "LOSS", "COMPLETE"].includes(h.result)
    )
      throw Error("Histórico inválido.");
    const r = { date: h.date, mode: h.mode.slice(0, 24), map: resolveMapId(h.map), result: h.result };
    for (const k of [
      "kills",
      "deaths",
      "accuracy",
      "headshots",
      "before",
      "after",
    ]) {
      if (!Number.isFinite(h[k]) || h[k] < 0)
        throw Error("Histórico inválido.");
      r[k] = h[k];
    }
    r.rank = rank(r.after);
    return r;
  });
  d.tutorial = x.tutorial === true;
  for (const k of ["movement", "training"]) {
    const v = x.records?.[k] ?? 0;
    if (!Number.isFinite(v) || v < 0) throw Error("Recorde inválido.");
    d.records[k] = v;
  }
  for (const id of MAP_IDS) {
    const fallback=id==="skybreak"?d.records.movement:0;
    const v=x.records?.movementByMap?.[id] ?? fallback;
    if (!Number.isFinite(v) || v < 0) throw Error("Recorde de mapa inválido.");
    d.records.movementByMap[id]=v;
  }
  d.presets = Array.isArray(x.presets)
    ? x.presets.slice(0, 5).map((v) => {
        if (
          !v ||
          typeof v.name !== "string" ||
          !v.name.trim() ||
          v.name.length > 24 ||
          !v.settings
        )
          throw Error("Preset inválido.");
        const checked = validateSave({
          ...d,
          settings: v.settings,
          presets: [],
        });
        return { name: v.name.trim(), settings: checked.settings };
      })
    : [];
  return d;
}
export class PlayerProfile {
  constructor() {
    this.warning = "";
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      this.data = raw ? validateSave(JSON.parse(raw)) : freshProfile();
    } catch {
      this.data = freshProfile();
      this.warning =
        "O save não pôde ser lido. Uma sessão nova foi iniciada; exporte seu progresso ao terminar.";
    }
    this.timer = 0;
  }
  save() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 250);
  }
  flush() {
    clearTimeout(this.timer);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      this.warning =
        "Armazenamento indisponível. Exporte o progresso antes de sair.";
    }
  }
  import(raw) {
    const data = validateSave(raw);
    this.data = data;
    this.flush();
  }
  export() {
    this.flush();
    return JSON.stringify(this.data, null, 2);
  }
  get level() {
    return 1 + Math.floor(Math.sqrt(this.data.xp / 180));
  }
}
